import { z } from "zod";
import {
  AWS_EU_WEST_1_RATES_EUR,
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_GALLERY_RETENTION_DAYS,
  QuotaPaymentMethodSchema,
  QuotaPaymentStatusSchema,
  REFERENCE_BTC_EUR,
  REFERENCE_ETH_EUR,
} from "./quota-scaling.js";

export const SubscriptionTierSchema = z.enum(["free", "premium"]);
export type SubscriptionTier = z.infer<typeof SubscriptionTierSchema>;

export const BillingCycleSchema = z.enum(["monthly", "annual"]);
export type BillingCycle = z.infer<typeof BillingCycleSchema>;

export const AdPlacementSchema = z.enum([
  "dashboard_inline",
  "dashboard_footer",
]);
export type AdPlacement = z.infer<typeof AdPlacementSchema>;

/**
 * Competitive, real AWS S3 eu-west-1 grounded Premium Sin Anuncios parameters:
 * - Free: 5 MB / viaje, 10 días retención, 50 MB cuenta, 5 GB ancho de banda, Google AdSense discreto en dashboard
 * - Premium Sin Anuncios (€4,90/mes o €49/año): 0 anuncios, 5 GB / viaje (×1.000),
 *   50 GB globales AWS S3 eu-west-1, 365 días retención automática (STANDARD_IA), 50 GB ancho de banda.
 */
export const FREE_ACCOUNT_STORAGE_CAP_BYTES = 50 * 1024 * 1024; // 50 MB
export const FREE_BANDWIDTH_LIMIT_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB

export const PREMIUM_TRIP_LIMIT_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB por viaje
export const PREMIUM_TRIP_RETENTION_DAYS = 365; // 1 año de retención por defecto
export const PREMIUM_ACCOUNT_STORAGE_CAP_BYTES = 50 * 1024 * 1024 * 1024; // 50 GB globales en AWS S3
export const PREMIUM_BANDWIDTH_LIMIT_BYTES = 50 * 1024 * 1024 * 1024; // 50 GB ancho de banda
export const PREMIUM_AWS_STORAGE_CLASS = "STANDARD_IA" as const;

export const PREMIUM_PRICING_EUR_CENTS = {
  monthly: 490, // €4,90 / mes
  annual: 4900, // €49,00 / año (equiv. €4,08 / mes — ahorras 2 meses / ~17%)
} as const;

export const UserSubscriptionStateSchema = z.object({
  tier: SubscriptionTierSchema.default("free"),
  adFreeEnabled: z.boolean().default(false),
  billingCycle: BillingCycleSchema.nullable().optional(),
  activatedAt: z.string().datetime().nullable().optional(),
  renewsAt: z.string().datetime().nullable().optional(),
  accountStorageCapBytes: z
    .number()
    .int()
    .positive()
    .default(FREE_ACCOUNT_STORAGE_CAP_BYTES),
});
export type UserSubscriptionState = z.infer<typeof UserSubscriptionStateSchema>;

export const PremiumCheckoutRequestSchema = z.object({
  billingCycle: BillingCycleSchema,
  paymentMethod: QuotaPaymentMethodSchema,
});
export type PremiumCheckoutRequest = z.infer<
  typeof PremiumCheckoutRequestSchema
>;

export const PremiumConfirmRequestSchema = z.object({
  orderId: z.string().uuid(),
  txHash: z.string().max(140).optional(),
  stripeSessionId: z.string().max(140).optional(),
});
export type PremiumConfirmRequest = z.infer<typeof PremiumConfirmRequestSchema>;

export const PremiumManageRequestSchema = z.object({
  action: z.enum(["switch_cycle", "deactivate"]),
  billingCycle: BillingCycleSchema.optional(),
});
export type PremiumManageRequest = z.infer<typeof PremiumManageRequestSchema>;

export const PremiumSubscriptionOrderSchema = z.object({
  id: z.string().min(1),
  orderCode: z.string().min(1),
  userId: z.string().min(1),
  billingCycle: BillingCycleSchema,
  amountCents: z.number().int().positive(),
  currency: z.literal("EUR").default("EUR"),
  paymentMethod: QuotaPaymentMethodSchema,
  paymentStatus: QuotaPaymentStatusSchema,
  paymentReference: z.string().nullable().optional(),
  cryptoAmount: z.string().nullable().optional(),
  cryptoAddress: z.string().nullable().optional(),
  upgradedTripsCount: z.number().int().nonnegative().default(0),
  createdAt: z.string().datetime(),
  completedAt: z.string().datetime().nullable().optional(),
});
export type PremiumSubscriptionOrder = z.infer<
  typeof PremiumSubscriptionOrderSchema
>;

export function parsePremiumCheckoutRequest(
  input: unknown,
): PremiumCheckoutRequest {
  return PremiumCheckoutRequestSchema.parse(input);
}

export function parsePremiumConfirmRequest(
  input: unknown,
): PremiumConfirmRequest {
  return PremiumConfirmRequestSchema.parse(input);
}

export function parsePremiumManageRequest(
  input: unknown,
): PremiumManageRequest {
  return PremiumManageRequestSchema.parse(input);
}

export function parseUserSubscriptionState(
  input: unknown,
): UserSubscriptionState {
  return UserSubscriptionStateSchema.parse(input);
}

export function parsePremiumSubscriptionOrder(
  input: unknown,
): PremiumSubscriptionOrder {
  return PremiumSubscriptionOrderSchema.parse(input);
}

export function isUserPremiumActive(
  state: Pick<UserSubscriptionState, "tier" | "adFreeEnabled"> | null | undefined,
): boolean {
  return Boolean(state && state.tier === "premium" && state.adFreeEnabled);
}

export function resolveTripDefaultLimits(isPremium: boolean): {
  storageLimitBytes: number;
  retentionDays: number;
  awsStorageClass: "STANDARD" | "STANDARD_IA";
} {
  if (isPremium) {
    return {
      storageLimitBytes: PREMIUM_TRIP_LIMIT_BYTES,
      retentionDays: PREMIUM_TRIP_RETENTION_DAYS,
      awsStorageClass: PREMIUM_AWS_STORAGE_CLASS,
    };
  }
  return {
    storageLimitBytes: DEFAULT_GALLERY_LIMIT_BYTES,
    retentionDays: DEFAULT_GALLERY_RETENTION_DAYS,
    awsStorageClass: "STANDARD",
  };
}

export interface PremiumPlanQuote {
  billingCycle: BillingCycle;
  amountCents: number;
  monthlyEquivalentCents: number;
  annualSavingsPercent: number;
  includedStorageGb: number;
  perTripStorageGb: number;
  perTripRetentionDays: number;
  includedBandwidthGb: number;
  estimatedAwsInfraMonthlyCents: number;
  btcAmount: string;
  ethAmount: string;
}

/**
 * Computes transparent pricing & real AWS S3 eu-west-1 cost reference for
 * POtoalbum Premium Sin Anuncios.
 */
export function calculatePremiumPlanQuote(
  billingCycle: BillingCycle,
): PremiumPlanQuote {
  const amountCents = PREMIUM_PRICING_EUR_CENTS[billingCycle];
  const monthlyEquivalentCents =
    billingCycle === "annual"
      ? Math.round(PREMIUM_PRICING_EUR_CENTS.annual / 12)
      : PREMIUM_PRICING_EUR_CENTS.monthly;

  const fullYearMonthly = PREMIUM_PRICING_EUR_CENTS.monthly * 12;
  const annualSavingsPercent = Math.round(
    ((fullYearMonthly - PREMIUM_PRICING_EUR_CENTS.annual) / fullYearMonthly) *
      100,
  );

  // Real AWS S3 eu-west-1 reference for 50 GB Standard-IA + ~12 GB monthly egress
  const estimatedAwsMonthlyEur =
    50 * AWS_EU_WEST_1_RATES_EUR.STANDARD_IA_GB_MONTH +
    12 * AWS_EU_WEST_1_RATES_EUR.EGRESS_PER_GB;
  const estimatedAwsInfraMonthlyCents = Math.round(
    estimatedAwsMonthlyEur * 100,
  );

  const eurAmount = amountCents / 100;
  return {
    billingCycle,
    amountCents,
    monthlyEquivalentCents,
    annualSavingsPercent,
    includedStorageGb: Math.round(
      PREMIUM_ACCOUNT_STORAGE_CAP_BYTES / (1024 * 1024 * 1024),
    ),
    perTripStorageGb: Math.round(
      PREMIUM_TRIP_LIMIT_BYTES / (1024 * 1024 * 1024),
    ),
    perTripRetentionDays: PREMIUM_TRIP_RETENTION_DAYS,
    includedBandwidthGb: Math.round(
      PREMIUM_BANDWIDTH_LIMIT_BYTES / (1024 * 1024 * 1024),
    ),
    estimatedAwsInfraMonthlyCents,
    btcAmount: (eurAmount / REFERENCE_BTC_EUR).toFixed(8),
    ethAmount: (eurAmount / REFERENCE_ETH_EUR).toFixed(6),
  };
}
