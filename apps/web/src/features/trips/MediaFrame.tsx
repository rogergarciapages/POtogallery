"use client";

import {
  DEFAULT_MEDIA_PRESENTATION,
  formatGearLabel,
  type BorderRadius,
  type MediaAsset,
  type MediaPresentation,
} from "@potoalbum/album-schema";
import { Play } from "lucide-react";
import { useId, type PointerEvent as ReactPointerEvent } from "react";
import { NoteCard } from "@/features/trips/NoteCard";
import { PhotoGradeFilterDefs } from "@/features/trips/PhotoGradeFilterDefs";
import {
  buildMediaTransform,
  getAspectCropClass,
  getPhotoGradeVisuals,
} from "@/features/trips/photo-grade";

interface MediaFrameProps {
  asset: MediaAsset;
  index: number;
  defaultBorderRadius: BorderRadius;
  aspectClassName: string;
  isLcpCandidate: boolean;
  showCaption?: boolean;
  isCropping?: boolean;
  bypassGrade?: boolean;
  onCropPointerDown?: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onCropPointerMove?: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onCropPointerUp?: (event: ReactPointerEvent<HTMLDivElement>) => void;
}

export function formatExifStamp(asset: MediaAsset): string {
  const parts: string[] = [];
  const exif = asset.exif;
  const gear = asset.gearItems ?? [];

  const camera = [exif?.cameraMake, exif?.cameraModel]
    .filter(Boolean)
    .join(" ")
    .trim();
  const gearCamera = gear.find((item) => item.category === "camera");
  const gearLens = gear.find((item) => item.category === "lens");
  const gearFilm = gear.find((item) => item.category === "film");
  const gearFilter = gear.find((item) => item.category === "filter");

  if (camera) {
    parts.push(camera);
  } else if (gearCamera) {
    parts.push(formatGearLabel(gearCamera));
  }
  if (gearLens) parts.push(formatGearLabel(gearLens));
  if (gearFilm) parts.push(formatGearLabel(gearFilm));
  if (gearFilter) parts.push(formatGearLabel(gearFilter));
  if (exif?.focalLengthMm) parts.push(`${exif.focalLengthMm}mm`);
  if (exif?.apertureFNumber) parts.push(`f/${exif.apertureFNumber}`);
  if (exif?.shutterSpeed) parts.push(exif.shutterSpeed);
  if (exif?.iso) parts.push(`ISO ${exif.iso}`);

  const dateStr = new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(new Date(asset.capturedAt))
    .toUpperCase();

  if (parts.length === 0) {
    parts.push(`${asset.width}×${asset.height}`);
  }
  parts.push(dateStr);

  return parts.join(" · ");
}

function getMarginClass(margin: MediaPresentation["margin"]): string {
  switch (margin) {
    case "sm":
      return "p-2 sm:p-3";
    case "md":
      return "p-4 sm:p-6";
    case "lg":
      return "p-6 sm:p-10";
    default:
      return "";
  }
}

function getRadiusClass(radius: BorderRadius): string {
  switch (radius) {
    case "none":
      return "rounded-none";
    case "subtle":
      return "rounded-lg";
    default:
      return "rounded-2xl";
  }
}

function getBorderClasses(presentation: MediaPresentation): string {
  if (presentation.borderWidth === "none") return "";

  const styleClass =
    presentation.borderStyle === "dashed"
      ? "border-dashed"
      : presentation.borderStyle === "double"
        ? "border-double"
        : "border-solid";

  const widthClass =
    presentation.borderStyle === "double"
      ? presentation.borderWidth === "medium"
        ? "border-[6px]"
        : "border-4"
      : presentation.borderWidth === "medium"
        ? "border-[3px]"
        : "border";

  return `${widthClass} ${styleClass} border-stone-800/80`;
}

function FilmSprockets({ tone }: { tone: "kodak" | "fuji" }) {
  const holeColor =
    tone === "kodak"
      ? "bg-[#2c251e] border-[#3d3328]"
      : "bg-[#1c2821] border-[#2a3b31]";
  return (
    <div
      aria-hidden="true"
      className="flex shrink-0 items-center justify-between gap-1.5 px-1 py-1"
    >
      {Array.from({ length: 12 }).map((_, i) => (
        <span
          key={i}
          className={`h-2 w-3 rounded-[2px] border ${holeColor} sm:h-2.5 sm:w-3.5`}
        />
      ))}
    </div>
  );
}

function MediaElement({
  asset,
  presentation,
  isLcpCandidate,
  isCropping,
  bypassGrade,
  onCropPointerDown,
  onCropPointerMove,
  onCropPointerUp,
}: {
  asset: MediaAsset;
  presentation: MediaPresentation;
  isLcpCandidate: boolean;
  isCropping: boolean;
  bypassGrade: boolean;
  onCropPointerDown?: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onCropPointerMove?: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onCropPointerUp?: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const reactId = useId();
  const filterId = `gp-grade-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  if (asset.mimeType === "text/markdown" && asset.noteContent) {
    return <NoteCard note={asset.noteContent} />;
  }

  const focalX = presentation.focalX ?? 50;
  const focalY = presentation.focalY ?? 50;
  const zoom = presentation.zoom ?? 1;
  const adjustments = presentation.adjustments;
  const grade = getPhotoGradeVisuals(adjustments, filterId, bypassGrade);
  const transformValue = buildMediaTransform(
    zoom,
    bypassGrade ? undefined : adjustments,
  );
  const hasCustomCrop =
    focalX !== 50 || focalY !== 50 || Boolean(transformValue);

  const mediaStyle = {
    objectPosition: `${focalX}% ${focalY}%`,
    transformOrigin: `${focalX}% ${focalY}%`,
    transform: transformValue,
    filter: grade.filterCss,
  };

  const isVideo = asset.mimeType.startsWith("video/");

  if (isVideo) {
    return (
      <div
        onPointerDown={isCropping ? onCropPointerDown : undefined}
        onPointerMove={isCropping ? onCropPointerMove : undefined}
        onPointerUp={isCropping ? onCropPointerUp : undefined}
        onPointerCancel={isCropping ? onCropPointerUp : undefined}
        className={`relative h-full w-full overflow-hidden bg-stone-900 ${
          isCropping ? "touch-none cursor-move select-none" : ""
        }`}
      >
        <PhotoGradeFilterDefs
          filterId={filterId}
          adjustments={adjustments}
          bypass={bypassGrade}
        />
        <video
          src={asset.previewUrl}
          muted
          playsInline
          preload="metadata"
          style={mediaStyle}
          className="h-full w-full object-cover"
        />
        {grade.vignetteStyle && (
          <div
            aria-hidden="true"
            style={grade.vignetteStyle}
            className="pointer-events-none absolute inset-0"
          />
        )}
        <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-stone-950/75 px-2.5 py-1 text-[11px] font-medium text-stone-100 backdrop-blur-xs">
          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
          <span>Vídeo</span>
        </span>
      </div>
    );
  }

  return (
    <div
      onPointerDown={isCropping ? onCropPointerDown : undefined}
      onPointerMove={isCropping ? onCropPointerMove : undefined}
      onPointerUp={isCropping ? onCropPointerUp : undefined}
      onPointerCancel={isCropping ? onCropPointerUp : undefined}
      className={`relative h-full w-full overflow-hidden ${
        isCropping ? "touch-none cursor-move select-none" : ""
      }`}
    >
      <PhotoGradeFilterDefs
        filterId={filterId}
        adjustments={adjustments}
        bypass={bypassGrade}
      />
      <img
        src={asset.previewUrl}
        alt={asset.alt}
        width={asset.width}
        height={asset.height}
        draggable={false}
        fetchPriority={isLcpCandidate ? "high" : undefined}
        loading={isLcpCandidate ? undefined : "lazy"}
        decoding="async"
        style={mediaStyle}
        className={`h-full w-full object-cover ${
          isCropping
            ? "pointer-events-none"
            : hasCustomCrop
              ? "transition-transform duration-300 ease-out"
              : "transition-transform duration-500 ease-out group-hover:scale-[1.02]"
        }`}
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
      {isCropping && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 border-2 border-white/80 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.35)]"
        >
          <div className="grid h-full w-full grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <span key={idx} className="border border-white/20" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function MediaFrame({
  asset,
  index,
  defaultBorderRadius,
  aspectClassName,
  isLcpCandidate,
  showCaption = true,
  isCropping = false,
  bypassGrade = false,
  onCropPointerDown,
  onCropPointerMove,
  onCropPointerUp,
}: MediaFrameProps) {
  const presentation = asset.presentation ?? DEFAULT_MEDIA_PRESENTATION;
  const fillVertically = presentation.fillVertically ?? false;
  const shouldShowCaption =
    showCaption && (presentation.showCaption ?? true);
  const marginClass = getMarginClass(presentation.margin);
  const borderClass = getBorderClasses(presentation);
  const radiusClass = getRadiusClass(defaultBorderRadius);
  const exifStamp = presentation.stampExifOnFrame ? formatExifStamp(asset) : null;
  const frameCode = String(index + 1).padStart(2, "0");

  // Respect per-photo aspectCrop when not filling vertically
  const aspectCropOverride = getAspectCropClass(
    presentation.adjustments?.aspectCrop,
    asset.width,
    asset.height,
  );
  const effectiveAspectClass = aspectCropOverride ?? aspectClassName;

  // When fillVertically is ON, drop fixed aspect box and stretch to fill the grid row height
  const viewportBoxClass = fillVertically
    ? "flex-1 min-h-[240px] h-full"
    : effectiveAspectClass;

  const wrapperHeightClass = fillVertically ? "flex h-full flex-col" : "";

  const mediaProps = {
    asset,
    presentation,
    isLcpCandidate,
    isCropping,
    bypassGrade,
    onCropPointerDown,
    onCropPointerMove,
    onCropPointerUp,
  };

  // 1. Film Kodak 35mm retro frame
  if (presentation.frameStyle === "kodak_film") {
    return (
      <div className={`${marginClass} ${wrapperHeightClass}`}>
        <div
          className={`flex flex-1 flex-col overflow-hidden rounded-sm bg-[#16120e] px-2.5 py-1.5 text-[#f0b44b] shadow-md ${borderClass}`}
        >
          <div className="flex shrink-0 items-center justify-between px-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#f0b44b]/85">
            <span>KODAK PORTRA 400</span>
            <span>▷ {frameCode}A</span>
          </div>
          <FilmSprockets tone="kodak" />
          <div className={`w-full overflow-hidden bg-black ${viewportBoxClass}`}>
            <MediaElement {...mediaProps} />
          </div>
          <FilmSprockets tone="kodak" />
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-1 pt-0.5 font-mono text-[9px] tracking-[0.12em] text-[#f0b44b]/80">
            <span>5069 · SAFETY FILM</span>
            {exifStamp ? (
              <span className="truncate text-[#ffd27d]">{exifStamp}</span>
            ) : (
              <span>{frameCode}</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. Film Fuji 35mm retro frame
  if (presentation.frameStyle === "fuji_film") {
    return (
      <div className={`${marginClass} ${wrapperHeightClass}`}>
        <div
          className={`flex flex-1 flex-col overflow-hidden rounded-sm bg-[#0f1612] px-2.5 py-1.5 text-[#66d99a] shadow-md ${borderClass}`}
        >
          <div className="flex shrink-0 items-center justify-between px-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#66d99a]/85">
            <span>FUJIFILM SUPERIA 400</span>
            <span>CH · {frameCode}</span>
          </div>
          <FilmSprockets tone="fuji" />
          <div className={`w-full overflow-hidden bg-black ${viewportBoxClass}`}>
            <MediaElement {...mediaProps} />
          </div>
          <FilmSprockets tone="fuji" />
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-1 pt-0.5 font-mono text-[9px] tracking-[0.12em] text-[#66d99a]/80">
            <span>FUJI RVP · JAPAN</span>
            {exifStamp ? (
              <span className="truncate text-[#9bf0c0]">{exifStamp}</span>
            ) : (
              <span>▷ {frameCode}</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. Vintage 35mm Slide Mount (Diapositiva retro)
  if (presentation.frameStyle === "retro_slide") {
    return (
      <div className={`${marginClass} ${wrapperHeightClass}`}>
        <div
          className={`flex flex-1 flex-col rounded-md border border-[#d6cfc0] bg-[#efeae0] p-3.5 shadow-md sm:p-5 ${borderClass}`}
        >
          <div className="mb-2 flex shrink-0 items-center justify-between font-mono text-[9px] uppercase tracking-[0.16em] text-stone-500">
            <span>KODACHROME · SLIDE</span>
            <span className="rounded bg-stone-200/80 px-1.5 py-0.5 text-stone-700">
              #{frameCode}
            </span>
          </div>
          <div
            className={`w-full overflow-hidden rounded-[3px] bg-stone-900 ring-2 ring-stone-900/15 ${viewportBoxClass}`}
          >
            <MediaElement {...mediaProps} />
          </div>
          {(shouldShowCaption || exifStamp) && (
            <div className="mt-2.5 flex shrink-0 flex-wrap items-baseline justify-between gap-2 border-t border-stone-300/70 pt-2">
              {shouldShowCaption && (
                <span className="truncate text-xs font-medium text-stone-700">
                  {asset.caption ?? asset.alt}
                </span>
              )}
              {exifStamp && (
                <span className="truncate font-mono text-[10px] tracking-wide text-stone-500">
                  {exifStamp}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 4. White museum / Polaroid frame (Marco blanco)
  if (presentation.frameStyle === "polaroid_white") {
    return (
      <div className={`${marginClass} ${wrapperHeightClass}`}>
        <div
          className={`flex flex-1 flex-col rounded-sm bg-[#fdfcf9] p-3 pb-6 shadow-sm ring-1 ring-stone-200/90 sm:p-4 sm:pb-7 ${borderClass}`}
        >
          <div
            className={`w-full overflow-hidden bg-stone-100 ${viewportBoxClass}`}
          >
            <MediaElement {...mediaProps} />
          </div>
          {(shouldShowCaption || exifStamp) && (
            <div className="mt-3 flex shrink-0 flex-col gap-1 px-0.5">
              {shouldShowCaption && (
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-xs font-medium text-stone-800">
                    {asset.caption ?? asset.alt}
                  </span>
                  {asset.locationLabel && (
                    <span className="shrink-0 text-[11px] text-stone-400">
                      {asset.locationLabel}
                    </span>
                  )}
                </div>
              )}
              {exifStamp && (
                <span className="truncate font-mono text-[10px] tracking-wide text-stone-500">
                  {exifStamp}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 5. Black gallery frame (Marco negro)
  if (presentation.frameStyle === "gallery_black") {
    return (
      <div className={`${marginClass} ${wrapperHeightClass}`}>
        <div
          className={`flex flex-1 flex-col rounded-sm bg-[#151413] p-3 pb-6 text-stone-200 shadow-md ring-1 ring-stone-800 sm:p-4 sm:pb-7 ${borderClass}`}
        >
          <div className={`w-full overflow-hidden bg-black ${viewportBoxClass}`}>
            <MediaElement {...mediaProps} />
          </div>
          {(shouldShowCaption || exifStamp) && (
            <div className="mt-3 flex shrink-0 flex-col gap-1 px-0.5">
              {shouldShowCaption && (
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-xs font-medium text-stone-100">
                    {asset.caption ?? asset.alt}
                  </span>
                  {asset.locationLabel && (
                    <span className="shrink-0 text-[11px] text-stone-400">
                      {asset.locationLabel}
                    </span>
                  )}
                </div>
              )}
              {exifStamp && (
                <span className="truncate font-mono text-[10px] tracking-wide text-stone-400">
                  {exifStamp}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 6. Default frameless presentation (with optional vertical fill, margin, border, and EXIF strip)
  return (
    <div className={`${marginClass} ${wrapperHeightClass}`}>
      <div
        className={`w-full overflow-hidden bg-stone-200/60 ${radiusClass} ${borderClass} ${viewportBoxClass}`}
      >
        <MediaElement {...mediaProps} />
      </div>
      {exifStamp && (
        <p className="mt-2 shrink-0 truncate px-0.5 font-mono text-[10px] tracking-wide text-stone-500">
          {exifStamp}
        </p>
      )}
    </div>
  );
}
