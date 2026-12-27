"use client";

import {
  calculatePremiumPlanQuote,
  isUserPremiumActive,
  type BillingCycle,
  type UserSubscriptionState,
} from "@potoalbum/album-schema";
import {
  ArrowRight,
  Check,
  Clock,
  Crown,
  HardDrive,
  Settings2,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";

interface PremiumDashboardCtaProps {
  subscription: UserSubscriptionState;
  tripsNearLimitCount: number;
  tripsCount: number;
  onOpenUpgrade: (cycle?: BillingCycle) => void;
  onOpenManage: () => void;
}

function formatEur(cents: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function PremiumDashboardCta({
  subscription,
  tripsNearLimitCount,
  tripsCount,
  onOpenUpgrade,
  onOpenManage,
}: PremiumDashboardCtaProps) {
  const isPremium = isUserPremiumActive(subscription);
  const monthlyQuote = calculatePremiumPlanQuote("monthly");
  const annualQuote = calculatePremiumPlanQuote("annual");

  // Calm, unobtrusive status bar for Premium Sin Anuncios members
  if (isPremium) {
    const renewalLabel = formatDate(subscription.renewsAt);
    const cycleLabel =
      subscription.billingCycle === "annual" ? "Plan anual" : "Plan mensual";

    return (
      <section
        aria-label="Estado de suscripción Premium Sin Anuncios"
        className="hl-p3 mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5 text-xs"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="hl-p2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold">
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Premium · Sin anuncios</span>
          </span>
          <span className="font-medium">
            5 GB por viaje · 50 GB globales AWS S3 · 365 días de retención
          </span>
          <span className="opacity-80">
            {cycleLabel}
            {renewalLabel ? ` · Renueva el ${renewalLabel}` : ""}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenManage}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-50"
        >
          <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Gestionar plan</span>
        </button>
      </section>
    );
  }

  // High-converting, editorial & mood-adaptive CTA for Free users
  return (
    <section
      aria-labelledby="premium-cta-heading"
      className="hl-p4 relative mt-8 overflow-hidden rounded-3xl p-6 shadow-xs sm:p-8"
    >
      {/* Subtle mood-driven ambient glow (Priority 4) */}
      <div
        aria-hidden="true"
        style={{ backgroundColor: "var(--hl-glow)" }}
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl"
      />

      <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="hl-p3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>POtoalbum Premium · Sin anuncios</span>
            </span>

            {tripsNearLimitCount > 0 && (
              <span className="hl-p2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium">
                <Zap className="h-3 w-3" aria-hidden="true" />
                <span>
                  {tripsNearLimitCount === 1
                    ? "1 viaje cerca de su límite (5 MB / 10 días)"
                    : `${tripsNearLimitCount} viajes cerca de su límite`}
                </span>
              </span>
            )}
          </div>

          <h2
            id="premium-cta-heading"
            className="mt-3 font-[family-name:var(--font-serif)] text-2xl leading-tight text-stone-900 sm:text-3xl"
          >
            Trabaja sin anuncios y multiplica ×1.000 el espacio de cada viaje
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            Elimina Google AdSense de tu dashboard al instante y pasa de{" "}
            <strong className="font-semibold text-stone-900">
              5 MB / 10 días
            </strong>{" "}
            a{" "}
            <strong className="font-semibold text-stone-900">
              5 GB por viaje y 365 días de retención
            </strong>{" "}
            con escalado automático en AWS S3{" "}
            <span className="font-mono text-xs text-stone-500">eu-west-1</span>.
            {tripsCount > 0
              ? ` Tus ${tripsCount} ${tripsCount === 1 ? "viaje actual sube" : "viajes actuales suben"} automáticamente al activarlo.`
              : ""}
          </p>

          <ul className="mt-4 grid grid-cols-1 gap-2.5 text-xs text-stone-700 sm:grid-cols-2">
            <li className="flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>
                <strong className="text-stone-900">0 anuncios</strong> (AdSense
                desmontado por completo)
              </span>
            </li>
            <li className="flex items-center gap-2">
              <HardDrive
                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>
                <strong className="text-stone-900">5 GB por viaje</strong> ·{" "}
                {monthlyQuote.includedStorageGb} GB globales AWS S3
              </span>
            </li>
            <li className="flex items-center gap-2">
              <Clock
                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>
                <strong className="text-stone-900">365 días</strong> de
                retención automática (Standard-IA)
              </span>
            </li>
            <li className="flex items-center gap-2">
              <Check
                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>
                <strong className="text-stone-900">
                  {monthlyQuote.includedBandwidthGb} GB
                </strong>{" "}
                de ancho de banda mensual incluido
              </span>
            </li>
          </ul>
        </div>

        {/* Conversion CTA panel */}
        <div className="flex shrink-0 flex-col items-stretch gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5 shadow-xs lg:w-72">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-stone-500">
                Desde
              </p>
              <p className="mt-0.5 text-3xl font-light text-stone-900">
                {formatEur(annualQuote.monthlyEquivalentCents)}
                <span className="text-sm font-normal text-stone-500">/mes</span>
              </p>
            </div>
            <span className="hl-p3 rounded-full px-2.5 py-1 text-[11px] font-semibold">
              Ahorra {annualQuote.annualSavingsPercent}% anual
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenUpgrade("annual")}
            className="hl-p1 inline-flex cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold"
          >
            <span>Activar Premium Sin Anuncios</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onOpenUpgrade("monthly")}
            className="inline-flex cursor-pointer items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-medium text-stone-800 transition-colors hover:border-stone-400"
          >
            O elegir mensual · {formatEur(monthlyQuote.amountCents)}/mes
          </button>

          <p className="text-center text-[11px] text-stone-500">
            Pago seguro con Stripe (Crypto · Coming soon) · Cancela en 1 clic
          </p>
        </div>
      </div>
    </section>
  );
}
