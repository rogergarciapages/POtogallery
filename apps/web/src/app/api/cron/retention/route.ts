import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";

const GRACE_PERIOD_DAYS = 7;

function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return false;
  const provided = authHeader.slice(7).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Daily retention worker (trigger via Cloudflare Cron Triggers or Coolify Scheduled Task).
 * Non-destructively archives trips whose `expires_at` passed more than 7 days ago:
 * sets `archived_at = now()`, switches `visibility = 'private'`, and records an
 * audit trail in `public.aws_scaling_events`.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY no configurado en el servidor." },
      { status: 503 },
    );
  }

  const now = new Date();
  const graceCutoffIso = new Date(
    now.getTime() - GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
  const nowIso = now.toISOString();

  const { data: expiredTrips, error: fetchError } = await serviceClient
    .from("trips")
    .select(
      "id, owner_id, title, aws_region, aws_storage_class, storage_limit_bytes, retention_days, expires_at",
    )
    .is("archived_at", null)
    .not("expires_at", "is", null)
    .lt("expires_at", graceCutoffIso)
    .limit(100);

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const rows = expiredTrips ?? [];
  const archivedIds: string[] = [];

  for (const trip of rows) {
    const { error: updateError } = await serviceClient
      .from("trips")
      .update({
        archived_at: nowIso,
        visibility: "private",
        updated_at: nowIso,
      })
      .eq("id", trip.id);

    if (updateError) continue;
    archivedIds.push(trip.id as string);

    await serviceClient.from("aws_scaling_events").insert({
      trip_id: trip.id,
      user_id: trip.owner_id,
      provider: "aws",
      region: trip.aws_region ?? "eu-west-1",
      bucket: "trip-memories",
      prefix: `${trip.owner_id}/${trip.id}/`,
      storage_class: trip.aws_storage_class ?? "STANDARD",
      lifecycle_rule_id: "gitphoto-cron-retention-archive",
      max_bytes: Number(trip.storage_limit_bytes ?? 0),
      retention_days: Number(trip.retention_days ?? 10),
      execution_mode: "aws_live",
      aws_request_id: `cron-ret-${crypto.randomUUID().slice(0, 12)}`,
      payload: {
        action: "soft_archive_expired_trip",
        gracePeriodDays: GRACE_PERIOD_DAYS,
        expiredAt: trip.expires_at,
        archivedAt: nowIso,
      },
    });
  }

  return NextResponse.json({
    ok: true,
    checkedAt: nowIso,
    gracePeriodDays: GRACE_PERIOD_DAYS,
    archivedCount: archivedIds.length,
    archivedTripIds: archivedIds,
  });
}
