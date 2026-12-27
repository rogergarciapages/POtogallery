"use client";

import {
  GEAR_CATEGORY_LABELS,
  GEAR_CONDITION_LABELS,
  formatCurrencyCents,
  type GearCategory,
  type MarketplaceListing,
} from "@potoalbum/album-schema";
import {
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  User,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  GEAR_CATEGORY_LIST,
  formatGearSpecsRows,
  getGearCategoryMeta,
} from "@/features/market/gear-specs-config";

interface MarketplaceIndexViewProps {
  listings: MarketplaceListing[];
  isAuthenticated: boolean;
}

type SortOption = "newest" | "price_asc" | "price_desc";

export function MarketplaceIndexView({
  listings,
  isAuthenticated,
}: MarketplaceIndexViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<GearCategory | "all">(
    "all",
  );
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = listings.filter((item) => {
      if (onlyAvailable && item.status !== "available") return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.brand,
        item.name,
        item.description,
        item.locationCity,
        item.sellerDisplayName,
        GEAR_CATEGORY_LABELS[item.category],
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    if (sortBy === "price_asc") {
      return [...list].sort((a, b) => a.priceCents - b.priceCents);
    }
    if (sortBy === "price_desc") {
      return [...list].sort((a, b) => b.priceCents - a.priceCents);
    }
    return list;
  }, [categoryFilter, listings, onlyAvailable, searchQuery, sortBy]);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-8 sm:pt-14">
      {/* Editorial Header */}
      <section className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-stone-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            <span>Marketplace P2P · Protección Escrow</span>
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-serif)] text-4xl text-stone-900 sm:text-5xl">
            Equipo fotográfico entre particulares
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-stone-600">
            Cámaras, lentes, rollos, filtros y mochilas publicados directamente
            por fotógrafos de POtoalbum. Inspecciona fotos reales tomadas con
            cada pieza y paga con fondos protegidos en depósito Escrow.
          </p>
        </div>

        <Link
          href={isAuthenticated ? "/account?tab=gear" : "/login?next=/account?tab=gear"}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Vender mi equipo</span>
        </Link>
      </section>

      {/* Search, Category Filter & Sort */}
      <section className="mt-8 space-y-4 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Buscar cámara, lente, rollo, mochila, ciudad..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-full border border-stone-200 bg-stone-50/70 py-2 pl-10 pr-4 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-stone-200 bg-white px-3.5 py-2 text-stone-700">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="h-3.5 w-3.5 accent-stone-900"
              />
              <span>Solo disponibles</span>
            </label>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Ordenar anuncios"
              className="rounded-full border border-stone-200 bg-white px-3.5 py-2 text-stone-700 outline-none focus:border-stone-900"
            >
              <option value="newest">Más recientes</option>
              <option value="price_asc">Menor precio</option>
              <option value="price_desc">Mayor precio</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              categoryFilter === "all"
                ? "bg-stone-900 text-stone-50"
                : "bg-stone-100 text-stone-600 hover:text-stone-900"
            }`}
          >
            Todo ({listings.length})
          </button>
          {GEAR_CATEGORY_LIST.map(({ id, label, Icon }) => {
            const count = listings.filter((item) => item.category === id).length;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCategoryFilter(id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  categoryFilter === id
                    ? "bg-stone-900 text-stone-50"
                    : "bg-stone-100 text-stone-600 hover:text-stone-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {label}
                  {count > 0 ? ` (${count})` : ""}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Listings Grid */}
      {filtered.length === 0 ? (
        <section className="mt-8 rounded-3xl border border-dashed border-stone-300 bg-white/60 px-6 py-16 text-center">
          <p className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
            No hay artículos que coincidan
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone-600">
            Prueba otra categoría o publica el primer equipo desde tu perfil de
            usuario.
          </p>
          <Link
            href={isAuthenticated ? "/account?tab=gear" : "/login?next=/account?tab=gear"}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 hover:bg-stone-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Publicar equipo en mi perfil</span>
          </Link>
        </section>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const meta = getGearCategoryMeta(item.category);
            const Icon = meta.Icon;
            const highlights = formatGearSpecsRows(
              item.category,
              item.specs,
            ).slice(0, 2);

            return (
              <li
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] transition-shadow hover:shadow-md"
              >
                <Link href={`/market/${item.id}`} className="block">
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
                    {item.photos[0] ? (
                      <img
                        src={item.photos[0]}
                        alt={`${item.brand ?? ""} ${item.name}`.trim()}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-stone-400">
                        <Icon className="h-10 w-10" aria-hidden="true" />
                        <span className="text-xs">
                          {GEAR_CATEGORY_LABELS[item.category]}
                        </span>
                      </div>
                    )}

                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/92 px-2.5 py-1 text-[10px] font-medium text-stone-800 backdrop-blur-sm">
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        <span>{GEAR_CATEGORY_LABELS[item.category]}</span>
                      </span>
                      {item.status !== "available" && (
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                            item.status === "reserved"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-900"
                          }`}
                        >
                          {item.status === "reserved" ? "Reservado" : "Vendido"}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500">
                    <span>{GEAR_CONDITION_LABELS[item.condition]}</span>
                    {item.acceptsEscrow && (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        <span>Escrow</span>
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/market/${item.id}`}
                    className="mt-1.5 font-[family-name:var(--font-serif)] text-2xl leading-snug text-stone-900 hover:underline"
                  >
                    {item.brand ? `${item.brand} ` : ""}
                    {item.name}
                  </Link>

                  {highlights.length > 0 && (
                    <p className="mt-1.5 truncate text-xs text-stone-500">
                      {highlights.map((h) => h.value).join(" · ")}
                    </p>
                  )}

                  <div className="mt-4 flex items-baseline justify-between gap-2">
                    <p className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                      {formatCurrencyCents(item.priceCents, item.currency)}
                    </p>
                    <span className="text-[11px] text-stone-500">
                      {item.shippingCents > 0
                        ? `+ ${formatCurrencyCents(item.shippingCents, item.currency)} envío`
                        : "Envío incluido"}
                    </span>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-3.5 text-xs text-stone-500">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border border-stone-200 bg-stone-100">
                        {item.sellerAvatarUrl ? (
                          <img
                            src={item.sellerAvatarUrl}
                            alt={item.sellerDisplayName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <User className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                        )}
                      </span>
                      <span className="truncate text-stone-700">
                        {item.sellerDisplayName}
                      </span>
                    </div>

                    {item.locationCity && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-stone-400">
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        <span className="max-w-[110px] truncate">
                          {item.locationCity}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
