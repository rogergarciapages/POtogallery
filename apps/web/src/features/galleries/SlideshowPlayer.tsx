"use client";

import type {
  GalleryProtectionConfig,
  MediaAsset,
} from "@potoalbum/album-schema";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  X,
} from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ProtectedMediaLayer } from "@/features/galleries/ProtectedMediaLayer";
import { GradedPhotoView } from "@/features/trips/GradedPhotoView";

interface SlideshowPlayerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  assets: MediaAsset[];
  protection?: GalleryProtectionConfig | null;
  enforceProtection?: boolean;
}

const SPEED_OPTIONS = [
  { ms: 3000, label: "3s" },
  { ms: 5000, label: "5s" },
  { ms: 8000, label: "8s" },
] as const;

/**
 * Immersive full-screen Slideshow Player built on native <dialog>:
 * - Play/Pause control (WCAG 2.2.2 Pause, Stop, Hide)
 * - Configurable pace (3s / 5s / 8s)
 * - Keyboard navigation (Space = play/pause, Arrows = prev/next, Esc = close)
 * - Respects watermark and right-click protection
 */
export function SlideshowPlayer({
  open,
  onClose,
  title,
  assets,
  protection,
  enforceProtection = true,
}: SlideshowPlayerProps) {
  const visualAssets = assets.filter((a) => a.mimeType.startsWith("image/"));
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [intervalMs, setIntervalMs] = useState(5000);

  const current = visualAssets[index] ?? null;

  const goNext = useCallback(() => {
    setIndex((prev) =>
      visualAssets.length > 0 ? (prev + 1) % visualAssets.length : 0,
    );
  }, [visualAssets.length]);

  const goPrev = useCallback(() => {
    setIndex((prev) =>
      visualAssets.length > 0
        ? (prev - 1 + visualAssets.length) % visualAssets.length
        : 0,
    );
  }, [visualAssets.length]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setIndex(0);
      setPlaying(true);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !playing || visualAssets.length <= 1) return;
    const timer = window.setInterval(goNext, intervalMs);
    return () => window.clearInterval(timer);
  }, [open, playing, intervalMs, goNext, visualAssets.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === " ") {
        event.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, goNext, goPrev]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, unknown>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        setPlaying(false);
        onClose();
      }}
      className="m-auto max-h-[95dvh] w-[min(97vw,1200px)] overflow-hidden rounded-3xl border border-white/15 bg-[#0e0d0c] p-0 text-stone-100 shadow-2xl"
    >
      {current && (
        <div className="flex flex-col">
          {/* Top controls bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 text-xs">
            <div className="min-w-0">
              <h1
                id={titleId}
                className="truncate font-[family-name:var(--font-serif)] text-lg text-white"
              >
                {title} · Slideshow
              </h1>
              <p className="text-[11px] text-stone-400">
                {index + 1} / {visualAssets.length}
                {current.caption ? ` · ${current.caption}` : ""}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Pace pills */}
              <div className="hidden items-center gap-0.5 rounded-full border border-white/15 bg-white/5 p-0.5 sm:flex">
                {SPEED_OPTIONS.map((opt) => (
                  <button
                    key={opt.ms}
                    type="button"
                    onClick={() => setIntervalMs(opt.ms)}
                    className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      intervalMs === opt.ms
                        ? "bg-white text-stone-950"
                        : "text-stone-300 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-950 hover:bg-stone-200"
              >
                {playing ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reproducir</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={goPrev}
                aria-label="Anterior"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-stone-200 hover:bg-white/10"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Siguiente"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-stone-200 hover:bg-white/10"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Cerrar slideshow"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-stone-200 hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Stage */}
          <div className="flex h-[74dvh] items-center justify-center bg-black p-4 sm:p-8">
            <ProtectedMediaLayer
              protection={protection}
              enforce={enforceProtection}
              className="flex max-h-full max-w-full items-center justify-center"
            >
              <GradedPhotoView
                key={current.id}
                asset={current}
                className="rounded-xl"
                imgClassName="poto-reveal max-h-[68dvh] w-auto max-w-full rounded-xl object-contain"
              />
            </ProtectedMediaLayer>
          </div>
        </div>
      )}
    </dialog>
  );
}
