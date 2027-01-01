import {
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_GALLERY_RETENTION_DAYS,
  PLAN_CATALOG,
  parseGitPresignRequest,
  type GitPresignRequest,
  type PlanId,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import { authenticateGitRequest } from "@/lib/git/sync-auth";

/**
 * Issues direct-to-storage signed upload URLs ONLY for files whose SHA-256
 * is not already stored in the target trip (automatic deduplication, zero
 * large binary payloads passing through Next.js memory).
 */
export async function POST(request: Request) {
  const auth = await authenticateGitRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: GitPresignRequest;
  try {
    body = parseGitPresignRequest(await request.json());
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Solicitud de presign inválida.",
      },
      { status: 400 },
    );
  }

  const { supabase, userId } = auth;

  // Look up existing trip, profile plan cap, and account usage in parallel
  const [tripRes, profileRes, allUserMemRes] = await Promise.all([
    supabase
      .from("trips")
      .select("id, storage_limit_bytes, retention_days, expires_at, created_at, archived_at")
      .eq("owner_id", userId)
      .eq("slug", body.tripSlug)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("plan_id, account_storage_cap_bytes")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("trip_memories")
      .select("bytes")
      .eq("owner_id", userId),
  ]);

  const existingTrip = tripRes.data;
  if (existingTrip) {
    if (existingTrip.archived_at) {
      return NextResponse.json(
        {
          code: "TRIP_ARCHIVED",
          error:
            "Este viaje está archivado por caducidad. Amplía su retención desde /dashboard.",
        },
        { status: 403 },
      );
    }

    const expiresMs = existingTrip.expires_at
      ? new Date(existingTrip.expires_at as string).getTime()
      : new Date(existingTrip.created_at as string).getTime() +
        Number(existingTrip.retention_days ?? DEFAULT_GALLERY_RETENTION_DAYS) *
          24 *
          60 *
          60 *
          1000;

    if (Date.now() > expiresMs) {
      return NextResponse.json(
        {
          code: "TRIP_EXPIRED",
          error:
            "La retención de este viaje ha expirado. Amplíala desde /dashboard antes de hacer push.",
        },
        { status: 403 },
      );
    }
  }

  const existingHashes = new Map<
    string,
    { previewUrl: string; objectKey: string }
  >();
  let currentUsedBytes = 0;

  if (existingTrip) {
    const { data: existingMemories } = await supabase
      .from("trip_memories")
      .select("content_sha256, preview_url, storage_location, bytes")
      .eq("trip_id", existingTrip.id)
      .eq("owner_id", userId);

    for (const row of existingMemories ?? []) {
      currentUsedBytes += Number(row.bytes ?? 0);
      if (typeof row.content_sha256 === "string" && row.content_sha256) {
        const loc = row.storage_location as Record<string, unknown> | null;
        existingHashes.set(row.content_sha256.toLowerCase(), {
          previewUrl: String(row.preview_url ?? ""),
          objectKey:
            typeof loc?.objectKey === "string" ? loc.objectKey : "",
        });
      }
    }
  }

  const rawPlanId = profileRes.data?.plan_id;
  const planId: PlanId =
    rawPlanId === "archive" ||
    rawPlanId === "photographer_git" ||
    rawPlanId === "studio"
      ? rawPlanId
      : "free";
  const planCapBytes = PLAN_CATALOG[planId].storageLimitGb * 1024 * 1024 * 1024;
  const accountCapBytes = Math.max(
    planCapBytes,
    Number(profileRes.data?.account_storage_cap_bytes ?? 0),
  );
  const accountUsedBytes = (allUserMemRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.bytes ?? 0),
    0,
  );

  const limitBytes = Number(
    existingTrip?.storage_limit_bytes ?? DEFAULT_GALLERY_LIMIT_BYTES,
  );

  // Pre-calculate pending (non-deduplicated) bytes and enforce hard server-side quotas BEFORE signing URLs
  let pendingBytes = 0;
  for (const file of body.files) {
    const hashLower = file.sha256.toLowerCase();
    if (!existingHashes.has(hashLower)) {
      pendingBytes += file.bytes;
    }
  }

  if (currentUsedBytes + pendingBytes > limitBytes) {
    const usedMb = (currentUsedBytes / (1024 * 1024)).toFixed(2);
    const limitMb = (limitBytes / (1024 * 1024)).toFixed(1);
    const pendingMb = (pendingBytes / (1024 * 1024)).toFixed(2);
    return NextResponse.json(
      {
        code: "TRIP_QUOTA_EXCEEDED",
        error: `Cuota del viaje superada (${usedMb} MB usados + ${pendingMb} MB nuevos > ${limitMb} MB). Amplía cuota desde /dashboard antes de subir.`,
        currentUsedBytes,
        pendingBytes,
        limitBytes,
      },
      { status: 413 },
    );
  }

  if (accountUsedBytes + pendingBytes > accountCapBytes) {
    const usedGb = (accountUsedBytes / (1024 * 1024 * 1024)).toFixed(2);
    const capGb = (accountCapBytes / (1024 * 1024 * 1024)).toFixed(1);
    return NextResponse.json(
      {
        code: "ACCOUNT_QUOTA_EXCEEDED",
        error: `Límite global de cuenta superado (${usedGb} GB / ${capGb} GB). Mejora tu plan para continuar.`,
        accountUsedBytes,
        pendingBytes,
        accountCapBytes,
      },
      { status: 413 },
    );
  }

  const uploads: Array<{
    filename: string;
    sha256: string;
    status: "already_exists" | "upload_required";
    objectKey: string;
    signedUrl: string | null;
    token: string | null;
    publicUrl: string;
  }> = [];

  for (const file of body.files) {
    const hashLower = file.sha256.toLowerCase();
    const existing = existingHashes.get(hashLower);
    if (existing) {
      uploads.push({
        filename: file.filename,
        sha256: hashLower,
        status: "already_exists",
        objectKey: existing.objectKey,
        signedUrl: null,
        token: null,
        publicUrl: existing.previewUrl,
      });
      continue;
    }

    const safeName = file.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectKey = `${userId}/git/${body.tripSlug}/${hashLower.slice(0, 12)}-${safeName}`;

    const { data: signed, error: signError } = await supabase.storage
      .from("trip-memories")
      .createSignedUploadUrl(objectKey, { upsert: true });

    if (signError || !signed) {
      return NextResponse.json(
        {
          error:
            signError?.message ??
            `No se pudo firmar la subida para ${file.filename}.`,
        },
        { status: 500 },
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from("trip-memories")
      .getPublicUrl(objectKey);

    const cdnBase = process.env.NEXT_PUBLIC_MEDIA_CDN_URL?.trim().replace(
      /\/+$/,
      "",
    );
    const publicUrl = cdnBase
      ? `${cdnBase}/${objectKey}`
      : publicUrlData.publicUrl;

    uploads.push({
      filename: file.filename,
      sha256: hashLower,
      status: "upload_required",
      objectKey,
      signedUrl: signed.signedUrl,
      token: signed.token,
      publicUrl,
    });
  }

  return NextResponse.json({
    tripSlug: body.tripSlug,
    deduplicatedCount: uploads.filter((u) => u.status === "already_exists")
      .length,
    uploadRequiredCount: uploads.filter((u) => u.status === "upload_required")
      .length,
    pendingBytes,
    quotaWarning: null,
    uploads,
  });
}
