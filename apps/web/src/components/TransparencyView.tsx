import {
  CONTRIBUTOR_PAYOUT_THRESHOLD_EUR,
  CONTRIBUTOR_POOL_BASE_SHARE,
  CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS,
  CONTRIBUTOR_POOL_SCALE_SHARE,
  FOUNDER_SLOTS_TOTAL,
  type ContributorPoolBreakdown,
  type TransparencyAggregate,
} from "@potoalbum/album-schema";
import Link from "next/link";
import { PlansCatalogTable } from "@/features/monetization/PlansCatalogTable";

interface TransparencyViewProps {
  aggregate: TransparencyAggregate;
  contributorPool: ContributorPoolBreakdown;
  founderSlotsClaimed: number;
  isAuthenticated?: boolean;
  isLiveData?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatEur(value: number): string {
  return `${value.toFixed(2).replace(".", ",")} €`;
}

function formatQuotaValue(value: number, unit: string): string {
  if (unit === "bytes") return formatBytes(value);
  if (unit === "days") return `${value} días`;
  if (unit === "shares") return `${value} sesiones`;
  if (unit === "commits") return `${value} registros`;
  return `${value} uds.`;
}

export function TransparencyView({
  aggregate,
  contributorPool,
  founderSlotsClaimed,
  isAuthenticated = false,
  isLiveData = false,
}: TransparencyViewProps) {
  const activeSharePct = Math.round(contributorPool.appliedShare * 100);
  const baseSharePct = Math.round(CONTRIBUTOR_POOL_BASE_SHARE * 100);
  const scaleSharePct = Math.round(CONTRIBUTOR_POOL_SCALE_SHARE * 100);
  const isScaleTierActive =
    contributorPool.activePaidSubscribers >
    CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-8 sm:pt-14">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.18em] text-stone-500">
            {isLiveData
              ? `Datos agregados reales y anónimos · Periodo ${aggregate.period}`
              : `Datos agregados de referencia · Periodo ${aggregate.period}`}
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-serif)] text-4xl text-stone-900 sm:text-5xl">
            Transparencia y trazabilidad
          </h1>
          <p className="mt-3 text-base leading-relaxed text-stone-600">
            Resumen público validado con{" "}
            <code className="rounded bg-stone-200/70 px-1.5 py-0.5 text-xs">
              @potoalbum/album-schema
            </code>
            . Sin datos personales: volumen agregado en nube, fórmula escalonada
            del fondo de colaboradores ({baseSharePct} % base →{" "}
            {scaleSharePct} % al superar{" "}
            {CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS} suscriptores de pago),
            planes sin anuncios y pesos para{" "}
            <code className="rounded bg-stone-200/70 px-1.5 py-0.5 text-xs">
              revenue-ledger
            </code>
            .
          </p>
        </div>

        {isAuthenticated && (
          <Link
            href="/admin"
            className="inline-flex shrink-0 items-center rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-stone-800 transition-colors hover:border-stone-400"
          >
            Abrir panel interno /admin →
          </Link>
        )}
      </section>

      {/* Summary cards */}
      <section
        aria-label="Métricas agregadas"
        className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-4"
      >
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Álbumes activos</p>
          <p className="mt-2 text-3xl font-light text-stone-900">
            {aggregate.activeAlbumsCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Recuerdos almacenados</p>
          <p className="mt-2 text-3xl font-light text-stone-900">
            {aggregate.storedMemoriesCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Volumen total verificado</p>
          <p className="mt-2 text-3xl font-light text-stone-900">
            {formatBytes(aggregate.totalStoredBytes)}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Plazas de fundador</p>
          <p className="mt-2 text-3xl font-light text-stone-900">
            {Math.max(0, FOUNDER_SLOTS_TOTAL - founderSlotsClaimed)}{" "}
            <span className="text-base text-stone-400">
              / {FOUNDER_SLOTS_TOTAL}
            </span>
          </p>
        </div>
      </section>

      {/* Tiered Contributor Pool (15% base -> 20% > 500 paid subscribers) over real gross margin */}
      <section
        aria-labelledby="contributor-pool-heading"
        className="mt-12 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
              Fondo de colaboradores · Tramo activo: {activeSharePct} % sobre
              margen bruto real
            </p>
            <h2
              id="contributor-pool-heading"
              className="mt-2 font-[family-name:var(--font-serif)] text-2xl text-stone-900 sm:text-3xl"
            >
              {baseSharePct} % base y {scaleSharePct} % automático al superar{" "}
              {CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS} suscriptores de pago
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="hl-p3 inline-flex shrink-0 items-center rounded-full px-3.5 py-1.5 text-xs font-semibold">
              Tramo activo: {activeSharePct} %
            </span>
            <span className="inline-flex shrink-0 items-center rounded-full border border-[var(--hairline)] bg-[var(--surface-subtle)] px-3.5 py-1.5 text-xs font-medium text-stone-700">
              Umbral mínimo de pago: {CONTRIBUTOR_PAYOUT_THRESHOLD_EUR} €
            </span>
          </div>
        </div>

        {/* Anonymous aggregate progress toward 500 paid subscribers */}
        <div className="mt-5 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-stone-800">
              Progreso hacia el tramo del {scaleSharePct} % (conteo agregado y
              anónimo)
            </span>
            <span className="font-mono font-semibold text-stone-900">
              {contributorPool.activePaidSubscribers} /{" "}
              {CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS} suscriptores de pago (
              {contributorPool.scaleProgressPercent.toFixed(1)} %)
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all"
              style={{
                width: `${Math.max(
                  contributorPool.scaleProgressPercent,
                  contributorPool.activePaidSubscribers > 0 ? 3 : 0,
                )}%`,
              }}
            />
          </div>
          <p className="mt-2 text-[11px] text-stone-500">
            {isScaleTierActive
              ? `Umbral superado (> ${CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS} suscriptores de pago): el fondo aplica automáticamente el ${scaleSharePct} % del margen bruto real.`
              : `Faltan ${contributorPool.subscribersRemainingForScale} suscriptores de pago activos para activar automáticamente el tramo del ${scaleSharePct} % (conteo agregado, sin datos personales).`}
          </p>
        </div>

        <div className="mt-4 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-4 font-mono text-xs leading-relaxed text-stone-800">
          <p>
            margenBrutoReal = ingresosNetosSuscripciones − comisionesRealesStripe
            − costeAlmacenamiento − costeTraficoCDN
          </p>
          <p className="mt-1">
            tramoActivo = suscriptoresPagoActivos &gt;{" "}
            {CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS} ? 0,20 : 0,15 →{" "}
            <strong>
              {contributorPool.appliedShare.toFixed(2).replace(".", ",")}
            </strong>{" "}
            ({activeSharePct} %)
          </p>
          <p className="mt-1">
            fondoColaboradores = max(0, round(margenBrutoReal × tramoActivo, 2))
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-6">
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
            <p className="text-[11px] text-stone-500">Suscripciones netas</p>
            <p className="mt-1.5 font-mono text-lg font-semibold text-stone-900">
              {formatEur(contributorPool.netSubscriptionRevenueEur)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
            <p className="text-[11px] text-stone-500">
              Comisiones Stripe reales
            </p>
            <p className="mt-1.5 font-mono text-lg font-semibold text-rose-700">
              −{formatEur(contributorPool.actualStripeFeesEur)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
            <p className="text-[11px] text-stone-500">Coste almacenamiento</p>
            <p className="mt-1.5 font-mono text-lg font-semibold text-rose-700">
              −{formatEur(contributorPool.storageCostEur)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
            <p className="text-[11px] text-stone-500">Coste tráfico CDN</p>
            <p className="mt-1.5 font-mono text-lg font-semibold text-rose-700">
              −{formatEur(contributorPool.cdnEgressCostEur)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
            <p className="text-[11px] text-stone-500">Margen bruto real</p>
            <p
              className={`mt-1.5 font-mono text-lg font-semibold ${
                contributorPool.grossMarginEur >= 0
                  ? "text-stone-900"
                  : "text-rose-700"
              }`}
            >
              {formatEur(contributorPool.grossMarginEur)}
            </p>
          </div>
          <div className="hl-p4 rounded-2xl border border-[var(--hl-border)] p-4">
            <p className="text-[11px] font-medium text-stone-700">
              Fondo {activeSharePct} % colaboradores
            </p>
            <p className="mt-1.5 font-mono text-lg font-bold text-stone-900">
              {formatEur(contributorPool.contributorPoolEur)}
            </p>
            <p className="mt-1 text-[10px] text-stone-600">
              {contributorPool.isPayoutEligible
                ? "Desembolso habilitado (>= 50 €)"
                : `Acumulando hasta ${CONTRIBUTOR_PAYOUT_THRESHOLD_EUR} €`}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-stone-500">
          Las comisiones de pasarela se leen directamente de{" "}
          <code className="font-mono">balance_transaction.fee</code> y{" "}
          <code className="font-mono">fee_details</code> del webhook de Stripe
          (nunca estimaciones fijas). Si el margen bruto fuese negativo, el
          fondo aporta 0,00 € para evitar escenarios deficitarios.
        </p>
      </section>

      {/* Plans Catalog + 100 Founder Slots */}
      <section aria-label="Catálogo oficial de planes" className="mt-14">
        <PlansCatalogTable
          isAuthenticated={isAuthenticated}
          founderSlotsClaimed={founderSlotsClaimed}
        />
      </section>

      {/* Cloud storage distribution */}
      <section aria-labelledby="cloud-heading" className="mt-14">
        <h2
          id="cloud-heading"
          className="text-sm font-semibold uppercase tracking-[0.12em] text-stone-500"
        >
          Distribución real en nube (GCP / AWS)
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {aggregate.cloudDistribution.map((entry) => (
            <div
              key={`${entry.provider}-${entry.region}`}
              className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5"
            >
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold uppercase text-stone-900">
                  {entry.provider} · {entry.region}
                </span>
                <span className="text-sm text-stone-600">
                  {entry.sharePercent.toFixed(1)}%
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                <div
                  className="h-full rounded-full bg-stone-800"
                  style={{ width: `${entry.sharePercent}%` }}
                />
              </div>
              <p className="mt-3 text-xs text-stone-500">
                {formatBytes(entry.totalBytes)} · {entry.objectCount} objetos
                verificados
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Independent Quotas & revenue-ledger reference */}
      <section aria-labelledby="quotas-heading" className="mt-12">
        <h2
          id="quotas-heading"
          className="text-sm font-semibold uppercase tracking-[0.12em] text-stone-500"
        >
          Cuotas independientes y referencia de peso (revenue-ledger)
        </h2>
        <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-[var(--hairline)] bg-stone-50/70 text-xs text-stone-500">
              <tr>
                <th className="px-5 py-3 font-medium">Cuota</th>
                <th className="px-5 py-3 font-medium">Uso agregado</th>
                <th className="px-5 py-3 font-medium">Peso revenue-ledger</th>
                <th className="hidden px-5 py-3 font-medium sm:table-cell">
                  Criterio de atribución
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {aggregate.quotaAggregates.map((quota) => {
                const ledger = aggregate.revenueLedgerReference.find(
                  (ref) => ref.category === quota.category,
                );
                return (
                  <tr key={quota.category}>
                    <td className="px-5 py-3.5 font-medium text-stone-900">
                      {quota.label}
                    </td>
                    <td className="px-5 py-3.5 text-stone-600">
                      {formatQuotaValue(quota.aggregateUsed, quota.unit)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-stone-800">
                      {(quota.revenueLedgerWeight * 100).toFixed(0)}%
                    </td>
                    <td className="hidden px-5 py-3.5 text-xs text-stone-500 sm:table-cell">
                      {ledger?.basis ?? "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
