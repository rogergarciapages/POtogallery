"use client";

import {
  DEFAULT_GALLERY_CATEGORY_META,
  MERCH_PRODUCT_CATALOG,
  RESELLER_PLATFORM_CATALOG,
  formatCurrencyCents,
  getGalleryCategoryMeta,
  type GalleryCategory,
  type GalleryCategoryMeta,
  type MerchProductType,
} from "@potoalbum/album-schema";
import {
  Calendar,
  Camera,
  Check,
  Clock,
  ExternalLink,
  MapPin,
  Package,
  ShoppingBag,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useState } from "react";

interface GalleryCategoryCardProps {
  category: GalleryCategory;
  meta?: GalleryCategoryMeta | null;
  galleryTitle?: string;
  isDarkCanvas?: boolean;
  /** Optional class override when embedded inside a CSS grid */
  className?: string;
}

function formatEventDateParts(isoDate: string | null | undefined): {
  day: string;
  month: string;
  full: string;
} | null {
  if (!isoDate) return null;
  const parsed = new Date(`${isoDate.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return {
    day: new Intl.DateTimeFormat("es-ES", { day: "2-digit" }).format(parsed),
    month: new Intl.DateTimeFormat("es-ES", { month: "short" })
      .format(parsed)
      .replace(".", "")
      .toUpperCase(),
    full: new Intl.DateTimeFormat("es-ES", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(parsed),
  };
}

const DELIVERY_STATUS_LABELS = {
  proof: "Pruebas en revisión",
  selection: "Selección del cliente",
  delivered: "Galería entregada",
} as const;

/**
 * Category-specific visual card embeddable inside a Gallery or Trip in
 * Full-Width ("full") or Partial-Width ("partial") mode.
 */
export function GalleryCategoryCard({
  category,
  meta: rawMeta,
  galleryTitle,
  isDarkCanvas = false,
  className = "",
}: GalleryCategoryCardProps) {
  const meta = rawMeta ?? DEFAULT_GALLERY_CATEGORY_META;
  const [selectedMerch, setSelectedMerch] = useState<MerchProductType>(
    meta.enabledMerchProducts[0] ?? "print",
  );
  const [merchRequested, setMerchRequested] = useState(false);

  if (meta.showCategoryCard === false) return null;

  const isPartial = meta.cardWidth === "partial";
  const widthClass = isPartial ? "max-w-xl" : "w-full";
  const surfaceClass = isDarkCanvas
    ? "border-white/15 bg-white/8 text-stone-100"
    : "border-[var(--hairline)] bg-[var(--surface)] text-stone-900";
  const mutedClass = isDarkCanvas ? "text-stone-300" : "text-stone-500";
  const subtlePillClass = isDarkCanvas
    ? "border-white/15 bg-white/10 text-stone-100"
    : "hl-p3";

  // 1. EVENT GALLERY: Date, Time & Venue Card (Full or Partial width)
  if (category === "event") {
    const dateParts = formatEventDateParts(meta.eventDate);
    const hasEventDetails = Boolean(
      dateParts ||
        meta.eventStartTime ||
        meta.eventVenue ||
        meta.eventHost ||
        meta.eventNote,
    );
    if (!hasEventDetails) return null;

    const timeRange = [meta.eventStartTime, meta.eventEndTime]
      .filter(Boolean)
      .join(" – ");

    return (
      <section
        aria-label="Fecha y detalles del evento"
        className={`${widthClass} ${className} overflow-hidden rounded-3xl border p-5 shadow-xs sm:p-6 ${surfaceClass}`}
      >
        <div
          className={`flex flex-col gap-5 ${
            isPartial ? "" : "sm:flex-row sm:items-center sm:justify-between"
          }`}
        >
          <div className="flex items-start gap-4">
            {dateParts && (
              <div
                className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border text-center ${
                  isDarkCanvas
                    ? "border-white/20 bg-white/10 text-white"
                    : "hl-p2"
                }`}
              >
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-80">
                  {dateParts.month}
                </span>
                <span className="font-[family-name:var(--font-serif)] text-2xl leading-none">
                  {dateParts.day}
                </span>
              </div>
            )}

            <div className="min-w-0">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${subtlePillClass}`}
              >
                <Calendar className="h-3 w-3" aria-hidden="true" />
                <span>Evento</span>
              </span>
              <h2 className="mt-1.5 font-[family-name:var(--font-serif)] text-xl capitalize leading-snug sm:text-2xl">
                {dateParts ? dateParts.full : galleryTitle || "Fecha del evento"}
              </h2>
              {meta.eventHost && (
                <p className={`mt-0.5 text-xs ${mutedClass}`}>
                  Anfitrión: {meta.eventHost}
                </p>
              )}
            </div>
          </div>

          <div
            className={`flex flex-wrap gap-3 text-xs ${
              isPartial ? "" : "sm:justify-end"
            }`}
          >
            {timeRange && (
              <div
                className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 ${
                  isDarkCanvas
                    ? "border-white/15 bg-white/5"
                    : "border-[var(--hairline)] bg-[var(--canvas)]"
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="font-mono font-medium">{timeRange}</span>
              </div>
            )}
            {meta.eventVenue && (
              <div
                className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 ${
                  isDarkCanvas
                    ? "border-white/15 bg-white/5"
                    : "border-[var(--hairline)] bg-[var(--canvas)]"
                }`}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{meta.eventVenue}</span>
              </div>
            )}
          </div>
        </div>

        {meta.eventNote && (
          <p
            className={`mt-4 border-t pt-3 text-xs leading-relaxed ${
              isDarkCanvas
                ? "border-white/10 text-stone-300"
                : "border-[var(--hairline)] text-stone-600"
            }`}
          >
            {meta.eventNote}
          </p>
        )}
      </section>
    );
  }

  // 2. CLIENT GALLERY: Client Delivery & Selection Card
  if (category === "client") {
    if (!meta.clientName && !meta.projectCode && !meta.deliveryStatus) {
      return null;
    }
    return (
      <section
        aria-label="Ficha de galería de cliente"
        className={`${widthClass} ${className} rounded-3xl border p-5 shadow-xs sm:p-6 ${surfaceClass}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border ${subtlePillClass}`}
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className={`text-[10px] uppercase tracking-[0.16em] ${mutedClass}`}>
                Galería de cliente
                {meta.projectCode ? ` · Ref. ${meta.projectCode}` : ""}
              </p>
              <p className="font-[family-name:var(--font-serif)] text-xl">
                {meta.clientName || galleryTitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {meta.deliveryStatus && (
              <span
                className={`rounded-full border px-3 py-1 text-[11px] font-medium ${subtlePillClass}`}
              >
                {DELIVERY_STATUS_LABELS[meta.deliveryStatus]}
              </span>
            )}
            <span
              className={`rounded-full border px-3 py-1 text-[11px] ${
                isDarkCanvas
                  ? "border-white/15 bg-white/5 text-stone-200"
                  : "border-[var(--hairline)] bg-[var(--canvas)] text-stone-600"
              }`}
            >
              {meta.allowHighResDownload
                ? "Descarga en alta resolución habilitada"
                : "Solo visualización / selección"}
            </span>
          </div>
        </div>
      </section>
    );
  }

  // 3. STUDIO GALLERY: Lighting & Session Card
  if (category === "studio") {
    if (!meta.studioName && !meta.lightingSetup && !meta.backdrop) return null;
    return (
      <section
        aria-label="Ficha de sesión de estudio"
        className={`${widthClass} ${className} rounded-3xl border p-5 shadow-xs sm:p-6 ${surfaceClass}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border ${subtlePillClass}`}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className={`text-[10px] uppercase tracking-[0.16em] ${mutedClass}`}>
                Sesión de estudio
                {meta.sessionDate ? ` · ${meta.sessionDate}` : ""}
              </p>
              <p className="font-[family-name:var(--font-serif)] text-xl">
                {meta.studioName || "Estudio fotográfico"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {meta.lightingSetup && (
              <span
                className={`rounded-full border px-3 py-1 ${
                  isDarkCanvas
                    ? "border-white/15 bg-white/5"
                    : "border-[var(--hairline)] bg-[var(--canvas)]"
                }`}
              >
                Luz: {meta.lightingSetup}
              </span>
            )}
            {meta.backdrop && (
              <span
                className={`rounded-full border px-3 py-1 ${
                  isDarkCanvas
                    ? "border-white/15 bg-white/5"
                    : "border-[var(--hairline)] bg-[var(--canvas)]"
                }`}
              >
                Fondo: {meta.backdrop}
              </span>
            )}
          </div>
        </div>
      </section>
    );
  }

  // 4. PRODUCT GALLERY: Brand & Campaign Card
  if (category === "product") {
    if (!meta.brandName && !meta.collectionName && !meta.skuOrReference) {
      return null;
    }
    return (
      <section
        aria-label="Ficha de galería de producto"
        className={`${widthClass} ${className} rounded-3xl border p-5 shadow-xs sm:p-6 ${surfaceClass}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border ${subtlePillClass}`}
            >
              <Package className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className={`text-[10px] uppercase tracking-[0.16em] ${mutedClass}`}>
                Catálogo de producto
                {meta.campaignSeason ? ` · ${meta.campaignSeason}` : ""}
              </p>
              <p className="font-[family-name:var(--font-serif)] text-xl">
                {[meta.brandName, meta.collectionName]
                  .filter(Boolean)
                  .join(" — ") || galleryTitle}
              </p>
            </div>
          </div>
          {meta.skuOrReference && (
            <span
              className={`rounded-full border px-3 py-1 font-mono text-xs ${subtlePillClass}`}
            >
              SKU · {meta.skuOrReference}
            </span>
          )}
        </div>
      </section>
    );
  }

  // 5. GENERAL GALLERY: Merch Storefront (Prints, Mugs, T-shirts, Calendars) + Pixabay Resellers (Coming soon)
  if (category === "general") {
    const enabledProducts = MERCH_PRODUCT_CATALOG.filter((p) =>
      meta.enabledMerchProducts.includes(p.id),
    );
    const activeProduct =
      enabledProducts.find((p) => p.id === selectedMerch) ?? enabledProducts[0];
    const hasResellers = meta.resellerLinks.length > 0;

    if (!meta.merchEnabled && !hasResellers) return null;

    return (
      <section
        aria-label="Tienda de obra y resellers"
        className={`${widthClass} ${className} space-y-5 rounded-3xl border p-5 shadow-xs sm:p-6 ${surfaceClass}`}
      >
        {meta.merchEnabled && enabledProducts.length > 0 && activeProduct && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <h2 className="font-[family-name:var(--font-serif)] text-xl sm:text-2xl">
                  Tienda de esta galería
                </h2>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${subtlePillClass}`}
              >
                Prints · Merch bajo demanda
              </span>
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Encarga cualquier fotografía de esta colección en formato físico o
              descarga original.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {enabledProducts.map((product) => {
                const priceCents =
                  meta.merchPricesCents[product.id] ??
                  product.defaultPriceCents;
                const active = activeProduct.id === product.id;
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => {
                      setSelectedMerch(product.id);
                      setMerchRequested(false);
                    }}
                    className={`cursor-pointer rounded-2xl border p-3 text-left transition-colors ${
                      active
                        ? "hl-p2"
                        : isDarkCanvas
                          ? "border-white/15 bg-white/5 hover:border-white/35"
                          : "border-[var(--hairline)] bg-[var(--canvas)] hover:border-stone-400"
                    }`}
                  >
                    <p className="text-xs font-semibold leading-tight">
                      {product.label}
                    </p>
                    <p className="mt-1 font-mono text-[11px] opacity-85">
                      {formatCurrencyCents(priceCents, "EUR")}
                    </p>
                  </button>
                );
              })}
            </div>

            <div
              className={`mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs ${
                isDarkCanvas
                  ? "border-white/15 bg-white/5"
                  : "border-[var(--hairline)] bg-[var(--canvas)]"
              }`}
            >
              <div>
                <p className="font-semibold">
                  {activeProduct.label} ·{" "}
                  {formatCurrencyCents(
                    meta.merchPricesCents[activeProduct.id] ??
                      activeProduct.defaultPriceCents,
                    "EUR",
                  )}
                </p>
                <p className={`mt-0.5 text-[11px] ${mutedClass}`}>
                  {activeProduct.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMerchRequested(true)}
                className="hl-p1 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
              >
                {merchRequested ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Solicitud anotada</span>
                  </>
                ) : (
                  <span>Encargar {activeProduct.label}</span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Resellers block (Pixabay, Adobe Stock, Shutterstock... — Coming soon) */}
        <div
          className={`${
            meta.merchEnabled
              ? `border-t pt-4 ${isDarkCanvas ? "border-white/10" : "border-[var(--hairline)]"}`
              : ""
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Resellers fotográficos (Pixabay y bancos de imagen)</span>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${subtlePillClass}`}
            >
              Coming soon
            </span>
          </div>

          {hasResellers ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {meta.resellerLinks.map((link, idx) => {
                const platformInfo = RESELLER_PLATFORM_CATALOG.find(
                  (p) => p.id === link.platform,
                );
                return (
                  <a
                    key={`${link.platform}-${idx}`}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-85 ${
                      isDarkCanvas
                        ? "border-white/20 bg-white/10 text-white"
                        : "border-[var(--hairline)] bg-[var(--canvas)] text-stone-800"
                    }`}
                  >
                    <span>
                      {link.label || `Ver en ${platformInfo?.label ?? link.platform}`}
                    </span>
                    <span className="rounded bg-black/10 px-1.5 py-0.5 text-[9px] uppercase">
                      Coming soon
                    </span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          ) : (
            <p className={`mt-1.5 text-xs ${mutedClass}`}>
              Próximamente podrás sincronizar automáticamente esta galería y sus
              fotos individuales con Pixabay, Adobe Stock y Shutterstock.
            </p>
          )}
        </div>
      </section>
    );
  }

  // 6. TRIP GALLERY: Region / Season summary pill if populated
  if (category === "trip" && (meta.regionLabel || meta.seasonLabel)) {
    const catInfo = getGalleryCategoryMeta("trip");
    return (
      <section
        aria-label="Contexto de galería de viajes"
        className={`${widthClass} ${className} flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 text-xs ${surfaceClass}`}
      >
        <span className="font-medium">
          {catInfo.label} ·{" "}
          {[meta.regionLabel, meta.seasonLabel].filter(Boolean).join(" · ")}
        </span>
      </section>
    );
  }

  return null;
}
