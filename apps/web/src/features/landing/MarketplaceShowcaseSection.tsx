"use client";

import {
  ArrowRight,
  Check,
  Download,
  FileCheck2,
  Frame,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  LANDING_MARKETPLACE_EXAMPLE,
  type PhotoMarketplaceFormatId,
} from "@/features/landing/landing-showcase";

const FORMAT_ICONS: Record<PhotoMarketplaceFormatId, typeof Frame> = {
  fine_art_print: Frame,
  high_res_download: Download,
  usage_license: FileCheck2,
};

function formatEur(eur: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(eur);
}

/**
 * Integrated photographic marketplace section built seamlessly on top of trips
 * and galleries: fine-art prints, high-res downloads, and usage licenses without
 * breaking the serene album aesthetic.
 */
export function MarketplaceShowcaseSection() {
  const { trip, asset, photographerName, editionNote, options } =
    LANDING_MARKETPLACE_EXAMPLE;

  const [selectedId, setSelectedId] =
    useState<PhotoMarketplaceFormatId>("fine_art_print");

  const activeOption =
    options.find((option) => option.id === selectedId) ?? options[0]!;

  return (
    <section
      aria-labelledby="marketplace-section-heading"
      className="border-y border-[var(--hairline)] bg-[var(--surface)]/70 py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Editorial explanation + Photographer vs Buyer benefits */}
          <div className="lg:col-span-6">
            <p className="text-xs uppercase tracking-[0.2em] text-stone-500">
              Marketplace integrado en tus galerías
            </p>
            <h2
              id="marketplace-section-heading"
              className="mt-3 font-[family-name:var(--font-serif)] text-4xl leading-[1.1] text-stone-900 sm:text-5xl"
            >
              Vende tus fotografías sin sacar a nadie de la calma del álbum.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-stone-600">
              Activa la venta directa sobre cualquier viaje o fotografía: copias
              físicas Fine Art, descargas en alta resolución y licencias de uso.
              La tienda vive dentro de la misma estética limpia de tu galería,
              sin banners ni pasarelas que rompan el momento.
            </p>

            {/* What the photographer gains vs what the buyer gains */}
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-[var(--hairline)] bg-[var(--canvas)] p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
                  Qué gana el fotógrafo
                </p>
                <ul className="mt-3 space-y-2.5 text-sm text-stone-700">
                  <li className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>
                      Entrega editorial impecable que revaloriza cada serie.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>
                      Monetización directa de copias, archivos y licencias con
                      tus propios precios.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>
                      Opcional: solo aparece en las fotografías que tú decidas
                      habilitar.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-3xl border border-[var(--hairline)] bg-[var(--canvas)] p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
                  Qué gana el comprador
                </p>
                <ul className="mt-3 space-y-2.5 text-sm text-stone-700">
                  <li className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>
                      Compra sencilla en dos pasos sin salir de la fotografía.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>
                      Privacidad respetada, sin rastreo publicitario ni ruido.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>
                      Calidad original de archivo, perfil de color fiel y
                      licencia clara.
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/market"
                className="hl-p1 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
              >
                <span>Explorar el marketplace</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/demo"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4 transition-colors hover:text-stone-900 hover:decoration-stone-900"
              >
                <span>Ver galería interactiva</span>
              </Link>
            </div>
          </div>

          {/* Serene interactive in-album purchase card modeled on @potoalbum/album-schema */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[2rem] border border-[var(--hairline)] bg-[var(--canvas)] p-4 shadow-xs sm:p-6">
              <div className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-2">
                <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-[var(--surface-subtle)]">
                  <img
                    src={asset.previewUrl}
                    alt={asset.alt}
                    width={asset.width}
                    height={asset.height}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                    {asset.caption}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {trip.title} · {asset.locationLabel} · Por{" "}
                    {photographerName}
                  </p>
                </div>
                <span className="hl-p3 rounded-full px-2.5 py-1 text-[11px] font-medium">
                  {editionNote}
                </span>
              </div>

              {/* Clean format selector: Print / High-res / License */}
              <div
                role="group"
                aria-label="Seleccionar formato de compra"
                className="mt-5 grid grid-cols-3 gap-2"
              >
                {options.map((option) => {
                  const active = option.id === selectedId;
                  const Icon = FORMAT_ICONS[option.id];
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedId(option.id)}
                      className={`flex cursor-pointer flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)] ${
                        active
                          ? "hl-p2"
                          : "border-[var(--hairline)] bg-[var(--surface)] text-stone-700 hover:border-stone-400"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span className="text-xs font-semibold leading-tight">
                        {option.shortLabel}
                      </span>
                      <span className="font-mono text-[11px] opacity-85">
                        {formatEur(option.priceEur)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active format summary */}
              <div className="mt-4 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-semibold text-stone-900">
                    {activeOption.label}
                  </p>
                  <p className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                    {formatEur(activeOption.priceEur)}
                  </p>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                  {activeOption.details}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-3 text-[11px] text-stone-500">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>{activeOption.deliverySummary}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
