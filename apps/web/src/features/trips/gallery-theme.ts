import {
  DEFAULT_TRIP_LAYOUT_CONFIG,
  type DescriptionSize,
  type DescriptionTracking,
  type Gallery,
  type GalleryThemePreset,
  type GalleryTitleFont,
  type TitleSize,
  type TitleTracking,
  type TitleTransform,
  type Trip,
  type TripLayoutConfig,
} from "@potoalbum/album-schema";
import type { CSSProperties } from "react";

export const GALLERY_TITLE_FONTS: Record<
  GalleryTitleFont,
  { label: string; familyVar: string; subtitle: string; uppercase?: boolean }
> = {
  editorial: {
    label: "Editorial",
    familyVar: "var(--font-serif)",
    subtitle: "Clásico sereno",
  },
  bodoni: {
    label: "Bodoni",
    familyVar: "var(--font-note-bodoni)",
    subtitle: "Alta costura",
  },
  helvetica: {
    label: "Helvetica",
    familyVar: "var(--font-note-helvetica)",
    subtitle: "Suizo limpio",
  },
  bebas: {
    label: "Bebas Neue",
    familyVar: "var(--font-note-bebas)",
    subtitle: "Póster impacto",
    uppercase: true,
  },
  garamond: {
    label: "Garamond",
    familyVar: "var(--font-note-garamond)",
    subtitle: "Literario cálido",
  },
  mono: {
    label: "IBM Mono",
    familyVar: "var(--font-note-mono)",
    subtitle: "Diario técnico",
  },
};

export const GALLERY_THEME_PRESETS: Record<
  GalleryThemePreset,
  { label: string; bgHex: string; description: string }
> = {
  alabaster: {
    label: "Alabastro",
    bgHex: "#faf9f6",
    description: "Papel cálido",
  },
  pure_white: {
    label: "Blanco puro",
    bgHex: "#ffffff",
    description: "Galería limpia",
  },
  warm_sand: {
    label: "Arena",
    bgHex: "#f2ece1",
    description: "Lino archivo",
  },
  sage_mist: {
    label: "Salvia",
    bgHex: "#eaefe9",
    description: "Tono botánico",
  },
  charcoal: {
    label: "Carbón",
    bgHex: "#181715",
    description: "Museo oscuro",
  },
  obsidian: {
    label: "Cuarto oscuro",
    bgHex: "#0d0d0d",
    description: "Contraste total",
  },
};

export interface ModernColorPalette {
  id: string;
  label: string;
  mood: string;
  bgHex: string;
  titleHex: string;
  textHex: string;
}

/**
 * Curated modern 3-color palettes (Background + Title + Body Text) with bold,
 * contemporary editorial contrast — well beyond soft pastels.
 */
export const MODERN_COLOR_PALETTES: ModernColorPalette[] = [
  {
    id: "editorial-alabaster",
    label: "Editorial",
    mood: "Papel y tinta",
    bgHex: "#faf9f6",
    titleHex: "#141413",
    textHex: "#57534e",
  },
  {
    id: "gallery-pure",
    label: "Galería",
    mood: "Blanco y negro",
    bgHex: "#ffffff",
    titleHex: "#09090b",
    textHex: "#52525b",
  },
  {
    id: "noir-museum",
    label: "Museo Noir",
    mood: "Oscuro neutro",
    bgHex: "#111111",
    titleHex: "#f5f5f4",
    textHex: "#a8a29e",
  },
  {
    id: "klein-cobalt",
    label: "Cobalto Klein",
    mood: "Azul eléctrico",
    bgHex: "#0b28ff",
    titleHex: "#ffffff",
    textHex: "#dbe4ff",
  },
  {
    id: "cinema-burgundy",
    label: "Burdeos Cine",
    mood: "Vino y crema",
    bgHex: "#3d0c18",
    titleHex: "#ffe6d5",
    textHex: "#e6b4be",
  },
  {
    id: "deep-emerald",
    label: "Bosque",
    mood: "Verde profundo",
    bgHex: "#0b2b22",
    titleHex: "#ecfdf5",
    textHex: "#9ad1be",
  },
  {
    id: "terracotta-bold",
    label: "Terracota",
    mood: "Arcilla intensa",
    bgHex: "#b84422",
    titleHex: "#fff7ed",
    textHex: "#fed7aa",
  },
  {
    id: "acid-graphite",
    label: "Ácido & Grafito",
    mood: "Dark + Lima",
    bgHex: "#14161a",
    titleHex: "#d9f99d",
    textHex: "#cbd5e1",
  },
  {
    id: "midnight-gold",
    label: "Noche & Oro",
    mood: "Azul + Dorado",
    bgHex: "#0c142c",
    titleHex: "#f7c948",
    textHex: "#cbd5e1",
  },
  {
    id: "vermilion-poster",
    label: "Vermilion",
    mood: "Rojo póster",
    bgHex: "#d62828",
    titleHex: "#fffdf5",
    textHex: "#fecaca",
  },
  {
    id: "bauhaus-ochre",
    label: "Ocre Bauhaus",
    mood: "Mostaza y tinta",
    bgHex: "#eab308",
    titleHex: "#111111",
    textHex: "#292524",
  },
  {
    id: "slate-coral",
    label: "Pizarra & Coral",
    mood: "Slate vibrante",
    bgHex: "#1e293b",
    titleHex: "#ff7854",
    textHex: "#cbd5e1",
  },
  // Soft editorial pastel palettes
  {
    id: "pastel-blush",
    label: "Rosa Empolvado",
    mood: "Pastel floral",
    bgHex: "#f8e8ee",
    titleHex: "#4a1d32",
    textHex: "#7c4960",
  },
  {
    id: "pastel-lavender",
    label: "Lavanda Suave",
    mood: "Pastel sereno",
    bgHex: "#eee8fb",
    titleHex: "#2f2159",
    textHex: "#5c4f82",
  },
  {
    id: "pastel-mint",
    label: "Menta Brisa",
    mood: "Pastel botánico",
    bgHex: "#e5f5ee",
    titleHex: "#134034",
    textHex: "#3e6b5e",
  },
  {
    id: "pastel-sky",
    label: "Cielo Pastel",
    mood: "Pastel luminoso",
    bgHex: "#e6f2fc",
    titleHex: "#14355a",
    textHex: "#456689",
  },
  {
    id: "pastel-peach",
    label: "Melocotón",
    mood: "Pastel cálido",
    bgHex: "#fcece3",
    titleHex: "#5a2817",
    textHex: "#855342",
  },
  {
    id: "pastel-butter",
    label: "Mantequilla",
    mood: "Pastel solar",
    bgHex: "#fbf5dc",
    titleHex: "#3d3110",
    textHex: "#6e5f36",
  },
];

export interface ColorScaleGroup {
  id: string;
  label: string;
  swatches: Array<{ hex: string; name: string }>;
}

/**
 * Ready-to-click modern color scales usable for Background, Title, or Text.
 */
export const MODERN_COLOR_SCALES: ColorScaleGroup[] = [
  {
    id: "neutrals",
    label: "Tinta y Papel",
    swatches: [
      { hex: "#ffffff", name: "Blanco puro" },
      { hex: "#faf9f6", name: "Alabastro" },
      { hex: "#e7e5e4", name: "Piedra" },
      { hex: "#78716c", name: "Gris cálido" },
      { hex: "#27272a", name: "Grafito" },
      { hex: "#141413", name: "Carbón" },
      { hex: "#09090b", name: "Negro tinta" },
    ],
  },
  {
    id: "blues",
    label: "Azules y Cobalto",
    swatches: [
      { hex: "#dbeafe", name: "Hielo" },
      { hex: "#38bdf8", name: "Cian vivo" },
      { hex: "#2563eb", name: "Azul editorial" },
      { hex: "#0b28ff", name: "Cobalto Klein" },
      { hex: "#1e3a8a", name: "Índigo real" },
      { hex: "#0f172a", name: "Pizarra noche" },
      { hex: "#0c142c", name: "Medianoche" },
    ],
  },
  {
    id: "reds",
    label: "Rojos y Terracota",
    swatches: [
      { hex: "#ffe4d6", name: "Durazno" },
      { hex: "#ff7854", name: "Coral vivo" },
      { hex: "#ea580c", name: "Naranja quemado" },
      { hex: "#b84422", name: "Terracota" },
      { hex: "#d62828", name: "Vermilion" },
      { hex: "#881337", name: "Carmesí" },
      { hex: "#3d0c18", name: "Burdeos cine" },
    ],
  },
  {
    id: "greens",
    label: "Verdes y Ácidos",
    swatches: [
      { hex: "#d9f99d", name: "Lima ácida" },
      { hex: "#84cc16", name: "Verde eléctrico" },
      { hex: "#10b981", name: "Esmeralda" },
      { hex: "#0f766e", name: "Petróleo" },
      { hex: "#166534", name: "Botánico" },
      { hex: "#0b2b22", name: "Bosque" },
      { hex: "#052e16", name: "Pino oscuro" },
    ],
  },
  {
    id: "golds",
    label: "Oros y Violetas",
    swatches: [
      { hex: "#fef08a", name: "Amarillo luz" },
      { hex: "#f7c948", name: "Oro editorial" },
      { hex: "#eab308", name: "Ocre Bauhaus" },
      { hex: "#f472b6", name: "Fucsia pop" },
      { hex: "#9333ea", name: "Violeta neón" },
      { hex: "#4c1d95", name: "Púrpura profundo" },
      { hex: "#2e1065", name: "Berenjena" },
    ],
  },
  {
    id: "pastels",
    label: "Pasteles Suaves",
    swatches: [
      { hex: "#f8e8ee", name: "Rosa empolvado" },
      { hex: "#eee8fb", name: "Lavanda suave" },
      { hex: "#e6f2fc", name: "Cielo pastel" },
      { hex: "#e5f5ee", name: "Menta brisa" },
      { hex: "#fcece3", name: "Melocotón crema" },
      { hex: "#fbf5dc", name: "Mantequilla" },
      { hex: "#f2ece1", name: "Arena lino" },
    ],
  },
];

export const TITLE_SIZE_PRESETS: Array<{ label: string; px: number }> = [
  { label: "S", px: 32 },
  { label: "M", px: 48 },
  { label: "L", px: 64 },
  { label: "XL", px: 80 },
  { label: "2XL", px: 96 },
  { label: "4XL", px: 124 },
  { label: "6XL", px: 164 },
  { label: "8XL", px: 210 },
];

const LEGACY_TITLE_SIZE_PX: Record<TitleSize, number> = {
  sm: 34,
  md: 48,
  lg: 64,
  xl: 80,
};

const TITLE_TRACKINGS: Record<TitleTracking, string> = {
  tight: "tracking-[-0.04em]",
  normal: "tracking-[-0.01em]",
  wide: "tracking-[0.07em]",
  editorial: "tracking-[0.16em]",
};

const PAGE_DESC_SIZES: Record<DescriptionSize, string> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-lg sm:text-xl",
};

const CARD_DESC_SIZES: Record<DescriptionSize, string> = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
};

const DESC_TRACKINGS: Record<DescriptionTracking, string> = {
  tight: "tracking-[-0.015em]",
  normal: "tracking-[0em]",
  wide: "tracking-[0.055em]",
};

export function isHexDark(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance < 0.42;
}

export function resolveTitleSizePx(layoutConfig: TripLayoutConfig): number {
  if (typeof layoutConfig.titleSizePx === "number") {
    return Math.min(220, Math.max(24, Math.round(layoutConfig.titleSizePx)));
  }
  return LEGACY_TITLE_SIZE_PX[layoutConfig.titleSize ?? "md"] ?? 48;
}

export function resolveEffectiveTripLayout(
  trip: Trip,
  parentGallery: Gallery | null | undefined,
): TripLayoutConfig {
  if (parentGallery && trip.inheritGalleryStyle !== false) {
    return parentGallery.layoutConfig ?? DEFAULT_TRIP_LAYOUT_CONFIG;
  }
  return trip.layoutConfig ?? DEFAULT_TRIP_LAYOUT_CONFIG;
}

function buildTextDecoration(
  underline: boolean,
  strikethrough: boolean,
): string | undefined {
  if (underline && strikethrough) return "underline line-through";
  if (underline) return "underline";
  if (strikethrough) return "line-through";
  return undefined;
}

export function resolveGalleryAppearance(layoutConfig: TripLayoutConfig) {
  const preset =
    GALLERY_THEME_PRESETS[layoutConfig.theme ?? "alabaster"] ??
    GALLERY_THEME_PRESETS.alabaster;
  const bgHex = layoutConfig.customBackgroundHex || preset.bgHex;
  const isDark = isHexDark(bgHex);
  const titleFont =
    GALLERY_TITLE_FONTS[layoutConfig.titleFont ?? "editorial"] ??
    GALLERY_TITLE_FONTS.editorial;
  const descriptionFont =
    GALLERY_TITLE_FONTS[layoutConfig.descriptionFont ?? "helvetica"] ??
    GALLERY_TITLE_FONTS.helvetica;

  const titleSizePx = resolveTitleSizePx(layoutConfig);
  const titleTracking: TitleTracking = layoutConfig.titleTracking ?? "normal";
  const descSize: DescriptionSize = layoutConfig.descriptionSize ?? "md";
  const descTracking: DescriptionTracking =
    layoutConfig.descriptionTracking ?? "normal";

  const titleTransform: TitleTransform =
    layoutConfig.titleTransform && layoutConfig.titleTransform !== "none"
      ? layoutConfig.titleTransform
      : titleFont.uppercase
        ? "uppercase"
        : "none";

  const titleItalic = Boolean(layoutConfig.titleItalic);
  const titleUnderline = Boolean(layoutConfig.titleUnderline);
  const titleStrikethrough = Boolean(layoutConfig.titleStrikethrough);
  const titleFullWidth = Boolean(layoutConfig.titleFullWidth);
  const textDecorationLine = buildTextDecoration(
    titleUnderline,
    titleStrikethrough,
  );

  const titleColorHex =
    layoutConfig.customTitleColorHex || (isDark ? "#f5f5f4" : "#141413");
  const textColorHex =
    layoutConfig.customTextColorHex || (isDark ? "#d6d3d1" : "#57534e");

  // Responsive fluid title size on full page: scales cleanly on mobile while hitting up to 8XL (220px) on desktop
  const mobileMinPx = Math.max(24, Math.min(64, Math.round(titleSizePx * 0.42)));
  const fluidVw = (titleSizePx / 11).toFixed(2);
  const pageFontSize = `clamp(${mobileMinPx}px, ${fluidVw}vw, ${titleSizePx}px)`;

  // Proportional scale for dashboard cards (18px..52px) so 8XL reads boldly without overflowing
  const cardFontSizePx = Math.round(18 + ((titleSizePx - 24) / (220 - 24)) * 34);

  const sharedTitleFormatting: CSSProperties = {
    fontFamily: titleFont.familyVar,
    color: titleColorHex,
    fontStyle: titleItalic ? "italic" : "normal",
    textTransform: titleTransform === "none" ? undefined : titleTransform,
    textDecorationLine,
    textUnderlineOffset: titleUnderline ? "0.14em" : undefined,
    textDecorationThickness:
      titleUnderline || titleStrikethrough ? "0.06em" : undefined,
  };

  const pageTitleStyle: CSSProperties = {
    ...sharedTitleFormatting,
    fontSize: pageFontSize,
    lineHeight: titleSizePx >= 140 ? 0.96 : titleSizePx >= 88 ? 1.02 : 1.12,
  };

  const cardTitleStyle: CSSProperties = {
    ...sharedTitleFormatting,
    fontSize: `${cardFontSizePx}px`,
    lineHeight: cardFontSizePx >= 36 ? 1.04 : 1.18,
  };

  const pageDescStyle: CSSProperties = {
    fontFamily: descriptionFont.familyVar,
    color: textColorHex,
  };

  const cardDescStyle: CSSProperties = {
    fontFamily: descriptionFont.familyVar,
    color: textColorHex,
  };

  return {
    bgHex,
    isDark,
    titleColorHex,
    textColorHex,
    titleSizePx,
    titleFullWidth,
    titleFont,
    descriptionFont,
    pageTitleStyle,
    cardTitleStyle,
    pageDescStyle,
    cardDescStyle,
    pageTitleClass: `${TITLE_TRACKINGS[titleTracking]}`,
    cardTitleClass: `${TITLE_TRACKINGS[titleTracking]}`,
    pageDescClass: `${PAGE_DESC_SIZES[descSize]} ${DESC_TRACKINGS[descTracking]}`,
    cardDescClass: `${CARD_DESC_SIZES[descSize]} ${DESC_TRACKINGS[descTracking]}`,
    textPrimaryClass: isDark ? "text-stone-100" : "text-stone-900",
    textSecondaryClass: isDark ? "text-stone-300" : "text-stone-600",
    textMutedClass: isDark ? "text-stone-400" : "text-stone-500",
    headerBorderClass: isDark ? "border-white/10" : "border-black/10",
    cardBorderClass: isDark ? "border-white/15" : "border-black/10",
    badgeClass: isDark
      ? "bg-white/15 text-white"
      : "bg-black/8 text-stone-800",
    captionClass: isDark ? "text-stone-200" : "text-stone-800",
  };
}

const COLUMN_GRID_CLASSES: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  6: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
  7: "grid-cols-2 sm:grid-cols-4 lg:grid-cols-7",
  8: "grid-cols-2 sm:grid-cols-4 lg:grid-cols-8",
};

export function getGalleryGridClass(layoutConfig: TripLayoutConfig): string {
  const cols = Math.min(8, Math.max(1, layoutConfig.columns ?? 3));
  const colsClass = COLUMN_GRID_CLASSES[cols] ?? COLUMN_GRID_CLASSES[3];
  const gapClass =
    layoutConfig.gap === "tight"
      ? "gap-3 sm:gap-4"
      : layoutConfig.gap === "airy"
        ? "gap-8 sm:gap-12"
        : "gap-5 sm:gap-7";
  const denseClass = layoutConfig.mode === "bento" ? "grid-flow-dense" : "";

  return `grid ${colsClass} ${denseClass} ${gapClass}`;
}
