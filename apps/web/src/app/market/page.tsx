import { SiteHeader } from "@/components/SiteHeader";
import { MarketplaceIndexView } from "@/features/market/MarketplaceIndexView";
import { isSiteAdmin } from "@/lib/auth/admin";
import { resolveUserHeaderAvatar } from "@/lib/supabase/avatar";
import {
  mapGearListingRow,
  type GearListingRow,
} from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Mercado P2P — gitphoto",
  description:
    "Equipo fotográfico de segunda mano entre particulares con protección Escrow y fotos reales tomadas con cada pieza.",
};

export default async function MarketplaceIndexPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [listingsRes, profileRes] = await Promise.all([
    supabase
      .from("gear_listings")
      .select("*")
      .eq("for_sale", true)
      .order("created_at", { ascending: false }),
    user
      ? supabase
          .from("profiles")
          .select(
            "display_name, avatar_url, custom_avatar_url, oauth_avatar_url",
          )
          .eq("id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const listings = ((listingsRes.data ?? []) as GearListingRow[]).map(
    mapGearListingRow,
  );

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

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={Boolean(user)}
        userLabel={userLabel}
        avatarUrl={userAvatar}
        isAdmin={isSiteAdmin(user)}
      />
      <MarketplaceIndexView
        listings={listings}
        isAuthenticated={Boolean(user)}
      />
    </div>
  );
}
