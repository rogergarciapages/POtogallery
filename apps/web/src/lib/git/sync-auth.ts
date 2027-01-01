import crypto from "node:crypto";
import {
  GIT_TOKEN_PREFIX,
  GitAccessTokenSummarySchema,
  parseGitSyncCommitRecord,
  type GitAccessTokenSummary,
  type GitSyncCommitRecord,
  type GitTokenScope,
} from "@potoalbum/album-schema";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { createClient as createSessionSupabaseClient } from "@/lib/supabase/server";

export interface GitAccessTokenRow {
  id: string;
  user_id: string;
  name: string;
  token_prefix: string;
  token_hash: string;
  scopes: string[];
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface GitSyncCommitRow {
  id: string;
  user_id: string;
  trip_id: string | null;
  trip_slug: string;
  commit_sha: string;
  branch: string;
  commit_message: string | null;
  files_added: number;
  files_updated: number;
  files_removed: number;
  bytes_delta: number | string;
  strip_gps: boolean;
  source: string;
  status: string;
  created_at: string;
}

export function hashGitAccessToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function generateGitAccessToken(): {
  rawToken: string;
  tokenPrefix: string;
  tokenHash: string;
} {
  const randomPart = crypto.randomBytes(24).toString("hex");
  const rawToken = `${GIT_TOKEN_PREFIX}${randomPart}`;
  const tokenPrefix = rawToken.slice(0, 16);
  const tokenHash = hashGitAccessToken(rawToken);
  return { rawToken, tokenPrefix, tokenHash };
}

function normalizeIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function mapGitTokenRow(row: GitAccessTokenRow): GitAccessTokenSummary {
  const validScopes = (row.scopes ?? []).filter(
    (s): s is GitTokenScope =>
      s === "trips:read" || s === "trips:write" || s === "media:upload",
  );
  return GitAccessTokenSummarySchema.parse({
    id: row.id,
    name: row.name,
    tokenPrefix: row.token_prefix,
    scopes:
      validScopes.length > 0
        ? validScopes
        : ["trips:read", "trips:write", "media:upload"],
    lastUsedAt: normalizeIso(row.last_used_at),
    expiresAt: normalizeIso(row.expires_at),
    revokedAt: normalizeIso(row.revoked_at),
    createdAt: normalizeIso(row.created_at) ?? new Date().toISOString(),
  });
}

export function mapGitCommitRow(row: GitSyncCommitRow): GitSyncCommitRecord {
  const source =
    row.source === "github_webhook" || row.source === "web_dry_run"
      ? row.source
      : "cli";
  const status =
    row.status === "dry_run" || row.status === "rejected"
      ? row.status
      : "synced";

  return parseGitSyncCommitRecord({
    id: row.id,
    userId: row.user_id,
    tripId: row.trip_id,
    tripSlug: row.trip_slug,
    commitSha: row.commit_sha,
    branch: row.branch,
    commitMessage: row.commit_message,
    filesAdded: Number(row.files_added ?? 0),
    filesUpdated: Number(row.files_updated ?? 0),
    filesRemoved: Number(row.files_removed ?? 0),
    bytesDelta: Number(row.bytes_delta ?? 0),
    stripGps: Boolean(row.strip_gps),
    source,
    status,
    createdAt: normalizeIso(row.created_at) ?? new Date().toISOString(),
  });
}

export function createServiceRoleSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  return createSupabaseJsClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export type AuthenticatedGitContext =
  | {
      ok: true;
      userId: string;
      authMode: "pat" | "session";
      tokenId: string | null;
      supabase: Awaited<ReturnType<typeof createSessionSupabaseClient>>;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

/**
 * Authenticates a Git sync API request using either:
 * 1. `Authorization: Bearer poto_git_...` (CLI / Git Hook / GitHub Actions)
 * 2. Active Supabase Auth browser session (used by the Account Walkthrough Dry-Run & UI sync)
 */
export async function authenticateGitRequest(
  request: Request,
): Promise<AuthenticatedGitContext> {
  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  if (bearerToken) {
    if (!bearerToken.startsWith(GIT_TOKEN_PREFIX)) {
      return {
        ok: false,
        status: 401,
        error: `Token inválido. Debe comenzar por "${GIT_TOKEN_PREFIX}".`,
      };
    }

    const tokenHash = hashGitAccessToken(bearerToken);

    // Prefer server-only service role client for headless CLI / GitHub Actions requests
    const serviceClient = createServiceRoleSupabaseClient();
    if (serviceClient) {
      const { data: tokenRow, error } = await serviceClient
        .from("git_access_tokens")
        .select("*")
        .eq("token_hash", tokenHash)
        .is("revoked_at", null)
        .maybeSingle();

      if (error || !tokenRow) {
        return {
          ok: false,
          status: 401,
          error: "Token Git no encontrado o revocado.",
        };
      }

      const typedRow = tokenRow as GitAccessTokenRow;
      if (
        typedRow.expires_at &&
        new Date(typedRow.expires_at).getTime() < Date.now()
      ) {
        return {
          ok: false,
          status: 401,
          error: "El token Git ha caducado. Genera uno nuevo en /account.",
        };
      }

      await serviceClient
        .from("git_access_tokens")
        .update({ last_used_at: new Date().toISOString() })
        .eq("id", typedRow.id);

      return {
        ok: true,
        userId: typedRow.user_id,
        authMode: "pat",
        tokenId: typedRow.id,
        // Service role client shares the exact PostgREST/Storage query surface
        supabase: serviceClient as unknown as Awaited<
          ReturnType<typeof createSessionSupabaseClient>
        >,
      };
    }

    // Fallback when running locally without SUPABASE_SERVICE_ROLE_KEY:
    // verify token inside the authenticated browser session if present.
    const sessionClient = await createSessionSupabaseClient();
    const {
      data: { user },
    } = await sessionClient.auth.getUser();
    if (user) {
      const { data: tokenRow } = await sessionClient
        .from("git_access_tokens")
        .select("*")
        .eq("token_hash", tokenHash)
        .eq("user_id", user.id)
        .is("revoked_at", null)
        .maybeSingle();

      if (tokenRow) {
        const typedRow = tokenRow as GitAccessTokenRow;
        await sessionClient
          .from("git_access_tokens")
          .update({ last_used_at: new Date().toISOString() })
          .eq("id", typedRow.id);
        return {
          ok: true,
          userId: user.id,
          authMode: "pat",
          tokenId: typedRow.id,
          supabase: sessionClient,
        };
      }
    }

    return {
      ok: false,
      status: 503,
      error:
        "Para llamadas CLI sin cookies configura SUPABASE_SERVICE_ROLE_KEY en el servidor (o prueba el Dry-run autenticado desde /account?tab=git).",
    };
  }

  // Cookie session authentication (UI walkthrough Dry-run & quick sync)
  const sessionClient = await createSessionSupabaseClient();
  const {
    data: { user },
  } = await sessionClient.auth.getUser();

  if (!user) {
    return {
      ok: false,
      status: 401,
      error:
        "No autenticado. Envía Authorization: Bearer poto_git_... o inicia sesión.",
    };
  }

  return {
    ok: true,
    userId: user.id,
    authMode: "session",
    tokenId: null,
    supabase: sessionClient,
  };
}

/**
 * Verifies GitHub webhook HMAC-SHA256 signature (`X-Hub-Signature-256: sha256=...`).
 */
export function verifyGithubWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  secret: string;
}): boolean {
  if (!params.signatureHeader || !params.signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const providedHex = params.signatureHeader.slice("sha256=".length).trim();
  const expectedHex = crypto
    .createHmac("sha256", params.secret)
    .update(params.rawBody, "utf8")
    .digest("hex");

  const providedBuf = Buffer.from(providedHex, "utf8");
  const expectedBuf = Buffer.from(expectedHex, "utf8");
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}
