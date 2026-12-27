"use client";

import type {
  CinematicCoverStyle,
  GalleryWhiteLabelConfig,
} from "@potoalbum/album-schema";
import { Globe } from "lucide-react";
import { useEffect, type CSSProperties } from "react";
import { FullWidthTitle } from "@/features/trips/FullWidthTitle";

interface CinematicCoverHeroProps {
  title: string;
  description?: string | null;
  coverStyle: CinematicCoverStyle;
  coverImages: string[];
  whiteLabel?: GalleryWhiteLabelConfig | null;
  titleStyle: CSSProperties;
  titleClass: string;
  descStyle: CSSProperties;
  descClass: string;
  titleFullWidth: boolean;
  isDarkCanvas: boolean;
  metaRow?: React.ReactNode;
}

/**
 * Renders 5 cinematic gallery cover styles + optional White-Label photographer/brand
 * identity (custom logo, brand name, custom domain label, custom CSS font URL).
 */
export function CinematicCoverHero({
  title,
  description,
  coverStyle,
  coverImages,
  whiteLabel,
  titleStyle,
  titleClass,
  descStyle,
  descClass,
  titleFullWidth,
  isDarkCanvas,
  metaRow,
}: CinematicCoverHeroProps) {
  const isWhiteLabel = Boolean(whiteLabel?.enabled);
  const customFontUrl = isWhiteLabel ? whiteLabel?.customFontCssUrl?.trim() : null;
  const customFontFamily = isWhiteLabel ? whiteLabel?.customFontFamily?.trim() : null;

  // Dynamically load photographer's custom CSS font stylesheet when configured
  useEffect(() => {
    if (!customFontUrl) return;
    try {
      new URL(customFontUrl);
    } catch {
      return;
    }
    const selector = `link[data-poto-custom-font="${customFontUrl}"]`;
    if (document.querySelector(selector)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = customFontUrl;
    link.dataset.potoCustomFont = customFontUrl;
    document.head.appendChild(link);
  }, [customFontUrl]);

  const effectiveTitleStyle: CSSProperties = customFontFamily
    ? { ...titleStyle, fontFamily: `"${customFontFamily}", var(--font-serif)` }
    : titleStyle;

  const primaryCover = coverImages[0] ?? "/memories/dawn-sea.svg";
  const secondCover = coverImages[1] ?? "/memories/harbor-dusk.svg";
  const thirdCover = coverImages[2] ?? "/memories/autumn-mist.svg";

  const brandBanner = isWhiteLabel &&
    (whiteLabel?.brandLogoUrl ||
      whiteLabel?.brandName ||
      whiteLabel?.customDomainLabel) && (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {whiteLabel?.brandLogoUrl && (
            <img
              src={whiteLabel.brandLogoUrl}
              alt={whiteLabel.brandName || title}
              className="max-h-10 max-w-40 object-contain"
            />
          )}
          <div>
            {whiteLabel?.brandName && (
              <p className="text-xs font-semibold uppercase tracking-[0.18em]">
                {whiteLabel.brandName}
              </p>
            )}
            {whiteLabel?.brandTagline && (
              <p className="text-[11px] opacity-75">{whiteLabel.brandTagline}</p>
            )}
          </div>
        </div>
        {whiteLabel?.customDomainLabel && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] ${
              isDarkCanvas
                ? "border-white/20 bg-white/10"
                : "border-black/15 bg-black/[0.04]"
            }`}
          >
            <Globe className="h-3 w-3" aria-hidden="true" />
            <span>{whiteLabel.customDomainLabel}</span>
          </span>
        )}
      </div>
    );

  // 1. CINEMATIC FULL-BLEED COVER
  if (coverStyle === "cinematic_fullbleed") {
    return (
      <header className="mt-6">
        {brandBanner}
        <div className="relative overflow-hidden rounded-[2rem] shadow-lg">
          <div className="aspect-[16/9] max-h-[62dvh] w-full overflow-hidden bg-stone-900">
            <img
              src={primaryCover}
              alt={title}
              width={1600}
              height={900}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-10">
            <FullWidthTitle
              as="h1"
              text={title}
              fullWidth={titleFullWidth}
              minFontPx={28}
              maxFontPx={140}
              style={{ ...effectiveTitleStyle, color: "#ffffff" }}
              className={titleClass}
            />
            {description && (
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
                {description}
              </p>
            )}
            {metaRow && <div className="mt-4 text-white/80">{metaRow}</div>}
          </div>
        </div>
      </header>
    );
  }

  // 2. SPLIT EDITORIAL COVER
  if (coverStyle === "split_editorial") {
    return (
      <header className="mt-6">
        {brandBanner}
        <div
          className={`grid grid-cols-1 items-center gap-6 overflow-hidden rounded-[2rem] border p-4 sm:p-6 lg:grid-cols-12 ${
            isDarkCanvas
              ? "border-white/15 bg-white/5"
              : "border-black/10 bg-white/70"
          }`}
        >
          <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-stone-200 lg:col-span-6">
            <img
              src={primaryCover}
              alt={title}
              width={1200}
              height={900}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="px-2 py-2 lg:col-span-6 lg:px-6">
            <FullWidthTitle
              as="h1"
              text={title}
              fullWidth={titleFullWidth}
              minFontPx={26}
              maxFontPx={110}
              style={effectiveTitleStyle}
              className={titleClass}
            />
            {description && (
              <p
                style={descStyle}
                className={`mt-3 leading-relaxed ${descClass}`}
              >
                {description}
              </p>
            )}
            {metaRow && <div className="mt-5">{metaRow}</div>}
          </div>
        </div>
      </header>
    );
  }

  // 3. FRAMED FILM / EXHIBITION COVER
  if (coverStyle === "framed_film") {
    return (
      <header className="mt-6">
        {brandBanner}
        <div className="mx-auto max-w-4xl text-center">
          <div
            data-preserve-palette="true"
            className="mx-auto overflow-hidden rounded-2xl border border-stone-200 bg-white p-4 shadow-md sm:p-8"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-stone-100">
              <img
                src={primaryCover}
                alt={title}
                width={1600}
                height={1000}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="mt-6 text-stone-900">
              <h1
                style={{
                  ...effectiveTitleStyle,
                  color: "#1c1917",
                  fontSize: "clamp(1.75rem, 4vw, 3.25rem)",
                }}
                className={titleClass}
              >
                {title}
              </h1>
              {description && (
                <p className="mx-auto mt-2 max-w-xl text-sm text-stone-600">
                  {description}
                </p>
              )}
            </div>
          </div>
          {metaRow && (
            <div className="mt-4 flex justify-center">{metaRow}</div>
          )}
        </div>
      </header>
    );
  }

  // 4. TRIPTYCH MOSAIC COVER
  if (coverStyle === "triptych_mosaic") {
    return (
      <header className="mt-6">
        {brandBanner}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="aspect-[16/10] overflow-hidden rounded-3xl sm:col-span-6">
            <img
              src={primaryCover}
              alt={title}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="aspect-[4/3] overflow-hidden rounded-3xl sm:col-span-3 sm:aspect-auto">
            <img
              src={secondCover}
              alt=""
              className="h-full w-full object-cover"
            />
          </div>
          <div className="aspect-[4/3] overflow-hidden rounded-3xl sm:col-span-3 sm:aspect-auto">
            <img
              src={thirdCover}
              alt=""
              className="h-full w-full object-cover"
            />
          </div>
        </div>
        <div className="mt-6">
          <FullWidthTitle
            as="h1"
            text={title}
            fullWidth={titleFullWidth}
            minFontPx={28}
            maxFontPx={140}
            style={effectiveTitleStyle}
            className={titleClass}
          />
          {description && (
            <p
              style={descStyle}
              className={`mt-3 max-w-2xl leading-relaxed ${descClass}`}
            >
              {description}
            </p>
          )}
          {metaRow && <div className="mt-4">{metaRow}</div>}
        </div>
      </header>
    );
  }

  // 5. DEFAULT: EDITORIAL MINIMAL
  return (
    <header className="mt-8">
      {brandBanner}
      <FullWidthTitle
        as="h1"
        text={title}
        fullWidth={titleFullWidth}
        minFontPx={28}
        maxFontPx={160}
        style={effectiveTitleStyle}
        className={titleClass}
      />
      {description && (
        <p
          style={descStyle}
          className={`mt-3 max-w-2xl leading-relaxed ${descClass}`}
        >
          {description}
        </p>
      )}
      {metaRow && <div className="mt-4">{metaRow}</div>}
    </header>
  );
}
