import { z } from "zod";
import {
  MARKETPLACE_MIN_PRICE_CENTS,
  MARKETPLACE_MIN_PRICE_EUR,
} from "./plans.js";

export const GearCategorySchema = z.enum([
  "camera",
  "lens",
  "film",
  "filter",
  "bag",
  "accessory",
  "other",
  "general_product",
]);
export type GearCategory = z.infer<typeof GearCategorySchema>;

export const PHOTO_GEAR_CATEGORIES = [
  "camera",
  "lens",
  "film",
  "filter",
  "bag",
  "accessory",
  "other",
] as const;

export const GEAR_CATEGORY_LABELS: Record<GearCategory, string> = {
  camera: "Cámara",
  lens: "Lente / Objetivo",
  film: "Rollo / Película",
  filter: "Filtro",
  bag: "Mochila / Bolsa",
  accessory: "Trípode / Flash / Accesorio",
  other: "Otro material fotográfico",
  general_product: "Otro producto",
};

export const GearConditionSchema = z.enum([
  "mint",
  "excellent",
  "very_good",
  "good",
  "fair",
]);
export type GearCondition = z.infer<typeof GearConditionSchema>;

export const GEAR_CONDITION_LABELS: Record<GearCondition, string> = {
  mint: "Como nuevo (Mint)",
  excellent: "Excelente",
  very_good: "Muy bueno",
  good: "Bueno",
  fair: "Usado con marcas",
};

export const CurrencyCodeSchema = z.enum(["EUR", "USD", "GBP", "CHF"]);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const ListingStatusSchema = z.enum(["available", "reserved", "sold"]);
export type ListingStatus = z.infer<typeof ListingStatusSchema>;

/**
 * Category-specific technical specifications for photographic gear.
 * Each category surfaces only its relevant fields in the UI.
 */
export const GearSpecsSchema = z.object({
  // Common / shared
  year: z.number().int().min(1900).max(2100).optional(),
  material: z.string().max(100).optional(),
  weightGrams: z.number().int().positive().max(50000).optional(),
  includesBox: z.boolean().optional(),
  // Camera & Lens
  mount: z.string().max(60).optional(),
  sensorFormat: z.string().max(60).optional(),
  shutterCount: z.number().int().nonnegative().max(10_000_000).optional(),
  focalLength: z.string().max(40).optional(),
  maxAperture: z.string().max(24).optional(),
  focusType: z.enum(["manual", "autofocus"]).optional(),
  opticalCondition: z.string().max(120).optional(),
  // Lens & Filter
  filterThreadMm: z.number().int().min(18).max(150).optional(),
  filterType: z.string().max(60).optional(),
  strengthOrStops: z.string().max(40).optional(),
  // Film
  filmFormat: z.string().max(40).optional(),
  isoSpeed: z.number().int().min(1).max(102400).optional(),
  exposures: z.number().int().min(1).max(200).optional(),
  expirationDate: z.string().max(20).optional(),
  coldStored: z.boolean().optional(),
  rollsCount: z.number().int().min(1).max(500).optional(),
  // Bag / Backpack
  capacityLiters: z.number().positive().max(200).optional(),
  laptopSizeInches: z.number().min(10).max(20).optional(),
  cameraCapacity: z.string().max(120).optional(),
  weatherSealed: z.boolean().optional(),
  // Accessory / Other
  compatibility: z.string().max(120).optional(),
  // General product (non-photographic marketplace items)
  productType: z.string().max(80).optional(),
  dimensions: z.string().max(80).optional(),
  color: z.string().max(60).optional(),
  warranty: z.string().max(120).optional(),
});
export type GearSpecs = z.infer<typeof GearSpecsSchema>;

/**
 * Optional P2P marketplace sale metadata attached to a GearItem.
 */
export const GearSaleInfoSchema = z.object({
  forSale: z.boolean().default(false),
  status: ListingStatusSchema.default("available"),
  priceCents: z.number().int().positive().optional(),
  currency: CurrencyCodeSchema.default("EUR"),
  shippingCents: z.number().int().nonnegative().default(0),
  condition: GearConditionSchema.default("excellent"),
  description: z.string().max(2500).optional(),
  photos: z.array(z.string().min(1)).max(8).default([]),
  locationCity: z.string().max(120).optional(),
  acceptsEscrow: z.boolean().default(true),
  escrowFeePercent: z.number().min(0).max(15).default(3.5),
}).superRefine((sale, ctx) => {
  if (
    sale.forSale &&
    sale.priceCents !== undefined &&
    sale.priceCents < MARKETPLACE_MIN_PRICE_CENTS
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["priceCents"],
      message: `El precio mínimo publicable en el marketplace es de ${MARKETPLACE_MIN_PRICE_EUR} €.`,
    });
  }
});
export type GearSaleInfo = z.infer<typeof GearSaleInfoSchema>;

export const GearItemSchema = z.object({
  id: z.string().min(1),
  category: GearCategorySchema,
  name: z.string().min(1).max(120),
  brand: z.string().max(80).optional(),
  notes: z.string().max(240).optional(),
  specs: GearSpecsSchema.optional(),
  sale: GearSaleInfoSchema.optional(),
  createdAt: z.string().datetime({ offset: true }).optional(),
});
export type GearItem = z.infer<typeof GearItemSchema>;

/**
 * Formats a single gear item concisely for badges, EXIF stamps, and technical panels.
 */
export function formatGearLabel(item: GearItem): string {
  return item.brand ? `${item.brand} ${item.name}`.trim() : item.name;
}

/**
 * Formats an integer amount in cents into a localized currency display string.
 */
export function formatCurrencyCents(
  cents: number,
  currency: CurrencyCode = "EUR",
): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/**
 * Resolves the effective user avatar following strict priority:
 * custom uploaded/edited avatar ALWAYS overrides inherited OAuth (Google/GitHub) avatar.
 */
export function resolveEffectiveAvatarUrl(profile: {
  customAvatarUrl?: string | null;
  oauthAvatarUrl?: string | null;
  avatarUrl?: string | null;
}): string | null {
  return (
    profile.customAvatarUrl ||
    profile.oauthAvatarUrl ||
    profile.avatarUrl ||
    null
  );
}
