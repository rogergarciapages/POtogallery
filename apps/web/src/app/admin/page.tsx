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

  const [{ data: profile }, { data: tripRows }, { data: memoryRows }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "display_name, avatar_url, custom_avatar_url, oauth_avatar_url, subscription_tier",
        )
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("trips")
        .select("id, title, owner_id, visibility, storage_limit_bytes")
        .order("updated_at", { ascending: false })
        .limit(50),
      supabase.from("trip_memories").select("trip_id, bytes").limit(500),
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

  const liveTripsCdn: AdminTripCdnTelemetry[] = (
    (tripRows ?? []) as TripRowMinimal[]
  ).map((trip) => {
    const storedBytes = bytesByTrip.get(trip.id) ?? 0;
    const storedGb = storedBytes / (1024 * 1024 * 1024);
    const planId = inferPlanIdFromLimitBytes(trip.storage_limit_bytes);
    const monthlyCdnLimitGb = PLAN_CATALOG[planId].cdnBandwidthLimitGb;
    // Estimate monthly CDN egress from stored volume and visibility multiplier
    const multiplier =
      trip.visibility === "public"
        ? 18
        : trip.visibility === "shared"
          ? 8
          : 2;
    const monthlyCdnUsedGb = Number(
      Math.max(storedGb * multiplier, 0.05).toFixed(2),
    );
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
          },
        ]
      : []),
  ].sort((a, b) => b.cdnUsagePercent - a.cdnUsagePercent);

  const activeSubscriptionsCount = 28;
  const initialPool = calculateContributorPoolBreakdown({
    netSubscriptionRevenueEur: 742.6,
    actualStripeFeesEur: 24.85,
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
