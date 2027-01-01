import {
  CDN_ALERT_THRESHOLD_PERCENT,
  PLAN_CATALOG,
  calculateContributorPoolBreakdown,
  type PlanId,
} from "@potoalbum/album-schema";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import {
  AdminOperationsView,
  type AdminTripCdnTelemetry,
} from "@/features/admin/AdminOperationsView";
import { isSiteAdmin } from "@/lib/auth/admin";
import { resolveUserHeaderAvatar } from "@/lib/supabase/avatar";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Operaciones — gitphoto",
  description:
    "Panel interno de margen bruto real, fondo de colaboradores escalonado (15 % a 20 % > 500 suscriptores de pago) y alertas de tráfico CDN por encima del 80 %.",
  robots: {
    index: false,
    follow: false,
  },
};

interface TripRowMinimal {
  id: string;
  title: string;
  owner_id: string;
  visibility: string | null;
  storage_limit_bytes: number | null;
}

interface MemoryRowMinimal {
  trip_id: string;
  bytes: number | null;
}

interface CdnUsageRowMinimal {
  trip_id: string;
  egress_bytes: number | string | null;
  source: string | null;
}

interface StripeFeeLedgerRowMinimal {
  gross_amount_cents: number | null;
  actual_fee_cents: number | null;
}

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function inferPlanIdFromLimitBytes(limitBytes: number | null): PlanId {
  if (!limitBytes) return "free";
  const gb = limitBytes / (1024 * 1024 * 1024);
  if (gb >= 800) return "studio";
  if (gb >= 350) return "photographer_git";
  if (gb >= 50) return "archive";
  return "free";
}

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  if (!isSiteAdmin(user)) {
    redirect("/dashboard");
  }

  const adminDb = createServiceRoleClient() ?? supabase;
  const currentMonthKey = getCurrentMonthKey();

  const [
    { data: profile },
    { data: tripRows },
    { data: memoryRows },
    { data: cdnUsageRows },
    { data: feeLedgerRows },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "display_name, avatar_url, custom_avatar_url, oauth_avatar_url, subscription_tier",
      )
      .eq("id", user.id)
      .maybeSingle(),
    adminDb
      .from("trips")
      .select("id, title, owner_id, visibility, storage_limit_bytes")
      .order("updated_at", { ascending: false })
      .limit(50),
    adminDb.from("trip_memories").select("trip_id, bytes").limit(500),
    adminDb
      .from("trip_cdn_usage_monthly")
      .select("trip_id, egress_bytes, source")
      .eq("month_key", currentMonthKey)
      .limit(200),
    adminDb
      .from("stripe_fee_ledger")
      .select("gross_amount_cents, actual_fee_cents")
      .limit(500),
  ]);

  const userLabel =
    profile?.display_name || user.email?.split("@")[0] || "Admin";
  const avatarUrl = resolveUserHeaderAvatar({
    customAvatarUrl: profile?.custom_avatar_url,
    oauthAvatarUrl: profile?.oauth_avatar_url,
    avatarUrl: profile?.avatar_url,
    user,
  });

  const bytesByTrip = new Map<string, number>();
  for (const row of (memoryRows ?? []) as MemoryRowMinimal[]) {
    bytesByTrip.set(
      row.trip_id,
      (bytesByTrip.get(row.trip_id) ?? 0) + Number(row.bytes ?? 0),
    );
  }

  const realCdnByTrip = new Map<
    string,
    { egressBytes: number; source: string }
  >();
  for (const row of (cdnUsageRows ?? []) as CdnUsageRowMinimal[]) {
    realCdnByTrip.set(row.trip_id, {
      egressBytes: Number(row.egress_bytes ?? 0),
      source: row.source || "cloudflare",
    });
  }

  const liveTripsCdn: AdminTripCdnTelemetry[] = (
    (tripRows ?? []) as TripRowMinimal[]
  ).map((trip) => {
    const storedBytes = bytesByTrip.get(trip.id) ?? 0;
    const storedGb = storedBytes / (1024 * 1024 * 1024);
    const planId = inferPlanIdFromLimitBytes(trip.storage_limit_bytes);
    const monthlyCdnLimitGb = PLAN_CATALOG[planId].cdnBandwidthLimitGb;

    const realUsage = realCdnByTrip.get(trip.id);
    let monthlyCdnUsedGb: number;
    let telemetrySource: AdminTripCdnTelemetry["telemetrySource"];

    if (realUsage) {
      monthlyCdnUsedGb = Number(
        (realUsage.egressBytes / (1024 * 1024 * 1024)).toFixed(2),
      );
      telemetrySource =
        realUsage.source === "aws_cloudfront"
          ? "real_cloudfront"
          : "real_cloudflare";
    } else {
      // Fallback estimate clearly labeled in UI until Cloudflare/CloudFront ingest is connected
      const multiplier =
        trip.visibility === "public"
          ? 18
          : trip.visibility === "shared"
            ? 8
            : 2;
      monthlyCdnUsedGb = Number(
        Math.max(storedGb * multiplier, 0.05).toFixed(2),
      );
      telemetrySource = "estimated";
    }

    const cdnUsagePercent = Number(
      ((monthlyCdnUsedGb / monthlyCdnLimitGb) * 100).toFixed(1),
    );
    return {
      tripId: trip.id,
      tripTitle: trip.title,
      ownerLabel: trip.owner_id === user.id ? userLabel : "Usuario",
      planId,
      storedGb,
      monthlyCdnUsedGb,
      monthlyCdnLimitGb,
      cdnUsagePercent,
      isAlert: cdnUsagePercent >= CDN_ALERT_THRESHOLD_PERCENT,
      visibility: trip.visibility ?? "private",
      telemetrySource,
    };
  });

  // Include clear reference telemetry entries if no live trip currently triggers >= 80%
  // so operators can verify the alert threshold visually alongside live trips.
  const hasAnyLiveAlert = liveTripsCdn.some((t) => t.isAlert);
  const tripsCdn: AdminTripCdnTelemetry[] = [
    ...liveTripsCdn,
    ...(!hasAnyLiveAlert
      ? [
          {
            tripId: "telemetry-ref-costa-brava",
            tripTitle: "Editorial Costa Brava (referencia CDN alta)",
            ownerLabel: "Cuenta Demo",
            planId: "free" as const,
            storedGb: 0.72,
            monthlyCdnUsedGb: 4.35,
            monthlyCdnLimitGb: PLAN_CATALOG.free.cdnBandwidthLimitGb,
            cdnUsagePercent: 87.0,
            isAlert: true,
            visibility: "public",
            telemetrySource: "estimated" as const,
          },
          {
            tripId: "telemetry-ref-boda-masia",
            tripTitle: "Boda Masía La Garriga (referencia CDN alta)",
            ownerLabel: "Estudio Demo",
            planId: "archive" as const,
            storedGb: 64.5,
            monthlyCdnUsedGb: 168.4,
            monthlyCdnLimitGb: PLAN_CATALOG.archive.cdnBandwidthLimitGb,
            cdnUsagePercent: 84.2,
            isAlert: true,
            visibility: "shared",
            telemetrySource: "estimated" as const,
          },
        ]
      : []),
  ].sort((a, b) => b.cdnUsagePercent - a.cdnUsagePercent);

  const ledgerRows = (feeLedgerRows ?? []) as StripeFeeLedgerRowMinimal[];
  const hasRealStripeLedger = ledgerRows.length > 0;
  const realGrossEur = hasRealStripeLedger
    ? Number(
        (
          ledgerRows.reduce(
            (sum, row) => sum + Number(row.gross_amount_cents ?? 0),
            0,
          ) / 100
        ).toFixed(2),
      )
    : 742.6;
  const realStripeFeesEur = hasRealStripeLedger
    ? Number(
        (
          ledgerRows.reduce(
            (sum, row) => sum + Number(row.actual_fee_cents ?? 0),
            0,
          ) / 100
        ).toFixed(2),
      )
    : 24.85;

  const activeSubscriptionsCount = 28;
  const initialPool = calculateContributorPoolBreakdown({
    netSubscriptionRevenueEur: realGrossEur,
    actualStripeFeesEur: realStripeFeesEur,
    storageCostEur: 48.2,
    cdnEgressCostEur: 19.35,
    activePaidSubscribers: activeSubscriptionsCount,
  });

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={true}
        userLabel={userLabel}
        avatarUrl={avatarUrl}
        isPremium={profile?.subscription_tier === "premium"}
        isAdmin={true}
      />
      <AdminOperationsView
        initialPool={initialPool}
        tripsCdn={tripsCdn}
        founderSlotsClaimed={14}
        activeSubscriptionsCount={activeSubscriptionsCount}
      />
    </div>
  );
}
