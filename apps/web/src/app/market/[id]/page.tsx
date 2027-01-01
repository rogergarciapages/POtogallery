import { Lock } from "lucide-react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import {
  MarketplaceProductView,
  type GearSamplePhoto,
} from "@/features/market/MarketplaceProductView";
import { isSiteAdmin } from "@/lib/auth/admin";
import { resolveUserHeaderAvatar } from "@/lib/supabase/avatar";
import {
  mapGearListingRow,
  mapShippingAddressRow,
  type GearListingRow,
  type ShippingAddressRow,
} from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function MarketplaceProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [listingRes, profileRes, addressesRes] = await Promise.all([
    supabase.from("gear_listings").select("*").eq("id", id).maybeSingle(),
    user
      ? supabase
          .from("profiles")
          .select(
            "display_name, avatar_url, custom_avatar_url, oauth_avatar_url",
          )
          .eq("id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    user
      ? supabase
          .from("shipping_addresses")
          .select("*")
          .eq("user_id", user.id)
          .order("is_default", { ascending: false })
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const userLabel = user
    ? profileRes.data?.display_name || user.email?.split("@")[0] || "Usuario"
    : undefined;
  const userAvatar = user
    ? resolveUserHeaderAvatar({
        customAvatarUrl: profileRes.data?.custom_avatar_url,
        oauthAvatarUrl: profileRes.data?.oauth_avatar_url,
        avatarUrl: profileRes.data?.avatar_url,
        user,
      })
    : null;

  if (!listingRes.data) {
    return (
      <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
        <SiteHeader
          isAuthenticated={Boolean(user)}
          userLabel={userLabel}
          avatarUrl={userAvatar}
          isAdmin={isSiteAdmin(user)}
        />
        <main className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
          <Lock className="h-7 w-7 text-stone-400" aria-hidden="true" />
          <h1 className="mt-4 font-[family-name:var(--font-serif)] text-3xl text-stone-900">
            Artículo no disponible
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Esta pieza no está actualmente publicada para la venta o ha sido
            retirada por su propietario.
          </p>
          <Link
            href="/market"
            className="mt-6 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50"
          >
            Explorar mercado P2P
          </Link>
        </main>
      </div>
    );
  }

  const listing = mapGearListingRow(listingRes.data as GearListingRow);
  const addresses = ((addressesRes.data ?? []) as ShippingAddressRow[]).map(
    mapShippingAddressRow,
  );

  // Fetch visible real photos taken with this exact piece of gear (RLS keeps private trips private!)
  const { data: taggedMemories } = await supabase
    .from("trip_memories")
    .select("id, trip_id, preview_url, alt, caption, mime_type, gear_items")
    .eq("owner_id", listing.sellerId)
    .contains("gear_items", [{ id: listing.id }])
    .limit(8);

  const imageMemories = (taggedMemories ?? []).filter(
    (m) =>
      typeof m.mime_type === "string" && m.mime_type.startsWith("image/"),
  );

  const sampleTripIds = Array.from(
    new Set(imageMemories.map((m) => m.trip_id as string)),
  );
  const { data: sampleTrips } =
    sampleTripIds.length > 0
      ? await supabase
          .from("trips")
          .select("id, title, share_token, visibility, owner_id")
          .in("id", sampleTripIds)
      : { data: [] };

  const tripById = new Map(
    (sampleTrips ?? []).map((t) => [t.id as string, t]),
  );

  const samplePhotos: GearSamplePhoto[] = imageMemories.map((mem) => {
    const trip = tripById.get(mem.trip_id as string);
    const isOwnerViewer = Boolean(user && trip?.owner_id === user.id);
    const tripHref = isOwnerViewer
      ? `/trips/${mem.trip_id}`
      : trip?.share_token &&
          (trip.visibility === "shared" || trip.visibility === "public")
        ? `/share/${trip.share_token}`
        : null;

    return {
      id: mem.id as string,
      previewUrl: mem.preview_url as string,
      alt: (mem.caption as string | null) ?? (mem.alt as string) ?? listing.name,
      tripTitle: (trip?.title as string | undefined) ?? null,
      tripHref,
    };
  });

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={Boolean(user)}
        userLabel={userLabel}
        avatarUrl={userAvatar}
        isAdmin={isSiteAdmin(user)}
      />
      <MarketplaceProductView
        listing={listing}
        samplePhotos={samplePhotos}
        currentUserId={user?.id ?? null}
        currentUserLabel={userLabel ?? "Comprador"}
        initialAddresses={addresses}
      />
    </div>
  );
}
