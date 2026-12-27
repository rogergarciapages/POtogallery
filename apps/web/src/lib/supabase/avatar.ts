import { resolveEffectiveAvatarUrl } from "@potoalbum/album-schema";
import type { User } from "@supabase/supabase-js";

export interface DetectedOAuthAvatar {
  provider: string | null;
  avatarUrl: string | null;
}

/**
 * Extracts an inherited avatar URL and provider name (google, github, etc.)
 * from a Supabase Auth user's identities and OAuth metadata.
 */
export function extractOAuthAvatarFromUser(user: User): DetectedOAuthAvatar {
  const identities = user.identities ?? [];
  const oauthIdentity = identities.find(
    (identity) => identity.provider && identity.provider !== "email",
  );

  const identityData =
    (oauthIdentity?.identity_data as Record<string, unknown> | undefined) ?? {};
  const meta = (user.user_metadata as Record<string, unknown> | undefined) ?? {};

  const candidateUrl =
    (typeof identityData.avatar_url === "string" && identityData.avatar_url) ||
    (typeof identityData.picture === "string" && identityData.picture) ||
    (typeof meta.avatar_url === "string" && meta.avatar_url) ||
    (typeof meta.picture === "string" && meta.picture) ||
    null;

  const provider =
    oauthIdentity?.provider ??
    (typeof user.app_metadata?.provider === "string" &&
    user.app_metadata.provider !== "email"
      ? user.app_metadata.provider
      : null);

  return {
    provider,
    avatarUrl: candidateUrl,
  };
}

export function formatProviderName(provider: string | null | undefined): string {
  if (!provider) return "proveedor externo";
  const lower = provider.toLowerCase();
  if (lower === "google") return "Google";
  if (lower === "github") return "GitHub";
  if (lower === "apple") return "Apple";
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

/**
 * Resolves the avatar shown in UI enforcing strict priority:
 * custom uploaded/edited avatar ALWAYS overrides inherited OAuth avatar.
 */
export function resolveUserHeaderAvatar(params: {
  customAvatarUrl?: string | null;
  oauthAvatarUrl?: string | null;
  avatarUrl?: string | null;
  user: User;
}): string | null {
  const detected = extractOAuthAvatarFromUser(params.user);
  return resolveEffectiveAvatarUrl({
    customAvatarUrl: params.customAvatarUrl ?? null,
    oauthAvatarUrl: params.oauthAvatarUrl ?? detected.avatarUrl,
    avatarUrl: params.avatarUrl ?? null,
  });
}
