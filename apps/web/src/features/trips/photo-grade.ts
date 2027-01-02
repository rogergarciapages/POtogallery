import {
  DEFAULT_PHOTO_ADJUSTMENTS,
  hasActiveTonalAdjustments,
  type PhotoAdjustments,
  type PhotoAspectCrop,
} from "@potoalbum/album-schema";
import type { CSSProperties } from "react";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Computes a deterministic 33-point tonal curve LUT (0..1) representing
 * Exposure, Whites, Blacks, Highlights, Shadows, Contrast, Clarity, Dehaze, and Fade.
 * Shared 1:1 between the SVG <feComponentTransfer> filter and the Canvas Live Histogram.
 */
export function buildToneCurveLut(
  adjustments: PhotoAdjustments,
  steps = 33,
): number[] {
  const exposureMult = Math.pow(2, (adjustments.exposure / 100) * 1.85);
  const whites = adjustments.whites / 100;
  const blacks = adjustments.blacks / 100;
  const highlights = adjustments.highlights / 100;
  const shadows = adjustments.shadows / 100;
  const contrastNorm =
    adjustments.contrast / 100 +
    (adjustments.bwEnabled ? (adjustments.bwContrast / 100) * 0.72 : 0) +
    (adjustments.clarity / 100) * 0.3 +
    (adjustments.dehaze / 100) * 0.42;
  const contrastSlope =
    contrastNorm >= 0
      ? 1 + contrastNorm * 0.95
      : Math.max(0.35, 1 + contrastNorm * 0.55);
  const dehaze = adjustments.dehaze / 100;
  const fadeLift = (adjustments.fade / 100) * 0.22;

  const lut: number[] = new Array(steps);

  for (let i = 0; i < steps; i++) {
    const x = i / (steps - 1);

    // 1. Photographic exposure gain (with gentle highlight roll-off)
    let y = x * exposureMult;
    if (y > 0.85 && exposureMult > 1) {
      y = 0.85 + (1 - Math.exp(-(y - 0.85) * 2.4)) * 0.15;
    }
    y = clamp01(y);

    // 2. Highlights & Shadows targeted zonal curves
    const hiWeight = smoothstep(0.38, 0.95, y) * (1 - 0.22 * y);
    const shWeight = (1 - smoothstep(0.05, 0.62, y)) * (0.2 + 0.8 * y);
    y = clamp01(y + highlights * 0.28 * hiWeight + shadows * 0.34 * shWeight);

    // 3. Whites & Blacks endpoints
    if (whites !== 0) {
      y = clamp01(y + whites * 0.22 * Math.pow(y, 1.7));
    }
    if (blacks !== 0) {
      y = clamp01(y + blacks * 0.22 * Math.pow(1 - y, 2.1));
    }

    // 4. Dehaze black-point tightening / atmospheric lift
    if (dehaze !== 0) {
      y = clamp01(y - dehaze * 0.09 * (1 - y));
    }

    // 5. Contrast & Clarity midtone S-curve
    if (contrastSlope !== 1) {
      const centered = (y - 0.5) * contrastSlope + 0.5;
      // Soft shoulder/toe blend so highlights don't clip harshly
      y = clamp01(centered);
    }

    // 6. Analog matte fade lift
    if (fadeLift > 0) {
      y = clamp01(fadeLift + y * (1 - fadeLift * 0.82));
    }

    lut[i] = y;
  }

  return lut;
}

/**
 * Multiplies two 4x5 SVG color matrices (row-major 20 numbers).
 */
function multiplyColorMatrices(a: number[], b: number[]): number[] {
  const out = new Array<number>(20).fill(0);
  for (let row = 0; row < 4; row++) {
    const r = row * 5;
    for (let col = 0; col < 4; col++) {
      out[r + col] =
        (a[r] ?? 0) * (b[col] ?? 0) +
        (a[r + 1] ?? 0) * (b[5 + col] ?? 0) +
        (a[r + 2] ?? 0) * (b[10 + col] ?? 0) +
        (a[r + 3] ?? 0) * (b[15 + col] ?? 0);
    }
    out[r + 4] =
      (a[r] ?? 0) * (b[4] ?? 0) +
      (a[r + 1] ?? 0) * (b[9] ?? 0) +
      (a[r + 2] ?? 0) * (b[14] ?? 0) +
      (a[r + 3] ?? 0) * (b[19] ?? 0) +
      (a[r + 4] ?? 0);
  }
  return out;
}

/**
 * Builds the 4x5 color transformation matrix for White Balance (Temperature & Tint),
 * Vibrance & Saturation, or true Black & White Channel Mixer + Darkroom Toning.
 */
export function buildColorMatrix(adjustments: PhotoAdjustments): number[] {
  // Start with White Balance (Temperature & Tint)
  const temp = adjustments.temperature / 100;
  const tint = adjustments.tint / 100;

  const rGain = Math.max(0.4, 1 + temp * 0.24 + tint * 0.08);
  const gGain = Math.max(0.4, 1 + temp * 0.03 - tint * 0.16);
  const bGain = Math.max(0.4, 1 - temp * 0.26 + tint * 0.09);

  let matrix: number[] = [
    rGain, 0, 0, 0, 0,
    0, gGain, 0, 0, 0,
    0, 0, bGain, 0, 0,
    0, 0, 0, 1, 0,
  ];

  if (adjustments.bwEnabled) {
    // Lightroom-style Black & White Channel Mixer (Red / Green / Blue luminance weights)
    const rawR = Math.max(0, 0.299 + (adjustments.bwRed / 100) * 0.55);
    const rawG = Math.max(0, 0.587 + (adjustments.bwGreen / 100) * 0.55);
    const rawB = Math.max(0, 0.114 + (adjustments.bwBlue / 100) * 0.55);
    const sum = rawR + rawG + rawB;

    // Gentle normalization keeps overall exposure predictable while letting sliders sculpt skies/skin
    const norm = sum > 0.05 ? 1 / (0.65 * sum + 0.35) : 1;
    const wr = rawR * norm;
    const wg = rawG * norm;
    const wb = rawB * norm;

    // Darkroom toning multipliers
    let tr = 1;
    let tg = 1;
    let tb = 1;
    let biasR = 0;
    let biasG = 0;
    let biasB = 0;

    if (adjustments.bwTone === "warm_sepia") {
      tr = 1.07;
      tg = 0.99;
      tb = 0.85;
      biasR = 0.02;
      biasG = 0.01;
    } else if (adjustments.bwTone === "cool_selenium") {
      tr = 0.95;
      tg = 0.98;
      tb = 1.07;
      biasB = 0.015;
    } else if (adjustments.bwTone === "silver_cyan") {
      tr = 0.89;
      tg = 1.01;
      tb = 1.12;
      biasB = 0.02;
    }

    const bwMatrix: number[] = [
      wr * tr, wg * tr, wb * tr, 0, biasR,
      wr * tg, wg * tg, wb * tg, 0, biasG,
      wr * tb, wg * tb, wb * tb, 0, biasB,
      0, 0, 0, 1, 0,
    ];

    matrix = multiplyColorMatrices(bwMatrix, matrix);
  } else {
    // Saturation + Vibrance + subtle Dehaze saturation
    const satBoost =
      adjustments.saturation / 100 +
      (adjustments.vibrance / 100) * 0.62 +
      (adjustments.dehaze / 100) * 0.25;
    const s = Math.max(0, Math.min(2.4, 1 + satBoost));

    if (Math.abs(s - 1) > 0.001) {
      const lr = 0.2126;
      const lg = 0.7152;
      const lb = 0.0722;
      const inv = 1 - s;
      const satMatrix: number[] = [
        lr * inv + s, lg * inv, lb * inv, 0, 0,
        lr * inv, lg * inv + s, lb * inv, 0, 0,
        lr * inv, lg * inv, lb * inv + s, 0, 0,
        0, 0, 0, 1, 0,
      ];
      matrix = multiplyColorMatrices(satMatrix, matrix);
    }
  }

  return matrix;
}

export interface PhotoGradeSvgSpec {
  colorMatrixValues: string;
  toneTableValues: string;
}

export function buildPhotoGradeSvgSpec(
  adjustments: PhotoAdjustments,
): PhotoGradeSvgSpec {
  const matrix = buildColorMatrix(adjustments);
  const lut = buildToneCurveLut(adjustments, 33);

  return {
    colorMatrixValues: matrix.map((v) => v.toFixed(4)).join(" "),
    toneTableValues: lut.map((v) => v.toFixed(4)).join(" "),
  };
}

/**
 * Evaluates a single RGB pixel [0..255] through the exact color matrix + tone LUT.
 * Used by LiveHistogram to compute accurate real-time RGB & Luminance histograms.
 */
export function evaluateGradedRgb(
  r: number,
  g: number,
  b: number,
  matrix: number[],
  lut: number[],
): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const mr = clamp01(
    (matrix[0] ?? 1) * rn +
      (matrix[1] ?? 0) * gn +
      (matrix[2] ?? 0) * bn +
      (matrix[4] ?? 0),
  );
  const mg = clamp01(
    (matrix[5] ?? 0) * rn +
      (matrix[6] ?? 1) * gn +
      (matrix[7] ?? 0) * bn +
      (matrix[9] ?? 0),
  );
  const mb = clamp01(
    (matrix[10] ?? 0) * rn +
      (matrix[11] ?? 0) * gn +
      (matrix[12] ?? 1) * bn +
      (matrix[14] ?? 0),
  );

  const last = lut.length - 1;
  const sampleLut = (val: number) => {
    const pos = val * last;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = lut[idx] ?? val;
    const c = lut[Math.min(last, idx + 1)] ?? a;
    return a + (c - a) * frac;
  };

  return [
    Math.round(clamp01(sampleLut(mr)) * 255),
    Math.round(clamp01(sampleLut(mg)) * 255),
    Math.round(clamp01(sampleLut(mb)) * 255),
  ];
}

/**
 * Computes CSS transform combining zoom, straighten/90-deg rotation, and H/V flips.
 * Automatically adds minimal bounding cover-scale on fine straighten angles so
 * rotated frames don't expose blank corner triangles.
 */
export function buildMediaTransform(
  zoom: number,
  adjustments?: PhotoAdjustments | null,
): string | undefined {
  const adj = adjustments ?? DEFAULT_PHOTO_ADJUSTMENTS;
  const rotation = adj.rotation ?? 0;
  const flipH = adj.flipH ?? false;
  const flipV = adj.flipV ?? false;

  if (zoom <= 1 && rotation === 0 && !flipH && !flipV) {
    return undefined;
  }

  // Cover-scale for fine non-90deg straighten angles so corners stay filled
  const mod90 = Math.abs(rotation % 90);
  const fineAngle = mod90 > 45 ? 90 - mod90 : mod90;
  const rad = (fineAngle * Math.PI) / 180;
  const autoCoverScale =
    fineAngle > 0.01 ? Math.cos(rad) + Math.sin(rad) : 1;

  const totalScale = zoom * autoCoverScale;
  const scaleX = flipH ? -totalScale : totalScale;
  const scaleY = flipV ? -totalScale : totalScale;

  const parts: string[] = [];
  if (Math.abs(scaleX - 1) > 0.0005 || Math.abs(scaleY - 1) > 0.0005) {
    parts.push(`scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`);
  }
  if (rotation !== 0) {
    parts.push(`rotate(${rotation}deg)`);
  }

  return parts.length > 0 ? parts.join(" ") : undefined;
}

/**
 * Maps PhotoAspectCrop to a Tailwind aspect ratio class (returns null for "free").
 */
export function getAspectCropClass(
  aspectCrop?: PhotoAspectCrop | null,
  naturalWidth?: number,
  naturalHeight?: number,
): string | null {
  switch (aspectCrop) {
    case "1:1":
      return "aspect-square";
    case "4:3":
      return "aspect-[4/3]";
    case "3:2":
      return "aspect-[3/2]";
    case "16:9":
      return "aspect-video";
    case "4:5":
      return "aspect-[4/5]";
    case "9:16":
      return "aspect-[9/16]";
    case "original":
      if (naturalWidth && naturalHeight) {
        return naturalHeight > naturalWidth * 1.05
          ? "aspect-[3/4]"
          : naturalWidth > naturalHeight * 1.5
            ? "aspect-[16/9]"
            : "aspect-[4/3]";
      }
      return null;
    default:
      return null;
  }
}

export function getVignetteOverlayStyle(
  vignette: number,
): CSSProperties | null {
  if (vignette === 0) return null;
  const strength = Math.min(0.88, Math.abs(vignette) / 100 * 0.85);
  const color = vignette > 0 ? `rgba(10, 9, 8, ${strength.toFixed(3)})` : `rgba(255, 253, 249, ${strength.toFixed(3)})`;
  return {
    background: `radial-gradient(ellipse at center, transparent 42%, ${color} 100%)`,
  };
}

// Crisp inline SVG fractalNoise film-grain texture (zero network request)
const FILM_GRAIN_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140' viewBox='0 0 140 140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.95'/%3E%3C/svg%3E\")";

export function getGrainOverlayStyle(grain: number): CSSProperties | null {
  if (grain <= 0) return null;
  const opacity = Math.min(0.46, (grain / 100) * 0.44);
  return {
    backgroundImage: FILM_GRAIN_DATA_URI,
    backgroundSize: "140px 140px",
    opacity,
    mixBlendMode: "overlay",
  };
}

/**
 * Convenience helper returning all visual style props for a graded photo.
 */
export function getPhotoGradeVisuals(
  adjustments: PhotoAdjustments | undefined | null,
  filterId: string,
  bypassGrade = false,
) {
  const active = !bypassGrade && hasActiveTonalAdjustments(adjustments);
  const adj = adjustments ?? DEFAULT_PHOTO_ADJUSTMENTS;
  return {
    hasTonalFilter: active,
    filterCss: active ? `url(#${filterId})` : undefined,
    vignetteStyle: active ? getVignetteOverlayStyle(adj.vignette) : null,
    grainStyle: active ? getGrainOverlayStyle(adj.grain) : null,
  };
}
