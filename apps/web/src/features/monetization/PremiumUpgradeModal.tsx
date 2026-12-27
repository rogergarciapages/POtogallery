"use client";

import {
  calculatePremiumPlanQuote,
  isUserPremiumActive,
  type BillingCycle,
  type PremiumSubscriptionOrder,
  type QuotaPaymentMethod,
  type Trip,
  type UserSubscriptionState,
} from "@potoalbum/album-schema";
import {
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

interface CryptoPayload {
  method: "bitcoin" | "ethereum";
  network: string;
  address: string;
  amount: string;
  uri: string;
  weiHex?: string;
}

interface PendingPremiumCheckout {
  order: PremiumSubscriptionOrder;
  stripe: {
    sessionId: string;
    checkoutUrl: string | null;
    isLiveStripe: boolean;
  } | null;
  crypto: CryptoPayload | null;
}

interface PremiumUpgradeModalProps {
  open: boolean;
  onClose: () => void;
  subscription: UserSubscriptionState;
  initialCycle?: BillingCycle;
  tripsCount: number;
  onSubscriptionChanged: (payload: {
    subscription: UserSubscriptionState;
    upgradedTrips?: Trip[];
    upgradedTripsCount?: number;
  }) => void;
}

function formatEur(cents: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

const PLAN_COMPARISON: Array<{
  feature: string;
  free: string;
  premium: string;
}> = [
  {
    feature: "Anuncios Google AdSense",
    free: "Discretos en dashboard",
    premium: "0 anuncios en toda la app",
  },
  {
    feature: "Espacio por viaje",
    free: "5 MB",
    premium: "5 GB (×1.000)",
  },
  {
    feature: "Cuota global AWS S3",
    free: "50 MB",
    premium: "50 GB incluidos",
  },
  {
    feature: "Retención automática",
    free: "10 días",
    premium: "365 días (Standard-IA)",
  },
  {
    feature: "Ancho de banda mensual",
    free: "5 GB",
    premium: "50 GB",
  },
];

/**
 * Native <dialog> modal following Modern Web Guidance:
 * - Uses showModal() + closedby="any" (with pointerdown/pointerup fallback for Safari)
 * - No manual role="dialog", aria-modal, focus trap, or body overflow lock
 * - Supports both Premium checkout (Stripe/BTC/ETH) and active subscription management
 */
export function PremiumUpgradeModal({
  open,
  onClose,
  subscription,
  initialCycle = "annual",
  tripsCount,
  onSubscriptionChanged,
}: PremiumUpgradeModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const isPremium = isUserPremiumActive(subscription);

  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialCycle);
  const [paymentMethod, setPaymentMethod] =
    useState<QuotaPaymentMethod>("stripe");
  const [pendingCheckout, setPendingCheckout] =
    useState<PendingPremiumCheckout | null>(null);
  const [txHashInput, setTxHashInput] = useState("");
  const [copiedAddress, setCopiedAddress] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    setBillingCycle(initialCycle);
  }, [initialCycle]);

  // Open / close native <dialog> via showModal()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setErrorMessage(null);
      setSuccessNotice(null);
      setPendingCheckout(null);
      setTxHashInput("");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Progressive fallback for closedby="any" on browsers without native closedBy (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof window === "undefined") return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const quote = calculatePremiumPlanQuote(billingCycle);
  const monthlyQuote = calculatePremiumPlanQuote("monthly");
  const annualQuote = calculatePremiumPlanQuote("annual");

  const handleStartCheckout = async () => {
    setBusy(true);
    setErrorMessage(null);
    setSuccessNotice(null);

    try {
      const response = await fetch("/api/premium/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          billingCycle,
          paymentMethod,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        order?: PremiumSubscriptionOrder;
        stripe?: PendingPremiumCheckout["stripe"];
        crypto?: CryptoPayload | null;
      };

      if (!response.ok || !data.order) {
        setErrorMessage(data.error || "No se pudo iniciar el proceso de pago.");
        return;
      }

      // Live Stripe Checkout redirect if configured
      if (data.stripe?.isLiveStripe && data.stripe.checkoutUrl) {
        window.location.href = data.stripe.checkoutUrl;
        return;
      }

      setPendingCheckout({
        order: data.order,
        stripe: data.stripe ?? null,
        crypto: data.crypto ?? null,
      });
    } catch {
      setErrorMessage("Error de conexión al preparar el pago Premium.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!pendingCheckout) return;
    setBusy(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/premium/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: pendingCheckout.order.id,
          stripeSessionId: pendingCheckout.stripe?.sessionId,
          txHash: txHashInput.trim() || undefined,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        subscription?: UserSubscriptionState;
        upgradedTrips?: Trip[];
        upgradedTripsCount?: number;
      };

      if (!response.ok || !data.subscription) {
        setErrorMessage(data.error || "No se pudo confirmar la activación.");
        return;
      }

      const count = data.upgradedTripsCount ?? 0;
      setSuccessNotice(
        count > 0
          ? `¡Premium Sin Anuncios activo! Google AdSense se ha eliminado y ${count} ${count === 1 ? "viaje ha escalado" : "viajes han escalado"} automáticamente a 5 GB y 365 días en AWS S3.`
          : "¡Premium Sin Anuncios activo! Google AdSense se ha eliminado y todos tus nuevos viajes incluirán 5 GB y 365 días en AWS S3.",
      );
      setPendingCheckout(null);
      onSubscriptionChanged({
        subscription: data.subscription,
        upgradedTrips: data.upgradedTrips,
        upgradedTripsCount: count,
      });
    } catch {
      setErrorMessage("Error de red al confirmar el pago Premium.");
    } finally {
      setBusy(false);
    }
  };

  const handleEthereumWalletPay = async () => {
    if (!pendingCheckout?.crypto?.weiHex) return;
    const ethProvider = (
      window as unknown as {
        ethereum?: {
          request: (args: {
            method: string;
            params?: unknown[];
          }) => Promise<unknown>;
        };
      }
    ).ethereum;

    if (!ethProvider) {
      setErrorMessage(
        "No se detectó una wallet Ethereum (MetaMask/Rabby). Puedes enviar el importe manualmente y pegar el hash o confirmar en modo prueba.",
      );
      return;
    }

    try {
      const accounts = (await ethProvider.request({
        method: "eth_requestAccounts",
      })) as string[];
      const from = accounts[0];
      if (!from) return;

      const hash = (await ethProvider.request({
        method: "eth_sendTransaction",
        params: [
          {
            from,
            to: pendingCheckout.crypto.address,
            value: pendingCheckout.crypto.weiHex,
          },
        ],
      })) as string;
      if (hash) {
        setTxHashInput(hash);
      }
    } catch {
      setErrorMessage("Transacción cancelada en la wallet Ethereum.");
    }
  };

  const handleManageSubscription = async (
    action: "switch_cycle" | "deactivate",
    nextCycle?: BillingCycle,
  ) => {
    setBusy(true);
    setErrorMessage(null);
    setSuccessNotice(null);

    try {
      const response = await fetch("/api/premium/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          billingCycle: nextCycle,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        subscription?: UserSubscriptionState;
      };

      if (!response.ok || !data.subscription) {
        setErrorMessage(data.error || "No se pudo actualizar tu suscripción.");
        return;
      }

      onSubscriptionChanged({ subscription: data.subscription });
      setSuccessNotice(
        action === "deactivate"
          ? "Suscripción cambiada al plan Free. Tus fotos existentes permanecen intactas y la zona AdSense vuelve a mostrarse en el dashboard."
          : `Ciclo actualizado a ${nextCycle === "annual" ? "Anual (€49/año)" : "Mensual (€4,90/mes)"}.`,
      );
    } catch {
      setErrorMessage("Error de conexión al gestionar tu suscripción.");
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCryptoAddress = async () => {
    if (!pendingCheckout?.crypto?.address) return;
    await navigator.clipboard.writeText(pendingCheckout.crypto.address);
    setCopiedAddress(true);
    setTimeout(() => setCopiedAddress(false), 1800);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, unknown>)}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = "";
        }
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[min(94vw,680px)] overflow-y-auto rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-2xl"
    >
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[var(--hairline)] bg-[var(--surface)]/95 px-6 py-5 backdrop-blur-sm">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-700">
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>POtoalbum Premium · Sin anuncios</span>
          </p>
          <h1
            id={titleId}
            className="mt-1 font-[family-name:var(--font-serif)] text-2xl text-stone-900 sm:text-3xl"
          >
            {isPremium
              ? "Gestionar tu plan Premium"
              : "Cero anuncios y 50 GB reales en AWS S3"}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Cerrar ventana Premium"
          className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--hairline)] text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="space-y-6 px-6 py-6">
        {errorMessage && (
          <p
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
          >
            {errorMessage}
          </p>
        )}

        {successNotice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <p>{successNotice}</p>
          </div>
        )}

        {isPremium ? (
          /* Manage active Premium subscription */
          <div className="space-y-5">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span>Modo Sin Anuncios activo</span>
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-800">
                  {subscription.billingCycle === "annual"
                    ? `${formatEur(annualQuote.amountCents)}/año`
                    : `${formatEur(monthlyQuote.amountCents)}/mes`}
                </span>
              </div>
              <p className="mt-2 text-xs text-emerald-800">
                Google AdSense está completamente desactivado en tu cuenta.
                Disfrutas de <strong>5 GB por viaje</strong>,{" "}
                <strong>50 GB globales en AWS S3</strong>,{" "}
                <strong>365 días de retención</strong> y{" "}
                <strong>50 GB de ancho de banda</strong>.
              </p>
              <p className="mt-2 text-[11px] text-emerald-800/80">
                Próxima renovación:{" "}
                <strong className="text-emerald-900">
                  {formatDate(subscription.renewsAt)}
                </strong>
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--hairline)] p-4">
              <p className="text-xs font-semibold text-stone-900">
                Cambiar ciclo de facturación
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busy || subscription.billingCycle === "monthly"}
                  onClick={() =>
                    handleManageSubscription("switch_cycle", "monthly")
                  }
                  className={`cursor-pointer rounded-xl border p-3.5 text-left transition-colors disabled:cursor-default ${
                    subscription.billingCycle === "monthly"
                      ? "border-stone-900 bg-stone-50"
                      : "border-[var(--hairline)] hover:border-stone-400"
                  }`}
                >
                  <p className="text-xs font-semibold text-stone-900">
                    Mensual · {formatEur(monthlyQuote.amountCents)}/mes
                  </p>
                  <p className="mt-0.5 text-[11px] text-stone-500">
                    {subscription.billingCycle === "monthly"
                      ? "Plan actual"
                      : "Cambiar a facturación mensual"}
                  </p>
                </button>
                <button
                  type="button"
                  disabled={busy || subscription.billingCycle === "annual"}
                  onClick={() =>
                    handleManageSubscription("switch_cycle", "annual")
                  }
                  className={`cursor-pointer rounded-xl border p-3.5 text-left transition-colors disabled:cursor-default ${
                    subscription.billingCycle === "annual"
                      ? "border-stone-900 bg-stone-50"
                      : "border-[var(--hairline)] hover:border-stone-400"
                  }`}
                >
                  <p className="text-xs font-semibold text-stone-900">
                    Anual · {formatEur(annualQuote.amountCents)}/año (-
                    {annualQuote.annualSavingsPercent}%)
                  </p>
                  <p className="mt-0.5 text-[11px] text-stone-500">
                    {subscription.billingCycle === "annual"
                      ? "Plan actual"
                      : `Equivalente a ${formatEur(annualQuote.monthlyEquivalentCents)}/mes`}
                  </p>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--hairline)] bg-stone-50/70 p-4">
              <div className="max-w-md">
                <p className="text-xs font-medium text-stone-900">
                  Volver al plan gratuito (con AdSense en el dashboard)
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  Tus fotografías actuales no se borran. Los nuevos viajes que
                  crees volverán a los límites gratuitos (5 MB / 10 días).
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleManageSubscription("deactivate")}
                className="cursor-pointer rounded-full border border-red-200 bg-white px-4 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60"
              >
                {busy ? "Actualizando..." : "Desactivar Premium"}
              </button>
            </div>
          </div>
        ) : (
          /* Free -> Premium Upgrade Flow */
          <>
            {/* Billing Cycle Switcher */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={Boolean(pendingCheckout)}
                onClick={() => setBillingCycle("annual")}
                className={`relative cursor-pointer rounded-2xl border p-4 text-left transition-all ${
                  billingCycle === "annual"
                    ? "border-stone-900 bg-stone-50 ring-1 ring-stone-900"
                    : "border-[var(--hairline)] hover:border-stone-400"
                }`}
              >
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Recomendado · -{annualQuote.annualSavingsPercent}%
                </span>
                <p className="mt-2 text-lg font-semibold text-stone-900">
                  {formatEur(annualQuote.amountCents)}
                  <span className="text-xs font-normal text-stone-500">
                    {" "}
                    / año
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-stone-600">
                  Solo {formatEur(annualQuote.monthlyEquivalentCents)}/mes (2
                  meses gratis)
                </p>
              </button>

              <button
                type="button"
                disabled={Boolean(pendingCheckout)}
                onClick={() => setBillingCycle("monthly")}
                className={`cursor-pointer rounded-2xl border p-4 text-left transition-all ${
                  billingCycle === "monthly"
                    ? "border-stone-900 bg-stone-50 ring-1 ring-stone-900"
                    : "border-[var(--hairline)] hover:border-stone-400"
                }`}
              >
                <span className="inline-flex rounded-full bg-stone-200/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone-700">
                  Flexible
                </span>
                <p className="mt-2 text-lg font-semibold text-stone-900">
                  {formatEur(monthlyQuote.amountCents)}
                  <span className="text-xs font-normal text-stone-500">
                    {" "}
                    / mes
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-stone-600">
                  Sin permanencia, cancela cuando quieras
                </p>
              </button>
            </div>

            {/* Free vs Premium Counterpart Table */}
            <div className="overflow-hidden rounded-2xl border border-[var(--hairline)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-stone-50 text-[11px] uppercase tracking-wider text-stone-500">
                    <th className="px-4 py-2.5 font-medium">Beneficio</th>
                    <th className="px-4 py-2.5 font-medium">Plan Free</th>
                    <th className="px-4 py-2.5 font-semibold text-stone-900">
                      Premium Sin Anuncios
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {PLAN_COMPARISON.map((row) => (
                    <tr key={row.feature}>
                      <td className="px-4 py-2.5 font-medium text-stone-800">
                        {row.feature}
                      </td>
                      <td className="px-4 py-2.5 text-stone-500">{row.free}</td>
                      <td className="px-4 py-2.5 font-semibold text-emerald-800">
                        <span className="inline-flex items-center gap-1.5">
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-emerald-700"
                            aria-hidden="true"
                          />
                          {row.premium}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Transparent real AWS S3 cost breakdown */}
            <div className="rounded-2xl border border-[var(--hairline)] bg-stone-50/70 px-4 py-3 text-[11px] text-stone-600">
              <p>
                <strong className="text-stone-900">
                  Transparencia AWS S3 eu-west-1:
                </strong>{" "}
                Tu suscripción cubre ~
                {formatEur(quote.estimatedAwsInfraMonthlyCents)}/mes de
                almacenamiento Standard-IA (50 GB) y entrega de imágenes + el
                desarrollo de POtoalbum sin anuncios ni venta de datos.
                {tripsCount > 0
                  ? ` Al confirmar, tus ${tripsCount} ${tripsCount === 1 ? "viaje actual escalará" : "viajes actuales escalarán"} automáticamente a 5 GB y 365 días.`
                  : ""}
              </p>
            </div>

            {/* Payment Method Selector OR Active Checkout Confirmation */}
            {!pendingCheckout ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-stone-900">
                    Método de pago
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {(
                      [
                        {
                          id: "stripe",
                          label: "Stripe",
                          sub: formatEur(quote.amountCents),
                          Icon: CreditCard,
                          comingSoon: false,
                        },
                        {
                          id: "bitcoin",
                          label: "Bitcoin",
                          sub: `${quote.btcAmount} BTC`,
                          Icon: Coins,
                          comingSoon: true,
                        },
                        {
                          id: "ethereum",
                          label: "Ethereum",
                          sub: `${quote.ethAmount} ETH`,
                          Icon: Wallet,
                          comingSoon: true,
                        },
                      ] as const
                    ).map(({ id, label, sub, Icon, comingSoon }) => {
                      const active = !comingSoon && paymentMethod === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={comingSoon}
                          aria-disabled={comingSoon}
                          onClick={() => {
                            if (!comingSoon) setPaymentMethod(id);
                          }}
                          className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors ${
                            comingSoon
                              ? "cursor-not-allowed border-[var(--hairline)] bg-[var(--surface-subtle)]/60 text-stone-500 opacity-75"
                              : active
                                ? "hl-p2 cursor-pointer"
                                : "cursor-pointer border-[var(--hairline)] bg-[var(--surface)] text-stone-700 hover:border-stone-400"
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-1.5">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                            {comingSoon && (
                              <span className="hl-p3 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider">
                                Coming soon
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-semibold">{label}</span>
                          <span
                            className={`font-mono text-[10px] ${
                              comingSoon
                                ? "text-stone-400"
                                : active
                                  ? "opacity-85"
                                  : "text-stone-500"
                            }`}
                          >
                            {comingSoon ? "Próximamente" : sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => dialogRef.current?.close()}
                    className="cursor-pointer rounded-full border border-[var(--hairline)] px-4 py-2.5 text-xs font-medium text-stone-600 hover:bg-stone-100"
                  >
                    Ahora no
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleStartCheckout}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-900 px-6 py-2.5 text-xs font-semibold text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-60"
                  >
                    {busy ? (
                      <>
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Preparando pago...</span>
                      </>
                    ) : (
                      <span>
                        Continuar · {formatEur(quote.amountCents)} (
                        {billingCycle === "annual" ? "anual" : "mensual"})
                      </span>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              /* Step 2: Confirm Payment (Stripe Sandbox or BTC/ETH) */
              <div className="space-y-4 rounded-2xl border border-stone-300 bg-stone-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-stone-900">
                    Orden {pendingCheckout.order.orderCode}
                  </p>
                  <span className="font-mono text-xs font-semibold text-stone-900">
                    {formatEur(pendingCheckout.order.amountCents)}
                  </span>
                </div>

                {pendingCheckout.stripe && (
                  <p className="text-xs text-stone-600">
                    Sesión Stripe preparada en modo verificación local (
                    <span className="font-mono text-[11px]">
                      {pendingCheckout.stripe.sessionId}
                    </span>
                    ). Pulsa confirmar para activar Premium Sin Anuncios y
                    escalar tus viajes en AWS S3 al instante.
                  </p>
                )}

                {pendingCheckout.crypto && (
                  <div className="space-y-3 text-xs text-stone-700">
                    <p>
                      Envía{" "}
                      <strong className="font-mono text-stone-900">
                        {pendingCheckout.crypto.amount}{" "}
                        {pendingCheckout.crypto.method === "bitcoin"
                          ? "BTC"
                          : "ETH"}
                      </strong>{" "}
                      ({pendingCheckout.crypto.network}):
                    </p>
                    <div className="flex items-center gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2">
                      <code className="flex-1 truncate font-mono text-[11px] text-stone-800">
                        {pendingCheckout.crypto.address}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyCryptoAddress}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--hairline)] px-2 py-1 text-[11px] text-stone-700 hover:bg-stone-100"
                      >
                        {copiedAddress ? (
                          <>
                            <Check className="h-3 w-3" aria-hidden="true" />
                            <span>Copiada</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={pendingCheckout.crypto.uri}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-medium text-stone-800 hover:bg-stone-100"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        <span>Abrir wallet</span>
                      </a>
                      {pendingCheckout.crypto.method === "ethereum" && (
                        <button
                          type="button"
                          onClick={handleEthereumWalletPay}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-medium text-stone-800 hover:bg-stone-100"
                        >
                          <Wallet className="h-3 w-3" aria-hidden="true" />
                          <span>Pagar con MetaMask</span>
                        </button>
                      )}
                    </div>

                    <label className="block">
                      <span className="text-[11px] text-stone-500">
                        Hash de transacción (opcional en modo prueba)
                      </span>
                      <input
                        type="text"
                        value={txHashInput}
                        onChange={(e) => setTxHashInput(e.target.value)}
                        placeholder="0x... o txid"
                        className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 font-mono text-xs text-stone-900 outline-none focus:border-stone-500"
                      />
                    </label>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPendingCheckout(null)}
                    className="cursor-pointer rounded-full border border-[var(--hairline)] px-4 py-2 text-xs text-stone-600 hover:bg-stone-100"
                  >
                    Cambiar método
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleConfirmPayment}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-emerald-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {busy ? (
                      <>
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Activando y escalando AWS...</span>
                      </>
                    ) : (
                      <span>Confirmar pago y activar Premium</span>
                    )}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
