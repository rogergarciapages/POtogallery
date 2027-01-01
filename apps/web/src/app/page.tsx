import { isUserPremiumActive } from "@potoalbum/album-schema";
import { LandingPage } from "@/features/landing/LandingPage";
import { isSiteAdmin } from "@/lib/auth/admin";
import { resolveUserHeaderAvatar } from "@/lib/supabase/avatar";
import {
  extractSubscriptionState,
  type ProfileRow,
} from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let userLabel: string | undefined;
  let avatarUrl: string | null = null;
  let isPremium = false;

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "display_name, avatar_url, custom_avatar_url, oauth_avatar_url, subscription_tier, ad_free_enabled",
      )
      .eq("id", user.id)
      .maybeSingle();

    userLabel =
      profile?.display_name || user.email?.split("@")[0] || undefined;
    avatarUrl = resolveUserHeaderAvatar({
      customAvatarUrl: profile?.custom_avatar_url,
      oauthAvatarUrl: profile?.oauth_avatar_url,
      avatarUrl: profile?.avatar_url,
      user,
    });
    isPremium = isUserPremiumActive(
      extractSubscriptionState(profile as Partial<ProfileRow> | null),
    );
  }

  return (
    <LandingPage
      isAuthenticated={Boolean(user)}
      userLabel={userLabel}
      avatarUrl={avatarUrl}
      isPremium={isPremium}
      isAdmin={isSiteAdmin(user)}
    />
  );
}
