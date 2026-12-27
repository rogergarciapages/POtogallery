import { z } from "zod";

export const WatermarkTypeSchema = z.enum(["text", "logo"]);
export type WatermarkType = z.infer<typeof WatermarkTypeSchema>;

export const WatermarkPositionSchema = z.enum([
  "center",
  "bottom_right",
  "bottom_left",
  "tiled",
]);
export type WatermarkPosition = z.infer<typeof WatermarkPositionSchema>;

/**
 * SmugMug-grade content protection: watermarks, right-click guard with custom
 * notice, and gallery-level password access control.
 */
export const GalleryProtectionConfigSchema = z.object({
  watermarkEnabled: z.boolean().default(false),
  watermarkType: WatermarkTypeSchema.default("text"),
  watermarkText: z.string().max(80).default("© POtoalbum"),
  watermarkLogoUrl: z.string().max(500).nullable().optional(),
  watermarkPosition: WatermarkPositionSchema.default("tiled"),
  watermarkOpacity: z.number().min(0.08).max(0.85).default(0.32),
  rightClickProtected: z.boolean().default(false),
  rightClickMessage: z
    .string()
    .max(220)
    .default(
      "© Fotografía protegida. Puedes adquirir copias originales en la tienda de esta galería.",
    ),
  passwordEnabled: z.boolean().default(false),
  accessPassword: z.string().max(64).nullable().optional(),
});
export type GalleryProtectionConfig = z.infer<
  typeof GalleryProtectionConfigSchema
>;

export const DEFAULT_GALLERY_PROTECTION_CONFIG: GalleryProtectionConfig = {
  watermarkEnabled: false,
  watermarkType: "text",
  watermarkText: "© POtoalbum",
  watermarkLogoUrl: null,
  watermarkPosition: "tiled",
  watermarkOpacity: 0.32,
  rightClickProtected: false,
  rightClickMessage:
    "© Fotografía protegida. Puedes adquirir copias originales en la tienda de esta galería.",
  passwordEnabled: false,
  accessPassword: null,
};

/**
 * White-label identity for photographers, studios, and brands presenting
 * galleries, trips, client deliveries, or product shoots under their own brand.
 */
export const GalleryWhiteLabelConfigSchema = z.object({
  enabled: z.boolean().default(false),
  brandName: z.string().max(100).nullable().optional(),
  brandLogoUrl: z.string().max(500).nullable().optional(),
  brandTagline: z.string().max(160).nullable().optional(),
  brandWebsiteUrl: z.string().max(300).nullable().optional(),
  customDomainLabel: z.string().max(120).nullable().optional(),
  primaryBrandColorHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Expected #RRGGBB hex color")
    .nullable()
    .optional(),
  customFontFamily: z.string().max(100).nullable().optional(),
  customFontCssUrl: z.string().max(500).nullable().optional(),
  hidePlatformBranding: z.boolean().default(false),
});
export type GalleryWhiteLabelConfig = z.infer<
  typeof GalleryWhiteLabelConfigSchema
>;

export const DEFAULT_GALLERY_WHITELABEL_CONFIG: GalleryWhiteLabelConfig = {
  enabled: false,
  brandName: null,
  brandLogoUrl: null,
  brandTagline: null,
  brandWebsiteUrl: null,
  customDomainLabel: null,
  primaryBrandColorHex: null,
  customFontFamily: null,
  customFontCssUrl: null,
  hidePlatformBranding: false,
};

/**
 * Cinematic gallery covers (Pic-Time inspired editorial & immersive headers).
 */
export const CinematicCoverStyleSchema = z.enum([
  "editorial_minimal",
  "cinematic_fullbleed",
  "split_editorial",
  "framed_film",
  "triptych_mosaic",
]);
export type CinematicCoverStyle = z.infer<typeof CinematicCoverStyleSchema>;

export const CINEMATIC_COVER_CATALOG: readonly {
  id: CinematicCoverStyle;
  label: string;
  description: string;
}[] = [
  {
    id: "editorial_minimal",
    label: "Editorial clásico",
    description: "Tipografía protagonista sobre lienzo limpio con mucho aire.",
  },
  {
    id: "cinematic_fullbleed",
    label: "Cine pantalla completa",
    description: "Portada inmersiva a sangre completa con degradado sutil.",
  },
  {
    id: "split_editorial",
    label: "Revista dividida",
    description: "Mitad fotografía vertical, mitad titular y relato editorial.",
  },
  {
    id: "framed_film",
    label: "Marco de galería",
    description: "Portada enmarcada con pasepartú limpio estilo exposición.",
  },
  {
    id: "triptych_mosaic",
    label: "Tríptico inmersivo",
    description: "Composición multi-imagen con 3 fotografías destacadas.",
  },
] as const;

/**
 * Per-photo granular privacy level (SmugMug-style single-item privacy & locks).
 */
export const MediaPrivacyLevelSchema = z.enum([
  "inherit",
  "hidden_from_guests",
  "password_protected",
]);
export type MediaPrivacyLevel = z.infer<typeof MediaPrivacyLevelSchema>;

/**
 * Pic-Time-grade Marketing Automation Campaigns (Lifecycle + Seasonal).
 */
export const MarketingCampaignPresetSchema = z.enum([
  "early_bird",
  "print_incentive",
  "gallery_expiration",
  "abandoned_cart",
  "rolling_publish",
  "anniversary_gift",
  "simple_sales",
  "valentines",
  "mothers_day",
  "black_friday",
  "holiday_season",
]);
export type MarketingCampaignPreset = z.infer<
  typeof MarketingCampaignPresetSchema
>;

export const MarketingCampaignCategorySchema = z.enum([
  "lifecycle",
  "seasonal",
]);
export type MarketingCampaignCategory = z.infer<
  typeof MarketingCampaignCategorySchema
>;

export const MarketingCampaignSchema = z.object({
  id: z.string().min(1),
  preset: MarketingCampaignPresetSchema,
  category: MarketingCampaignCategorySchema,
  enabled: z.boolean().default(false),
  title: z.string().min(1).max(100),
  headline: z.string().min(1).max(160),
  message: z.string().max(320),
  discountPercent: z.number().int().min(0).max(80).default(15),
  couponCode: z.string().min(2).max(24).default("PRINT15"),
  triggerSummary: z.string().max(140),
  durationDays: z.number().int().min(1).max(365).default(7),
});
export type MarketingCampaign = z.infer<typeof MarketingCampaignSchema>;

export const MARKETING_CAMPAIGN_TEMPLATES: readonly MarketingCampaign[] = [
  {
    id: "camp-early-bird",
    preset: "early_bird",
    category: "lifecycle",
    enabled: false,
    title: "Early Bird",
    headline: "15% de descuento de bienvenida en tus primeras copias",
    message:
      "Celebra el estreno de tu galería: encarga tus prints, álbumes o productos durante las primeras 72 horas con descuento directo.",
    discountPercent: 15,
    couponCode: "EARLY15",
    triggerSummary: "Al publicar la galería (primeros 3 días)",
    durationDays: 3,
  },
  {
    id: "camp-abandoned-cart",
    preset: "abandoned_cart",
    category: "lifecycle",
    enabled: false,
    title: "Carrito abandonado",
    headline: "Tus fotografías te esperan — 10% extra para completar tu pedido",
    message:
      "Detectamos productos guardados en el carrito de la galería y activamos un incentivo suave para finalizar el pedido.",
    discountPercent: 10,
    couponCode: "VUELVE10",
    triggerSummary: "Cuando quedan artículos sin finalizar en el carrito",
    durationDays: 5,
  },
  {
    id: "camp-print-incentive",
    preset: "print_incentive",
    category: "lifecycle",
    enabled: false,
    title: "Print Incentive",
    headline: "Crédito especial para imprimir tus favoritas en Fine Art",
    message:
      "Convierte las fotos marcadas como favoritas en copias de archivo, tazas o calendarios con ventaja exclusiva.",
    discountPercent: 20,
    couponCode: "FINEART20",
    triggerSummary: "Al marcar 3 o más fotografías como favoritas",
    durationDays: 7,
  },
  {
    id: "camp-gallery-expiration",
    preset: "gallery_expiration",
    category: "lifecycle",
    enabled: false,
    title: "Últimos días de galería",
    headline: "Última oportunidad antes de archivar esta galería",
    message:
      "Recuerda descargar tus archivos y pedir copias físicas antes de que venza el enlace temporal.",
    discountPercent: 15,
    couponCode: "ULTIMOS15",
    triggerSummary: "7 días antes de la fecha límite del enlace temporal",
    durationDays: 7,
  },
  {
    id: "camp-rolling-publish",
    preset: "rolling_publish",
    category: "lifecycle",
    enabled: false,
    title: "Rolling Publish",
    headline: "Nuevas fotografías añadidas a tu historia",
    message:
      "Publicación progresiva por capítulos (adelanto rápido + galería completa) con oferta activa en cada entrega.",
    discountPercent: 10,
    couponCode: "ADELANTO10",
    triggerSummary: "Al añadir nuevos capítulos o fotos a la galería",
    durationDays: 4,
  },
  {
    id: "camp-anniversary",
    preset: "anniversary_gift",
    category: "lifecycle",
    enabled: false,
    title: "Regalo de aniversario",
    headline: "Un año después: revive el recuerdo en papel",
    message:
      "Campaña automática en el aniversario del viaje o evento con descuento en álbumes, calendarios y prints.",
    discountPercent: 20,
    couponCode: "ANIVERSARIO20",
    triggerSummary: "Al cumplirse 1 año de la fecha del viaje o evento",
    durationDays: 10,
  },
  {
    id: "camp-simple-sales",
    preset: "simple_sales",
    category: "lifecycle",
    enabled: false,
    title: "Simple Sales System",
    headline: "Pack colección completa + copias Fine Art",
    message:
      "Oferta guiada pensada para maximizar ventas de cada sesión sin presión comercial.",
    discountPercent: 15,
    couponCode: "PACK15",
    triggerSummary: "Activa durante toda la entrega al cliente",
    durationDays: 14,
  },
  {
    id: "camp-valentines",
    preset: "valentines",
    category: "seasonal",
    enabled: false,
    title: "San Valentín",
    headline: "Regala un recuerdo enmarcado este San Valentín",
    message:
      "Edición especial de copias Fine Art, marcos y álbumes con envío prioritario para el 14 de febrero.",
    discountPercent: 20,
    couponCode: "LOVE20",
    triggerSummary: "Campaña estacional · Febrero",
    durationDays: 14,
  },
  {
    id: "camp-mothers-day",
    preset: "mothers_day",
    category: "seasonal",
    enabled: false,
    title: "Día de la Madre",
    headline: "Detalles fotográficos hechos para durar",
    message:
      "Calendarios, prints y álbumes personalizados con entrega garantizada para el Día de la Madre.",
    discountPercent: 20,
    couponCode: "MAMA20",
    triggerSummary: "Campaña estacional · Mayo",
    durationDays: 14,
  },
  {
    id: "camp-black-friday",
    preset: "black_friday",
    category: "seasonal",
    enabled: false,
    title: "Black Friday",
    headline: "Semana Black Friday · -25% en toda la tienda de la galería",
    message:
      "La mayor promoción anual en impresiones Fine Art, pósters, camisetas, mugs y descargas originales.",
    discountPercent: 25,
    couponCode: "BF25",
    triggerSummary: "Campaña estacional · Noviembre",
    durationDays: 7,
  },
  {
    id: "camp-holiday",
    preset: "holiday_season",
    category: "seasonal",
    enabled: false,
    title: "Navidad y Reyes",
    headline: "Calendarios y copias de regalo para estas fiestas",
    message:
      "Regala momentos reales impresos en calidad de galería con descuento especial de temporada.",
    discountPercent: 20,
    couponCode: "FIESTAS20",
    triggerSummary: "Campaña estacional · Diciembre",
    durationDays: 21,
  },
] as const;

export function parseGalleryProtectionConfig(
  input: unknown,
): GalleryProtectionConfig {
  return GalleryProtectionConfigSchema.parse(input ?? {});
}

export function parseGalleryWhiteLabelConfig(
  input: unknown,
): GalleryWhiteLabelConfig {
  return GalleryWhiteLabelConfigSchema.parse(input ?? {});
}

export function parseMarketingCampaigns(input: unknown): MarketingCampaign[] {
  if (!Array.isArray(input)) return [];
  const valid: MarketingCampaign[] = [];
  for (const item of input) {
    const parsed = MarketingCampaignSchema.safeParse(item);
    if (parsed.success) valid.push(parsed.data);
  }
  return valid;
}

export function getActiveGalleryCampaign(
  campaigns: MarketingCampaign[] | null | undefined,
): MarketingCampaign | null {
  if (!campaigns || campaigns.length === 0) return null;
  return campaigns.find((c) => c.enabled) ?? null;
}
