"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  DEFAULT_MEDIA_PRESENTATION,
  RESELLER_PLATFORM_CATALOG,
  formatCurrencyCents,
  formatGearLabel,
  type BorderRadius,
  type GalleryProtectionConfig,
  type MarketplaceListing,
  type MediaAsset,
  type MediaPresentation,
} from "@potoalbum/album-schema";
import {
  ArrowUpDown,
  Check,
  ExternalLink,
  Lock,
  Pencil,
  SlidersHorizontal,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ProtectedMediaLayer } from "@/features/galleries/ProtectedMediaLayer";
import { CardActionMenu } from "@/features/trips/CardActionMenu";
import { MediaFrame } from "@/features/trips/MediaFrame";

const SORTABLE_TRANSITION = {
  duration: 260,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
};

interface SortableGalleryItemProps {
  asset: MediaAsset;
  index: number;
  spanClass: string;
  aspectClass: string;
  defaultBorderRadius: BorderRadius;
  galleryShowCaptions: boolean;
  showPhotoGearBadges?: boolean;
  saleListingsById?: Map<string, MarketplaceListing>;
  isDarkTheme?: boolean;
  captionColorHex?: string;
  canEdit: boolean;
  isAnyDragging: boolean;
  isSelected: boolean;
  hasAnySelection: boolean;
  onOpen: () => void;
  onToggleSelect: (shiftKey: boolean) => void;
  onToggleFillVertically: () => void;
  onDevelop?: () => void;
  onEdit: () => void;
  onEditNoteText?: () => void;
  onShowTechnicalDetails: () => void;
  onDelete?: () => void;
  protection?: GalleryProtectionConfig | null;
}

export function SortableGalleryItem({
  asset,
  index,
  spanClass,
  aspectClass,
  defaultBorderRadius,
  galleryShowCaptions,
  showPhotoGearBadges = false,
  saleListingsById,
  isDarkTheme = false,
  captionColorHex,
  canEdit,
  isAnyDragging,
  isSelected,
  hasAnySelection,
  onOpen,
  onToggleSelect,
  onToggleFillVertically,
  onDevelop,
  onEdit,
  onEditNoteText,
  onShowTechnicalDetails,
  onDelete,
  protection,
}: SortableGalleryItemProps) {
  const [photoUnlocked, setPhotoUnlocked] = useState(false);
  const [photoPin, setPhotoPin] = useState("");
  const [photoPinError, setPhotoPinError] = useState(false);
  const presentation: MediaPresentation =
    asset.presentation ?? DEFAULT_MEDIA_PRESENTATION;
  const fillVertically = presentation.fillVertically ?? false;
  const isVisualMedia = asset.mimeType !== "text/markdown";
  const shouldShowCaption =
    galleryShowCaptions && (presentation.showCaption ?? true);
  const frameRendersCaption =
    presentation.frameStyle === "polaroid_white" ||
    presentation.frameStyle === "gallery_black" ||
    presentation.frameStyle === "retro_slide";

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    overIndex,
  } = useSortable({
    id: asset.id,
    disabled: !canEdit || hasAnySelection,
    transition: SORTABLE_TRANSITION,
  });

  const displaySlotNumber =
    isDragging && overIndex >= 0 ? overIndex + 1 : index + 1;

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  const isItemLockedForGuest = Boolean(
    !canEdit &&
      !photoUnlocked &&
      presentation.privacyLevel === "password_protected" &&
      presentation.itemPassword &&
      presentation.itemPassword.trim().length > 0,
  );

  const handleUnlockPhoto = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (photoPin.trim() === (presentation.itemPassword ?? "").trim()) {
      setPhotoUnlocked(true);
      setPhotoPinError(false);
    } else {
      setPhotoPinError(true);
    }
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      {...(canEdit && !hasAnySelection ? attributes : {})}
      {...(canEdit && !hasAnySelection ? listeners : {})}
      className={`group relative flex flex-col ${spanClass} ${
        fillVertically ? "h-full" : ""
      } ${
        canEdit && !hasAnySelection
          ? "touch-manipulation cursor-grab active:cursor-grabbing"
          : ""
      } ${
        isSelected && !isDragging
          ? isDarkTheme
            ? "rounded-2xl ring-2 ring-stone-100 ring-offset-4 ring-offset-stone-900"
            : "rounded-2xl ring-2 ring-stone-900 ring-offset-4 ring-offset-[var(--canvas)]"
          : ""
      }`}
    >
      <div
        className={`relative ${fillVertically ? "flex flex-1 flex-col" : ""} ${
          isDragging ? "rounded-2xl border-2 border-dashed border-stone-400 bg-stone-200/45" : ""
        }`}
      >
        <div
          className={`${fillVertically ? "flex flex-1 flex-col" : ""} ${
            isDragging ? "pointer-events-none opacity-20" : ""
          }`}
        >
          {isItemLockedForGuest ? (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5 text-center">
              <Lock className="h-5 w-5 text-stone-500" aria-hidden="true" />
              <p className="mt-2 text-xs font-semibold text-stone-900">
                Fotografía protegida con clave
              </p>
              <form
                onSubmit={handleUnlockPhoto}
                onClick={(e) => e.stopPropagation()}
                className="mt-3 flex w-full max-w-[220px] flex-col gap-2"
              >
                <input
                  type="password"
                  placeholder="Contraseña"
                  value={photoPin}
                  onChange={(e) => {
                    setPhotoPin(e.target.value);
                    setPhotoPinError(false);
                  }}
                  className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-1.5 text-center text-xs text-stone-900"
                />
                {photoPinError && (
                  <span className="text-[10px] text-red-600">
                    Clave incorrecta
                  </span>
                )}
                <button
                  type="submit"
                  className="hl-p2 cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-semibold"
                >
                  Desbloquear
                </button>
              </form>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                if (hasAnySelection) {
                  e.preventDefault();
                  onToggleSelect(e.shiftKey);
                  return;
                }
                onOpen();
              }}
              className={`block w-full cursor-pointer text-left transition-transform duration-300 ease-out hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stone-900 ${
                fillVertically ? "flex flex-1 flex-col" : ""
              }`}
            >
              <ProtectedMediaLayer
                protection={protection}
                enforce={isVisualMedia && Boolean(protection)}
                className={fillVertically ? "flex flex-1 flex-col" : ""}
              >
                <MediaFrame
                  asset={asset}
                  index={index}
                  defaultBorderRadius={defaultBorderRadius}
                  aspectClassName={aspectClass}
                  isLcpCandidate={index === 0}
                  showCaption={galleryShowCaptions}
                />
              </ProtectedMediaLayer>
            </button>
          )}
        </div>

        {/* Live slot insertion cue shown right inside the gap while dragging */}
        {isDragging && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <span className="rounded-full bg-stone-900/85 px-3 py-1 text-[11px] font-medium text-stone-50 shadow-sm">
              Posición #{displaySlotNumber}
            </span>
          </div>
        )}

        {/* Top-left multi-select circle (owner only; shows on hover or when any item is selected) */}
        {canEdit && !isAnyDragging && (
          <button
            type="button"
            aria-label={
              isSelected ? "Quitar de la selección" : "Seleccionar recuerdo"
            }
            aria-pressed={isSelected}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(e.shiftKey);
            }}
            className={`absolute left-3 top-3 z-20 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border shadow-md backdrop-blur-md transition-all duration-150 ${
              isSelected
                ? "border-stone-900 bg-stone-900 text-stone-50 opacity-100"
                : hasAnySelection
                  ? "border-stone-300 bg-white/95 text-transparent opacity-100 hover:border-stone-900"
                  : "border-stone-300 bg-white/90 text-transparent opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:border-stone-900"
            }`}
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        {/* Top-right hover hamburger menu (☰): Detalles técnicos + Eliminar foto */}
        {!isAnyDragging && !hasAnySelection && (
          <CardActionMenu
            canDelete={canEdit}
            onShowTechnicalDetails={onShowTechnicalDetails}
            onDelete={onDelete}
          />
        )}

        {/* Bottom-left hover quick controls (owner only) */}
        {canEdit && !isAnyDragging && !hasAnySelection && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center gap-1.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-within:opacity-100"
          >
            {isVisualMedia && onDevelop && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDevelop();
                }}
                className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-full bg-stone-900/92 px-3 py-1.5 text-[11px] font-medium text-stone-50 shadow-md backdrop-blur-md transition-colors hover:bg-stone-950"
              >
                <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                <span>Revelar</span>
              </button>
            )}

            {isVisualMedia && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFillVertically();
                }}
                className={`pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium shadow-md backdrop-blur-md transition-colors ${
                  fillVertically
                    ? "bg-stone-900 text-stone-50"
                    : "bg-white/92 text-stone-800 hover:bg-stone-900 hover:text-stone-50"
                }`}
              >
                <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                <span>
                  {fillVertically ? "Fill vertically ✓" : "Fill vertically"}
                </span>
              </button>
            )}

            {!isVisualMedia && onEditNoteText && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditNoteText();
                }}
                className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-full bg-stone-900 px-3 py-1.5 text-[11px] font-medium text-stone-50 shadow-md backdrop-blur-md transition-colors hover:bg-stone-800"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                <span>Editar texto</span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/92 px-3 py-1.5 text-[11px] font-medium text-stone-800 shadow-md backdrop-blur-md transition-colors hover:bg-stone-900 hover:text-stone-50"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>{isVisualMedia ? "Marco" : "Marco y estilo"}</span>
            </button>
          </div>
        )}
      </div>

      {shouldShowCaption &&
        !frameRendersCaption &&
        !isDragging &&
        (asset.mimeType !== "text/markdown" || asset.caption) && (
          <div className="mt-3 flex items-baseline justify-between gap-3 px-0.5">
            <p
              style={captionColorHex ? { color: captionColorHex } : undefined}
              className={`truncate text-sm ${
                captionColorHex
                  ? ""
                  : isDarkTheme
                    ? "text-stone-200"
                    : "text-stone-800"
              }`}
            >
              {asset.caption ?? asset.alt}
            </p>
            {asset.locationLabel && (
              <span
                style={
                  captionColorHex
                    ? { color: captionColorHex, opacity: 0.7 }
                    : undefined
                }
                className={`shrink-0 text-xs ${
                  captionColorHex ? "" : "text-stone-400"
                }`}
              >
                {asset.locationLabel}
              </span>
            )}
          </div>
        )}

      {/* Optional discreet gear badges per photo (clickable to /market/[id] when for sale) */}
      {showPhotoGearBadges &&
        !isDragging &&
        asset.gearItems &&
        asset.gearItems.length > 0 && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="mt-2 flex flex-wrap items-center gap-1.5 px-0.5"
          >
            {asset.gearItems.map((gear) => {
              const liveListing = saleListingsById?.get(gear.id);
              const isForSale = Boolean(
                liveListing?.forSale || gear.sale?.forSale,
              );
              const priceCents =
                liveListing?.priceCents ?? gear.sale?.priceCents;
              const currency =
                liveListing?.currency ?? gear.sale?.currency ?? "EUR";
              const status = liveListing?.status ?? gear.sale?.status;

              if (isForSale && priceCents) {
                return (
                  <Link
                    key={gear.id}
                    href={`/market/${gear.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition-colors ${
                      isDarkTheme
                        ? "border-white/25 bg-white/10 text-white hover:bg-white hover:text-stone-950"
                        : "border-stone-900/20 bg-stone-900 text-stone-50 hover:bg-stone-800"
                    }`}
                  >
                    <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>{formatGearLabel(gear)}</span>
                    <span className="opacity-80">
                      ·{" "}
                      {status === "sold"
                        ? "Vendido"
                        : status === "reserved"
                          ? "Reservado"
                          : formatCurrencyCents(priceCents, currency)}
                    </span>
                  </Link>
                );
              }

              return (
                <span
                  key={gear.id}
                  style={
                    captionColorHex
                      ? { color: captionColorHex, opacity: 0.78 }
                      : undefined
                  }
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] ${
                    isDarkTheme
                      ? "border-white/15 bg-white/5"
                      : "border-black/10 bg-black/[0.03]"
                  }`}
                >
                  {formatGearLabel(gear)}
                </span>
              );
            })}
          </div>
        )}

      {/* Optional per-photo reseller links (Pixabay, Adobe Stock... — Coming soon) */}
      {!isDragging && (presentation.resellerLinks ?? []).length > 0 && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="mt-2 flex flex-wrap items-center gap-1.5 px-0.5"
        >
          {(presentation.resellerLinks ?? []).map((link, idx) => {
            const pInfo = RESELLER_PLATFORM_CATALOG.find(
              (p) => p.id === link.platform,
            );
            return (
              <a
                key={`${link.platform}-${idx}`}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition-opacity hover:opacity-85 ${
                  isDarkTheme
                    ? "border-white/25 bg-white/10 text-white"
                    : "border-stone-300 bg-white text-stone-800"
                }`}
              >
                <span>{link.label || pInfo?.label || link.platform}</span>
                <span className="opacity-70">· Coming soon</span>
                <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
              </a>
            );
          })}
        </div>
      )}
    </li>
  );
}
