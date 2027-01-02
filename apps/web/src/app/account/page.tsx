import {
  isUserPremiumActive,
  resolveEffectiveAvatarUrl,
} from "@potoalbum/album-schema";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { AccountPanel } from "@/features/auth/AccountPanel";
import { isSiteAdmin } from "@/lib/auth/admin";
import { getConfiguredStorageCapabilities } from "@/lib/storage/s3-client";
import {
  mapGitCommitRow,
  mapGitTokenRow,
  type GitAccessTokenRow,
  type GitSyncCommitRow,
} from "@/lib/git/sync-auth";
import {
  extractGitHubAccountFromUser,
  extractOAuthAvatarFromUser,
} from "@/lib/supabase/avatar";
import {
  mapEscrowOrderRow,
  mapGearListingRow,
  mapProfileRow,
  mapShippingAddressRow,
  type EscrowOrderRow,
  type GearListingRow,
  type ProfileRow,
  type ShippingAddressRow,
} from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Mi cuenta — gitphoto",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const initialTab =
    params.tab === "appearance" ||
    params.tab === "storage" ||
    params.tab === "gear" ||
    params.tab === "orders" ||
    params.tab === "addresses" ||
    params.tab === "git"
      ? params.tab
      : "profile";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/account");
  }

  const [
    profileRes,
    listingsRes,
    addressesRes,
    ordersRes,
    gitTokensRes,
    gitCommitsRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("gear_listings")
      .select("*")
      .eq("seller_id", user.id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("shipping_addresses")
      .select("*")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("escrow_orders")
      .select("*")
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
      .order("created_at", { ascending: false }),
    supabase
      .from("git_access_tokens")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("git_sync_commits")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  const detectedOAuth = extractOAuthAvatarFromUser(user);
  const githubAccount = extractGitHubAccountFromUser(user);
  const nowIso = new Date().toISOString();

  const baseProfile = profileRes.data
    ? mapProfileRow(profileRes.data as ProfileRow)
    : mapProfileRow({
        id: user.id,
        display_name:
          (typeof user.user_metadata?.display_name === "string" &&
            user.user_metadata.display_name) ||
          (typeof user.user_metadata?.full_name === "string" &&
            user.user_metadata.full_name) ||
          user.email?.split("@")[0] ||
          "Usuario",
        username: null,
        avatar_url: detectedOAuth.avatarUrl,
        custom_avatar_url: null,
        oauth_avatar_url: detectedOAuth.avatarUrl,
        oauth_provider: detectedOAuth.provider,
        gear_items: [],
        created_at: nowIso,
        updated_at: nowIso,
      });

  // Sync live status (available/reserved/sold) from gear_listings onto gearItems
  const listingStatusMap = new Map(
    ((listingsRes.data ?? []) as GearListingRow[]).map((row) => {
      const mapped = mapGearListingRow(row);
      return [mapped.id, mapped] as const;
    }),
  );

  const syncedGearItems = baseProfile.gearItems.map((item) => {
    const liveListing = listingStatusMap.get(item.id);
    if (!liveListing || !item.sale) return item;
    return {
      ...item,
      sale: {
        ...item.sale,
        status: liveListing.status,
      },
    };
  });

  const effectiveOAuthUrl =
    detectedOAuth.avatarUrl ?? baseProfile.oauthAvatarUrl ?? null;
  const effectiveOAuthProvider =
    detectedOAuth.provider ?? baseProfile.oauthProvider ?? null;

  const profile = {
    ...baseProfile,
    gearItems: syncedGearItems,
    oauthAvatarUrl: effectiveOAuthUrl,
    oauthProvider: effectiveOAuthProvider,
    avatarUrl: resolveEffectiveAvatarUrl({
      customAvatarUrl: baseProfile.customAvatarUrl,
      oauthAvatarUrl: effectiveOAuthUrl,
      avatarUrl: baseProfile.avatarUrl,
    }),
  };

  const addresses = ((addressesRes.data ?? []) as ShippingAddressRow[]).map(
    mapShippingAddressRow,
  );
  const orders = ((ordersRes.data ?? []) as EscrowOrderRow[]).map(
    mapEscrowOrderRow,
  );
  const gitTokens = ((gitTokensRes.data ?? []) as GitAccessTokenRow[]).map(
    mapGitTokenRow,
  );
  const gitCommits = ((gitCommitsRes.data ?? []) as GitSyncCommitRow[]).map(
    mapGitCommitRow,
  );
  const headlessCliReady = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const storageCapabilities = getConfiguredStorageCapabilities();

  const isPremium = isUserPremiumActive({
    tier: profile.subscriptionTier,
    adFreeEnabled: profile.adFreeEnabled,
  });

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={true}
        userLabel={profile.displayName || user.email}
        avatarUrl={profile.avatarUrl}
        isPremium={isPremium}
        isAdmin={isSiteAdmin(user)}
      />
      <AccountPanel
        email={user.email ?? ""}
        initialProfile={profile}
        detectedOAuth={detectedOAuth}
        initialGithubAccount={githubAccount}
        initialAddresses={addresses}
        initialOrders={orders}
        initialGitTokens={gitTokens}
        initialGitCommits={gitCommits}
        headlessCliReady={headlessCliReady}
        storageCapabilities={storageCapabilities}
        initialTab={initialTab}
      />
    </div>
  );
}
