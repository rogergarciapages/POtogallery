import { NextResponse } from "next/server";
import { verifyGithubWebhookSignature } from "@/lib/git/sync-auth";

interface GithubPushCommit {
  id?: string;
  message?: string;
  added?: string[];
  modified?: string[];
  removed?: string[];
}

interface GithubPushPayload {
  ref?: string;
  after?: string;
  repository?: {
    full_name?: string;
    default_branch?: string;
  };
  commits?: GithubPushCommit[];
}

const MEDIA_EXT_REGEX = /\.(jpe?g|png|webp|avif|heic|mp4|mov|webm|md|json)$/i;

/**
 * GitHub Push Webhook endpoint for Git Pro users.
 * Verifies HMAC-SHA256 (`X-Hub-Signature-256`) when `GITHUB_WEBHOOK_SECRET`
 * is configured and inspects added/modified/removed gallery files.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;

  if (webhookSecret) {
    const sig = request.headers.get("x-hub-signature-256");
    const valid = verifyGithubWebhookSignature({
      rawBody,
      signatureHeader: sig,
      secret: webhookSecret,
    });
    if (!valid) {
      return NextResponse.json(
        { error: "Firma X-Hub-Signature-256 inválida." },
        { status: 401 },
      );
    }
  }

  const eventType = request.headers.get("x-github-event") ?? "push";
  if (eventType === "ping") {
    return NextResponse.json({ ok: true, event: "ping", status: "connected" });
  }

  if (eventType !== "push") {
    return NextResponse.json({
      ok: true,
      ignored: true,
      event: eventType,
    });
  }

  let payload: GithubPushPayload;
  try {
    payload = JSON.parse(rawBody) as GithubPushPayload;
  } catch {
    return NextResponse.json(
      { error: "Payload JSON de GitHub inválido." },
      { status: 400 },
    );
  }

  const branch = (payload.ref ?? "refs/heads/main").replace("refs/heads/", "");
  const commits = Array.isArray(payload.commits) ? payload.commits : [];

  const added = new Set<string>();
  const modified = new Set<string>();
  const removed = new Set<string>();

  for (const commit of commits) {
    for (const file of commit.added ?? []) {
      if (MEDIA_EXT_REGEX.test(file)) added.add(file);
    }
    for (const file of commit.modified ?? []) {
      if (MEDIA_EXT_REGEX.test(file)) modified.add(file);
    }
    for (const file of commit.removed ?? []) {
      if (MEDIA_EXT_REGEX.test(file)) removed.add(file);
    }
  }

  return NextResponse.json({
    ok: true,
    event: "push",
    repository: payload.repository?.full_name ?? "unknown",
    branch,
    headCommitSha: payload.after ?? null,
    detectedMediaChanges: {
      added: Array.from(added),
      modified: Array.from(modified),
      removed: Array.from(removed),
    },
    recommendation:
      "Para subir binarios directamente al almacenamiento sin inflar Git, usa la GitHub Action oficial junto con POTOALBUM_GIT_TOKEN.",
  });
}
