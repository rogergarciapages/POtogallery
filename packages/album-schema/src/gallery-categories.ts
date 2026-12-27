import { z } from "zod";

export const GalleryCategorySchema = z.enum([
  "trip",
  "client",
  "event",
  "studio",
  "product",
  "general",
]);
export type GalleryCategory = z.infer<typeof GalleryCategorySchema>;

export const GalleryShareModeSchema = z.enum([
  "private",
  "indefinite",
  "timed",
]);
export type GalleryShareMode = z.infer<typeof GalleryShareModeSchema>;

export const GalleryCardWidthSchema = z.enum(["full", "partial"]);
export type GalleryCardWidth = z.infer<typeof GalleryCardWidthSchema>;

export const MerchProductTypeSchema = z.enum([
  "print",
  "mug",
  "tshirt",
  "calendar",
  "poster",
  "digital_download",
]);
export type MerchProductType = z.infer<typeof MerchProductTypeSchema>;

export const ResellerPlatformSchema = z.enum([
  "pixabay",
  "adobe_stock",
  "shutterstock",
  "unsplash_plus",
  "getty",
]);
export type ResellerPlatform = z.infer<typeof ResellerPlatformSchema>;

export const GalleryResellerLinkSchema = z.object({
  platform: ResellerPlatformSchema,
  url: z.string().url("URL válida requerida"),
  label: z.string().max(80).nullable().optional(),
  comingSoon: z.boolean().default(true),
});
export type GalleryResellerLink = z.infer<typeof GalleryResellerLinkSchema>;

export const ClientDeliveryStatusSchema = z.enum([
  "proof",
  "selection",
  "delivered",
]);
export type ClientDeliveryStatus = z.infer<typeof ClientDeliveryStatusSchema>;

export const GalleryCategoryMetaSchema = z.object({
  cardWidth: GalleryCardWidthSchema.default("full"),
  showCategoryCard: z.boolean().default(true),
  // Event gallery card fields
  eventDate: z.string().max(32).nullable().optional(),
  eventStartTime: z.string().max(16).nullable().optional(),
  eventEndTime: z.string().max(16).nullable().optional(),
  eventVenue: z.string().max(140).nullable().optional(),
  eventHost: z.string().max(120).nullable().optional(),
  eventNote: z.string().max(280).nullable().optional(),
  // Client gallery card fields
  clientName: z.string().max(120).nullable().optional(),
  projectCode: z.string().max(60).nullable().optional(),
  deliveryStatus: ClientDeliveryStatusSchema.nullable().optional(),
  allowHighResDownload: z.boolean().default(true),
  // Studio gallery card fields
  studioName: z.string().max(120).nullable().optional(),
  lightingSetup: z.string().max(160).nullable().optional(),
  backdrop: z.string().max(120).nullable().optional(),
  sessionDate: z.string().max(32).nullable().optional(),
  // Product gallery card fields
  brandName: z.string().max(120).nullable().optional(),
  collectionName: z.string().max(120).nullable().optional(),
  skuOrReference: z.string().max(80).nullable().optional(),
  campaignSeason: z.string().max(80).nullable().optional(),
  // General gallery merch & resellers (Pixabay Coming soon)
  merchEnabled: z.boolean().default(false),
  enabledMerchProducts: z
    .array(MerchProductTypeSchema)
    .default(["print", "mug", "tshirt", "calendar"]),
  merchPricesCents: z
    .record(z.string(), z.number().int().positive())
    .default({}),
  resellerLinks: z.array(GalleryResellerLinkSchema).default([]),
  // Trip gallery fields
  regionLabel: z.string().max(120).nullable().optional(),
  seasonLabel: z.string().max(80).nullable().optional(),
});
export type GalleryCategoryMeta = z.infer<typeof GalleryCategoryMetaSchema>;

export const DEFAULT_GALLERY_CATEGORY_META: GalleryCategoryMeta = {
  cardWidth: "full",
  showCategoryCard: true,
  allowHighResDownload: true,
  merchEnabled: false,
  enabledMerchProducts: ["print", "mug", "tshirt", "calendar"],
  merchPricesCents: {},
  resellerLinks: [],
};

export const GALLERY_CATEGORY_CATALOG: readonly {
  id: GalleryCategory;
  label: string;
  shortLabel: string;
  description: string;
  highlights: string;
}[] = [
  {
    id: "trip",
    label: "Viajes",
    shortLabel: "Viajes",
    description:
      "Agrupa rutas, capítulos y diarios fotográficos con herencia de estilo.",
    highlights: "Capítulos por viaje · Notas y relatos",
  },
  {
    id: "client",
    label: "Galería de clientes",
    shortLabel: "Clientes",
    description:
      "Entrega limpia para clientes con ficha de proyecto, estado y descarga.",
    highlights: "Ficha de entrega · Enlace privado o temporal",
  },
  {
    id: "event",
    label: "Galería de evento",
    shortLabel: "Evento",
    description:
      "Bodas, conciertos o inauguraciones con tarjeta de fecha, hora y lugar.",
    highlights: "Tarjeta de fecha/hora (ancho completo o parcial)",
  },
  {
    id: "studio",
    label: "Galería de estudio",
    shortLabel: "Estudio",
    description:
      "Sesiones editoriales y retrato con ficha opcional de iluminación y fondo.",
    highlights: "Ficha técnica de set e iluminación",
  },
  {
    id: "product",
    label: "Galería de producto",
    shortLabel: "Producto",
    description:
      "Catálogo visual para marcas y e-commerce con referencia de colección/SKU.",
    highlights: "Ficha de marca, colección y campaña",
  },
  {
    id: "general",
    label: "Galería general + Tienda",
    shortLabel: "General / Tienda",
    description:
      "Obra abierta con venta de prints, mugs, camisetas y calendarios + resellers.",
    highlights: "Merchandising directo · Pixabay (Coming soon)",
  },
] as const;

export const MERCH_PRODUCT_CATALOG: readonly {
  id: MerchProductType;
  label: string;
  description: string;
  defaultPriceCents: number;
}[] = [
  {
    id: "print",
    label: "Print Fine Art",
    description: "Papel algodón 310 g con tintas de archivo",
    defaultPriceCents: 4500,
  },
  {
    id: "mug",
    label: "Taza / Mug",
    description: "Cerámica mate 330 ml resistente al lavavajillas",
    defaultPriceCents: 1800,
  },
  {
    id: "tshirt",
    label: "Camiseta",
    description: "Algodón orgánico 220 g con estampado de alta definición",
    defaultPriceCents: 2900,
  },
  {
    id: "calendar",
    label: "Calendario",
    description: "Edición de pared o escritorio con 12 meses de la galería",
    defaultPriceCents: 2400,
  },
  {
    id: "poster",
    label: "Póster editorial",
    description: "Formato 50 × 70 cm en papel satinado 240 g",
    defaultPriceCents: 3200,
  },
  {
    id: "digital_download",
    label: "Descarga alta resolución",
    description: "Archivo original sin compresión con perfil de color",
    defaultPriceCents: 1500,
  },
] as const;

export const RESELLER_PLATFORM_CATALOG: readonly {
  id: ResellerPlatform;
  label: string;
  placeholderUrl: string;
  comingSoon: boolean;
}[] = [
  {
    id: "pixabay",
    label: "Pixabay",
    placeholderUrl: "https://pixabay.com/users/tu-perfil/",
    comingSoon: true,
  },
  {
    id: "adobe_stock",
    label: "Adobe Stock",
    placeholderUrl: "https://stock.adobe.com/contributor/...",
    comingSoon: true,
  },
  {
    id: "shutterstock",
    label: "Shutterstock",
    placeholderUrl: "https://www.shutterstock.com/g/tu-perfil",
    comingSoon: true,
  },
  {
    id: "unsplash_plus",
    label: "Unsplash+",
    placeholderUrl: "https://unsplash.com/@tu-perfil",
    comingSoon: true,
  },
  {
    id: "getty",
    label: "Getty Images",
    placeholderUrl: "https://www.gettyimages.com/...",
    comingSoon: true,
  },
] as const;

export function getGalleryCategoryMeta(category?: GalleryCategory | string | null) {
  const match = GALLERY_CATEGORY_CATALOG.find((c) => c.id === category);
  return match ?? GALLERY_CATEGORY_CATALOG[0]!;
}

export function parseGalleryCategoryMeta(input: unknown): GalleryCategoryMeta {
  return GalleryCategoryMetaSchema.parse(input ?? {});
}

export function evaluateGalleryShareAccess(
  gallery: {
    shareMode?: GalleryShareMode | null;
    shareExpiresAt?: string | null;
    visibility?: string | null;
  },
  nowMs = Date.now(),
): {
  isAccessible: boolean;
  isExpired: boolean;
  isTimed: boolean;
  daysRemaining: number | null;
} {
  const mode: GalleryShareMode =
    gallery.shareMode ??
    (gallery.visibility === "shared" || gallery.visibility === "public"
      ? "indefinite"
      : "private");

  if (mode === "private") {
    return {
      isAccessible: false,
      isExpired: false,
      isTimed: false,
      daysRemaining: null,
    };
  }

  if (mode === "indefinite" || !gallery.shareExpiresAt) {
    return {
      isAccessible: true,
      isExpired: false,
      isTimed: false,
      daysRemaining: null,
    };
  }

  const expiresMs = new Date(gallery.shareExpiresAt).getTime();
  if (Number.isNaN(expiresMs)) {
    return {
      isAccessible: true,
      isExpired: false,
      isTimed: true,
      daysRemaining: null,
    };
  }

  const diffMs = expiresMs - nowMs;
  if (diffMs <= 0) {
    return {
      isAccessible: false,
      isExpired: true,
      isTimed: true,
      daysRemaining: 0,
    };
  }

  return {
    isAccessible: true,
    isExpired: false,
    isTimed: true,
    daysRemaining: Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000))),
  };
}
