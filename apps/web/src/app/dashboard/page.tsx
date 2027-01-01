import { isUserPremiumActive } from "@potoalbum/album-schema";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { DashboardView } from "@/features/dashboard/DashboardView";
import { isSiteAdmin } from "@/lib/auth/admin";
import { resolveUserHeaderAvatar } from "@/lib/supabase/avatar";
import {
  computeUserDashboardStats,
  extractSubscriptionState,
  mapGalleryRow,
  mapMemoryRow,
  mapQuotaUpgradeOrderRow,
  mapTripRow,
  type GalleryRow,
  type ProfileRow,
  type QuotaUpgradeOrderRow,
  type TripMemoryRow,
  type TripRow,
} from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard — gitphoto",
  description: "Estadísticas, cuotas independientes, galerías y viajes.",
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const [
    profileRes,
    galleriesRes,
    tripsRes,
    memoriesRes,
    storeListingsRes,
    activeOrdersRes,
    quotaOrdersRes,
    gitCommitsCountRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "display_name, avatar_url, custom_avatar_url, oauth_avatar_url, subscription_tier, ad_free_enabled, premium_billing_cycle, premium_activated_at, premium_renews_at, account_storage_cap_bytes",
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("galleries")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("trips")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("trip_memories")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("gear_listings")
      .select("id")
      .eq("seller_id", user.id)
      .eq("for_sale", true),
    supabase
      .from("escrow_orders")
      .select("id, seller_id, buyer_id, status")
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
      .in("status", ["escrow_funded", "shipped", "delivered", "disputed"]),
    supabase
      .from("quota_upgrade_orders")
      .select("*")
      .eq("user_id", user.id)
      .eq("payment_status", "paid")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("git_sync_commits")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
  ]);

  const recentQuotaOrders = (
    (quotaOrdersRes.data ?? []) as QuotaUpgradeOrderRow[]
  ).map(mapQuotaUpgradeOrderRow);

  const activeOrders = activeOrdersRes.data ?? [];
  const pendingEscrow = {
    sellerToShip: activeOrders.filter(
      (o) => o.seller_id === user.id && o.status === "escrow_funded",
    ).length,
    buyerInTransit: activeOrders.filter(
      (o) =>
        o.buyer_id === user.id &&
        (o.status === "shipped" || o.status === "delivered"),
    ).length,
    disputed: activeOrders.filter((o) => o.status === "disputed").length,
  };

  const galleries = ((galleriesRes.data ?? []) as GalleryRow[]).map(
    mapGalleryRow,
  );
  const trips = ((tripsRes.data ?? []) as TripRow[]).map(mapTripRow);
  const memories = ((memoriesRes.data ?? []) as TripMemoryRow[]).map(
    mapMemoryRow,
  );

  const subscription = extractSubscriptionState(
    profileRes.data as Partial<ProfileRow> | null,
  );
  const isPremium = isUserPremiumActive(subscription);

  const stats = computeUserDashboardStats({
    galleries,
    trips,
    memories,
    storeItemsCount: (storeListingsRes.data ?? []).length,
    gitCommitsCount: gitCommitsCountRes.count ?? 0,
    isPremium,
  });

  const memoriesByTrip = new Map<
    string,
    { count: number; bytes: number; firstUrl: string | null }
  >();
  for (const row of (memoriesRes.data ?? []) as TripMemoryRow[]) {
    const entry = memoriesByTrip.get(row.trip_id) ?? {
      count: 0,
      bytes: 0,
      firstUrl: null,
    };
    entry.count += 1;
    entry.bytes += Number(row.bytes);
    if (!entry.firstUrl && row.mime_type.startsWith("image/")) {
      entry.firstUrl = row.preview_url;
    }
    memoriesByTrip.set(row.trip_id, entry);
  }

  const tripItems = trips.map((trip) => {
    const agg = memoriesByTrip.get(trip.id);
    return {
      trip,
      memoryCount: agg?.count ?? 0,
      totalBytes: agg?.bytes ?? 0,
      coverUrl: trip.coverUrl ?? agg?.firstUrl ?? null,
    };
  });

  const displayName =
    profileRes.data?.display_name ||
    (typeof user.user_metadata?.display_name === "string" &&
      user.user_metadata.display_name) ||
    user.email?.split("@")[0] ||
    "viajero";

  const avatarUrl = resolveUserHeaderAvatar({
    customAvatarUrl: profileRes.data?.custom_avatar_url,
    oauthAvatarUrl: profileRes.data?.oauth_avatar_url,
    avatarUrl: profileRes.data?.avatar_url,
    user,
  });

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={true}
        userLabel={displayName}
        avatarUrl={avatarUrl}
        isPremium={isPremium}
        isAdmin={isSiteAdmin(user)}
      />
      <DashboardView
        userId={user.id}
        displayName={displayName}
        galleries={galleries}
        trips={tripItems}
        stats={stats}
        pendingEscrow={pendingEscrow}
        recentQuotaOrders={recentQuotaOrders}
        initialSubscription={subscription}
      />
    </div>
  );
}
