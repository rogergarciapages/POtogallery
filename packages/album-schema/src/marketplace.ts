import { z } from "zod";
import {
  CurrencyCodeSchema,
  GearCategorySchema,
  GearConditionSchema,
  GearSpecsSchema,
  ListingStatusSchema,
} from "./gear.js";
import {
  MARKETPLACE_MIN_PRICE_CENTS,
  MARKETPLACE_MIN_PRICE_EUR,
} from "./plans.js";

export const ShippingAddressSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1).optional(),
  label: z.string().min(1).max(60),
  recipientName: z.string().min(1).max(120),
  line1: z.string().min(1).max(180),
  line2: z.string().max(180).nullable().optional(),
  city: z.string().min(1).max(100),
  postalCode: z.string().min(1).max(30),
  region: z.string().max(100).nullable().optional(),
  country: z.string().min(2).max(80),
  phone: z.string().max(40).nullable().optional(),
  isDefault: z.boolean().default(false),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
});
export type ShippingAddress = z.infer<typeof ShippingAddressSchema>;

export const MarketplaceListingSchema = z.object({
  id: z.string().min(1),
  sellerId: z.string().min(1),
  sellerDisplayName: z.string().max(120),
  sellerAvatarUrl: z.string().min(1).nullable().optional(),
  category: GearCategorySchema,
  brand: z.string().max(80).nullable().optional(),
  name: z.string().min(1).max(120),
  notes: z.string().max(240).nullable().optional(),
  specs: GearSpecsSchema.default({}),
  forSale: z.boolean().default(false),
  status: ListingStatusSchema.default("available"),
  priceCents: z.number().int().nonnegative().default(0),
  currency: CurrencyCodeSchema.default("EUR"),
  shippingCents: z.number().int().nonnegative().default(0),
  condition: GearConditionSchema.default("excellent"),
  description: z.string().max(2500).nullable().optional(),
  photos: z.array(z.string().min(1)).max(8).default([]),
  locationCity: z.string().max(120).nullable().optional(),
  acceptsEscrow: z.boolean().default(true),
  escrowFeePercent: z.number().min(0).max(15).default(3.5),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
}).superRefine((listing, ctx) => {
  if (listing.forSale && listing.priceCents < MARKETPLACE_MIN_PRICE_CENTS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["priceCents"],
      message: `El precio mínimo publicable en el marketplace es de ${MARKETPLACE_MIN_PRICE_EUR} € (${MARKETPLACE_MIN_PRICE_CENTS} céntimos).`,
    });
  }
});
export type MarketplaceListing = z.infer<typeof MarketplaceListingSchema>;

export const EscrowOrderStatusSchema = z.enum([
  "escrow_funded",
  "shipped",
  "delivered",
  "completed",
  "disputed",
  "cancelled",
  "refunded",
]);
export type EscrowOrderStatus = z.infer<typeof EscrowOrderStatusSchema>;

export const ESCROW_ORDER_STATUS_LABELS: Record<EscrowOrderStatus, string> = {
  escrow_funded: "Pago retenido en Escrow",
  shipped: "Enviado con seguimiento",
  delivered: "Entregado (en inspección)",
  completed: "Completado · Fondos liberados",
  disputed: "Incidencia abierta · Fondos retenidos",
  cancelled: "Cancelado",
  refunded: "Reembolsado al comprador",
};

export const EscrowTimelineEntrySchema = z.object({
  status: EscrowOrderStatusSchema,
  label: z.string().min(1).max(200),
  actor: z.enum(["buyer", "seller", "escrow"]),
  at: z.string().datetime(),
  note: z.string().max(300).optional(),
});
export type EscrowTimelineEntry = z.infer<typeof EscrowTimelineEntrySchema>;

export const EscrowOrderItemSnapshotSchema = z.object({
  listingId: z.string().min(1),
  category: GearCategorySchema,
  brand: z.string().max(80).nullable().optional(),
  name: z.string().min(1).max(120),
  condition: GearConditionSchema,
  photoUrl: z.string().min(1).nullable().optional(),
  locationCity: z.string().max(120).nullable().optional(),
});
export type EscrowOrderItemSnapshot = z.infer<
  typeof EscrowOrderItemSnapshotSchema
>;

export const EscrowOrderSchema = z.object({
  id: z.string().min(1),
  orderCode: z.string().min(1).max(40),
  listingId: z.string().min(1),
  sellerId: z.string().min(1),
  buyerId: z.string().min(1),
  sellerLabel: z.string().max(120),
  buyerLabel: z.string().max(120),
  itemSnapshot: EscrowOrderItemSnapshotSchema,
  itemPriceCents: z.number().int().positive(),
  shippingCents: z.number().int().nonnegative().default(0),
  escrowFeeCents: z.number().int().nonnegative().default(0),
  totalCents: z.number().int().positive(),
  currency: CurrencyCodeSchema.default("EUR"),
  shippingAddress: ShippingAddressSchema,
  status: EscrowOrderStatusSchema.default("escrow_funded"),
  carrier: z.string().max(80).nullable().optional(),
  trackingNumber: z.string().max(120).nullable().optional(),
  disputeReason: z.string().max(500).nullable().optional(),
  inspectionDeadlineAt: z.string().datetime().nullable().optional(),
  timeline: z.array(EscrowTimelineEntrySchema).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type EscrowOrder = z.infer<typeof EscrowOrderSchema>;

export function computeEscrowBreakdown(params: {
  itemPriceCents: number;
  shippingCents: number;
  escrowFeePercent?: number;
}) {
  const feePercent = params.escrowFeePercent ?? 3.5;
  const escrowFeeCents = Math.round(
    (params.itemPriceCents * feePercent) / 100,
  );
  const totalCents =
    params.itemPriceCents + params.shippingCents + escrowFeeCents;
  return {
    itemPriceCents: params.itemPriceCents,
    shippingCents: params.shippingCents,
    escrowFeeCents,
    totalCents,
    feePercent,
  };
}
