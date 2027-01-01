import { NextResponse } from "next/server";
import {
  extractGitHubAccountFromUser,
  extractOAuthAvatarFromUser,
} from "@/lib/supabase/avatar";
import { createClient } from "@/lib/supabase/server";

const FALLBACK_PRODUCTION_ORIGIN = "https://gitphoto.com";

function firstHeaderValue(value: string | null): string {
  if (!value) return "";
  return value.split(",")[0]?.trim() ?? "";
}

function resolvePublicOrigin(request: Request): string {
  const forwardedHost = firstHeaderValue(
    request.headers.get("x-forwarded-host"),
  );
  const forwardedProto = firstHeaderValue(
    request.headers.get("x-forwarded-proto"),
  );

  // 1. Prefer x-forwarded-host + x-forwarded-proto (Coolify / Traefik / Cloudflare)
  if (forwardedHost && !forwardedHost.startsWith("0.0.0.0")) {
    const proto =
      forwardedProto === "http" || forwardedProto === "https"
        ? forwardedProto
        : "https";
    return `${proto}://${forwardedHost}`;
  }

  // 2. Fall back to Host header when it is not the container bind address (0.0.0.0)
  const host = firstHeaderValue(request.headers.get("host"));
  if (host && !host.startsWith("0.0.0.0")) {
    const isLocalHost =
      host.startsWith("localhost") || host.startsWith("127.0.0.1");
    const proto =
      forwardedProto === "http" || forwardedProto === "https"
        ? forwardedProto
        : isLocalHost
          ? "http"
          : "https";
    return `${proto}://${host}`;
  }

  // 3. Production fallback via NEXT_PUBLIC_SITE_URL or canonical domain
  const envSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(
    /\/+$/,
    "",
  );
  if (envSiteUrl) {
    return envSiteUrl;
  }

  return FALLBACK_PRODUCTION_ORIGIN;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const publicOrigin = resolvePublicOrigin(request);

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

      return NextResponse.redirect(`${publicOrigin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${publicOrigin}/login?error=oauth`);
}
