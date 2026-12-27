"use client";

import {
  DEFAULT_MEDIA_PRESENTATION,
  GEAR_CATEGORY_LABELS,
  RESELLER_PLATFORM_CATALOG,
  formatGearLabel,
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
  type ResellerPlatform,
  type TripLayoutMode,
} from "@potoalbum/album-schema";
import {
  Camera,
  Check,
  ExternalLink,
  Loader2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { MediaFrame } from "@/features/trips/MediaFrame";

interface MediaStyleEditorProps {
  asset: MediaAsset;
  assetIndex: number;
  layoutMode: TripLayoutMode;
  defaultBorderRadius: BorderRadius;
  galleryShowCaptions: boolean;
  saving: boolean;
  ownerGearKit?: GearItem[];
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

export function MediaStyleEditor({
  asset,
  assetIndex,
  layoutMode,
  defaultBorderRadius,
  galleryShowCaptions,
  saving,
  ownerGearKit = [],
  onUpdatePresentation,
  onUpdateExif,
  onUpdateGearItems,
  onUpdateMetadata,
  onClose,
}: MediaStyleEditorProps) {
  const persisted = asset.presentation ?? DEFAULT_MEDIA_PRESENTATION;
  // Local draft keeps drag-pan and slider zoom 60fps silky smooth before persisting on pointer/slider release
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

  const isVisualMedia = asset.mimeType !== "text/markdown";

  const commitPatch = (partial: Partial<MediaPresentation>) => {
    const next = { ...draftRef.current, ...partial };
    setDraft(next);
    onUpdatePresentation(next);
  };

  const updateLocalOnly = (partial: Partial<MediaPresentation>) => {
    setDraft((prev) => ({ ...prev, ...partial }));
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

  // Match preview container aspect ratio to the item's actual gallery geometry
  const previewAspectClass = draft.fullWidth
    ? "aspect-[16/9]"
    : draft.fillVertically
      ? "aspect-[3/4]"
      : isVisualMedia && asset.height > asset.width * 1.05
        ? "aspect-[3/4]"
        : "aspect-[4/3]";

  const previewMaxWidthClass =
    draft.fillVertically || (isVisualMedia && asset.height > asset.width * 1.05)
      ? "max-w-xs"
      : "max-w-md";

  const previewAsset: MediaAsset = {
    ...asset,
    caption: captionDraft.trim() || undefined,
    locationLabel: locationDraft.trim() || undefined,
    // Keep preview inside the modal using explicit aspect box (not unconstrained h-full)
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

  const assignedGear = asset.gearItems ?? [];
  const assignedGearIds = new Set(assignedGear.map((item) => item.id));

  const handleToggleGearItem = (item: GearItem) => {
    if (!onUpdateGearItems) return;
    const isAlreadyAssigned = assignedGearIds.has(item.id);
    const nextGear = isAlreadyAssigned
      ? assignedGear.filter((existing) => existing.id !== item.id)
      : [...assignedGear, item];
    onUpdateGearItems(nextGear);

    // Helpful autofill for EXIF stamp when assigning a camera from the user's kit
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

  return (
    <div className="space-y-6">
      {/* Live interactive preview + integrated pan/zoom controls */}
      <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
          <span className="inline-flex items-center gap-1.5 uppercase tracking-[0.14em]">
            {isVisualMedia && <Move className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>
              {isVisualMedia
                ? "Arrastra la imagen para encuadrar"
                : "Vista previa en vivo"}
            </span>
          </span>
          {saving && (
            <span className="inline-flex items-center gap-1">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              <span>Guardando…</span>
            </span>
          )}
        </div>

        <div data-preserve-palette="true" className={`mx-auto ${previewMaxWidthClass}`}>
          <MediaFrame
            asset={previewAsset}
            index={assetIndex}
            defaultBorderRadius={defaultBorderRadius}
            aspectClassName={previewAspectClass}
            isLcpCandidate={false}
            showCaption={galleryShowCaptions}
            isCropping={isVisualMedia}
            onCropPointerDown={handlePreviewPointerDown}
            onCropPointerMove={handlePreviewPointerMove}
            onCropPointerUp={handlePreviewPointerUp}
          />
        </div>

        {/* Integrated Zoom & Focal Framing bar directly beneath preview */}
        {isVisualMedia && (
          <div className="mx-auto mt-4 flex max-w-lg flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--hairline)] bg-white px-4 py-2.5 text-xs shadow-2xs">
            <div className="flex flex-1 items-center gap-2">
              <span className="text-[11px] font-medium text-stone-500">
                Zoom
              </span>
              <button
                type="button"
                onClick={() => commitPatch({ zoom: clampZoom(zoom - 0.15) })}
                aria-label="Reducir zoom"
                className="cursor-pointer rounded-full p-1 text-stone-600 hover:bg-stone-100 hover:text-stone-950"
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
                onPointerUp={() => onUpdatePresentation(draftRef.current)}
                onKeyUp={() => onUpdatePresentation(draftRef.current)}
                aria-label="Nivel de zoom"
                className="min-w-[96px] flex-1 cursor-pointer accent-stone-900"
              />

              <button
                type="button"
                onClick={() => commitPatch({ zoom: clampZoom(zoom + 0.15) })}
                aria-label="Aumentar zoom"
                className="cursor-pointer rounded-full p-1 text-stone-600 hover:bg-stone-100 hover:text-stone-950"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <span className="min-w-[2.8rem] text-right font-mono text-[11px] font-medium text-stone-800">
                {zoom.toFixed(2)}×
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="hidden font-mono text-[10px] text-stone-400 sm:inline">
                {isPanning ? "Moviendo" : `${focalX}% · ${focalY}%`}
              </span>
              <button
                type="button"
                onClick={() =>
                  commitPatch({ focalX: 50, focalY: 50, zoom: 1 })
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-[11px] font-medium text-stone-700 transition-colors hover:border-stone-400 hover:bg-white hover:text-stone-950"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Centrar</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Controls grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Column 1: Title/Location, Layout, Fill vertically & Margin */}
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
                onChange={(e) => commitPatch({ fullWidth: e.target.checked })}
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
                    Desactivado globalmente en Opciones avanzadas de la galería.
                  </p>
                )}
              </div>
              <input
                type="checkbox"
                checked={draft.showCaption ?? true}
                onChange={(e) => commitPatch({ showCaption: e.target.checked })}
                className="h-4 w-4 accent-stone-900"
              />
            </label>

            {layoutMode === "bento" && !draft.fullWidth && (
              <div className="mt-2.5">
                <p className="text-[11px] text-stone-500">Proporción Bento</p>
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
        </div>

        {/* Column 2: Retro Frames, Borders & EXIF Stamp */}
        <div className="space-y-4">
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

          {/* Granular per-photo privacy & AI Search tags */}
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
                <span>Etiquetas de búsqueda inteligente (separadas por coma)</span>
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

          {/* Per-photo reseller links (Pixabay, Adobe Stock, etc. — Coming soon) */}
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
                Enlaza esta foto individual directamente a su página de venta o
                descarga en Pixabay u otros bancos.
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
                      setResellerError("Introduce una URL válida (https://...)");
                      return;
                    }
                    const nextLink: GalleryResellerLink = {
                      platform: resellerPlatform,
                      url: trimmed,
                      comingSoon: true,
                    };
                    commitPatch({
                      resellerLinks: [...(draft.resellerLinks ?? []), nextLink],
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
                <p className="mt-1.5 text-[11px] text-red-600">{resellerError}</p>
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
                        <strong className="uppercase">{link.platform}</strong>
                        <span className="truncate opacity-75">{link.url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          commitPatch({
                            resellerLinks: (draft.resellerLinks ?? []).filter(
                              (_, i) => i !== idx,
                            ),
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
