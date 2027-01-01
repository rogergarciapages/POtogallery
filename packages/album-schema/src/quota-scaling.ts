import { z } from "zod";

export const DEFAULT_GALLERY_LIMIT_BYTES = 5 * 1024 * 1024; // 5 MB
export const DEFAULT_GALLERY_RETENTION_DAYS = 10; // 10 días
export const AWS_S3_MONTHLY_EGRESS_CAP_GB = 50 as const;
export const R2_STORAGE_RATE_EUR_GB_MONTH = 0.014 as const;
export const R2_EGRESS_RATE_EUR_GB = 0 as const;
export const MIGRATION_MIN_FEE_CENTS = 150 as const; // 1,50 € minimum to cover Stripe fixed fee

export const StorageBackendSchema = z.enum(["aws_s3", "cloudflare_r2"]);
export type StorageBackend = z.infer<typeof StorageBackendSchema>;
export const DEFAULT_STORAGE_BACKEND: StorageBackend = "aws_s3";

export const R2JurisdictionSchema = z.enum(["eu", "global"]);
export type R2Jurisdiction = z.infer<typeof R2JurisdictionSchema>;
export const DEFAULT_R2_JURISDICTION: R2Jurisdiction = "eu";

export const EgressGuardModeSchema = z.enum([
  "alert_only",
  "pause_hd",
  "auto_migrate_r2",
]);
export type EgressGuardMode = z.infer<typeof EgressGuardModeSchema>;
export const DEFAULT_EGRESS_GUARD_MODE: EgressGuardMode = "alert_only";

export interface R2JurisdictionSpec {
  code: R2Jurisdiction;
  label: string;
  shortLabel: string;
  jurisdiction: string;
  complianceNote: string;
}

export const R2_JURISDICTION_CATALOG: readonly R2JurisdictionSpec[] = [
  {
    code: "eu",
    label: "Europa · Cloudflare R2 (GDPR)",
    shortLabel: "Europa (EU)",
    jurisdiction: "Unión Europea · GDPR",
    complianceNote:
      "Almacenamiento garantizado en la UE con entrega global en el edge y 0 €/GB de tráfico saliente.",
  },
  {
    code: "global",
    label: "Global · Cloudflare R2 Edge",
    shortLabel: "Global Edge",
    jurisdiction: "Distribución automática mundial",
    complianceNote:
      "Ideal para catálogos, tiendas y audiencias internacionales con 0 €/GB de egress.",
  },
] as const;

export function parseStorageBackend(input: unknown): StorageBackend {
  const parsed = StorageBackendSchema.safeParse(input);
  return parsed.success ? parsed.data : DEFAULT_STORAGE_BACKEND;
}

export function parseR2Jurisdiction(input: unknown): R2Jurisdiction {
  const parsed = R2JurisdictionSchema.safeParse(input);
  return parsed.success ? parsed.data : DEFAULT_R2_JURISDICTION;
}

export function parseEgressGuardMode(input: unknown): EgressGuardMode {
  const parsed = EgressGuardModeSchema.safeParse(input);
  return parsed.success ? parsed.data : DEFAULT_EGRESS_GUARD_MODE;
}

export function getR2BucketNameForJurisdiction(
  jurisdiction?: R2Jurisdiction | string | null,
): string {
  const code = parseR2Jurisdiction(jurisdiction);
  return `gitphoto-r2-${code}`;
}

export const AwsRegionCodeSchema = z.enum([
  "eu-west-1",
  "eu-north-1",
  "eu-south-2",
  "eu-central-1",
  "us-east-1",
  "ap-northeast-1",
  "sa-east-1",
]);
export type AwsRegionCode = z.infer<typeof AwsRegionCodeSchema>;

export const DEFAULT_AWS_REGION: AwsRegionCode = "eu-west-1";

export interface AwsRegionSpec {
  code: AwsRegionCode;
  label: string;
  shortLabel: string;
  jurisdiction: string;
  complianceNote: string;
  priceTierLabel: string;
  /** Official AWS S3 approximate EUR rates per GB-month & Data Transfer Out */
  ratesEur: {
    STANDARD_GB_MONTH: number;
    STANDARD_IA_GB_MONTH: number;
    GLACIER_IR_GB_MONTH: number;
    EGRESS_PER_GB: number;
  };
}

export const AWS_REGION_CATALOG: readonly AwsRegionSpec[] = [
  {
    code: "eu-west-1",
    label: "Europa · Irlanda (eu-west-1)",
    shortLabel: "Irlanda (EU)",
    jurisdiction: "Unión Europea · GDPR",
    complianceNote: "Mejor equilibrio entre latencia europea y tarifa base AWS.",
    priceTierLabel: "Recomendada EU",
    ratesEur: {
      STANDARD_GB_MONTH: 0.022,
      STANDARD_IA_GB_MONTH: 0.0127,
      GLACIER_IR_GB_MONTH: 0.0037,
      EGRESS_PER_GB: 0.083,
    },
  },
  {
    code: "eu-north-1",
    label: "Europa · Estocolmo (eu-north-1)",
    shortLabel: "Estocolmo (EU)",
    jurisdiction: "Suecia · GDPR · 100 % renovable",
    complianceNote:
      "Tarifa europea muy competitiva en Suecia con centros de datos 100 % renovables.",
    priceTierLabel: "Eco EU",
    ratesEur: {
      STANDARD_GB_MONTH: 0.0212,
      STANDARD_IA_GB_MONTH: 0.0115,
      GLACIER_IR_GB_MONTH: 0.0037,
      EGRESS_PER_GB: 0.083,
    },
  },
  {
    code: "eu-south-2",
    label: "Europa · España / Aragón (eu-south-2)",
    shortLabel: "España (EU)",
    jurisdiction: "España · GDPR",
    complianceNote: "Datos residentes en España con latencia mínima en la península.",
    priceTierLabel: "Local España",
    ratesEur: {
      STANDARD_GB_MONTH: 0.0235,
      STANDARD_IA_GB_MONTH: 0.0135,
      GLACIER_IR_GB_MONTH: 0.004,
      EGRESS_PER_GB: 0.083,
    },
  },
  {
    code: "eu-central-1",
    label: "Europa · Fráncfort (eu-central-1)",
    shortLabel: "Fráncfort (EU)",
    jurisdiction: "Alemania · GDPR",
    complianceNote: "Hub centroeuropeo para clientes en Alemania, Suiza y Benelux.",
    priceTierLabel: "Centro EU",
    ratesEur: {
      STANDARD_GB_MONTH: 0.023,
      STANDARD_IA_GB_MONTH: 0.0131,
      GLACIER_IR_GB_MONTH: 0.0042,
      EGRESS_PER_GB: 0.083,
    },
  },
  {
    code: "us-east-1",
    label: "EE. UU. Este · Virginia (us-east-1)",
    shortLabel: "EE. UU. Este",
    jurisdiction: "Estados Unidos",
    complianceNote: "Tarifa base S3 más baja en Norteamérica.",
    priceTierLabel: "Más económica",
    ratesEur: {
      STANDARD_GB_MONTH: 0.0212,
      STANDARD_IA_GB_MONTH: 0.0115,
      GLACIER_IR_GB_MONTH: 0.0037,
      EGRESS_PER_GB: 0.083,
    },
  },
  {
    code: "ap-northeast-1",
    label: "Asia-Pacífico · Tokio (ap-northeast-1)",
    shortLabel: "Tokio (APAC)",
    jurisdiction: "Japón · APAC",
    complianceNote: "Subida rápida para viajes y clientes en Asia-Pacífico.",
    priceTierLabel: "Asia-Pacífico",
    ratesEur: {
      STANDARD_GB_MONTH: 0.023,
      STANDARD_IA_GB_MONTH: 0.0175,
      GLACIER_IR_GB_MONTH: 0.0046,
      EGRESS_PER_GB: 0.105,
    },
  },
  {
    code: "sa-east-1",
    label: "Sudamérica · São Paulo (sa-east-1)",
    shortLabel: "São Paulo (LATAM)",
    jurisdiction: "Brasil · LGPD",
    complianceNote: "Residencia en Latinoamérica (tarifa AWS regional más alta).",
    priceTierLabel: "LATAM (+coste AWS)",
    ratesEur: {
      STANDARD_GB_MONTH: 0.0373,
      STANDARD_IA_GB_MONTH: 0.0258,
      GLACIER_IR_GB_MONTH: 0.0074,
      EGRESS_PER_GB: 0.138,
    },
  },
] as const;

export function parseAwsRegionCode(input: unknown): AwsRegionCode {
  const parsed = AwsRegionCodeSchema.safeParse(input);
  return parsed.success ? parsed.data : DEFAULT_AWS_REGION;
}

export function getAwsRegionSpec(region?: AwsRegionCode | string | null): AwsRegionSpec {
  const code = parseAwsRegionCode(region);
  return (
    AWS_REGION_CATALOG.find((item) => item.code === code) ??
    AWS_REGION_CATALOG[0]!
  );
}

export function getAwsBucketNameForRegion(
  region?: AwsRegionCode | string | null,
): string {
  const code = parseAwsRegionCode(region);
  return `gitphoto-${code}-vault`;
}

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

export const StorageMigrationQuoteSchema = z.object({
  storedBytes: z.number().int().nonnegative(),
  storedGb: z.number().nonnegative(),
  sourceAwsRegion: AwsRegionCodeSchema,
  targetJurisdiction: R2JurisdictionSchema,
  awsOneTimeEgressRateEurPerGb: z.number().nonnegative(),
  awsOneTimeEgressCents: z.number().int().nonnegative(),
  platformMarginCents: z.number().int().nonnegative(),
  totalCents: z.number().int().nonnegative(),
  currency: z.literal("EUR"),
  isFreeInstantSwitch: z.boolean(),
});
export type StorageMigrationQuote = z.infer<typeof StorageMigrationQuoteSchema>;

/**
 * Computes the transparent one-time cost to migrate a trip from AWS S3 to Cloudflare R2.
 * - If the trip currently has 0 stored bytes, switching to R2 is instant & free (0 €).
 * - Otherwise charges real regional AWS S3 Data Transfer Out (`ratesEur.EGRESS_PER_GB`)
 *   + 15% platform margin, with a 1,50 € floor so Stripe's fixed fee never causes negative margin.
 */
export function calculateStorageMigrationQuote(params: {
  storedBytes: number;
  sourceAwsRegion?: AwsRegionCode | string | null;
  targetJurisdiction?: R2Jurisdiction | string | null;
}): StorageMigrationQuote {
  const storedBytes = Math.max(0, Math.floor(params.storedBytes));
  const storedGb = Number((storedBytes / (1024 * 1024 * 1024)).toFixed(4));
  const regionSpec = getAwsRegionSpec(params.sourceAwsRegion);
  const targetJurisdiction = parseR2Jurisdiction(params.targetJurisdiction);

  if (storedBytes === 0) {
    return StorageMigrationQuoteSchema.parse({
      storedBytes: 0,
      storedGb: 0,
      sourceAwsRegion: regionSpec.code,
      targetJurisdiction,
      awsOneTimeEgressRateEurPerGb: regionSpec.ratesEur.EGRESS_PER_GB,
      awsOneTimeEgressCents: 0,
      platformMarginCents: 0,
      totalCents: 0,
      currency: "EUR",
      isFreeInstantSwitch: true,
    });
  }

  const rawEgressEur = storedGb * regionSpec.ratesEur.EGRESS_PER_GB;
  const awsOneTimeEgressCents = Math.max(1, Math.ceil(rawEgressEur * 100));
  const platformMarginCents = Math.max(
    1,
    Math.ceil(awsOneTimeEgressCents * 0.15),
  );
  const totalCents = Math.max(
    MIGRATION_MIN_FEE_CENTS,
    awsOneTimeEgressCents + platformMarginCents,
  );

  return StorageMigrationQuoteSchema.parse({
    storedBytes,
    storedGb,
    sourceAwsRegion: regionSpec.code,
    targetJurisdiction,
    awsOneTimeEgressRateEurPerGb: regionSpec.ratesEur.EGRESS_PER_GB,
    awsOneTimeEgressCents,
    platformMarginCents,
    totalCents,
    currency: "EUR",
    isFreeInstantSwitch: false,
  });
}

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
  awsRegion: AwsRegionCode;
  awsRegionLabel: string;
  storageTierMb: number;
  retentionDays: number;
  recommendedAwsClass: AwsStorageClass;
  storageDeltaMb: number;
  retentionDeltaDays: number;
  /** Real AWS S3 regional storage cost in cents */
  storageCostCents: number;
  /** Real AWS S3 regional data transfer / egress & requests estimate in cents */
  bandwidthCostCents: number;
  /** Combined real AWS infrastructure cost (storage + egress + requests) in cents */
  awsInfraEstimatedCents: number;
  /** Transparent gitphoto competitive margin (15% over AWS cost) in cents */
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

function getAwsRatePerGbMonthEur(
  storageClass: AwsStorageClass,
  regionSpec: AwsRegionSpec,
): number {
  if (storageClass === "GLACIER_IR") {
    return regionSpec.ratesEur.GLACIER_IR_GB_MONTH;
  }
  if (storageClass === "STANDARD_IA") {
    return regionSpec.ratesEur.STANDARD_IA_GB_MONTH;
  }
  return regionSpec.ratesEur.STANDARD_GB_MONTH;
}

/**
 * Real AWS S3 multi-region cost-plus calculator with a competitive 15% gitphoto margin.
 * Charges only the incremental capacity/duration above the trip's current limits
 * (with Stripe's €0.50 minimum transaction floor when an upgrade is requested).
 */
export function calculateQuotaUpgradeQuote(params: {
  currentLimitBytes: number;
  targetLimitBytes: number;
  currentRetentionDays: number;
  targetRetentionDays: number;
  awsRegion?: AwsRegionCode | string | null;
}): QuotaUpgradeQuote {
  const regionSpec = getAwsRegionSpec(params.awsRegion);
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
  const awsRateEurPerGbMonth = getAwsRatePerGbMonthEur(
    recommendedAwsClass,
    regionSpec,
  );

  const hasAnyUpgrade = storageDeltaMb > 0 || retentionDeltaDays > 0;
  if (!hasAnyUpgrade) {
    return {
      awsRegion: regionSpec.code,
      awsRegionLabel: regionSpec.shortLabel,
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
    regionSpec,
  );

  // Incremental AWS S3 storage cost (GB * months * regional class rate)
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
    regionSpec.ratesEur.EGRESS_PER_GB;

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
    awsRegion: regionSpec.code,
    awsRegionLabel: regionSpec.shortLabel,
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
