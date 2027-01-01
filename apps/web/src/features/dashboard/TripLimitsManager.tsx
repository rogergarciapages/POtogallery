"use client";

import {
  AWS_S3_MONTHLY_EGRESS_CAP_GB,
  DEFAULT_AWS_REGION,
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_GALLERY_RETENTION_DAYS,
  R2_JURISDICTION_CATALOG,
  calculateQuotaUpgradeQuote,
  formatCurrencyCents,
  getAwsRegionSpec,
  type AwsScalingResult,
  type QuotaPaymentMethod,
  type QuotaUpgradeOrder,
  type R2Jurisdiction,
  type StorageMigrationQuote,
  type Trip,
} from "@potoalbum/album-schema";
import {
  ArrowRightLeft,
  ArrowUpRight,
  Bitcoin,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  CreditCard,
  HardDrive,
  Loader2,
  Server,
  Sliders,
  Wallet,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EditorModal } from "@/features/trips/EditorModal";

export interface TripQuotaEntry {
  trip: Trip;
  usedBytes: number;
  memoryCount: number;
  galleryTitle: string | null;
}

interface TripLimitsManagerProps {
  items: TripQuotaEntry[];
  recentOrders: QuotaUpgradeOrder[];
  onTripUpgraded: (updatedTrip: Trip) => void;
}

const STORAGE_PRESETS_MB = [
  { label: "5 MB", mb: 5 },
  { label: "25 MB", mb: 25 },
  { label: "100 MB", mb: 100 },
  { label: "500 MB", mb: 500 },
  { label: "1 GB", mb: 1024 },
  { label: "5 GB", mb: 5120 },
  { label: "10 GB", mb: 10240 },
] as const;

const RETENTION_PRESETS_DAYS = [
  { label: "10 días", days: 10 },
  { label: "30 días", days: 30 },
  { label: "90 días", days: 90 },
  { label: "1 año", days: 365 },
  { label: "3 años", days: 1095 },
  { label: "10 años", days: 3650 },
] as const;

function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatLimitLabel(bytes: number): string {
  const mb = Math.round(bytes / (1024 * 1024));
  if (mb >= 1024) {
    const gb = mb / 1024;
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
  }
  return `${mb} MB`;
}

function computeRetentionProgress(trip: Trip) {
  const retentionDays = trip.retentionDays ?? DEFAULT_GALLERY_RETENTION_DAYS;
  const createdMs = new Date(trip.createdAt).getTime();
  const expiresMs = trip.expiresAt
    ? new Date(trip.expiresAt).getTime()
    : createdMs + retentionDays * 24 * 60 * 60 * 1000;
  const nowMs = Date.now();
  const msRemaining = Math.max(0, expiresMs - nowMs);
  const daysRemaining = Math.ceil(msRemaining / (24 * 60 * 60 * 1000));
  const usedRatio = Math.min(
    1,
    Math.max(0, (retentionDays - daysRemaining) / Math.max(retentionDays, 1)),
  );
  const elapsedPercent = Math.round(usedRatio * 100);
  const expiresFormatted = new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(expiresMs));

  return {
    retentionDays,
    daysRemaining,
    elapsedPercent,
    expiresFormatted,
    isExpired: msRemaining <= 0,
    isExpiringSoon: msRemaining > 0 && daysRemaining <= 2,
  };
}

function CircularGauge({
  percent,
  size = 64,
  strokeWidth = 6,
  tone = "normal",
  centerLabel,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  tone?: "normal" | "warn" | "danger";
  centerLabel: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeClass =
    tone === "danger"
      ? "stroke-red-600"
      : tone === "warn"
        ? "stroke-amber-600"
        : "stroke-stone-900";

  return (
    <div
      style={{ width: size, height: size }}
      className="relative inline-flex shrink-0 items-center justify-center"
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-stone-200"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          className={`transition-all duration-500 ${strokeClass}`}
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-semibold text-stone-900">
        {centerLabel}
      </span>
    </div>
  );
}

interface PendingUpgradeState {
  order: QuotaUpgradeOrder;
  stripeCheckoutUrl?: string | null;
  isLiveStripe?: boolean;
  cryptoPayment?: {
    method: "bitcoin" | "ethereum";
    network: string;
    address: string;
    amount: string;
    uri: string;
    weiHex?: string;
  } | null;
}

export function TripLimitsManager({
  items,
  recentOrders: initialRecentOrders,
  onTripUpgraded,
}: TripLimitsManagerProps) {
  const [recentOrders, setRecentOrders] =
    useState<QuotaUpgradeOrder[]>(initialRecentOrders);
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [targetLimitMb, setTargetLimitMb] = useState<number>(25);
  const [targetRetentionDays, setTargetRetentionDays] = useState<number>(90);
  const [paymentMethod, setPaymentMethod] =
    useState<QuotaPaymentMethod>("stripe");

  const [pendingUpgrade, setPendingUpgrade] =
    useState<PendingUpgradeState | null>(null);
  const [txHashInput, setTxHashInput] = useState("");
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [completedAwsResult, setCompletedAwsResult] =
    useState<AwsScalingResult | null>(null);
  const [completedOrderCode, setCompletedOrderCode] = useState<string | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeEntry =
    activeTripId !== null
      ? (items.find((e) => e.trip.id === activeTripId) ?? null)
      : null;

  // Auto-confirm Stripe Checkout return if ?quota_order=...&stripe_session=... is present
  // 1-Click AWS S3 -> Cloudflare R2 migration modal state
  const [migrationTripId, setMigrationTripId] = useState<string | null>(null);
  const [migrationJurisdiction, setMigrationJurisdiction] =
    useState<R2Jurisdiction>("eu");
  const [migrationQuote, setMigrationQuote] =
    useState<StorageMigrationQuote | null>(null);
  const [migrationObjectsCount, setMigrationObjectsCount] = useState<number>(0);
  const [migrationLoadingQuote, setMigrationLoadingQuote] = useState(false);
  const [migrationPendingJob, setMigrationPendingJob] = useState<{
    id: string;
    orderCode: string;
    sessionId: string | null;
  } | null>(null);
  const [migrationRunning, setMigrationRunning] = useState(false);
  const [migrationError, setMigrationError] = useState<string | null>(null);
  const [migrationCompleted, setMigrationCompleted] = useState<{
    orderCode: string;
    migratedCount: number;
    executionMode: string;
    jurisdiction: R2Jurisdiction;
  } | null>(null);

  const migrationEntry = migrationTripId
    ? items.find((i) => i.trip.id === migrationTripId) ?? null
    : null;

  const fetchMigrationQuote = async (
    tripId: string,
    jurisdiction: R2Jurisdiction,
  ) => {
    setMigrationLoadingQuote(true);
    setMigrationError(null);
    try {
      const res = await fetch("/api/storage/migrate/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId, targetJurisdiction: jurisdiction }),
      });
      const data = (await res.json()) as {
        error?: string;
        objectsCount?: number;
        quote?: StorageMigrationQuote;
      };
      if (!res.ok || !data.quote) {
        setMigrationError(
          data.error ?? "No se pudo calcular el presupuesto de migración.",
        );
        return;
      }
      setMigrationQuote(data.quote);
      setMigrationObjectsCount(data.objectsCount ?? 0);
    } catch {
      setMigrationError("Error de red calculando la migración a Cloudflare R2.");
    } finally {
      setMigrationLoadingQuote(false);
    }
  };

  const openMigrationModal = async (entry: TripQuotaEntry) => {
    const initialJurisdiction: R2Jurisdiction =
      entry.trip.r2Jurisdiction === "global" ? "global" : "eu";
    setMigrationTripId(entry.trip.id);
    setMigrationJurisdiction(initialJurisdiction);
    setMigrationQuote(null);
    setMigrationPendingJob(null);
    setMigrationCompleted(null);
    setMigrationError(null);
    await fetchMigrationQuote(entry.trip.id, initialJurisdiction);
  };

  const closeMigrationModal = () => {
    setMigrationTripId(null);
    setMigrationQuote(null);
    setMigrationPendingJob(null);
    setMigrationCompleted(null);
    setMigrationError(null);
  };

  const handleStartMigration = async () => {
    if (!migrationEntry) return;
    setMigrationRunning(true);
    setMigrationError(null);
    try {
      const res = await fetch("/api/storage/migrate/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId: migrationEntry.trip.id,
          targetJurisdiction: migrationJurisdiction,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        completedImmediately?: boolean;
        job?: { id: string; order_code: string };
        trip?: Trip;
        stripeCheckoutUrl?: string | null;
        sessionId?: string | null;
      };
      if (!res.ok || !data.job) {
        setMigrationError(
          data.error ?? "No se pudo iniciar la migración a Cloudflare R2.",
        );
        return;
      }

      if (data.completedImmediately && data.trip) {
        onTripUpgraded(data.trip);
        setMigrationCompleted({
          orderCode: data.job.order_code,
          migratedCount: 0,
          executionMode: "instant_switch",
          jurisdiction: migrationJurisdiction,
        });
        return;
      }

      if (data.stripeCheckoutUrl) {
        window.location.href = data.stripeCheckoutUrl;
        return;
      }

      // Local sandbox mode (no live Stripe redirect): show confirm & execute button
      setMigrationPendingJob({
        id: data.job.id,
        orderCode: data.job.order_code,
        sessionId: data.sessionId ?? null,
      });
    } catch {
      setMigrationError("Error de red iniciando la migración.");
    } finally {
      setMigrationRunning(false);
    }
  };

  const handleExecuteMigration = async (
    jobId: string,
    stripeSessionId?: string | null,
  ) => {
    setMigrationRunning(true);
    setMigrationError(null);
    try {
      const res = await fetch("/api/storage/migrate/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId,
          stripeSessionId: stripeSessionId ?? undefined,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        job?: { order_code: string; target_jurisdiction?: string };
        trip?: Trip | null;
        migratedCount?: number;
        executionMode?: string;
      };
      if (!res.ok || !data.trip) {
        setMigrationError(
          data.error ?? "No se pudo completar la migración a Cloudflare R2.",
        );
        return;
      }
      onTripUpgraded(data.trip);
      setMigrationPendingJob(null);
      setMigrationCompleted({
        orderCode: data.job?.order_code ?? "MG",
        migratedCount: data.migratedCount ?? 0,
        executionMode: data.executionMode ?? "r2_live",
        jurisdiction:
          data.job?.target_jurisdiction === "global" ? "global" : "eu",
      });
    } catch {
      setMigrationError("Error de red ejecutando la migración a Cloudflare R2.");
    } finally {
      setMigrationRunning(false);
    }
  };

  // Auto-execute R2 migration upon return from Stripe Checkout
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const migJobId = params.get("migration_job");
    const stripeSessionId = params.get("stripe_session");
    if (!migJobId || !stripeSessionId) return;

    void (async () => {
      try {
        const res = await fetch("/api/storage/migrate/execute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: migJobId, stripeSessionId }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          job?: { order_code: string; target_jurisdiction?: string };
          trip?: Trip | null;
          migratedCount?: number;
          executionMode?: string;
        };
        if (data.trip) {
          onTripUpgraded(data.trip);
          setMigrationTripId(data.trip.id);
        }
        setMigrationCompleted({
          orderCode: data.job?.order_code ?? "MG",
          migratedCount: data.migratedCount ?? 0,
          executionMode: data.executionMode ?? "r2_live",
          jurisdiction:
            data.job?.target_jurisdiction === "global" ? "global" : "eu",
        });
        window.history.replaceState({}, "", "/dashboard#limites");
      } catch {
        // Ignore silent return failure
      }
    })();
  }, [onTripUpgraded]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("quota_order");
    const stripeSessionId = params.get("stripe_session");
    if (!orderId || !stripeSessionId) return;

    void (async () => {
      try {
        const res = await fetch("/api/quotas/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, stripeSessionId }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          order: QuotaUpgradeOrder;
          trip: Trip | null;
          awsScalingResult: AwsScalingResult;
        };
        if (data.trip) {
          onTripUpgraded(data.trip);
          setActiveTripId(data.trip.id);
        }
        setRecentOrders((prev) => [
          data.order,
          ...prev.filter((o) => o.id !== data.order.id),
        ]);
        setCompletedAwsResult(data.awsScalingResult);
        setCompletedOrderCode(data.order.orderCode);
        window.history.replaceState({}, "", "/dashboard#limites");
      } catch {
        // Ignore silent return failure
      }
    })();
  }, [onTripUpgraded]);

  const openModalForEntry = (entry: TripQuotaEntry) => {
    const currMb = Math.max(
      5,
      Math.round(
        (entry.trip.storageLimitBytes ?? DEFAULT_GALLERY_LIMIT_BYTES) /
          (1024 * 1024),
      ),
    );
    const currDays = Math.max(
      10,
      entry.trip.retentionDays ?? DEFAULT_GALLERY_RETENTION_DAYS,
    );

    const nextPresetMb =
      STORAGE_PRESETS_MB.find((p) => p.mb > currMb)?.mb ?? currMb + 50;
    const nextPresetDays =
      RETENTION_PRESETS_DAYS.find((p) => p.days > currDays)?.days ?? currDays;

    setActiveTripId(entry.trip.id);
    setTargetLimitMb(nextPresetMb);
    setTargetRetentionDays(nextPresetDays);
    setPaymentMethod("stripe");
    setPendingUpgrade(null);
    setTxHashInput("");
    setCompletedAwsResult(null);
    setCompletedOrderCode(null);
    setErrorMessage(null);
  };

  const closeModal = () => {
    setActiveTripId(null);
    setPendingUpgrade(null);
    setCompletedAwsResult(null);
    setCompletedOrderCode(null);
    setErrorMessage(null);
  };

  const currentLimitBytes =
    activeEntry?.trip.storageLimitBytes ?? DEFAULT_GALLERY_LIMIT_BYTES;
  const currentRetentionDays =
    activeEntry?.trip.retentionDays ?? DEFAULT_GALLERY_RETENTION_DAYS;
  const currentLimitMb = Math.max(
    5,
    Math.round(currentLimitBytes / (1024 * 1024)),
  );

  const activeAwsRegion = activeEntry?.trip.awsRegion ?? DEFAULT_AWS_REGION;
  const activeRegionSpec = getAwsRegionSpec(activeAwsRegion);

  const quote = calculateQuotaUpgradeQuote({
    currentLimitBytes,
    targetLimitBytes: targetLimitMb * 1024 * 1024,
    currentRetentionDays,
    targetRetentionDays,
    awsRegion: activeAwsRegion,
  });

  const handleStartUpgrade = async () => {
    if (!activeEntry || quote.totalCents <= 0) return;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/quotas/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId: activeEntry.trip.id,
          targetLimitMb,
          targetRetentionDays,
          paymentMethod,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        order?: QuotaUpgradeOrder;
        stripeCheckoutUrl?: string | null;
        isLiveStripe?: boolean;
        cryptoPayment?: PendingUpgradeState["cryptoPayment"];
      };

      if (!res.ok || !data.order) {
        setErrorMessage(data.error || "No se pudo iniciar la ampliación.");
        return;
      }

      // Live Stripe Checkout redirect
      if (
        paymentMethod === "stripe" &&
        data.isLiveStripe &&
        data.stripeCheckoutUrl
      ) {
        window.location.href = data.stripeCheckoutUrl;
        return;
      }

      setPendingUpgrade({
        order: data.order,
        stripeCheckoutUrl: data.stripeCheckoutUrl,
        isLiveStripe: data.isLiveStripe,
        cryptoPayment: data.cryptoPayment ?? null,
      });
    } catch {
      setErrorMessage("Error de conexión al preparar el pago y escalado AWS.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmAndScaleAws = async (overrideTxHash?: string) => {
    if (!pendingUpgrade) return;
    setConfirming(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/quotas/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: pendingUpgrade.order.id,
          txHash: overrideTxHash || txHashInput.trim() || undefined,
          stripeSessionId:
            pendingUpgrade.order.paymentMethod === "stripe"
              ? (pendingUpgrade.order.paymentReference ?? undefined)
              : undefined,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        order?: QuotaUpgradeOrder;
        trip?: Trip | null;
        awsScalingResult?: AwsScalingResult;
      };

      if (!res.ok || !data.order || !data.awsScalingResult) {
        setErrorMessage(
          data.error || "No se pudo confirmar el pago o escalar AWS.",
        );
        return;
      }

      if (data.trip) {
        onTripUpgraded(data.trip);
      }
      setRecentOrders((prev) => [
        data.order!,
        ...prev.filter((o) => o.id !== data.order!.id),
      ]);
      setCompletedAwsResult(data.awsScalingResult);
      setCompletedOrderCode(data.order.orderCode);
      setPendingUpgrade(null);
    } catch {
      setErrorMessage("Error al confirmar el escalado en AWS.");
    } finally {
      setConfirming(false);
    }
  };

  const handlePayWithInjectedEthWallet = async () => {
    const cryptoReq = pendingUpgrade?.cryptoPayment;
    if (!cryptoReq || cryptoReq.method !== "ethereum") return;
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
        "No se detectó MetaMask / wallet Ethereum en el navegador. Puedes enviar manualmente a la dirección y pegar el Tx Hash.",
      );
      return;
    }

    setErrorMessage(null);
    try {
      const accounts = (await ethProvider.request({
        method: "eth_requestAccounts",
      })) as string[];
      if (!accounts[0]) return;

      const txHash = (await ethProvider.request({
        method: "eth_sendTransaction",
        params: [
          {
            from: accounts[0],
            to: cryptoReq.address,
            value: cryptoReq.weiHex,
          },
        ],
      })) as string;

      setTxHashInput(txHash);
      await handleConfirmAndScaleAws(txHash);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Transacción cancelada en la wallet Ethereum.",
      );
    }
  };

  const totalUsedBytes = items.reduce((s, i) => s + i.usedBytes, 0);
  const totalLimitBytes = items.reduce(
    (s, i) => s + (i.trip.storageLimitBytes ?? DEFAULT_GALLERY_LIMIT_BYTES),
    0,
  );
  const globalStoragePct =
    totalLimitBytes > 0
      ? Math.min(100, Math.round((totalUsedBytes / totalLimitBytes) * 100))
      : 0;

  return (
    <section
      id="limites"
      aria-labelledby="trip-limits-heading"
      className="mt-12"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-stone-500">
            Control de cuotas por viaje · Escalado AWS S3
          </p>
          <h2
            id="trip-limits-heading"
            className="mt-1 font-[family-name:var(--font-serif)] text-3xl text-stone-900"
          >
            Límites de almacenamiento y duración
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Cada galería nace con{" "}
            <strong className="font-medium text-stone-800">5 MB</strong> y{" "}
            <strong className="font-medium text-stone-800">10 días</strong>.
            Amplía cualquier viaje a medida y escala automáticamente su política
            en AWS con Stripe (Bitcoin y Ethereum · Coming soon).
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex items-center gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2.5 text-xs">
            <CircularGauge
              percent={globalStoragePct}
              size={44}
              strokeWidth={4.5}
              tone={
                globalStoragePct >= 90
                  ? "danger"
                  : globalStoragePct >= 75
                    ? "warn"
                    : "normal"
              }
              centerLabel={`${globalStoragePct}%`}
            />
            <div>
              <p className="font-medium text-stone-900">Capacidad total AWS</p>
              <p className="text-[11px] text-stone-500">
                {formatBytesCompact(totalUsedBytes)} /{" "}
                {formatLimitLabel(totalLimitBytes)}
              </p>
            </div>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-stone-200 bg-white/60 px-5 py-8 text-center text-xs text-stone-500">
          Crea tu primer viaje para visualizar y controlar sus límites de
          tamaño, retención y escalado en AWS.
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((entry) => {
            const limitBytes =
              entry.trip.storageLimitBytes ?? DEFAULT_GALLERY_LIMIT_BYTES;
            const storagePercent = Math.min(
              100,
              Math.round((entry.usedBytes / Math.max(limitBytes, 1)) * 100),
            );
            const storageTone =
              storagePercent >= 95
                ? "danger"
                : storagePercent >= 75
                  ? "warn"
                  : "normal";

            const retention = computeRetentionProgress(entry.trip);
            const retentionBarColor = retention.isExpired
              ? "bg-red-600"
              : retention.isExpiringSoon
                ? "bg-amber-600"
                : "bg-stone-900";

            return (
              <li
                key={entry.trip.id}
                className="flex flex-col gap-4 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-4 sm:p-5 lg:flex-row lg:items-center"
              >
                {/* Left: Circular Storage Ring + Trip identity */}
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <CircularGauge
                    percent={storagePercent}
                    size={62}
                    strokeWidth={5.5}
                    tone={storageTone}
                    centerLabel={`${storagePercent}%`}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/trips/${entry.trip.id}`}
                        className="truncate text-base font-semibold text-stone-900 hover:underline"
                      >
                        {entry.trip.title}
                      </Link>
                      {entry.trip.storageBackend === "cloudflare_r2" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-900">
                          <Zap className="h-3 w-3" aria-hidden="true" />
                          <span>
                            Cloudflare R2 ·{" "}
                            {(entry.trip.r2Jurisdiction ?? "eu").toUpperCase()} ·
                            0 € egress
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 font-mono text-[10px] text-stone-600">
                          <Cloud className="h-3 w-3" aria-hidden="true" />
                          <span>
                            AWS S3 {entry.trip.awsRegion ?? DEFAULT_AWS_REGION} ·{" "}
                            {entry.trip.awsStorageClass ?? "STANDARD"} ·{" "}
                            {entry.trip.monthlyEgressCapGb ??
                              AWS_S3_MONTHLY_EGRESS_CAP_GB}{" "}
                            GB/mes
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                      <span className="inline-flex items-center gap-1">
                        <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          <strong className="font-medium text-stone-800">
                            {formatBytesCompact(entry.usedBytes)}
                          </strong>{" "}
                          / {formatLimitLabel(limitBytes)}
                        </span>
                      </span>
                      {entry.galleryTitle && (
                        <span>· {entry.galleryTitle}</span>
                      )}
                      <span>
                        · {entry.memoryCount}{" "}
                        {entry.memoryCount === 1 ? "recuerdo" : "recuerdos"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Middle: Retention progress bar */}
                <div className="w-full lg:w-64">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-medium text-stone-700">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {retention.isExpired
                          ? "Expirado"
                          : `${retention.daysRemaining} de ${retention.retentionDays} días`}
                      </span>
                    </span>
                    <span className="text-[11px] text-stone-400">
                      hasta {retention.expiresFormatted}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                    <div
                      className={`h-full rounded-full transition-all ${retentionBarColor}`}
                      style={{
                        width: `${Math.max(retention.elapsedPercent, 6)}%`,
                      }}
                    />
                  </div>
                  {entry.trip.awsLifecycleRuleId && (
                    <p className="mt-1 truncate font-mono text-[10px] text-stone-400">
                      Regla S3: {entry.trip.awsLifecycleRuleId}
                    </p>
                  )}
                </div>

                {/* Right: 1-Click R2 Migration (for AWS S3 trips) + Upgrade & Scale trigger */}
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                  {entry.trip.storageBackend !== "cloudflare_r2" && (
                    <button
                      type="button"
                      onClick={() => void openMigrationModal(entry)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2 text-xs font-medium text-stone-800 transition-colors hover:border-stone-500"
                      title="Migrar esta galería de AWS S3 a Cloudflare R2 (tráfico CDN sin coste de egress)"
                    >
                      <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Migrar a R2</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openModalForEntry(entry)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800"
                  >
                    <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ampliar límites</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Recent AWS scaling / quota receipts */}
      {recentOrders.length > 0 && (
        <div className="mt-5 rounded-2xl border border-[var(--hairline)] bg-white/80 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
            Historial reciente de escalado AWS y pagos
          </p>
          <ul className="mt-2.5 divide-y divide-stone-100 text-xs">
            {recentOrders.slice(0, 5).map((ord) => (
              <li
                key={ord.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-stone-400">
                    {ord.orderCode}
                  </span>
                  <span className="font-medium text-stone-800">
                    {formatLimitLabel(ord.newLimitBytes)} ·{" "}
                    {ord.newRetentionDays} días
                  </span>
                  <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] uppercase text-stone-600">
                    {ord.paymentMethod}
                  </span>
                  {ord.awsScalingResult && (
                    <span className="font-mono text-[10px] text-emerald-700">
                      AWS {ord.awsScalingResult.storageClass} (
                      {ord.awsScalingResult.executionMode === "aws_live"
                        ? "live"
                        : "verificado"}
                      )
                    </span>
                  )}
                </div>
                <span className="font-medium text-stone-900">
                  {formatCurrencyCents(ord.amountCents, "EUR")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* UPGRADE & AWS SCALING MODAL */}
      <EditorModal
        open={activeEntry !== null}
        title={
          activeEntry
            ? `Escalar límites y AWS · ${activeEntry.trip.title}`
            : "Ampliar límites"
        }
        subtitle="Aumenta el almacenamiento o la retención de este viaje y aplica la política en AWS S3 al confirmar el pago."
        onClose={closeModal}
      >
        {activeEntry && (
          <div className="space-y-6">
            {/* Completed AWS Scaling Confirmation */}
            {completedAwsResult ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                  <div className="flex items-center gap-2 font-semibold text-emerald-900">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    <span>Pago confirmado y AWS S3 escalado</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-800">
                    Orden <strong className="font-mono">{completedOrderCode}</strong>{" "}
                    completada. Los nuevos límites ya están activos en tu viaje
                    y registrados en tu trazabilidad AWS.
                  </p>
                  <dl className="mt-4 grid grid-cols-1 gap-2 rounded-xl bg-white/80 p-3.5 text-xs text-stone-700 sm:grid-cols-2">
                    <div>
                      <dt className="text-stone-400">Bucket &amp; Región</dt>
                      <dd className="font-mono text-[11px] font-medium text-stone-900">
                        {completedAwsResult.bucket} ({completedAwsResult.region})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-400">Clase AWS S3</dt>
                      <dd className="font-mono text-[11px] font-medium text-stone-900">
                        {completedAwsResult.storageClass}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-400">Regla Lifecycle S3</dt>
                      <dd className="font-mono text-[11px] font-medium text-stone-900">
                        {completedAwsResult.lifecycleRuleId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-400">AWS Request ID</dt>
                      <dd className="font-mono text-[11px] font-medium text-stone-900">
                        {completedAwsResult.awsRequestId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-400">Nuevo límite</dt>
                      <dd className="font-medium text-stone-900">
                        {formatLimitLabel(completedAwsResult.maxBytes)} ·{" "}
                        {completedAwsResult.retentionDays} días
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-400">Modo de ejecución</dt>
                      <dd className="font-medium text-stone-900">
                        {completedAwsResult.executionMode === "aws_live"
                          ? "AWS S3 Live (SigV4)"
                          : "AWS S3 Verificado (entorno local)"}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="cursor-pointer rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
                  >
                    Listo
                  </button>
                </div>
              </div>
            ) : pendingUpgrade ? (
              /* STEP 2: Payment Confirmation (Stripe Sandbox / Bitcoin / Ethereum) */
              <div className="space-y-5">
                <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-stone-500">
                      Orden {pendingUpgrade.order.orderCode}
                    </span>
                    <span className="font-semibold text-stone-900">
                      {formatCurrencyCents(
                        pendingUpgrade.order.amountCents,
                        "EUR",
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-stone-600">
                    Nuevo límite:{" "}
                    <strong>
                      {formatLimitLabel(pendingUpgrade.order.newLimitBytes)}
                    </strong>{" "}
                    ·{" "}
                    <strong>
                      {pendingUpgrade.order.newRetentionDays} días
                    </strong>{" "}
                    (AWS {quote.recommendedAwsClass})
                  </p>
                </div>

                {pendingUpgrade.order.paymentMethod === "stripe" && (
                  <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-stone-900">
                      <CreditCard className="h-4 w-4" aria-hidden="true" />
                      <span>Stripe Checkout (Modo Sandbox local)</span>
                    </div>
                    <p className="leading-relaxed text-stone-600">
                      Sesión{" "}
                      <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px]">
                        {pendingUpgrade.order.paymentReference}
                      </code>{" "}
                      preparada. Al configurar{" "}
                      <code className="font-mono">STRIPE_SECRET_KEY</code> en
                      entorno, redirige automáticamente a Stripe Checkout real;
                      aquí puedes completar el cargo de prueba y disparar el
                      escalado en AWS al instante.
                    </p>
                    <button
                      type="button"
                      disabled={confirming}
                      onClick={() => void handleConfirmAndScaleAws()}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-60"
                    >
                      {confirming ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        Confirmar cargo Stripe (
                        {formatCurrencyCents(
                          pendingUpgrade.order.amountCents,
                          "EUR",
                        )}
                        ) y escalar AWS
                      </span>
                    </button>
                  </div>
                )}

                {pendingUpgrade.cryptoPayment && (
                  <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-stone-900">
                        {pendingUpgrade.cryptoPayment.method === "bitcoin" ? (
                          <Bitcoin
                            className="h-4 w-4 text-amber-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <Wallet
                            className="h-4 w-4 text-indigo-600"
                            aria-hidden="true"
                          />
                        )}
                        <span>{pendingUpgrade.cryptoPayment.network}</span>
                      </span>
                      <span className="font-mono text-sm font-semibold text-stone-900">
                        {pendingUpgrade.cryptoPayment.amount}{" "}
                        {pendingUpgrade.cryptoPayment.method === "bitcoin"
                          ? "BTC"
                          : "ETH"}
                      </span>
                    </div>

                    <div className="rounded-xl bg-stone-50 p-3">
                      <p className="text-[10px] uppercase tracking-[0.12em] text-stone-400">
                        Dirección de depósito
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <code className="break-all font-mono text-[11px] text-stone-800">
                          {pendingUpgrade.cryptoPayment.address}
                        </code>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(
                              pendingUpgrade.cryptoPayment!.address,
                            );
                            setCopiedAddr(true);
                            setTimeout(() => setCopiedAddr(false), 1800);
                          }}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] text-stone-700 hover:border-stone-400"
                        >
                          {copiedAddr ? (
                            <Check className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{copiedAddr ? "Copiada" : "Copiar"}</span>
                        </button>
                      </div>
                    </div>

                    {pendingUpgrade.cryptoPayment.method === "ethereum" && (
                      <button
                        type="button"
                        disabled={confirming}
                        onClick={() => void handlePayWithInjectedEthWallet()}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-900 hover:bg-indigo-100"
                      >
                        <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Enviar con wallet del navegador (MetaMask)</span>
                      </button>
                    )}

                    <div>
                      <label className="block text-[11px] font-medium text-stone-600">
                        Hash de transacción (Tx Hash · opcional en modo prueba)
                      </label>
                      <input
                        type="text"
                        placeholder={
                          pendingUpgrade.cryptoPayment.method === "bitcoin"
                            ? "ej. 4a5e1e4baab89f3a..."
                            : "ej. 0x9c22ff5f21f0b81b..."
                        }
                        value={txHashInput}
                        onChange={(e) => setTxHashInput(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 font-mono text-[11px] text-stone-900 outline-none focus:border-stone-900"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={confirming}
                      onClick={() => void handleConfirmAndScaleAws()}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-60"
                    >
                      {confirming ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Server className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        Verificar pago{" "}
                        {pendingUpgrade.cryptoPayment.method === "bitcoin"
                          ? "BTC"
                          : "ETH"}{" "}
                        y escalar AWS
                      </span>
                    </button>
                  </div>
                )}

                {errorMessage && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700"
                  >
                    {errorMessage}
                  </p>
                )}

                <div className="flex justify-between border-t border-[var(--hairline)] pt-3">
                  <button
                    type="button"
                    onClick={() => setPendingUpgrade(null)}
                    className="cursor-pointer text-xs text-stone-500 underline hover:text-stone-900"
                  >
                    Volver a ajustar límites
                  </button>
                </div>
              </div>
            ) : (
              /* STEP 1: Configure Limits + Live AWS Scaling Plan + Payment Method */
              <>
                {/* Storage limit selector */}
                <div className="rounded-2xl border border-[var(--hairline)] bg-stone-50/60 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-700">
                      1. Límite de tamaño (actual: {currentLimitMb} MB)
                    </p>
                    <span className="font-mono text-sm font-semibold text-stone-900">
                      {formatLimitLabel(targetLimitMb * 1024 * 1024)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {STORAGE_PRESETS_MB.map(({ label, mb }) => {
                      const disabled = mb < currentLimitMb;
                      const active = targetLimitMb === mb;
                      return (
                        <button
                          key={mb}
                          type="button"
                          disabled={disabled}
                          onClick={() => setTargetLimitMb(mb)}
                          className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                            active
                              ? "bg-stone-900 text-stone-50"
                              : "border border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Retention duration selector */}
                <div className="rounded-2xl border border-[var(--hairline)] bg-stone-50/60 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-700">
                      2. Duración / retención (actual: {currentRetentionDays}{" "}
                      días)
                    </p>
                    <span className="font-mono text-sm font-semibold text-stone-900">
                      {targetRetentionDays} días
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {RETENTION_PRESETS_DAYS.map(({ label, days }) => {
                      const disabled = days < currentRetentionDays;
                      const active = targetRetentionDays === days;
                      return (
                        <button
                          key={days}
                          type="button"
                          disabled={disabled}
                          onClick={() => setTargetRetentionDays(days)}
                          className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                            active
                              ? "bg-stone-900 text-stone-50"
                              : "border border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live AWS Scaling Plan + Transparent Cost Breakdown */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-stone-200 bg-white p-4 text-xs">
                    <p className="inline-flex items-center gap-1.5 font-semibold text-stone-900">
                      <Server className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Plan de escalado AWS S3</span>
                    </p>
                    <dl className="mt-2.5 space-y-1.5 text-stone-600">
                      <div className="flex justify-between">
                        <dt>Región</dt>
                        <dd className="font-mono text-stone-900">
                          {quote.awsRegion} · {activeRegionSpec.shortLabel}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Clase S3 asignada</dt>
                        <dd className="font-mono font-semibold text-stone-900">
                          {quote.recommendedAwsClass}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Lifecycle Expiration</dt>
                        <dd className="font-mono text-stone-900">
                          {quote.retentionDays} días
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Cuota máxima prefijo</dt>
                        <dd className="font-mono text-stone-900">
                          {formatLimitLabel(quote.storageTierMb * 1024 * 1024)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-2xl border border-stone-200 bg-white p-4 text-xs">
                    <p className="font-semibold text-stone-900">
                      Coste real AWS {quote.awsRegion} + margen{" "}
                      {quote.appMarginPercent}%
                    </p>
                    <dl className="mt-2.5 space-y-1.5 text-stone-600">
                      <div className="flex justify-between">
                        <dt>
                          AWS S3 ({quote.awsRateEurPerGbMonth.toFixed(4)} €/GB·mes)
                        </dt>
                        <dd>
                          {formatCurrencyCents(quote.storageCostCents, "EUR")}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>AWS Transferencia / Egress (~3× visitas)</dt>
                        <dd>
                          {formatCurrencyCents(quote.bandwidthCostCents, "EUR")}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Margen gitphoto ({quote.appMarginPercent}%)</dt>
                        <dd>
                          {formatCurrencyCents(quote.appMarginCents, "EUR")}
                        </dd>
                      </div>
                      {quote.minGatewayFloorApplied && (
                        <div className="flex justify-between text-[11px] text-stone-400">
                          <dt>Mínimo técnico pasarela (Stripe)</dt>
                          <dd>0,50 €</dd>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-semibold text-stone-900">
                        <dt>Total transparente</dt>
                        <dd>{formatCurrencyCents(quote.totalCents, "EUR")}</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                {/* Payment Method Picker: Stripe active; Bitcoin & Ethereum Coming soon */}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-600">
                    3. Método de pago
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {(
                      [
                        {
                          id: "stripe",
                          label: "Stripe (Tarjeta)",
                          sub: formatCurrencyCents(quote.totalCents, "EUR"),
                          Icon: CreditCard,
                          comingSoon: false,
                        },
                        {
                          id: "bitcoin",
                          label: "Bitcoin (BTC)",
                          sub: `${quote.btcAmount} BTC`,
                          Icon: Bitcoin,
                          comingSoon: true,
                        },
                        {
                          id: "ethereum",
                          label: "Ethereum (ETH)",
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
                          className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-colors ${
                            comingSoon
                              ? "cursor-not-allowed border-[var(--hairline)] bg-[var(--surface-subtle)]/60 text-stone-500 opacity-75"
                              : active
                                ? "hl-p2 cursor-pointer"
                                : "cursor-pointer border-stone-200 bg-white text-stone-800 hover:border-stone-400"
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                            {comingSoon && (
                              <span className="hl-p3 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                                Coming soon
                              </span>
                            )}
                          </div>
                          <span className="mt-2 text-xs font-semibold">
                            {label}
                          </span>
                          <span
                            className={`mt-0.5 font-mono text-[11px] ${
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

                {errorMessage && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700"
                  >
                    {errorMessage}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="cursor-pointer rounded-full border border-stone-200 px-4 py-2 text-xs text-stone-600 hover:border-stone-400"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={submitting || quote.totalCents <= 0}
                    onClick={() => void handleStartUpgrade()}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {quote.totalCents > 0
                        ? `Continuar al pago (${formatCurrencyCents(quote.totalCents, "EUR")})`
                        : "Selecciona un límite superior"}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </EditorModal>

      {/* 1-Click AWS S3 -> Cloudflare R2 Migration Modal */}
      <EditorModal
        open={Boolean(migrationEntry)}
        onClose={closeMigrationModal}
        title="Migrar viaje a Cloudflare R2"
        subtitle={
          migrationEntry
            ? `${migrationEntry.trip.title} · Tráfico CDN sin coste de egress (0 €/GB)`
            : undefined
        }
      >
        {migrationEntry && (
          <div className="space-y-5">
            {migrationCompleted ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-emerald-950">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-semibold">
                        Migración completada a Cloudflare R2 (
                        {migrationCompleted.jurisdiction.toUpperCase()})
                      </p>
                      <p className="mt-1 text-xs text-emerald-900/85">
                        Orden{" "}
                        <span className="font-mono font-semibold">
                          {migrationCompleted.orderCode}
                        </span>{" "}
                        · {migrationCompleted.migratedCount}{" "}
                        {migrationCompleted.migratedCount === 1
                          ? "archivo verificado"
                          : "archivos verificados"}{" "}
                        · Tráfico CDN sin coste de salida (0 €/GB).
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={closeMigrationModal}
                    className="cursor-pointer rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
                  >
                    Volver al dashboard
                  </button>
                </div>
              </div>
            ) : migrationPendingJob ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-4 text-xs text-stone-700">
                  <p className="font-semibold text-stone-900">
                    Orden de migración preparada ({migrationPendingJob.orderCode})
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Modo pruebas local (sin clave Stripe live): confirma para
                    simular el cobro y ejecutar la migración a Cloudflare R2 sin
                    romper tus enlaces compartidos.
                  </p>
                </div>
                {migrationError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700"
                  >
                    {migrationError}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeMigrationModal}
                    className="cursor-pointer rounded-full border border-stone-200 px-4 py-2 text-xs text-stone-600"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={migrationRunning}
                    onClick={() =>
                      void handleExecuteMigration(
                        migrationPendingJob.id,
                        migrationPendingJob.sessionId,
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-60"
                  >
                    {migrationRunning && (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    <span>Confirmar y ejecutar migración R2</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs leading-relaxed text-stone-600">
                  Transfiere los archivos de{" "}
                  <strong>
                    AWS S3 ({migrationEntry.trip.awsRegion ?? DEFAULT_AWS_REGION})
                  </strong>{" "}
                  a <strong>Cloudflare R2</strong> en un solo paso. Tus enlaces
                  compartidos se mantienen intactos y eliminas el límite de 50
                  GB/mes de tráfico saliente.
                </p>

                {/* Target R2 Jurisdiction */}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-600">
                    1. Jurisdicción destino en Cloudflare R2
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {R2_JURISDICTION_CATALOG.map((item) => {
                      const active = migrationJurisdiction === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            setMigrationJurisdiction(item.code);
                            void fetchMigrationQuote(
                              migrationEntry.trip.id,
                              item.code,
                            );
                          }}
                          className={`cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                            active
                              ? "hl-p3"
                              : "border-[var(--hairline)] bg-[var(--canvas)] text-stone-800 hover:border-stone-400"
                          }`}
                        >
                          <p className="text-xs font-semibold">
                            {item.shortLabel}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] opacity-80">
                            {item.jurisdiction}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Transparent One-Time Migration Quote */}
                <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-4 text-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-600">
                    2. Desglose transparente (pago único)
                  </p>
                  {migrationLoadingQuote || !migrationQuote ? (
                    <div className="mt-3 flex items-center gap-2 text-stone-500">
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Calculando tamaño y coste único de salida AWS...</span>
                    </div>
                  ) : (
                    <dl className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <dt className="text-stone-600">
                          Volumen actual a migrar ({migrationObjectsCount}{" "}
                          {migrationObjectsCount === 1 ? "archivo" : "archivos"})
                        </dt>
                        <dd className="font-mono font-medium text-stone-900">
                          {formatBytesCompact(migrationQuote.storedBytes)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-stone-600">
                          Salida única AWS S3 ({migrationQuote.sourceAwsRegion} ·{" "}
                          {migrationQuote.awsOneTimeEgressRateEurPerGb.toFixed(3)}{" "}
                          €/GB)
                        </dt>
                        <dd className="font-mono text-stone-900">
                          {formatCurrencyCents(
                            migrationQuote.awsOneTimeEgressCents,
                            "EUR",
                          )}
                        </dd>
                      </div>
                      {!migrationQuote.isFreeInstantSwitch && (
                        <div className="flex items-center justify-between">
                          <dt className="text-stone-600">
                            Margen operativo gitphoto (15 % · mín. pasarela 1,50 €)
                          </dt>
                          <dd className="font-mono text-stone-900">
                            {formatCurrencyCents(
                              migrationQuote.totalCents -
                                migrationQuote.awsOneTimeEgressCents,
                              "EUR",
                            )}
                          </dd>
                        </div>
                      )}
                      <div className="flex items-baseline justify-between border-t border-[var(--hairline)] pt-2">
                        <dt className="font-semibold text-stone-900">
                          Total migración (tráfico futuro: 0,00 €/GB)
                        </dt>
                        <dd className="font-mono text-base font-bold text-stone-900">
                          {migrationQuote.isFreeInstantSwitch
                            ? "0,00 € (cambio gratis)"
                            : formatCurrencyCents(
                                migrationQuote.totalCents,
                                "EUR",
                              )}
                        </dd>
                      </div>
                    </dl>
                  )}
                </div>

                {migrationError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700"
                  >
                    {migrationError}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 border-t border-[var(--hairline)] pt-4">
                  <button
                    type="button"
                    onClick={closeMigrationModal}
                    className="cursor-pointer rounded-full border border-stone-200 px-4 py-2 text-xs text-stone-600 hover:border-stone-400"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={
                      migrationRunning ||
                      migrationLoadingQuote ||
                      !migrationQuote
                    }
                    onClick={() => void handleStartMigration()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2.5 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                  >
                    {migrationRunning ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {migrationQuote?.isFreeInstantSwitch
                        ? "Cambiar gratis a Cloudflare R2"
                        : migrationQuote
                          ? `Migrar a R2 (${formatCurrencyCents(migrationQuote.totalCents, "EUR")})`
                          : "Migrar a Cloudflare R2"}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </EditorModal>
    </section>
  );
}
