"use client";

import {
  BADGE_PRIORITY_ORDER,
  CONTRIBUTOR_POOL_BASE_SHARE,
  CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS,
  CONTRIBUTOR_POOL_SCALE_SHARE,
  FOUNDER_SLOTS_TOTAL,
  MARKETPLACE_MIN_PRICE_EUR,
  PLAN_CATALOG_LIST,
  isBillingIntervalAllowedForPlan,
  type BillingInterval,
  type PlanDefinition,
  type PlanId,
} from "@potoalbum/album-schema";
import {
  ArrowRight,
  Award,
  Check,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

interface PlansCatalogTableProps {
  isAuthenticated?: boolean;
  founderSlotsClaimed?: number;
  currentPlanId?: PlanId;
  compact?: boolean;
}

const BADGE_LABELS: Record<(typeof BADGE_PRIORITY_ORDER)[number], string> = {
  core_dev: "Core Dev",
  studio: "Estudio",
  photographer_git: "Fotógrafo + Git",
  archive: "Archivo",
  community: "Comunidad",
};

function formatStorageLabel(gb: number): string {
  if (gb >= 1000) return `${gb / 1000} TB`;
  return `${gb} GB`;
}

function formatEur(amount: number): string {
  return `${amount.toFixed(2).replace(".", ",")} €`;
}

export function PlansCatalogTable({
  isAuthenticated = false,
  founderSlotsClaimed = 14,
  currentPlanId,
  compact = false,
}: PlansCatalogTableProps) {
  const [selectedCycle, setSelectedCycle] = useState<"year" | "month">("year");
  const [loadingPlan, setLoadingPlan] = useState<PlanId | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clampedClaimed = Math.min(
    FOUNDER_SLOTS_TOTAL,
    Math.max(0, founderSlotsClaimed),
  );
  const founderSlotsRemaining = FOUNDER_SLOTS_TOTAL - clampedClaimed;
  const founderProgressPct = Math.round(
    (clampedClaimed / FOUNDER_SLOTS_TOTAL) * 100,
  );

  const handleSelectPlan = async (plan: PlanDefinition) => {
    setFeedback(null);
    setErrorMessage(null);

    if (plan.id === "free") return;

    const effectiveInterval: BillingInterval = isBillingIntervalAllowedForPlan(
      plan.id,
      selectedCycle,
    )
      ? selectedCycle
      : "year";

    setLoadingPlan(plan.id);
    try {
      const response = await fetch("/api/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: plan.id,
          billingInterval: effectiveInterval,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        stripe?: {
          sessionId: string;
          checkoutUrl: string | null;
          isLiveStripe: boolean;
        };
      };

      if (!response.ok) {
        setErrorMessage(
          data.error ?? "No se pudo iniciar la suscripción seleccionada.",
        );
        return;
      }

      if (data.stripe?.checkoutUrl) {
        window.location.href = data.stripe.checkoutUrl;
        return;
      }

      setFeedback(
        `Sesión de prueba creada (${data.stripe?.sessionId ?? "sandbox"}) para ${plan.name} (${effectiveInterval === "year" ? "anual" : "mensual"}).`,
      );
    } catch {
      setErrorMessage("Error de conexión al iniciar el checkout de Stripe.");
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + 100 Founder Slots Counter + Billing Toggle */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <span className="hl-p3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>0 anuncios en todos los planes</span>
          </span>
          <h2 className="mt-3 font-[family-name:var(--font-serif)] text-3xl leading-tight text-stone-900 sm:text-4xl">
            Planes claros, sin letra pequeña ni márgenes ocultos
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            Empieza con <strong>1 GB gratis</strong> o escala a{" "}
            <strong>200 GB</strong> (Archivo, pago anual),{" "}
            <strong>450 GB</strong> (Fotógrafo + Git) o <strong>1 TB</strong>{" "}
            (Estudio). En todos los planes: cero anuncios y ventas en
            marketplace desde {MARKETPLACE_MIN_PRICE_EUR} €.
          </p>
        </div>

        <div className="flex flex-col items-start gap-3 sm:items-end">
          {/* Founder 100 slots counter */}
          <div className="w-full max-w-xs rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] px-4 py-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-stone-900">
                <Award
                  className="h-3.5 w-3.5 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>Plazas de fundador</span>
              </span>
              <span className="font-mono font-semibold text-stone-900">
                {founderSlotsRemaining} / {FOUNDER_SLOTS_TOTAL} libres
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all"
                style={{ width: `${founderProgressPct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-stone-500">
              {clampedClaimed} de {FOUNDER_SLOTS_TOTAL} plazas asignadas ·
              Tarifa congelada de por vida
            </p>
          </div>

          {/* Billing cycle switcher */}
          <div
            role="group"
            aria-label="Ciclo de facturación"
            className="inline-flex items-center rounded-full border border-[var(--hairline)] bg-[var(--surface)] p-1 text-xs"
          >
            <button
              type="button"
              aria-pressed={selectedCycle === "year"}
              onClick={() => setSelectedCycle("year")}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                selectedCycle === "year"
                  ? "hl-p2"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              Anual (mejor precio)
            </button>
            <button
              type="button"
              aria-pressed={selectedCycle === "month"}
              onClick={() => setSelectedCycle("month")}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                selectedCycle === "month"
                  ? "hl-p2"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              Mensual
            </button>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          {errorMessage}
        </div>
      )}
      {feedback && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
        >
          {feedback}
        </div>
      )}

      {/* 4-Plan Cards Grid */}
      <div
        className={`grid grid-cols-1 gap-4 ${compact ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-4"}`}
      >
        {PLAN_CATALOG_LIST.map((plan) => {
          const isAnnualOnly =
            plan.allowedBillingIntervals.length === 1 &&
            plan.allowedBillingIntervals[0] === "year";
          const showMonthly =
            selectedCycle === "month" && plan.monthlyEur !== null;
          const isFeatured = plan.id === "photographer_git";
          const isCurrent = currentPlanId === plan.id;

          return (
            <article
              key={plan.id}
              className={`flex flex-col justify-between rounded-3xl border p-6 transition-colors ${
                isFeatured
                  ? "hl-p4 border-[var(--hl-border)] shadow-xs"
                  : "border-[var(--hairline)] bg-[var(--surface)]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                    {plan.name}
                  </h3>
                  <span className="rounded-full border border-[var(--hairline)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-700">
                    {formatStorageLabel(plan.storageLimitGb)}
                  </span>
                </div>

                <p className="mt-2 min-h-[2.5rem] text-xs leading-relaxed text-stone-600">
                  {plan.tagline}
                </p>

                {/* Price display */}
                <div className="mt-5 border-t border-[var(--hairline)] pt-4">
                  {plan.id === "free" ? (
                    <>
                      <p className="font-[family-name:var(--font-serif)] text-4xl text-stone-900">
                        0 €
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Gratis para siempre · Sin tarjeta
                      </p>
                    </>
                  ) : showMonthly && plan.monthlyEur !== null ? (
                    <>
                      <p className="font-[family-name:var(--font-serif)] text-4xl text-stone-900">
                        {formatEur(plan.monthlyEur)}
                        <span className="font-sans text-xs font-normal text-stone-500">
                          {" "}
                          / mes
                        </span>
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Facturación mensual · o{" "}
                        {formatEur(plan.annualTotalEur ?? 0)}/año
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-[family-name:var(--font-serif)] text-4xl text-stone-900">
                        {formatEur(plan.annualMonthlyEquivalentEur ?? 0)}
                        <span className="font-sans text-xs font-normal text-stone-500">
                          {" "}
                          / mes
                        </span>
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500">
                        {formatEur(plan.annualTotalEur ?? 0)} facturados al año
                        {isAnnualOnly ? " · Solo pago anual" : ""}
                      </p>
                    </>
                  )}
                </div>

                {/* Quotas summary */}
                <dl className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[var(--surface-subtle)] p-3 text-[11px]">
                  <div>
                    <dt className="text-stone-500">Almacenamiento</dt>
                    <dd className="font-semibold text-stone-900">
                      {formatStorageLabel(plan.storageLimitGb)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Tráfico CDN/mes</dt>
                    <dd className="font-semibold text-stone-900">
                      {formatStorageLabel(plan.cdnBandwidthLimitGb)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Viajes</dt>
                    <dd className="font-semibold text-stone-900">
                      {plan.maxTrips === null ? "Ilimitados" : `${plan.maxTrips} viaje`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Marketplace</dt>
                    <dd className="font-semibold text-stone-900">
                      {(plan.marketplaceFeeRate * 100).toFixed(0)} % (mín.{" "}
                      {MARKETPLACE_MIN_PRICE_EUR} €)
                    </dd>
                  </div>
                </dl>

                <ul className="mt-4 space-y-2 text-xs text-stone-600">
                  {plan.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-2">
                {plan.id === "free" ? (
                  <Link
                    href={isAuthenticated ? "/create" : "/login?mode=signup"}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--canvas)] px-4 py-2.5 text-xs font-semibold text-stone-800 transition-colors hover:border-stone-400"
                  >
                    <span>
                      {isCurrent ? "Plan actual" : "Empezar gratis (1 GB)"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : !isAuthenticated ? (
                  <Link
                    href={`/login?mode=signup&plan=${plan.id}`}
                    className={`inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold transition-colors ${
                      isFeatured
                        ? "hl-p1"
                        : "border border-[var(--hairline)] bg-[var(--canvas)] text-stone-800 hover:border-stone-400"
                    }`}
                  >
                    <span>
                      Elegir {plan.name}
                      {isAnnualOnly ? " (Anual)" : ""}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={loadingPlan === plan.id}
                    onClick={() => void handleSelectPlan(plan)}
                    className={`inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                      isFeatured
                        ? "hl-p1"
                        : "border border-[var(--hairline)] bg-[var(--canvas)] text-stone-800 hover:border-stone-400"
                    }`}
                  >
                    {loadingPlan === plan.id ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span>
                      {isCurrent
                        ? "Plan activo"
                        : isAnnualOnly
                          ? `Suscribirse anual (${formatEur(plan.annualTotalEur ?? 0)})`
                          : showMonthly && plan.monthlyEur !== null
                            ? `Suscribirse (${formatEur(plan.monthlyEur)}/mes)`
                            : `Suscribirse anual (${formatEur(plan.annualTotalEur ?? 0)})`}
                    </span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Footer note: Zero ads & Badge priority */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] px-5 py-3.5 text-xs text-stone-600">
        <span className="inline-flex items-center gap-2">
          <ShieldCheck
            className="h-4 w-4 text-[var(--accent)]"
            aria-hidden="true"
          />
          <span>
            <strong>0 anuncios</strong> en todos los planes · Fondo de
            colaboradores:{" "}
            <strong>
              {(CONTRIBUTOR_POOL_BASE_SHARE * 100).toFixed(0)} %
            </strong>{" "}
            del margen bruto real (sube automáticamente al{" "}
            <strong>
              {(CONTRIBUTOR_POOL_SCALE_SHARE * 100).toFixed(0)} %
            </strong>{" "}
            al superar {CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS} suscriptores de
            pago) · Marketplace con Stripe Connect Direct Charges (mín.{" "}
            {MARKETPLACE_MIN_PRICE_EUR} €)
          </span>
        </span>
        <span className="text-[11px] text-stone-500">
          Prioridad de insignias:{" "}
          <strong className="font-medium text-stone-800">
            {BADGE_PRIORITY_ORDER.map((b) => BADGE_LABELS[b]).join(" > ")}
          </strong>
        </span>
      </div>
    </div>
  );
}
