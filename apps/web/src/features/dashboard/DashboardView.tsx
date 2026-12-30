"use client";

import {
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_TRIP_LAYOUT_CONFIG,
  PLAN_CATALOG,
  getGalleryCategoryMeta,
  isUserPremiumActive,
  parseTripLayoutConfig,
  type BillingCycle,
  type Gallery,
  type GalleryVisibility,
  type QuotaUpgradeOrder,
  type Trip,
  type TripLayoutConfig,
  type UserDashboardStats,
  type UserSubscriptionState,
} from "@potoalbum/album-schema";
import {
  ArrowRight,
  Check,
  Copy,
  FolderOpen,
  Globe,
  Link2,
  Lock,
  Palette,
  Plus,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { TripLimitsManager } from "@/features/dashboard/TripLimitsManager";
import { AdSenseDashboardSlot } from "@/features/monetization/AdSenseDashboardSlot";
import { PremiumDashboardCta } from "@/features/monetization/PremiumDashboardCta";
import { PremiumUpgradeModal } from "@/features/monetization/PremiumUpgradeModal";
import { EditorModal } from "@/features/trips/EditorModal";
import { FullWidthTitle } from "@/features/trips/FullWidthTitle";
import {
  GalleryAdvancedSettings,
  type AdvancedSettingsTab,
} from "@/features/trips/GalleryAdvancedSettings";
import {
  resolveEffectiveTripLayout,
  resolveGalleryAppearance,
} from "@/features/trips/gallery-theme";
import { createClient } from "@/lib/supabase/client";
import { mapGalleryRow, type GalleryRow } from "@/lib/supabase/mappers";

interface TripSummaryItem {
  trip: Trip;
  memoryCount: number;
  totalBytes: number;
  coverUrl: string | null;
}

interface PendingEscrowSummary {
  sellerToShip: number;
  buyerInTransit: number;
  disputed: number;
}

interface DashboardViewProps {
  userId: string;
  displayName: string;
  galleries: Gallery[];
  trips: TripSummaryItem[];
  stats: UserDashboardStats;
  pendingEscrow?: PendingEscrowSummary;
  recentQuotaOrders?: QuotaUpgradeOrder[];
  initialSubscription: UserSubscriptionState;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatQuotaMetric(used: number, limit: number, unit: string): string {
  if (unit === "bytes") {
    return `${formatBytes(used)} / ${formatBytes(limit)}`;
  }
  if (unit === "days") return `${used} días`;
  if (unit === "shares") return `${used} / ${limit} activos`;
  if (unit === "commits") return `${used} / ${limit} registros`;
  return `${used} / ${limit} uds.`;
}

function visibilityBadge(visibility: string | undefined) {
  if (visibility === "public") {
    return { label: "Público", Icon: Globe };
  }
  if (visibility === "shared") {
    return { label: "Enlace compartido", Icon: Link2 };
  }
  return { label: "Privado", Icon: Lock };
}

export function DashboardView({
  userId,
  displayName,
  galleries: initialGalleries,
  trips: initialTrips,
  stats,
  pendingEscrow,
  recentQuotaOrders = [],
  initialSubscription,
}: DashboardViewProps) {
  const router = useRouter();
  const [galleries, setGalleries] = useState<Gallery[]>(initialGalleries);
  const [trips, setTrips] = useState<TripSummaryItem[]>(initialTrips);
  const [subscription, setSubscription] =
    useState<UserSubscriptionState>(initialSubscription);
  const [premiumModalOpen, setPremiumModalOpen] = useState(false);
  const [premiumModalCycle, setPremiumModalCycle] =
    useState<BillingCycle>("annual");
  const [selectedGalleryId, setSelectedGalleryId] = useState<string>("all");
  const [copiedTripId, setCopiedTripId] = useState<string | null>(null);

  const isPremium = isUserPremiumActive(subscription);

  // Auto-confirm Stripe Checkout returns for Premium Sin Anuncios
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const premiumOrderId = params.get("premium_order");
    const stripeSession = params.get("stripe_session");
    if (!premiumOrderId || !stripeSession) return;

    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/premium/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: premiumOrderId,
            stripeSessionId: stripeSession,
          }),
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          subscription?: UserSubscriptionState;
          upgradedTrips?: Trip[];
        };
        if (data.subscription) {
          setSubscription(data.subscription);
        }
        if (data.upgradedTrips && data.upgradedTrips.length > 0) {
          const tripById = new Map(data.upgradedTrips.map((t) => [t.id, t]));
          setTrips((prev) =>
            prev.map((item) => {
              const updated = tripById.get(item.trip.id);
              return updated ? { ...item, trip: updated } : item;
            }),
          );
        }
        window.history.replaceState({}, "", "/dashboard");
        router.refresh();
      } catch {
        // Ignore network errors during background return check
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const tripsNearLimitCount = useMemo(() => {
    const nowMs = Date.now();
    return trips.filter(({ trip, totalBytes }) => {
      const limitBytes = trip.storageLimitBytes ?? DEFAULT_GALLERY_LIMIT_BYTES;
      const storageRatio = limitBytes > 0 ? totalBytes / limitBytes : 0;
      const expiresMs = trip.expiresAt
        ? new Date(trip.expiresAt).getTime()
        : null;
      const daysLeft =
        expiresMs != null
          ? Math.ceil((expiresMs - nowMs) / (24 * 60 * 60 * 1000))
          : (trip.retentionDays ?? 10);
      return storageRatio >= 0.7 || daysLeft <= 3;
    }).length;
  }, [trips]);

  const [editingGalleryId, setEditingGalleryId] = useState<string | null>(null);
  const [editingGalleryTab, setEditingGalleryTab] =
    useState<AdvancedSettingsTab>("layout");
  const [savingGalleryLayout, setSavingGalleryLayout] = useState(false);
  const [savingGalleryDetails, setSavingGalleryDetails] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const galleryMap = useMemo(
    () => new Map(galleries.map((g) => [g.id, g])),
    [galleries],
  );

  const galleryStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        tripsCount: number;
        memoriesCount: number;
        totalBytes: number;
        fallbackCoverUrl: string | null;
      }
    >();
    for (const item of trips) {
      if (!item.trip.galleryId) continue;
      const entry = map.get(item.trip.galleryId) ?? {
        tripsCount: 0,
        memoriesCount: 0,
        totalBytes: 0,
        fallbackCoverUrl: null,
      };
      entry.tripsCount += 1;
      entry.memoriesCount += item.memoryCount;
      entry.totalBytes += item.totalBytes;
      if (!entry.fallbackCoverUrl && item.coverUrl) {
        entry.fallbackCoverUrl = item.coverUrl;
      }
      map.set(item.trip.galleryId, entry);
    }
    return map;
  }, [trips]);

  const editingGallery = useMemo(
    () =>
      editingGalleryId ? (galleryMap.get(editingGalleryId) ?? null) : null,
    [editingGalleryId, galleryMap],
  );

  const visibleTrips = useMemo(() => {
    if (selectedGalleryId === "all") return trips;
    if (selectedGalleryId === "ungrouped") {
      return trips.filter((item) => !item.trip.galleryId);
    }
    return trips.filter((item) => item.trip.galleryId === selectedGalleryId);
  }, [selectedGalleryId, trips]);

  const copyShareUrl = async (trip: Trip) => {
    if (!trip.shareToken) return;
    const shareUrl = `${window.location.origin}/share/${trip.shareToken}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedTripId(trip.id);
    setTimeout(() => setCopiedTripId(null), 2000);
  };

  const handleGalleryLayoutChange = async (
    galleryId: string,
    nextConfig: TripLayoutConfig,
  ) => {
    const validated = parseTripLayoutConfig(nextConfig);
    setGalleries((prev) =>
      prev.map((g) =>
        g.id === galleryId ? { ...g, layoutConfig: validated } : g,
      ),
    );
    setTrips((prev) =>
      prev.map((item) =>
        item.trip.galleryId === galleryId &&
        item.trip.inheritGalleryStyle !== false
          ? {
              ...item,
              trip: { ...item.trip, layoutConfig: validated },
            }
          : item,
      ),
    );
    setSavingGalleryLayout(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const nowIso = new Date().toISOString();
      const { error: galleryError } = await supabase
        .from("galleries")
        .update({
          layout_config: validated,
          updated_at: nowIso,
        })
        .eq("id", galleryId);

      if (galleryError) {
        setFeedbackError(galleryError.message);
        return;
      }

      // Keep inheriting trips in sync for shared links too
      await supabase
        .from("trips")
        .update({
          layout_config: validated,
          updated_at: nowIso,
        })
        .eq("gallery_id", galleryId)
        .eq("inherit_gallery_style", true);
    } finally {
      setSavingGalleryLayout(false);
    }
  };

  const handleSaveGalleryDetails = async (
    galleryId: string,
    updates: {
      title: string;
      description: string;
      visibility: GalleryVisibility;
    },
  ) => {
    setSavingGalleryDetails(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("galleries")
        .update({
          title: updates.title.trim(),
          description: updates.description.trim() || null,
          visibility: updates.visibility,
          updated_at: new Date().toISOString(),
        })
        .eq("id", galleryId)
        .select("*")
        .single();

      if (error) {
        setFeedbackError(error.message);
        return;
      }

      const updated = mapGalleryRow(data as GalleryRow);
      setGalleries((prev) =>
        prev.map((g) => (g.id === updated.id ? updated : g)),
      );
      setEditingGalleryId(null);
      router.refresh();
    } finally {
      setSavingGalleryDetails(false);
    }
  };

  const handleUploadGalleryCover = async (galleryId: string, file: File) => {
    if (!file.type.startsWith("image/")) return;
    setUploadingCover(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const objectKey = `${userId}/covers/${crypto.randomUUID()}-${safeFileName}`;

      const { error: uploadError } = await supabase.storage
        .from("trip-memories")
        .upload(objectKey, file, {
          cacheControl: "3600",
          contentType: file.type || "image/jpeg",
          upsert: false,
        });

      if (uploadError) {
        setFeedbackError(`No se pudo subir la portada: ${uploadError.message}`);
        return;
      }

      const { data: urlData } = supabase.storage
        .from("trip-memories")
        .getPublicUrl(objectKey);

      const { error: dbError } = await supabase
        .from("galleries")
        .update({
          cover_url: urlData.publicUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", galleryId);

      if (dbError) {
        setFeedbackError(dbError.message);
        return;
      }

      setGalleries((prev) =>
        prev.map((g) =>
          g.id === galleryId ? { ...g, coverUrl: urlData.publicUrl } : g,
        ),
      );
      router.refresh();
    } finally {
      setUploadingCover(false);
    }
  };

  const handleClearGalleryCover = async (galleryId: string) => {
    setUploadingCover(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("galleries")
        .update({
          cover_url: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", galleryId);

      if (error) {
        setFeedbackError(error.message);
        return;
      }

      setGalleries((prev) =>
        prev.map((g) =>
          g.id === galleryId ? { ...g, coverUrl: undefined } : g,
        ),
      );
      router.refresh();
    } finally {
      setUploadingCover(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-8 sm:pt-14">
      {/* Greeting & primary CTA */}
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-stone-500">
            Tu panel personal
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-serif)] text-4xl text-stone-900 sm:text-5xl">
            Hola, {displayName}
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Resumen real de tus galerías, viajes y cuotas independientes.
          </p>
        </div>

        <Link
          href="/create"
          className="hl-p1 inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Crear galería o viaje</span>
        </Link>
      </section>

      {feedbackError && (
        <p
          role="alert"
          className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          {feedbackError}
        </p>
      )}

      {/* Discreet P2P Escrow action banner — shown ONLY when there is an active order needing attention */}
      {pendingEscrow &&
        pendingEscrow.sellerToShip +
          pendingEscrow.buyerInTransit +
          pendingEscrow.disputed >
          0 && (
          <section
            aria-label="Actividad Escrow pendiente"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-5 py-3.5 text-xs"
          >
            <div className="flex items-center gap-2.5 text-stone-700">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold text-stone-900">
                  Mercado Escrow:
                </strong>{" "}
                {[
                  pendingEscrow.sellerToShip > 0
                    ? `${pendingEscrow.sellerToShip} ${
                        pendingEscrow.sellerToShip === 1
                          ? "venta pendiente de envío"
                          : "ventas pendientes de envío"
                      }`
                    : null,
                  pendingEscrow.buyerInTransit > 0
                    ? `${pendingEscrow.buyerInTransit} ${
                        pendingEscrow.buyerInTransit === 1
                          ? "compra en camino"
                          : "compras en camino"
                      }`
                    : null,
                  pendingEscrow.disputed > 0
                    ? `${pendingEscrow.disputed} incidencia abierta`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <Link
              href="/account?tab=orders"
              className="inline-flex items-center gap-1 font-medium text-stone-900 hover:underline"
            >
              <span>Gestionar pedidos</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </section>
        )}

      {/* Premium Sin Anuncios CTA (Free) or calm active status bar (Premium) */}
      <PremiumDashboardCta
        subscription={subscription}
        tripsNearLimitCount={tripsNearLimitCount}
        tripsCount={trips.length}
        onOpenUpgrade={(cycle) => {
          setPremiumModalCycle(cycle ?? "annual");
          setPremiumModalOpen(true);
        }}
        onOpenManage={() => setPremiumModalOpen(true)}
      />

      {/* Core KPI Stats */}
      <section
        aria-label="Estadísticas generales"
        className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-5"
      >
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Galerías</p>
          <p className="mt-2 text-3xl font-light text-stone-900">
            {stats.galleriesCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Viajes</p>
          <p className="mt-2 text-3xl font-light text-stone-900">
            {stats.tripsCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Recuerdos</p>
          <p className="mt-2 text-3xl font-light text-stone-900">
            {stats.memoriesCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Compartidos / Privados</p>
          <p className="mt-2 text-3xl font-light text-stone-900">
            {stats.sharedTripsCount}{" "}
            <span className="text-lg text-stone-400">
              / {stats.privateTripsCount}
            </span>
          </p>
        </div>
        <div className="col-span-2 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5 lg:col-span-1">
          <p className="text-xs text-stone-500">Almacenamiento real</p>
          <p className="mt-2 text-3xl font-light text-stone-900">
            {formatBytes(stats.totalStoredBytes)}
          </p>
        </div>
      </section>

      {/* Ads are disabled across all plans in PLAN_CATALOG (adsEnabled: false) */}
      {PLAN_CATALOG.free.adsEnabled && (
        <AdSenseDashboardSlot
          isPremium={isPremium}
          onUpgradeClick={() => {
            setPremiumModalCycle("annual");
            setPremiumModalOpen(true);
          }}
        />
      )}

      {/* Independent 6 Quotas */}
      <section aria-labelledby="quotas-stats-heading" className="mt-10">
        <div className="flex items-baseline justify-between">
          <h2
            id="quotas-stats-heading"
            className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500"
          >
            Cuotas independientes y peso revenue-ledger
          </h2>
          <Link
            href="/transparency"
            className="text-xs text-stone-500 underline decoration-stone-300 underline-offset-4 hover:text-stone-900"
          >
            Ver /transparency
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.quotas.map((quota) => {
            const percent = Math.min(
              100,
              Math.round((quota.used / quota.limit) * 100),
            );
            return (
              <div
                key={quota.category}
                className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-stone-900">
                    {quota.label}
                  </span>
                  <span className="font-mono text-[11px] text-stone-400">
                    peso {(quota.revenueLedgerWeight * 100).toFixed(0)}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-600">
                  {formatQuotaMetric(quota.used, quota.limit, quota.unit)}
                </p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="hl-p2-bar h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(percent, quota.used > 0 ? 4 : 0)}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Per-Trip Storage & Retention Limits Manager with AWS Scaling + Stripe/BTC/ETH */}
      <TripLimitsManager
        items={trips.map((item) => ({
          trip: item.trip,
          usedBytes: item.totalBytes,
          memoryCount: item.memoryCount,
          galleryTitle: item.trip.galleryId
            ? (galleryMap.get(item.trip.galleryId)?.title ?? null)
            : null,
        }))}
        recentOrders={recentQuotaOrders}
        onTripUpgraded={(updatedTrip) => {
          setTrips((prev) =>
            prev.map((item) =>
              item.trip.id === updatedTrip.id
                ? { ...item, trip: updatedTrip }
                : item,
            ),
          );
          router.refresh();
        }}
      />

      {/* Styled Galleries Section (reflects gallery style + custom dashboard cover) */}
      {galleries.length > 0 && (
        <section aria-labelledby="galleries-list-heading" className="mt-12">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2
                id="galleries-list-heading"
                className="font-[family-name:var(--font-serif)] text-3xl text-stone-900"
              >
                Tus galerías
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Cada viaje hereda la tipografía, fondo y estilo de su galería.
              </p>
            </div>
          </div>

          <ul className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {galleries.map((gallery) => {
              const gLayout = gallery.layoutConfig ?? DEFAULT_TRIP_LAYOUT_CONFIG;
              const appearance = resolveGalleryAppearance(gLayout);
              const gStats = galleryStatsMap.get(gallery.id) ?? {
                tripsCount: 0,
                memoriesCount: 0,
                totalBytes: 0,
                fallbackCoverUrl: null,
              };
              const coverSrc =
                gallery.coverUrl ??
                gStats.fallbackCoverUrl ??
                "/memories/dawn-sea.svg";
              const badge = visibilityBadge(gallery.visibility);
              const BadgeIcon = badge.Icon;
              const coverDesc =
                gLayout.coverCustomText?.trim() || gallery.description || "";
              const isSelected = selectedGalleryId === gallery.id;

              return (
                <li
                  key={gallery.id}
                  data-preserve-palette="true"
                  style={{
                    backgroundColor: appearance.bgHex,
                    colorScheme: appearance.isDark ? "dark" : "light",
                  }}
                  className={`flex flex-col overflow-hidden rounded-3xl border transition-all hover:shadow-md ${
                    appearance.cardBorderClass
                  } ${isSelected ? "ring-2 ring-stone-900 ring-offset-2" : ""}`}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-200">
                    <img
                      src={coverSrc}
                      alt={gallery.title}
                      width={1600}
                      height={1000}
                      loading="lazy"
                      style={{
                        objectPosition: `${gLayout.coverFocalX ?? 50}% ${gLayout.coverFocalY ?? 50}%`,
                        transform:
                          (gLayout.coverZoom ?? 1) > 1
                            ? `scale(${gLayout.coverZoom ?? 1})`
                            : undefined,
                        transformOrigin: `${gLayout.coverFocalX ?? 50}% ${gLayout.coverFocalY ?? 50}%`,
                      }}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGalleryTab("layout");
                        setEditingGalleryId(gallery.id);
                      }}
                      className="absolute right-3 top-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-950/75 px-3 py-1.5 text-[11px] font-medium text-stone-50 backdrop-blur-md transition-colors hover:bg-stone-950"
                    >
                      <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Estilo y portada</span>
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div
                      style={{ color: appearance.textColorHex, opacity: 0.8 }}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1">
                        <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {getGalleryCategoryMeta(gallery.category).shortLabel}
                        </span>
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 ${appearance.badgeClass}`}
                      >
                        <BadgeIcon className="h-3 w-3" aria-hidden="true" />
                        <span>{badge.label}</span>
                      </span>
                    </div>

                    <div className="mt-2">
                      <FullWidthTitle
                        as="h3"
                        text={gallery.title}
                        fullWidth={appearance.titleFullWidth}
                        minFontPx={16}
                        maxFontPx={72}
                        style={appearance.cardTitleStyle}
                        className={`break-words ${appearance.cardTitleClass}`}
                      />
                    </div>

                    {(gLayout.coverShowDescription ?? true) && coverDesc && (
                      <p
                        style={appearance.cardDescStyle}
                        className={`mt-2 line-clamp-3 leading-relaxed ${appearance.cardDescClass}`}
                      >
                        {coverDesc}
                      </p>
                    )}

                    <div
                      style={{ color: appearance.textColorHex, opacity: 0.82 }}
                      className="mt-auto flex items-center justify-between gap-2 pt-5 text-xs"
                    >
                      {(gLayout.coverShowStats ?? true) ? (
                        <span>
                          {gStats.tripsCount}{" "}
                          {gStats.tripsCount === 1 ? "viaje" : "viajes"} ·{" "}
                          {gStats.memoriesCount}{" "}
                          {gStats.memoriesCount === 1 ? "foto" : "fotos"}
                        </span>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center gap-3">
                        <Link
                          href={`/galleries/${gallery.id}`}
                          style={{ color: appearance.titleColorHex }}
                          className="font-semibold hover:underline"
                        >
                          Abrir galería
                        </Link>
                        <Link
                          href={`/create?galleryId=${gallery.id}`}
                          style={{ color: appearance.titleColorHex }}
                          className="inline-flex items-center gap-1 opacity-80 transition-opacity hover:opacity-100 hover:underline"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          <span>Viaje</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedGalleryId((curr) =>
                              curr === gallery.id ? "all" : gallery.id,
                            )
                          }
                          style={{ color: appearance.titleColorHex }}
                          className="cursor-pointer opacity-80 hover:opacity-100 hover:underline"
                        >
                          {isSelected ? "Filtrada" : "Filtrar"}
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Galleries filter & Trips list */}
      <section aria-labelledby="trips-list-heading" className="mt-12">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <h2
            id="trips-list-heading"
            className="font-[family-name:var(--font-serif)] text-3xl text-stone-900"
          >
            Tus viajes
          </h2>

          {galleries.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedGalleryId("all")}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  selectedGalleryId === "all"
                    ? "hl-p2"
                    : "border border-stone-200 bg-white text-stone-600 hover:text-stone-900"
                }`}
              >
                Todos ({trips.length})
              </button>
              {galleries.map((gallery) => (
                <button
                  key={gallery.id}
                  type="button"
                  onClick={() => setSelectedGalleryId(gallery.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    selectedGalleryId === gallery.id
                      ? "hl-p2"
                      : "border border-stone-200 bg-white text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{gallery.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {visibleTrips.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-dashed border-stone-300 bg-white/60 px-6 py-14 text-center">
            <p className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
              Aún no hay viajes aquí
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-stone-600">
              Crea tu primera galería o viaje para empezar a subir fotos,
              editarlas y compartirlas solo con quien tú decidas.
            </p>
            <Link
              href="/create"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Crear mi primer viaje</span>
            </Link>
          </div>
        ) : (
          <ul className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleTrips.map(({ trip, memoryCount, totalBytes, coverUrl }) => {
              const badge = visibilityBadge(trip.visibility);
              const BadgeIcon = badge.Icon;
              const parentGallery = trip.galleryId
                ? (galleryMap.get(trip.galleryId) ?? null)
                : null;
              const effectiveLayout = resolveEffectiveTripLayout(
                trip,
                parentGallery,
              );
              const appearance = resolveGalleryAppearance(effectiveLayout);
              const isShareable =
                trip.visibility === "shared" || trip.visibility === "public";
              const coverDesc =
                effectiveLayout.coverCustomText?.trim() || trip.summary || "";

              return (
                <li
                  key={trip.id}
                  data-preserve-palette="true"
                  style={{
                    backgroundColor: appearance.bgHex,
                    colorScheme: appearance.isDark ? "dark" : "light",
                  }}
                  className={`flex flex-col overflow-hidden rounded-3xl border transition-shadow hover:shadow-md ${appearance.cardBorderClass}`}
                >
                  <Link href={`/trips/${trip.id}`} className="group block">
                    <div className="aspect-[4/3] w-full overflow-hidden bg-stone-200">
                      <div className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]">
                        <img
                          src={coverUrl ?? "/memories/dawn-sea.svg"}
                          alt={trip.title}
                          width={1600}
                          height={1200}
                          loading="lazy"
                          style={{
                            objectPosition: `${effectiveLayout.coverFocalX ?? 50}% ${effectiveLayout.coverFocalY ?? 50}%`,
                            transform:
                              (effectiveLayout.coverZoom ?? 1) > 1
                                ? `scale(${effectiveLayout.coverZoom ?? 1})`
                                : undefined,
                            transformOrigin: `${effectiveLayout.coverFocalX ?? 50}% ${effectiveLayout.coverFocalY ?? 50}%`,
                          }}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div
                      style={{ color: appearance.textColorHex, opacity: 0.8 }}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="truncate">
                        {parentGallery
                          ? parentGallery.title
                          : "Viaje independiente"}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 ${appearance.badgeClass}`}
                      >
                        <BadgeIcon className="h-3 w-3" aria-hidden="true" />
                        <span>{badge.label}</span>
                      </span>
                    </div>

                    <Link
                      href={`/trips/${trip.id}`}
                      className="mt-2 block hover:opacity-85"
                    >
                      <FullWidthTitle
                        as="span"
                        text={trip.title}
                        fullWidth={appearance.titleFullWidth}
                        minFontPx={16}
                        maxFontPx={72}
                        style={appearance.cardTitleStyle}
                        className={`block break-words ${appearance.cardTitleClass}`}
                      />
                    </Link>

                    {(effectiveLayout.coverShowDestination ?? true) && (
                      <p
                        style={{ color: appearance.textColorHex, opacity: 0.8 }}
                        className="mt-1 text-xs"
                      >
                        {trip.destination ? `${trip.destination} · ` : ""}
                        {trip.startDate}
                        {trip.endDate ? ` — ${trip.endDate}` : ""}
                      </p>
                    )}

                    {(effectiveLayout.coverShowDescription ?? true) &&
                      coverDesc && (
                        <p
                          style={appearance.cardDescStyle}
                          className={`mt-2 line-clamp-2 leading-relaxed ${appearance.cardDescClass}`}
                        >
                          {coverDesc}
                        </p>
                      )}

                    <div
                      style={{ color: appearance.textColorHex, opacity: 0.82 }}
                      className="mt-auto flex items-center justify-between gap-2 pt-5 text-xs"
                    >
                      {(effectiveLayout.coverShowStats ?? true) ? (
                        <span>
                          {memoryCount} {memoryCount === 1 ? "foto" : "fotos"} ·{" "}
                          {formatBytes(totalBytes)}
                        </span>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center gap-2">
                        {isShareable && trip.shareToken && (
                          <button
                            type="button"
                            onClick={() => void copyShareUrl(trip)}
                            style={{ color: appearance.titleColorHex }}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 transition-colors ${
                              appearance.isDark
                                ? "border-white/25 hover:border-white/60"
                                : "border-black/20 hover:border-black/50"
                            }`}
                          >
                            {copiedTripId === trip.id ? (
                              <>
                                <Check className="h-3 w-3" aria-hidden="true" />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                <span>Enlace</span>
                              </>
                            )}
                          </button>
                        )}
                        <Link
                          href={`/trips/${trip.id}`}
                          style={{ color: appearance.titleColorHex }}
                          className="font-medium hover:underline"
                        >
                          Abrir
                        </Link>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Gallery Style & Dashboard Cover Editor Modal */}
      <EditorModal
        open={editingGallery !== null}
        title={
          editingGallery
            ? `Estilo y portada · ${editingGallery.title}`
            : "Personalizar galería"
        }
        subtitle="Los cambios de tipografía, tamaño, fondo y diseño se reflejan aquí y los heredan todos los viajes de esta galería."
        onClose={() => setEditingGalleryId(null)}
      >
        {editingGallery && (
          <GalleryAdvancedSettings
            key={`${editingGallery.id}-${editingGalleryTab}`}
            initialTab={editingGalleryTab}
            layoutConfig={
              editingGallery.layoutConfig ?? DEFAULT_TRIP_LAYOUT_CONFIG
            }
            savingLayout={savingGalleryLayout}
            onChangeLayout={(next) =>
              void handleGalleryLayoutChange(editingGallery.id, next)
            }
            gallery={editingGallery}
            savingTrip={savingGalleryDetails}
            onSaveGalleryDetails={(updates) =>
              handleSaveGalleryDetails(editingGallery.id, updates)
            }
            coverUrl={
              editingGallery.coverUrl ??
              galleryStatsMap.get(editingGallery.id)?.fallbackCoverUrl ??
              null
            }
            hasCustomCover={Boolean(editingGallery.coverUrl)}
            uploadingCover={uploadingCover}
            onUploadCoverFile={(file) =>
              handleUploadGalleryCover(editingGallery.id, file)
            }
            onClearCover={() => handleClearGalleryCover(editingGallery.id)}
            onClose={() => setEditingGalleryId(null)}
          />
        )}
      </EditorModal>
      {/* Premium Sin Anuncios Native <dialog> Upgrade & Management Modal */}
      <PremiumUpgradeModal
        open={premiumModalOpen}
        onClose={() => setPremiumModalOpen(false)}
        subscription={subscription}
        initialCycle={premiumModalCycle}
        tripsCount={trips.length}
        onSubscriptionChanged={({ subscription: nextSub, upgradedTrips }) => {
          setSubscription(nextSub);
          if (upgradedTrips && upgradedTrips.length > 0) {
            const byId = new Map(upgradedTrips.map((t) => [t.id, t]));
            setTrips((prev) =>
              prev.map((item) => {
                const updated = byId.get(item.trip.id);
                return updated ? { ...item, trip: updated } : item;
              }),
            );
          }
          router.refresh();
        }}
      />
    </main>
  );
}
