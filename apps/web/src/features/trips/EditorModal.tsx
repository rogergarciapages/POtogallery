"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

interface EditorModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  size?: "default" | "wide";
  onClose: () => void;
  children: ReactNode;
}

/**
 * Accessible native <dialog> modal following modern-web-guidance:
 * - No role="dialog" or aria-modal (native showModal provides both)
 * - Level-1 heading referenced by aria-labelledby
 * - closedby="any" with Safari pointer-rect light-dismiss fallback
 * - Resets dialog.returnValue on close
 */
export function EditorModal({
  open,
  title,
  subtitle,
  size = "default",
  onClose,
  children,
}: EditorModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    dialog.addEventListener("close", handleClose);

    let cleanupPointerFallback: (() => void) | undefined;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (event: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };
      const onPointerDown = (event: PointerEvent) => {
        pressedOutside = isOutside(event);
      };
      const onPointerUp = (event: PointerEvent) => {
        if (pressedOutside && isOutside(event)) {
          dialog.close();
        }
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      cleanupPointerFallback = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      cleanupPointerFallback?.();
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      {open && (
        <div
          className={`mx-auto flex max-h-[92dvh] w-full ${
            size === "wide" ? "max-w-6xl" : "max-w-4xl"
          } flex-col overflow-hidden rounded-3xl bg-[var(--surface)] text-[var(--ink)] shadow-2xl`}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] px-5 py-4 sm:px-7">
            <div className="min-w-0">
              <h1
                id={titleId}
                className="truncate text-base font-semibold text-stone-900"
              >
                {title}
              </h1>
              {subtitle && (
                <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              autoFocus
              aria-label="Cerrar ventana"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
            {children}
          </div>
        </div>
      )}
    </dialog>
  );
}
