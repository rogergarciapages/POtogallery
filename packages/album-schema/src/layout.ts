import { z } from "zod";
import { GalleryResellerLinkSchema } from "./gallery-categories.js";
import { MediaPrivacyLevelSchema } from "./gallery-pro.js";
import { PhotoAdjustmentsSchema } from "./photo-develop.js";

export const TripLayoutModeSchema = z.enum(["mosaic", "bento"]);
export type TripLayoutMode = z.infer<typeof TripLayoutModeSchema>;

export const LayoutGapSchema = z.enum(["tight", "normal", "airy"]);
export type LayoutGap = z.infer<typeof LayoutGapSchema>;

export const BorderRadiusSchema = z.enum(["none", "subtle", "rounded"]);
export type BorderRadius = z.infer<typeof BorderRadiusSchema>;

export const BorderWidthSchema = z.enum(["none", "thin", "medium"]);
export type BorderWidth = z.infer<typeof BorderWidthSchema>;

export const BorderStyleSchema = z.enum(["solid", "dashed", "double"]);
export type BorderStyle = z.infer<typeof BorderStyleSchema>;

export const MediaMarginSchema = z.enum(["none", "sm", "md", "lg"]);
export type MediaMargin = z.infer<typeof MediaMarginSchema>;

export const MediaFrameStyleSchema = z.enum([
  "none",
  "polaroid_white",
  "gallery_black",
  "kodak_film",
  "fuji_film",
  "retro_slide",
]);
export type MediaFrameStyle = z.infer<typeof MediaFrameStyleSchema>;

export const BentoSpanSchema = z.enum(["auto", "wide", "tall", "featured"]);
export type BentoSpan = z.infer<typeof BentoSpanSchema>;

export const NoteTypographySchema = z.enum([
  "bodoni",
  "helvetica",
  "bebas",
  "garamond",
  "mono",
]);
export type NoteTypography = z.infer<typeof NoteTypographySchema>;

export const NoteKindSchema = z.enum(["note", "headline", "simple_text"]);
export type NoteKind = z.infer<typeof NoteKindSchema>;

export const NoteToneSchema = z.enum([
  "paper",
  "cream",
  "ink",
  "sage",
  "terracotta",
  "transparent",
]);
export type NoteTone = z.infer<typeof NoteToneSchema>;

export const NoteAlignSchema = z.enum(["left", "center", "right"]);
export type NoteAlign = z.infer<typeof NoteAlignSchema>;

export const NoteTextSizeSchema = z.enum(["sm", "md", "lg", "xl"]);
export type NoteTextSize = z.infer<typeof NoteTextSizeSchema>;

/**
 * Editorial text note, standalone headline, or simple accompanying text block
 * placed alongside photos/videos in a gallery.
 * Supports simple structured markdown (# h1, ## h2, ### h3, - li/ul, paragraphs)
 * as well as clean editable headlines and accompanying copy.
 */
export const NoteContentSchema = z.object({
  kind: NoteKindSchema.default("note"),
  body: z.string().min(1).max(2000),
  fontFamily: NoteTypographySchema.default("bodoni"),
  tone: NoteToneSchema.default("cream"),
  align: NoteAlignSchema.default("left"),
  textSize: NoteTextSizeSchema.default("md"),
  fullWidth: z.boolean().default(false),
});
export type NoteContent = z.infer<typeof NoteContentSchema>;

export const GalleryTitleFontSchema = z.enum([
  "editorial",
  "bodoni",
  "helvetica",
  "bebas",
  "garamond",
  "mono",
]);
export type GalleryTitleFont = z.infer<typeof GalleryTitleFontSchema>;

export const GalleryThemePresetSchema = z.enum([
  "alabaster",
  "pure_white",
  "warm_sand",
  "sage_mist",
  "charcoal",
  "obsidian",
]);
export type GalleryThemePreset = z.infer<typeof GalleryThemePresetSchema>;

export const TitleSizeSchema = z.enum(["sm", "md", "lg", "xl"]);
export type TitleSize = z.infer<typeof TitleSizeSchema>;

export const TitleTransformSchema = z.enum([
  "none",
  "capitalize",
  "uppercase",
  "lowercase",
]);
export type TitleTransform = z.infer<typeof TitleTransformSchema>;

export const TitleTrackingSchema = z.enum([
  "tight",
  "normal",
  "wide",
  "editorial",
]);
export type TitleTracking = z.infer<typeof TitleTrackingSchema>;

export const DescriptionSizeSchema = z.enum(["sm", "md", "lg"]);
export type DescriptionSize = z.infer<typeof DescriptionSizeSchema>;

export const DescriptionTrackingSchema = z.enum(["tight", "normal", "wide"]);
export type DescriptionTracking = z.infer<typeof DescriptionTrackingSchema>;

/**
 * Gallery & Trip look-and-feel, typography, columns, and dashboard cover configuration.
 */
export const TripLayoutConfigSchema = z.object({
  mode: TripLayoutModeSchema.default("mosaic"),
  columns: z.number().int().min(1).max(8).default(3),
  gap: LayoutGapSchema.default("normal"),
  defaultBorderRadius: BorderRadiusSchema.default("rounded"),
  showCaptions: z.boolean().default(true),
  titleFont: GalleryTitleFontSchema.default("editorial"),
  titleSize: TitleSizeSchema.default("md"),
  titleSizePx: z.number().int().min(24).max(220).nullable().optional(),
  titleFullWidth: z.boolean().default(false),
  titleTransform: TitleTransformSchema.default("none"),
  titleItalic: z.boolean().default(false),
  titleUnderline: z.boolean().default(false),
  titleStrikethrough: z.boolean().default(false),
  titleTracking: TitleTrackingSchema.default("normal"),
  descriptionFont: GalleryTitleFontSchema.default("helvetica"),
  descriptionSize: DescriptionSizeSchema.default("md"),
  descriptionTracking: DescriptionTrackingSchema.default("normal"),
  theme: GalleryThemePresetSchema.default("alabaster"),
  customBackgroundHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Expected #RRGGBB hex color")
    .nullable()
    .optional(),
  customTitleColorHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Expected #RRGGBB hex color")
    .nullable()
    .optional(),
  customTextColorHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Expected #RRGGBB hex color")
    .nullable()
    .optional(),
  coverShowDescription: z.boolean().default(true),
  coverShowDestination: z.boolean().default(true),
  coverShowStats: z.boolean().default(true),
  coverCustomText: z.string().max(180).nullable().optional(),
  coverZoom: z.number().min(1).max(3).default(1),
  coverFocalX: z.number().min(0).max(100).default(50),
  coverFocalY: z.number().min(0).max(100).default(50),
  showTripGearBar: z.boolean().default(false),
  showPhotoGearBadges: z.boolean().default(false),
});
export type TripLayoutConfig = z.infer<typeof TripLayoutConfigSchema>;

export const DEFAULT_TRIP_LAYOUT_CONFIG: TripLayoutConfig = {
  mode: "mosaic",
  columns: 3,
  gap: "normal",
  defaultBorderRadius: "rounded",
  showCaptions: true,
  titleFont: "editorial",
  titleSize: "md",
  titleSizePx: null,
  titleFullWidth: false,
  titleTransform: "none",
  titleItalic: false,
  titleUnderline: false,
  titleStrikethrough: false,
  titleTracking: "normal",
  descriptionFont: "helvetica",
  descriptionSize: "md",
  descriptionTracking: "normal",
  theme: "alabaster",
  customBackgroundHex: null,
  customTitleColorHex: null,
  customTextColorHex: null,
  coverShowDescription: true,
  coverShowDestination: true,
  coverShowStats: true,
  coverCustomText: null,
  coverZoom: 1,
  coverFocalX: 50,
  coverFocalY: 50,
  showTripGearBar: false,
  showPhotoGearBadges: false,
};

/**
 * Per-photo / per-video layout, border, margin, retro frame & EXIF stamp settings.
 */
export const MediaPresentationSchema = z.object({
  fullWidth: z.boolean().default(false),
  bentoSpan: BentoSpanSchema.default("auto"),
  fillVertically: z.boolean().default(false),
  showCaption: z.boolean().default(true),
  focalX: z.number().min(0).max(100).default(50),
  focalY: z.number().min(0).max(100).default(50),
  zoom: z.number().min(1).max(3).default(1),
  borderWidth: BorderWidthSchema.default("none"),
  borderStyle: BorderStyleSchema.default("solid"),
  margin: MediaMarginSchema.default("none"),
  frameStyle: MediaFrameStyleSchema.default("none"),
  stampExifOnFrame: z.boolean().default(false),
  resellerLinks: z.array(GalleryResellerLinkSchema).default([]),
  privacyLevel: MediaPrivacyLevelSchema.default("inherit"),
  itemPassword: z.string().max(64).nullable().optional(),
  aiTags: z.array(z.string().max(40)).default([]),
  adjustments: PhotoAdjustmentsSchema.optional(),
});
export type MediaPresentation = z.infer<typeof MediaPresentationSchema>;

export const DEFAULT_MEDIA_PRESENTATION: MediaPresentation = {
  fullWidth: false,
  bentoSpan: "auto",
  fillVertically: false,
  showCaption: true,
  focalX: 50,
  focalY: 50,
  zoom: 1,
  borderWidth: "none",
  borderStyle: "solid",
  margin: "none",
  frameStyle: "none",
  stampExifOnFrame: false,
  resellerLinks: [],
  privacyLevel: "inherit",
  itemPassword: null,
  aiTags: [],
};
