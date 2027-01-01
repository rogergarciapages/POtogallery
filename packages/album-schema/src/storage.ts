import { z } from "zod";

export const StorageProviderSchema = z.enum([
  "local",
  "gcp",
  "aws",
  "cloudflare-r2",
]);
export type StorageProvider = z.infer<typeof StorageProviderSchema>;

export const StorageClassSchema = z.enum([
  "ephemeral",
  "standard",
  "nearline",
  "coldline",
  "archive",
]);
export type StorageClass = z.infer<typeof StorageClassSchema>;

/**
 * Real cloud or local traceability record for stored media and album manifests.
 */
export const StorageLocationSchema = z.object({
  provider: StorageProviderSchema,
  bucket: z.string().min(1),
  region: z.string().min(1),
  objectKey: z.string().min(1),
  storageClass: StorageClassSchema.default("standard"),
  bytes: z.number().int().nonnegative(),
  checksumSha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/i, "Must be a 64-char hex SHA-256 checksum")
    .optional(),
  traceId: z.string().min(1).optional(),
  recordedAt: z.string().datetime(),
});
export type StorageLocation = z.infer<typeof StorageLocationSchema>;
