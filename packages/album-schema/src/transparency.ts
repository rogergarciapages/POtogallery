import { z } from "zod";
import { QuotaCategorySchema } from "./quotas.js";
import { StorageProviderSchema } from "./storage.js";

/**
 * Reference weight entry used by `revenue-ledger` to attribute infrastructure
 * and service cost/revenue across independent POtoalbum quotas.
 */
export const RevenueLedgerWeightSchema = z.object({
  category: QuotaCategorySchema,
  weight: z.number().min(0).max(1),
  basis: z.string().min(1),
});
export type RevenueLedgerWeight = z.infer<typeof RevenueLedgerWeightSchema>;

export const CloudDistributionEntrySchema = z.object({
  provider: StorageProviderSchema,
  region: z.string().min(1),
  totalBytes: z.number().int().nonnegative(),
  objectCount: z.number().int().nonnegative(),
  sharePercent: z.number().min(0).max(100),
});
export type CloudDistributionEntry = z.infer<
  typeof CloudDistributionEntrySchema
>;

export const QuotaAggregateEntrySchema = z.object({
  category: QuotaCategorySchema,
  label: z.string().min(1),
  aggregateUsed: z.number().nonnegative(),
  unit: z.enum(["bytes", "days", "shares", "items", "commits"]),
  revenueLedgerWeight: z.number().min(0).max(1),
});
export type QuotaAggregateEntry = z.infer<typeof QuotaAggregateEntrySchema>;

/**
 * Public aggregated, strictly anonymous telemetry payload rendered in `/transparency`.
 */
export const TransparencyAggregateSchema = z.object({
  schemaVersion: z.literal("1.0.0"),
  anonymousOnly: z.literal(true),
  period: z.string().regex(/^\d{4}-\d{2}$/, "Period must use YYYY-MM format"),
  generatedAt: z.string().datetime(),
  activeAlbumsCount: z.number().int().nonnegative(),
  storedMemoriesCount: z.number().int().nonnegative(),
  totalStoredBytes: z.number().int().nonnegative(),
  cloudDistribution: z.array(CloudDistributionEntrySchema).min(1),
  quotaAggregates: z.array(QuotaAggregateEntrySchema).length(6),
  revenueLedgerReference: z.array(RevenueLedgerWeightSchema).length(6),
});
export type TransparencyAggregate = z.infer<typeof TransparencyAggregateSchema>;
