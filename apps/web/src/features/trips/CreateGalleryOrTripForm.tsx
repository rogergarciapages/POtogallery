"use client";

import {
  AWS_S3_MONTHLY_EGRESS_CAP_GB,
  DEFAULT_AWS_REGION,
  DEFAULT_EGRESS_GUARD_MODE,
  DEFAULT_GALLERY_CATEGORY_META,
  DEFAULT_R2_JURISDICTION,
  DEFAULT_STORAGE_BACKEND,
  GALLERY_CATEGORY_CATALOG,
  getAwsRegionSpec,
  parseGalleryCategoryMeta,
  resolveTripDefaultLimits,
  type AwsRegionCode,
  type EgressGuardMode,
  type Gallery,
  type GalleryCategory,
  type GalleryShareMode,
  type GalleryVisibility,
  type R2Jurisdiction,
  type StorageBackend,
} from "@potoalbum/album-schema";
import {
  ArrowLeft,
  ChevronDown,
  FolderPlus,
  Globe,
  Globe2,
  Link2,
  Loader2,
  Lock,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { StorageBackendSelector } from "@/components/StorageBackendSelector";
import type { ConfiguredStorageCapabilities } from "@/lib/storage/s3-client";
import { createClient } from "@/lib/supabase/client";
import { mapGalleryRow, slugify, type GalleryRow } from "@/lib/supabase/mappers";

interface CreateGalleryOrTripFormProps {
  userId: string;
  authorLabel: string;
  initialGalleries: Gallery[];
  preselectedGalleryId?: string;
  isPremium?: boolean;
  defaultAwsRegion?: AwsRegionCode;
  defaultStorageBackend?: StorageBackend;
  defaultR2Jurisdiction?: R2Jurisdiction;
  storageCapabilities?: ConfiguredStorageCapabilities;
}

const VISIBILITY_OPTIONS: Array<{
  value: GalleryVisibility;
  label: string;
  description: string;
  Icon: typeof Lock;
}> = [
  {
    value: "private",
    label: "Privado",
    description: "Solo tú puedes verlo y editarlo.",
    Icon: Lock,
  },
  {
    value: "shared",
    label: "Compartido por enlace",
    description: "Cualquier persona con el enlace puede verlo (solo lectura).",
    Icon: Link2,
  },
  {
    value: "public",
    label: "Público",
    description: "Visible para terceros mediante enlace o galería pública.",
    Icon: Globe,
  },
];

export function CreateGalleryOrTripForm({
  userId,
  authorLabel,
  initialGalleries,
  preselectedGalleryId,
  isPremium = false,
  defaultAwsRegion = DEFAULT_AWS_REGION,
  defaultStorageBackend = DEFAULT_STORAGE_BACKEND,
  defaultR2Jurisdiction = DEFAULT_R2_JURISDICTION,
  storageCapabilities,
}: CreateGalleryOrTripFormProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"trip" | "gallery">("trip");
  const [galleries, setGalleries] = useState<Gallery[]>(initialGalleries);

  // Gallery form state
  const [galleryTitle, setGalleryTitle] = useState("");
  const [galleryDescription, setGalleryDescription] = useState("");
  const [galleryCategory, setGalleryCategory] =
    useState<GalleryCategory>("trip");
  const [galleryVisibility, setGalleryVisibility] =
    useState<GalleryVisibility>("private");
  const [galleryShareMode, setGalleryShareMode] =
    useState<GalleryShareMode>("private");
  const [galleryShareExpiresDate, setGalleryShareExpiresDate] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventStartTime, setEventStartTime] = useState("");
  const [eventVenue, setEventVenue] = useState("");
  const [enableGeneralMerch, setEnableGeneralMerch] = useState(true);

  // Trip form state
  const [selectedGalleryId, setSelectedGalleryId] = useState<string>(() => {
    if (
      preselectedGalleryId &&
      initialGalleries.some((g) => g.id === preselectedGalleryId)
    ) {
      return preselectedGalleryId;
    }
    return initialGalleries[0]?.id ?? "";
  });
  const [tripTitle, setTripTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = useState("");
  const [summary, setSummary] = useState("");
  const [tripVisibility, setTripVisibility] =
    useState<GalleryVisibility>("private");
  const [tripAwsRegion, setTripAwsRegion] =
    useState<AwsRegionCode>(defaultAwsRegion);
  const [tripStorageBackend, setTripStorageBackend] = useState<StorageBackend>(
    defaultStorageBackend,
  );
  const [tripR2Jurisdiction, setTripR2Jurisdiction] = useState<R2Jurisdiction>(
    defaultR2Jurisdiction,
  );
  const [tripEgressGuard, setTripEgressGuard] = useState<EgressGuardMode>(
    DEFAULT_EGRESS_GUARD_MODE,
  );
  const [showRegionPicker, setShowRegionPicker] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdGalleryMessage, setCreatedGalleryMessage] = useState<
    string | null
  >(null);

  const handleCreateGallery = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setCreatedGalleryMessage(null);

    try {
      const supabase = createClient();
      const baseSlug = slugify(galleryTitle, "galeria");
      const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
      const shareExpiresAtIso =
        galleryShareMode === "timed"
          ? galleryShareExpiresDate
            ? new Date(`${galleryShareExpiresDate}T23:59:59.000Z`).toISOString()
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
          : null;
      const effectiveVisibility: GalleryVisibility =
        galleryShareMode === "private"
          ? "private"
          : galleryVisibility === "public"
            ? "public"
            : "shared";

      const categoryMeta = parseGalleryCategoryMeta({
        ...DEFAULT_GALLERY_CATEGORY_META,
        cardWidth: "full",
        showCategoryCard: true,
        ...(galleryCategory === "event"
          ? {
              eventDate: eventDate || null,
              eventStartTime: eventStartTime || null,
              eventVenue: eventVenue.trim() || null,
            }
          : {}),
        ...(galleryCategory === "general"
          ? {
              merchEnabled: enableGeneralMerch,
              enabledMerchProducts: ["print", "mug", "tshirt", "calendar"],
            }
          : {}),
      });

      const { data, error } = await supabase
        .from("galleries")
        .insert({
          owner_id: userId,
          slug: uniqueSlug,
          title: galleryTitle.trim(),
          description: galleryDescription.trim() || null,
          category: galleryCategory,
          visibility: effectiveVisibility,
          share_mode: galleryShareMode,
          share_expires_at: shareExpiresAtIso,
          category_meta: categoryMeta,
        })
        .select("*")
        .single();

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      const created = mapGalleryRow(data as GalleryRow);
      setGalleries((prev) => [created, ...prev]);
      setSelectedGalleryId(created.id);
      setGalleryTitle("");
      setGalleryDescription("");
      setCreatedGalleryMessage(
        `Galería "${created.title}" creada. Ya puedes añadirle un viaje ahora mismo.`,
      );
      setTab("trip");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTrip = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const baseSlug = slugify(tripTitle, "viaje");
      const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

      const parentGallery = galleries.find((g) => g.id === selectedGalleryId);
      const tripDefaults = resolveTripDefaultLimits(isPremium);
      const expiresAtIso = new Date(
        Date.now() + tripDefaults.retentionDays * 24 * 60 * 60 * 1000,
      ).toISOString();

      const { data, error } = await supabase
        .from("trips")
        .insert({
          owner_id: userId,
          gallery_id: selectedGalleryId || null,
          slug: uniqueSlug,
          title: tripTitle.trim(),
          destination: destination.trim() || null,
          summary: summary.trim() || null,
          start_date: startDate,
          end_date: endDate || null,
          visibility: tripVisibility,
          author_label: authorLabel,
          storage_limit_bytes: tripDefaults.storageLimitBytes,
          retention_days: tripDefaults.retentionDays,
          expires_at: expiresAtIso,
          aws_region: tripAwsRegion,
          aws_storage_class: tripDefaults.awsStorageClass,
          storage_backend: tripStorageBackend,
          r2_jurisdiction: tripR2Jurisdiction,
          egress_guard_mode: tripEgressGuard,
          monthly_egress_cap_gb:
            tripStorageBackend === "cloudflare_r2"
              ? 10000
              : AWS_S3_MONTHLY_EGRESS_CAP_GB,
          inherit_gallery_style: Boolean(parentGallery),
          ...(parentGallery?.layoutConfig
            ? { layout_config: parentGallery.layoutConfig }
            : {}),
        })
        .select("id")
        .single();

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      router.push(`/trips/${data.id}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-4 pb-20 pt-10 sm:px-8 sm:pt-14">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm text-stone-500 transition-colors hover:text-stone-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Volver al dashboard</span>
      </Link>

      <h1 className="mt-5 font-[family-name:var(--font-serif)] text-4xl text-stone-900 sm:text-5xl">
        Nuevo espacio de recuerdos
      </h1>
      <p className="mt-2 text-sm text-stone-600">
        Crea una galería para agrupar colecciones o abre directamente un viaje
        listo para subir fotos y compartir.
      </p>
      <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1 text-xs text-stone-600">
        {isPremium
          ? "Plan Premium activo: cada viaje nuevo incluye 5 GB y 365 días en AWS S3."
          : "Plan Free: cada viaje nuevo incluye 5 MB y 10 días (ampliable o 5 GB/viaje con Premium)."}
      </p>

      {/* Switcher */}
      <div className="mt-8 flex rounded-full bg-stone-200/70 p-1 text-xs font-medium">
        <button
          type="button"
          onClick={() => {
            setTab("trip");
            setErrorMessage(null);
          }}
          className={`flex-1 cursor-pointer rounded-full py-2.5 transition-colors ${
            tab === "trip"
              ? "bg-white text-stone-900 shadow-xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          Crear viaje en galería
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("gallery");
            setErrorMessage(null);
          }}
          className={`flex-1 cursor-pointer rounded-full py-2.5 transition-colors ${
            tab === "gallery"
              ? "bg-white text-stone-900 shadow-xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          Crear galería
        </button>
      </div>

      {createdGalleryMessage && (
        <p
          role="status"
          className="mt-5 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-700"
        >
          {createdGalleryMessage}
        </p>
      )}

      {tab === "trip" ? (
        <form
          onSubmit={handleCreateTrip}
          className="mt-6 space-y-5 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
        >
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="trip-gallery"
                className="block text-xs font-medium text-stone-700"
              >
                Galería (opcional)
              </label>
              <button
                type="button"
                onClick={() => setTab("gallery")}
                className="inline-flex cursor-pointer items-center gap-1 text-xs text-stone-500 hover:text-stone-900"
              >
                <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nueva galería</span>
              </button>
            </div>
            <select
              id="trip-gallery"
              value={selectedGalleryId}
              onChange={(e) => setSelectedGalleryId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            >
              <option value="">Viaje independiente (sin galería)</option>
              {galleries.map((gallery) => (
                <option key={gallery.id} value={gallery.id}>
                  {gallery.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="trip-title"
              className="block text-xs font-medium text-stone-700"
            >
              Título del viaje
            </label>
            <input
              id="trip-title"
              type="text"
              required
              maxLength={120}
              placeholder="Ej. Costa Brava en otoño"
              value={tripTitle}
              onChange={(e) => setTripTitle(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="trip-destination"
              className="block text-xs font-medium text-stone-700"
            >
              Destino o lugar
            </label>
            <input
              id="trip-destination"
              type="text"
              maxLength={120}
              placeholder="Ej. Empordà, Girona"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="trip-start"
                className="block text-xs font-medium text-stone-700"
              >
                Fecha de inicio
              </label>
              <input
                id="trip-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="trip-end"
                className="block text-xs font-medium text-stone-700"
              >
                Fecha de fin (opcional)
              </label>
              <input
                id="trip-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="trip-summary"
              className="block text-xs font-medium text-stone-700"
            >
              Nota breve (opcional)
            </label>
            <textarea
              id="trip-summary"
              rows={3}
              maxLength={320}
              placeholder="Un resumen tranquilo para encabezar la galería del viaje..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            />
          </div>

          <fieldset>
            <legend className="text-xs font-medium text-stone-700">
              Privacidad inicial
            </legend>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {VISIBILITY_OPTIONS.map(({ value, label, description, Icon }) => {
                const active = tripVisibility === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTripVisibility(value)}
                    className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-colors ${
                      active
                        ? "border-stone-900 bg-stone-900 text-stone-50"
                        : "border-stone-200 bg-stone-50/50 text-stone-800 hover:border-stone-400"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <p className="mt-2 text-xs font-semibold">{label}</p>
                    <p
                      className={`mt-1 text-[11px] leading-snug ${
                        active ? "text-stone-300" : "text-stone-500"
                      }`}
                    >
                      {description}
                    </p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Discreet on-demand Storage Engine disclosure (AWS S3 vs Cloudflare R2) */}
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)]/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-stone-700">
                <Globe2
                  className="h-4 w-4 shrink-0 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>
                  Almacenamiento:{" "}
                  {tripStorageBackend === "cloudflare_r2" ? (
                    <>
                      <strong className="font-semibold text-stone-900">
                        Cloudflare R2 ({tripR2Jurisdiction === "eu" ? "Europa GDPR" : "Global Edge"})
                      </strong>{" "}
                      <span className="font-mono text-[11px] text-emerald-700">
                        · 0 € egress
                      </span>
                    </>
                  ) : (
                    <>
                      <strong className="font-semibold text-stone-900">
                        AWS S3 · {getAwsRegionSpec(tripAwsRegion).shortLabel}
                      </strong>{" "}
                      <span className="font-mono text-[11px] text-stone-500">
                        ({tripAwsRegion} · 50 GB/mes)
                      </span>
                    </>
                  )}
                </span>
              </div>
              <button
                type="button"
                aria-expanded={showRegionPicker}
                onClick={() => setShowRegionPicker((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-stone-700 underline decoration-stone-300 underline-offset-4 hover:text-stone-900"
              >
                <span>
                  {showRegionPicker ? "Ocultar opciones" : "Cambiar motor / zona"}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    showRegionPicker ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {showRegionPicker && (
              <div className="mt-3.5 space-y-2.5 border-t border-[var(--hairline)] pt-3.5">
                <p className="text-[11px] leading-relaxed text-stone-500">
                  Elige <strong>AWS S3</strong> para galerías privadas o
                  residencia exacta por país (migrable a R2 en 1 clic si supera
                  50 GB de tráfico), o <strong>Cloudflare R2</strong> para
                  tiendas y alto tráfico desde el primer día.
                </p>
                <StorageBackendSelector
                  backend={tripStorageBackend}
                  awsRegion={tripAwsRegion}
                  r2Jurisdiction={tripR2Jurisdiction}
                  egressGuardMode={tripEgressGuard}
                  onBackendChange={setTripStorageBackend}
                  onAwsRegionChange={setTripAwsRegion}
                  onR2JurisdictionChange={setTripR2Jurisdiction}
                  onEgressGuardChange={setTripEgressGuard}
                  capabilities={storageCapabilities}
                  compact
                />
              </div>
            )}
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-60"
          >
            {submitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>Crear viaje y abrir galería</span>
          </button>
        </form>
      ) : (
        <form
          onSubmit={handleCreateGallery}
          className="mt-6 space-y-5 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
        >
          <div>
            <label
              htmlFor="gallery-title"
              className="block text-xs font-medium text-stone-700"
            >
              Nombre de la galería
            </label>
            <input
              id="gallery-title"
              type="text"
              required
              maxLength={120}
              placeholder="Ej. Viajes 2026"
              value={galleryTitle}
              onChange={(e) => setGalleryTitle(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="gallery-desc"
              className="block text-xs font-medium text-stone-700"
            >
              Descripción (opcional)
            </label>
            <textarea
              id="gallery-desc"
              rows={3}
              maxLength={320}
              placeholder="Colección que agrupa varios viajes o capítulos..."
              value={galleryDescription}
              onChange={(e) => setGalleryDescription(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            />
          </div>

          <fieldset>
            <legend className="text-xs font-medium text-stone-700">
              Categoría de galería
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {GALLERY_CATEGORY_CATALOG.map((cat) => {
                const active = galleryCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setGalleryCategory(cat.id)}
                    className={`cursor-pointer rounded-2xl border p-3 text-left transition-colors ${
                      active
                        ? "hl-p2"
                        : "border-stone-200 bg-stone-50/50 text-stone-800 hover:border-stone-400"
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
          </fieldset>

          {galleryCategory === "event" && (
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4 sm:grid-cols-3">
              <label className="block text-xs">
                <span className="text-stone-600">Fecha del evento</span>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="text-stone-600">Hora inicio</span>
                <input
                  type="time"
                  value={eventStartTime}
                  onChange={(e) => setEventStartTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="text-stone-600">Lugar</span>
                <input
                  type="text"
                  placeholder="Ej. Barcelona"
                  value={eventVenue}
                  onChange={(e) => setEventVenue(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
              </label>
            </div>
          )}

          {galleryCategory === "general" && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4 text-xs font-medium text-stone-800">
              <input
                type="checkbox"
                checked={enableGeneralMerch}
                onChange={(e) => setEnableGeneralMerch(e.target.checked)}
              />
              <span>
                Habilitar tienda de obra y merchandising (prints, mugs,
                camisetas, calendarios) + enlaces Pixabay (Coming soon)
              </span>
            </label>
          )}

          <fieldset>
            <legend className="text-xs font-medium text-stone-700">
              Enlace único compartido de la galería (/g/...)
            </legend>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  {
                    id: "private",
                    label: "Privada",
                    desc: "Solo tú puedes verla.",
                    Icon: Lock,
                  },
                  {
                    id: "indefinite",
                    label: "Indefinido",
                    desc: "URL única sin caducidad.",
                    Icon: Globe,
                  },
                  {
                    id: "timed",
                    label: "Temporal",
                    desc: "URL única con fecha límite.",
                    Icon: Link2,
                  },
                ] as const
              ).map(({ id, label, desc, Icon }) => {
                const active = galleryShareMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setGalleryShareMode(id);
                      setGalleryVisibility(
                        id === "private" ? "private" : "shared",
                      );
                    }}
                    className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-colors ${
                      active
                        ? "hl-p2"
                        : "border-stone-200 bg-stone-50/50 text-stone-800 hover:border-stone-400"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <p className="mt-2 text-xs font-semibold">{label}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">{desc}</p>
                  </button>
                );
              })}
            </div>
            {galleryShareMode === "timed" && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="text-xs text-stone-500">Caduca el:</span>
                <input
                  type="date"
                  value={galleryShareExpiresDate}
                  onChange={(e) => setGalleryShareExpiresDate(e.target.value)}
                  className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1.5 text-xs text-stone-900"
                />
              </div>
            )}
          </fieldset>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-60"
          >
            {submitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>Guardar galería</span>
          </button>
        </form>
      )}
    </main>
  );
}
