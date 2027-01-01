import { NextResponse } from "next/server";
import {
  deleteS3CompatibleObject,
  resolveS3CompatibleTarget,
} from "@/lib/storage/s3-client";
import { createClient } from "@/lib/supabase/server";

interface DeleteMediaBody {
  tripId?: string;
  assetIds?: string[];
}

/**
 * Deletes one or more trip memories from Postgres AND physically deletes their
 * underlying binary objects from AWS S3, Cloudflare R2, or Supabase Storage
 * so deleted files immediately stop occupying billed storage.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  let body: DeleteMediaBody;
  try {
    body = (await request.json()) as DeleteMediaBody;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const tripId = typeof body.tripId === "string" ? body.tripId.trim() : "";
  const assetIds = Array.isArray(body.assetIds)
    ? body.assetIds
        .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
        .slice(0, 200)
    : [];

  if (!tripId || assetIds.length === 0) {
    return NextResponse.json(
      { error: "Indica un viaje y al menos un elemento a eliminar." },
      { status: 400 },
    );
  }

  const { data: rows, error: fetchError } = await supabase
    .from("trip_memories")
    .select("id, storage_location")
    .eq("trip_id", tripId)
    .eq("owner_id", user.id)
    .in("id", assetIds);

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const foundRows = rows ?? [];
  if (foundRows.length === 0) {
    return NextResponse.json({ deletedIds: [], s3DeletedCount: 0, supabaseDeletedCount: 0 });
  }

  const foundIds = foundRows.map((r) => r.id as string);
  const { error: deleteDbError } = await supabase
    .from("trip_memories")
    .delete()
    .eq("trip_id", tripId)
    .eq("owner_id", user.id)
    .in("id", foundIds);

  if (deleteDbError) {
    return NextResponse.json({ error: deleteDbError.message }, { status: 500 });
  }

  const supabaseKeys: string[] = [];
  let s3DeletedCount = 0;

  for (const row of foundRows) {
    const loc = (row.storage_location ?? {}) as Record<string, unknown>;
    const bucket = typeof loc.bucket === "string" ? loc.bucket : "";
    const objectKey = typeof loc.objectKey === "string" ? loc.objectKey : "";
    const provider = typeof loc.provider === "string" ? loc.provider : "";
    const region = typeof loc.region === "string" ? loc.region : undefined;

    if (!objectKey) continue;

    if (bucket === "trip-memories") {
      supabaseKeys.push(objectKey);
      continue;
    }

    if (provider === "cloudflare-r2" || provider === "aws") {
      const target = resolveS3CompatibleTarget({
        storageBackend:
          provider === "cloudflare-r2" ? "cloudflare_r2" : "aws_s3",
        awsRegion: provider === "aws" ? region : undefined,
        r2Jurisdiction: provider === "cloudflare-r2" ? region : undefined,
      });

      if (target) {
        try {
          const res = await deleteS3CompatibleObject({ target, objectKey });
          if (res.ok) s3DeletedCount += 1;
        } catch {
          // Best-effort cleanup; DB row already removed
        }
      }
    }
  }

  if (supabaseKeys.length > 0) {
    await supabase.storage.from("trip-memories").remove(supabaseKeys);
  }

  return NextResponse.json({
    deletedIds: foundIds,
    s3DeletedCount,
    supabaseDeletedCount: supabaseKeys.length,
  });
}
