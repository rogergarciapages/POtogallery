"use client";

import { Menu, SlidersHorizontal, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface CardActionMenuProps {
  canDelete: boolean;
  onShowTechnicalDetails: () => void;
  onDelete?: () => void;
}

/**
 * Discreet hover hamburger menu (☰) on gallery cards containing
 * on-demand Technical Details and (separately) Delete Photo with safe confirmation.
 */
export function CardActionMenu({
  canDelete,
  onShowTechnicalDetails,
  onDelete,
}: CardActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setConfirmingDelete(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setConfirmingDelete(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={`absolute right-3 top-3 z-20 transition-opacity duration-200 ${
        open
          ? "opacity-100"
          : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
      }`}
    >
      <button
        type="button"
        aria-label="Más opciones del recuerdo"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => {
          setOpen((v) => !v);
          setConfirmingDelete(false);
        }}
        className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full shadow-md backdrop-blur-md transition-colors ${
          open
            ? "bg-stone-900 text-stone-50"
            : "bg-white/92 text-stone-800 hover:bg-stone-900 hover:text-stone-50"
        }`}
      >
        <Menu className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-52 overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-1.5 text-xs shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setConfirmingDelete(false);
              onShowTechnicalDetails();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-950"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Detalles técnicos</span>
          </button>

          {canDelete && onDelete && (
            <>
              <div className="my-1 border-t border-[var(--hairline)]" />

              {!confirmingDelete ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setConfirmingDelete(true)}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Eliminar foto</span>
                </button>
              ) : (
                <div className="rounded-xl bg-red-50 p-2.5">
                  <p className="text-[11px] font-medium text-red-800">
                    ¿Eliminar este recuerdo?
                  </p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setConfirmingDelete(false);
                        onDelete();
                      }}
                      className="flex-1 cursor-pointer rounded-full bg-red-600 py-1 text-[11px] font-medium text-white hover:bg-red-700"
                    >
                      Eliminar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="flex-1 cursor-pointer rounded-full border border-red-200 bg-white py-1 text-[11px] text-stone-700 hover:bg-stone-50"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
