import { z } from "zod";
import { GearItemSchema } from "./gear.js";
import { MediaPresentationSchema, NoteContentSchema } from "./layout.js";
import { StorageLocationSchema } from "./storage.js";

/**
 * Technical metadata hidden by default in UX ("wow & pleasant") and
 * surfaced only when explicitly requested by the user.
 */
export const ExifMetadataSchema = z.object({
  cameraMake: z.string().min(1).optional(),
  cameraModel: z.string().min(1).optional(),
  lensModel: z.string().min(1).optional(),
  focalLengthMm: z.number().positive().optional(),
  apertureFNumber: z.number().positive().optional(),
  iso: z.number().int().positive().optional(),
  shutterSpeed: z.string().min(1).optional(),
  gpsRedacted: z.boolean().default(true),
});
export type ExifMetadata = z.infer<typeof ExifMetadataSchema>;

export const MediaVisibilitySchema = z.enum(["private", "shared", "public"]);
export type MediaVisibility = z.infer<typeof MediaVisibilitySchema>;

export const MediaAssetSchema = z.object({
  id: z.string().min(1),
  filename: z.string().min(1),
  mimeType: z
    .string()
    .regex(
      /^(image|video)\/[a-z0-9.+-]+$|^text\/markdown$/i,
      "Expected image/*, video/*, or text/markdown MIME type",
    ),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  bytes: z.number().int().nonnegative(),
  alt: z.string().min(1),
  caption: z.string().max(280).optional(),
  locationLabel: z.string().max(120).optional(),
  capturedAt: z.string().datetime(),
  uploadedAt: z.string().datetime(),
  previewUrl: z.string().min(1),
  visibility: MediaVisibilitySchema.default("private"),
  storageLocation: StorageLocationSchema,
  exif: ExifMetadataSchema.optional(),
  presentation: MediaPresentationSchema.optional(),
  noteContent: NoteContentSchema.optional(),
  gearItems: z.array(GearItemSchema).optional(),
});
export type MediaAsset = z.infer<typeof MediaAssetSchema>;
