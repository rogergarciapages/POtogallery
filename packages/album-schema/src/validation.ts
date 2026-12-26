import { AlbumSchema, TripSchema, type Album, type Trip } from "./album.js";
import { MediaAssetSchema, type MediaAsset } from "./media.js";
import { StorageLocationSchema, type StorageLocation } from "./storage.js";
import {
  TransparencyAggregateSchema,
  type TransparencyAggregate,
} from "./transparency.js";

export function parseTrip(input: unknown): Trip {
  return TripSchema.parse(input);
}

export function parseAlbum(input: unknown): Album {
  return AlbumSchema.parse(input);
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
