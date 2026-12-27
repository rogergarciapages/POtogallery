import { z } from "zod";
import { AlbumSchema, TripSchema, type Album, type Trip } from "./album.js";
import {
  GallerySchema,
  UserDashboardStatsSchema,
  UserProfileSchema,
  type Gallery,
  type UserDashboardStats,
  type UserProfile,
} from "./gallery.js";
import { GearItemSchema, type GearItem } from "./gear.js";
import {
  EscrowOrderSchema,
  MarketplaceListingSchema,
  ShippingAddressSchema,
  type EscrowOrder,
  type MarketplaceListing,
  type ShippingAddress,
} from "./marketplace.js";
import {
  MediaPresentationSchema,
  NoteContentSchema,
  TripLayoutConfigSchema,
  type MediaPresentation,
  type NoteContent,
  type TripLayoutConfig,
} from "./layout.js";
import {
  AwsScalingResultSchema,
  QuotaUpgradeOrderSchema,
  type AwsScalingResult,
  type QuotaUpgradeOrder,
} from "./quota-scaling.js";
import { MediaAssetSchema, type MediaAsset } from "./media.js";
import { StorageLocationSchema, type StorageLocation } from "./storage.js";
import {
  TransparencyAggregateSchema,
  type TransparencyAggregate,
} from "./transparency.js";

export function parseUserProfile(input: unknown): UserProfile {
  return UserProfileSchema.parse(input);
}

export function parseGallery(input: unknown): Gallery {
  return GallerySchema.parse(input);
}

export function parseUserDashboardStats(input: unknown): UserDashboardStats {
  return UserDashboardStatsSchema.parse(input);
}

export function parseTrip(input: unknown): Trip {
  return TripSchema.parse(input);
}

export function parseAlbum(input: unknown): Album {
  return AlbumSchema.parse(input);
}

export function parseGearItem(input: unknown): GearItem {
  return GearItemSchema.parse(input);
}

export function parseGearList(input: unknown): GearItem[] {
  return z.array(GearItemSchema).parse(input);
}

export function parseShippingAddress(input: unknown): ShippingAddress {
  return ShippingAddressSchema.parse(input);
}

export function parseMarketplaceListing(input: unknown): MarketplaceListing {
  return MarketplaceListingSchema.parse(input);
}

export function parseEscrowOrder(input: unknown): EscrowOrder {
  return EscrowOrderSchema.parse(input);
}

export function parseAwsScalingResult(input: unknown): AwsScalingResult {
  return AwsScalingResultSchema.parse(input);
}

export function parseQuotaUpgradeOrder(input: unknown): QuotaUpgradeOrder {
  return QuotaUpgradeOrderSchema.parse(input);
}

export function parseTripLayoutConfig(input: unknown): TripLayoutConfig {
  return TripLayoutConfigSchema.parse(input);
}

export function parseMediaPresentation(input: unknown): MediaPresentation {
  return MediaPresentationSchema.parse(input);
}

export function parseNoteContent(input: unknown): NoteContent {
  return NoteContentSchema.parse(input);
}

export function parseMediaAsset(input: unknown): MediaAsset {
  return MediaAssetSchema.parse(input);
}

export function parseStorageLocation(input: unknown): StorageLocation {
  return StorageLocationSchema.parse(input);
}

export function parseTransparencyAggregate(
  input: unknown,
): TransparencyAggregate {
  return TransparencyAggregateSchema.parse(input);
}

export function serializeTrip(trip: Trip): string {
  return JSON.stringify(parseTrip(trip), null, 2);
}

export function serializeAlbum(album: Album): string {
  return JSON.stringify(parseAlbum(album), null, 2);
}

export function serializeTransparencyAggregate(
  aggregate: TransparencyAggregate,
): string {
  return JSON.stringify(parseTransparencyAggregate(aggregate), null, 2);
}
