"use client";

import type { Album, MediaAsset, Trip } from "@potoalbum/album-schema";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

interface HeroGalleryPreviewProps {
  trip: Trip;
  album: Album;
}

/**
 * Serene, gallery-first visual preview of a Trip & Album with zero technical overlays.
 * Clicking any photograph opens a clean full-screen native <dialog> lightbox.
 */
export function HeroGalleryPreview({ trip, album }: HeroGalleryPreviewProps) {
  const assets = album.assets;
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

  const primary = assets[0];
  const secondary = assets.slice(1, 4);

  if (!primary) return null;

  return (
    <div className="mt-16 sm:mt-20">
      {/* Quiet trip header above the photography — zero technical jargon */}
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
            {trip.title}
          </p>
          <p className="mt-0.5 text-xs text-stone-500">
            {trip.destination} · {album.title} · {assets.length} fotografías
          </p>
        </div>
        <p className="text-xs text-stone-500">
          Pulsa cualquier fotografía para abrir el visor a pantalla completa
        </p>
      </div>

      {/* Serene gallery composition — absolute priority for photography */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <figure className="lg:col-span-7">
          <button
            type="button"
            onClick={() => openViewer(0)}
            className="group relative block w-full cursor-pointer overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-2.5 text-left shadow-xs transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--hl-ring)]"
            aria-label={`Abrir "${primary.caption ?? primary.alt}" a pantalla completa`}
          >
            <div className="relative aspect-[16/11] w-full overflow-hidden rounded-2xl bg-[var(--surface-subtle)]">
              <img
                src={primary.previewUrl}
                alt={primary.alt}
                width={primary.width}
                height={primary.height}
                fetchPriority="high"
                className="h-full w-full object-cover transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.015]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </span>
            </div>
            <figcaption className="mt-3 flex items-baseline justify-between gap-4 px-1.5 pb-1">
              <span className="text-sm font-medium text-stone-900">
                {primary.caption}
              </span>
              <span className="shrink-0 text-xs text-stone-500">
                {primary.locationLabel}
              </span>
            </figcaption>
          </button>
        </figure>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          {secondary.slice(0, 2).map((asset, idx) => {
            const realIndex = idx + 1;
            return (
              <figure key={asset.id}>
                <button
                  type="button"
                  onClick={() => openViewer(realIndex)}
                  className="group relative block w-full cursor-pointer overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-2.5 text-left shadow-xs transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--hl-ring)]"
                  aria-label={`Abrir "${asset.caption ?? asset.alt}" a pantalla completa`}
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[var(--surface-subtle)]">
                    <img
                      src={asset.previewUrl}
                      alt={asset.alt}
                      width={asset.width}
                      height={asset.height}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.015]"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                    >
                      <Maximize2 className="h-3 w-3" />
                    </span>
                  </div>
                  <figcaption className="mt-2.5 flex items-baseline justify-between gap-3 px-1.5 pb-0.5">
                    <span className="truncate text-xs font-medium text-stone-800">
                      {asset.caption}
                    </span>
                    <span className="shrink-0 text-[11px] text-stone-500">
                      {asset.locationLabel}
                    </span>
                  </figcaption>
                </button>
              </figure>
            );
          })}
        </div>

        {/* Fourth quiet horizontal frame completing the trip rhythm */}
        {secondary[2] && (
          <figure className="lg:col-span-12">
            <button
              type="button"
              onClick={() => openViewer(3)}
              className="group relative grid w-full cursor-pointer grid-cols-1 items-center gap-5 overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-2.5 text-left shadow-xs transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--hl-ring)] sm:grid-cols-12"
              aria-label={`Abrir "${secondary[2].caption ?? secondary[2].alt}" a pantalla completa`}
            >
              <div className="relative aspect-[21/9] w-full overflow-hidden rounded-2xl bg-[var(--surface-subtle)] sm:col-span-8">
                <img
                  src={secondary[2].previewUrl}
                  alt={secondary[2].alt}
                  width={secondary[2].width}
                  height={secondary[2].height}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.015]"
                />
              </div>
              <figcaption className="px-3 pb-2 sm:col-span-4 sm:px-4 sm:pb-0">
                <p className="text-[11px] uppercase tracking-[0.16em] text-stone-500">
                  {secondary[2].locationLabel}
                </p>
                <p className="mt-2 font-[family-name:var(--font-serif)] text-2xl leading-snug text-stone-900">
                  {secondary[2].caption}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-stone-500">
                  {trip.summary}
                </p>
              </figcaption>
            </button>
          </figure>
        )}
      </div>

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
        className="m-auto max-h-[94dvh] w-[min(96vw,1080px)] overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-2xl"
      >
        {activeAsset && (
          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-4 border-b border-[var(--hairline)] px-5 py-3.5">
              <div className="min-w-0">
                <h1
                  id={titleId}
                  className="truncate font-[family-name:var(--font-serif)] text-lg text-stone-900 sm:text-xl"
                >
                  {activeAsset.caption ?? activeAsset.alt}
                </h1>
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

            <div className="flex max-h-[76dvh] items-center justify-center bg-black/95 p-4 sm:p-8">
              <img
                src={activeAsset.previewUrl}
                alt={activeAsset.alt}
                width={activeAsset.width}
                height={activeAsset.height}
                className="max-h-[68dvh] w-auto max-w-full rounded-xl object-contain"
              />
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
