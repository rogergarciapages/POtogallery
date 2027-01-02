"use client";

import {
  DEFAULT_MEDIA_PRESENTATION,
  DEFAULT_PHOTO_ADJUSTMENTS,
  GEAR_CATEGORY_LABELS,
  PHOTO_PRESET_CATALOG,
  RESELLER_PLATFORM_CATALOG,
  formatGearLabel,
  hasActivePhotoAdjustments,
  hasActiveTonalAdjustments,
  resolvePhotoPreset,
  type BentoSpan,
  type BorderRadius,
  type BorderStyle,
  type BorderWidth,
  type ExifMetadata,
  type GalleryResellerLink,
  type GearItem,
  type MediaAsset,
  type MediaFrameStyle,
  type MediaMargin,
  type MediaPresentation,
  type MediaPrivacyLevel,
  type PhotoAdjustments,
  type PhotoAspectCrop,
  type PhotoBwTone,
  type PhotoPresetDefinition,
  type PhotoPresetId,
  type ResellerPlatform,
  type TripLayoutMode,
} from "@potoalbum/album-schema";
import {
  Camera,
  Check,
  ClipboardPaste,
  Contrast,
  Copy,
  Crop,
  ExternalLink,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  Frame,
  Layers,
  Loader2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import {
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { LiveHistogram } from "@/features/trips/LiveHistogram";
import { MediaFrame } from "@/features/trips/MediaFrame";
import { PhotoGradeFilterDefs } from "@/features/trips/PhotoGradeFilterDefs";
import { getPhotoGradeVisuals } from "@/features/trips/photo-grade";

export type MediaEditorTab = "presets" | "develop" | "bw" | "crop" | "style";

interface MediaStyleEditorProps {
  asset: MediaAsset;
  assetIndex: number;
  initialTab?: MediaEditorTab;
  layoutMode: TripLayoutMode;
  defaultBorderRadius: BorderRadius;
  galleryShowCaptions: boolean;
  saving: boolean;
  ownerGearKit?: GearItem[];
  copiedAdjustments?: PhotoAdjustments | null;
  tripVisualPhotosCount?: number;
  applyingAdjustmentsToAll?: boolean;
  onCopyAdjustments?: (adjustments: PhotoAdjustments) => void;
  onApplyAdjustmentsToAllPhotos?: (adjustments: PhotoAdjustments) => Promise<void> | void;
  onUpdatePresentation: (next: MediaPresentation) => void;
  onUpdateExif: (nextExif: ExifMetadata) => void;
  onUpdateGearItems?: (nextGear: GearItem[]) => void;
  onUpdateMetadata?: (updates: {
    caption: string;
    locationLabel: string;
  }) => void;
  onClose: () => void;
}

const FRAME_OPTIONS: Array<{
  id: MediaFrameStyle;
  label: string;
  swatch: string;
}> = [
  { id: "none", label: "Sin marco", swatch: "bg-stone-100 border-stone-300" },
  {
    id: "polaroid_white",
    label: "Marco blanco",
    swatch: "bg-[#fdfcf9] border-stone-300",
  },
  {
    id: "gallery_black",
    label: "Marco negro",
    swatch: "bg-[#151413] border-stone-700",
  },
  {
    id: "kodak_film",
    label: "Film Kodak",
    swatch: "bg-[#16120e] border-[#f0b44b]",
  },
  {
    id: "fuji_film",
    label: "Film Fuji",
    swatch: "bg-[#0f1612] border-[#66d99a]",
  },
  {
    id: "retro_slide",
    label: "Slide retro",
    swatch: "bg-[#efeae0] border-[#b7ac98]",
  },
];

const ASPECT_CROP_OPTIONS: Array<{ id: PhotoAspectCrop; label: string }> = [
  { id: "free", label: "Libre" },
  { id: "original", label: "Original" },
  { id: "1:1", label: "1:1" },
  { id: "4:3", label: "4:3" },
  { id: "3:2", label: "3:2" },
  { id: "16:9", label: "16:9" },
  { id: "4:5", label: "4:5" },
  { id: "9:16", label: "9:16" },
];

const BW_TONE_OPTIONS: Array<{
  id: PhotoBwTone;
  label: string;
  swatch: string;
}> = [
  { id: "neutral", label: "Neutro", swatch: "bg-stone-400" },
  { id: "warm_sepia", label: "Sepia cálido", swatch: "bg-amber-700/80" },
  { id: "cool_selenium", label: "Selenio frío", swatch: "bg-slate-500" },
  { id: "silver_cyan", label: "Plata cian", swatch: "bg-cyan-600/80" },
];

function DevelopSlider({
  label,
  value,
  min = -100,
  max = 100,
  step = 1,
  unit = "",
  trackGradient,
  accentClass = "accent-stone-900",
  onChange,
  onCommit,
  onReset,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  trackGradient?: string;
  accentClass?: string;
  onChange: (next: number) => void;
  onCommit: () => void;
  onReset: () => void;
}) {
  const displayValue =
    value > 0 && min < 0 ? `+${value}${unit}` : `${value}${unit}`;
  const isModified = value !== 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <button
          type="button"
          onDoubleClick={onReset}
          onClick={() => {
            if (isModified) onReset();
          }}
          title={
            isModified
              ? "Clic para restablecer a 0"
              : "Doble clic para restablecer"
          }
          className={`cursor-pointer text-left font-medium transition-colors ${
            isModified
              ? "text-stone-950 underline decoration-stone-400/70 underline-offset-2"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          {label}
        </button>
        <span
          className={`min-w-[2.7rem] text-right font-mono text-[10px] ${
            isModified ? "font-semibold text-stone-950" : "text-stone-400"
          }`}
        >
          {displayValue}
        </span>
      </div>
      <div className="relative flex items-center">
        {trackGradient && (
          <div
            aria-hidden="true"
            style={{ background: trackGradient }}
            className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full opacity-70"
          />
        )}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerUp={onCommit}
          onKeyUp={onCommit}
          onBlur={onCommit}
          aria-label={label}
          className={`relative z-10 h-4 w-full cursor-pointer ${
            trackGradient ? "bg-transparent" : ""
          } ${accentClass}`}
        />
      </div>
    </div>
  );
}

function PresetThumbnailCard({
  preset,
  previewUrl,
  active,
  onSelect,
}: {
  preset: PhotoPresetDefinition;
  previewUrl: string;
  active: boolean;
  onSelect: () => void;
}) {
  const reactId = useId();
  const filterId = `gp-pre-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const resolved = resolvePhotoPreset(preset.id);
  const grade = getPhotoGradeVisuals(resolved, filterId, false);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border text-left transition-all ${
        active
          ? "border-stone-950 ring-2 ring-stone-950/20"
          : "border-[var(--hairline)] bg-[var(--surface)] hover:border-stone-400"
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-900">
        <PhotoGradeFilterDefs filterId={filterId} adjustments={resolved} />
        <img
          src={previewUrl}
          alt=""
          loading="lazy"
          decoding="async"
          style={{ filter: grade.filterCss }}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        {grade.grainStyle && (
          <div
            aria-hidden="true"
            style={grade.grainStyle}
            className="pointer-events-none absolute inset-0"
          />
        )}
        {grade.vignetteStyle && (
          <div
            aria-hidden="true"
            style={grade.vignetteStyle}
            className="pointer-events-none absolute inset-0"
          />
        )}
        {active && (
          <span className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-stone-950 text-white shadow-sm">
            <Check className="h-3 w-3" aria-hidden="true" />
          </span>
        )}
        <span className="absolute bottom-1.5 left-1.5 rounded-full bg-stone-950/75 px-2 py-0.5 text-[9px] font-medium text-stone-100 backdrop-blur-xs">
          {preset.shortTag}
        </span>
      </div>
      <div className="px-2.5 py-2">
        <p className="truncate text-[11px] font-semibold text-stone-900">
          {preset.name}
        </p>
      </div>
    </button>
  );
}

export function MediaStyleEditor({
  asset,
  assetIndex,
  initialTab,
  layoutMode,
  defaultBorderRadius,
  galleryShowCaptions,
  saving,
  ownerGearKit = [],
  copiedAdjustments = null,
  tripVisualPhotosCount = 1,
  applyingAdjustmentsToAll = false,
  onCopyAdjustments,
  onApplyAdjustmentsToAllPhotos,
  onUpdatePresentation,
  onUpdateExif,
  onUpdateGearItems,
  onUpdateMetadata,
  onClose,
}: MediaStyleEditorProps) {
  const persisted = asset.presentation ?? DEFAULT_MEDIA_PRESENTATION;
  const isVisualMedia = asset.mimeType !== "text/markdown";
  const isPhoto = asset.mimeType.startsWith("image/");

  const [activeTab, setActiveTab] = useState<MediaEditorTab>(
    !isVisualMedia ? "style" : initialTab ?? "presets",
  );
  const [presetCategoryFilter, setPresetCategoryFilter] = useState<
    "all" | "color" | "film" | "bw"
  >("all");
  const [comparingOriginal, setComparingOriginal] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);
  const [confirmApplyAll, setConfirmApplyAll] = useState(false);

  // Local draft keeps drag-pan and Lightroom sliders 60fps smooth before persisting
  const [draft, setDraft] = useState<MediaPresentation>(persisted);
  const [isPanning, setIsPanning] = useState(false);

  const [captionDraft, setCaptionDraft] = useState(asset.caption ?? "");
  const [locationDraft, setLocationDraft] = useState(asset.locationLabel ?? "");

  const [cameraMake, setCameraMake] = useState(asset.exif?.cameraMake ?? "");
  const [cameraModel, setCameraModel] = useState(asset.exif?.cameraModel ?? "");
  const [focalLength, setFocalLength] = useState(
    asset.exif?.focalLengthMm ? String(asset.exif.focalLengthMm) : "",
  );
  const [aperture, setAperture] = useState(
    asset.exif?.apertureFNumber ? String(asset.exif.apertureFNumber) : "",
  );
  const [shutter, setShutter] = useState(asset.exif?.shutterSpeed ?? "");
  const [iso, setIso] = useState(asset.exif?.iso ? String(asset.exif.iso) : "");

  const [resellerPlatform, setResellerPlatform] =
    useState<ResellerPlatform>("pixabay");
  const [resellerUrlInput, setResellerUrlInput] = useState("");
  const [resellerError, setResellerError] = useState<string | null>(null);
  const [aiTagsInput, setAiTagsInput] = useState(
    (persisted.aiTags ?? []).join(", "),
  );

  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startFocalX: number;
    startFocalY: number;
    width: number;
    height: number;
    zoom: number;
  } | null>(null);

  const draftRef = useRef<MediaPresentation>(draft);
  draftRef.current = draft;

  const adjustments: PhotoAdjustments = {
    ...DEFAULT_PHOTO_ADJUSTMENTS,
    ...(draft.adjustments ?? {}),
  };

  const commitPatch = (partial: Partial<MediaPresentation>) => {
    const next = { ...draftRef.current, ...partial };
    draftRef.current = next;
    setDraft(next);
    onUpdatePresentation(next);
  };

  const updateLocalOnly = (partial: Partial<MediaPresentation>) => {
    const next = { ...draftRef.current, ...partial };
    draftRef.current = next;
    setDraft(next);
  };

  const updateAdjustmentsLocal = (partial: Partial<PhotoAdjustments>) => {
    const merged: PhotoAdjustments = {
      ...DEFAULT_PHOTO_ADJUSTMENTS,
      ...(draftRef.current.adjustments ?? {}),
      ...partial,
    };
    updateLocalOnly({ adjustments: merged });
  };

  const commitAdjustmentsPatch = (partial: Partial<PhotoAdjustments>) => {
    const merged: PhotoAdjustments = {
      ...DEFAULT_PHOTO_ADJUSTMENTS,
      ...(draftRef.current.adjustments ?? {}),
      ...partial,
    };
    commitPatch({ adjustments: merged });
  };

  const commitCurrentDraft = () => {
    onUpdatePresentation(draftRef.current);
  };

  const handleSelectPreset = (presetId: PhotoPresetId) => {
    const nextAdj = resolvePhotoPreset(presetId, adjustments);
    commitPatch({ adjustments: nextAdj });
  };

  const handleResetTonalAdjustments = () => {
    commitPatch({
      adjustments: {
        ...DEFAULT_PHOTO_ADJUSTMENTS,
        rotation: adjustments.rotation,
        flipH: adjustments.flipH,
        flipV: adjustments.flipV,
        aspectCrop: adjustments.aspectCrop,
      },
    });
  };

  const handleResetGeometry = () => {
    commitPatch({
      focalX: 50,
      focalY: 50,
      zoom: 1,
      adjustments: {
        ...adjustments,
        rotation: 0,
        flipH: false,
        flipV: false,
        aspectCrop: "free",
      },
    });
  };

  const handleRotate90 = (delta: -90 | 90) => {
    let next = adjustments.rotation + delta;
    if (next > 180) next -= 360;
    if (next < -180) next += 360;
    commitAdjustmentsPatch({ rotation: next });
  };

  const clampZoom = (val: number) =>
    Math.round(Math.min(3, Math.max(1, val)) * 100) / 100;

  const handlePreviewPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (!isVisualMedia) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsPanning(true);
    panDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startFocalX: draftRef.current.focalX ?? 50,
      startFocalY: draftRef.current.focalY ?? 50,
      width: Math.max(rect.width, 1),
      height: Math.max(rect.height, 1),
      zoom: draftRef.current.zoom ?? 1,
    };
  };

  const handlePreviewPointerMove = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const drag = panDragRef.current;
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
    updateLocalOnly({ focalX: nextFocalX, focalY: nextFocalY });
  };

  const handlePreviewPointerUp = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const drag = panDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    panDragRef.current = null;
    setIsPanning(false);
    onUpdatePresentation(draftRef.current);
  };

  const applyExifFields = () => {
    const parsedFocal = Number(focalLength);
    const parsedAperture = Number(aperture);
    const parsedIso = Number(iso);

    onUpdateExif({
      cameraMake: cameraMake.trim() || undefined,
      cameraModel: cameraModel.trim() || undefined,
      focalLengthMm:
        Number.isFinite(parsedFocal) && parsedFocal > 0
          ? parsedFocal
          : undefined,
      apertureFNumber:
        Number.isFinite(parsedAperture) && parsedAperture > 0
          ? parsedAperture
          : undefined,
      shutterSpeed: shutter.trim() || undefined,
      iso:
        Number.isInteger(parsedIso) && parsedIso > 0 ? parsedIso : undefined,
      gpsRedacted: asset.exif?.gpsRedacted ?? true,
    });
  };

  const previewAspectClass = draft.fullWidth
    ? "aspect-[16/9]"
    : draft.fillVertically
      ? "aspect-[3/4]"
      : isVisualMedia && asset.height > asset.width * 1.05
        ? "aspect-[3/4]"
        : "aspect-[4/3]";

  const previewAsset: MediaAsset = {
    ...asset,
    caption: captionDraft.trim() || undefined,
    locationLabel: locationDraft.trim() || undefined,
    presentation: { ...draft, fillVertically: false },
  };

  const metadataDirty =
    captionDraft.trim() !== (asset.caption ?? "").trim() ||
    locationDraft.trim() !== (asset.locationLabel ?? "").trim();

  const commitMetadataIfDirty = () => {
    if (!onUpdateMetadata || !metadataDirty) return;
    onUpdateMetadata({
      caption: captionDraft.trim(),
      locationLabel: locationDraft.trim(),
    });
  };

  const handleDone = () => {
    commitMetadataIfDirty();
    onClose();
  };

  const zoom = draft.zoom ?? 1;
  const focalX = draft.focalX ?? 50;
  const focalY = draft.focalY ?? 50;
  const hasTonalChanges = hasActiveTonalAdjustments(adjustments);
  const hasAnyEdit = hasActivePhotoAdjustments(adjustments) || zoom > 1 || focalX !== 50 || focalY !== 50;

  const activePresetMeta = PHOTO_PRESET_CATALOG.find(
    (p) => p.id === adjustments.presetId,
  );
  const visiblePresets =
    presetCategoryFilter === "all"
      ? PHOTO_PRESET_CATALOG
      : PHOTO_PRESET_CATALOG.filter((p) => p.category === presetCategoryFilter);

  const assignedGear = asset.gearItems ?? [];
  const assignedGearIds = new Set(assignedGear.map((item) => item.id));

  const handleToggleGearItem = (item: GearItem) => {
    if (!onUpdateGearItems) return;
    const isAlreadyAssigned = assignedGearIds.has(item.id);
    const nextGear = isAlreadyAssigned
      ? assignedGear.filter((existing) => existing.id !== item.id)
      : [...assignedGear, item];
    onUpdateGearItems(nextGear);

    if (!isAlreadyAssigned && item.category === "camera") {
      if (!cameraMake && item.brand) setCameraMake(item.brand);
      if (!cameraModel) setCameraModel(item.name);
      if (!asset.exif?.cameraMake && !asset.exif?.cameraModel) {
        onUpdateExif({
          ...asset.exif,
          cameraMake: item.brand || undefined,
          cameraModel: item.name,
          gpsRedacted: asset.exif?.gpsRedacted ?? true,
        });
      }
    }
  };

  const tabs: Array<{
    id: MediaEditorTab;
    label: string;
    icon: typeof Sparkles;
    badge?: string;
  }> = isVisualMedia
    ? [
        { id: "presets", label: "Filtros", icon: Sparkles },
        { id: "develop", label: "Revelar", icon: SlidersHorizontal },
        {
          id: "bw",
          label: "B&N",
          icon: Contrast,
          badge: adjustments.bwEnabled ? "ON" : undefined,
        },
        { id: "crop", label: "Recorte", icon: Crop },
        { id: "style", label: "Marco y EXIF", icon: Frame },
      ]
    : [{ id: "style", label: "Marco y estilo", icon: Frame }];

  return (
    <div className="space-y-5">
      {/* Studio 2-column workspace: Sticky darkroom preview + histogram on left, tabbed controls on right */}
      <div
        className={
          isVisualMedia
            ? "grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.95fr)]"
            : "space-y-6"
        }
      >
        {/* LEFT COLUMN: Darkroom Preview Stage + Before/After + Live Histogram + Batch Actions */}
        <div className="space-y-3.5 lg:sticky lg:top-0 lg:self-start">
          <div
            data-preserve-palette="true"
            className={`rounded-2xl border p-3.5 sm:p-4 ${
              isVisualMedia
                ? "border-stone-800/80 bg-[#181716] text-stone-200"
                : "border-[var(--hairline)] bg-[var(--canvas)]"
            }`}
          >
            {/* Preview top bar */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 uppercase tracking-[0.14em] ${
                    isVisualMedia ? "text-stone-400" : "text-stone-500"
                  }`}
                >
                  {isVisualMedia && (
                    <Move className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {comparingOriginal
                      ? "Original (sin revelar)"
                      : isVisualMedia
                        ? "Estudio de revelado"
                        : "Vista previa en vivo"}
                  </span>
                </span>
                {isVisualMedia && hasTonalChanges && !comparingOriginal && (
                  <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-medium text-stone-100">
                    {activePresetMeta && activePresetMeta.id !== "original"
                      ? activePresetMeta.name
                      : adjustments.bwEnabled
                        ? "Blanco y Negro"
                        : "Revelado personalizado"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {saving && (
                  <span className="inline-flex items-center gap-1 text-stone-400">
                    <Loader2
                      className="h-3 w-3 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Guardando…</span>
                  </span>
                )}

                {isVisualMedia && hasAnyEdit && (
                  <button
                    type="button"
                    onPointerDown={() => setComparingOriginal(true)}
                    onPointerUp={() => setComparingOriginal(false)}
                    onPointerLeave={() => setComparingOriginal(false)}
                    onPointerCancel={() => setComparingOriginal(false)}
                    onKeyDown={(e) => {
                      if (e.key === " " || e.key === "Enter") {
                        e.preventDefault();
                        setComparingOriginal(true);
                      }
                    }}
                    onKeyUp={() => setComparingOriginal(false)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors select-none ${
                      comparingOriginal
                        ? "border-amber-400/60 bg-amber-400/20 text-amber-200"
                        : "border-white/15 bg-white/8 text-stone-200 hover:bg-white/15"
                    }`}
                  >
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    <span>Mantén: Antes</span>
                  </button>
                )}
              </div>
            </div>

            {/* Interactive framed media preview */}
            <div
              data-preserve-palette="true"
              className="mx-auto max-w-[460px]"
            >
              <MediaFrame
                asset={previewAsset}
                index={assetIndex}
                defaultBorderRadius={defaultBorderRadius}
                aspectClassName={previewAspectClass}
                isLcpCandidate={false}
                showCaption={galleryShowCaptions}
                isCropping={
                  isVisualMedia && (activeTab === "crop" || isPanning)
                }
                bypassGrade={comparingOriginal}
                onCropPointerDown={handlePreviewPointerDown}
                onCropPointerMove={handlePreviewPointerMove}
                onCropPointerUp={handlePreviewPointerUp}
              />
            </div>

            {/* Quick action footer under preview: Copy / Paste / Reset */}
            {isVisualMedia && (
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {onCopyAdjustments && (
                    <button
                      type="button"
                      onClick={() => {
                        onCopyAdjustments(adjustments);
                        setCopiedFeedback(true);
                        window.setTimeout(() => setCopiedFeedback(false), 1800);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/6 px-2.5 py-1 text-[10px] font-medium text-stone-200 transition-colors hover:bg-white/14"
                    >
                      {copiedFeedback ? (
                        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{copiedFeedback ? "Copiado" : "Copiar revelado"}</span>
                    </button>
                  )}

                  {copiedAdjustments && (
                    <button
                      type="button"
                      onClick={() =>
                        commitPatch({
                          adjustments: {
                            ...copiedAdjustments,
                            rotation: adjustments.rotation,
                            flipH: adjustments.flipH,
                            flipV: adjustments.flipV,
                            aspectCrop: adjustments.aspectCrop,
                          },
                        })
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/25"
                    >
                      <ClipboardPaste className="h-3 w-3" aria-hidden="true" />
                      <span>Pegar revelado</span>
                    </button>
                  )}
                </div>

                {hasTonalChanges && (
                  <button
                    type="button"
                    onClick={handleResetTonalAdjustments}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 px-2.5 py-1 text-[10px] font-medium text-stone-300 transition-colors hover:border-white/35 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Restablecer color</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Live RGB & Luminance Histogram (for photos) */}
          {isPhoto && (
            <LiveHistogram
              imageUrl={asset.previewUrl}
              adjustments={adjustments}
              bypass={comparingOriginal}
            />
          )}

          {/* Optional Batch Apply Look to Entire Trip */}
          {isPhoto &&
            onApplyAdjustmentsToAllPhotos &&
            tripVisualPhotosCount > 1 &&
            hasTonalChanges && (
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2.5 text-xs">
                {!confirmApplyAll ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-stone-600">
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        ¿Unificar estética en las {tripVisualPhotosCount} fotos?
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={applyingAdjustmentsToAll}
                      onClick={() => setConfirmApplyAll(true)}
                      className="cursor-pointer rounded-full border border-stone-300 bg-white px-3 py-1 text-[11px] font-medium text-stone-800 hover:border-stone-900 hover:text-stone-950"
                    >
                      Aplicar a todo el viaje
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-stone-800">
                      Se aplicará el color y B&N (sin alterar recortes).
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmApplyAll(false)}
                        className="cursor-pointer rounded-full px-2.5 py-1 text-[11px] text-stone-500 hover:text-stone-900"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={applyingAdjustmentsToAll}
                        onClick={async () => {
                          await onApplyAdjustmentsToAllPhotos(adjustments);
                          setConfirmApplyAll(false);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-stone-900 px-3 py-1 text-[11px] font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-60"
                      >
                        {applyingAdjustmentsToAll && (
                          <Loader2
                            className="h-3 w-3 animate-spin"
                            aria-hidden="true"
                          />
                        )}
                        <span>Confirmar ({tripVisualPhotosCount})</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
        </div>

        {/* RIGHT COLUMN: Tabbed Lightroom Studio Controls */}
        <div className="flex min-w-0 flex-col">
          {/* Segmented studio tab bar */}
          {tabs.length > 1 && (
            <div
              role="tablist"
              aria-label="Herramientas de edición de fotografía"
              className="mb-4 flex flex-wrap gap-1 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-1"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      active
                        ? "bg-stone-900 text-stone-50 shadow-xs"
                        : "text-stone-600 hover:bg-white/70 hover:text-stone-950"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                    {tab.badge && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[9px] font-bold ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-stone-900 text-stone-50"
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* TAB 1: PREDEFINED FILTERS & FILM PRESETS (1-click for everyone) */}
          {activeTab === "presets" && isVisualMedia && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-stone-900">
                    Filtros y carretes en 1 clic
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Elige una estética lista para publicar o afínala después en{" "}
                    <button
                      type="button"
                      onClick={() => setActiveTab("develop")}
                      className="cursor-pointer font-medium text-stone-800 underline"
                    >
                      Revelar
                    </button>
                    .
                  </p>
                </div>

                <div className="flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--canvas)] p-0.5 text-[10px]">
                  {(
                    [
                      { id: "all", label: "Todos" },
                      { id: "film", label: "Film" },
                      { id: "color", label: "Color" },
                      { id: "bw", label: "B&N" },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setPresetCategoryFilter(cat.id)}
                      className={`cursor-pointer rounded-full px-2.5 py-1 font-medium transition-colors ${
                        presetCategoryFilter === cat.id
                          ? "bg-stone-900 text-stone-50"
                          : "text-stone-600 hover:text-stone-950"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {visiblePresets.map((preset) => (
                  <PresetThumbnailCard
                    key={preset.id}
                    preset={preset}
                    previewUrl={asset.previewUrl}
                    active={adjustments.presetId === preset.id}
                    onSelect={() => handleSelectPreset(preset.id)}
                  />
                ))}
              </div>

              {activePresetMeta && activePresetMeta.id !== "original" && (
                <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2.5 text-[11px] text-stone-600">
                  <strong className="text-stone-900">
                    {activePresetMeta.name}:
                  </strong>{" "}
                  {activePresetMeta.description}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: LIGHTROOM DEVELOP CONTROLS (Light, Color, Presence/Effects) */}
          {activeTab === "develop" && isVisualMedia && (
            <div className="space-y-4">
              {/* Light group */}
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">
                    Luz y Rango Dinámico
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      commitAdjustmentsPatch({
                        exposure: 0,
                        contrast: 0,
                        highlights: 0,
                        shadows: 0,
                        whites: 0,
                        blacks: 0,
                      })
                    }
                    className="cursor-pointer text-[10px] text-stone-400 hover:text-stone-900"
                  >
                    Restablecer luz
                  </button>
                </div>
                <div className="space-y-2.5">
                  <DevelopSlider
                    label="Exposición"
                    value={adjustments.exposure}
                    onChange={(v) => updateAdjustmentsLocal({ exposure: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ exposure: 0 })}
                  />
                  <DevelopSlider
                    label="Contraste"
                    value={adjustments.contrast}
                    onChange={(v) => updateAdjustmentsLocal({ contrast: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ contrast: 0 })}
                  />
                  <DevelopSlider
                    label="Altas luces"
                    value={adjustments.highlights}
                    onChange={(v) => updateAdjustmentsLocal({ highlights: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ highlights: 0 })}
                  />
                  <DevelopSlider
                    label="Sombras"
                    value={adjustments.shadows}
                    onChange={(v) => updateAdjustmentsLocal({ shadows: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ shadows: 0 })}
                  />
                  <DevelopSlider
                    label="Blancos"
                    value={adjustments.whites}
                    onChange={(v) => updateAdjustmentsLocal({ whites: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ whites: 0 })}
                  />
                  <DevelopSlider
                    label="Negros"
                    value={adjustments.blacks}
                    onChange={(v) => updateAdjustmentsLocal({ blacks: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ blacks: 0 })}
                  />
                </div>
              </div>

              {/* Color group */}
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">
                    Color y Balance de Blancos
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      commitAdjustmentsPatch({
                        temperature: 0,
                        tint: 0,
                        vibrance: 0,
                        saturation: 0,
                      })
                    }
                    className="cursor-pointer text-[10px] text-stone-400 hover:text-stone-900"
                  >
                    Restablecer color
                  </button>
                </div>
                <div className="space-y-2.5">
                  <DevelopSlider
                    label="Temperatura"
                    value={adjustments.temperature}
                    trackGradient="linear-gradient(90deg, #3b82f6 0%, #e7e5e4 50%, #f59e0b 100%)"
                    onChange={(v) => updateAdjustmentsLocal({ temperature: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ temperature: 0 })}
                  />
                  <DevelopSlider
                    label="Matiz (Tint)"
                    value={adjustments.tint}
                    trackGradient="linear-gradient(90deg, #22c55e 0%, #e7e5e4 50%, #ec4899 100%)"
                    onChange={(v) => updateAdjustmentsLocal({ tint: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ tint: 0 })}
                  />
                  {!adjustments.bwEnabled ? (
                    <>
                      <DevelopSlider
                        label="Intensidad (Vibrance)"
                        value={adjustments.vibrance}
                        onChange={(v) =>
                          updateAdjustmentsLocal({ vibrance: v })
                        }
                        onCommit={commitCurrentDraft}
                        onReset={() => commitAdjustmentsPatch({ vibrance: 0 })}
                      />
                      <DevelopSlider
                        label="Saturación"
                        value={adjustments.saturation}
                        onChange={(v) =>
                          updateAdjustmentsLocal({ saturation: v })
                        }
                        onCommit={commitCurrentDraft}
                        onReset={() =>
                          commitAdjustmentsPatch({ saturation: 0 })
                        }
                      />
                    </>
                  ) : (
                    <p className="rounded-xl bg-stone-900/5 px-3 py-2 text-[11px] text-stone-500">
                      Modo Blanco y Negro activo — ajusta canales y virado en la
                      pestaña{" "}
                      <button
                        type="button"
                        onClick={() => setActiveTab("bw")}
                        className="cursor-pointer font-semibold text-stone-800 underline"
                      >
                        B&N
                      </button>
                      .
                    </p>
                  )}
                </div>
              </div>

              {/* Presence & Analog Effects */}
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">
                    Presencia y Efectos
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      commitAdjustmentsPatch({
                        clarity: 0,
                        dehaze: 0,
                        fade: 0,
                        vignette: 0,
                        grain: 0,
                      })
                    }
                    className="cursor-pointer text-[10px] text-stone-400 hover:text-stone-900"
                  >
                    Restablecer efectos
                  </button>
                </div>
                <div className="space-y-2.5">
                  <DevelopSlider
                    label="Claridad"
                    value={adjustments.clarity}
                    onChange={(v) => updateAdjustmentsLocal({ clarity: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ clarity: 0 })}
                  />
                  <DevelopSlider
                    label="Borrar neblina (Dehaze)"
                    value={adjustments.dehaze}
                    onChange={(v) => updateAdjustmentsLocal({ dehaze: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ dehaze: 0 })}
                  />
                  <DevelopSlider
                    label="Desvanecido / Matte"
                    value={adjustments.fade}
                    min={0}
                    max={100}
                    onChange={(v) => updateAdjustmentsLocal({ fade: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ fade: 0 })}
                  />
                  <DevelopSlider
                    label="Viñeta"
                    value={adjustments.vignette}
                    onChange={(v) => updateAdjustmentsLocal({ vignette: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ vignette: 0 })}
                  />
                  <DevelopSlider
                    label="Grano de película"
                    value={adjustments.grain}
                    min={0}
                    max={100}
                    onChange={(v) => updateAdjustmentsLocal({ grain: v })}
                    onCommit={commitCurrentDraft}
                    onReset={() => commitAdjustmentsPatch({ grain: 0 })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: BLACK & WHITE DARKROOM */}
          {activeTab === "bw" && isVisualMedia && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-stone-900">
                      Cuarto oscuro Blanco y Negro
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      Convierte con mezcla real de canales RGB y virado químico.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={adjustments.bwEnabled}
                    onChange={(e) =>
                      commitAdjustmentsPatch({ bwEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-stone-900"
                  />
                </label>

                {/* Quick B&W film shortcuts */}
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {PHOTO_PRESET_CATALOG.filter((p) => p.category === "bw").map(
                    (preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset.id)}
                        className={`cursor-pointer rounded-xl border px-2.5 py-2 text-left text-[11px] transition-colors ${
                          adjustments.presetId === preset.id &&
                          adjustments.bwEnabled
                            ? "border-stone-950 bg-stone-900 text-stone-50"
                            : "border-stone-200 bg-white text-stone-800 hover:border-stone-400"
                        }`}
                      >
                        <span className="block font-semibold">
                          {preset.name}
                        </span>
                        <span className="block text-[9px] opacity-75">
                          {preset.shortTag}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div
                className={`space-y-4 transition-opacity ${
                  adjustments.bwEnabled
                    ? "opacity-100"
                    : "pointer-events-none opacity-45"
                }`}
              >
                {/* RGB Channel Mixer */}
                <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">
                      Mezclador de canales B&N
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        commitAdjustmentsPatch({
                          bwRed: 0,
                          bwGreen: 0,
                          bwBlue: 0,
                        })
                      }
                      className="cursor-pointer text-[10px] text-stone-400 hover:text-stone-900"
                    >
                      Neutro
                    </button>
                  </div>
                  <p className="mb-3 text-[11px] text-stone-500">
                    Baja <strong>Azules</strong> para oscurecer cielos dramáticos
                    o sube <strong>Rojos</strong> para iluminar pieles.
                  </p>
                  <div className="space-y-2.5">
                    <DevelopSlider
                      label="Rojos (Piel y arquitectura)"
                      value={adjustments.bwRed}
                      accentClass="accent-red-600"
                      onChange={(v) => updateAdjustmentsLocal({ bwRed: v })}
                      onCommit={commitCurrentDraft}
                      onReset={() => commitAdjustmentsPatch({ bwRed: 0 })}
                    />
                    <DevelopSlider
                      label="Verdes (Paisaje y follaje)"
                      value={adjustments.bwGreen}
                      accentClass="accent-emerald-600"
                      onChange={(v) => updateAdjustmentsLocal({ bwGreen: v })}
                      onCommit={commitCurrentDraft}
                      onReset={() => commitAdjustmentsPatch({ bwGreen: 0 })}
                    />
                    <DevelopSlider
                      label="Azules (Cielos y agua)"
                      value={adjustments.bwBlue}
                      accentClass="accent-blue-600"
                      onChange={(v) => updateAdjustmentsLocal({ bwBlue: v })}
                      onCommit={commitCurrentDraft}
                      onReset={() => commitAdjustmentsPatch({ bwBlue: 0 })}
                    />
                  </div>
                </div>

                {/* Darkroom Toning & Contrast */}
                <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                  <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">
                    Virado y Contraste de copia
                  </p>
                  <div className="mb-3.5 grid grid-cols-2 gap-1.5">
                    {BW_TONE_OPTIONS.map((tone) => {
                      const active = adjustments.bwTone === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() =>
                            commitAdjustmentsPatch({ bwTone: tone.id })
                          }
                          className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-[11px] font-medium transition-colors ${
                            active
                              ? "border-stone-950 bg-stone-900 text-stone-50"
                              : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                          }`}
                        >
                          <span
                            className={`h-3 w-3 shrink-0 rounded-full ${tone.swatch}`}
                            aria-hidden="true"
                          />
                          <span>{tone.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5">
                    <DevelopSlider
                      label="Contraste B&N"
                      value={adjustments.bwContrast}
                      onChange={(v) =>
                        updateAdjustmentsLocal({ bwContrast: v })
                      }
                      onCommit={commitCurrentDraft}
                      onReset={() => commitAdjustmentsPatch({ bwContrast: 0 })}
                    />
                    <DevelopSlider
                      label="Desvanecido / Papel mate"
                      value={adjustments.fade}
                      min={0}
                      max={100}
                      onChange={(v) => updateAdjustmentsLocal({ fade: v })}
                      onCommit={commitCurrentDraft}
                      onReset={() => commitAdjustmentsPatch({ fade: 0 })}
                    />
                    <DevelopSlider
                      label="Grano argéntico"
                      value={adjustments.grain}
                      min={0}
                      max={100}
                      onChange={(v) => updateAdjustmentsLocal({ grain: v })}
                      onCommit={commitCurrentDraft}
                      onReset={() => commitAdjustmentsPatch({ grain: 0 })}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CROP, ZOOM, STRAIGHTEN & GEOMETRY */}
          {activeTab === "crop" && isVisualMedia && (
            <div className="space-y-4">
              {/* Zoom & Focal Point */}
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">
                    Zoom y Encuadre
                  </p>
                  <span className="font-mono text-[10px] text-stone-500">
                    {isPanning ? "Moviendo…" : `Foco ${focalX}% · ${focalY}%`}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      commitPatch({ zoom: clampZoom(zoom - 0.15) })
                    }
                    aria-label="Reducir zoom"
                    className="cursor-pointer rounded-full border border-stone-200 bg-white p-1.5 text-stone-700 hover:border-stone-400"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={zoom}
                    onChange={(e) =>
                      updateLocalOnly({ zoom: clampZoom(Number(e.target.value)) })
                    }
                    onPointerUp={commitCurrentDraft}
                    onKeyUp={commitCurrentDraft}
                    aria-label="Nivel de zoom"
                    className="flex-1 cursor-pointer accent-stone-900"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      commitPatch({ zoom: clampZoom(zoom + 0.15) })
                    }
                    aria-label="Aumentar zoom"
                    className="cursor-pointer rounded-full border border-stone-200 bg-white p-1.5 text-stone-700 hover:border-stone-400"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <span className="min-w-[2.9rem] text-right font-mono text-xs font-semibold text-stone-900">
                    {zoom.toFixed(2)}×
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-stone-500">
                  Arrastra directamente sobre la foto de la izquierda para
                  ajustar el punto focal del encuadre.
                </p>
              </div>

              {/* Aspect Ratio Crop Presets */}
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">
                  Proporción de recorte
                </p>
                <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                  {ASPECT_CROP_OPTIONS.map((opt) => {
                    const active = adjustments.aspectCrop === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          commitAdjustmentsPatch({ aspectCrop: opt.id })
                        }
                        className={`cursor-pointer rounded-xl border py-2 font-medium transition-colors ${
                          active
                            ? "border-stone-950 bg-stone-900 text-stone-50"
                            : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rotate, Straighten & Flip */}
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">
                    Rotación y Enderezado
                  </p>
                  <button
                    type="button"
                    onClick={handleResetGeometry}
                    className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-stone-500 hover:text-stone-950"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Restablecer geometría</span>
                  </button>
                </div>

                <div className="mb-4 grid grid-cols-4 gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleRotate90(-90)}
                    className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-stone-200 bg-white py-2 font-medium text-stone-700 hover:border-stone-400"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>-90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRotate90(90)}
                    className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-stone-200 bg-white py-2 font-medium text-stone-700 hover:border-stone-400"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>+90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitAdjustmentsPatch({ flipH: !adjustments.flipH })
                    }
                    className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border py-2 font-medium transition-colors ${
                      adjustments.flipH
                        ? "border-stone-950 bg-stone-900 text-stone-50"
                        : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                    }`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>H</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitAdjustmentsPatch({ flipV: !adjustments.flipV })
                    }
                    className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border py-2 font-medium transition-colors ${
                      adjustments.flipV
                        ? "border-stone-950 bg-stone-900 text-stone-50"
                        : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                    }`}
                  >
                    <FlipVertical2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>V</span>
                  </button>
                </div>

                <DevelopSlider
                  label="Enderezar horizonte"
                  value={adjustments.rotation}
                  min={-45}
                  max={45}
                  step={0.5}
                  unit="°"
                  onChange={(v) => updateAdjustmentsLocal({ rotation: v })}
                  onCommit={commitCurrentDraft}
                  onReset={() => commitAdjustmentsPatch({ rotation: 0 })}
                />
              </div>
            </div>
          )}

          {/* TAB 5: FRAMES, LAYOUT, METADATA, GEAR, EXIF, PRIVACY & RESELLERS */}
          {activeTab === "style" && (
            <div className="space-y-4">
              {onUpdateMetadata && (
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                    Información del recuerdo
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      maxLength={280}
                      placeholder="Título o pie de foto"
                      value={captionDraft}
                      onChange={(e) => setCaptionDraft(e.target.value)}
                      onBlur={commitMetadataIfDirty}
                      className="rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
                    />
                    <input
                      type="text"
                      maxLength={120}
                      placeholder="Lugar (ej. Cadaqués)"
                      value={locationDraft}
                      onChange={(e) => setLocationDraft(e.target.value)}
                      onBlur={commitMetadataIfDirty}
                      className="rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                  Tamaño en galería
                </p>
                <label className="mt-2 flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-stone-800">
                    Ancho completo (ocupa toda la fila)
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.fullWidth}
                    onChange={(e) =>
                      commitPatch({ fullWidth: e.target.checked })
                    }
                    className="h-4 w-4 accent-stone-900"
                  />
                </label>

                {isVisualMedia && (
                  <label className="mt-2 flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-xs">
                    <span className="font-medium text-stone-800">
                      Fill vertically (rellenar altura de la fila)
                    </span>
                    <input
                      type="checkbox"
                      checked={draft.fillVertically ?? false}
                      onChange={(e) =>
                        commitPatch({ fillVertically: e.target.checked })
                      }
                      className="h-4 w-4 accent-stone-900"
                    />
                  </label>
                )}

                <label className="mt-2 flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="font-medium text-stone-800">
                      Mostrar título de la imagen
                    </span>
                    {!galleryShowCaptions && (
                      <p className="mt-0.5 text-[10px] text-stone-500">
                        Desactivado globalmente en Opciones avanzadas de la
                        galería.
                      </p>
                    )}
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.showCaption ?? true}
                    onChange={(e) =>
                      commitPatch({ showCaption: e.target.checked })
                    }
                    className="h-4 w-4 accent-stone-900"
                  />
                </label>

                {layoutMode === "bento" && !draft.fullWidth && (
                  <div className="mt-2.5">
                    <p className="text-[11px] text-stone-500">
                      Proporción Bento
                    </p>
                    <div className="mt-1.5 grid grid-cols-4 gap-1.5 text-[11px]">
                      {(
                        [
                          { id: "auto", label: "Auto" },
                          { id: "wide", label: "Ancha" },
                          { id: "tall", label: "Alta" },
                          { id: "featured", label: "2×2" },
                        ] as Array<{ id: BentoSpan; label: string }>
                      ).map(({ id, label }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => commitPatch({ bentoSpan: id })}
                          className={`cursor-pointer rounded-xl py-1.5 font-medium transition-colors ${
                            draft.bentoSpan === id
                              ? "bg-stone-900 text-stone-50"
                              : "bg-stone-100 text-stone-600 hover:text-stone-900"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                  Margen alrededor de la foto
                </p>
                <div className="mt-2 grid grid-cols-4 gap-1.5 text-[11px]">
                  {(
                    [
                      { id: "none", label: "0" },
                      { id: "sm", label: "Pequeño" },
                      { id: "md", label: "Medio" },
                      { id: "lg", label: "Amplio" },
                    ] as Array<{ id: MediaMargin; label: string }>
                  ).map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => commitPatch({ margin: id })}
                      className={`cursor-pointer rounded-xl py-1.5 font-medium transition-colors ${
                        draft.margin === id
                          ? "bg-stone-900 text-stone-50"
                          : "bg-stone-100 text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                  Marco de fotografía
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {FRAME_OPTIONS.map(({ id, label, swatch }) => {
                    const active = draft.frameStyle === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => commitPatch({ frameStyle: id })}
                        className={`flex cursor-pointer items-center gap-2 rounded-2xl border px-3 py-2 text-left text-xs transition-colors ${
                          active
                            ? "border-stone-900 bg-stone-900 text-stone-50"
                            : "border-stone-200 bg-stone-50/70 text-stone-800 hover:border-stone-400"
                        }`}
                      >
                        <span
                          className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${swatch}`}
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                  Borde y estilo de borde
                </p>
                <div className="mt-2 grid grid-cols-3 gap-1.5 text-[11px]">
                  {(
                    [
                      { id: "none", label: "Sin borde" },
                      { id: "thin", label: "Fino" },
                      { id: "medium", label: "Medio" },
                    ] as Array<{ id: BorderWidth; label: string }>
                  ).map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => commitPatch({ borderWidth: id })}
                      className={`cursor-pointer rounded-xl py-1.5 font-medium transition-colors ${
                        draft.borderWidth === id
                          ? "bg-stone-900 text-stone-50"
                          : "bg-stone-100 text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {draft.borderWidth !== "none" && (
                  <div className="mt-2 grid grid-cols-3 gap-1.5 text-[11px]">
                    {(
                      [
                        { id: "solid", label: "Sólido" },
                        { id: "dashed", label: "Discontinuo" },
                        { id: "double", label: "Doble" },
                      ] as Array<{ id: BorderStyle; label: string }>
                    ).map(({ id, label }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => commitPatch({ borderStyle: id })}
                        className={`cursor-pointer rounded-xl py-1.5 font-medium transition-colors ${
                          draft.borderStyle === id
                            ? "bg-stone-900 text-stone-50"
                            : "bg-stone-100 text-stone-600 hover:text-stone-900"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {isVisualMedia && onUpdateGearItems && (
                <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-700">
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Equipo fotográfico usado</span>
                    </p>
                    <Link
                      href="/account"
                      className="text-[11px] text-stone-500 underline hover:text-stone-900"
                    >
                      Gestionar en perfil
                    </Link>
                  </div>

                  {ownerGearKit.length === 0 ? (
                    <p className="mt-2 text-[11px] text-stone-500">
                      Añade tus cámaras, rollos, lentes o filtros en tu{" "}
                      <Link
                        href="/account"
                        className="font-medium text-stone-800 underline"
                      >
                        perfil
                      </Link>{" "}
                      para asignarlos aquí en 1 clic.
                    </p>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {ownerGearKit.map((item) => {
                        const active = assignedGearIds.has(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleToggleGearItem(item)}
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              active
                                ? "border-stone-900 bg-stone-900 text-stone-50"
                                : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                            }`}
                          >
                            {active && (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span
                              className={
                                active ? "text-stone-300" : "text-stone-400"
                              }
                            >
                              {GEAR_CATEGORY_LABELS[item.category]}:
                            </span>
                            <span>{formatGearLabel(item)}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {isVisualMedia && (
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                    Sello EXIF en el marco
                  </p>
                  <label className="mt-2 flex cursor-pointer items-center justify-between rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-xs">
                    <span className="font-medium text-stone-800">
                      Estampar datos EXIF en el marco
                    </span>
                    <input
                      type="checkbox"
                      checked={draft.stampExifOnFrame}
                      onChange={(e) =>
                        commitPatch({ stampExifOnFrame: e.target.checked })
                      }
                      className="h-4 w-4 accent-stone-900"
                    />
                  </label>

                  {draft.stampExifOnFrame && (
                    <div className="mt-2.5 space-y-2 rounded-2xl border border-stone-200 bg-stone-50/70 p-3 text-[11px]">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Marca (ej. Fujifilm)"
                          value={cameraMake}
                          onChange={(e) => setCameraMake(e.target.value)}
                          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-stone-900 outline-none focus:border-stone-900"
                        />
                        <input
                          type="text"
                          placeholder="Modelo (ej. X100VI)"
                          value={cameraModel}
                          onChange={(e) => setCameraModel(e.target.value)}
                          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-stone-900 outline-none focus:border-stone-900"
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <input
                          type="number"
                          placeholder="mm"
                          value={focalLength}
                          onChange={(e) => setFocalLength(e.target.value)}
                          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-stone-900 outline-none focus:border-stone-900"
                        />
                        <input
                          type="number"
                          step="0.1"
                          placeholder="f/"
                          value={aperture}
                          onChange={(e) => setAperture(e.target.value)}
                          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-stone-900 outline-none focus:border-stone-900"
                        />
                        <input
                          type="text"
                          placeholder="1/500"
                          value={shutter}
                          onChange={(e) => setShutter(e.target.value)}
                          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-stone-900 outline-none focus:border-stone-900"
                        />
                        <input
                          type="number"
                          placeholder="ISO"
                          value={iso}
                          onChange={(e) => setIso(e.target.value)}
                          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-stone-900 outline-none focus:border-stone-900"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={applyExifFields}
                        className="w-full cursor-pointer rounded-full bg-stone-900 py-1.5 font-medium text-stone-50 hover:bg-stone-800"
                      >
                        Actualizar sello EXIF
                      </button>
                    </div>
                  )}
                </div>
              )}

              {isVisualMedia && (
                <div className="space-y-3 rounded-2xl border border-[var(--hairline)] bg-stone-50/70 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-600">
                    Privacidad individual y etiquetas AI Search
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "inherit", label: "Visible" },
                        { id: "hidden_from_guests", label: "Oculta" },
                        { id: "password_protected", label: "Con clave" },
                      ] as Array<{ id: MediaPrivacyLevel; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => commitPatch({ privacyLevel: opt.id })}
                        className={`cursor-pointer rounded-xl border px-2 py-1.5 text-[11px] font-medium ${
                          (draft.privacyLevel ?? "inherit") === opt.id
                            ? "hl-p2"
                            : "border-stone-200 bg-white text-stone-700"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {draft.privacyLevel === "password_protected" && (
                    <input
                      type="text"
                      maxLength={64}
                      placeholder="Contraseña solo para esta foto"
                      value={draft.itemPassword ?? ""}
                      onChange={(e) =>
                        commitPatch({ itemPassword: e.target.value || null })
                      }
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 font-mono text-xs text-stone-900"
                    />
                  )}

                  <label className="block text-[11px] text-stone-600">
                    <span>
                      Etiquetas de búsqueda inteligente (separadas por coma)
                    </span>
                    <input
                      type="text"
                      placeholder="atardecer, retrato, costa, boda"
                      value={aiTagsInput}
                      onChange={(e) => setAiTagsInput(e.target.value)}
                      onBlur={() => {
                        const tags = aiTagsInput
                          .split(",")
                          .map((t) => t.trim())
                          .filter((t) => t.length > 0)
                          .slice(0, 12);
                        commitPatch({ aiTags: tags });
                      }}
                      className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-900"
                    />
                  </label>
                </div>
              )}

              {isVisualMedia && (
                <div className="rounded-2xl border border-[var(--hairline)] bg-stone-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-600">
                      Enlace a Pixabay / resellers
                    </p>
                    <span className="hl-p3 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider">
                      Coming soon
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-500">
                    Enlaza esta foto individual directamente a su página de
                    venta o descarga en Pixabay u otros bancos.
                  </p>

                  <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                    <select
                      value={resellerPlatform}
                      onChange={(e) =>
                        setResellerPlatform(e.target.value as ResellerPlatform)
                      }
                      className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900"
                    >
                      {RESELLER_PLATFORM_CATALOG.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="url"
                      placeholder="https://pixabay.com/photos/..."
                      value={resellerUrlInput}
                      onChange={(e) => setResellerUrlInput(e.target.value)}
                      className="flex-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900 outline-none focus:border-stone-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = resellerUrlInput.trim();
                        if (!trimmed) return;
                        try {
                          new URL(trimmed);
                        } catch {
                          setResellerError(
                            "Introduce una URL válida (https://...)",
                          );
                          return;
                        }
                        const nextLink: GalleryResellerLink = {
                          platform: resellerPlatform,
                          url: trimmed,
                          comingSoon: true,
                        };
                        commitPatch({
                          resellerLinks: [
                            ...(draft.resellerLinks ?? []),
                            nextLink,
                          ],
                        });
                        setResellerUrlInput("");
                        setResellerError(null);
                      }}
                      className="hl-p2 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold"
                    >
                      Añadir
                    </button>
                  </div>

                  {resellerError && (
                    <p className="mt-1.5 text-[11px] text-red-600">
                      {resellerError}
                    </p>
                  )}

                  {(draft.resellerLinks ?? []).length > 0 && (
                    <ul className="mt-2.5 space-y-1.5">
                      {(draft.resellerLinks ?? []).map((link, idx) => (
                        <li
                          key={`${link.platform}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-[11px]"
                        >
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-w-0 items-center gap-1 truncate text-stone-800 hover:underline"
                          >
                            <strong className="uppercase">
                              {link.platform}
                            </strong>
                            <span className="truncate opacity-75">
                              {link.url}
                            </span>
                            <ExternalLink
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              commitPatch({
                                resellerLinks: (
                                  draft.resellerLinks ?? []
                                ).filter((_, i) => i !== idx),
                              })
                            }
                            aria-label="Quitar enlace"
                            className="cursor-pointer text-stone-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end border-t border-[var(--hairline)] pt-4">
        <button
          type="button"
          onClick={handleDone}
          className="cursor-pointer rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
        >
          Listo
        </button>
      </div>
    </div>
  );
}
