"use client";

import type { Album, MediaAsset, Trip } from "@potoalbum/album-schema";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Maximize2,
  Rows3,
  X,
} from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

interface HeroGalleryPreviewProps {
  trip: Trip;
  album: Album;
}

type PreviewLayoutMode = "bento" | "mosaic";

interface GalleryFrameProps {
  asset: MediaAsset;
  index: number;
  onOpen: (index: number) => void;
  frameClassName?: string;
  imgClassName?: string;
  priority?: boolean;
  captionVariant?: "overlay" | "below";
}

function GalleryFrame({
  asset,
  index,
  onOpen,
  frameClassName = "",
  imgClassName = "",
  priority = false,
  captionVariant = "overlay",
}: GalleryFrameProps) {
  return (
    <figure className="h-full w-full">
      <button
        type="button"
        onClick={() => onOpen(index)}
        aria-label={`Abrir "${asset.caption ?? asset.alt}" a pantalla completa`}
        className={`group relative block h-full w-full cursor-pointer overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] text-left shadow-xs transition-shadow duration-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--hl-ring)] ${
          captionVariant === "below" ? "p-2" : ""
        }`}
      >
        <div
          className={`relative w-full overflow-hidden bg-[var(--surface-subtle)] ${
            captionVariant === "below" ? "rounded-xl" : "h-full"
          } ${frameClassName}`}
        >
          <img
            src={asset.previewUrl}
            alt={asset.alt}
            width={asset.width}
            height={asset.height}
            fetchPriority={priority ? "high" : undefined}
            loading={priority ? undefined : "lazy"}
            className={`h-full w-full object-cover transition-transform duration-500 ease-out motion-reduce:transition-none group-hover:scale-[1.02] ${imgClassName}`}
          />

          {captionVariant === "overlay" && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/65 via-black/25 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
              />
              <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-4 py-3.5 text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium drop-shadow-xs">
                    {asset.caption}
                  </p>
                  {asset.locationLabel && (
                    <p className="truncate text-[11px] text-white/80">
                      {asset.locationLabel}
                    </p>
                  )}
                </div>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm">
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </figcaption>
            </>
          )}

          {captionVariant === "below" && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              <Maximize2 className="h-3 w-3" />
            </span>
          )}
        </div>

        {captionVariant === "below" && (
          <figcaption className="mt-2.5 flex items-baseline justify-between gap-3 px-1.5 pb-1">
            <span className="truncate text-xs font-medium text-stone-900">
              {asset.caption}
            </span>
            {asset.locationLabel && (
              <span className="shrink-0 text-[11px] text-stone-500">
                {asset.locationLabel}
              </span>
            )}
          </figcaption>
        )}
      </button>
    </figure>
  );
}

/**
 * Serene, photography-first gallery preview showcasing all 12 curated photographs
 * in an editorial mix of Full-Width panoramas, Bento blocks, and Mosaic pairs,
 * plus an instant switch to natural-aspect Mosaic mode and a native <dialog> lightbox.
 */
export function HeroGalleryPreview({ trip, album }: HeroGalleryPreviewProps) {
  const assets = album.assets;
  const [layoutMode, setLayoutMode] = useState<PreviewLayoutMode>("bento");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  const activeAsset: MediaAsset | null =
    activeIndex !== null ? (assets[activeIndex] ?? null) : null;

  const openViewer = (index: number) => {
    setActiveIndex(index);
  };

  const closeViewer = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  const showPrev = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || assets.length === 0) return prev;
      return (prev - 1 + assets.length) % assets.length;
    });
  }, [assets.length]);

  const showNext = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || assets.length === 0) return prev;
      return (prev + 1) % assets.length;
    });
  }, [assets.length]);

  // Sync native <dialog> modal state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeIndex !== null) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [activeIndex]);

  // Progressive fallback for closedby="any" on browsers without native closedBy (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof window === "undefined") return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  // Keyboard arrow navigation inside open lightbox
  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        showPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        showNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, showNext, showPrev]);

  if (assets.length === 0) return null;

  return (
    <div className="mt-14 sm:mt-20">
      {/* Quiet gallery header + Bento / Mosaic switcher */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-[family-name:var(--font-serif)] text-2xl text-stone-900 sm:text-3xl">
            {trip.title}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {trip.destination} · {assets.length} fotografías · Pulsa cualquier
            imagen para abrir a pantalla completa
          </p>
        </div>

        <div
          role="group"
          aria-label="Cambiar composición de la galería"
          className="inline-flex items-center rounded-full border border-[var(--hairline)] bg-[var(--surface)] p-1 text-xs"
        >
          <button
            type="button"
            aria-pressed={layoutMode === "bento"}
            onClick={() => setLayoutMode("bento")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)] ${
              layoutMode === "bento"
                ? "hl-p2"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bento editorial</span>
          </button>
          <button
            type="button"
            aria-pressed={layoutMode === "mosaic"}
            onClick={() => setLayoutMode("mosaic")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)] ${
              layoutMode === "mosaic"
                ? "hl-p2"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Rows3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mosaico</span>
          </button>
        </div>
      </div>

      {layoutMode === "bento" ? (
        /* CURATED EDITORIAL BENTO: Full-width panoramas + Bento asymmetry + Mosaic closing pair */
        <div className="space-y-4 sm:space-y-5">
          {/* ROW 1: Full-Width Hero Opener (01 Vestrahorn · 16:9 wide color) */}
          {assets[0] && (
            <GalleryFrame
              asset={assets[0]}
              index={0}
              onOpen={openViewer}
              priority
              frameClassName="aspect-[16/9]"
              imgClassName="object-center"
            />
          )}

          {/* ROW 2: Nordic Bento Trio — 6 (Wide Kallur) + 3 (Tall Kirkjufell Ice) + 3 (Tall Faroe Cliffs) */}
          {assets[1] && assets[2] && assets[3] && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-12">
              <div className="sm:col-span-2 lg:col-span-6 lg:h-[400px]">
                <GalleryFrame
                  asset={assets[1]}
                  index={1}
                  onOpen={openViewer}
                  frameClassName="aspect-[16/10] lg:aspect-auto lg:h-full"
                  imgClassName="object-center"
                />
              </div>
              <div className="lg:col-span-3 lg:h-[400px]">
                <GalleryFrame
                  asset={assets[2]}
                  index={2}
                  onOpen={openViewer}
                  frameClassName="aspect-[3/4] lg:aspect-auto lg:h-full"
                  imgClassName="object-center"
                />
              </div>
              <div className="lg:col-span-3 lg:h-[400px]">
                <GalleryFrame
                  asset={assets[3]}
                  index={3}
                  onOpen={openViewer}
                  frameClassName="aspect-[3/4] lg:aspect-auto lg:h-full"
                  imgClassName="object-[50%_70%]"
                />
              </div>
            </div>
          )}

          {/* ROW 3: Full-Width Ultra-Panoramic XPan Bridge (05 Desert Post at Twilight · 3:1) */}
          {assets[4] && (
            <GalleryFrame
              asset={assets[4]}
              index={4}
              onOpen={openViewer}
              frameClassName="aspect-[16/9] sm:aspect-[21/8] lg:aspect-[3/1]"
              imgClassName="object-center"
            />
          )}

          {/* ROW 4: Monochrome Street Bento — 5 (Tall Bamboo Canopy) + 7 (Steam Portrait over Blinds + Rain Match) */}
          {assets[5] && assets[6] && assets[7] && assets[8] && (
            <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 lg:items-stretch">
              <div className="lg:col-span-5">
                <GalleryFrame
                  asset={assets[5]}
                  index={5}
                  onOpen={openViewer}
                  frameClassName="aspect-[2/3] lg:aspect-auto lg:h-full lg:min-h-[580px]"
                  imgClassName="object-center"
                />
              </div>

              <div className="flex flex-col gap-4 sm:gap-5 lg:col-span-7">
                <div className="flex-1">
                  <GalleryFrame
                    asset={assets[6]}
                    index={6}
                    onOpen={openViewer}
                    frameClassName="aspect-[16/10] lg:h-[340px]"
                    imgClassName="object-[50%_22%]"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                  <GalleryFrame
                    asset={assets[7]}
                    index={7}
                    onOpen={openViewer}
                    frameClassName="aspect-[3/2] lg:h-[225px]"
                    imgClassName="object-center"
                  />
                  <GalleryFrame
                    asset={assets[8]}
                    index={8}
                    onOpen={openViewer}
                    frameClassName="aspect-[3/2] lg:h-[225px]"
                    imgClassName="object-center"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ROW 5: Full-Width Street Cinema Panorama (10 Window Mannequins · 2.28:1) */}
          {assets[9] && (
            <GalleryFrame
              asset={assets[9]}
              index={9}
              onOpen={openViewer}
              frameClassName="aspect-[16/9] sm:aspect-[21/9]"
              imgClassName="object-center"
            />
          )}

          {/* ROW 6: Quiet Mosaic Duo Closer (11 Night Beetle + 12 Meadow Pole · matching 4:3 B&W) */}
          {assets[10] && assets[11] && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
              <GalleryFrame
                asset={assets[10]}
                index={10}
                onOpen={openViewer}
                captionVariant="below"
                frameClassName="aspect-[4/3]"
                imgClassName="object-center"
              />
              <GalleryFrame
                asset={assets[11]}
                index={11}
                onOpen={openViewer}
                captionVariant="below"
                frameClassName="aspect-[4/3]"
                imgClassName="object-center"
              />
            </div>
          )}
        </div>
      ) : (
        /* MOSAIC MODE: Natural-aspect multi-column masonry preserving every frame uncut */
        <div className="columns-1 gap-4 space-y-4 sm:columns-2 sm:gap-5 sm:space-y-5 lg:columns-3">
          {assets.map((asset, index) => (
            <div key={asset.id} className="break-inside-avoid">
              <GalleryFrame
                asset={asset}
                index={index}
                onOpen={openViewer}
                captionVariant="below"
                imgClassName="h-auto w-full object-contain"
              />
            </div>
          ))}
        </div>
      )}

      {/* Clean Full-Screen Native <dialog> Lightbox */}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        {...({ closedby: "any" } as Record<string, unknown>)}
        onClose={() => {
          if (dialogRef.current) {
            dialogRef.current.returnValue = "";
          }
          setActiveIndex(null);
        }}
        className="m-auto max-h-[94dvh] w-[min(96vw,1120px)] overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-2xl"
      >
        {activeAsset && (
          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-4 border-b border-[var(--hairline)] px-5 py-3.5">
              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="truncate font-[family-name:var(--font-serif)] text-lg text-stone-900 sm:text-xl"
                >
                  {activeAsset.caption ?? activeAsset.alt}
                </h2>
                <p className="text-xs text-stone-500">
                  {trip.title} · {activeAsset.locationLabel} ·{" "}
                  {(activeIndex ?? 0) + 1} / {assets.length}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={showPrev}
                  aria-label="Fotografía anterior"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--hairline)] text-stone-700 transition-colors hover:bg-[var(--surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={showNext}
                  aria-label="Fotografía siguiente"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--hairline)] text-stone-700 transition-colors hover:bg-[var(--surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={closeViewer}
                  aria-label="Cerrar visor a pantalla completa"
                  className="ml-1 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--hairline)] text-stone-700 transition-colors hover:bg-[var(--surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex max-h-[78dvh] items-center justify-center bg-black/95 p-4 sm:p-8">
              <img
                src={activeAsset.previewUrl}
                alt={activeAsset.alt}
                width={activeAsset.width}
                height={activeAsset.height}
                className="max-h-[70dvh] w-auto max-w-full rounded-xl object-contain"
              />
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
