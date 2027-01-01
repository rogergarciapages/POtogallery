"use client";

import {
  CONTRIBUTOR_PAYOUT_THRESHOLD_EUR,
  CONTRIBUTOR_POOL_BASE_SHARE,
  CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS,
  CONTRIBUTOR_POOL_SCALE_SHARE,
  FOUNDER_SLOTS_TOTAL,
  MARKETPLACE_MIN_PRICE_EUR,
  PLAN_CATALOG,
  type StorageLocation,
  type StorageProvider,
} from "@potoalbum/album-schema";
import {
  ArrowRight,
  Check,
  Coins,
  HardDrive,
  Lock,
  ShieldCheck,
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
    label: "AWS S3",
    summary: "Preservación multi-región por país y control de retención real.",
  },
  "cloudflare-r2": {
    label: "Cloudflare R2",
    summary: "Entrega CDN global con 0 €/GB de tráfico saliente para alto tráfico.",
  },
};

/**
 * Interactive in-place reveal component separating calm photography UX from
 * deep infrastructure, contract, and economics details (zero duplication with
 * GitWorkflowVisualizer above).
 *
 * - Closed by default: zero infrastructure jargon visible on initial page load.
 * - Open on click: transforms smoothly in-place (honoring prefers-reduced-motion)
 *   into 4 verifiable pillars: transparent cloud costs, modular StorageLocation + EXIF,
 *   Zod + real Stripe balance_transaction accounting, and tiered contributor pool.
 */
export function AdvancedModeReveal() {
  const [expanded, setExpanded] = useState(false);
  const [selectedProvider, setSelectedProvider] =
    useState<StorageProvider>("gcp");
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

  return (
    <section
      ref={containerRef}
      aria-labelledby={headingId}
      className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16"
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
                <span>Arquitectura y cuentas abiertas</span>
              </span>
              <h2
                id={headingId}
                className="mt-4 font-[family-name:var(--font-serif)] text-3xl leading-tight text-stone-900 sm:text-4xl"
              >
                ¿Quieres ver cómo funciona bajo el capó? Costes reales, nube
                modular y reparto para devs.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-600">
                Por defecto todo permanece en calma. Si te interesa la
                arquitectura —trazabilidad en Google Cloud y AWS, contratos Zod,
                auditoría real de Stripe y el fondo de colaboradores— despliégalo
                aquí mismo.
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
                <span>Ver arquitectura y costes reales</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-[11px] text-stone-500">
                Se abre aquí mismo · Puedes volver al modo sereno en 1 clic
              </span>
            </div>
          </div>
        ) : (
          /* OPEN STATE (IN-PLACE TRANSFORMATION): 4 non-overlapping technical & economic blocks */
          <div id={panelId} className="poto-reveal relative space-y-8">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--hairline)] pb-6 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <span className="hl-p3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
                  <Terminal className="h-3 w-3" aria-hidden="true" />
                  <span>Bajo el capó · Infraestructura y transparencia</span>
                </span>
                <h2
                  id={headingId}
                  className="mt-3 font-[family-name:var(--font-serif)] text-3xl leading-tight text-stone-900 sm:text-4xl"
                >
                  Control real en la nube, contratos estrictos y margen auditable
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

            {/* 4 verifiable non-overlapping technical blocks */}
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
                    {PLAN_CATALOG.archive.annualMonthlyEquivalentEur
                      ?.toFixed(2)
                      .replace(".", ",")}{" "}
                    €/mes en pago anual),{" "}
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
                        <strong>
                          {FOUNDER_SLOTS_TOTAL} plazas de fundador
                        </strong>{" "}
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
                    Arquitectura desacoplada{" "}
                    <strong className="font-semibold text-stone-900">
                      Powered by Google &amp; AWS
                    </strong>{" "}
                    para trabajar con almacenamiento local, Google Cloud o AWS
                    multi-región con trazabilidad verificable por viaje y EXIF
                    bajo demanda.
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
                          region: activeStorage.region,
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

              {/* Block C: Strict Zod Contracts & Real Stripe Accounting (Zero Git duplication!) */}
              <article className="flex flex-col justify-between rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="hl-p3 inline-flex h-9 w-9 items-center justify-center rounded-2xl">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                      Contratos Zod y contabilidad real de Stripe
                    </h3>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-stone-600">
                    Cada viaje, álbum, cuota y cobro se valida contra una fuente
                    única en{" "}
                    <code className="font-mono text-xs text-stone-900">
                      @potoalbum/album-schema
                    </code>{" "}
                    con TypeScript estricto y cero estimaciones inventadas.
                  </p>

                  <ul className="mt-4 space-y-2.5 text-xs text-stone-600">
                    <li className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Stripe Connect Direct Charges:</strong> ventas
                        del marketplace desde {MARKETPLACE_MIN_PRICE_EUR} € con
                        comisión del 8 % (Gratis/Archivo) o 3 % (Fotógrafo +
                        Git / Estudio).
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Comisiones reales por webhook:</strong> leemos{" "}
                        <code className="font-mono text-[11px]">
                          balance_transaction.fee
                        </code>{" "}
                        y{" "}
                        <code className="font-mono text-[11px]">
                          fee_details
                        </code>{" "}
                        directamente de Stripe al calcular el margen bruto real.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>RLS estricto en PostgreSQL:</strong> tus tokens
                        Git se almacenan solo como hash{" "}
                        <code className="font-mono text-[11px]">SHA-256</code>{" "}
                        y cada foto se deduplica antes de subirla.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-4 text-xs">
                  <span className="text-stone-500">
                    Next.js App Router · React 19 · Zod
                  </span>
                  <Link
                    href="/account?tab=git"
                    className="inline-flex items-center gap-1.5 font-semibold text-stone-900 underline decoration-stone-300 underline-offset-4 hover:decoration-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
                  >
                    <span>Generar token y guía Git Pro</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>

              {/* Block D: Extensibility & Tiered Contributor Pool */}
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
                    gitphoto crece por módulos aislados sobre un contrato común.
                    Si construyes un nuevo módulo, integrador o mejora de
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
                    Monorepo TypeScript · Sin margen negativo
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
