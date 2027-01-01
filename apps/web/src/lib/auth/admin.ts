import type { User } from "@supabase/supabase-js";

/**
 * Resolves whether an authenticated Supabase user is a site administrator.
 *
 * Security rule: NEVER inspect `user.user_metadata`, because end users can edit
 * it via client SDK calls. Only trust server-controlled `app_metadata` claims
 * or the server-only `ADMIN_EMAILS` environment variable.
 */
export function isSiteAdmin(user: User | null | undefined): boolean {
  if (!user) return false;

  const appMeta = user.app_metadata as Record<string, unknown> | undefined;
  if (appMeta) {
    if (appMeta.role === "admin" || appMeta.is_admin === true) {
      return true;
    }
    if (Array.isArray(appMeta.roles) && appMeta.roles.includes("admin")) {
      return true;
    }
  }

  const rawEnv = process.env.ADMIN_EMAILS?.trim();
  if (rawEnv && user.email) {
    const allowedEmails = rawEnv
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean);
    if (allowedEmails.includes(user.email.trim().toLowerCase())) {
      return true;
    }
  }

  return false;
}
