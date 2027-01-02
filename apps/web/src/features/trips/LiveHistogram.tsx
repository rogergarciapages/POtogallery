"use client";

import type { PhotoAdjustments } from "@potoalbum/album-schema";
import { AlertTriangle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  buildColorMatrix,
  buildToneCurveLut,
  evaluateGradedRgb,
} from "@/features/trips/photo-grade";

interface LiveHistogramProps {
  imageUrl: string;
  adjustments: PhotoAdjustments;
  bypass?: boolean;
}

type HistogramMode = "rgb" | "luma";

interface HistogramStats {
  shadowClipPercent: number;
  highlightClipPercent: number;
  avgLuma: number;
}

const HISTO_WIDTH = 256;
const HISTO_HEIGHT = 86;

/**
 * Real-time Lightroom-style RGB & Luminance Histogram.
 * Samples the photo onto a tiny offscreen canvas once, then evaluates every pixel
 * through the exact buildColorMatrix + buildToneCurveLut pipeline at 60fps as
 * sliders move, showing shadow/highlight clipping warnings and exposure zones.
 */
export function LiveHistogram({
  imageUrl,
  adjustments,
  bypass = false,
}: LiveHistogramProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourcePixelsRef = useRef<Uint8ClampedArray | null>(null);

  const [mode, setMode] = useState<HistogramMode>("rgb");
  const [status, setStatus] = useState<"loading" | "ready" | "cors_blocked">(
    "loading",
  );
  const [stats, setStats] = useState<HistogramStats>({
    shadowClipPercent: 0,
    highlightClipPercent: 0,
    avgLuma: 50,
  });

  // Load downscaled pixel sample once per image URL
  useEffect(() => {
    let cancelled = false;
    sourcePixelsRef.current = null;
    setStatus("loading");

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";

    img.onload = () => {
      if (cancelled) return;
      try {
        const maxSide = 200;
        const scale = Math.min(
          1,
          maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
        );
        const w = Math.max(16, Math.round((img.naturalWidth || 160) * scale));
        const h = Math.max(16, Math.round((img.naturalHeight || 120) * scale));

        const offscreen = document.createElement("canvas");
        offscreen.width = w;
        offscreen.height = h;
        const ctx = offscreen.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          setStatus("cors_blocked");
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        sourcePixelsRef.current = imageData.data;
        setStatus("ready");
      } catch {
        // Cross-origin image without ACAO header
        setStatus("cors_blocked");
      }
    };

    img.onerror = () => {
      if (!cancelled) setStatus("cors_blocked");
    };

    img.src = imageUrl;

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  // Recompute and draw histogram whenever adjustments, mode, or bypass changes
  useEffect(() => {
    if (status !== "ready") return;
    const pixels = sourcePixelsRef.current;
    const canvas = canvasRef.current;
    if (!pixels || !canvas) return;

    const rafId = window.requestAnimationFrame(() => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const binsR = new Uint32Array(256);
      const binsG = new Uint32Array(256);
      const binsB = new Uint32Array(256);
      const binsL = new Uint32Array(256);

      const matrix = bypass ? null : buildColorMatrix(adjustments);
      const lut = bypass ? null : buildToneCurveLut(adjustments, 33);

      let totalPixels = 0;
      let shadowClipped = 0;
      let highlightClipped = 0;
      let lumaSum = 0;

      for (let i = 0; i < pixels.length; i += 4) {
        const a = pixels[i + 3] ?? 255;
        if (a < 20) continue;

        let r = pixels[i] ?? 0;
        let g = pixels[i + 1] ?? 0;
        let b = pixels[i + 2] ?? 0;

        if (matrix && lut) {
          [r, g, b] = evaluateGradedRgb(r, g, b, matrix, lut);
        }

        const luma = Math.min(
          255,
          Math.max(0, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)),
        );

        binsR[r] = (binsR[r] ?? 0) + 1;
        binsG[g] = (binsG[g] ?? 0) + 1;
        binsB[b] = (binsB[b] ?? 0) + 1;
        binsL[luma] = (binsL[luma] ?? 0) + 1;

        if (luma <= 2) shadowClipped++;
        if (luma >= 253) highlightClipped++;
        lumaSum += luma;
        totalPixels++;
      }

      if (totalPixels === 0) return;

      // Ignore extreme 0/255 spike when scaling height so midtones remain readable
      let peak = 1;
      for (let i = 3; i <= 252; i++) {
        const candidate =
          mode === "rgb"
            ? Math.max(binsR[i] ?? 0, binsG[i] ?? 0, binsB[i] ?? 0, binsL[i] ?? 0)
            : (binsL[i] ?? 0);
        if (candidate > peak) peak = candidate;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = HISTO_WIDTH * dpr;
      const targetH = HISTO_HEIGHT * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, HISTO_WIDTH, HISTO_HEIGHT);

      // Subtle darkroom exposure zone guides (Blacks | Shadows | Exposure | Highlights | Whites)
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      for (const frac of [0.18, 0.38, 0.62, 0.82]) {
        const gx = Math.round(HISTO_WIDTH * frac) + 0.5;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, HISTO_HEIGHT);
        ctx.stroke();
      }

      const drawChannel = (
        bins: Uint32Array,
        fillStyle: string,
        strokeStyle: string,
      ) => {
        ctx.beginPath();
        ctx.moveTo(0, HISTO_HEIGHT);
        for (let i = 0; i < 256; i++) {
          // 3-bin smoothing for organic Lightroom curve look
          const prev = bins[Math.max(0, i - 1)] ?? 0;
          const curr = bins[i] ?? 0;
          const next = bins[Math.min(255, i + 1)] ?? 0;
          const avg = (prev + curr * 2 + next) / 4;
          const hNorm = Math.min(1, avg / (peak * 1.08));
          const y = HISTO_HEIGHT - hNorm * (HISTO_HEIGHT - 6);
          ctx.lineTo(i, y);
        }
        ctx.lineTo(255, HISTO_HEIGHT);
        ctx.closePath();
        ctx.fillStyle = fillStyle;
        ctx.fill();

        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = 1;
        ctx.stroke();
      };

      if (mode === "rgb" && !adjustments.bwEnabled) {
        ctx.globalCompositeOperation = "screen";
        drawChannel(binsR, "rgba(239, 68, 68, 0.45)", "rgba(248, 113, 113, 0.78)");
        drawChannel(binsG, "rgba(34, 197, 94, 0.45)", "rgba(74, 222, 128, 0.78)");
        drawChannel(binsB, "rgba(59, 130, 246, 0.48)", "rgba(96, 165, 250, 0.82)");
        ctx.globalCompositeOperation = "source-over";
        drawChannel(binsL, "rgba(255, 255, 255, 0.14)", "rgba(255, 255, 255, 0.42)");
      } else {
        drawChannel(
          binsL,
          "rgba(245, 245, 244, 0.36)",
          "rgba(255, 255, 255, 0.85)",
        );
      }

      ctx.restore();

      setStats({
        shadowClipPercent: Number(((shadowClipped / totalPixels) * 100).toFixed(1)),
        highlightClipPercent: Number(
          ((highlightClipped / totalPixels) * 100).toFixed(1),
        ),
        avgLuma: Math.round((lumaSum / totalPixels / 255) * 100),
      });
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [status, adjustments, mode, bypass]);

  const shadowsClipping = stats.shadowClipPercent >= 1.5;
  const highlightsClipping = stats.highlightClipPercent >= 1.5;

  return (
    <div
      data-preserve-palette="true"
      className="rounded-2xl border border-stone-800/80 bg-[#141312] p-3 text-stone-200 shadow-inner"
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-2">
          <span className="font-mono uppercase tracking-[0.14em] text-stone-400">
            Histograma
          </span>
          {status === "ready" && (
            <span className="font-mono text-stone-500">
              Luma {stats.avgLuma}%
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Shadow clipping alert dot */}
          <span
            title={`Recorte de negros: ${stats.shadowClipPercent}%`}
            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9px] ${
              shadowsClipping
                ? "bg-sky-500/20 text-sky-300"
                : "text-stone-600"
            }`}
          >
            ◀ {stats.shadowClipPercent > 0 ? `${stats.shadowClipPercent}%` : "0%"}
          </span>

          {/* Mode toggle */}
          <div className="flex rounded-full border border-stone-700/80 bg-stone-900/90 p-0.5 text-[9px]">
            <button
              type="button"
              onClick={() => setMode("rgb")}
              className={`cursor-pointer rounded-full px-2 py-0.5 font-medium transition-colors ${
                mode === "rgb"
                  ? "bg-stone-200 text-stone-950"
                  : "text-stone-400 hover:text-stone-200"
              }`}
            >
              RGB
            </button>
            <button
              type="button"
              onClick={() => setMode("luma")}
              className={`cursor-pointer rounded-full px-2 py-0.5 font-medium transition-colors ${
                mode === "luma"
                  ? "bg-stone-200 text-stone-950"
                  : "text-stone-400 hover:text-stone-200"
              }`}
            >
              Luma
            </button>
          </div>

          {/* Highlight clipping alert dot */}
          <span
            title={`Recorte de altas luces: ${stats.highlightClipPercent}%`}
            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9px] ${
              highlightsClipping
                ? "bg-red-500/20 text-red-300"
                : "text-stone-600"
            }`}
          >
            {stats.highlightClipPercent > 0 ? `${stats.highlightClipPercent}%` : "0%"} ▶
          </span>
        </div>
      </div>

      {status === "cors_blocked" ? (
        <div className="flex h-[86px] flex-col items-center justify-center gap-1 rounded-xl bg-stone-900/70 px-3 text-center text-[11px] text-stone-400">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400/80" aria-hidden="true" />
          <span>
            Histograma en vivo requiere CORS en el origen de la imagen; los
            ajustes de color siguen activos.
          </span>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-xl bg-[#0d0c0b]">
          <canvas
            ref={canvasRef}
            aria-label="Histograma RGB y de luminancia en tiempo real"
            className="block h-[86px] w-full"
          />
          {status === "loading" && (
            <div className="absolute inset-0 flex items-center justify-center text-[10px] text-stone-500">
              Calculando histograma…
            </div>
          )}
        </div>
      )}

      <div className="mt-1.5 flex items-center justify-between px-0.5 font-mono text-[9px] uppercase tracking-wider text-stone-500">
        <span>Negros</span>
        <span>Sombras</span>
        <span>Exposición</span>
        <span>Luces</span>
        <span>Blancos</span>
      </div>
    </div>
  );
}
