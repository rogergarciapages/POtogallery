import { isUserPremiumActive } from "@potoalbum/album-schema";
import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { GalleryHubView } from "@/features/galleries/GalleryHubView";
import { isSiteAdmin } from "@/lib/auth/admin";
import { resolveUserHeaderAvatar } from "@/lib/supabase/avatar";
import {
  extractSubscriptionState,
  mapGalleryRow,
  mapGearListingRow,
  mapTripRow,
  type GalleryRow,
  type GearListingRow,
  type ProfileRow,
  type TripMemoryRow,
  type TripRow,
} from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function GalleryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/galleries/${id}`);
  }

  const [galleryRes, profileRes, tripsRes, gearRes] = await Promise.all([
    supabase.from("galleries").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("profiles")
      .select(
        "display_name, avatar_url, custom_avatar_url, oauth_avatar_url, subscription_tier, ad_free_enabled",
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("trips")
      .select("*")
      .eq("gallery_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("gear_listings")
      .select("*")
      .eq("seller_id", user.id)
      .eq("for_sale", true)
      .order("updated_at", { ascending: false }),
  ]);

  if (!galleryRes.data) {
    notFound();
  }

  const gallery = mapGalleryRow(galleryRes.data as GalleryRow);
  const isOwner = gallery.ownerId === user.id;
  if (!isOwner && gallery.visibility === "private") {
    notFound();
  }

  const trips = ((tripsRes.data ?? []) as TripRow[]).map(mapTripRow);
  const tripIds = trips.map((t) => t.id);

  const memorySummary = new Map<string, { count: number; firstUrl: string | null }>();
  if (tripIds.length > 0) {
    const { data: memRows } = await supabase
      .from("trip_memories")
      .select("trip_id, mime_type, preview_url")
      .in("trip_id", tripIds)
      .order("sort_order", { ascending: true });

    for (const row of (memRows ?? []) as Pick<
      TripMemoryRow,
      "trip_id" | "mime_type" | "preview_url"
    >[]) {
      const entry = memorySummary.get(row.trip_id) ?? { count: 0, firstUrl: null };
      entry.count += 1;
      if (!entry.firstUrl && row.mime_type.startsWith("image/")) {
        entry.firstUrl = row.preview_url;
      }
      memorySummary.set(row.trip_id, entry);
    }
  }

  const tripItems = trips.map((trip) => {
    const agg = memorySummary.get(trip.id);
    return {
      trip,
      memoryCount: agg?.count ?? 0,
      coverUrl: trip.coverUrl ?? agg?.firstUrl ?? null,
    };
  });

  const ownerForSaleGear = ((gearRes.data ?? []) as GearListingRow[]).map(
    mapGearListingRow,
  );
  const linkedSet = new Set(gallery.linkedGearIds ?? []);
  const linkedGearListings = ownerForSaleGear.filter((item) =>
    linkedSet.has(item.id),
  );

  const displayName =
    profileRes.data?.display_name || user.email?.split("@")[0] || "Usuario";
  const avatarUrl = resolveUserHeaderAvatar({
    customAvatarUrl: profileRes.data?.custom_avatar_url,
    oauthAvatarUrl: profileRes.data?.oauth_avatar_url,
    avatarUrl: profileRes.data?.avatar_url,
    user,
  });
  const isPremium = isUserPremiumActive(
    extractSubscriptionState(profileRes.data as Partial<ProfileRow> | null),
  );

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={true}
        userLabel={displayName}
        avatarUrl={avatarUrl}
        isPremium={isPremium}
        isAdmin={isSiteAdmin(user)}
      />
      <GalleryHubView
        initialGallery={gallery}
        trips={tripItems}
        ownerForSaleGear={isOwner ? ownerForSaleGear : []}
        linkedGearListings={linkedGearListings}
        isOwner={isOwner}
      />
    </div>
  );
}
