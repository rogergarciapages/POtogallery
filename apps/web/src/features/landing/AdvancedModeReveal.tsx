"use client";

import {
  CONTRIBUTOR_PAYOUT_THRESHOLD_EUR,
  CONTRIBUTOR_POOL_BASE_SHARE,
  CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS,
  CONTRIBUTOR_POOL_SCALE_SHARE,
  FOUNDER_SLOTS_TOTAL,
  PLAN_CATALOG,
  type StorageLocation,
  type StorageProvider,
} from "@potoalbum/album-schema";
import {
  ArrowRight,
  Check,
  Coins,
  Copy,
  GitBranch,
  HardDrive,
  Lock,
  Sparkles,
  Terminal,
  Undo2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import {
  LANDING_HERO_ALBUM,
  MODULAR_STORAGE_LOCATIONS,
} from "@/features/landing/landing-showcase";

const PROVIDER_LABELS: Record<
  StorageProvider,
  { label: string; summary: string }
> = {
  local: {
    label: "Local",
    summary: "Copia en disco o servidor propio sin depender de terceros.",
  },
  gcp: {
    label: "Google Cloud",
    summary: "Almacenamiento de objetos con trazabilidad por viaje.",
  },
  aws: {
    label: "AWS",
    summary: "Preservación de larga duración y control de retención real.",
  },
};

const GIT_WORKFLOW_SNIPPET = `# 1. Crea una rama para el viaje o colección
git checkout -b trip/costa-brava-otono

# 2. Añade las fotos y actualiza el manifiesto Trip / Album
cp ~/Exports/costa-brava/*.jpg albums/costa-brava/
potoalbum sync --trip costa-brava-otono --strip-gps

# 3. Valida contratos estrictos con Zod (@potoalbum/album-schema)
pnpm --filter @potoalbum/album-schema test

# 4. Versiona y publica tu álbum con historial verificable
git add albums/costa-brava/ && git commit -m "feat(trip): añadir selección Costa Brava"
git push origin trip/costa-brava-otono`;

/**
 * Interactive in-place reveal component separating calm photography UX from
 * advanced technical capabilities for photographers and developers.
 *
 * - Closed by default: zero infrastructure jargon visible on initial page load.
 * - Open on click: transforms smoothly in-place (honoring prefers-reduced-motion)
 *   into 4 verifiable technical blocks + clean toggle back to serene mode.
 */
export function AdvancedModeReveal() {
  const [expanded, setExpanded] = useState(false);
  const [selectedProvider, setSelectedProvider] =
    useState<StorageProvider>("gcp");
  const [copiedGit, setCopiedGit] = useState(false);
  const headingId = useId();
  const panelId = useId();
  const containerRef = useRef<HTMLElement | null>(null);

  const activeStorage: StorageLocation =
    MODULAR_STORAGE_LOCATIONS[selectedProvider];
  const sampleExif = LANDING_HERO_ALBUM.assets[0]?.exif;

  const handleToggle = (next: boolean) => {
    setExpanded(next);
    if (!next && containerRef.current) {
      containerRef.current.scrollIntoView({
        behavior: "auto",
        block: "nearest",
      });
    }
  };

  const handleCopyGit = async () => {
    try {
      await navigator.clipboard.writeText(GIT_WORKFLOW_SNIPPET);
      setCopiedGit(true);
      setTimeout(() => setCopiedGit(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <section
      ref={containerRef}
      aria-labelledby={headingId}
      className="mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-24"
    >
      <div className="hl-p4 relative overflow-hidden rounded-[2rem] p-7 shadow-xs sm:p-11">
        {/* Ambient mood glow (Priority 4) */}
        <div
          aria-hidden="true"
          style={{ backgroundColor: "var(--hl-glow)" }}
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl"
        />

        {!expanded ? (
          /* CLOSED STATE (TEASER): calm, inviting, zero infra jargon */
          <div className="poto-reveal relative flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="hl-p3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Solo si te pica la curiosidad</span>
              </span>
              <h2
                id={headingId}
                className="mt-4 font-[family-name:var(--font-serif)] text-3xl leading-tight text-stone-900 sm:text-4xl"
              >
                No te imaginas las opciones avanzadas para fotógrafos y devs. Te
                va a encantar.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-600">
                Por defecto todo permanece en calma. Si quieres ver qué hay bajo
                el capó —costes reales, arquitectura modular, flujo con Git y
                recompensas por contribuir— despliégalo aquí mismo.
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
              <button
                type="button"
                aria-expanded={false}
                aria-controls={panelId}
                onClick={() => handleToggle(true)}
                className="hl-p1 inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold"
              >
                <span>Descubrir opciones avanzadas</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-[11px] text-stone-500">
                Se abre aquí mismo · Puedes volver al modo sereno en 1 clic
              </span>
            </div>
          </div>
        ) : (
          /* OPEN STATE (IN-PLACE TRANSFORMATION): 4 verifiable technical blocks */
          <div id={panelId} className="poto-reveal relative space-y-8">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--hairline)] pb-6 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <span className="hl-p3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
                  <Terminal className="h-3 w-3" aria-hidden="true" />
                  <span>Modo avanzado · Fotógrafos y devs</span>
                </span>
                <h2
                  id={headingId}
                  className="mt-3 font-[family-name:var(--font-serif)] text-3xl leading-tight text-stone-900 sm:text-4xl"
                >
                  Bajo el capó: control real, costes honestos y arquitectura
                  abierta
                </h2>
              </div>

              <button
                type="button"
                aria-expanded={true}
                aria-controls={panelId}
                onClick={() => handleToggle(false)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-stone-800 transition-colors hover:border-stone-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Volver al modo sereno</span>
              </button>
            </div>

            {/* 4 verifiable technical blocks */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Block A: Low cost & transparent storage */}
              <article className="flex flex-col justify-between rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="hl-p3 inline-flex h-9 w-9 items-center justify-center rounded-2xl">
                      <Coins className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                      Costes bajos y almacenamiento transparente
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-600">
                    Guardar fotografías en almacenamiento de objetos en la nube
                    cuesta{" "}
                    <strong className="font-semibold text-stone-900">
                      céntimos por GB al mes
                    </strong>
                    . Por eso ofrecemos{" "}
                    <strong className="font-semibold text-stone-900">
                      {PLAN_CATALOG.free.storageLimitGb} GB gratis
                    </strong>
                    ,{" "}
                    <strong className="font-semibold text-stone-900">
                      {PLAN_CATALOG.archive.storageLimitGb} GB
                    </strong>{" "}
                    (Archivo,{" "}
                    {PLAN_CATALOG.archive.annualMonthlyEquivalentEur?.toFixed(2).replace(".", ",")} €/mes en pago anual),{" "}
                    <strong className="font-semibold text-stone-900">
                      {PLAN_CATALOG.photographer_git.storageLimitGb} GB
                    </strong>{" "}
                    (Fotógrafo + Git) y{" "}
                    <strong className="font-semibold text-stone-900">
                      1 TB
                    </strong>{" "}
                    (Estudio), siempre sin anuncios y auditado en{" "}
                    <code className="font-mono text-xs">/transparency</code>.
                  </p>
                  <ul className="mt-4 space-y-2 text-xs text-stone-600">
                    <li className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>{FOUNDER_SLOTS_TOTAL} plazas de fundador</strong>{" "}
                        con tarifa congelada y cuotas equilibradas de
                        almacenamiento + CDN (5 / 200 / 450 / 1.000 GB).
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>
                        Plan Archivo solo anual (34,80 €/año) para evitar 12
                        comisiones fijas de pasarela y proteger margen positivo
                        incluso al 100 % de uso.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 border-t border-[var(--hairline)] pt-4">
                  <Link
                    href="/transparency"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-900 underline decoration-stone-300 underline-offset-4 transition-colors hover:decoration-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
                  >
                    <span>Auditar costes reales en /transparency</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>

              {/* Block B: Modular StorageLocation + EXIF on demand with GPS privacy */}
              <article className="flex flex-col justify-between rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="hl-p3 inline-flex h-9 w-9 items-center justify-center rounded-2xl">
                      <HardDrive className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                      Almacenamiento modular (
                      <code className="font-mono text-base">
                        StorageLocation
                      </code>
                      )
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-600">
                    Arquitectura desacoplada para trabajar con almacenamiento{" "}
                    <strong className="font-semibold text-stone-900">
                      local, Google Cloud o AWS
                    </strong>{" "}
                    con trazabilidad verificable por viaje y metadatos EXIF bajo
                    demanda.
                  </p>

                  {/* Interactive provider switcher */}
                  <div
                    role="group"
                    aria-label="Elegir proveedor de ejemplo para StorageLocation"
                    className="mt-4 inline-flex flex-wrap gap-1.5 rounded-full bg-[var(--surface-subtle)] p-1"
                  >
                    {(["local", "gcp", "aws"] as const).map((provider) => {
                      const active = selectedProvider === provider;
                      return (
                        <button
                          key={provider}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedProvider(provider)}
                          className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)] ${
                            active
                              ? "hl-p2"
                              : "text-stone-600 hover:text-stone-900"
                          }`}
                        >
                          {PROVIDER_LABELS[provider].label}
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-2 text-xs text-stone-500">
                    {PROVIDER_LABELS[selectedProvider].summary}
                  </p>

                  <pre className="mt-3 overflow-x-auto rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-3.5 font-mono text-[11px] leading-relaxed text-stone-800">
                    <code>
                      {JSON.stringify(
                        {
                          provider: activeStorage.provider,
                          storageClass: activeStorage.storageClass,
                          objectKey: activeStorage.objectKey,
                          bytes: activeStorage.bytes,
                          traceId: activeStorage.traceId,
                        },
                        null,
                        2,
                      )}
                    </code>
                  </pre>
                </div>

                {sampleExif && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2.5 text-[11px] text-stone-600">
                    <span>
                      EXIF bajo demanda:{" "}
                      <strong className="text-stone-900">
                        {sampleExif.cameraMake} {sampleExif.cameraModel} ·{" "}
                        {sampleExif.lensModel} · f/{sampleExif.apertureFNumber}{" "}
                        · ISO {sampleExif.iso}
                      </strong>
                    </span>
                    <span className="hl-p3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      <span>GPS eliminado por defecto</span>
                    </span>
                  </div>
                )}
              </article>

              {/* Block C: Git Workflow for Trips & Albums + Zod validation */}
              <article className="flex flex-col justify-between rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="hl-p3 inline-flex h-9 w-9 items-center justify-center rounded-2xl">
                        <GitBranch className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <h3 className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                        Flujo Git para fotos, galerías y viajes
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyGit()}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-subtle)] px-3 py-1 text-[11px] font-medium text-stone-700 transition-colors hover:border-stone-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
                    >
                      {copiedGit ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-stone-600">
                    Versiona, añade o actualiza un{" "}
                    <code className="font-mono text-xs text-stone-900">
                      Trip
                    </code>{" "}
                    o un{" "}
                    <code className="font-mono text-xs text-stone-900">
                      Album
                    </code>{" "}
                    directamente desde tu terminal con validación estricta en
                    Zod (
                    <code className="font-mono text-xs text-stone-900">
                      @potoalbum/album-schema
                    </code>
                    ).
                  </p>

                  <pre className="mt-4 overflow-x-auto rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-4 font-mono text-[11px] leading-relaxed text-stone-800">
                    <code>{GIT_WORKFLOW_SNIPPET}</code>
                  </pre>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-4 text-xs">
                  <span className="text-stone-500">
                    CLI sin dependencias + GitHub Actions + Dry-run
                  </span>
                  <Link
                    href="/account?tab=git"
                    className="inline-flex items-center gap-1.5 font-semibold text-stone-900 underline decoration-stone-300 underline-offset-4 hover:decoration-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
                  >
                    <span>Configurar token y guía Git Pro</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>

              {/* Block D: Extensibility & Contributor Rewards */}
              <article className="flex flex-col justify-between rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="hl-p3 inline-flex h-9 w-9 items-center justify-center rounded-2xl">
                      <Users className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                      Extensibilidad y recompensas para devs
                    </h3>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-stone-600">
                    POtoalbum crece por módulos aislados sobre un contrato
                    común. Si construyes un nuevo módulo, integrador o mejora de
                    rendimiento y se acepta en producción, participas en el{" "}
                    <strong className="font-semibold text-stone-900">
                      programa de colaboradores con reparto económico
                    </strong>{" "}
                    trazable según el peso real de cada módulo (
                    <code className="font-mono text-xs text-stone-900">
                      revenue-ledger
                    </code>
                    ).
                  </p>

                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5">
                      <p className="text-xs font-semibold text-stone-900">
                        Módulos desacoplados
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-stone-600">
                        Contratos validados con Zod y aislamiento limpio para
                        iterar sin romper la experiencia base.
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5">
                      <p className="text-xs font-semibold text-stone-900">
                        Fondo del {(CONTRIBUTOR_POOL_BASE_SHARE * 100).toFixed(0)}{" "}
                        % → {(CONTRIBUTOR_POOL_SCALE_SHARE * 100).toFixed(0)} %
                        sobre margen bruto real
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-stone-600">
                        {(CONTRIBUTOR_POOL_BASE_SHARE * 100).toFixed(0)} % base
                        tras descontar Stripe, almacenamiento y CDN, subiendo
                        automáticamente al{" "}
                        {(CONTRIBUTOR_POOL_SCALE_SHARE * 100).toFixed(0)} % al
                        superar {CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS}{" "}
                        suscriptores de pago (umbral de pago:{" "}
                        {CONTRIBUTOR_PAYOUT_THRESHOLD_EUR} €).
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-4 text-xs">
                  <span className="text-stone-500">
                    Monorepo TypeScript · Next.js · Zod
                  </span>
                  <Link
                    href="/transparency"
                    className="inline-flex items-center gap-1.5 font-semibold text-stone-900 underline decoration-stone-300 underline-offset-4 hover:decoration-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
                  >
                    <span>Ver pesos y métricas públicas</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
