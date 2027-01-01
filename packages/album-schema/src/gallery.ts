import { z } from "zod";
import {
  GalleryCategoryMetaSchema,
  GalleryCategorySchema,
  GalleryShareModeSchema,
} from "./gallery-categories.js";
import {
  CinematicCoverStyleSchema,
  GalleryProtectionConfigSchema,
  GalleryWhiteLabelConfigSchema,
  MarketingCampaignSchema,
} from "./gallery-pro.js";
import { GearItemSchema } from "./gear.js";
import { TripLayoutConfigSchema } from "./layout.js";
import {
  BillingCycleSchema,
  FREE_ACCOUNT_STORAGE_CAP_BYTES,
  SubscriptionTierSchema,
} from "./monetization.js";
import {
  AwsRegionCodeSchema,
  DEFAULT_AWS_REGION,
  DEFAULT_R2_JURISDICTION,
  DEFAULT_STORAGE_BACKEND,
  R2JurisdictionSchema,
  StorageBackendSchema,
} from "./quota-scaling.js";
import { QuotaUsageSchema } from "./quotas.js";

export const GalleryVisibilitySchema = z.enum(["private", "shared", "public"]);
export type GalleryVisibility = z.infer<typeof GalleryVisibilitySchema>;

export const UserProfileSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().max(120),
  username: z.string().min(3).max(40).nullable().optional(),
  avatarUrl: z.string().min(1).nullable().optional(),
  customAvatarUrl: z.string().min(1).nullable().optional(),
  oauthAvatarUrl: z.string().min(1).nullable().optional(),
  oauthProvider: z.string().max(40).nullable().optional(),
  gearItems: z.array(GearItemSchema).default([]),
  subscriptionTier: SubscriptionTierSchema.default("free"),
  adFreeEnabled: z.boolean().default(false),
  premiumBillingCycle: BillingCycleSchema.nullable().optional(),
  premiumActivatedAt: z.string().datetime().nullable().optional(),
  premiumRenewsAt: z.string().datetime().nullable().optional(),
  accountStorageCapBytes: z
    .number()
    .int()
    .positive()
    .default(FREE_ACCOUNT_STORAGE_CAP_BYTES),
  preferredAwsRegion: AwsRegionCodeSchema.default(DEFAULT_AWS_REGION),
  preferredStorageBackend: StorageBackendSchema.default(DEFAULT_STORAGE_BACKEND),
  preferredR2Jurisdiction: R2JurisdictionSchema.default(DEFAULT_R2_JURISDICTION),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const GallerySchema = z.object({
  schemaVersion: z.literal("1.0.0"),
  id: z.string().min(1),
  ownerId: z.string().min(1),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  title: z.string().min(1).max(120),
  description: z.string().max(320).nullable().optional(),
  category: GalleryCategorySchema.default("trip"),
  visibility: GalleryVisibilitySchema.default("private"),
  shareToken: z.string().min(1).nullable().optional(),
  shareMode: GalleryShareModeSchema.default("private"),
  shareExpiresAt: z.string().datetime().nullable().optional(),
  categoryMeta: GalleryCategoryMetaSchema.optional(),
  linkedGearIds: z.array(z.string().min(1)).default([]),
  coverStyle: CinematicCoverStyleSchema.default("editorial_minimal"),
  protectionConfig: GalleryProtectionConfigSchema.optional(),
  whiteLabelConfig: GalleryWhiteLabelConfigSchema.optional(),
  marketingCampaigns: z.array(MarketingCampaignSchema).default([]),
  coverUrl: z.string().min(1).nullable().optional(),
  layoutConfig: TripLayoutConfigSchema.optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Gallery = z.infer<typeof GallerySchema>;

export const UserDashboardStatsSchema = z.object({
  schemaVersion: z.literal("1.0.0"),
  generatedAt: z.string().datetime(),
  galleriesCount: z.number().int().nonnegative(),
  tripsCount: z.number().int().nonnegative(),
  memoriesCount: z.number().int().nonnegative(),
  sharedTripsCount: z.number().int().nonnegative(),
  privateTripsCount: z.number().int().nonnegative(),
  totalStoredBytes: z.number().int().nonnegative(),
  quotas: z.array(QuotaUsageSchema).length(6),
});
export type UserDashboardStats = z.infer<typeof UserDashboardStatsSchema>;
