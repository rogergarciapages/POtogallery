import { NextResponse } from "next/server";
import {
  extractGitHubAccountFromUser,
  extractOAuthAvatarFromUser,
} from "@/lib/supabase/avatar";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";
  const safeNext = next.startsWith("/") ? next : "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Sync inherited OAuth avatar/provider into profiles without ever overriding custom_avatar_url
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const oauth = extractOAuthAvatarFromUser(user);
        const github = extractGitHubAccountFromUser(user);

        if (oauth.provider || oauth.avatarUrl || github.connected) {
          const { data: existingProfile } = await supabase
            .from("profiles")
            .select("id, display_name, username, custom_avatar_url")
            .eq("id", user.id)
            .maybeSingle();

          const nowIso = new Date().toISOString();
          const resolvedDisplayName =
            existingProfile?.display_name ||
            github.fullName ||
            github.username ||
            user.email?.split("@")[0] ||
            "Usuario";
          const resolvedUsername =
            existingProfile?.username ||
            (github.username ? github.username.toLowerCase() : null);

          await supabase.from("profiles").upsert({
            id: user.id,
            display_name: resolvedDisplayName,
            username: resolvedUsername,
            oauth_provider: github.connected ? "github" : oauth.provider,
            oauth_avatar_url: github.avatarUrl ?? oauth.avatarUrl,
            avatar_url:
              existingProfile?.custom_avatar_url ||
              github.avatarUrl ||
              oauth.avatarUrl,
            updated_at: nowIso,
          });
        }
      }

      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback`);
}
