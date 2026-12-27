"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

export const FULL_WIDTH_TITLE_MIN_CHARS = 5;

interface FullWidthTitleProps {
  text: string;
  as?: "h1" | "h3" | "p" | "span";
  id?: string;
  fullWidth: boolean;
  style: CSSProperties;
  className?: string;
  /** Minimum font size in px before allowing natural line wrap */
  minFontPx?: number;
  /** Maximum font size cap in px */
  maxFontPx?: number;
}

/**
 * Editorial title component that dynamically fits text to 100% of its container
 * width when `fullWidth` is enabled and `text.trim().length >= 5`.
 */
export function FullWidthTitle({
  text,
  as = "h1",
  id,
  fullWidth,
  style,
  className = "",
  minFontPx = 18,
  maxFontPx = 280,
}: FullWidthTitleProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLSpanElement | null>(null);
  const [fittedPx, setFittedPx] = useState<number | null>(null);

  const activeFullWidth =
    fullWidth && text.trim().length >= FULL_WIDTH_TITLE_MIN_CHARS;

  const styleKey = `${style.fontFamily ?? ""}|${style.fontStyle ?? ""}|${style.textTransform ?? ""}|${className}|${text}`;

  const computeFit = () => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;

    const availableWidth = container.clientWidth;
    if (availableWidth <= 0) return;

    // Measure text width at a 100px reference size, then scale proportionally
    const referenceWidth = measure.getBoundingClientRect().width;
    if (referenceWidth <= 0) return;

    // Slight 0.992 safety factor prevents sub-pixel clipping on italic overhangs
    const rawPx = (availableWidth / referenceWidth) * 100 * 0.992;
    const clamped = Math.round(
      Math.min(maxFontPx, Math.max(minFontPx, rawPx)) * 10,
    ) / 10;

    setFittedPx((prev) =>
      prev !== null && Math.abs(prev - clamped) < 0.4 ? prev : clamped,
    );
  };

  useLayoutEffect(() => {
    if (!activeFullWidth) {
      setFittedPx(null);
      return;
    }
    computeFit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFullWidth, styleKey, minFontPx, maxFontPx]);

  useEffect(() => {
    if (!activeFullWidth) return;
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => {
      computeFit();
    });
    observer.observe(container);

    // Re-fit once web fonts finish loading
    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) computeFit();
      });
    }

    return () => {
      cancelled = true;
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFullWidth, styleKey, minFontPx, maxFontPx]);

  const Tag = as;

  if (!activeFullWidth) {
    return (
      <Tag id={id} style={style} className={className}>
        {text}
      </Tag>
    );
  }

  const shouldWrap = fittedPx !== null && fittedPx <= minFontPx + 0.5;
  const resolvedStyle: CSSProperties = {
    ...style,
    fontSize: fittedPx !== null ? `${fittedPx}px` : style.fontSize,
    lineHeight: 1.0,
    width: "100%",
  };

  return (
    <div ref={containerRef} className="relative w-full overflow-hidden">
      {/* Hidden 100px probe sharing exact typography and tracking */}
      <span
        ref={measureRef}
        aria-hidden="true"
        style={{
          fontFamily: style.fontFamily,
          fontStyle: style.fontStyle,
          textTransform: style.textTransform,
          fontSize: "100px",
          lineHeight: 1,
          whiteSpace: "nowrap",
        }}
        className={`pointer-events-none invisible absolute left-0 top-0 select-none ${className}`}
      >
        {text}
      </span>

      <Tag
        id={id}
        style={resolvedStyle}
        className={`${className} ${
          shouldWrap ? "break-words" : "whitespace-nowrap"
        }`}
      >
        {text}
      </Tag>
    </div>
  );
}
