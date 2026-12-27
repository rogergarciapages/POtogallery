"use client";

import type {
  TripLayoutConfig,
  TripLayoutMode,
} from "@potoalbum/album-schema";
import { Grid2x2, LayoutGrid, Loader2, SlidersHorizontal, X } from "lucide-react";

interface LayoutEditorPanelProps {
  layoutConfig: TripLayoutConfig;
  saving: boolean;
  onChangeMode: (mode: TripLayoutMode) => void;
  onOpenAdvanced: () => void;
  onClose: () => void;
}

/**
 * Compact top bar for basic layout switching (Mosaico / Bento)
 * plus direct entry to the Advanced Options modal.
 */
export function LayoutEditorPanel({
  layoutConfig,
  saving,
  onChangeMode,
  onOpenAdvanced,
  onClose,
}: LayoutEditorPanelProps) {
  return (
    <section
      aria-label="Selector rápido de layout"
      className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] px-4 py-3 shadow-xs sm:px-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-stone-500">Layout</span>

        <div className="inline-flex rounded-full bg-stone-100 p-1 text-xs">
          <button
            type="button"
            onClick={() => onChangeMode("mosaic")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-colors ${
              layoutConfig.mode === "mosaic"
                ? "bg-stone-900 text-stone-50 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mosaico</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode("bento")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-colors ${
              layoutConfig.mode === "bento"
                ? "bg-stone-900 text-stone-50 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bento</span>
          </button>
        </div>

        {saving && (
          <span className="inline-flex items-center gap-1 text-[11px] text-stone-400">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            <span>Guardando…</span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenAdvanced}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-stone-400 hover:bg-white hover:text-stone-900"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Más opciones avanzadas</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar barra de layout"
          className="cursor-pointer rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-900"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
