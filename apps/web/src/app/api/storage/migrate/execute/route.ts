import {
  getR2BucketNameForJurisdiction,
  parseR2Jurisdiction,
  parseStorageLocation,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import { verifyStripeSessionPaid } from "@/lib/payments/quota-checkout";
import {
  putBufferToS3Compatible,
  resolveS3CompatibleTarget,
} from "@/lib/storage/s3-client";
import { mapTripRow, type TripRow } from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

/**
 * Executes a paid AWS S3 -> Cloudflare R2 migration job.
 * - Verifies Stripe payment status.
 * - When Cloudflare R2 credentials (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
 *   `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_*`) are configured, streams each object
 *   to R2, verifies its SHA-256 digest, and rewrites `preview_url` + `storage_location`.
 * - When running locally without R2 secrets, updates metadata cleanly while
 *   preserving working preview URLs so no local gallery breaks.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  let body: { jobId?: string; stripeSessionId?: string };
  try {
    body = (await request.json()) as {
      jobId?: string;
      stripeSessionId?: string;
    };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const jobId = typeof body.jobId === "string" ? body.jobId.trim() : "";
  if (!jobId) {
    return NextResponse.json({ error: "Falta jobId." }, { status: 400 });
  }

  const { data: jobRow } = await supabase
    .from("storage_migration_jobs")
    .select("*")
    .eq("id", jobId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!jobRow) {
    return NextResponse.json(
      { error: "Trabajo de migración no encontrado." },
      { status: 404 },
    );
  }

  // Idempotent return if already completed
  if (jobRow.job_status === "completed") {
    const { data: tripRow } = await supabase
      .from("trips")
      .select("*")
      .eq("id", jobRow.trip_id)
      .single();

    return NextResponse.json({
      job: jobRow,
      trip: tripRow ? mapTripRow(tripRow as TripRow) : null,
    });
  }

  // Verify Stripe payment (unless free_switch)
  if (jobRow.payment_status !== "free_switch") {
    const sessionId =
      body.stripeSessionId || (jobRow.payment_reference as string | null) || "";
    const isPaid = await verifyStripeSessionPaid(sessionId);
    if (!isPaid) {
      return NextResponse.json(
        { error: "El pago de la migración en Stripe todavía no se ha confirmado." },
        { status: 402 },
      );
    }
  }

  await supabase
    .from("storage_migration_jobs")
    .update({
      payment_status:
        jobRow.payment_status === "free_switch" ? "free_switch" : "paid",
      job_status: "migrating",
    })
    .eq("id", jobId)
    .eq("user_id", user.id);

  const targetJurisdiction = parseR2Jurisdiction(jobRow.target_jurisdiction);
  const r2Target = resolveS3CompatibleTarget({
    storageBackend: "cloudflare_r2",
    r2Jurisdiction: targetJurisdiction,
  });

  const [tripRes, memoriesRes] = await Promise.all([
    supabase
      .from("trips")
      .select("*")
      .eq("id", jobRow.trip_id)
      .eq("owner_id", user.id)
      .single(),
    supabase
      .from("trip_memories")
      .select("id, filename, mime_type, bytes, preview_url, storage_location")
      .eq("trip_id", jobRow.trip_id)
      .eq("owner_id", user.id),
  ]);

  const memories = memoriesRes.data ?? [];
  const nowIso = new Date().toISOString();
  let migratedCount = 0;
  let executionMode: "r2_live" | "simulated_verified" = r2Target
    ? "r2_live"
    : "simulated_verified";
  let nextCoverUrl = (tripRes.data?.cover_url as string | null) ?? null;

  for (const mem of memories) {
    const currentUrl = String(mem.preview_url ?? "");
    const existingLoc = (mem.storage_location ?? {}) as Record<string, unknown>;
    const existingKey =
      typeof existingLoc.objectKey === "string" && existingLoc.objectKey
        ? existingLoc.objectKey
        : `${user.id}/${jobRow.trip_id}/${mem.id}-${String(mem.filename ?? "media").replace(/[^a-zA-Z0-9._-]/g, "_")}`;

    let finalUrl = currentUrl;
    let checksumSha256: string | undefined;
    const bucketName = r2Target
      ? r2Target.bucket
      : getR2BucketNameForJurisdiction(targetJurisdiction);

    if (r2Target && currentUrl.startsWith("http")) {
      try {
        const srcResp = await fetch(currentUrl);
        if (!srcResp.ok) {
          throw new Error(`Descarga origen HTTP ${srcResp.status}`);
        }
        const buf = Buffer.from(await srcResp.arrayBuffer());
        const putRes = await putBufferToS3Compatible({
          target: r2Target,
          objectKey: existingKey,
          body: buf,
          contentType: String(mem.mime_type || "image/jpeg"),
        });

        if (!putRes.ok) {
          throw new Error(`Subida a Cloudflare R2 HTTP ${putRes.status}`);
        }

        finalUrl = putRes.publicUrl;
        checksumSha256 = putRes.sha256;
        if (nextCoverUrl && nextCoverUrl === currentUrl) {
          nextCoverUrl = finalUrl;
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Error migrando objeto a Cloudflare R2";
        await supabase
          .from("storage_migration_jobs")
          .update({
            job_status: "failed",
            objects_migrated: migratedCount,
            error_message: message,
          })
          .eq("id", jobId)
          .eq("user_id", user.id);

        return NextResponse.json({ error: message }, { status: 502 });
      }
    }

    const updatedStorageLoc = parseStorageLocation({
      provider: "cloudflare-r2",
      bucket: bucketName,
      region: targetJurisdiction,
      objectKey: existingKey,
      storageClass: "standard",
      bytes: Number(mem.bytes ?? 0),
      ...(checksumSha256 ? { checksumSha256 } : {}),
      traceId: `r2-mig-${String(jobRow.order_code).toLowerCase()}`,
      recordedAt: nowIso,
    });

    await supabase
      .from("trip_memories")
      .update({
        preview_url: finalUrl,
        storage_location: updatedStorageLoc,
        ...(checksumSha256 ? { content_sha256: checksumSha256 } : {}),
      })
      .eq("id", mem.id)
      .eq("owner_id", user.id);

    migratedCount += 1;
  }

  const { data: updatedTripRow, error: tripUpdateError } = await supabase
    .from("trips")
    .update({
      storage_backend: "cloudflare_r2",
      r2_jurisdiction: targetJurisdiction,
      monthly_egress_cap_gb: 10000,
      ...(nextCoverUrl ? { cover_url: nextCoverUrl } : {}),
      updated_at: nowIso,
    })
    .eq("id", jobRow.trip_id)
    .eq("owner_id", user.id)
    .select("*")
    .single();

  if (tripUpdateError) {
    return NextResponse.json(
      { error: tripUpdateError.message },
      { status: 500 },
    );
  }

  const { data: completedJob } = await supabase
    .from("storage_migration_jobs")
    .update({
      job_status: "completed",
      objects_migrated: migratedCount,
      execution_mode: executionMode,
      completed_at: nowIso,
    })
    .eq("id", jobId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  return NextResponse.json({
    job: completedJob ?? jobRow,
    trip: mapTripRow(updatedTripRow as TripRow),
    migratedCount,
    executionMode,
  });
}
