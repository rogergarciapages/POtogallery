import { z } from "zod";

/**
 * The 6 independent quota axes in POtoalbum.
 */
export const QuotaCategorySchema = z.enum([
  "almacenamiento",
  "retencion",
  "ancho_de_banda",
  "compartir_tv",
  "tienda",
  "git_pro",
]);
export type QuotaCategory = z.infer<typeof QuotaCategorySchema>;

export const QUOTA_CATEGORY_LABELS: Record<QuotaCategory, string> = {
  almacenamiento: "Almacenamiento",
  retencion: "Retención",
  ancho_de_banda: "Ancho de banda",
  compartir_tv: "Compartir/TV",
  tienda: "Tienda",
  git_pro: "Git Pro",
};

export const QuotaUnitSchema = z.enum([
  "bytes",
  "days",
  "shares",
  "items",
  "commits",
]);
export type QuotaUnit = z.infer<typeof QuotaUnitSchema>;

export const QuotaUsageSchema = z.object({
  category: QuotaCategorySchema,
  label: z.string().min(1),
  used: z.number().nonnegative(),
  limit: z.number().positive(),
  unit: QuotaUnitSchema,
  /**
   * Relative attribution weight consumed by `revenue-ledger` calculations.
   */
  revenueLedgerWeight: z.number().min(0).max(1),
});
export type QuotaUsage = z.infer<typeof QuotaUsageSchema>;

export const QuotaSnapshotSchema = z.object({
  capturedAt: z.string().datetime(),
  quotas: z.array(QuotaUsageSchema).length(6),
});
export type QuotaSnapshot = z.infer<typeof QuotaSnapshotSchema>;
