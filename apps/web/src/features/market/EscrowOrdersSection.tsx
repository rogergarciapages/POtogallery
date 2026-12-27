"use client";

import {
  ESCROW_ORDER_STATUS_LABELS,
  formatCurrencyCents,
  type EscrowOrder,
  type EscrowOrderStatus,
  type EscrowTimelineEntry,
} from "@potoalbum/album-schema";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Package,
  ShieldCheck,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  mapEscrowOrderRow,
  type EscrowOrderRow,
} from "@/lib/supabase/mappers";

interface EscrowOrdersSectionProps {
  userId: string;
  initialOrders: EscrowOrder[];
}

const STEP_INDEX: Record<EscrowOrderStatus, number> = {
  escrow_funded: 1,
  shipped: 2,
  delivered: 3,
  completed: 4,
  disputed: 3,
  cancelled: 0,
  refunded: 0,
};

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function EscrowOrdersSection({
  userId,
  initialOrders,
}: EscrowOrdersSectionProps) {
  const [orders, setOrders] = useState<EscrowOrder[]>(initialOrders);
  const [tab, setTab] = useState<"buying" | "selling">("buying");
  const [carrierByOrder, setCarrierByOrder] = useState<Record<string, string>>(
    {},
  );
  const [trackingByOrder, setTrackingByOrder] = useState<
    Record<string, string>
  >({});
  const [disputeByOrder, setDisputeByOrder] = useState<Record<string, string>>(
    {},
  );
  const [showDisputeForm, setShowDisputeForm] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const buyingOrders = orders.filter((o) => o.buyerId === userId);
  const sellingOrders = orders.filter((o) => o.sellerId === userId);
  const activeOrders = tab === "buying" ? buyingOrders : sellingOrders;

  const updateOrderStatus = async (
    order: EscrowOrder,
    nextStatus: EscrowOrderStatus,
    entry: Omit<EscrowTimelineEntry, "at">,
    extraFields: Record<string, unknown> = {},
  ) => {
    setBusyOrderId(order.id);
    setError(null);

    try {
      const nowIso = new Date().toISOString();
      const nextTimeline: EscrowTimelineEntry[] = [
        ...order.timeline,
        { ...entry, at: nowIso },
      ];

      const supabase = createClient();
      const { data, error: updateError } = await supabase
        .from("escrow_orders")
        .update({
          status: nextStatus,
          timeline: nextTimeline,
          updated_at: nowIso,
          ...extraFields,
        })
        .eq("id", order.id)
        .select("*")
        .single();

      if (updateError) {
        setError(updateError.message);
        return;
      }

      const updated = mapEscrowOrderRow(data as EscrowOrderRow);
      setOrders((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setShowDisputeForm(null);
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div id="orders" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
            Compras y ventas (Escrow)
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Flujo P2P protegido: los fondos permanecen en depósito hasta que el
            comprador verifica el equipo recibido.
          </p>
        </div>

        <div className="inline-flex rounded-full bg-stone-100 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setTab("buying")}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 transition-colors ${
              tab === "buying"
                ? "bg-white text-stone-900 shadow-2xs"
                : "text-stone-500 hover:text-stone-900"
            }`}
          >
            Mis compras ({buyingOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("selling")}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 transition-colors ${
              tab === "selling"
                ? "bg-white text-stone-900 shadow-2xs"
                : "text-stone-500 hover:text-stone-900"
            }`}
          >
            Mis ventas ({sellingOrders.length})
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700"
        >
          {error}
        </p>
      )}

      {activeOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-200 px-5 py-10 text-center text-xs text-stone-500">
          {tab === "buying"
            ? "Todavía no has realizado ninguna compra en el marketplace."
            : "Todavía no tienes ventas registradas. Marca alguna pieza de tu equipo como disponible para la venta para empezar."}
        </div>
      ) : (
        <ul className="space-y-4">
          {activeOrders.map((order) => {
            const isSeller = order.sellerId === userId;
            const isBuyer = order.buyerId === userId;
            const step = STEP_INDEX[order.status];
            const isBusy = busyOrderId === order.id;

            return (
              <li
                key={order.id}
                className="rounded-2xl border border-[var(--hairline)] bg-white p-5"
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                      {order.itemSnapshot.photoUrl ? (
                        <img
                          src={order.itemSnapshot.photoUrl}
                          alt={order.itemSnapshot.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-stone-400">
                          <Package className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-stone-400">
                          {order.orderCode}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            order.status === "completed"
                              ? "bg-emerald-50 text-emerald-700"
                              : order.status === "disputed"
                                ? "bg-amber-50 text-amber-800"
                                : order.status === "cancelled" ||
                                    order.status === "refunded"
                                  ? "bg-stone-100 text-stone-500"
                                  : "bg-stone-900 text-stone-50"
                          }`}
                        >
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          <span>{ESCROW_ORDER_STATUS_LABELS[order.status]}</span>
                        </span>
                      </div>
                      <Link
                        href={`/market/${order.listingId}`}
                        className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-stone-900 hover:underline"
                      >
                        <span>
                          {order.itemSnapshot.brand
                            ? `${order.itemSnapshot.brand} `
                            : ""}
                          {order.itemSnapshot.name}
                        </span>
                        <ExternalLink
                          className="h-3 w-3 text-stone-400"
                          aria-hidden="true"
                        />
                      </Link>
                      <p className="text-[11px] text-stone-500">
                        {isSeller
                          ? `Comprador: ${order.buyerLabel}`
                          : `Vendedor: ${order.sellerLabel}`}{" "}
                        · Total{" "}
                        <strong className="text-stone-800">
                          {formatCurrencyCents(order.totalCents, order.currency)}
                        </strong>{" "}
                        (incl. Escrow{" "}
                        {formatCurrencyCents(
                          order.escrowFeeCents,
                          order.currency,
                        )}
                        )
                      </p>
                    </div>
                  </div>
                </div>

                {/* Chrono24-style 4-step Escrow progress */}
                {step > 0 && (
                  <div className="mt-4 grid grid-cols-4 gap-1.5 text-[10px]">
                    {[
                      { num: 1, label: "1. En Escrow" },
                      { num: 2, label: "2. Enviado" },
                      { num: 3, label: "3. Inspección" },
                      { num: 4, label: "4. Liberado" },
                    ].map(({ num, label }) => (
                      <div key={num}>
                        <div
                          className={`h-1.5 rounded-full ${
                            step >= num ? "bg-stone-900" : "bg-stone-200"
                          }`}
                        />
                        <p
                          className={`mt-1 truncate ${
                            step >= num
                              ? "font-medium text-stone-800"
                              : "text-stone-400"
                          }`}
                        >
                          {label}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Shipping address & tracking */}
                <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-stone-50/80 p-3 text-[11px] sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-stone-700">
                      Dirección de entrega
                    </p>
                    <p className="mt-0.5 text-stone-600">
                      {order.shippingAddress.recipientName} ·{" "}
                      {order.shippingAddress.line1}
                      {order.shippingAddress.line2
                        ? `, ${order.shippingAddress.line2}`
                        : ""}
                      , {order.shippingAddress.postalCode}{" "}
                      {order.shippingAddress.city} ({order.shippingAddress.country}
                      )
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-stone-700">
                      Seguimiento del envío
                    </p>
                    {order.trackingNumber ? (
                      <p className="mt-0.5 font-mono text-stone-700">
                        {order.carrier ? `${order.carrier}: ` : ""}
                        {order.trackingNumber}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-stone-500">
                        Pendiente de número de seguimiento por el vendedor.
                      </p>
                    )}
                  </div>
                </div>

                {/* Role-specific Escrow actions */}
                {isSeller && order.status === "escrow_funded" && (
                  <div className="mt-4 space-y-2.5 rounded-xl border border-stone-200 bg-stone-50/60 p-3.5 text-xs">
                    <p className="font-medium text-stone-900">
                      El pago ya está asegurado en Escrow. Añade el envío para
                      proteger la operación:
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        placeholder="Transportista (DHL, Correos Express, UPS...)"
                        value={carrierByOrder[order.id] ?? ""}
                        onChange={(e) =>
                          setCarrierByOrder((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }))
                        }
                        className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-stone-900"
                      />
                      <input
                        type="text"
                        placeholder="Nº de seguimiento"
                        value={trackingByOrder[order.id] ?? ""}
                        onChange={(e) =>
                          setTrackingByOrder((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }))
                        }
                        className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-stone-900"
                      />
                      <button
                        type="button"
                        disabled={
                          isBusy || !(trackingByOrder[order.id] ?? "").trim()
                        }
                        onClick={() => {
                          const carrier =
                            (carrierByOrder[order.id] ?? "").trim() ||
                            "Mensajería asegurada";
                          const tracking = (
                            trackingByOrder[order.id] ?? ""
                          ).trim();
                          const deadline = new Date(
                            Date.now() + 7 * 24 * 60 * 60 * 1000,
                          ).toISOString();
                          void updateOrderStatus(
                            order,
                            "shipped",
                            {
                              status: "shipped",
                              label: `Enviado vía ${carrier} (${tracking})`,
                              actor: "seller",
                            },
                            {
                              carrier,
                              tracking_number: tracking,
                              inspection_deadline_at: deadline,
                            },
                          );
                        }}
                        className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Marcar como enviado</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void updateOrderStatus(order, "refunded", {
                          status: "refunded",
                          label:
                            "Venta cancelada por el vendedor · Depósito Escrow reembolsado",
                          actor: "seller",
                        })
                      }
                      className="cursor-pointer text-[11px] text-stone-500 underline hover:text-red-600"
                    >
                      Cancelar venta y reembolsar depósito al comprador
                    </button>
                  </div>
                )}

                {isBuyer &&
                  (order.status === "shipped" ||
                    order.status === "delivered") && (
                    <div className="mt-4 space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs">
                      <p className="font-medium text-stone-900">
                        ¿Has recibido el equipo y coincide con las fotos y
                        especificaciones?
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void updateOrderStatus(order, "completed", {
                              status: "completed",
                              label:
                                "Recepción confirmada · Fondos Escrow liberados al vendedor",
                              actor: "buyer",
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            Confirmar entrega y liberar fondos Escrow
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setShowDisputeForm((curr) =>
                              curr === order.id ? null : order.id,
                            )
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300 bg-white px-3.5 py-2 text-xs font-medium text-amber-800 hover:bg-amber-50"
                        >
                          <AlertTriangle
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Abrir incidencia (retener fondos)</span>
                        </button>
                      </div>

                      {showDisputeForm === order.id && (
                        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            placeholder="Describe el problema con el envío o estado del equipo..."
                            value={disputeByOrder[order.id] ?? ""}
                            onChange={(e) =>
                              setDisputeByOrder((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs outline-none focus:border-stone-900"
                          />
                          <button
                            type="button"
                            disabled={
                              isBusy ||
                              !(disputeByOrder[order.id] ?? "").trim()
                            }
                            onClick={() => {
                              const reason = (
                                disputeByOrder[order.id] ?? ""
                              ).trim();
                              void updateOrderStatus(
                                order,
                                "disputed",
                                {
                                  status: "disputed",
                                  label:
                                    "Incidencia abierta · Fondos Escrow congelados",
                                  actor: "buyer",
                                  note: reason,
                                },
                                { dispute_reason: reason },
                              );
                            }}
                            className="cursor-pointer rounded-full bg-amber-700 px-4 py-2 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-50"
                          >
                            Retener fondos
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                {order.status === "disputed" && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                    <p className="font-semibold">
                      Incidencia en revisión · Fondos retenidos en Escrow
                    </p>
                    {order.disputeReason && (
                      <p className="mt-1 text-amber-800">
                        Motivo: {order.disputeReason}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {isSeller && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void updateOrderStatus(order, "refunded", {
                              status: "refunded",
                              label:
                                "Vendedor aceptó devolución · Depósito Escrow reembolsado",
                              actor: "seller",
                            })
                          }
                          className="cursor-pointer rounded-full bg-stone-900 px-3.5 py-1.5 text-[11px] font-medium text-stone-50"
                        >
                          Aceptar devolución y reembolsar
                        </button>
                      )}
                      {isBuyer && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void updateOrderStatus(order, "completed", {
                              status: "completed",
                              label:
                                "Incidencia resuelta · Fondos liberados al vendedor",
                              actor: "buyer",
                            })
                          }
                          className="cursor-pointer rounded-full bg-stone-900 px-3.5 py-1.5 text-[11px] font-medium text-stone-50"
                        >
                          Resolver y liberar fondos
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Compact Escrow Audit Trail */}
                {order.timeline.length > 0 && (
                  <ul className="mt-4 space-y-1 border-t border-stone-100 pt-3 text-[11px] text-stone-500">
                    {order.timeline.map((ev, idx) => (
                      <li
                        key={`${ev.at}-${idx}`}
                        className="flex flex-wrap items-baseline justify-between gap-2"
                      >
                        <span>
                          • {ev.label}
                          {ev.note ? ` — "${ev.note}"` : ""}
                        </span>
                        <span className="font-mono text-[10px] text-stone-400">
                          {formatDate(ev.at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
