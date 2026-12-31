import {
  DEFAULT_GALLERY_LIMIT_BYTES,
  parseGitPresignRequest,
  type GitPresignRequest,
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

  // Look up existing trip by slug to deduplicate already-synced SHA-256 hashes
  const { data: existingTrip } = await supabase
    .from("trips")
    .select("id, storage_limit_bytes")
    .eq("owner_id", userId)
    .eq("slug", body.tripSlug)
    .maybeSingle();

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

  const limitBytes = Number(
    existingTrip?.storage_limit_bytes ?? DEFAULT_GALLERY_LIMIT_BYTES,
  );

  const uploads: Array<{
    filename: string;
    sha256: string;
    status: "already_exists" | "upload_required";
    objectKey: string;
    signedUrl: string | null;
    token: string | null;
    publicUrl: string;
  }> = [];

  let pendingBytes = 0;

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

    pendingBytes += file.bytes;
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

    uploads.push({
      filename: file.filename,
      sha256: hashLower,
      status: "upload_required",
      objectKey,
      signedUrl: signed.signedUrl,
      token: signed.token,
      publicUrl: publicUrlData.publicUrl,
    });
  }

  const quotaWarning =
    currentUsedBytes + pendingBytes > limitBytes
      ? `Los archivos nuevos (${pendingBytes} B) superan el límite actual del viaje (${limitBytes} B). Amplía cuota desde /dashboard si necesitas más espacio.`
      : null;

  return NextResponse.json({
    tripSlug: body.tripSlug,
    deduplicatedCount: uploads.filter((u) => u.status === "already_exists")
      .length,
    uploadRequiredCount: uploads.filter((u) => u.status === "upload_required")
      .length,
    pendingBytes,
    quotaWarning,
    uploads,
  });
}
