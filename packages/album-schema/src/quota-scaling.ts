import { z } from "zod";

export const DEFAULT_GALLERY_LIMIT_BYTES = 5 * 1024 * 1024; // 5 MB
export const DEFAULT_GALLERY_RETENTION_DAYS = 10; // 10 días

export const AwsStorageClassSchema = z.enum([
  "STANDARD",
  "STANDARD_IA",
  "GLACIER_IR",
]);
export type AwsStorageClass = z.infer<typeof AwsStorageClassSchema>;

export const QuotaPaymentMethodSchema = z.enum([
  "stripe",
  "bitcoin",
  "ethereum",
]);
export type QuotaPaymentMethod = z.infer<typeof QuotaPaymentMethodSchema>;

export const QuotaPaymentStatusSchema = z.enum([
  "pending",
  "awaiting_crypto",
  "paid",
  "failed",
]);
export type QuotaPaymentStatus = z.infer<typeof QuotaPaymentStatusSchema>;

export const AwsScalingResultSchema = z.object({
  provider: z.literal("aws"),
  region: z.string().min(2),
  bucket: z.string().min(1),
  prefix: z.string().min(1),
  storageClass: AwsStorageClassSchema,
  lifecycleRuleId: z.string().min(1),
  maxBytes: z.number().int().positive(),
  retentionDays: z.number().int().positive(),
  executionMode: z.enum(["aws_live", "simulated_verified"]),
  awsRequestId: z.string().min(1),
  appliedAt: z.string().datetime(),
});
export type AwsScalingResult = z.infer<typeof AwsScalingResultSchema>;

export const QuotaUpgradeOrderSchema = z.object({
  id: z.string().min(1),
  orderCode: z.string().min(1),
  tripId: z.string().min(1),
  userId: z.string().min(1),
  previousLimitBytes: z.number().int().positive(),
  newLimitBytes: z.number().int().positive(),
  previousRetentionDays: z.number().int().positive(),
  newRetentionDays: z.number().int().positive(),
  amountCents: z.number().int().positive(),
  currency: z.literal("EUR").default("EUR"),
  paymentMethod: QuotaPaymentMethodSchema,
  paymentStatus: QuotaPaymentStatusSchema,
  paymentReference: z.string().nullable().optional(),
  cryptoAmount: z.string().nullable().optional(),
  cryptoAddress: z.string().nullable().optional(),
  awsScalingResult: AwsScalingResultSchema.nullable().optional(),
  createdAt: z.string().datetime(),
  completedAt: z.string().datetime().nullable().optional(),
});
export type QuotaUpgradeOrder = z.infer<typeof QuotaUpgradeOrderSchema>;

export const QuotaUpgradeRequestSchema = z.object({
  tripId: z.string().uuid(),
  targetLimitMb: z.number().int().min(5).max(102400),
  targetRetentionDays: z.number().int().min(10).max(3650),
  paymentMethod: QuotaPaymentMethodSchema,
});
export type QuotaUpgradeRequest = z.infer<typeof QuotaUpgradeRequestSchema>;

export const QuotaConfirmRequestSchema = z.object({
  orderId: z.string().uuid(),
  txHash: z.string().max(140).optional(),
  stripeSessionId: z.string().max(140).optional(),
});
export type QuotaConfirmRequest = z.infer<typeof QuotaConfirmRequestSchema>;

export function parseQuotaUpgradeRequest(input: unknown): QuotaUpgradeRequest {
  return QuotaUpgradeRequestSchema.parse(input);
}

export function parseQuotaConfirmRequest(input: unknown): QuotaConfirmRequest {
  return QuotaConfirmRequestSchema.parse(input);
}

export interface QuotaUpgradeQuote {
  storageTierMb: number;
  retentionDays: number;
  recommendedAwsClass: AwsStorageClass;
  storageDeltaMb: number;
  retentionDeltaDays: number;
  /** Real AWS S3 eu-west-1 storage cost in cents */
  storageCostCents: number;
  /** Real AWS S3 eu-west-1 data transfer / egress & requests estimate in cents */
  bandwidthCostCents: number;
  /** Combined real AWS infrastructure cost (storage + egress + requests) in cents */
  awsInfraEstimatedCents: number;
  /** Transparent POtoalbum competitive margin (15% over AWS cost) in cents */
  appMarginCents: number;
  /** Margin percentage applied */
  appMarginPercent: number;
  /** True when the Stripe €0.50 minimum checkout floor applied */
  minGatewayFloorApplied: boolean;
  totalCents: number;
  btcAmount: string;
  ethAmount: string;
  awsRateEurPerGbMonth: number;
  revenueLedgerWeights: {
    almacenamiento: number;
    retencion: number;
    anchoDeBanda: number;
  };
}

// Reference rates for instant BTC / ETH conversion display (EUR per coin)
export const REFERENCE_BTC_EUR = 86_000;
export const REFERENCE_ETH_EUR = 3_150;

/**
 * Official AWS S3 Europe (Ireland / eu-west-1) approximate EUR rates
 * converted from USD ($0.024 Standard, $0.0138 Standard-IA, $0.004 Glacier IR, $0.09/GB egress).
 */
export const AWS_EU_WEST_1_RATES_EUR = {
  STANDARD_GB_MONTH: 0.022,
  STANDARD_IA_GB_MONTH: 0.0127,
  GLACIER_IR_GB_MONTH: 0.0037,
  EGRESS_PER_GB: 0.083,
  ESTIMATED_VIEW_MULTIPLIER: 3,
  APP_MARGIN_PERCENT: 15,
  MIN_CHECKOUT_CENTS: 50, // Stripe EUR minimum charge (€0.50)
} as const;

export function selectRecommendedAwsClass(
  retentionDays: number,
): AwsStorageClass {
  if (retentionDays <= 30) return "STANDARD";
  if (retentionDays <= 365) return "STANDARD_IA";
  return "GLACIER_IR";
}

function getAwsRatePerGbMonthEur(storageClass: AwsStorageClass): number {
  if (storageClass === "GLACIER_IR") {
    return AWS_EU_WEST_1_RATES_EUR.GLACIER_IR_GB_MONTH;
  }
  if (storageClass === "STANDARD_IA") {
    return AWS_EU_WEST_1_RATES_EUR.STANDARD_IA_GB_MONTH;
  }
  return AWS_EU_WEST_1_RATES_EUR.STANDARD_GB_MONTH;
}

/**
 * Real AWS S3 (eu-west-1) cost-plus calculator with a competitive 15% POtoalbum margin.
 * Charges only the incremental capacity/duration above the trip's current limits
 * (with Stripe's €0.50 minimum transaction floor when an upgrade is requested).
 */
export function calculateQuotaUpgradeQuote(params: {
  currentLimitBytes: number;
  targetLimitBytes: number;
  currentRetentionDays: number;
  targetRetentionDays: number;
}): QuotaUpgradeQuote {
  const currentMb = Math.max(
    5,
    Math.round(params.currentLimitBytes / (1024 * 1024)),
  );
  const targetMb = Math.max(
    currentMb,
    Math.round(params.targetLimitBytes / (1024 * 1024)),
  );
  const currentDays = Math.max(10, Math.round(params.currentRetentionDays));
  const targetDays = Math.max(
    currentDays,
    Math.round(params.targetRetentionDays),
  );

  const storageDeltaMb = Math.max(0, targetMb - currentMb);
  const retentionDeltaDays = Math.max(0, targetDays - currentDays);
  const recommendedAwsClass = selectRecommendedAwsClass(targetDays);
  const awsRateEurPerGbMonth = getAwsRatePerGbMonthEur(recommendedAwsClass);

  const hasAnyUpgrade = storageDeltaMb > 0 || retentionDeltaDays > 0;
  if (!hasAnyUpgrade) {
    return {
      storageTierMb: targetMb,
      retentionDays: targetDays,
      recommendedAwsClass,
      storageDeltaMb: 0,
      retentionDeltaDays: 0,
      storageCostCents: 0,
      bandwidthCostCents: 0,
      awsInfraEstimatedCents: 0,
      appMarginCents: 0,
      appMarginPercent: AWS_EU_WEST_1_RATES_EUR.APP_MARGIN_PERCENT,
      minGatewayFloorApplied: false,
      totalCents: 0,
      btcAmount: "0.00000000",
      ethAmount: "0.000000",
      awsRateEurPerGbMonth,
      revenueLedgerWeights: {
        almacenamiento: 0.34,
        retencion: 0.16,
        anchoDeBanda: 0.18,
      },
    };
  }

  const currentGb = currentMb / 1024;
  const targetGb = targetMb / 1024;
  const currentMonths = currentDays / 30.4375;
  const targetMonths = targetDays / 30.4375;
  const currentRate = getAwsRatePerGbMonthEur(
    selectRecommendedAwsClass(currentDays),
  );

  // Incremental AWS S3 storage cost (GB * months * class rate)
  const targetStorageEur = targetGb * targetMonths * awsRateEurPerGbMonth;
  const currentStorageEur = currentGb * currentMonths * currentRate;
  const deltaStorageEur = Math.max(0, targetStorageEur - currentStorageEur);

  // Incremental AWS Data Transfer Out (egress) for ~3x shared gallery views
  const deltaGb = Math.max(0, targetGb - currentGb);
  const retentionEgressFactor =
    retentionDeltaDays > 0 ? Math.min(2, retentionDeltaDays / 365) : 0;
  const deltaEgressEur =
    (deltaGb * AWS_EU_WEST_1_RATES_EUR.ESTIMATED_VIEW_MULTIPLIER +
      targetGb * retentionEgressFactor) *
    AWS_EU_WEST_1_RATES_EUR.EGRESS_PER_GB;

  const storageCostCents = Math.max(1, Math.round(deltaStorageEur * 100));
  const bandwidthCostCents = Math.round(deltaEgressEur * 100);
  const awsInfraEstimatedCents = storageCostCents + bandwidthCostCents;
  const appMarginCents = Math.max(
    1,
    Math.round(
      (awsInfraEstimatedCents * AWS_EU_WEST_1_RATES_EUR.APP_MARGIN_PERCENT) /
        100,
    ),
  );

  const rawTotalCents = awsInfraEstimatedCents + appMarginCents;
  const minGatewayFloorApplied =
    rawTotalCents < AWS_EU_WEST_1_RATES_EUR.MIN_CHECKOUT_CENTS;
  const totalCents = Math.max(
    AWS_EU_WEST_1_RATES_EUR.MIN_CHECKOUT_CENTS,
    rawTotalCents,
  );

  const eurAmount = totalCents / 100;
  const btcAmount = (eurAmount / REFERENCE_BTC_EUR).toFixed(8);
  const ethAmount = (eurAmount / REFERENCE_ETH_EUR).toFixed(6);

  return {
    storageTierMb: targetMb,
    retentionDays: targetDays,
    recommendedAwsClass,
    storageDeltaMb,
    retentionDeltaDays,
    storageCostCents,
    bandwidthCostCents,
    awsInfraEstimatedCents,
    appMarginCents,
    appMarginPercent: AWS_EU_WEST_1_RATES_EUR.APP_MARGIN_PERCENT,
    minGatewayFloorApplied,
    totalCents,
    btcAmount,
    ethAmount,
    awsRateEurPerGbMonth,
    revenueLedgerWeights: {
      almacenamiento: 0.34,
      retencion: 0.16,
      anchoDeBanda: 0.18,
    },
  };
}
