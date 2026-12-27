"use client";

import {
  GEAR_CATEGORY_LABELS,
  GEAR_CONDITION_LABELS,
  computeEscrowBreakdown,
  formatCurrencyCents,
  type MarketplaceListing,
  type ShippingAddress,
} from "@potoalbum/album-schema";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Truck,
  User,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ShippingAddressesSection } from "@/features/market/ShippingAddressesSection";
import {
  formatGearSpecsRows,
  getGearCategoryMeta,
} from "@/features/market/gear-specs-config";
import { createClient } from "@/lib/supabase/client";

export interface GearSamplePhoto {
  id: string;
  previewUrl: string;
  alt: string;
  tripTitle: string | null;
  tripHref: string | null;
}

interface MarketplaceProductViewProps {
  listing: MarketplaceListing;
  samplePhotos?: GearSamplePhoto[];
  currentUserId: string | null;
  currentUserLabel: string;
  initialAddresses: ShippingAddress[];
}

export function MarketplaceProductView({
  listing: initialListing,
  samplePhotos = [],
  currentUserId,
  currentUserLabel,
  initialAddresses,
}: MarketplaceProductViewProps) {
  const [listing, setListing] = useState<MarketplaceListing>(initialListing);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [addresses, setAddresses] =
    useState<ShippingAddress[]>(initialAddresses);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    initialAddresses.find((a) => a.isDefault)?.id ??
      initialAddresses[0]?.id ??
      null,
  );
  const [showCheckout, setShowCheckout] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [createdOrderCode, setCreatedOrderCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const meta = getGearCategoryMeta(listing.category);
  const CategoryIcon = meta.Icon;
  const specsRows = formatGearSpecsRows(listing.category, listing.specs);
  const isOwnListing = Boolean(
    currentUserId && currentUserId === listing.sellerId,
  );
  const isAvailable =
    listing.forSale &&
    listing.status === "available" &&
    listing.priceCents > 0;

  const breakdown = computeEscrowBreakdown({
    itemPriceCents: listing.priceCents,
    shippingCents: listing.shippingCents,
    escrowFeePercent: listing.acceptsEscrow ? listing.escrowFeePercent : 0,
  });

  const selectedAddress =
    addresses.find((a) => a.id === selectedAddressId) ?? null;

  const handleConfirmEscrowPayment = async () => {
    if (!currentUserId || !selectedAddress || !isAvailable) return;
    setSubmittingOrder(true);
    setErrorMessage(null);

    try {
      const nowIso = new Date().toISOString();
      const orderCode = `PO-${new Date().getFullYear()}-${Math.floor(
        1000 + Math.random() * 9000,
      )}`;
      const supabase = createClient();

      const { error } = await supabase.from("escrow_orders").insert({
        order_code: orderCode,
        listing_id: listing.id,
        seller_id: listing.sellerId,
        buyer_id: currentUserId,
        seller_label: listing.sellerDisplayName,
        buyer_label: currentUserLabel,
        item_snapshot: {
          listingId: listing.id,
          category: listing.category,
          brand: listing.brand ?? null,
          name: listing.name,
          condition: listing.condition,
          photoUrl: listing.photos[0] ?? null,
          locationCity: listing.locationCity ?? null,
        },
        item_price_cents: breakdown.itemPriceCents,
        shipping_cents: breakdown.shippingCents,
        escrow_fee_cents: breakdown.escrowFeeCents,
        total_cents: breakdown.totalCents,
        currency: listing.currency,
        shipping_address: selectedAddress,
        status: "escrow_funded",
        timeline: [
          {
            status: "escrow_funded",
            label:
              "Pago depositado y protegido en cuenta Escrow POtoalbum · Pendiente de envío",
            actor: "buyer",
            at: nowIso,
          },
        ],
        created_at: nowIso,
        updated_at: nowIso,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setListing((prev) => ({ ...prev, status: "reserved" }));
      setCreatedOrderCode(orderCode);
    } finally {
      setSubmittingOrder(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-8 sm:pt-12">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link
          href="/market"
          className="inline-flex items-center gap-1.5 text-sm text-stone-500 transition-colors hover:text-stone-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Explorar mercado</span>
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs text-stone-600">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          <span>Marketplace P2P · Protección Escrow</span>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* LEFT COLUMN: Product Gallery + Specs + Description */}
        <div className="space-y-8">
          <div className="overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)]">
            <div className="aspect-[4/3] w-full bg-stone-100">
              {listing.photos[activePhotoIndex] ? (
                <img
                  src={listing.photos[activePhotoIndex]}
                  alt={`${listing.brand ?? ""} ${listing.name}`.trim()}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-stone-400">
                  <CategoryIcon className="h-12 w-12" aria-hidden="true" />
                  <span className="text-xs">
                    {GEAR_CATEGORY_LABELS[listing.category]}
                  </span>
                </div>
              )}
            </div>

            {listing.photos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto border-t border-[var(--hairline)] p-3">
                {listing.photos.map((photoUrl, idx) => (
                  <button
                    key={`${photoUrl}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-all ${
                      idx === activePhotoIndex
                        ? "border-stone-900"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={photoUrl}
                      alt={`Miniatura ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Description */}
          {listing.description && (
            <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
                Descripción del propietario
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-stone-700">
                {listing.description}
              </p>
            </section>
          )}

          {/* Category-specific technical specifications */}
          {specsRows.length > 0 && (
            <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
                Ficha técnica ({GEAR_CATEGORY_LABELS[listing.category]})
              </h2>
              <dl className="mt-4 divide-y divide-[var(--hairline)] text-sm">
                {listing.brand && (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-stone-500">Marca</dt>
                    <dd className="font-medium text-stone-900">
                      {listing.brand}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-stone-500">Estado</dt>
                  <dd className="font-medium text-stone-900">
                    {GEAR_CONDITION_LABELS[listing.condition]}
                  </dd>
                </div>
                {specsRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex justify-between gap-4 py-2.5"
                  >
                    <dt className="text-stone-500">{row.label}</dt>
                    <dd className="text-right font-medium text-stone-900">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {/* Real Sample Photos Taken With This Exact Gear */}
          {samplePhotos.length > 0 && (
            <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Fotografías reales tomadas con este equipo</span>
                </h2>
                <span className="text-[11px] text-stone-400">
                  {samplePhotos.length}{" "}
                  {samplePhotos.length === 1 ? "muestra" : "muestras"}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {samplePhotos.map((photo) => {
                  const content = (
                    <div className="group overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
                      <div className="aspect-[4/3] overflow-hidden">
                        <img
                          src={photo.previewUrl}
                          alt={photo.alt}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      </div>
                      {photo.tripTitle && (
                        <div className="flex items-center justify-between gap-1.5 bg-white px-2.5 py-1.5 text-[11px] text-stone-600">
                          <span className="truncate">{photo.tripTitle}</span>
                          {photo.tripHref && (
                            <ExternalLink
                              className="h-3 w-3 shrink-0 text-stone-400"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );

                  return photo.tripHref ? (
                    <Link key={photo.id} href={photo.tripHref}>
                      {content}
                    </Link>
                  ) : (
                    <div key={photo.id}>{content}</div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN: Price, Chrono24-style Escrow Checkout & Seller Info */}
        <div className="space-y-6">
          <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 font-medium text-stone-700">
                <CategoryIcon className="h-3 w-3" aria-hidden="true" />
                <span>{GEAR_CATEGORY_LABELS[listing.category]}</span>
              </span>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-stone-700">
                {GEAR_CONDITION_LABELS[listing.condition]}
              </span>
              {listing.status === "reserved" && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900">
                  Reservado en Escrow
                </span>
              )}
              {listing.status === "sold" && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-900">
                  Vendido
                </span>
              )}
            </div>

            <h1 className="mt-3 font-[family-name:var(--font-serif)] text-3xl leading-tight text-stone-900 sm:text-4xl">
              {listing.brand ? `${listing.brand} ` : ""}
              {listing.name}
            </h1>

            {listing.locationCity && (
              <p className="mt-2 inline-flex items-center gap-1 text-xs text-stone-500">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{listing.locationCity}</span>
              </p>
            )}

            <div className="mt-6 border-y border-[var(--hairline)] py-5">
              <p className="font-[family-name:var(--font-serif)] text-4xl text-stone-900">
                {formatCurrencyCents(listing.priceCents, listing.currency)}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                {listing.shippingCents > 0
                  ? `+ ${formatCurrencyCents(listing.shippingCents, listing.currency)} envío asegurado`
                  : "Envío asegurado incluido"}
                {listing.acceptsEscrow
                  ? ` · Protección Escrow (${listing.escrowFeePercent}%)`
                  : ""}
              </p>
            </div>

            {/* Order created success state */}
            {createdOrderCode ? (
              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm">
                <div className="flex items-center gap-2 font-semibold text-emerald-900">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>Pago depositado en Escrow</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-emerald-800">
                  Pedido <strong className="font-mono">{createdOrderCode}</strong>{" "}
                  confirmado. El artículo queda reservado para ti y el dinero
                  permanece protegido hasta que recibas el paquete y confirmes
                  que todo está perfecto.
                </p>
                <Link
                  href="/account?tab=orders"
                  className="mt-4 inline-flex items-center justify-center rounded-full bg-stone-900 px-5 py-2.5 text-xs font-medium text-stone-50 hover:bg-stone-800"
                >
                  Seguir mi pedido Escrow
                </Link>
              </div>
            ) : isOwnListing ? (
              <div className="mt-6 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs text-stone-700">
                <p className="font-medium text-stone-900">
                  Este artículo pertenece a tu perfil
                </p>
                <p className="mt-1 text-stone-500">
                  Puedes editar su precio, fotos, estado o retirarlo de la venta
                  desde tu cuenta.
                </p>
                <Link
                  href="/account?tab=gear"
                  className="mt-3 inline-flex rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
                >
                  Gestionar en mi perfil
                </Link>
              </div>
            ) : !isAvailable ? (
              <div className="mt-6 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs text-stone-600">
                Este artículo ya no está disponible para nuevas compras (
                {listing.status === "reserved"
                  ? "reservado en Escrow"
                  : "vendido"}
                ).
              </div>
            ) : !currentUserId ? (
              <div className="mt-6 space-y-3">
                <Link
                  href={`/login?next=/market/${listing.id}`}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Iniciar sesión para comprar con Escrow</span>
                </Link>
                <p className="text-center text-[11px] text-stone-500">
                  Necesitas una cuenta gratuita para gestionar tu dirección de
                  envío y la liberación segura de fondos.
                </p>
              </div>
            ) : !showCheckout ? (
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => setShowCheckout(true)}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3.5 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Comprar con Protección Escrow</span>
                </button>
              </div>
            ) : (
              /* Inline Chrono24-style Escrow Checkout */
              <div className="mt-6 space-y-5 border-t border-[var(--hairline)] pt-5">
                <ShippingAddressesSection
                  userId={currentUserId}
                  initialAddresses={addresses}
                  selectable={true}
                  selectedAddressId={selectedAddressId}
                  onSelectAddress={(addr) => setSelectedAddressId(addr.id)}
                  onAddressesChange={(next) => {
                    setAddresses(next);
                    if (!selectedAddressId && next[0]) {
                      setSelectedAddressId(next[0].id);
                    }
                  }}
                />

                <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-4 text-xs">
                  <p className="font-semibold text-stone-900">
                    Resumen del depósito Escrow
                  </p>
                  <dl className="mt-2.5 space-y-1.5 text-stone-600">
                    <div className="flex justify-between">
                      <dt>Artículo</dt>
                      <dd>
                        {formatCurrencyCents(
                          breakdown.itemPriceCents,
                          listing.currency,
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Envío asegurado</dt>
                      <dd>
                        {breakdown.shippingCents > 0
                          ? formatCurrencyCents(
                              breakdown.shippingCents,
                              listing.currency,
                            )
                          : "Incluido"}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>
                        Protección Escrow ({breakdown.feePercent}%)
                      </dt>
                      <dd>
                        {formatCurrencyCents(
                          breakdown.escrowFeeCents,
                          listing.currency,
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-semibold text-stone-900">
                      <dt>Total en depósito seguro</dt>
                      <dd>
                        {formatCurrencyCents(
                          breakdown.totalCents,
                          listing.currency,
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>

                {errorMessage && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                  >
                    {errorMessage}
                  </p>
                )}

                <button
                  type="button"
                  disabled={submittingOrder || !selectedAddress}
                  onClick={() => void handleConfirmEscrowPayment()}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3.5 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
                >
                  {submittingOrder ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {selectedAddress
                      ? `Depositar ${formatCurrencyCents(breakdown.totalCents, listing.currency)} en Escrow`
                      : "Selecciona o añade una dirección de envío"}
                  </span>
                </button>
              </div>
            )}

            {/* Chrono24-style 3-step Buyer Protection trust card */}
            <div className="mt-6 space-y-3 rounded-2xl bg-stone-50/80 p-4 text-xs text-stone-600">
              <p className="font-semibold text-stone-900">
                Cómo te protege el Escrow de POtoalbum
              </p>
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <p>
                  <strong className="text-stone-800">1. Depósito seguro:</strong>{" "}
                  tu pago queda retenido y el vendedor solo cobra cuando
                  confirmas la entrega.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <Truck
                  className="mt-0.5 h-4 w-4 shrink-0 text-stone-700"
                  aria-hidden="true"
                />
                <p>
                  <strong className="text-stone-800">
                    2. Envío con seguimiento:
                  </strong>{" "}
                  el vendedor registra transportista y número de tracking desde
                  su perfil.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <PackageCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-stone-700"
                  aria-hidden="true"
                />
                <p>
                  <strong className="text-stone-800">
                    3. Inspección de 7 días:
                  </strong>{" "}
                  revisas el equipo al recibirlo; si algo no coincide, retienes
                  los fondos en 1 clic.
                </p>
              </div>
            </div>
          </section>

          {/* Seller card */}
          <section className="flex items-center gap-3.5 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-stone-200 bg-stone-100">
              {listing.sellerAvatarUrl ? (
                <img
                  src={listing.sellerAvatarUrl}
                  alt={listing.sellerDisplayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-stone-400">
                  <User className="h-5 w-5" aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.12em] text-stone-400">
                Vendedor particular
              </p>
              <p className="truncate text-sm font-semibold text-stone-900">
                {listing.sellerDisplayName}
              </p>
              {listing.locationCity && (
                <p className="truncate text-xs text-stone-500">
                  {listing.locationCity}
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
