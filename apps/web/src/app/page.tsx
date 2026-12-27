import { LandingPage } from "@/features/landing/LandingPage";
import { resolveUserHeaderAvatar } from "@/lib/supabase/avatar";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let userLabel: string | undefined;
  let avatarUrl: string | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, avatar_url, custom_avatar_url, oauth_avatar_url")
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
  }

  return (
    <LandingPage
      isAuthenticated={Boolean(user)}
      userLabel={userLabel}
      avatarUrl={avatarUrl}
    />
  );
}
