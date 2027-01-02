"use client";

import {
  PHOTO_PRESET_CATALOG,
  type PhotoPresetId,
} from "@potoalbum/album-schema";
import { CheckSquare, Loader2, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

interface SelectionBarProps {
  selectedCount: number;
  totalCount: number;
  deleting: boolean;
  applyingPreset?: boolean;
  onApplyPresetToSelected?: (presetId: PhotoPresetId) => void;
  onSelectAll: () => void;
  onClear: () => void;
  onDeleteSelected: () => void;
}

/**
 * Calm floating bottom bar for multi-selected gallery items with batch 1-click presets & safe 2-step delete.
 */
export function SelectionBar({
  selectedCount,
  totalCount,
  deleting,
  applyingPreset = false,
  onApplyPresetToSelected,
  onSelectAll,
  onClear,
  onDeleteSelected,
}: SelectionBarProps) {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    setConfirming(false);
  }, [selectedCount]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClear]);

  const allSelected = selectedCount >= totalCount && totalCount > 0;

  return (
    <div
      role="region"
      aria-label="Acciones para elementos seleccionados"
      className="fixed inset-x-3 bottom-4 z-30 mx-auto max-w-xl rounded-2xl border border-stone-700/80 bg-stone-950/92 px-4 py-3 text-stone-100 shadow-2xl backdrop-blur-md sm:inset-x-6"
    >
      {!confirming ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-white px-2 text-xs font-semibold text-stone-950">
              {selectedCount}
            </span>
            <span className="text-xs font-medium text-stone-100">
              {selectedCount === 1
                ? "recuerdo seleccionado"
                : "recuerdos seleccionados"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onApplyPresetToSelected && (
              <label className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[11px] text-stone-100">
                {applyingPreset ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                )}
                <select
                  aria-label="Aplicar filtro a la selección"
                  disabled={applyingPreset}
                  defaultValue=""
                  onChange={(e) => {
                    const value = e.target.value as PhotoPresetId | "";
                    if (!value) return;
                    onApplyPresetToSelected(value);
                    e.target.value = "";
                  }}
                  className="cursor-pointer bg-transparent text-[11px] font-medium text-stone-100 outline-none"
                >
                  <option value="" className="bg-stone-900 text-stone-200">
                    Filtro rápido…
                  </option>
                  {PHOTO_PRESET_CATALOG.map((preset) => (
                    <option
                      key={preset.id}
                      value={preset.id}
                      className="bg-stone-900 text-stone-100"
                    >
                      {preset.name} ({preset.shortTag})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {!allSelected && (
              <button
                type="button"
                onClick={onSelectAll}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-stone-200 transition-colors hover:bg-white/20"
              >
                <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Todos ({totalCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClear}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-stone-200 transition-colors hover:bg-white/20"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancelar</span>
            </button>

            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirming(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-500 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Eliminar ({selectedCount})</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-red-200">
            ¿Eliminar{" "}
            {selectedCount === 1
              ? "este recuerdo"
              : `estos ${selectedCount} recuerdos`}{" "}
            permanentemente?
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirming(false)}
              className="cursor-pointer rounded-full bg-white/10 px-3.5 py-1.5 text-xs text-stone-200 hover:bg-white/20"
            >
              Volver
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={onDeleteSelected}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-red-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-60"
            >
              {deleting && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>Sí, eliminar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
