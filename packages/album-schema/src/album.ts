import { z } from "zod";
import { GalleryVisibilitySchema } from "./gallery.js";
import { TripLayoutConfigSchema } from "./layout.js";
import { MediaAssetSchema } from "./media.js";
import {
  AwsRegionCodeSchema,
  AwsStorageClassSchema,
  DEFAULT_AWS_REGION,
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_GALLERY_RETENTION_DAYS,
} from "./quota-scaling.js";
import { QuotaCategorySchema } from "./quotas.js";
import { StorageLocationSchema } from "./storage.js";

export const ALBUM_SCHEMA_VERSION = "1.0.0" as const;

export const AlbumQuotaImpactSchema = z.object({
  primaryCategory: QuotaCategorySchema.default("almacenamiento"),
  estimatedBytes: z.number().int().nonnegative(),
  retentionDays: z.number().int().positive().default(365),
  revenueLedgerWeight: z.number().min(0).max(1),
});
export type AlbumQuotaImpact = z.infer<typeof AlbumQuotaImpactSchema>;

export const AlbumSchema = z.object({
  schemaVersion: z.literal(ALBUM_SCHEMA_VERSION),
  id: z.string().min(1),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  title: z.string().min(1).max(120),
  subtitle: z.string().max(240).optional(),
  tripId: z.string().min(1).optional(),
  coverAssetId: z.string().min(1).optional(),
  assets: z.array(MediaAssetSchema),
  storageLocations: z.array(StorageLocationSchema),
  quotaImpact: AlbumQuotaImpactSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Album = z.infer<typeof AlbumSchema>;

export const TripSchema = z.object({
  schemaVersion: z.literal(ALBUM_SCHEMA_VERSION),
  id: z.string().min(1),
  ownerId: z.string().min(1).optional(),
  galleryId: z.string().min(1).nullable().optional(),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  title: z.string().min(1).max(120),
  destination: z.string().max(120).optional(),
  summary: z.string().max(320).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD"),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
    .optional(),
  visibility: GalleryVisibilitySchema.optional(),
  shareToken: z.string().min(1).nullable().optional(),
  authorLabel: z.string().max(120).optional(),
  coverUrl: z.string().min(1).nullable().optional(),
  storageLimitBytes: z
    .number()
    .int()
    .positive()
    .default(DEFAULT_GALLERY_LIMIT_BYTES)
    .optional(),
  retentionDays: z
    .number()
    .int()
    .positive()
    .default(DEFAULT_GALLERY_RETENTION_DAYS)
    .optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  awsRegion: AwsRegionCodeSchema.default(DEFAULT_AWS_REGION).optional(),
  awsStorageClass: AwsStorageClassSchema.optional(),
  awsLifecycleRuleId: z.string().min(1).nullable().optional(),
  shareViews: z.number().int().nonnegative().optional(),
  inheritGalleryStyle: z.boolean().optional(),
  layoutConfig: TripLayoutConfigSchema.optional(),
  albumIds: z.array(z.string().min(1)),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Trip = z.infer<typeof TripSchema>;
