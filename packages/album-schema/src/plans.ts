import { z } from "zod";

export const PlanIdSchema = z.enum([
  "free",
  "archive",
  "photographer_git",
  "studio",
]);
export type PlanId = z.infer<typeof PlanIdSchema>;

export const BillingIntervalSchema = z.enum(["none", "year", "month"]);
export type BillingInterval = z.infer<typeof BillingIntervalSchema>;

export const BadgeTierSchema = z.enum([
  "core_dev",
  "studio",
  "photographer_git",
  "archive",
  "community",
]);
export type BadgeTier = z.infer<typeof BadgeTierSchema>;

/**
 * Strict display priority for user badges:
 * core_dev > studio > photographer_git > archive > community
 */
export const BADGE_PRIORITY_ORDER: readonly BadgeTier[] = [
  "core_dev",
  "studio",
  "photographer_git",
  "archive",
  "community",
] as const;

export const FOUNDER_SLOTS_TOTAL = 100 as const;
export const MARKETPLACE_MIN_PRICE_EUR = 10 as const;
export const MARKETPLACE_MIN_PRICE_CENTS = 1000 as const;
export const CONTRIBUTOR_POOL_BASE_SHARE = 0.15 as const;
export const CONTRIBUTOR_POOL_SCALE_SHARE = 0.2 as const;
export const CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS = 500 as const;
export const CONTRIBUTOR_PAYOUT_THRESHOLD_EUR = 50 as const;
export const CDN_ALERT_THRESHOLD_PERCENT = 80 as const;

export const PlanDefinitionSchema = z.object({
  id: PlanIdSchema,
  name: z.string().min(1),
  tagline: z.string().min(1),
  basePriceEur: z.number().nonnegative(),
  annualMonthlyEquivalentEur: z.number().nonnegative().nullable(),
  annualTotalEur: z.number().nonnegative().nullable(),
  monthlyEur: z.number().nonnegative().nullable(),
  storageLimitGb: z.number().positive(),
  maxTrips: z.number().int().positive().nullable(),
  cdnBandwidthLimitGb: z.number().positive(),
  marketplaceFeeRate: z.number().min(0).max(0.5),
  allowedBillingIntervals: z.array(BillingIntervalSchema).min(1),
  adsEnabled: z.literal(false),
  badge: BadgeTierSchema,
  highlights: z.array(z.string().min(1)).min(1),
});
export type PlanDefinition = z.infer<typeof PlanDefinitionSchema>;

const RAW_PLAN_CATALOG = {
  free: {
    id: "free",
    name: "Gratis",
    tagline: "Empieza a guardar y compartir tu primer viaje sin anuncios.",
    basePriceEur: 0,
    annualMonthlyEquivalentEur: null,
    annualTotalEur: null,
    monthlyEur: null,
    storageLimitGb: 1,
    maxTrips: 1,
    cdnBandwidthLimitGb: 5,
    marketplaceFeeRate: 0.08,
    allowedBillingIntervals: ["none"],
    adsEnabled: false,
    badge: "community",
    highlights: [
      "1 GB de almacenamiento en nube",
      "1 viaje activo",
      "5 GB/mes de tráfico CDN",
      "0 anuncios · Marketplace (8 % comisión, mín. 10 €)",
    ],
  },
  archive: {
    id: "archive",
    name: "Archivo",
    tagline: "Almacenamiento amplio en pago anual sin sobrecoste de pasarela.",
    basePriceEur: 34.8,
    annualMonthlyEquivalentEur: 2.9,
    annualTotalEur: 34.8,
    monthlyEur: null,
    storageLimitGb: 200,
    maxTrips: null,
    cdnBandwidthLimitGb: 200,
    marketplaceFeeRate: 0.08,
    allowedBillingIntervals: ["year"],
    adsEnabled: false,
    badge: "archive",
    highlights: [
      "200 GB de almacenamiento en nube",
      "Viajes ilimitados",
      "200 GB/mes de tráfico CDN",
      "Solo pago anual (34,80 €/año) · 0 anuncios · Marketplace 8 %",
    ],
  },
  photographer_git: {
    id: "photographer_git",
    name: "Fotógrafo + Git",
    tagline: "Flujo Git + Zod, comisión reducida del 3 % y 450 GB.",
    basePriceEur: 82.8,
    annualMonthlyEquivalentEur: 6.9,
    annualTotalEur: 82.8,
    monthlyEur: 7.9,
    storageLimitGb: 450,
    maxTrips: null,
    cdnBandwidthLimitGb: 450,
    marketplaceFeeRate: 0.03,
    allowedBillingIntervals: ["year", "month"],
    adsEnabled: false,
    badge: "photographer_git",
    highlights: [
      "450 GB de almacenamiento + 450 GB/mes CDN",
      "Flujo Git + validación @potoalbum/album-schema",
      "Comisión reducida del 3 % en Marketplace",
      "0 anuncios · Protección y marcas de agua",
    ],
  },
  studio: {
    id: "studio",
    name: "Estudio",
    tagline: "1 TB, White-Label completo, Clients Hub y automatizaciones.",
    basePriceEur: 178.8,
    annualMonthlyEquivalentEur: 14.9,
    annualTotalEur: 178.8,
    monthlyEur: 16.9,
    storageLimitGb: 1000,
    maxTrips: null,
    cdnBandwidthLimitGb: 1000,
    marketplaceFeeRate: 0.03,
    allowedBillingIntervals: ["year", "month"],
    adsEnabled: false,
    badge: "studio",
    highlights: [
      "1 TB (1.000 GB) almacenamiento + 1 TB/mes CDN",
      "White-Label completo y portadas cinematográficas",
      "Clients Hub + campañas de marketing automático",
      "Comisión reducida del 3 % en Marketplace · 0 anuncios",
    ],
  },
} as const;

export const PlanCatalogSchema = z.object({
  free: PlanDefinitionSchema,
  archive: PlanDefinitionSchema,
  photographer_git: PlanDefinitionSchema,
  studio: PlanDefinitionSchema,
});

export const PLAN_CATALOG: Readonly<Record<PlanId, PlanDefinition>> =
  Object.freeze(PlanCatalogSchema.parse(RAW_PLAN_CATALOG));

export const PLAN_CATALOG_LIST: readonly PlanDefinition[] = [
  PLAN_CATALOG.free,
  PLAN_CATALOG.archive,
  PLAN_CATALOG.photographer_git,
  PLAN_CATALOG.studio,
] as const;

export function getPlanDefinition(planId: PlanId): PlanDefinition {
  return PLAN_CATALOG[planId];
}

export function resolveHighestPriorityBadge(
  badges: readonly BadgeTier[],
): BadgeTier {
  for (const tier of BADGE_PRIORITY_ORDER) {
    if (badges.includes(tier)) return tier;
  }
  return "community";
}

export function isBillingIntervalAllowedForPlan(
  planId: PlanId,
  billingInterval: BillingInterval,
): boolean {
  return PLAN_CATALOG[planId].allowedBillingIntervals.includes(billingInterval);
}

export const SubscriptionCheckoutRequestSchema = z
  .object({
    planId: PlanIdSchema,
    billingInterval: BillingIntervalSchema,
  })
  .superRefine((data, ctx) => {
    const plan = PLAN_CATALOG[data.planId];
    if (!plan.allowedBillingIntervals.includes(data.billingInterval)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["billingInterval"],
        message:
          data.planId === "archive" && data.billingInterval === "month"
            ? "El plan Archivo solo admite facturación anual (34,80 €/año) para evitar 12 comisiones fijas de 0,25 €."
            : `El intervalo "${data.billingInterval}" no está permitido para el plan "${data.planId}".`,
      });
    }
  });
export type SubscriptionCheckoutRequest = z.infer<
  typeof SubscriptionCheckoutRequestSchema
>;

export function parseSubscriptionCheckoutRequest(
  input: unknown,
): SubscriptionCheckoutRequest {
  return SubscriptionCheckoutRequestSchema.parse(input);
}

/**
 * Validates any publishable marketplace product or pack against the strict
 * 10 € minimum price floor (`MARKETPLACE_MIN_PRICE_EUR`).
 */
export const MarketplacePublishableProductSchema = z.object({
  id: z.string().min(1).optional(),
  title: z.string().min(1).max(160),
  kind: z.enum([
    "print",
    "pack",
    "digital_download",
    "usage_license",
    "merch",
    "gear",
  ]),
  priceEur: z
    .number()
    .finite()
    .min(
      MARKETPLACE_MIN_PRICE_EUR,
      `El precio mínimo publicable en el marketplace es de ${MARKETPLACE_MIN_PRICE_EUR} €.`,
    ),
  currency: z.literal("EUR").default("EUR"),
});
export type MarketplacePublishableProduct = z.infer<
  typeof MarketplacePublishableProductSchema
>;

export function parseMarketplacePublishableProduct(
  input: unknown,
): MarketplacePublishableProduct {
  return MarketplacePublishableProductSchema.parse(input);
}

export const MarketplaceConnectCheckoutRequestSchema = z.object({
  productTitle: z.string().min(1).max(160),
  amountEur: z
    .number()
    .finite()
    .min(
      MARKETPLACE_MIN_PRICE_EUR,
      `Las ventas en el marketplace requieren un importe mínimo de ${MARKETPLACE_MIN_PRICE_EUR} €.`,
    ),
  sellerPlanId: PlanIdSchema.default("free"),
  connectedAccountId: z.string().min(3).max(120),
  orderId: z.string().min(1).max(120).optional(),
});
export type MarketplaceConnectCheckoutRequest = z.infer<
  typeof MarketplaceConnectCheckoutRequestSchema
>;

export function parseMarketplaceConnectCheckoutRequest(
  input: unknown,
): MarketplaceConnectCheckoutRequest {
  return MarketplaceConnectCheckoutRequestSchema.parse(input);
}

/**
 * Calculates Stripe Connect Direct Charge cents & platform application_fee_amount
 * based on the seller's plan (`marketplaceFeeRate`: 0.08 or 0.03) enforcing >= 10 €.
 */
export function calculateMarketplaceDirectCharge(params: {
  amountEur: number;
  sellerPlanId: PlanId;
}): {
  amountCents: number;
  marketplaceFeeRate: number;
  applicationFeeAmountCents: number;
  sellerGrossBeforeStripeFeesCents: number;
} {
  if (!Number.isFinite(params.amountEur) || params.amountEur < MARKETPLACE_MIN_PRICE_EUR) {
    throw new Error(
      `El precio mínimo en el marketplace es de ${MARKETPLACE_MIN_PRICE_EUR} €.`,
    );
  }
  const amountCents = Math.round(params.amountEur * 100);
  const marketplaceFeeRate = PLAN_CATALOG[params.sellerPlanId].marketplaceFeeRate;
  const applicationFeeAmountCents = Math.round(amountCents * marketplaceFeeRate);
  return {
    amountCents,
    marketplaceFeeRate,
    applicationFeeAmountCents,
    sellerGrossBeforeStripeFeesCents: amountCents - applicationFeeAmountCents,
  };
}

export const ActivePaidSubscribersSchema = z.number().int().nonnegative();

export type ContributorPoolShare =
  | typeof CONTRIBUTOR_POOL_BASE_SHARE
  | typeof CONTRIBUTOR_POOL_SCALE_SHARE;

/**
 * Pure helper resolving the tiered contributor pool share over real gross margin:
 * - 15% base share up to and including 500 active paid subscribers
 * - 20% scale share strictly above 500 active paid subscribers (> 500)
 */
export function resolveContributorPoolShare(
  activePaidSubscribers: number,
): ContributorPoolShare {
  const validatedCount = ActivePaidSubscribersSchema.parse(activePaidSubscribers);
  return validatedCount > CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS
    ? CONTRIBUTOR_POOL_SCALE_SHARE
    : CONTRIBUTOR_POOL_BASE_SHARE;
}

/**
 * Pure calculation of the tiered contributor pool over real gross margin:
 * grossMarginEur = netSubscriptionRevenueEur - actualStripeFeesEur - storageCostEur - cdnEgressCostEur
 * share = resolveContributorPoolShare(activePaidSubscribers) // 0.15 base, 0.20 if > 500 paid subscribers
 * contributorPoolEur = Math.max(0, Number((grossMarginEur * share).toFixed(2)))
 */
export const ContributorPoolInputSchema = z.object({
  netSubscriptionRevenueEur: z.number().finite().nonnegative(),
  actualStripeFeesEur: z.number().finite().nonnegative(),
  storageCostEur: z.number().finite().nonnegative(),
  cdnEgressCostEur: z.number().finite().nonnegative(),
  activePaidSubscribers: ActivePaidSubscribersSchema.optional().default(0),
});
export type ContributorPoolInput = z.input<typeof ContributorPoolInputSchema>;
export type ParsedContributorPoolInput = z.output<
  typeof ContributorPoolInputSchema
>;

export interface ContributorPoolResult {
  contributorPoolEur: number;
  appliedShare: ContributorPoolShare;
}

export function calculateContributorPoolEur(
  input: ContributorPoolInput,
): ContributorPoolResult {
  const validated = ContributorPoolInputSchema.parse(input);
  const appliedShare = resolveContributorPoolShare(
    validated.activePaidSubscribers,
  );
  const grossMarginEur =
    validated.netSubscriptionRevenueEur -
    validated.actualStripeFeesEur -
    validated.storageCostEur -
    validated.cdnEgressCostEur;
  const contributorPoolEur = Math.max(
    0,
    Number((grossMarginEur * appliedShare).toFixed(2)),
  );
  return {
    contributorPoolEur,
    appliedShare,
  };
}

export interface ContributorPoolBreakdown extends ParsedContributorPoolInput {
  grossMarginEur: number;
  appliedShare: ContributorPoolShare;
  contributorPoolEur: number;
  scaleThresholdSubscribers: typeof CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS;
  subscribersRemainingForScale: number;
  scaleProgressPercent: number;
  payoutThresholdEur: number;
  isPayoutEligible: boolean;
}

export function calculateContributorPoolBreakdown(
  input: ContributorPoolInput,
): ContributorPoolBreakdown {
  const validated = ContributorPoolInputSchema.parse(input);
  const grossMarginEur = Number(
    (
      validated.netSubscriptionRevenueEur -
      validated.actualStripeFeesEur -
      validated.storageCostEur -
      validated.cdnEgressCostEur
    ).toFixed(2),
  );
  const { contributorPoolEur, appliedShare } =
    calculateContributorPoolEur(validated);
  const subscribersRemainingForScale = Math.max(
    0,
    CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS + 1 - validated.activePaidSubscribers,
  );
  const scaleProgressPercent = Math.min(
    100,
    Number(
      (
        (validated.activePaidSubscribers /
          CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS) *
        100
      ).toFixed(1),
    ),
  );
  return {
    ...validated,
    grossMarginEur,
    appliedShare,
    contributorPoolEur,
    scaleThresholdSubscribers: CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS,
    subscribersRemainingForScale,
    scaleProgressPercent,
    payoutThresholdEur: CONTRIBUTOR_PAYOUT_THRESHOLD_EUR,
    isPayoutEligible: contributorPoolEur >= CONTRIBUTOR_PAYOUT_THRESHOLD_EUR,
  };
}
