import { resolveEffectiveAvatarUrl } from "@potoalbum/album-schema";
import type { User } from "@supabase/supabase-js";

export interface DetectedOAuthAvatar {
  provider: string | null;
  avatarUrl: string | null;
}

export interface GitHubAccountDetails {
  connected: boolean;
  identityId: string | null;
  username: string | null;
  fullName: string | null;
  email: string | null;
  avatarUrl: string | null;
  profileUrl: string | null;
  connectedAt: string | null;
  lastSignInAt: string | null;
  canUnlink: boolean;
}

/**
 * Extracts connected GitHub OAuth account details (handle, profile URL, email,
 * avatar, timestamps) from Supabase Auth user identities & metadata.
 */
export function extractGitHubAccountFromUser(user: User): GitHubAccountDetails {
  const identities = user.identities ?? [];
  const githubIdentity = identities.find(
    (identity) => identity.provider?.toLowerCase() === "github",
  );
  const appProvider =
    typeof user.app_metadata?.provider === "string"
      ? user.app_metadata.provider.toLowerCase()
      : null;
  const appProviders = Array.isArray(user.app_metadata?.providers)
    ? (user.app_metadata.providers as unknown[]).map((p) =>
        String(p).toLowerCase(),
      )
    : [];

  const connected = Boolean(
    githubIdentity ||
      appProvider === "github" ||
      appProviders.includes("github"),
  );

  if (!connected) {
    return {
      connected: false,
      identityId: null,
      username: null,
      fullName: null,
      email: null,
      avatarUrl: null,
      profileUrl: null,
      connectedAt: null,
      lastSignInAt: null,
      canUnlink: false,
    };
  }

  const identityData =
    (githubIdentity?.identity_data as Record<string, unknown> | undefined) ??
    {};
  const meta =
    (user.user_metadata as Record<string, unknown> | undefined) ?? {};

  const pickString = (...candidates: unknown[]): string | null => {
    for (const c of candidates) {
      if (typeof c === "string" && c.trim().length > 0) return c.trim();
    }
    return null;
  };

  const username = pickString(
    identityData.user_name,
    identityData.preferred_username,
    identityData.username,
    meta.user_name,
    meta.preferred_username,
  );
  const fullName = pickString(
    identityData.full_name,
    identityData.name,
    meta.full_name,
    meta.name,
  );
  const email = pickString(identityData.email, meta.email, user.email);
  const avatarUrl = pickString(
    identityData.avatar_url,
    identityData.picture,
    meta.avatar_url,
  );

  return {
    connected: true,
    identityId: githubIdentity?.identity_id ?? githubIdentity?.id ?? null,
    username,
    fullName,
    email,
    avatarUrl,
    profileUrl: username
      ? `https://github.com/${encodeURIComponent(username)}`
      : null,
    connectedAt: githubIdentity?.created_at ?? user.created_at ?? null,
    lastSignInAt:
      githubIdentity?.last_sign_in_at ?? user.last_sign_in_at ?? null,
    canUnlink: identities.length > 1,
  };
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
