"use client";

import {
  BADGE_PRIORITY_ORDER,
  CDN_ALERT_THRESHOLD_PERCENT,
  CONTRIBUTOR_PAYOUT_THRESHOLD_EUR,
  CONTRIBUTOR_POOL_BASE_SHARE,
  CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS,
  CONTRIBUTOR_POOL_SCALE_SHARE,
  FOUNDER_SLOTS_TOTAL,
  MARKETPLACE_MIN_PRICE_EUR,
  PLAN_CATALOG,
  PLAN_CATALOG_LIST,
  calculateContributorPoolBreakdown,
  type ContributorPoolBreakdown,
  type PlanId,
} from "@potoalbum/album-schema";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Coins,
  Gauge,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

export interface AdminTripCdnTelemetry {
  tripId: string;
  tripTitle: string;
  ownerLabel: string;
  planId: PlanId;
  storedGb: number;
  monthlyCdnUsedGb: number;
  monthlyCdnLimitGb: number;
  cdnUsagePercent: number;
  isAlert: boolean;
  visibility: string;
  telemetrySource?: "real_cloudflare" | "real_cloudfront" | "estimated";
}

interface AdminOperationsViewProps {
  initialPool: ContributorPoolBreakdown;
  tripsCdn: AdminTripCdnTelemetry[];
  founderSlotsClaimed: number;
  activeSubscriptionsCount: number;
}

function formatEur(val: number): string {
  return `${val.toFixed(2).replace(".", ",")} €`;
}

/**
 * Estimates worst-case 100%-storage monthly direct cost (R2/S3 IA + CDN) per plan
 * to audit that no plan enters negative gross margin even at 100% capacity.
 */
function estimateWorstCaseMarginAtFullStorage(planId: PlanId) {
  const plan = PLAN_CATALOG[planId];
  if (planId === "free") {
    return {
      monthlyRevenueEur: 0,
      stripeFeeMonthlyEur: 0,
      storageCostAt100PctEur: 0.01,
      cdnCostAt100PctEur: 0.05,
      grossMarginEur: -0.06,
      note: "Plan adquisición acotado a 1 GB / 1 viaje / 5 GB CDN",
    };
  }

  const monthlyRevenueEur = plan.annualMonthlyEquivalentEur ?? 0;
  // Annual payment amortizes the single 0.25 € fixed fee across 12 months (~0.02 €/mo) + ~1.5% EEA
  const stripeFeeMonthlyEur = Number(
    (monthlyRevenueEur * 0.015 + 0.25 / 12).toFixed(2),
  );
  // Real object storage (~0.0085 €/GB-month IA/R2) + optimized CDN egress (~0.003 €/GB)
  const storageCostAt100PctEur = Number(
    (plan.storageLimitGb * 0.0085).toFixed(2),
  );
  const cdnCostAt100PctEur = Number(
    (plan.cdnBandwidthLimitGb * 0.003).toFixed(2),
  );
  const grossMarginEur = Number(
    (
      monthlyRevenueEur -
      stripeFeeMonthlyEur -
      storageCostAt100PctEur -
      cdnCostAt100PctEur
    ).toFixed(2),
  );

  return {
    monthlyRevenueEur,
    stripeFeeMonthlyEur,
    storageCostAt100PctEur,
    cdnCostAt100PctEur,
    grossMarginEur,
    note:
      planId === "archive"
        ? "Solo cobro anual (evita 12 × 0,25 €)"
        : "Anual o mensual con margen positivo",
  };
}

export function AdminOperationsView({
  initialPool,
  tripsCdn,
  founderSlotsClaimed,
  activeSubscriptionsCount,
}: AdminOperationsViewProps) {
  const [onlyAlerts, setOnlyAlerts] = useState(false);

  // Interactive gross-margin simulator using the pure calculateContributorPoolBreakdown function
  const [simRevenue, setSimRevenue] = useState(
    String(initialPool.netSubscriptionRevenueEur),
  );
  const [simStripeFees, setSimStripeFees] = useState(
    String(initialPool.actualStripeFeesEur),
  );
  const [simStorageCost, setSimStorageCost] = useState(
    String(initialPool.storageCostEur),
  );
  const [simCdnCost, setSimCdnCost] = useState(
    String(initialPool.cdnEgressCostEur),
  );
  const [simPaidSubscribers, setSimPaidSubscribers] = useState(
    String(initialPool.activePaidSubscribers),
  );

  const simulatedPool = useMemo(() => {
    const rev = Math.max(0, Number(simRevenue) || 0);
    const fees = Math.max(0, Number(simStripeFees) || 0);
    const storage = Math.max(0, Number(simStorageCost) || 0);
    const cdn = Math.max(0, Number(simCdnCost) || 0);
    const subs = Math.max(0, Math.floor(Number(simPaidSubscribers) || 0));
    return calculateContributorPoolBreakdown({
      netSubscriptionRevenueEur: rev,
      actualStripeFeesEur: fees,
      storageCostEur: storage,
      cdnEgressCostEur: cdn,
      activePaidSubscribers: subs,
    });
  }, [
    simRevenue,
    simStripeFees,
    simStorageCost,
    simCdnCost,
    simPaidSubscribers,
  ]);

  const initialSharePct = Math.round(initialPool.appliedShare * 100);
  const simulatedSharePct = Math.round(simulatedPool.appliedShare * 100);
  const baseSharePct = Math.round(CONTRIBUTOR_POOL_BASE_SHARE * 100);
  const scaleSharePct = Math.round(CONTRIBUTOR_POOL_SCALE_SHARE * 100);

  const alertTrips = useMemo(
    () => tripsCdn.filter((t) => t.isAlert),
    [tripsCdn],
  );
  const displayedTrips = onlyAlerts ? alertTrips : tripsCdn;
  const founderRemaining = Math.max(
    0,
    FOUNDER_SLOTS_TOTAL - founderSlotsClaimed,
  );

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-8 sm:pt-14">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
            Panel interno de operaciones · gitphoto
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-serif)] text-4xl text-stone-900 sm:text-5xl">
            Margen bruto, fondo {initialSharePct} % y alertas CDN
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-600">
            Control de rentabilidad al 100 % de almacenamiento, conciliación con{" "}
            <code className="font-mono text-xs">balance_transaction</code> de
            Stripe y monitorización automática de viajes que superen el{" "}
            <strong>{CDN_ALERT_THRESHOLD_PERCENT} %</strong> de su cuota mensual
            de tráfico CDN.
          </p>
        </div>

        <Link
          href="/transparency"
          className="inline-flex shrink-0 items-center rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-stone-800 hover:border-stone-400"
        >
          Ver vista pública /transparency →
        </Link>
      </section>

      {/* Top KPI strip */}
      <section
        aria-label="Resumen operativo"
        className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Alertas CDN (&gt;= 80 %)</p>
          <p
            className={`mt-2 font-mono text-3xl font-semibold ${
              alertTrips.length > 0 ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {alertTrips.length}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            de {tripsCdn.length} viajes monitorizados
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Margen bruto real</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-stone-900">
            {formatEur(initialPool.grossMarginEur)}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            Tras pasarela, storage y CDN
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">
            Fondo colaboradores ({initialSharePct} % activo)
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-stone-900">
            {formatEur(initialPool.contributorPoolEur)}
          </p>
          <p className="mt-1 text-[11px] text-stone-500">
            {baseSharePct} % base · {scaleSharePct} % si &gt;{" "}
            {CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS} pago · Umbral{" "}
            {CONTRIBUTOR_PAYOUT_THRESHOLD_EUR} €
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
          <p className="text-xs text-stone-500">Progreso tramo {scaleSharePct} %</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-stone-900">
            {activeSubscriptionsCount}{" "}
            <span className="text-base text-stone-400">
              / {CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS}
            </span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent)]"
              style={{
                width: `${Math.max(
                  initialPool.scaleProgressPercent,
                  activeSubscriptionsCount > 0 ? 4 : 0,
                )}%`,
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-stone-500">
            Plazas fundador libres: {founderRemaining} / {FOUNDER_SLOTS_TOTAL}
          </p>
        </div>
      </section>

      {/* ALERT BANNER: Trips >= 80% monthly CDN quota */}
      <section aria-labelledby="cdn-alerts-heading" className="mt-10">
        {alertTrips.length > 0 ? (
          <div
            role="alert"
            className="mb-6 rounded-3xl border border-amber-300 bg-amber-50/90 p-5 text-amber-950"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold">
                  Alerta de tráfico CDN: {alertTrips.length}{" "}
                  {alertTrips.length === 1
                    ? "viaje supera"
                    : "viajes superan"}{" "}
                  el {CDN_ALERT_THRESHOLD_PERCENT} % de su cuota mensual
                </h2>
                <p className="text-xs leading-relaxed text-amber-900/90">
                  Revisa estos viajes para prevenir costes de egress no
                  cubiertos o proponer actualización de plan antes de alcanzar
                  el 100 % de la cuota mensual de CDN.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-6 flex items-center gap-3 rounded-3xl border border-emerald-200 bg-emerald-50/80 p-5 text-emerald-950">
            <CheckCircle2
              className="h-5 w-5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <p className="text-xs font-medium">
              Todos los viajes se mantienen por debajo del{" "}
              {CDN_ALERT_THRESHOLD_PERCENT} % de su cuota mensual de tráfico
              CDN.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-stone-500" aria-hidden="true" />
            <h2
              id="cdn-alerts-heading"
              className="text-sm font-semibold uppercase tracking-[0.12em] text-stone-500"
            >
              Monitor de tráfico CDN por viaje (alerta &gt;={" "}
              {CDN_ALERT_THRESHOLD_PERCENT} %)
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filtrar viajes por alerta CDN"
            className="inline-flex rounded-full border border-[var(--hairline)] bg-[var(--surface)] p-1 text-xs"
          >
            <button
              type="button"
              aria-pressed={!onlyAlerts}
              onClick={() => setOnlyAlerts(false)}
              className={`cursor-pointer rounded-full px-3 py-1 font-medium ${
                !onlyAlerts ? "hl-p2" : "text-stone-600"
              }`}
            >
              Todos ({tripsCdn.length})
            </button>
            <button
              type="button"
              aria-pressed={onlyAlerts}
              onClick={() => setOnlyAlerts(true)}
              className={`cursor-pointer rounded-full px-3 py-1 font-medium ${
                onlyAlerts ? "hl-p2" : "text-stone-600"
              }`}
            >
              Alertas &gt;= 80 % ({alertTrips.length})
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-3xl border border-[var(--hairline)] bg-[var(--surface)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[var(--hairline)] bg-[var(--surface-subtle)] text-stone-500">
              <tr>
                <th className="px-5 py-3 font-medium">Viaje</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Almacenado</th>
                <th className="px-4 py-3 font-medium">Tráfico CDN mensual</th>
                <th className="px-4 py-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {displayedTrips.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-stone-500"
                  >
                    No hay viajes en esta vista.
                  </td>
                </tr>
              ) : (
                displayedTrips.map((trip) => {
                  const pct = Math.min(100, Math.round(trip.cdnUsagePercent));
                  return (
                    <tr
                      key={trip.tripId}
                      className={
                        trip.isAlert ? "bg-amber-50/40" : undefined
                      }
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-stone-900">
                          {trip.tripTitle}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {trip.ownerLabel} · {trip.visibility} ·{" "}
                          {trip.telemetrySource === "real_cloudflare"
                            ? "Real · Cloudflare"
                            : trip.telemetrySource === "real_cloudfront"
                              ? "Real · CloudFront"
                              : "Estimado (conectar /api/cdn/ingest)"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-stone-800">
                        {PLAN_CATALOG[trip.planId].name}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-stone-700">
                        {trip.storedGb.toFixed(2)} GB
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-semibold text-stone-900">
                            {trip.monthlyCdnUsedGb.toFixed(1)} /{" "}
                            {trip.monthlyCdnLimitGb} GB
                          </span>
                          <span
                            className={
                              trip.isAlert
                                ? "font-bold text-amber-700"
                                : "text-stone-500"
                            }
                          >
                            {trip.cdnUsagePercent.toFixed(1)} %
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-44 overflow-hidden rounded-full bg-stone-200/80">
                          <div
                            className={`h-full rounded-full ${
                              trip.isAlert ? "bg-amber-600" : "bg-stone-800"
                            }`}
                            style={{ width: `${Math.max(pct, 3)}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {trip.isAlert ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
                            <AlertTriangle
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>Alerta &gt;= 80 %</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-medium text-emerald-900">
                            <CheckCircle2
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>Saludable</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Tiered (15% -> 20% > 500 subs) Gross Margin Formula & Stress Simulator */}
      <section
        aria-labelledby="formula-sim-heading"
        className="mt-12 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal
              className="h-4 w-4 text-stone-500"
              aria-hidden="true"
            />
            <h2
              id="formula-sim-heading"
              className="font-[family-name:var(--font-serif)] text-2xl text-stone-900"
            >
              Simulador de fórmula escalonada ({baseSharePct} % →{" "}
              {scaleSharePct} %) sobre margen bruto real
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSimRevenue("2450");
                setSimStripeFees("68.4");
                setSimStorageCost("180");
                setSimCdnCost("95");
                setSimPaidSubscribers("501");
              }}
              className="cursor-pointer rounded-full border border-[var(--hairline)] bg-[var(--surface-subtle)] px-3 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400"
            >
              Simular tramo {scaleSharePct} % (501 suscriptores)
            </button>
            <button
              type="button"
              onClick={() => {
                setSimRevenue("120");
                setSimStripeFees("14");
                setSimStorageCost("85");
                setSimCdnCost("55");
                setSimPaidSubscribers("28");
              }}
              className="cursor-pointer rounded-full border border-[var(--hairline)] bg-[var(--surface-subtle)] px-3 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400"
            >
              Probar escenario de margen negativo
            </button>
          </div>
        </div>

        <p className="mt-2 text-xs text-stone-600">
          Usa las funciones puras{" "}
          <code className="font-mono">resolveContributorPoolShare</code> y{" "}
          <code className="font-mono">calculateContributorPoolEur</code> de{" "}
          <code className="font-mono">@potoalbum/album-schema</code>. Comisiones
          leídas desde <code className="font-mono">balance_transaction.fee</code>{" "}
          y <code className="font-mono">fee_details</code>.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block text-xs">
            <span className="font-medium text-stone-700">
              Suscripciones netas (€)
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={simRevenue}
              onChange={(e) => setSimRevenue(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 font-mono text-sm text-stone-900"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-stone-700">
              Comisiones Stripe reales (€)
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={simStripeFees}
              onChange={(e) => setSimStripeFees(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 font-mono text-sm text-stone-900"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-stone-700">
              Coste almacenamiento (€)
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={simStorageCost}
              onChange={(e) => setSimStorageCost(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 font-mono text-sm text-stone-900"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-stone-700">
              Coste tráfico CDN (€)
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={simCdnCost}
              onChange={(e) => setSimCdnCost(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 font-mono text-sm text-stone-900"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-stone-700">
              Suscriptores de pago (agregado)
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={simPaidSubscribers}
              onChange={(e) => setSimPaidSubscribers(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 font-mono text-sm text-stone-900"
            />
          </label>
        </div>

        <div className="mt-4 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-stone-700">
              Umbral de salto al {scaleSharePct} % (&gt;{" "}
              {CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS} suscriptores de pago)
            </span>
            <span className="font-mono font-semibold text-stone-900">
              {simulatedPool.activePaidSubscribers} /{" "}
              {CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS} · Tramo aplicado:{" "}
              {simulatedSharePct} %
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all"
              style={{
                width: `${Math.max(
                  simulatedPool.scaleProgressPercent,
                  simulatedPool.activePaidSubscribers > 0 ? 3 : 0,
                )}%`,
              }}
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
            <p className="text-[11px] text-stone-500">Margen bruto calculado</p>
            <p
              className={`mt-1 font-mono text-2xl font-semibold ${
                simulatedPool.grossMarginEur >= 0
                  ? "text-stone-900"
                  : "text-rose-700"
              }`}
            >
              {formatEur(simulatedPool.grossMarginEur)}
            </p>
          </div>
          <div className="hl-p4 rounded-2xl border border-[var(--hl-border)] p-4">
            <p className="text-[11px] font-medium text-stone-700">
              Fondo colaboradores ({simulatedSharePct} % aplicado)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-stone-900">
              {formatEur(simulatedPool.contributorPoolEur)}
            </p>
            {simulatedPool.grossMarginEur < 0 && (
              <p className="mt-1 text-[11px] font-medium text-rose-700">
                Margen negativo acotado a 0,00 € (sin déficit)
              </p>
            )}
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
            <p className="text-[11px] text-stone-500">
              Estado de pago (umbral {CONTRIBUTOR_PAYOUT_THRESHOLD_EUR} €)
            </p>
            <p className="mt-1 text-sm font-semibold text-stone-900">
              {simulatedPool.isPayoutEligible
                ? "Listo para liquidación"
                : "Retenido hasta alcanzar 50,00 €"}
            </p>
          </div>
        </div>
      </section>

      {/* Margin audit at 100% storage across PLAN_CATALOG */}
      <section aria-labelledby="margin-audit-heading" className="mt-12">
        <div className="flex items-center gap-2">
          <Coins className="h-4 w-4 text-stone-500" aria-hidden="true" />
          <h2
            id="margin-audit-heading"
            className="text-sm font-semibold uppercase tracking-[0.12em] text-stone-500"
          >
            Auditoría de planes al 100 % de almacenamiento (PLAN_CATALOG)
          </h2>
        </div>

        <div className="mt-4 overflow-x-auto rounded-3xl border border-[var(--hairline)] bg-[var(--surface)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[var(--hairline)] bg-[var(--surface-subtle)] text-stone-500">
              <tr>
                <th className="px-5 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Almacenamiento / CDN</th>
                <th className="px-4 py-3 font-medium">Ciclos permitidos</th>
                <th className="px-4 py-3 font-medium">Marketplace</th>
                <th className="px-4 py-3 font-medium">Anuncios</th>
                <th className="px-4 py-3 font-medium">
                  Margen est. al 100 % uso
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {PLAN_CATALOG_LIST.map((plan) => {
                const audit = estimateWorstCaseMarginAtFullStorage(plan.id);
                return (
                  <tr key={plan.id}>
                    <td className="px-5 py-3.5 font-semibold text-stone-900">
                      {plan.name}
                      <p className="font-normal text-[11px] text-stone-500">
                        {audit.note}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-stone-800">
                      {plan.storageLimitGb} GB / {plan.cdnBandwidthLimitGb} GB
                    </td>
                    <td className="px-4 py-3.5 font-mono text-stone-700">
                      {plan.allowedBillingIntervals.join(", ")}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-stone-700">
                      {(plan.marketplaceFeeRate * 100).toFixed(0)} % (&gt;={" "}
                      {MARKETPLACE_MIN_PRICE_EUR} €)
                    </td>
                    <td className="px-4 py-3.5 text-stone-700">
                      {plan.adsEnabled ? "Sí" : "No (0)"}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-semibold">
                      {plan.id === "free" ? (
                        <span className="text-stone-600">
                          Acotado (1 GB / 1 viaje)
                        </span>
                      ) : (
                        <span className="text-emerald-700">
                          +{formatEur(audit.grossMarginEur)} / mes
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] px-5 py-3.5 text-xs text-stone-600">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 text-[var(--accent)]"
              aria-hidden="true"
            />
            <span>
              Stripe Connect Direct Charges: tarifas gestionadas por Stripe +{" "}
              <code className="font-mono">application_fee_amount</code> (8 % o 3
              %, ventas &gt;= {MARKETPLACE_MIN_PRICE_EUR} €)
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-stone-500">
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Badges:{" "}
              <strong className="font-mono text-stone-800">
                {BADGE_PRIORITY_ORDER.join(" > ")}
              </strong>
            </span>
          </span>
        </div>
      </section>
    </main>
  );
}
