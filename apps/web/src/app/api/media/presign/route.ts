import crypto from "node:crypto";
import {
  DEFAULT_AWS_REGION,
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_GALLERY_RETENTION_DAYS,
  PLAN_CATALOG,
  parseAwsRegionCode,
  parseR2Jurisdiction,
  parseStorageBackend,
  type PlanId,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import {
  createS3PresignedPutUrl,
  getDisplayBucketAndRegion,
  resolveS3CompatibleTarget,
} from "@/lib/storage/s3-client";
import { createClient } from "@/lib/supabase/server";

const MAX_FILES_PER_REQUEST = 40;
const MAX_SINGLE_FILE_BYTES = 500 * 1024 * 1024; // 500 MB per file

interface PresignFileInput {
  filename: string;
  mimeType: string;
  bytes: number;
}

interface MediaPresignBody {
  tripId?: string;
  files?: PresignFileInput[];
}

function resolveAccountCapBytes(profile: {
  plan_id?: string | null;
  account_storage_cap_bytes?: number | string | null;
} | null): number {
  const rawPlanId = profile?.plan_id;
  const planId: PlanId =
    rawPlanId === "archive" ||
    rawPlanId === "photographer_git" ||
    rawPlanId === "studio"
      ? rawPlanId
      : "free";
  const planCapBytes = PLAN_CATALOG[planId].storageLimitGb * 1024 * 1024 * 1024;
  const explicitCap = Number(profile?.account_storage_cap_bytes ?? 0);
  return Math.max(planCapBytes, Number.isFinite(explicitCap) ? explicitCap : 0);
}

function buildPublicMediaUrl(
  supabasePublicUrl: string,
  objectKey: string,
): string {
  const cdnBase = process.env.NEXT_PUBLIC_MEDIA_CDN_URL?.trim().replace(
    /\/+$/,
    "",
  );
  if (cdnBase) {
    return `${cdnBase}/${objectKey}`;
  }
  return supabasePublicUrl;
}

/**
 * Server-enforced presigned upload endpoint for web gallery uploads.
 * Verifies ownership, trip expiration, per-trip quota, and account-wide storage
 * cap on the server before issuing signed upload tokens.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  let body: MediaPresignBody;
  try {
    body = (await request.json()) as MediaPresignBody;
  } catch {
    return NextResponse.json(
      { error: "Payload JSON inválido." },
      { status: 400 },
    );
  }

  const tripId = typeof body.tripId === "string" ? body.tripId.trim() : "";
  const rawFiles = Array.isArray(body.files) ? body.files : [];

  if (!tripId || rawFiles.length === 0) {
    return NextResponse.json(
      { error: "Debes indicar un viaje y al menos un archivo." },
      { status: 400 },
    );
  }

  if (rawFiles.length > MAX_FILES_PER_REQUEST) {
    return NextResponse.json(
      {
        error: `Máximo ${MAX_FILES_PER_REQUEST} archivos por lote de subida.`,
      },
      { status: 400 },
    );
  }

  const files: PresignFileInput[] = [];
  for (const item of rawFiles) {
    const filename =
      typeof item?.filename === "string" ? item.filename.trim() : "";
    const mimeType =
      typeof item?.mimeType === "string" && item.mimeType.trim()
        ? item.mimeType.trim()
        : "application/octet-stream";
    const bytes = Number(item?.bytes ?? 0);

    if (!filename || !Number.isFinite(bytes) || bytes <= 0) {
      return NextResponse.json(
        { error: "Metadatos de archivo inválidos." },
        { status: 400 },
      );
    }

    if (
      !mimeType.startsWith("image/") &&
      !mimeType.startsWith("video/")
    ) {
      return NextResponse.json(
        {
          error: `Tipo de archivo no permitido para "${filename}". Solo imágenes y vídeos.`,
        },
        { status: 400 },
      );
    }

    if (bytes > MAX_SINGLE_FILE_BYTES) {
      return NextResponse.json(
        {
          error: `"${filename}" supera el tamaño máximo individual de 500 MB.`,
        },
        { status: 413 },
      );
    }

    files.push({ filename, mimeType, bytes: Math.floor(bytes) });
  }

  // Verify trip ownership, expiration, and server-side quotas in parallel
  const [tripRes, profileRes, tripMemRes, allUserMemRes] = await Promise.all([
    supabase
      .from("trips")
      .select(
        "id, owner_id, storage_limit_bytes, retention_days, expires_at, created_at, archived_at, aws_region, storage_backend, r2_jurisdiction",
      )
      .eq("id", tripId)
      .eq("owner_id", user.id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("plan_id, account_storage_cap_bytes")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("trip_memories")
      .select("bytes")
      .eq("trip_id", tripId)
      .eq("owner_id", user.id),
    supabase
      .from("trip_memories")
      .select("bytes")
      .eq("owner_id", user.id),
  ]);

  if (!tripRes.data) {
    return NextResponse.json(
      { error: "Viaje no encontrado o sin permisos de edición." },
      { status: 404 },
    );
  }

  const trip = tripRes.data;
  if (trip.archived_at) {
    return NextResponse.json(
      {
        code: "TRIP_ARCHIVED",
        error:
          "Este viaje está archivado por caducidad. Amplía su retención desde Dashboard → Límites para reactivarlo.",
      },
      { status: 403 },
    );
  }

  const expiresMs = trip.expires_at
    ? new Date(trip.expires_at as string).getTime()
    : new Date(trip.created_at as string).getTime() +
      Number(trip.retention_days ?? DEFAULT_GALLERY_RETENTION_DAYS) *
        24 *
        60 *
        60 *
        1000;

  if (Date.now() > expiresMs) {
    return NextResponse.json(
      {
        code: "TRIP_EXPIRED",
        error:
          "La duración de este viaje ha expirado. Amplía su retención desde Dashboard → Límites.",
      },
      { status: 403 },
    );
  }

  const tripLimitBytes = Number(
    trip.storage_limit_bytes ?? DEFAULT_GALLERY_LIMIT_BYTES,
  );
  const tripUsedBytes = (tripMemRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.bytes ?? 0),
    0,
  );
  const accountUsedBytes = (allUserMemRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.bytes ?? 0),
    0,
  );
  const accountCapBytes = resolveAccountCapBytes(profileRes.data);
  const requestedBytes = files.reduce((sum, f) => sum + f.bytes, 0);

  if (tripUsedBytes + requestedBytes > tripLimitBytes) {
    const usedMb = (tripUsedBytes / (1024 * 1024)).toFixed(2);
    const limitMb = (tripLimitBytes / (1024 * 1024)).toFixed(1);
    const reqMb = (requestedBytes / (1024 * 1024)).toFixed(2);
    return NextResponse.json(
      {
        code: "TRIP_QUOTA_EXCEEDED",
        error: `Cuota del viaje superada: usas ${usedMb} MB de ${limitMb} MB y el lote ocupa ${reqMb} MB. Amplía el límite en Dashboard → Límites.`,
        tripUsedBytes,
        tripLimitBytes,
        requestedBytes,
      },
      { status: 413 },
    );
  }

  if (accountUsedBytes + requestedBytes > accountCapBytes) {
    const usedGb = (accountUsedBytes / (1024 * 1024 * 1024)).toFixed(2);
    const capGb = (accountCapBytes / (1024 * 1024 * 1024)).toFixed(1);
    return NextResponse.json(
      {
        code: "ACCOUNT_QUOTA_EXCEEDED",
        error: `Límite global de cuenta alcanzado (${usedGb} GB / ${capGb} GB). Mejora tu plan para subir más archivos.`,
        accountUsedBytes,
        accountCapBytes,
        requestedBytes,
      },
      { status: 413 },
    );
  }

  const storageBackend = parseStorageBackend(trip.storage_backend);
  const awsRegion = parseAwsRegionCode(trip.aws_region ?? DEFAULT_AWS_REGION);
  const r2Jurisdiction = parseR2Jurisdiction(trip.r2_jurisdiction);
  const s3Target = resolveS3CompatibleTarget({
    storageBackend,
    awsRegion,
    r2Jurisdiction,
  });
  const displayTarget = getDisplayBucketAndRegion({
    storageBackend,
    awsRegion,
    r2Jurisdiction,
  });

  const uploads: Array<{
    filename: string;
    objectKey: string;
    uploadMode: "s3_presigned_put" | "supabase_signed";
    token: string | null;
    signedUrl: string;
    publicUrl: string;
    storageProvider: "aws" | "cloudflare-r2";
    storageRegion: string;
    storageBucket: string;
  }> = [];

  for (const file of files) {
    const safeFileName = file.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectKey = `${user.id}/${tripId}/${crypto.randomUUID()}-${safeFileName}`;

    // 1. Live AWS S3 or Cloudflare R2 direct SigV4 presigned PUT when configured
    if (s3Target) {
      const presigned = createS3PresignedPutUrl({
        target: s3Target,
        objectKey,
        contentLength: file.bytes,
        contentType: file.mimeType,
        expiresSeconds: 900,
      });
      uploads.push({
        filename: file.filename,
        objectKey,
        uploadMode: "s3_presigned_put",
        token: null,
        signedUrl: presigned.signedUrl,
        publicUrl: presigned.publicUrl,
        storageProvider: s3Target.providerTag,
        storageRegion: s3Target.logicalRegion,
        storageBucket: s3Target.bucket,
      });
      continue;
    }

    // 2. Clean fallback to Supabase Storage when S3/R2 secrets are not set locally
    const { data: signed, error: signError } = await supabase.storage
      .from("trip-memories")
      .createSignedUploadUrl(objectKey, { upsert: false });

    if (signError || !signed) {
      return NextResponse.json(
        {
          error:
            signError?.message ??
            `No se pudo firmar la subida para "${file.filename}".`,
        },
        { status: 500 },
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from("trip-memories")
      .getPublicUrl(objectKey);

    uploads.push({
      filename: file.filename,
      objectKey,
      uploadMode: "supabase_signed",
      token: signed.token,
      signedUrl: signed.signedUrl,
      publicUrl: buildPublicMediaUrl(publicUrlData.publicUrl, objectKey),
      storageProvider: displayTarget.provider,
      storageRegion: displayTarget.region,
      storageBucket: "trip-memories",
    });
  }

  return NextResponse.json({
    tripId,
    storageBackend,
    liveS3OrR2: Boolean(s3Target),
    tripUsedBytes,
    tripLimitBytes,
    accountUsedBytes,
    accountCapBytes,
    uploads,
  });
}
