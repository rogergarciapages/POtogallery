"use client";

import {
  GEAR_CATEGORY_LABELS,
  formatGearLabel,
  type BorderRadius,
  type DescriptionSize,
  type DescriptionTracking,
  type Gallery,
  type GalleryTitleFont,
  type GalleryVisibility,
  type GearItem,
  type LayoutGap,
  type TitleTracking,
  type TitleTransform,
  type Trip,
  type TripLayoutConfig,
  type TripLayoutMode,
} from "@potoalbum/album-schema";
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Grid2x2,
  ImagePlus,
  Italic,
  LayoutGrid,
  Link2,
  Loader2,
  Lock,
  Move,
  RotateCcw,
  Strikethrough,
  Trash2,
  Underline,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  FULL_WIDTH_TITLE_MIN_CHARS,
  FullWidthTitle,
} from "@/features/trips/FullWidthTitle";
import {
  GALLERY_TITLE_FONTS,
  MODERN_COLOR_PALETTES,
  MODERN_COLOR_SCALES,
  TITLE_SIZE_PRESETS,
  resolveGalleryAppearance,
  resolveTitleSizePx,
} from "@/features/trips/gallery-theme";

export type AdvancedSettingsTab =
  | "layout"
  | "cover"
  | "gear"
  | "details"
  | "share";

interface GalleryAdvancedSettingsProps {
  initialTab: AdvancedSettingsTab;
  layoutConfig: TripLayoutConfig;
  savingLayout: boolean;
  onChangeLayout: (next: TripLayoutConfig) => void;
  /** Parent gallery context for style inheritance when editing a Trip */
  parentGallery?: Gallery | null;
  inheritGalleryStyle?: boolean;
  onToggleInheritGalleryStyle?: (inherit: boolean) => void;
  /** Cover image upload/remove (works for both Gallery and Trip) */
  coverUrl?: string | null;
  hasCustomCover?: boolean;
  uploadingCover?: boolean;
  onUploadCoverFile?: (file: File) => Promise<void>;
  onClearCover?: () => Promise<void>;
  /** Trip-wide photographic gear assignment (applies profile gear to all trip photos) */
  ownerGearKit?: GearItem[];
  tripPhotosCount?: number;
  applyingTripGear?: boolean;
  onApplyGearToAllPhotos?: (
    items: GearItem[],
    mode: "merge" | "replace",
  ) => Promise<void>;
  /** Optional trip persistence props (omitted on /demo or Gallery-only editor) */
  trip?: Trip;
  availableGalleries?: Gallery[];
  savingTrip?: boolean;
  onSaveTripDetails?: (updates: {
    title: string;
    destination: string;
    startDate: string;
    endDate: string;
    summary: string;
    galleryId: string;
  }) => Promise<void>;
  onChangeVisibility?: (next: GalleryVisibility) => Promise<void>;
  /** Optional gallery metadata props when editing a Gallery directly from Dashboard */
  gallery?: Gallery;
  onSaveGalleryDetails?: (updates: {
    title: string;
    description: string;
    visibility: GalleryVisibility;
  }) => Promise<void>;
  onClose: () => void;
}

const COLUMN_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export function GalleryAdvancedSettings({
  initialTab,
  layoutConfig,
  savingLayout,
  onChangeLayout,
  parentGallery,
  inheritGalleryStyle = true,
  onToggleInheritGalleryStyle,
  coverUrl,
  hasCustomCover,
  uploadingCover = false,
  onUploadCoverFile,
  onClearCover,
  ownerGearKit = [],
  tripPhotosCount = 0,
  applyingTripGear = false,
  onApplyGearToAllPhotos,
  trip,
  availableGalleries = [],
  savingTrip = false,
  onSaveTripDetails,
  onChangeVisibility,
  gallery,
  onSaveGalleryDetails,
  onClose,
}: GalleryAdvancedSettingsProps) {
  const hasTripControls = Boolean(trip && onSaveTripDetails && onChangeVisibility);
  const hasGalleryDetails = Boolean(gallery && onSaveGalleryDetails);
  const hasCoverTab = Boolean(onUploadCoverFile || trip || gallery);
  const hasGearTab = Boolean(trip && onApplyGearToAllPhotos);

  const [activeTab, setActiveTab] = useState<AdvancedSettingsTab>(initialTab);
  const [selectedTripGearIds, setSelectedTripGearIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [gearApplyMessage, setGearApplyMessage] = useState<string | null>(null);

  // Trip metadata form
  const [editTitle, setEditTitle] = useState(trip?.title ?? gallery?.title ?? "");
  const [editDestination, setEditDestination] = useState(
    trip?.destination ?? "",
  );
  const [editStartDate, setEditStartDate] = useState(trip?.startDate ?? "");
  const [editEndDate, setEditEndDate] = useState(trip?.endDate ?? "");
  const [editSummary, setEditSummary] = useState(
    trip?.summary ?? gallery?.description ?? "",
  );
  const [editGalleryId, setEditGalleryId] = useState(trip?.galleryId ?? "");
  const [editGalleryVisibility, setEditGalleryVisibility] =
    useState<GalleryVisibility>(gallery?.visibility ?? "private");
  const [coverTextDraft, setCoverTextDraft] = useState(
    layoutConfig.coverCustomText ?? "",
  );
  const [titleSizePxDraft, setTitleSizePxDraft] = useState<number>(() =>
    resolveTitleSizePx(layoutConfig),
  );
  const [colorTarget, setColorTarget] = useState<"bg" | "title" | "text">("bg");
  const [coverZoom, setCoverZoom] = useState(layoutConfig.coverZoom ?? 1);
  const [coverFocalX, setCoverFocalX] = useState(layoutConfig.coverFocalX ?? 50);
  const [coverFocalY, setCoverFocalY] = useState(layoutConfig.coverFocalY ?? 50);
  const [isPanningCover, setIsPanningCover] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const coverPanRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startFocalX: number;
    startFocalY: number;
    width: number;
    height: number;
    zoom: number;
  } | null>(null);
  const coverFrameRef = useRef({
    coverZoom,
    coverFocalX,
    coverFocalY,
  });
  coverFrameRef.current = { coverZoom, coverFocalX, coverFocalY };

  const clampCoverZoom = (val: number) =>
    Math.round(Math.min(3, Math.max(1, val)) * 100) / 100;

  const commitCoverFrame = (next: {
    coverZoom?: number;
    coverFocalX?: number;
    coverFocalY?: number;
  }) => {
    const merged = { ...coverFrameRef.current, ...next };
    setCoverZoom(merged.coverZoom);
    setCoverFocalX(merged.coverFocalX);
    setCoverFocalY(merged.coverFocalY);
    patchLayout(merged);
  };

  const handleCoverPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsPanningCover(true);
    coverPanRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startFocalX: coverFrameRef.current.coverFocalX,
      startFocalY: coverFrameRef.current.coverFocalY,
      width: Math.max(rect.width, 1),
      height: Math.max(rect.height, 1),
      zoom: coverFrameRef.current.coverZoom,
    };
  };

  const handleCoverPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = coverPanRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const sensitivity = 100 / Math.max(drag.zoom, 1);
    const nextFocalX = Math.round(
      Math.min(
        100,
        Math.max(0, drag.startFocalX - (dx / drag.width) * sensitivity),
      ),
    );
    const nextFocalY = Math.round(
      Math.min(
        100,
        Math.max(0, drag.startFocalY - (dy / drag.height) * sensitivity),
      ),
    );
    setCoverFocalX(nextFocalX);
    setCoverFocalY(nextFocalY);
  };

  const handleCoverPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = coverPanRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    coverPanRef.current = null;
    setIsPanningCover(false);
    patchLayout(coverFrameRef.current);
  };

  const patchLayout = (partial: Partial<TripLayoutConfig>) =>
    onChangeLayout({ ...layoutConfig, ...partial });

  const setMode = (mode: TripLayoutMode) => patchLayout({ mode });
  const setGap = (gap: LayoutGap) => patchLayout({ gap });
  const setRadius = (defaultBorderRadius: BorderRadius) =>
    patchLayout({ defaultBorderRadius });

  const livePreviewConfig: TripLayoutConfig = {
    ...layoutConfig,
    titleSizePx: titleSizePxDraft,
  };
  const previewAppearance = resolveGalleryAppearance(livePreviewConfig);

  const activeTargetHex =
    colorTarget === "bg"
      ? previewAppearance.bgHex
      : colorTarget === "title"
        ? previewAppearance.titleColorHex
        : previewAppearance.textColorHex;

  const applyColorToTarget = (hex: string | null) => {
    if (colorTarget === "bg") {
      patchLayout({ customBackgroundHex: hex });
    } else if (colorTarget === "title") {
      patchLayout({ customTitleColorHex: hex });
    } else {
      patchLayout({ customTextColorHex: hex });
    }
  };

  const titleSizeLabel =
    titleSizePxDraft >= 196
      ? "8XL"
      : titleSizePxDraft >= 176
        ? "7XL"
        : titleSizePxDraft >= 152
          ? "6XL"
          : titleSizePxDraft >= 132
            ? "5XL"
            : titleSizePxDraft >= 112
              ? "4XL"
              : titleSizePxDraft >= 96
                ? "3XL"
                : titleSizePxDraft >= 84
                  ? "2XL"
                  : titleSizePxDraft >= 72
                    ? "XL"
                    : titleSizePxDraft >= 56
                      ? "L"
                      : titleSizePxDraft >= 42
                        ? "M"
                        : "S";

  const previewTitleText = editTitle.trim() || "Tu galería editorial";
  const actualTitleLength =
    trip || gallery ? editTitle.trim().length : previewTitleText.length;
  const canUseFullWidthTitle = actualTitleLength >= FULL_WIDTH_TITLE_MIN_CHARS;
  const fullWidthTitleActive =
    Boolean(layoutConfig.titleFullWidth) && canUseFullWidthTitle;

  const handleSubmitDetails = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (hasTripControls && onSaveTripDetails) {
      await onSaveTripDetails({
        title: editTitle,
        destination: editDestination,
        startDate: editStartDate,
        endDate: editEndDate,
        summary: editSummary,
        galleryId: editGalleryId,
      });
    } else if (hasGalleryDetails && onSaveGalleryDetails) {
      await onSaveGalleryDetails({
        title: editTitle,
        description: editSummary,
        visibility: editGalleryVisibility,
      });
    }
  };

  const handleCoverInputChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !onUploadCoverFile) return;
    await onUploadCoverFile(file);
  };

  const handleCopyShareLink = async () => {
    if (!trip?.shareToken) return;
    const shareUrl = `${window.location.origin}/share/${trip.shareToken}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const isShareable =
    trip?.visibility === "shared" || trip?.visibility === "public";

  const tabs: Array<{ id: AdvancedSettingsTab; label: string }> = [
    { id: "layout", label: "Diseño y tipografía" },
    ...(hasCoverTab ? [{ id: "cover" as const, label: "Portada dashboard" }] : []),
    ...(hasGearTab ? [{ id: "gear" as const, label: "Equipo del viaje" }] : []),
    ...(hasTripControls
      ? [
          { id: "details" as const, label: "Datos del viaje" },
          { id: "share" as const, label: "Privacidad y compartir" },
        ]
      : hasGalleryDetails
        ? [{ id: "details" as const, label: "Datos de galería" }]
        : []),
  ];

  return (
    <div className="space-y-6">
      {tabs.length > 1 && (
        <div className="flex flex-wrap rounded-2xl bg-stone-100 p-1 text-xs font-medium sm:rounded-full">
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex-1 cursor-pointer rounded-xl px-3 py-2 transition-colors sm:rounded-full ${
                activeTab === id
                  ? "bg-white text-stone-900 shadow-xs"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* TAB 1: Look & Feel, Title & Description Typography, Columns */}
      {activeTab === "layout" && (
        <div className="space-y-6">
          {/* Gallery inheritance indicator when editing a trip inside a gallery */}
          {parentGallery && onToggleInheritGalleryStyle && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-xs">
              <div>
                <p className="font-semibold text-stone-900">
                  {inheritGalleryStyle
                    ? `Sincronizado con la galería «${parentGallery.title}»`
                    : `Estilo independiente (solo este viaje)`}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  {inheritGalleryStyle
                    ? "Los cambios aquí actualizan el estilo de la galería en tu dashboard y todos los viajes que heredan de ella."
                    : "Este viaje usa su propio estilo y no hereda cambios de su galería."}
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-800">
                <input
                  type="checkbox"
                  checked={inheritGalleryStyle}
                  onChange={(e) =>
                    onToggleInheritGalleryStyle(e.target.checked)
                  }
                  className="h-3.5 w-3.5 accent-stone-900"
                />
                <span>Heredar de galería</span>
              </label>
            </div>
          )}

          {/* Row 1: Composition + Column count (1-8) */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                Composición general
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      id: "mosaic",
                      label: "Mosaico",
                      desc: "Retícula equilibrada",
                      Icon: Grid2x2,
                    },
                    {
                      id: "bento",
                      label: "Bento",
                      desc: "Ritmo editorial variado",
                      Icon: LayoutGrid,
                    },
                  ] as const
                ).map(({ id, label, desc, Icon }) => {
                  const active = layoutConfig.mode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMode(id)}
                      className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-colors ${
                        active
                          ? "border-stone-900 bg-stone-900 text-stone-50"
                          : "border-stone-200 bg-stone-50/70 text-stone-800 hover:border-stone-400"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <p className="mt-2 text-xs font-semibold">{label}</p>
                      <p
                        className={`mt-0.5 text-[11px] ${
                          active ? "text-stone-300" : "text-stone-500"
                        }`}
                      >
                        {desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                  Número de columnas (máx. 8)
                </p>
                <span className="font-mono text-xs font-semibold text-stone-800">
                  {layoutConfig.columns ?? 3} col.
                </span>
              </div>
              <div className="mt-2 grid grid-cols-8 gap-1.5">
                {COLUMN_NUMBERS.map((num) => {
                  const active = (layoutConfig.columns ?? 3) === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => patchLayout({ columns: num })}
                      className={`cursor-pointer rounded-xl py-2.5 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-stone-900 text-stone-50 shadow-xs"
                          : "bg-stone-100 text-stone-700 hover:bg-stone-200 hover:text-stone-950"
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-stone-500">
                Responsive automático en móvil y tablet.
              </p>
            </div>
          </div>

          {/* Live Editorial Preview Banner */}
          <div
            data-preserve-palette="true"
            style={{
              backgroundColor: previewAppearance.bgHex,
              colorScheme: previewAppearance.isDark ? "dark" : "light",
            }}
            className={`overflow-hidden rounded-2xl border p-5 transition-colors duration-200 ${previewAppearance.cardBorderClass}`}
          >
            <p
              style={{ color: previewAppearance.textColorHex, opacity: 0.72 }}
              className="text-[10px] uppercase tracking-[0.18em]"
            >
              Vista previa en vivo ·{" "}
              {fullWidthTitleActive
                ? "100% ancho editorial"
                : `${titleSizeLabel} (${titleSizePxDraft}px)`}
            </p>
            <div className="mt-2">
              <FullWidthTitle
                text={previewTitleText}
                as="p"
                fullWidth={fullWidthTitleActive}
                minFontPx={16}
                maxFontPx={140}
                style={{
                  ...previewAppearance.pageTitleStyle,
                  fontSize: `clamp(22px, ${Math.round(titleSizePxDraft * 0.54)}px, ${Math.min(104, Math.round(titleSizePxDraft * 0.56))}px)`,
                }}
                className={`break-words ${previewAppearance.pageTitleClass}`}
              />
            </div>
            <p
              style={previewAppearance.pageDescStyle}
              className={`mt-2 max-w-xl leading-relaxed ${previewAppearance.pageDescClass}`}
            >
              {editSummary.trim() ||
                "Así se verá la combinación de paleta, tipografía y formato en tu galería y tarjetas."}
            </p>
          </div>

          {/* Row 2: Modern Color Palettes (1-click) + Color Scales (Background / Title / Text) */}
          <div className="space-y-4 rounded-2xl border border-[var(--hairline)] bg-stone-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-700">
                Paletas modernas (fondo, título y texto en 1 clic)
              </p>
              {(layoutConfig.customBackgroundHex ||
                layoutConfig.customTitleColorHex ||
                layoutConfig.customTextColorHex) && (
                <button
                  type="button"
                  onClick={() =>
                    patchLayout({
                      theme: "alabaster",
                      customBackgroundHex: null,
                      customTitleColorHex: null,
                      customTextColorHex: null,
                    })
                  }
                  className="cursor-pointer text-[11px] text-stone-500 underline hover:text-stone-900"
                >
                  Restablecer colores
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {MODERN_COLOR_PALETTES.map((palette) => {
                const active =
                  previewAppearance.bgHex.toLowerCase() ===
                    palette.bgHex.toLowerCase() &&
                  previewAppearance.titleColorHex.toLowerCase() ===
                    palette.titleHex.toLowerCase();
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() =>
                      patchLayout({
                        customBackgroundHex: palette.bgHex,
                        customTitleColorHex: palette.titleHex,
                        customTextColorHex: palette.textHex,
                      })
                    }
                    className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border p-2.5 text-left transition-all ${
                      active
                        ? "border-stone-900 bg-stone-900 text-stone-50 shadow-xs"
                        : "border-stone-200 bg-white text-stone-800 hover:border-stone-400"
                    }`}
                  >
                    <div
                      style={{ backgroundColor: palette.bgHex }}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-black/10 shadow-2xs"
                      aria-hidden="true"
                    >
                      <span
                        style={{ color: palette.titleHex }}
                        className="text-xs font-bold leading-none"
                      >
                        Aa
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold leading-tight">
                        {palette.label}
                      </p>
                      <p
                        className={`truncate text-[10px] ${
                          active ? "text-stone-300" : "text-stone-500"
                        }`}
                      >
                        {palette.mood}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Granular modern color scales per target: Background / Title / Text */}
            <div className="rounded-xl border border-stone-200/80 bg-white p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-full bg-stone-100 p-0.5 text-[11px] font-medium">
                  {(
                    [
                      {
                        id: "bg",
                        label: "Fondo",
                        hex: previewAppearance.bgHex,
                      },
                      {
                        id: "title",
                        label: "Título",
                        hex: previewAppearance.titleColorHex,
                      },
                      {
                        id: "text",
                        label: "Textos",
                        hex: previewAppearance.textColorHex,
                      },
                    ] as const
                  ).map(({ id, label, hex }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setColorTarget(id)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 transition-colors ${
                        colorTarget === id
                          ? "bg-white text-stone-900 shadow-2xs"
                          : "text-stone-500 hover:text-stone-900"
                      }`}
                    >
                      <span
                        style={{ backgroundColor: hex }}
                        className="h-3 w-3 rounded-full border border-black/15"
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400">
                    <span>Color libre</span>
                    <input
                      type="color"
                      value={activeTargetHex}
                      onChange={(e) => applyColorToTarget(e.target.value)}
                      aria-label={`Color libre para ${colorTarget}`}
                      className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-[10px] uppercase text-stone-500">
                      {activeTargetHex}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => applyColorToTarget(null)}
                    className="cursor-pointer rounded-full border border-stone-200 px-2.5 py-1 text-[11px] text-stone-500 hover:border-stone-400 hover:text-stone-900"
                  >
                    Auto
                  </button>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                {MODERN_COLOR_SCALES.map((scale) => (
                  <div
                    key={scale.id}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <span className="w-28 shrink-0 text-[10px] font-medium text-stone-500">
                      {scale.label}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {scale.swatches.map((swatch) => {
                        const isSelected =
                          activeTargetHex.toLowerCase() ===
                          swatch.hex.toLowerCase();
                        return (
                          <button
                            key={swatch.hex}
                            type="button"
                            title={`${swatch.name} (${swatch.hex})`}
                            aria-label={`${swatch.name} para ${colorTarget}`}
                            onClick={() => applyColorToTarget(swatch.hex)}
                            style={{ backgroundColor: swatch.hex }}
                            className={`h-6 w-6 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                              isSelected
                                ? "scale-110 border-stone-900 ring-2 ring-stone-900 ring-offset-1"
                                : "border-black/15"
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 3: Gallery Title Typography (Font + Continuous Size Slider up to 8XL + 100% Width + Format + Tracking) */}
          <div className="space-y-4 rounded-2xl border border-[var(--hairline)] bg-stone-50/50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-700">
              Título de la galería (tipografía, tamaño hasta 8XL, ancho 100% y
              formato)
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {(Object.keys(GALLERY_TITLE_FONTS) as GalleryTitleFont[]).map(
                (key) => {
                  const font = GALLERY_TITLE_FONTS[key];
                  const active = (layoutConfig.titleFont ?? "editorial") === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => patchLayout({ titleFont: key })}
                      className={`cursor-pointer rounded-xl border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? "border-stone-900 bg-stone-900 text-stone-50"
                          : "border-stone-200 bg-white text-stone-800 hover:border-stone-400"
                      }`}
                    >
                      <span
                        style={{ fontFamily: font.familyVar }}
                        className="block text-base leading-tight"
                      >
                        {font.label}
                      </span>
                    </button>
                  );
                },
              )}
            </div>

            {/* Continuous Title Font Size Slider (24px -> 220px / 8XL) + quick size chips + 100% Width toggle */}
            <div className="rounded-xl border border-stone-200/80 bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-stone-600">
                  Tamaño del título
                </p>
                <span className="font-mono text-xs font-semibold text-stone-900">
                  {fullWidthTitleActive
                    ? "100% ancho (automático)"
                    : `${titleSizeLabel} · ${titleSizePxDraft}px`}
                </span>
              </div>

              <div
                className={`mt-2 flex items-center gap-3 ${
                  fullWidthTitleActive ? "opacity-45" : ""
                }`}
              >
                <span className="text-[10px] text-stone-400">24px</span>
                <input
                  type="range"
                  min={24}
                  max={220}
                  step={2}
                  disabled={fullWidthTitleActive}
                  value={titleSizePxDraft}
                  aria-label="Tamaño de fuente del título"
                  onChange={(e) => setTitleSizePxDraft(Number(e.target.value))}
                  onPointerUp={() =>
                    patchLayout({ titleSizePx: titleSizePxDraft })
                  }
                  onKeyUp={() =>
                    patchLayout({ titleSizePx: titleSizePxDraft })
                  }
                  className="h-1.5 flex-1 cursor-pointer accent-stone-900 disabled:cursor-not-allowed"
                />
                <span className="text-[10px] font-semibold text-stone-500">
                  220px (8XL)
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-[11px] sm:grid-cols-8">
                {TITLE_SIZE_PRESETS.map(({ label, px }) => {
                  const active =
                    !fullWidthTitleActive &&
                    Math.abs(titleSizePxDraft - px) <= 4;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setTitleSizePxDraft(px);
                        patchLayout({ titleSizePx: px, titleFullWidth: false });
                      }}
                      className={`cursor-pointer rounded-lg py-1 font-semibold transition-colors ${
                        active
                          ? "bg-stone-900 text-stone-50"
                          : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* 100% Full-Width Editorial Title Toggle (enabled when title >= 5 chars) */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                <div>
                  <p className="text-xs font-medium text-stone-800">
                    Título al 100% de ancho
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {canUseFullWidthTitle
                      ? "Escala el título automáticamente de borde a borde de la galería y la tarjeta."
                      : `Disponible cuando el nombre tenga al menos ${FULL_WIDTH_TITLE_MIN_CHARS} caracteres (actual: ${actualTitleLength}).`}
                  </p>
                </div>
                <label
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    canUseFullWidthTitle
                      ? fullWidthTitleActive
                        ? "cursor-pointer border-stone-900 bg-stone-900 text-stone-50"
                        : "cursor-pointer border-stone-200 bg-stone-50 text-stone-800 hover:border-stone-400"
                      : "cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400"
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={!canUseFullWidthTitle}
                    checked={fullWidthTitleActive}
                    onChange={(e) =>
                      patchLayout({ titleFullWidth: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-stone-900"
                  />
                  <span>100% ancho</span>
                </label>
              </div>
            </div>

            {/* Formatting & Letter-Spacing row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] text-stone-500">
                  Formato del título
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                  {(
                    [
                      { id: "none", label: "Normal" },
                      { id: "capitalize", label: "Capitalize" },
                      { id: "uppercase", label: "MAYÚS" },
                      { id: "lowercase", label: "minús" },
                    ] as Array<{ id: TitleTransform; label: string }>
                  ).map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => patchLayout({ titleTransform: id })}
                      className={`cursor-pointer rounded-xl px-2.5 py-1.5 font-medium transition-colors ${
                        (layoutConfig.titleTransform ?? "none") === id
                          ? "bg-stone-900 text-stone-50"
                          : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400"
                      }`}
                    >
                      {label}
                    </button>
                  ))}

                  <button
                    type="button"
                    title="Cursiva (Italic)"
                    aria-label="Cursiva"
                    aria-pressed={Boolean(layoutConfig.titleItalic)}
                    onClick={() =>
                      patchLayout({ titleItalic: !layoutConfig.titleItalic })
                    }
                    className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl transition-colors ${
                      layoutConfig.titleItalic
                        ? "bg-stone-900 text-stone-50"
                        : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400"
                    }`}
                  >
                    <Italic className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    title="Subrayado (Underline)"
                    aria-label="Subrayado"
                    aria-pressed={Boolean(layoutConfig.titleUnderline)}
                    onClick={() =>
                      patchLayout({
                        titleUnderline: !layoutConfig.titleUnderline,
                      })
                    }
                    className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl transition-colors ${
                      layoutConfig.titleUnderline
                        ? "bg-stone-900 text-stone-50"
                        : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400"
                    }`}
                  >
                    <Underline className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    title="Tachado (Strikethrough)"
                    aria-label="Tachado"
                    aria-pressed={Boolean(layoutConfig.titleStrikethrough)}
                    onClick={() =>
                      patchLayout({
                        titleStrikethrough: !layoutConfig.titleStrikethrough,
                      })
                    }
                    className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl transition-colors ${
                      layoutConfig.titleStrikethrough
                        ? "bg-stone-900 text-stone-50"
                        : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400"
                    }`}
                  >
                    <Strikethrough className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div>
                <p className="text-[11px] text-stone-500">
                  Separación entre letras (tracking)
                </p>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5 text-[11px]">
                  {(
                    [
                      { id: "tight", label: "Ajustada" },
                      { id: "normal", label: "Normal" },
                      { id: "wide", label: "Amplia" },
                      { id: "editorial", label: "Editorial" },
                    ] as Array<{ id: TitleTracking; label: string }>
                  ).map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => patchLayout({ titleTracking: id })}
                      className={`cursor-pointer rounded-xl py-1.5 font-medium transition-colors ${
                        (layoutConfig.titleTracking ?? "normal") === id
                          ? "bg-stone-900 text-stone-50"
                          : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Row 4: Description Typography (Font + Size + Letter-Spacing) */}
          <div className="space-y-3 rounded-2xl border border-[var(--hairline)] bg-stone-50/50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-700">
              Descripción de la galería (tipografía, tamaño y separación)
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {(Object.keys(GALLERY_TITLE_FONTS) as GalleryTitleFont[]).map(
                (key) => {
                  const font = GALLERY_TITLE_FONTS[key];
                  const active =
                    (layoutConfig.descriptionFont ?? "helvetica") === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => patchLayout({ descriptionFont: key })}
                      className={`cursor-pointer rounded-xl border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? "border-stone-900 bg-stone-900 text-stone-50"
                          : "border-stone-200 bg-white text-stone-800 hover:border-stone-400"
                      }`}
                    >
                      <span
                        style={{ fontFamily: font.familyVar }}
                        className="block text-sm leading-tight"
                      >
                        {font.label}
                      </span>
                    </button>
                  );
                },
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] text-stone-500">
                  Tamaño de descripción
                </p>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-[11px]">
                  {(
                    [
                      { id: "sm", label: "Pequeño" },
                      { id: "md", label: "Medio" },
                      { id: "lg", label: "Grande" },
                    ] as Array<{ id: DescriptionSize; label: string }>
                  ).map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => patchLayout({ descriptionSize: id })}
                      className={`cursor-pointer rounded-xl py-1.5 font-medium transition-colors ${
                        (layoutConfig.descriptionSize ?? "md") === id
                          ? "bg-stone-900 text-stone-50"
                          : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] text-stone-500">
                  Separación de descripción
                </p>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-[11px]">
                  {(
                    [
                      { id: "tight", label: "Ajustada" },
                      { id: "normal", label: "Normal" },
                      { id: "wide", label: "Amplia" },
                    ] as Array<{ id: DescriptionTracking; label: string }>
                  ).map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => patchLayout({ descriptionTracking: id })}
                      className={`cursor-pointer rounded-xl py-1.5 font-medium transition-colors ${
                        (layoutConfig.descriptionTracking ?? "normal") === id
                          ? "bg-stone-900 text-stone-50"
                          : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Row 5: Spacing, Corners, Default Photo Titles */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                Separación entre fotos
              </p>
              <div className="mt-2 flex rounded-2xl bg-stone-100 p-1 text-xs">
                {(
                  [
                    { id: "tight", label: "Compacto" },
                    { id: "normal", label: "Normal" },
                    { id: "airy", label: "Amplio" },
                  ] as const
                ).map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGap(id)}
                    className={`flex-1 cursor-pointer rounded-xl py-2 font-medium transition-colors ${
                      layoutConfig.gap === id
                        ? "bg-white text-stone-900 shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                Esquinas sin marco
              </p>
              <div className="mt-2 flex rounded-2xl bg-stone-100 p-1 text-xs">
                {(
                  [
                    { id: "none", label: "Rectas" },
                    { id: "subtle", label: "Suaves" },
                    { id: "rounded", label: "Curvas" },
                  ] as const
                ).map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRadius(id)}
                    className={`flex-1 cursor-pointer rounded-xl py-2 font-medium transition-colors ${
                      layoutConfig.defaultBorderRadius === id
                        ? "bg-white text-stone-900 shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-end">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                Títulos por defecto
              </p>
              <label className="mt-2 flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-xs">
                <span className="font-medium text-stone-800">
                  Mostrar títulos de fotos
                </span>
                <input
                  type="checkbox"
                  checked={layoutConfig.showCaptions ?? true}
                  onChange={(e) =>
                    patchLayout({ showCaptions: e.target.checked })
                  }
                  className="h-4 w-4 accent-stone-900"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--hairline)] pt-4">
            <span className="text-xs text-stone-400">
              {savingLayout ? "Guardando cambios…" : "Cambios guardados en vivo"}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
            >
              Listo
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Dashboard Cover Customization */}
      {activeTab === "cover" && (
        <div className="space-y-5">
          <p className="text-xs text-stone-500">
            Personaliza cómo se presenta esta portada en tu dashboard: imagen
            propia, texto descriptivo y qué detalles quieres mostrar.
          </p>

          <div className="rounded-2xl border border-[var(--hairline)] bg-stone-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-600">
                Miniatura de portada · Encuadre y zoom
              </p>
              <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                <Move className="h-3 w-3" aria-hidden="true" />
                <span>Arrastra la imagen para reencuadrar</span>
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div
                onPointerDown={handleCoverPointerDown}
                onPointerMove={handleCoverPointerMove}
                onPointerUp={handleCoverPointerUp}
                onPointerCancel={handleCoverPointerUp}
                className={`relative aspect-[16/10] w-full max-w-sm touch-none select-none overflow-hidden rounded-2xl border border-stone-200 bg-stone-200 ${
                  isPanningCover ? "cursor-grabbing" : "cursor-grab"
                }`}
              >
                <img
                  src={coverUrl ?? "/memories/dawn-sea.svg"}
                  alt="Vista previa de la miniatura de portada"
                  draggable={false}
                  style={{
                    objectPosition: `${coverFocalX}% ${coverFocalY}%`,
                    transform:
                      coverZoom > 1 ? `scale(${coverZoom})` : undefined,
                    transformOrigin: `${coverFocalX}% ${coverFocalY}%`,
                  }}
                  className="pointer-events-none h-full w-full object-cover"
                />
                <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-stone-950/75 px-2.5 py-0.5 font-mono text-[10px] text-stone-100 backdrop-blur-xs">
                  {coverZoom.toFixed(2)}× · {coverFocalX}%, {coverFocalY}%
                </span>
              </div>

              {onUploadCoverFile && (
                <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleCoverInputChange(e)}
                    className="sr-only"
                    aria-label="Subir portada personalizada"
                  />
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-60"
                  >
                    {uploadingCover ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {uploadingCover ? "Subiendo…" : "Subir portada custom"}
                    </span>
                  </button>

                  {(hasCustomCover ?? Boolean(coverUrl)) && onClearCover && (
                    <button
                      type="button"
                      disabled={uploadingCover}
                      onClick={() => void onClearCover()}
                      className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-600 hover:border-stone-400 hover:text-stone-900"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Usar automática</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Integrated Cover Thumbnail Zoom Slider */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-stone-200 bg-white px-3 py-2">
              <span className="text-[11px] font-medium text-stone-600">
                Zoom
              </span>
              <button
                type="button"
                aria-label="Reducir zoom de la miniatura"
                onClick={() =>
                  commitCoverFrame({
                    coverZoom: clampCoverZoom(coverZoom - 0.15),
                  })
                }
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-stone-200 text-stone-600 hover:border-stone-400 hover:text-stone-900"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={coverZoom}
                aria-label="Zoom de la miniatura de portada"
                onChange={(e) => setCoverZoom(clampCoverZoom(Number(e.target.value)))}
                onPointerUp={() => patchLayout(coverFrameRef.current)}
                onKeyUp={() => patchLayout(coverFrameRef.current)}
                className="h-1.5 flex-1 cursor-pointer accent-stone-900"
              />
              <button
                type="button"
                aria-label="Aumentar zoom de la miniatura"
                onClick={() =>
                  commitCoverFrame({
                    coverZoom: clampCoverZoom(coverZoom + 0.15),
                  })
                }
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-stone-200 text-stone-600 hover:border-stone-400 hover:text-stone-900"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="w-11 text-right font-mono text-[11px] text-stone-600">
                {coverZoom.toFixed(2)}×
              </span>
              {(coverZoom > 1 || coverFocalX !== 50 || coverFocalY !== 50) && (
                <button
                  type="button"
                  onClick={() =>
                    commitCoverFrame({
                      coverZoom: 1,
                      coverFocalX: 50,
                      coverFocalY: 50,
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-stone-200 px-2.5 py-1 text-[11px] text-stone-600 hover:border-stone-400 hover:text-stone-900"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Restablecer</span>
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700">
              Texto descriptivo para la portada (opcional)
            </label>
            <textarea
              rows={2}
              maxLength={180}
              placeholder="Si lo dejas vacío, se mostrará la descripción o resumen normal."
              value={coverTextDraft}
              onChange={(e) => setCoverTextDraft(e.target.value)}
              onBlur={() =>
                patchLayout({
                  coverCustomText: coverTextDraft.trim() || null,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2 text-xs text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            />
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
              Detalles visibles en la tarjeta del dashboard
            </p>
            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 bg-stone-50/70 px-4 py-2.5 text-xs">
              <span className="font-medium text-stone-800">
                Mostrar texto descriptivo en la portada
              </span>
              <input
                type="checkbox"
                checked={layoutConfig.coverShowDescription ?? true}
                onChange={(e) =>
                  patchLayout({ coverShowDescription: e.target.checked })
                }
                className="h-4 w-4 accent-stone-900"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 bg-stone-50/70 px-4 py-2.5 text-xs">
              <span className="font-medium text-stone-800">
                Mostrar destino / fechas
              </span>
              <input
                type="checkbox"
                checked={layoutConfig.coverShowDestination ?? true}
                onChange={(e) =>
                  patchLayout({ coverShowDestination: e.target.checked })
                }
                className="h-4 w-4 accent-stone-900"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 bg-stone-50/70 px-4 py-2.5 text-xs">
              <span className="font-medium text-stone-800">
                Mostrar estadísticas (fotos y peso)
              </span>
              <input
                type="checkbox"
                checked={layoutConfig.coverShowStats ?? true}
                onChange={(e) =>
                  patchLayout({ coverShowStats: e.target.checked })
                }
                className="h-4 w-4 accent-stone-900"
              />
            </label>
          </div>

          <div className="flex justify-end border-t border-[var(--hairline)] pt-4">
            <button
              type="button"
              onClick={() => {
                if (
                  (coverTextDraft.trim() || null) !==
                  (layoutConfig.coverCustomText ?? null)
                ) {
                  patchLayout({
                    coverCustomText: coverTextDraft.trim() || null,
                  });
                }
                onClose();
              }}
              className="cursor-pointer rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
            >
              Listo
            </button>
          </div>
        </div>
      )}

      {/* TAB: Trip-wide Photographic Gear Assignment */}
      {activeTab === "gear" && hasGearTab && onApplyGearToAllPhotos && (
        <div className="space-y-5">
          {/* Visibility toggles for showing gear in the gallery & under photos */}
          <div className="space-y-2 rounded-2xl border border-stone-200 bg-stone-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-600">
              Visibilidad en la galería y opción de compra
            </p>
            <label className="flex cursor-pointer items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-medium text-stone-800">
                  Mostrar equipo utilizado en la cabecera de la galería
                </span>
                <p className="text-[11px] text-stone-500">
                  Si alguna pieza está a la venta, el visitante podrá pulsar y
                  comprarla con Escrow.
                </p>
              </div>
              <input
                type="checkbox"
                checked={layoutConfig.showTripGearBar ?? false}
                onChange={(e) =>
                  patchLayout({ showTripGearBar: e.target.checked })
                }
                className="h-4 w-4 accent-stone-900"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-stone-200/70 pt-2.5 text-xs">
              <div>
                <span className="font-medium text-stone-800">
                  Mostrar material utilizado debajo de cada foto
                </span>
                <p className="text-[11px] text-stone-500">
                  Muestra etiquetas discretas por fotografía con enlace a su
                  ficha si está en venta.
                </p>
              </div>
              <input
                type="checkbox"
                checked={layoutConfig.showPhotoGearBadges ?? false}
                onChange={(e) =>
                  patchLayout({ showPhotoGearBadges: e.target.checked })
                }
                className="h-4 w-4 accent-stone-900"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-stone-800">
                Asigna material de tu perfil a todas las fotos de este viaje
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                Selecciona cámaras, rollos, lentes, filtros u otro material y
                aplícalo de una vez a las {tripPhotosCount}{" "}
                {tripPhotosCount === 1 ? "foto/vídeo" : "fotos/vídeos"} del
                viaje.
              </p>
            </div>
            <Link
              href="/account"
              className="text-xs text-stone-500 underline hover:text-stone-900"
            >
              Editar mi equipo en perfil
            </Link>
          </div>

          {ownerGearKit.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 px-5 py-8 text-center">
              <Camera
                className="mx-auto h-6 w-6 text-stone-400"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-medium text-stone-900">
                Aún no has añadido equipo en tu perfil
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Añade tus cámaras, rollos de fotografía, lentes y filtros en tu
                perfil para asignarlos aquí con un clic.
              </p>
              <Link
                href="/account"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
              >
                <span>Ir a mi perfil</span>
              </Link>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2 rounded-2xl border border-[var(--hairline)] bg-stone-50/60 p-4">
                {ownerGearKit.map((item) => {
                  const active = selectedTripGearIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setGearApplyMessage(null);
                        setSelectedTripGearIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(item.id)) next.delete(item.id);
                          else next.add(item.id);
                          return next;
                        });
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-stone-900 bg-stone-900 text-stone-50"
                          : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                      }`}
                    >
                      {active && (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span
                        className={active ? "text-stone-300" : "text-stone-400"}
                      >
                        {GEAR_CATEGORY_LABELS[item.category]}:
                      </span>
                      <span>{formatGearLabel(item)}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={
                    applyingTripGear ||
                    selectedTripGearIds.size === 0 ||
                    tripPhotosCount === 0
                  }
                  onClick={async () => {
                    const chosen = ownerGearKit.filter((g) =>
                      selectedTripGearIds.has(g.id),
                    );
                    await onApplyGearToAllPhotos(chosen, "merge");
                    setGearApplyMessage(
                      `Material añadido a las ${tripPhotosCount} fotos/vídeos del viaje.`,
                    );
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                >
                  {applyingTripGear && (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    Añadir a todas las fotos ({tripPhotosCount})
                  </span>
                </button>

                <button
                  type="button"
                  disabled={
                    applyingTripGear ||
                    selectedTripGearIds.size === 0 ||
                    tripPhotosCount === 0
                  }
                  onClick={async () => {
                    const chosen = ownerGearKit.filter((g) =>
                      selectedTripGearIds.has(g.id),
                    );
                    await onApplyGearToAllPhotos(chosen, "replace");
                    setGearApplyMessage(
                      `Equipo reemplazado en las ${tripPhotosCount} fotos/vídeos del viaje.`,
                    );
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 hover:border-stone-500 disabled:opacity-50"
                >
                  <span>Reemplazar en todas ({tripPhotosCount})</span>
                </button>

                <button
                  type="button"
                  disabled={applyingTripGear || tripPhotosCount === 0}
                  onClick={async () => {
                    await onApplyGearToAllPhotos([], "replace");
                    setSelectedTripGearIds(new Set());
                    setGearApplyMessage(
                      "Equipo eliminado de todas las fotos del viaje.",
                    );
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-stone-200 px-3.5 py-2 text-xs text-stone-500 hover:border-red-300 hover:text-red-600 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Limpiar todas</span>
                </button>
              </div>

              {gearApplyMessage && (
                <p className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs text-stone-700">
                  {gearApplyMessage}
                </p>
              )}
            </>
          )}

          <div className="flex justify-end border-t border-[var(--hairline)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
            >
              Listo
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: Trip or Gallery Metadata */}
      {activeTab === "details" && (hasTripControls || hasGalleryDetails) && (
        <form onSubmit={handleSubmitDetails} className="space-y-4">
          {hasTripControls ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-stone-700">
                    Título
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700">
                    Destino
                  </label>
                  <input
                    type="text"
                    value={editDestination}
                    onChange={(e) => setEditDestination(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700">
                    Inicio
                  </label>
                  <input
                    type="date"
                    required
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700">
                    Fin
                  </label>
                  <input
                    type="date"
                    value={editEndDate}
                    onChange={(e) => setEditEndDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700">
                  Galería
                </label>
                <select
                  value={editGalleryId}
                  onChange={(e) => setEditGalleryId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-stone-900"
                >
                  <option value="">Viaje independiente</option>
                  {availableGalleries.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-stone-700">
                  Nombre de la galería
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700">
                  Visibilidad
                </label>
                <select
                  value={editGalleryVisibility}
                  onChange={(e) =>
                    setEditGalleryVisibility(
                      e.target.value as GalleryVisibility,
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-stone-900"
                >
                  <option value="private">Privada</option>
                  <option value="shared">Compartida por enlace</option>
                  <option value="public">Pública</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-700">
              {hasTripControls ? "Resumen / descripción" : "Descripción"}
            </label>
            <textarea
              rows={3}
              value={editSummary}
              onChange={(e) => setEditSummary(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-stone-900"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--hairline)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full border border-stone-200 px-4 py-2 text-xs text-stone-600 hover:text-stone-900"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingTrip}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
            >
              {savingTrip && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>Guardar cambios</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 4: Privacy & Sharing (Trips) */}
      {activeTab === "share" && hasTripControls && trip && onChangeVisibility && (
        <div className="space-y-5">
          <p className="text-xs text-stone-500">
            Los terceros verán tu layout, colores, tipografía, encuadres, notas
            y marcos retro en modo de solo lectura.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                {
                  value: "private",
                  label: "Privado",
                  desc: "Invisible para terceros incluso con enlace.",
                  Icon: Lock,
                },
                {
                  value: "shared",
                  label: "Compartido por enlace",
                  desc: "Accesible en solo lectura mediante enlace único.",
                  Icon: Link2,
                },
                {
                  value: "public",
                  label: "Público",
                  desc: "Abierto en modo galería para cualquier visitante.",
                  Icon: Globe,
                },
              ] as const
            ).map(({ value, label, desc, Icon }) => {
              const active = (trip.visibility ?? "private") === value;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={savingTrip}
                  onClick={() => void onChangeVisibility(value)}
                  className={`cursor-pointer rounded-2xl border p-4 text-left transition-colors ${
                    active
                      ? "border-stone-900 bg-stone-900 text-stone-50"
                      : "border-stone-200 bg-stone-50/60 text-stone-800 hover:border-stone-400"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <p className="mt-2 text-xs font-semibold">{label}</p>
                  <p
                    className={`mt-1 text-[11px] ${
                      active ? "text-stone-300" : "text-stone-500"
                    }`}
                  >
                    {desc}
                  </p>
                </button>
              );
            })}
          </div>

          {isShareable && trip.shareToken && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3">
              <code className="truncate text-xs text-stone-700">
                /share/{trip.shareToken}
              </code>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-3.5 py-1.5 text-xs font-medium text-stone-50 hover:bg-stone-800"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Enlace copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copiar enlace</span>
                    </>
                  )}
                </button>
                <Link
                  href={`/share/${trip.shareToken}`}
                  className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-400 hover:text-stone-900"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ver como invitado</span>
                </Link>
              </div>
            </div>
          )}

          <div className="flex justify-end border-t border-[var(--hairline)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
            >
              Listo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
