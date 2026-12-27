"use client";

import {
  DEFAULT_GALLERY_CATEGORY_META,
  DEFAULT_GALLERY_PROTECTION_CONFIG,
  DEFAULT_GALLERY_WHITELABEL_CONFIG,
  DEFAULT_TRIP_LAYOUT_CONFIG,
  GALLERY_CATEGORY_CATALOG,
  MERCH_PRODUCT_CATALOG,
  RESELLER_PLATFORM_CATALOG,
  evaluateGalleryShareAccess,
  formatCurrencyCents,
  getGalleryCategoryMeta,
  parseGalleryCategoryMeta,
  parseGalleryProtectionConfig,
  parseGalleryWhiteLabelConfig,
  parseMarketingCampaigns,
  type CinematicCoverStyle,
  type ClientDeliveryStatus,
  type Gallery,
  type GalleryCardWidth,
  type GalleryCategory,
  type GalleryCategoryMeta,
  type GalleryProtectionConfig,
  type GalleryResellerLink,
  type GalleryShareMode,
  type GalleryWhiteLabelConfig,
  type MarketingCampaign,
  type MarketplaceListing,
  type MerchProductType,
  type ResellerPlatform,
  type Trip,
} from "@potoalbum/album-schema";
import {
  ArrowLeft,
  Camera,
  Check,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Lock,
  Megaphone,
  Plus,
  Settings2,
  Share2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CinematicCoverHero } from "@/features/galleries/CinematicCoverHero";
import { ConnectedPrintShop } from "@/features/galleries/ConnectedPrintShop";
import { GalleryCategoryCard } from "@/features/galleries/GalleryCategoryCard";
import { GalleryPasswordGate } from "@/features/galleries/GalleryPasswordGate";
import {
  MarketingAutomationsSection,
  ProtectionSettingsSection,
  WhiteLabelAndCoverSection,
} from "@/features/galleries/GalleryProSettingsTabs";
import { EditorModal } from "@/features/trips/EditorModal";
import {
  resolveEffectiveTripLayout,
  resolveGalleryAppearance,
} from "@/features/trips/gallery-theme";
import { createClient } from "@/lib/supabase/client";
import { mapGalleryRow, type GalleryRow } from "@/lib/supabase/mappers";

interface GalleryTripSummary {
  trip: Trip;
  memoryCount: number;
  coverUrl: string | null;
}

interface GalleryHubViewProps {
  initialGallery: Gallery;
  trips: GalleryTripSummary[];
  /** Owner's available for-sale gear listings (to link/unlink in editor) */
  ownerForSaleGear?: MarketplaceListing[];
  /** Currently linked gear listings visible inside this gallery */
  linkedGearListings: MarketplaceListing[];
  isOwner: boolean;
  /** True when rendered on /g/[token] */
  isPublicShareRoute?: boolean;
}

export function GalleryHubView({
  initialGallery,
  trips,
  ownerForSaleGear = [],
  linkedGearListings: initialLinkedGear,
  isOwner,
  isPublicShareRoute = false,
}: GalleryHubViewProps) {
  const router = useRouter();
  const [gallery, setGallery] = useState<Gallery>(initialGallery);
  const [linkedGearListings, setLinkedGearListings] =
    useState<MarketplaceListing[]>(initialLinkedGear);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Settings modal drafts
  const [categoryDraft, setCategoryDraft] = useState<GalleryCategory>(
    gallery.category ?? "trip",
  );
  const [shareModeDraft, setShareModeDraft] = useState<GalleryShareMode>(
    gallery.shareMode ?? "private",
  );
  const [shareExpiresDraft, setShareExpiresDraft] = useState<string>(
    gallery.shareExpiresAt ? gallery.shareExpiresAt.slice(0, 10) : "",
  );
  const [metaDraft, setMetaDraft] = useState<GalleryCategoryMeta>(
    gallery.categoryMeta ?? DEFAULT_GALLERY_CATEGORY_META,
  );
  const [linkedGearIdsDraft, setLinkedGearIdsDraft] = useState<string[]>(
    gallery.linkedGearIds ?? [],
  );
  const [coverStyleDraft, setCoverStyleDraft] = useState<CinematicCoverStyle>(
    gallery.coverStyle ?? "editorial_minimal",
  );
  const [protectionDraft, setProtectionDraft] =
    useState<GalleryProtectionConfig>(
      gallery.protectionConfig ?? DEFAULT_GALLERY_PROTECTION_CONFIG,
    );
  const [whiteLabelDraft, setWhiteLabelDraft] =
    useState<GalleryWhiteLabelConfig>(
      gallery.whiteLabelConfig ?? DEFAULT_GALLERY_WHITELABEL_CONFIG,
    );
  const [campaignsDraft, setCampaignsDraft] = useState<MarketingCampaign[]>(
    gallery.marketingCampaigns ?? [],
  );
  const [settingsTab, setSettingsTab] = useState<
    "general" | "protection" | "whitelabel" | "marketing"
  >("general");

  // Quick reseller input draft
  const [newResellerPlatform, setNewResellerPlatform] =
    useState<ResellerPlatform>("pixabay");
  const [newResellerUrl, setNewResellerUrl] = useState("");
  const [newResellerLabel, setNewResellerLabel] = useState("");

  const appearance = resolveGalleryAppearance(
    gallery.layoutConfig ?? DEFAULT_TRIP_LAYOUT_CONFIG,
  );
  const categoryInfo = getGalleryCategoryMeta(gallery.category);
  const shareStatus = evaluateGalleryShareAccess(gallery);

  const openSettings = () => {
    setCategoryDraft(gallery.category ?? "trip");
    setShareModeDraft(gallery.shareMode ?? "private");
    setShareExpiresDraft(
      gallery.shareExpiresAt ? gallery.shareExpiresAt.slice(0, 10) : "",
    );
    setMetaDraft(gallery.categoryMeta ?? DEFAULT_GALLERY_CATEGORY_META);
    setLinkedGearIdsDraft(gallery.linkedGearIds ?? []);
    setCoverStyleDraft(gallery.coverStyle ?? "editorial_minimal");
    setProtectionDraft(
      gallery.protectionConfig ?? DEFAULT_GALLERY_PROTECTION_CONFIG,
    );
    setWhiteLabelDraft(
      gallery.whiteLabelConfig ?? DEFAULT_GALLERY_WHITELABEL_CONFIG,
    );
    setCampaignsDraft(gallery.marketingCampaigns ?? []);
    setSettingsTab("general");
    setErrorMessage(null);
    setSettingsOpen(true);
  };

  const handleNativeShare = async () => {
    const shareUrl = gallery.shareToken
      ? `${window.location.origin}/g/${gallery.shareToken}`
      : window.location.href;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: gallery.title,
          text: gallery.description || `Galería ${gallery.title}`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled native share sheet — fall back quietly
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleCopyShareLink = async () => {
    if (!gallery.shareToken) return;
    const url = `${window.location.origin}/g/${gallery.shareToken}`;
    await navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const applyQuickDuration = (days: number) => {
    const target = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    setShareModeDraft("timed");
    setShareExpiresDraft(target.toISOString().slice(0, 10));
  };

  const toggleMerchProduct = (productId: MerchProductType) => {
    setMetaDraft((prev) => {
      const exists = prev.enabledMerchProducts.includes(productId);
      const next = exists
        ? prev.enabledMerchProducts.filter((id) => id !== productId)
        : [...prev.enabledMerchProducts, productId];
      return { ...prev, enabledMerchProducts: next };
    });
  };

  const handleAddReseller = () => {
    const trimmed = newResellerUrl.trim();
    if (!trimmed) return;
    try {
      new URL(trimmed);
    } catch {
      setErrorMessage("Introduce una URL válida (empezando por https://).");
      return;
    }
    const nextLink: GalleryResellerLink = {
      platform: newResellerPlatform,
      url: trimmed,
      label: newResellerLabel.trim() || null,
      comingSoon: true,
    };
    setMetaDraft((prev) => ({
      ...prev,
      resellerLinks: [...prev.resellerLinks, nextLink],
    }));
    setNewResellerUrl("");
    setNewResellerLabel("");
    setErrorMessage(null);
  };

  const handleRemoveReseller = (index: number) => {
    setMetaDraft((prev) => ({
      ...prev,
      resellerLinks: prev.resellerLinks.filter((_, idx) => idx !== index),
    }));
  };

  const toggleLinkedGear = (listingId: string) => {
    setLinkedGearIdsDraft((prev) =>
      prev.includes(listingId)
        ? prev.filter((id) => id !== listingId)
        : [...prev, listingId],
    );
  };

  const handleSaveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setErrorMessage(null);

    try {
      const validatedMeta = parseGalleryCategoryMeta(metaDraft);
      const validatedProtection = parseGalleryProtectionConfig(protectionDraft);
      const validatedWhiteLabel = parseGalleryWhiteLabelConfig(whiteLabelDraft);
      const validatedCampaigns = parseMarketingCampaigns(campaignsDraft);
      const expiresAtIso =
        shareModeDraft === "timed"
          ? shareExpiresDraft
            ? new Date(`${shareExpiresDraft}T23:59:59.000Z`).toISOString()
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
          : null;

      const nextVisibility =
        shareModeDraft === "private"
          ? "private"
          : gallery.visibility === "public"
            ? "public"
            : "shared";

      const supabase = createClient();
      const { data, error } = await supabase
        .from("galleries")
        .update({
          category: categoryDraft,
          share_mode: shareModeDraft,
          share_expires_at: expiresAtIso,
          visibility: nextVisibility,
          category_meta: validatedMeta,
          linked_gear_ids: linkedGearIdsDraft,
          cover_style: coverStyleDraft,
          protection_config: validatedProtection,
          whitelabel_config: validatedWhiteLabel,
          marketing_campaigns: validatedCampaigns,
          updated_at: new Date().toISOString(),
        })
        .eq("id", gallery.id)
        .select("*")
        .single();

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      const updated = mapGalleryRow(data as GalleryRow);
      setGallery(updated);
      setLinkedGearListings(
        ownerForSaleGear.filter((item) => linkedGearIdsDraft.includes(item.id)),
      );
      setSettingsOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const coverImages = [
    ...(gallery.coverUrl ? [gallery.coverUrl] : []),
    ...trips.map((t) => t.coverUrl).filter((u): u is string => Boolean(u)),
  ];
  const hidePlatformBrand = Boolean(
    isPublicShareRoute &&
      gallery.whiteLabelConfig?.enabled &&
      gallery.whiteLabelConfig?.hidePlatformBranding,
  );

  return (
    <GalleryPasswordGate
      galleryId={gallery.id}
      title={gallery.title}
      protection={gallery.protectionConfig}
      whiteLabel={gallery.whiteLabelConfig}
      bypass={isOwner}
    >
      <div
        data-preserve-palette="true"
        style={{
          backgroundColor: appearance.bgHex,
          color: appearance.textColorHex,
          colorScheme: appearance.isDark ? "dark" : "light",
        }}
        className="min-h-dvh"
      >
        <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-8 sm:pt-14">
          {/* Top bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!isPublicShareRoute ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 text-xs opacity-75 transition-opacity hover:opacity-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Volver al dashboard</span>
              </Link>
            ) : hidePlatformBrand ? (
              <span className="text-xs font-semibold uppercase tracking-[0.16em] opacity-80">
                {gallery.whiteLabelConfig?.brandName || gallery.title}
              </span>
            ) : (
              <Link
                href="/"
                className="font-[family-name:var(--font-serif)] text-xl"
                style={{ color: appearance.titleColorHex }}
              >
                POtoalbum
              </Link>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium ${appearance.badgeClass}`}
              >
                <span>{categoryInfo.label}</span>
              </span>

              {shareStatus.isAccessible && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    appearance.isDark
                      ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
                      : "border-black/20 bg-white/80 text-stone-900 hover:bg-white"
                  }`}
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Compartir</span>
                </button>
              )}

              {isOwner && gallery.shareToken && shareStatus.isAccessible && (
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    appearance.isDark
                      ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
                      : "border-black/20 bg-white/80 text-stone-900 hover:bg-white"
                  }`}
                >
                  {copiedUrl ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>URL copiada</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {shareStatus.isTimed && shareStatus.daysRemaining
                          ? `Copiar enlace (${shareStatus.daysRemaining}d)`
                          : "Copiar URL única"}
                      </span>
                    </>
                  )}
                </button>
              )}

              {isOwner && (
                <>
                  <button
                    type="button"
                    onClick={openSettings}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      appearance.isDark
                        ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
                        : "border-black/20 bg-white/80 text-stone-900 hover:bg-white"
                    }`}
                  >
                    <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pro · Protección, marca y tienda</span>
                  </button>
                  <Link
                    href={`/create?galleryId=${gallery.id}`}
                    className="hl-p1 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Añadir colección / viaje</span>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Cinematic Cover + White-Label Hero */}
          <CinematicCoverHero
            title={gallery.title}
            description={gallery.description}
            coverStyle={gallery.coverStyle ?? "editorial_minimal"}
            coverImages={coverImages}
            whiteLabel={gallery.whiteLabelConfig}
            titleStyle={appearance.pageTitleStyle}
            titleClass={appearance.pageTitleClass}
            descStyle={appearance.pageDescStyle}
            descClass={appearance.pageDescClass}
            titleFullWidth={appearance.titleFullWidth}
            isDarkCanvas={appearance.isDark}
            metaRow={
              <div className="flex flex-wrap items-center gap-3 text-xs opacity-80">
                <span>
                  {trips.length}{" "}
                  {trips.length === 1
                    ? "capítulo / viaje"
                    : "capítulos / viajes"}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  {gallery.shareMode === "indefinite" ? (
                    <>
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Enlace compartido indefinido</span>
                    </>
                  ) : gallery.shareMode === "timed" ? (
                    <>
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {shareStatus.isExpired
                          ? "Enlace temporal caducado"
                          : `Enlace temporal · ${shareStatus.daysRemaining} días restantes`}
                      </span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Galería privada</span>
                    </>
                  )}
                </span>
                {gallery.protectionConfig?.watermarkEnabled && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Protegida con marca de agua</span>
                    </span>
                  </>
                )}
              </div>
            }
          />

          {/* Active Marketing Automation Campaign Banner + Connected Print Shop */}
          <ConnectedPrintShop
            galleryTitle={gallery.title}
            categoryMeta={gallery.categoryMeta}
            campaigns={gallery.marketingCampaigns}
            isDarkCanvas={appearance.isDark}
            samplePhotoTitle={trips[0]?.trip.title ?? gallery.title}
          />

        {/* Category-Specific Visual Card (Event Date/Time, Client, Studio, Product, General Shop + Pixabay) */}
        <div className="mt-8">
          <GalleryCategoryCard
            category={gallery.category ?? "trip"}
            meta={gallery.categoryMeta}
            galleryTitle={gallery.title}
            isDarkCanvas={appearance.isDark}
          />
        </div>

        {/* Trips / Chapters inside this Gallery */}
        <section aria-labelledby="gallery-chapters-heading" className="mt-10">
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="gallery-chapters-heading"
              style={{ color: appearance.titleColorHex }}
              className="font-[family-name:var(--font-serif)] text-2xl sm:text-3xl"
            >
              Contenido de la galería
            </h2>
          </div>

          {trips.length === 0 ? (
            <div
              className={`mt-5 rounded-3xl border border-dashed p-10 text-center ${
                appearance.isDark
                  ? "border-white/20 bg-white/5"
                  : "border-black/15 bg-white/60"
              }`}
            >
              <p className="font-[family-name:var(--font-serif)] text-2xl">
                Esta galería aún no tiene capítulos o sesiones
              </p>
              <p className="mt-2 text-xs opacity-75">
                Añade el primer viaje, sesión o entrega para subir fotografías,
                notas y titulares.
              </p>
              {isOwner && (
                <Link
                  href={`/create?galleryId=${gallery.id}`}
                  className="hl-p1 mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Crear primer capítulo</span>
                </Link>
              )}
            </div>
          ) : (
            <ul className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {trips.map(({ trip, memoryCount, coverUrl }) => {
                const effLayout = resolveEffectiveTripLayout(trip, gallery);
                const tripApp = resolveGalleryAppearance(effLayout);
                const targetHref =
                  isPublicShareRoute && trip.shareToken
                    ? `/share/${trip.shareToken}`
                    : `/trips/${trip.id}`;

                return (
                  <li
                    key={trip.id}
                    style={{
                      backgroundColor: tripApp.bgHex,
                      color: tripApp.textColorHex,
                    }}
                    className={`group flex flex-col overflow-hidden rounded-3xl border transition-all hover:shadow-md ${tripApp.cardBorderClass}`}
                  >
                    <Link
                      href={targetHref}
                      className="block aspect-[16/10] w-full overflow-hidden bg-stone-200"
                    >
                      <img
                        src={coverUrl ?? "/memories/dawn-sea.svg"}
                        alt={trip.title}
                        width={1600}
                        height={1000}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.02]"
                      />
                    </Link>

                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-[11px] opacity-75">
                        {trip.destination || trip.startDate} · {memoryCount}{" "}
                        {memoryCount === 1 ? "elemento" : "elementos"}
                      </p>
                      <Link href={targetHref} className="mt-1.5 block">
                        <h3
                          style={{ color: tripApp.titleColorHex }}
                          className="font-[family-name:var(--font-serif)] text-2xl leading-tight group-hover:underline"
                        >
                          {trip.title}
                        </h3>
                      </Link>
                      {trip.summary && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed opacity-80">
                          {trip.summary}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Linked Gear For Sale (Direct P2P Escrow Marketplace cards) */}
        {linkedGearListings.length > 0 && (
          <section aria-labelledby="linked-gear-heading" className="mt-12">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2
                  id="linked-gear-heading"
                  style={{ color: appearance.titleColorHex }}
                  className="inline-flex items-center gap-2 font-[family-name:var(--font-serif)] text-2xl sm:text-3xl"
                >
                  <Camera className="h-5 w-5" aria-hidden="true" />
                  <span>Equipo a la venta enlazado a esta galería</span>
                </h2>
                <p className="mt-1 text-xs opacity-75">
                  Material del autor disponible para compra directa P2P con
                  protección Escrow.
                </p>
              </div>
              <Link
                href="/market"
                className="text-xs font-medium underline underline-offset-4 opacity-80 hover:opacity-100"
              >
                Ver todo el marketplace
              </Link>
            </div>

            <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {linkedGearListings.map((item) => (
                <li
                  key={item.id}
                  className={`flex flex-col justify-between rounded-3xl border p-4 ${
                    appearance.isDark
                      ? "border-white/15 bg-white/8"
                      : "border-[var(--hairline)] bg-[var(--surface)]"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {item.photos[0] ? (
                      <img
                        src={item.photos[0]}
                        alt={item.name}
                        width={96}
                        height={96}
                        className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-black/10">
                        <Camera className="h-5 w-5 opacity-60" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {[item.brand, item.name].filter(Boolean).join(" ")}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold">
                        {formatCurrencyCents(item.priceCents, item.currency)}
                      </p>
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] opacity-80">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        <span>Compra protegida Escrow</span>
                      </span>
                    </div>
                  </div>

                  <Link
                    href={`/market/${item.id}`}
                    className="hl-p1 mt-4 inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                  >
                    <span>Ver ficha y comprar</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      {/* Owner Settings Modal: Category, Event/Category Card, Indefinite/Timed Share URL, Merch & Pixabay, Linked Gear */}
      {isOwner && (
        <EditorModal
          open={settingsOpen}
          title={`Configurar galería · ${gallery.title}`}
          subtitle="Define la categoría, enlace único indefinido o temporal, tarjeta específica, tienda y material enlazado."
          onClose={() => setSettingsOpen(false)}
        >
          <form onSubmit={handleSaveSettings} className="space-y-6">
            {/* Pro Studio Modal Tabs */}
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-1.5">
              {(
                [
                  { id: "general", label: "Categoría y tienda", Icon: Settings2 },
                  { id: "protection", label: "Protección y clave", Icon: Shield },
                  { id: "whitelabel", label: "White-Label y portada", Icon: Crown },
                  { id: "marketing", label: "Campañas", Icon: Megaphone },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSettingsTab(id)}
                  className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                    settingsTab === id
                      ? "hl-p2"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {settingsTab === "protection" && (
              <ProtectionSettingsSection
                value={protectionDraft}
                onChange={setProtectionDraft}
              />
            )}

            {settingsTab === "whitelabel" && (
              <WhiteLabelAndCoverSection
                whiteLabel={whiteLabelDraft}
                coverStyle={coverStyleDraft}
                onChangeWhiteLabel={setWhiteLabelDraft}
                onChangeCoverStyle={setCoverStyleDraft}
              />
            )}

            {settingsTab === "marketing" && (
              <MarketingAutomationsSection
                campaigns={campaignsDraft}
                onChange={setCampaignsDraft}
              />
            )}

            {settingsTab === "general" && (
              <div className="space-y-6">
            {/* 1. Category Selector */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                1. Categoría de galería
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {GALLERY_CATEGORY_CATALOG.map((cat) => {
                  const active = categoryDraft === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryDraft(cat.id)}
                      className={`cursor-pointer rounded-2xl border p-3 text-left transition-colors ${
                        active
                          ? "hl-p2"
                          : "border-[var(--hairline)] bg-[var(--canvas)] text-stone-800 hover:border-stone-400"
                      }`}
                    >
                      <p className="text-xs font-semibold">{cat.shortLabel}</p>
                      <p className="mt-0.5 text-[10px] leading-snug opacity-80">
                        {cat.highlights}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Unique Share Link (Private / Indefinite / Timed) */}
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                2. Enlace único de galería (/g/...)
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "private", label: "Privada", Icon: Lock },
                    { id: "indefinite", label: "Indefinido", Icon: Globe },
                    { id: "timed", label: "Con límite", Icon: Clock },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setShareModeDraft(id)}
                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ${
                      shareModeDraft === id
                        ? "hl-p2"
                        : "border-[var(--hairline)] bg-[var(--surface)] text-stone-700"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {shareModeDraft === "timed" && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {[7, 30, 90].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => applyQuickDuration(days)}
                      className="cursor-pointer rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400"
                    >
                      +{days} días
                    </button>
                  ))}
                  <input
                    type="date"
                    value={shareExpiresDraft}
                    onChange={(e) => setShareExpiresDraft(e.target.value)}
                    aria-label="Fecha límite del enlace"
                    className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1.5 text-xs text-stone-900"
                  />
                </div>
              )}

              {shareModeDraft !== "private" && gallery.shareToken && (
                <p className="mt-2.5 flex items-center gap-1.5 font-mono text-[11px] text-stone-500">
                  <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">/g/{gallery.shareToken}</span>
                </p>
              )}
            </div>

            {/* 3. Category-Specific Component Settings */}
            <div className="space-y-4 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                  3. Tarjeta de categoría ({getGalleryCategoryMeta(categoryDraft).shortLabel})
                </p>
                <div className="flex items-center gap-2 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={metaDraft.showCategoryCard}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          showCategoryCard: e.target.checked,
                        }))
                      }
                    />
                    <span>Mostrar en galería</span>
                  </label>
                  <div className="inline-flex rounded-full bg-[var(--surface-subtle)] p-0.5 text-[11px]">
                    {(
                      [
                        { id: "full", label: "Ancho completo" },
                        { id: "partial", label: "Ancho parcial" },
                      ] as Array<{ id: GalleryCardWidth; label: string }>
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() =>
                          setMetaDraft((prev) => ({
                            ...prev,
                            cardWidth: w.id,
                          }))
                        }
                        className={`cursor-pointer rounded-full px-2.5 py-1 font-medium ${
                          metaDraft.cardWidth === w.id
                            ? "hl-p2"
                            : "text-stone-600"
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {categoryDraft === "event" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="text-stone-600">Fecha del evento</span>
                    <input
                      type="date"
                      value={metaDraft.eventDate ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          eventDate: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-xs">
                      <span className="text-stone-600">Hora inicio</span>
                      <input
                        type="time"
                        value={metaDraft.eventStartTime ?? ""}
                        onChange={(e) =>
                          setMetaDraft((prev) => ({
                            ...prev,
                            eventStartTime: e.target.value || null,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="text-stone-600">Hora fin</span>
                      <input
                        type="time"
                        value={metaDraft.eventEndTime ?? ""}
                        onChange={(e) =>
                          setMetaDraft((prev) => ({
                            ...prev,
                            eventEndTime: e.target.value || null,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                      />
                    </label>
                  </div>
                  <label className="block text-xs">
                    <span className="text-stone-600">Lugar / Venue</span>
                    <input
                      type="text"
                      placeholder="Ej. Masía La Garriga, Barcelona"
                      value={metaDraft.eventVenue ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          eventVenue: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-stone-600">Anfitrión / Organiza</span>
                    <input
                      type="text"
                      placeholder="Ej. Marta & Álex"
                      value={metaDraft.eventHost ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          eventHost: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs sm:col-span-2">
                    <span className="text-stone-600">Nota breve del evento</span>
                    <input
                      type="text"
                      placeholder="Ej. Gracias por acompañarnos — descarga libre hasta fin de mes."
                      value={metaDraft.eventNote ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          eventNote: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                </div>
              )}

              {categoryDraft === "client" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs">
                    <span className="text-stone-600">Nombre del cliente</span>
                    <input
                      type="text"
                      value={metaDraft.clientName ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          clientName: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-stone-600">Código proyecto</span>
                    <input
                      type="text"
                      placeholder="CLI-2026-04"
                      value={metaDraft.projectCode ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          projectCode: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-stone-600">Estado de entrega</span>
                    <select
                      value={metaDraft.deliveryStatus ?? "selection"}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          deliveryStatus: e.target.value as ClientDeliveryStatus,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    >
                      <option value="proof">Pruebas en revisión</option>
                      <option value="selection">Selección del cliente</option>
                      <option value="delivered">Entregada</option>
                    </select>
                  </label>
                </div>
              )}

              {categoryDraft === "studio" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs">
                    <span className="text-stone-600">Nombre del estudio</span>
                    <input
                      type="text"
                      value={metaDraft.studioName ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          studioName: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-stone-600">Esquema de luz</span>
                    <input
                      type="text"
                      placeholder="Octabox 120cm + contraluz"
                      value={metaDraft.lightingSetup ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          lightingSetup: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-stone-600">Fondo / Backdrop</span>
                    <input
                      type="text"
                      placeholder="Lino crudo / Savage gris"
                      value={metaDraft.backdrop ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          backdrop: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                </div>
              )}

              {categoryDraft === "product" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="text-stone-600">Marca</span>
                    <input
                      type="text"
                      value={metaDraft.brandName ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          brandName: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-stone-600">Colección</span>
                    <input
                      type="text"
                      value={metaDraft.collectionName ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          collectionName: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-stone-600">SKU / Referencia</span>
                    <input
                      type="text"
                      value={metaDraft.skuOrReference ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          skuOrReference: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-stone-600">Temporada / Campaña</span>
                    <input
                      type="text"
                      placeholder="Otoño / Invierno 2026"
                      value={metaDraft.campaignSeason ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          campaignSeason: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                </div>
              )}

              {categoryDraft === "trip" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="text-stone-600">Región / Zona</span>
                    <input
                      type="text"
                      placeholder="Ej. Costa Brava / Pirineos"
                      value={metaDraft.regionLabel ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          regionLabel: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-stone-600">Época / Temporada</span>
                    <input
                      type="text"
                      placeholder="Ej. Otoño 2026"
                      value={metaDraft.seasonLabel ?? ""}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          seasonLabel: e.target.value || null,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    />
                  </label>
                </div>
              )}

              {categoryDraft === "general" && (
                <div className="space-y-4">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-900">
                    <input
                      type="checkbox"
                      checked={metaDraft.merchEnabled}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          merchEnabled: e.target.checked,
                        }))
                      }
                    />
                    <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Activar tienda de obra y merchandising (prints, mugs,
                      camisetas, calendarios)
                    </span>
                  </label>

                  {metaDraft.merchEnabled && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {MERCH_PRODUCT_CATALOG.map((p) => {
                        const checked = metaDraft.enabledMerchProducts.includes(
                          p.id,
                        );
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleMerchProduct(p.id)}
                            className={`cursor-pointer rounded-xl border p-2.5 text-left text-xs ${
                              checked
                                ? "hl-p3"
                                : "border-[var(--hairline)] bg-[var(--surface)] text-stone-600"
                            }`}
                          >
                            <p className="font-semibold">{p.label}</p>
                            <p className="font-mono text-[10px] opacity-80">
                              {formatCurrencyCents(p.defaultPriceCents, "EUR")}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Pixabay & Resellers (Coming soon) */}
                  <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-stone-900">
                        Enlaces a Pixabay y resellers de fotografía
                      </p>
                      <span className="hl-p3 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase">
                        Coming soon
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-stone-500">
                      Añade tu URL de perfil o colección en Pixabay u otros
                      bancos para enlazar esta galería (y también puedes añadir
                      enlaces individuales en cada foto).
                    </p>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <select
                        value={newResellerPlatform}
                        onChange={(e) =>
                          setNewResellerPlatform(
                            e.target.value as ResellerPlatform,
                          )
                        }
                        className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-2.5 py-2 text-xs sm:col-span-3"
                      >
                        {RESELLER_PLATFORM_CATALOG.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="url"
                        placeholder="https://pixabay.com/users/..."
                        value={newResellerUrl}
                        onChange={(e) => setNewResellerUrl(e.target.value)}
                        className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 text-xs sm:col-span-5"
                      />
                      <input
                        type="text"
                        placeholder="Etiqueta (opcional)"
                        value={newResellerLabel}
                        onChange={(e) => setNewResellerLabel(e.target.value)}
                        className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 text-xs sm:col-span-2"
                      />
                      <button
                        type="button"
                        onClick={handleAddReseller}
                        className="hl-p2 cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold sm:col-span-2"
                      >
                        Añadir
                      </button>
                    </div>

                    {metaDraft.resellerLinks.length > 0 && (
                      <ul className="mt-3 space-y-1.5">
                        {metaDraft.resellerLinks.map((link, idx) => (
                          <li
                            key={`${link.platform}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-1.5 text-xs"
                          >
                            <span className="truncate">
                              <strong className="uppercase">
                                {link.platform}
                              </strong>
                              : {link.url}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveReseller(idx)}
                              aria-label="Eliminar enlace"
                              className="cursor-pointer text-stone-400 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 4. Link Owner's For-Sale Gear to this Gallery */}
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                4. Material a la venta enlazado a esta galería
              </p>
              {ownerForSaleGear.length === 0 ? (
                <p className="mt-1.5 text-xs text-stone-500">
                  Aún no tienes material marcado en venta. Puedes activar piezas
                  en{" "}
                  <Link
                    href="/account?tab=gear"
                    className="font-medium text-stone-900 underline"
                  >
                    Mi equipo y tienda
                  </Link>
                  .
                </p>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ownerForSaleGear.map((item) => {
                    const selected = linkedGearIdsDraft.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleLinkedGear(item.id)}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs ${
                          selected
                            ? "hl-p3"
                            : "border-[var(--hairline)] bg-[var(--surface)] text-stone-700"
                        }`}
                      >
                        <span className="truncate font-medium">
                          {[item.brand, item.name].filter(Boolean).join(" ")}
                        </span>
                        <span className="shrink-0 font-mono text-[11px]">
                          {formatCurrencyCents(item.priceCents, item.currency)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
              </div>
            )}

            {errorMessage && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700"
              >
                {errorMessage}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-[var(--hairline)] pt-4">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="cursor-pointer rounded-full border border-[var(--hairline)] px-4 py-2 text-xs font-medium text-stone-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="hl-p1 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold disabled:opacity-60"
              >
                {saving && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>Guardar galería</span>
              </button>
            </div>
          </form>
        </EditorModal>
      )}
      </div>
    </GalleryPasswordGate>
  );
}
