import { z } from "zod";
import { ALBUM_SCHEMA_VERSION } from "./album.js";
import {
  NoteKindSchema,
  NoteToneSchema,
  NoteTypographySchema,
} from "./layout.js";
import { ExifMetadataSchema } from "./media.js";
import { PlanIdSchema, type PlanId } from "./plans.js";

export const GIT_TOKEN_PREFIX = "poto_git_" as const;

export const GIT_ENABLED_PLAN_IDS: readonly PlanId[] = [
  "photographer_git",
  "studio",
] as const;

export function isGitSyncEnabledForPlan(planId: PlanId): boolean {
  return GIT_ENABLED_PLAN_IDS.includes(planId);
}

export const GitTokenScopeSchema = z.enum([
  "trips:read",
  "trips:write",
  "media:upload",
]);
export type GitTokenScope = z.infer<typeof GitTokenScopeSchema>;

export const DEFAULT_GIT_TOKEN_SCOPES: readonly GitTokenScope[] = [
  "trips:read",
  "trips:write",
  "media:upload",
] as const;

export const GitCreateTokenRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Indica un nombre de al menos 2 caracteres para el token.")
    .max(80),
  scopes: z
    .array(GitTokenScopeSchema)
    .min(1)
    .default(["trips:read", "trips:write", "media:upload"]),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
});
export type GitCreateTokenRequest = z.infer<typeof GitCreateTokenRequestSchema>;

export const GitAccessTokenSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  tokenPrefix: z.string().min(4).max(32),
  scopes: z.array(GitTokenScopeSchema).min(1),
  lastUsedAt: z.string().datetime({ offset: true }).nullable().optional(),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  revokedAt: z.string().datetime({ offset: true }).nullable().optional(),
  createdAt: z.string().datetime({ offset: true }),
});
export type GitAccessTokenSummary = z.infer<typeof GitAccessTokenSummarySchema>;

export const Sha256HexSchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/i, "SHA-256 inválido (se esperan 64 caracteres hex).");

export const GitSyncCommitShaSchema = z
  .string()
  .regex(/^[a-f0-9]{7,40}$/i, "Commit SHA inválido (7 a 40 caracteres hex).");

export const GitPresignFileInputSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  sha256: Sha256HexSchema,
  bytes: z.number().int().positive().max(250 * 1024 * 1024),
  mimeType: z
    .string()
    .regex(
      /^(image|video)\//,
      "Solo se admiten archivos image/* o video/* para subida multimedia.",
    ),
});
export type GitPresignFileInput = z.infer<typeof GitPresignFileInputSchema>;

export const GitPresignRequestSchema = z.object({
  tripSlug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/, "El slug del viaje debe usar minúsculas, números y guiones."),
  files: z.array(GitPresignFileInputSchema).min(1).max(200),
});
export type GitPresignRequest = z.infer<typeof GitPresignRequestSchema>;

export const GitSyncAssetInputSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  sha256: Sha256HexSchema,
  bytes: z.number().int().positive().max(250 * 1024 * 1024),
  mimeType: z.string().regex(/^(image|video)\//),
  width: z.number().int().positive().default(1600),
  height: z.number().int().positive().default(1200),
  alt: z.string().max(240).optional(),
  caption: z.string().max(320).optional(),
  locationLabel: z.string().max(120).optional(),
  capturedAt: z.string().datetime({ offset: true }).optional(),
  order: z.number().int().nonnegative().optional(),
  storageObjectKey: z.string().min(1).max(400).optional(),
  publicUrl: z.string().min(1).max(1000).optional(),
  exif: ExifMetadataSchema.optional(),
});
export type GitSyncAssetInput = z.infer<typeof GitSyncAssetInputSchema>;

export const GitSyncNoteInputSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  title: z.string().max(140).optional(),
  body: z.string().trim().min(1).max(4000),
  kind: NoteKindSchema.default("note"),
  fontFamily: NoteTypographySchema.default("helvetica"),
  tone: NoteToneSchema.default("paper"),
  order: z.number().int().nonnegative().optional(),
});
export type GitSyncNoteInput = z.infer<typeof GitSyncNoteInputSchema>;

export const GitSyncManifestSchema = z.object({
  schemaVersion: z.literal(ALBUM_SCHEMA_VERSION).default(ALBUM_SCHEMA_VERSION),
  tripSlug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/, "El slug del viaje debe usar minúsculas, números y guiones."),
  tripTitle: z.string().trim().min(1).max(140),
  destination: z.string().trim().max(140).optional(),
  summary: z.string().trim().max(600).optional(),
  visibility: z.enum(["private", "shared", "public"]).default("private"),
  branch: z.string().trim().min(1).max(120).default("main"),
  commitSha: GitSyncCommitShaSchema,
  commitMessage: z.string().trim().max(240).optional(),
  stripGps: z.boolean().default(true),
  pruneRemoved: z.boolean().default(false),
  dryRun: z.boolean().default(false),
  assets: z.array(GitSyncAssetInputSchema).max(500).default([]),
  notes: z.array(GitSyncNoteInputSchema).max(100).default([]),
});
export type GitSyncManifest = z.infer<typeof GitSyncManifestSchema>;
export type GitSyncManifestInput = z.input<typeof GitSyncManifestSchema>;

export const GitSyncCommitStatusSchema = z.enum([
  "synced",
  "dry_run",
  "rejected",
]);
export type GitSyncCommitStatus = z.infer<typeof GitSyncCommitStatusSchema>;

export const GitSyncCommitRecordSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  tripId: z.string().nullable().optional(),
  tripSlug: z.string().min(1),
  commitSha: z.string().min(7).max(40),
  branch: z.string().min(1),
  commitMessage: z.string().nullable().optional(),
  filesAdded: z.number().int().nonnegative().default(0),
  filesUpdated: z.number().int().nonnegative().default(0),
  filesRemoved: z.number().int().nonnegative().default(0),
  bytesDelta: z.number().int().default(0),
  stripGps: z.boolean().default(true),
  source: z.enum(["cli", "github_webhook", "web_dry_run"]).default("cli"),
  status: GitSyncCommitStatusSchema.default("synced"),
  planId: PlanIdSchema.optional(),
  createdAt: z.string().datetime({ offset: true }),
});
export type GitSyncCommitRecord = z.infer<typeof GitSyncCommitRecordSchema>;

export function parseGitCreateTokenRequest(
  input: unknown,
): GitCreateTokenRequest {
  return GitCreateTokenRequestSchema.parse(input);
}

export function parseGitPresignRequest(input: unknown): GitPresignRequest {
  return GitPresignRequestSchema.parse(input);
}

export function parseGitSyncManifest(input: unknown): GitSyncManifest {
  return GitSyncManifestSchema.parse(input);
}

export function parseGitSyncCommitRecord(input: unknown): GitSyncCommitRecord {
  return GitSyncCommitRecordSchema.parse(input);
}
