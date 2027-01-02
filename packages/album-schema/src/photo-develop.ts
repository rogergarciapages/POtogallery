import { z } from "zod";

export const PhotoPresetIdSchema = z.enum([
  "original",
  "portra_400",
  "classic_chrome",
  "ilford_hp5",
  "leica_monochrom",
  "cinestill_800t",
  "golden_hour",
  "editorial_matte",
  "high_key",
  "noir_contrast",
  "moody_forest",
  "warm_vintage",
]);
export type PhotoPresetId = z.infer<typeof PhotoPresetIdSchema>;

export const PhotoBwToneSchema = z.enum([
  "neutral",
  "warm_sepia",
  "cool_selenium",
  "silver_cyan",
]);
export type PhotoBwTone = z.infer<typeof PhotoBwToneSchema>;

export const PhotoAspectCropSchema = z.enum([
  "free",
  "original",
  "1:1",
  "4:3",
  "3:2",
  "16:9",
  "4:5",
  "9:16",
]);
export type PhotoAspectCrop = z.infer<typeof PhotoAspectCropSchema>;

/**
 * Non-destructive Lightroom-grade photo adjustments stored in MediaPresentation.
 * All sliders use intuitive -100..100 (or 0..100) scales with 0 = neutral.
 */
export const PhotoAdjustmentsSchema = z.object({
  presetId: PhotoPresetIdSchema.default("original"),

  // Light
  exposure: z.number().min(-100).max(100).default(0),
  contrast: z.number().min(-100).max(100).default(0),
  highlights: z.number().min(-100).max(100).default(0),
  shadows: z.number().min(-100).max(100).default(0),
  whites: z.number().min(-100).max(100).default(0),
  blacks: z.number().min(-100).max(100).default(0),

  // Color
  temperature: z.number().min(-100).max(100).default(0),
  tint: z.number().min(-100).max(100).default(0),
  vibrance: z.number().min(-100).max(100).default(0),
  saturation: z.number().min(-100).max(100).default(0),

  // Presence & Effects
  clarity: z.number().min(-100).max(100).default(0),
  dehaze: z.number().min(-100).max(100).default(0),
  fade: z.number().min(0).max(100).default(0),
  vignette: z.number().min(-100).max(100).default(0),
  grain: z.number().min(0).max(100).default(0),

  // Black & White Darkroom
  bwEnabled: z.boolean().default(false),
  bwRed: z.number().min(-100).max(100).default(0),
  bwGreen: z.number().min(-100).max(100).default(0),
  bwBlue: z.number().min(-100).max(100).default(0),
  bwTone: PhotoBwToneSchema.default("neutral"),
  bwContrast: z.number().min(-100).max(100).default(0),

  // Geometry (complements focalX / focalY / zoom in MediaPresentation)
  rotation: z.number().min(-180).max(180).default(0),
  flipH: z.boolean().default(false),
  flipV: z.boolean().default(false),
  aspectCrop: PhotoAspectCropSchema.default("free"),
});
export type PhotoAdjustments = z.infer<typeof PhotoAdjustmentsSchema>;

export const DEFAULT_PHOTO_ADJUSTMENTS: PhotoAdjustments = {
  presetId: "original",
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  temperature: 0,
  tint: 0,
  vibrance: 0,
  saturation: 0,
  clarity: 0,
  dehaze: 0,
  fade: 0,
  vignette: 0,
  grain: 0,
  bwEnabled: false,
  bwRed: 0,
  bwGreen: 0,
  bwBlue: 0,
  bwTone: "neutral",
  bwContrast: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  aspectCrop: "free",
};

export interface PhotoPresetDefinition {
  id: PhotoPresetId;
  name: string;
  shortTag: string;
  category: "color" | "film" | "bw";
  description: string;
  adjustments: Partial<Omit<PhotoAdjustments, "presetId" | "rotation" | "flipH" | "flipV" | "aspectCrop">>;
}

/**
 * Curated 1-click film & editorial presets designed so casual users get
 * studio-quality results instantly while pros can fine-tune every slider.
 */
export const PHOTO_PRESET_CATALOG: readonly PhotoPresetDefinition[] = [
  {
    id: "original",
    name: "Original",
    shortTag: "Sin filtro",
    category: "color",
    description: "Imagen original sin alteraciones tonales ni de color.",
    adjustments: {},
  },
  {
    id: "portra_400",
    name: "Portra 400",
    shortTag: "Film cálido",
    category: "film",
    description: "Tonos de piel cálidos, sombras suaves y toque mate analógico.",
    adjustments: {
      exposure: 6,
      contrast: -6,
      highlights: -14,
      shadows: 18,
      temperature: 14,
      tint: 4,
      vibrance: 10,
      saturation: -6,
      fade: 10,
      grain: 16,
    },
  },
  {
    id: "classic_chrome",
    name: "Classic Chrome",
    shortTag: "Documental",
    category: "film",
    description: "Inspiración Fuji editorial: saturación contenida y contraste sereno.",
    adjustments: {
      contrast: 14,
      highlights: -12,
      shadows: -8,
      whites: 6,
      blacks: -10,
      temperature: -6,
      tint: -4,
      vibrance: -10,
      saturation: -16,
      clarity: 14,
      grain: 10,
    },
  },
  {
    id: "golden_hour",
    name: "Golden Hour",
    shortTag: "Luz dorada",
    category: "color",
    description: "Calidez de atardecer, sombras abiertas y luz vibrante.",
    adjustments: {
      exposure: 8,
      contrast: 8,
      highlights: -10,
      shadows: 16,
      temperature: 26,
      tint: 6,
      vibrance: 22,
      saturation: 8,
      vignette: 14,
    },
  },
  {
    id: "editorial_matte",
    name: "Editorial Matte",
    shortTag: "Revista",
    category: "color",
    description: "Negros suavizados y contraste fino para look de revista impresa.",
    adjustments: {
      contrast: -10,
      highlights: -16,
      shadows: 14,
      blacks: 12,
      temperature: 6,
      saturation: -14,
      clarity: 6,
      fade: 24,
      vignette: 10,
    },
  },
  {
    id: "high_key",
    name: "Airy & Bright",
    shortTag: "Luminoso",
    category: "color",
    description: "Limpio, luminoso y aéreo; ideal para bodas, estudio y retratos.",
    adjustments: {
      exposure: 18,
      contrast: -8,
      highlights: -12,
      shadows: 30,
      whites: 14,
      temperature: 6,
      vibrance: 8,
      saturation: -8,
      fade: 8,
    },
  },
  {
    id: "cinestill_800t",
    name: "CineStill 800T",
    shortTag: "Cine noche",
    category: "film",
    description: "Carrete tungsteno nocturno con sombras frías y alto rango dramático.",
    adjustments: {
      contrast: 22,
      highlights: 12,
      shadows: -10,
      blacks: -14,
      temperature: -24,
      tint: 10,
      vibrance: 16,
      dehaze: 14,
      vignette: 24,
      grain: 24,
    },
  },
  {
    id: "moody_forest",
    name: "Moody Forest",
    shortTag: "Atmósfera",
    category: "color",
    description: "Sombras profundas, verdes serenos y textura micro-contrastada.",
    adjustments: {
      exposure: -8,
      contrast: 18,
      highlights: -18,
      shadows: -12,
      blacks: -16,
      temperature: -10,
      tint: -12,
      vibrance: -8,
      saturation: -18,
      clarity: 22,
      dehaze: 12,
      vignette: 26,
    },
  },
  {
    id: "warm_vintage",
    name: "Warm Vintage",
    shortTag: "70s Retro",
    category: "film",
    description: "Paleta cálida nostálgica con negros lavados y grano orgánico.",
    adjustments: {
      contrast: -8,
      highlights: -18,
      shadows: 14,
      temperature: 24,
      tint: 10,
      saturation: -20,
      fade: 28,
      vignette: 20,
      grain: 28,
    },
  },
  {
    id: "ilford_hp5",
    name: "Ilford HP5",
    shortTag: "B&N Clásico",
    category: "bw",
    description: "Blanco y negro clásico de 35 mm con cielos profundos y grano fino.",
    adjustments: {
      contrast: 14,
      highlights: -8,
      shadows: 10,
      fade: 10,
      grain: 26,
      vignette: 14,
      bwEnabled: true,
      bwRed: 22,
      bwGreen: 6,
      bwBlue: -28,
      bwTone: "neutral",
      bwContrast: 16,
    },
  },
  {
    id: "leica_monochrom",
    name: "Monochrom",
    shortTag: "B&N Puro",
    category: "bw",
    description: "Contraste arquitectónico, negros puros y microdetalle nítido.",
    adjustments: {
      contrast: 26,
      highlights: 8,
      shadows: -14,
      whites: 14,
      blacks: -22,
      clarity: 28,
      dehaze: 10,
      vignette: 18,
      grain: 8,
      bwEnabled: true,
      bwRed: 16,
      bwGreen: 10,
      bwBlue: -18,
      bwTone: "neutral",
      bwContrast: 24,
    },
  },
  {
    id: "noir_contrast",
    name: "Noir Selenium",
    shortTag: "B&N Selenio",
    category: "bw",
    description: "Cuarto oscuro con virado al selenio frío y viñeta cinematográfica.",
    adjustments: {
      exposure: -6,
      contrast: 32,
      highlights: -6,
      shadows: -20,
      blacks: -24,
      clarity: 20,
      vignette: 36,
      grain: 22,
      bwEnabled: true,
      bwRed: 28,
      bwGreen: -4,
      bwBlue: -34,
      bwTone: "cool_selenium",
      bwContrast: 28,
    },
  },
] as const;

/**
 * Resolves a preset into a full PhotoAdjustments object while preserving
 * the photo's existing geometry (rotation, flip, aspectCrop).
 */
export function resolvePhotoPreset(
  presetId: PhotoPresetId,
  preserveGeometryFrom?: Partial<PhotoAdjustments>,
): PhotoAdjustments {
  const found = PHOTO_PRESET_CATALOG.find((item) => item.id === presetId);

  return PhotoAdjustmentsSchema.parse({
    ...DEFAULT_PHOTO_ADJUSTMENTS,
    ...(found?.adjustments ?? {}),
    presetId: found?.id ?? "original",
    rotation: preserveGeometryFrom?.rotation ?? 0,
    flipH: preserveGeometryFrom?.flipH ?? false,
    flipV: preserveGeometryFrom?.flipV ?? false,
    aspectCrop: preserveGeometryFrom?.aspectCrop ?? "free",
  });
}

/**
 * Returns true if any non-destructive Lightroom adjustment is active.
 */
export function hasActivePhotoAdjustments(
  adjustments?: PhotoAdjustments | null,
): boolean {
  if (!adjustments) return false;
  return (
    adjustments.exposure !== 0 ||
    adjustments.contrast !== 0 ||
    adjustments.highlights !== 0 ||
    adjustments.shadows !== 0 ||
    adjustments.whites !== 0 ||
    adjustments.blacks !== 0 ||
    adjustments.temperature !== 0 ||
    adjustments.tint !== 0 ||
    adjustments.vibrance !== 0 ||
    adjustments.saturation !== 0 ||
    adjustments.clarity !== 0 ||
    adjustments.dehaze !== 0 ||
    adjustments.fade !== 0 ||
    adjustments.vignette !== 0 ||
    adjustments.grain !== 0 ||
    adjustments.bwEnabled ||
    adjustments.rotation !== 0 ||
    adjustments.flipH ||
    adjustments.flipV ||
    adjustments.aspectCrop !== "free"
  );
}

/**
 * Returns true if tonal/color grading (SVG filter or overlays) is needed,
 * excluding pure geometry transforms.
 */
export function hasActiveTonalAdjustments(
  adjustments?: PhotoAdjustments | null,
): boolean {
  if (!adjustments) return false;
  return (
    adjustments.exposure !== 0 ||
    adjustments.contrast !== 0 ||
    adjustments.highlights !== 0 ||
    adjustments.shadows !== 0 ||
    adjustments.whites !== 0 ||
    adjustments.blacks !== 0 ||
    adjustments.temperature !== 0 ||
    adjustments.tint !== 0 ||
    adjustments.vibrance !== 0 ||
    adjustments.saturation !== 0 ||
    adjustments.clarity !== 0 ||
    adjustments.dehaze !== 0 ||
    adjustments.fade !== 0 ||
    adjustments.vignette !== 0 ||
    adjustments.grain !== 0 ||
    adjustments.bwEnabled
  );
}

export function parsePhotoAdjustments(input: unknown): PhotoAdjustments {
  return PhotoAdjustmentsSchema.parse(input);
}
