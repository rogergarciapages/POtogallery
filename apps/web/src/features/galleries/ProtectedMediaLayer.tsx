"use client";

import type { GalleryProtectionConfig } from "@potoalbum/album-schema";
import { ShieldAlert } from "lucide-react";
import { useState, type ReactNode } from "react";

interface ProtectedMediaLayerProps {
  protection?: GalleryProtectionConfig | null;
  /** Disable blocking/watermark when owner explicitly requests preview off; default true */
  enforce?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Wraps any photo/video with SmugMug-grade watermarking (text or logo in
 * center / bottom-right / bottom-left / tiled) and right-click + drag protection
 * showing the photographer's custom copyright message.
 */
export function ProtectedMediaLayer({
  protection,
  enforce = true,
  className = "",
  children,
}: ProtectedMediaLayerProps) {
  const [noticeVisible, setNoticeVisible] = useState(false);

  const watermarkActive = Boolean(enforce && protection?.watermarkEnabled);
  const rightClickActive = Boolean(enforce && protection?.rightClickProtected);
  const opacity = protection?.watermarkOpacity ?? 0.32;
  const watermarkText = protection?.watermarkText?.trim() || "© POtoalbum";
  const watermarkLogoUrl = protection?.watermarkLogoUrl?.trim() || null;
  const useLogo = protection?.watermarkType === "logo" && Boolean(watermarkLogoUrl);
  const position = protection?.watermarkPosition ?? "tiled";

  const triggerRightClickNotice = () => {
    setNoticeVisible(true);
    window.setTimeout(() => setNoticeVisible(false), 3200);
  };

  return (
    <div
      className={`relative select-none ${className}`}
      onContextMenu={(event) => {
        if (!rightClickActive) return;
        event.preventDefault();
        triggerRightClickNotice();
      }}
      onDragStart={(event) => {
        if (!rightClickActive) return;
        event.preventDefault();
      }}
    >
      {children}

      {/* Watermark overlay */}
      {watermarkActive && (
        <div
          aria-hidden="true"
          style={{ opacity }}
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none"
        >
          {position === "tiled" ? (
            <div className="grid h-full w-full -rotate-18 scale-125 grid-cols-3 place-items-center gap-6">
              {Array.from({ length: 9 }).map((_, idx) =>
                useLogo && watermarkLogoUrl ? (
                  <img
                    key={idx}
                    src={watermarkLogoUrl}
                    alt=""
                    draggable={false}
                    className="max-h-10 max-w-28 object-contain drop-shadow-sm"
                  />
                ) : (
                  <span
                    key={idx}
                    className="whitespace-nowrap font-[family-name:var(--font-serif)] text-xs font-medium tracking-[0.14em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] sm:text-sm"
                  >
                    {watermarkText}
                  </span>
                ),
              )}
            </div>
          ) : (
            <div
              className={`flex h-full w-full p-4 sm:p-6 ${
                position === "center"
                  ? "items-center justify-center"
                  : position === "bottom_left"
                    ? "items-end justify-start"
                    : "items-end justify-end"
              }`}
            >
              {useLogo && watermarkLogoUrl ? (
                <img
                  src={watermarkLogoUrl}
                  alt=""
                  draggable={false}
                  className="max-h-12 max-w-36 object-contain drop-shadow-md"
                />
              ) : (
                <span className="rounded-full bg-black/25 px-3 py-1 font-[family-name:var(--font-serif)] text-xs tracking-[0.12em] text-white backdrop-blur-[2px] drop-shadow-sm sm:text-sm">
                  {watermarkText}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Custom right-click protection toast */}
      {noticeVisible && rightClickActive && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex items-center justify-center"
        >
          <div className="flex max-w-sm items-center gap-2 rounded-2xl border border-white/20 bg-stone-950/92 px-4 py-2.5 text-xs text-stone-100 shadow-xl backdrop-blur-md">
            <ShieldAlert
              className="h-4 w-4 shrink-0 text-amber-300"
              aria-hidden="true"
            />
            <span>
              {protection?.rightClickMessage ||
                "© Fotografía protegida por el autor."}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
