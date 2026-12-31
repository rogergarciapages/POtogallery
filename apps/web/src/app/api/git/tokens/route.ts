import {
  parseGitCreateTokenRequest,
  type GitCreateTokenRequest,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import {
  generateGitAccessToken,
  mapGitCommitRow,
  mapGitTokenRow,
  type GitAccessTokenRow,
  type GitSyncCommitRow,
} from "@/lib/git/sync-auth";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const [tokensRes, commitsRes] = await Promise.all([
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

  if (tokensRes.error) {
    return NextResponse.json(
      { error: tokensRes.error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({
    tokens: ((tokensRes.data ?? []) as GitAccessTokenRow[]).map(mapGitTokenRow),
    commits: ((commitsRes.data ?? []) as GitSyncCommitRow[]).map(
      mapGitCommitRow,
    ),
    headlessCliReady: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  let body: GitCreateTokenRequest;
  try {
    body = parseGitCreateTokenRequest(await request.json());
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Parámetros de token Git inválidos.",
      },
      { status: 400 },
    );
  }

  const { rawToken, tokenPrefix, tokenHash } = generateGitAccessToken();
  const expiresAt =
    typeof body.expiresInDays === "number"
      ? new Date(
          Date.now() + body.expiresInDays * 24 * 60 * 60 * 1000,
        ).toISOString()
      : null;

  const { data: inserted, error } = await supabase
    .from("git_access_tokens")
    .insert({
      user_id: user.id,
      name: body.name,
      token_prefix: tokenPrefix,
      token_hash: tokenHash,
      scopes: body.scopes,
      expires_at: expiresAt,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: error?.message ?? "No se pudo crear el token Git." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      token: mapGitTokenRow(inserted as GitAccessTokenRow),
      // Shown ONCE at creation time — only the SHA-256 hash is stored in Postgres
      secretToken: rawToken,
    },
    { status: 201 },
  );
}
