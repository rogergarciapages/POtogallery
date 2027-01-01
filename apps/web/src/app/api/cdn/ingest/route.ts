import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";

interface CdnMetricEntry {
  tripId: string;
  egressBytes: number;
  requestCount?: number;
  source?: "cloudflare" | "aws_cloudfront" | "supabase" | "worker";
  monthKey?: string;
}

interface CdnIngestPayload {
  entries?: CdnMetricEntry[];
  mode?: "increment" | "set";
}

function isAuthorizedIngestRequest(request: Request): boolean {
  const secret =
    process.env.CDN_INGEST_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return false;
  const provided = authHeader.slice(7).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Ingests real monthly CDN egress telemetry per trip (from a Cloudflare Worker,
 * Cloudflare Logpush / Analytics GraphQL cron, or AWS CloudFront log parser).
 * Protected by `CDN_INGEST_SECRET` (or `CRON_SECRET`) and persisted via service role.
 */
export async function POST(request: Request) {
  if (!isAuthorizedIngestRequest(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY no configurado en el servidor." },
      { status: 503 },
    );
  }

  let body: CdnIngestPayload;
  try {
    body = (await request.json()) as CdnIngestPayload;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const entries = Array.isArray(body.entries) ? body.entries : [];
  if (entries.length === 0 || entries.length > 500) {
    return NextResponse.json(
      { error: "Debes enviar entre 1 y 500 registros en `entries`." },
      { status: 400 },
    );
  }

  const mode = body.mode === "increment" ? "increment" : "set";
  const defaultMonth = getCurrentMonthKey();
  const validSources = new Set([
    "cloudflare",
    "aws_cloudfront",
    "supabase",
    "worker",
  ]);

  const tripIds = Array.from(
    new Set(
      entries
        .map((e) => (typeof e.tripId === "string" ? e.tripId.trim() : ""))
        .filter(Boolean),
    ),
  );

  const { data: tripsData, error: tripsError } = await serviceClient
    .from("trips")
    .select("id, owner_id")
    .in("id", tripIds);

  if (tripsError) {
    return NextResponse.json({ error: tripsError.message }, { status: 500 });
  }

  const ownerByTripId = new Map<string, string>(
    (tripsData ?? []).map((row) => [
      row.id as string,
      row.owner_id as string,
    ]),
  );

  const nowIso = new Date().toISOString();
  let updatedCount = 0;
  let skippedCount = 0;

  for (const entry of entries) {
    const tripId = typeof entry.tripId === "string" ? entry.tripId.trim() : "";
    const ownerId = ownerByTripId.get(tripId);
    const egressBytes = Math.max(0, Math.floor(Number(entry.egressBytes ?? 0)));
    const requestCount = Math.max(
      0,
      Math.floor(Number(entry.requestCount ?? 0)),
    );
    const monthKey =
      typeof entry.monthKey === "string" && /^\d{4}-\d{2}$/.test(entry.monthKey)
        ? entry.monthKey
        : defaultMonth;
    const source =
      entry.source && validSources.has(entry.source)
        ? entry.source
        : "cloudflare";

    if (!ownerId || !Number.isFinite(egressBytes)) {
      skippedCount += 1;
      continue;
    }

    let nextEgressBytes = egressBytes;
    let nextRequestCount = requestCount;

    if (mode === "increment") {
      const { data: existing } = await serviceClient
        .from("trip_cdn_usage_monthly")
        .select("egress_bytes, request_count")
        .eq("trip_id", tripId)
        .eq("month_key", monthKey)
        .maybeSingle();

      if (existing) {
        nextEgressBytes += Number(existing.egress_bytes ?? 0);
        nextRequestCount += Number(existing.request_count ?? 0);
      }
    }

    const { error: upsertError } = await serviceClient
      .from("trip_cdn_usage_monthly")
      .upsert(
        {
          trip_id: tripId,
          owner_id: ownerId,
          month_key: monthKey,
          egress_bytes: nextEgressBytes,
          request_count: nextRequestCount,
          source,
          updated_at: nowIso,
        },
        { onConflict: "trip_id,month_key" },
      );

    if (upsertError) {
      skippedCount += 1;
      continue;
    }
    updatedCount += 1;
  }

  return NextResponse.json({
    ok: true,
    mode,
    monthKey: defaultMonth,
    updatedCount,
    skippedCount,
  });
}
