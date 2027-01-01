"use client";

import {
  ArrowRight,
  Check,
  CheckCircle2,
  GitBranch,
  GitCommitHorizontal,
  Globe,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";

interface WorkflowStep {
  id: number;
  shortLabel: string;
  command: string;
  summary: string;
  terminalLines: readonly {
    text: string;
    tone?: "muted" | "added" | "success" | "accent";
  }[];
}

const WORKFLOW_STEPS: readonly WorkflowStep[] = [
  {
    id: 1,
    shortLabel: "1. Rama",
    command: "git checkout -b trip/islandia",
    summary: "Crea una rama limpia para preparar el viaje sin tocar el álbum publicado.",
    terminalLines: [
      { text: "Switched to a new branch 'trip/islandia'", tone: "accent" },
      { text: "✓ Manifiesto inicializado: albums/islandia/trip.json", tone: "muted" },
    ],
  },
  {
    id: 2,
    shortLabel: "2. Fotos",
    command: "gitphoto sync --trip islandia --strip-gps",
    summary: "Deduplica por SHA-256, sube directo a nube y elimina coordenadas GPS.",
    terminalLines: [
      { text: "+ 01-vestrahorn-shore.jpg   87 KB · SHA-256 verificado", tone: "added" },
      { text: "+ 02-kallur-lighthouse.jpg 124 KB · SHA-256 verificado", tone: "added" },
      { text: "+ 03-kirkjufell-ice.jpg     92 KB · SHA-256 verificado", tone: "added" },
      { text: "✓ GPS eliminado en 3/3 fotografías · 0 duplicadas", tone: "success" },
    ],
  },
  {
    id: 3,
    shortLabel: "3. Nota",
    command: 'git add diario.md && git commit -m "feat(trip): luz del norte"',
    summary: "Añade relatos en Markdown tipográfico y valida el esquema con Zod.",
    terminalLines: [
      { text: "+ albums/islandia/diario.md (Bodoni · nota editorial)", tone: "added" },
      { text: "✓ Contrato validado contra @potoalbum/album-schema", tone: "success" },
      { text: "[trip/islandia a1b2c3d] feat(trip): luz del norte", tone: "accent" },
    ],
  },
  {
    id: 4,
    shortLabel: "4. Publicar",
    command: "git push origin trip/islandia",
    summary: "Publica el viaje con historial de commits y enlace listo para compartir.",
    terminalLines: [
      { text: "Counting objects: 5, done. Writing objects: 100%", tone: "muted" },
      { text: "✓ Commit a1b2c3d sincronizado en gitphoto.com", tone: "success" },
      { text: "→ Galería publicada: https://gitphoto.com/g/islandia", tone: "accent" },
    ],
  },
] as const;

const PREVIEW_PHOTOS = [
  {
    src: "/landing-gallery/01-vestrahorn-shore.jpg",
    alt: "Marea lenta frente a Vestrahorn",
    caption: "Vestrahorn",
    width: 937,
    height: 528,
  },
  {
    src: "/landing-gallery/02-kallur-lighthouse.jpg",
    alt: "Faro de Kallur en las Islas Feroe",
    caption: "Kallur",
    width: 1032,
    height: 601,
  },
  {
    src: "/landing-gallery/03-kirkjufell-ice.jpg",
    alt: "Burbujas congeladas frente a Kirkjufell",
    caption: "Kirkjufell",
    width: 424,
    height: 642,
  },
] as const;

/**
 * Interactive visual showcase placed directly below the editorial Bento gallery.
 * Inspired by split terminal-to-live-preview orchestration mechanics, tailored
 * strictly to gitphoto's calm editorial aesthetic, Mood palettes, and Light/Dark themes.
 */
export function GitWorkflowVisualizer({
  isAuthenticated = false,
}: {
  isAuthenticated?: boolean;
}) {
  // Start visually complete (Step 4) so scrolling visitors immediately see a rich gallery;
  // clicking "Reproducir demo" smoothly replays from Step 1 -> 4.
  const [activeStep, setActiveStep] = useState<number>(4);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const headingId = useId();

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => {
        if (prev >= 4) {
          setIsPlaying(false);
          return 4;
        }
        return prev + 1;
      });
    }, 1850);

    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const handlePlayToggle = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    setActiveStep(1);
    setIsPlaying(true);
  };

  const handleSelectStep = (stepId: number) => {
    setIsPlaying(false);
    setActiveStep(stepId);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setActiveStep(1);
  };

  const currentStep =
    WORKFLOW_STEPS.find((s) => s.id === activeStep) ?? WORKFLOW_STEPS[0]!;
  const showPhotos = activeStep >= 2;
  const showNote = activeStep >= 3;
  const isPublished = activeStep >= 4;

  return (
    <section
      aria-labelledby={headingId}
      className="mx-auto max-w-6xl px-4 py-14 sm:px-8 sm:py-20"
    >
      {/* Calm editorial header */}
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <span className="hl-p3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
            <GitBranch className="h-3 w-3" aria-hidden="true" />
            <span>Opcional · También desde tu terminal</span>
          </span>
          <h2
            id={headingId}
            className="mt-4 font-[family-name:var(--font-serif)] text-3xl leading-tight text-stone-900 sm:text-4xl lg:text-[2.6rem]"
          >
            Tu álbum funciona con arrastrar y soltar. Y si usas Git, también
            habla tu idioma.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base">
            Versiona viajes por ramas, sube fotografías nuevas sin duplicados ni
            GPS y añade notas en Markdown. Pulsa cada paso o reproduce la demo
            para ver cómo reacciona la galería en directo.
          </p>
        </div>

        {/* Playback controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePlayToggle}
            className="hl-p1 inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pausar demo</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reproducir demo</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            aria-label="Reiniciar al paso 1"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium text-stone-700 transition-colors hover:border-stone-400 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Paso 1</span>
          </button>
        </div>
      </div>

      {/* Interactive Split-Screen: Terminal (Left) <-> Live Gallery Preview (Right) */}
      <div className="mt-8 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN: Clean Interactive Terminal & Step Selector */}
        <div className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] shadow-xs lg:col-span-6">
          <div>
            {/* Subtle window bar with live branch lineage */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] bg-[var(--surface-subtle)] px-5 py-3.5">
              <div className="flex items-center gap-2 text-xs text-stone-600">
                <Terminal className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span className="font-mono font-medium text-stone-900">
                  ~/gitphoto-albums
                </span>
              </div>

              {/* Visual branch lineage pill */}
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px] text-stone-600">
                <span className="opacity-70">main</span>
                <span aria-hidden="true" className="text-[var(--accent)]">
                  →
                </span>
                <span className="font-semibold text-stone-900">
                  trip/islandia
                </span>
                {activeStep >= 3 && (
                  <span className="hl-p3 ml-1 rounded-full px-1.5 py-0.2 text-[10px] font-semibold">
                    a1b2c3d
                  </span>
                )}
              </div>
            </div>

            {/* 4 Clickable Command Steps */}
            <div
              role="tablist"
              aria-label="Pasos del flujo Git en gitphoto"
              className="grid grid-cols-2 gap-2 border-b border-[var(--hairline)] p-4 sm:grid-cols-4"
            >
              {WORKFLOW_STEPS.map((step) => {
                const isActive = step.id === activeStep;
                const isCompleted = step.id < activeStep;
                return (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectStep(step.id)}
                    className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)] ${
                      isActive
                        ? "hl-p2 shadow-2xs"
                        : isCompleted
                          ? "border border-[var(--hairline)] bg-[var(--surface-subtle)] text-stone-900"
                          : "border border-transparent bg-[var(--canvas)] text-stone-500 hover:border-[var(--hairline)] hover:text-stone-800"
                    }`}
                  >
                    {isCompleted && (
                      <Check
                        className="h-3 w-3 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                    )}
                    <span>{step.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Cumulative Terminal Transcript up to activeStep */}
            <div className="space-y-4 p-5 font-mono text-xs leading-relaxed">
              {WORKFLOW_STEPS.filter((s) => s.id <= activeStep).map((step) => {
                const isCurrent = step.id === activeStep;
                return (
                  <div
                    key={step.id}
                    className={`rounded-2xl border p-3.5 transition-all duration-300 motion-reduce:transition-none ${
                      isCurrent
                        ? "border-[var(--hl-border)] bg-[var(--surface-subtle)]"
                        : "border-[var(--hairline)]/70 bg-[var(--canvas)]/70 opacity-75"
                    }`}
                  >
                    <p className="flex items-start gap-2 text-stone-900">
                      <span
                        aria-hidden="true"
                        className="select-none font-bold text-[var(--accent)]"
                      >
                        $
                      </span>
                      <span className="break-all font-semibold">
                        {step.command}
                      </span>
                    </p>
                    <ul className="mt-2 space-y-1 pl-4 text-[11px]">
                      {step.terminalLines.map((line) => (
                        <li
                          key={line.text}
                          className={
                            line.tone === "added"
                              ? "text-emerald-700"
                              : line.tone === "success"
                                ? "font-medium text-emerald-800"
                                : line.tone === "accent"
                                  ? "font-medium text-stone-900"
                                  : "text-stone-500"
                          }
                        >
                          {line.text}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step summary + CTA footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] bg-[var(--canvas)]/60 px-5 py-3.5 text-xs">
            <p className="max-w-sm text-stone-600">{currentStep.summary}</p>
            <Link
              href={isAuthenticated ? "/account?tab=git" : "/login?mode=signup"}
              className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-stone-900 underline decoration-stone-300 underline-offset-4 hover:decoration-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
            >
              <span>
                {isAuthenticated ? "Configurar Git Pro" : "Probar con GitHub"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* RIGHT COLUMN: Live Transforming gitphoto Gallery Preview */}
        <div className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] shadow-xs lg:col-span-6">
          {/* Simulated gitphoto browser address & status bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] bg-[var(--surface-subtle)] px-5 py-3.5">
            <div className="flex items-center gap-2 text-xs">
              {isPublished ? (
                <Globe
                  className="h-3.5 w-3.5 text-emerald-700"
                  aria-hidden="true"
                />
              ) : (
                <Lock className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
              )}
              <span className="font-mono text-[11px] text-stone-700">
                {isPublished
                  ? "gitphoto.com/g/islandia"
                  : "borrador · trip/islandia"}
              </span>
            </div>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                isPublished
                  ? "bg-emerald-100 text-emerald-900"
                  : "border border-[var(--hairline)] bg-[var(--surface)] text-stone-600"
              }`}
            >
              {isPublished ? (
                <>
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>Publicado</span>
                </>
              ) : (
                <>
                  <GitCommitHorizontal className="h-3 w-3" aria-hidden="true" />
                  <span>Paso {activeStep} de 4</span>
                </>
              )}
            </span>
          </div>

          {/* Live Gallery Canvas */}
          <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
            <div>
              {/* Trip Editorial Title */}
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-stone-500">
                    Islandia · {showPhotos ? "3 fotografías" : "0 fotografías"}
                    {showNote ? " · 1 nota" : ""}
                  </p>
                  <h3 className="mt-1 font-[family-name:var(--font-serif)] text-2xl text-stone-900 sm:text-3xl">
                    Luz del norte
                  </h3>
                </div>
                {showPhotos && (
                  <span className="hl-p3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                    <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>Sin GPS</span>
                  </span>
                )}
              </div>

              {/* Animated Bento Canvas responding to Git commands */}
              {!showPhotos ? (
                <div className="mt-6 flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--hairline)] bg-[var(--canvas)] p-6 text-center">
                  <GitBranch
                    className="h-7 w-7 text-stone-400"
                    aria-hidden="true"
                  />
                  <p className="mt-3 font-[family-name:var(--font-serif)] text-xl text-stone-800">
                    Rama <code className="font-mono text-sm">trip/islandia</code>{" "}
                    preparada
                  </p>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-stone-500">
                    Pulsa <strong>2. Fotos</strong> para sincronizar tus
                    primeras imágenes sin duplicados ni datos GPS.
                  </p>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-12 gap-3">
                  {/* Main wide photo (Vestrahorn) */}
                  <div className="col-span-12 overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] transition-all duration-500 motion-reduce:transition-none sm:col-span-8">
                    <div className="relative aspect-[16/10] w-full">
                      <img
                        src={PREVIEW_PHOTOS[0].src}
                        alt={PREVIEW_PHOTOS[0].alt}
                        width={PREVIEW_PHOTOS[0].width}
                        height={PREVIEW_PHOTOS[0].height}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-2 left-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                        {PREVIEW_PHOTOS[0].caption}
                      </span>
                    </div>
                  </div>

                  {/* Tall vertical photo (Kirkjufell Ice) */}
                  <div className="col-span-6 overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] transition-all duration-500 motion-reduce:transition-none sm:col-span-4">
                    <div className="relative aspect-[3/4] h-full w-full sm:aspect-auto">
                      <img
                        src={PREVIEW_PHOTOS[2].src}
                        alt={PREVIEW_PHOTOS[2].alt}
                        width={PREVIEW_PHOTOS[2].width}
                        height={PREVIEW_PHOTOS[2].height}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-2 left-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                        {PREVIEW_PHOTOS[2].caption}
                      </span>
                    </div>
                  </div>

                  {/* Second wide photo (Kallur) */}
                  <div
                    className={`overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] transition-all duration-500 motion-reduce:transition-none ${
                      showNote ? "col-span-6 sm:col-span-7" : "col-span-6 sm:col-span-12"
                    }`}
                  >
                    <div className="relative aspect-[16/10] h-full w-full">
                      <img
                        src={PREVIEW_PHOTOS[1].src}
                        alt={PREVIEW_PHOTOS[1].alt}
                        width={PREVIEW_PHOTOS[1].width}
                        height={PREVIEW_PHOTOS[1].height}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-2 left-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                        {PREVIEW_PHOTOS[1].caption}
                      </span>
                    </div>
                  </div>

                  {/* Live Typographic Note appearing at Step 3 */}
                  {showNote && (
                    <article
                      data-preserve-palette="true"
                      className="col-span-12 flex flex-col justify-between rounded-2xl border border-stone-200 bg-[#f6f1e7] p-4 text-stone-900 transition-all duration-500 motion-reduce:transition-none sm:col-span-5"
                    >
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-stone-500">
                          diario.md
                        </p>
                        <p className="mt-2 font-[family-name:var(--font-note-bodoni)] text-lg leading-snug text-stone-900">
                          «06:40 — La marea dibuja líneas limpias sobre la arena
                          negra antes del amanecer.»
                        </p>
                      </div>
                      <p className="mt-3 text-[10px] text-stone-500">
                        Tipografía Bodoni · Validado con Zod
                      </p>
                    </article>
                  )}
                </div>
              )}
            </div>

            {/* Live progress bar at bottom of preview */}
            <div className="mt-5 flex items-center justify-between gap-4 border-t border-[var(--hairline)] pt-3.5 text-[11px] text-stone-500">
              <div className="flex-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className="hl-p2-bar h-full rounded-full transition-all duration-500 motion-reduce:transition-none"
                    style={{ width: `${(activeStep / 4) * 100}%` }}
                  />
                </div>
              </div>
              <span className="shrink-0 font-mono">
                {isPublished
                  ? "commit a1b2c3d · sincronizado"
                  : `paso ${activeStep}/4`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
