"use client";

import {
  hasActiveTonalAdjustments,
  type PhotoAdjustments,
} from "@potoalbum/album-schema";
import { useMemo } from "react";
import { buildPhotoGradeSvgSpec } from "@/features/trips/photo-grade";

interface PhotoGradeFilterDefsProps {
  filterId: string;
  adjustments?: PhotoAdjustments | null;
  bypass?: boolean;
}

/**
 * Renders an inline zero-layout SVG <filter> implementing Lightroom-grade
 * White Balance, Saturation/Vibrance, B&W Channel Mixer + Darkroom Toning,
 * and a 33-point Tone Curve (Exposure, Contrast, Highlights, Shadows, Whites, Blacks, Fade).
 *
 * Uses colorInterpolationFilters="sRGB" so GPU rendering matches the Live Histogram 1:1
 * and works cleanly even on cross-origin images without canvas tainting.
 */
export function PhotoGradeFilterDefs({
  filterId,
  adjustments,
  bypass = false,
}: PhotoGradeFilterDefsProps) {
  const active = !bypass && hasActiveTonalAdjustments(adjustments);

  const spec = useMemo(() => {
    if (!active || !adjustments) return null;
    return buildPhotoGradeSvgSpec(adjustments);
  }, [active, adjustments]);

  if (!spec) return null;

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      focusable="false"
      className="pointer-events-none absolute h-0 w-0 overflow-hidden"
    >
      <defs>
        <filter
          id={filterId}
          colorInterpolationFilters="sRGB"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
        >
          <feColorMatrix
            type="matrix"
            values={spec.colorMatrixValues}
            result="colorGraded"
          />
          <feComponentTransfer in="colorGraded" result="toneCurved">
            <feFuncR type="table" tableValues={spec.toneTableValues} />
            <feFuncG type="table" tableValues={spec.toneTableValues} />
            <feFuncB type="table" tableValues={spec.toneTableValues} />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>
  );
}
