import crypto from "node:crypto";
import {
  DEFAULT_AWS_REGION,
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_GALLERY_RETENTION_DAYS,
  getAwsBucketNameForRegion,
  parseAwsRegionCode,
  parseGitSyncManifest,
  type GitSyncManifest,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import {
  authenticateGitRequest,
  mapGitCommitRow,
  type GitSyncCommitRow,
} from "@/lib/git/sync-auth";

/**
 * Syncs a Git commit manifest (validated with `@potoalbum/album-schema`)
 * into a POtoalbum Trip + Memories, enforcing GPS stripping by default and
 * recording every sync in `git_sync_commits` (feeding the `git_pro` quota).
 */
export async function POST(request: Request) {
  const auth = await authenticateGitRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let manifest: GitSyncManifest;
  try {
    manifest = parseGitSyncManifest(await request.json());
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Manifiesto Git inválido según @potoalbum/album-schema.",
      },
      { status: 400 },
    );
  }

  const { supabase, userId, authMode } = auth;
  const nowIso = new Date().toISOString();
  const source =
    manifest.dryRun && authMode === "session" ? "web_dry_run" : "cli";

  // Fetch user's profile defaults (author label + preferred AWS region)
  const { data: profileRow } = await supabase
    .from("profiles")
    .select("display_name, preferred_aws_region")
    .eq("id", userId)
    .maybeSingle();

  const authorLabel = profileRow?.display_name || "Fotógrafo";
  const awsRegion = parseAwsRegionCode(
    profileRow?.preferred_aws_region ?? DEFAULT_AWS_REGION,
  );
  const bucketName = getAwsBucketNameForRegion(awsRegion);

  // Check if trip already exists for this owner + slug
  const { data: existingTrip } = await supabase
    .from("trips")
    .select("id, slug, title, storage_limit_bytes")
    .eq("owner_id", userId)
    .eq("slug", manifest.tripSlug)
    .maybeSingle();

  // DRY-RUN MODE: validate schema, inspect diff, record dry_run audit, mutate NOTHING on trips
  if (manifest.dryRun) {
    let existingCount = 0;
    if (existingTrip) {
      const { count } = await supabase
        .from("trip_memories")
        .select("id", { count: "exact", head: true })
        .eq("trip_id", existingTrip.id)
        .eq("owner_id", userId);
      existingCount = count ?? 0;
    }

    const totalIncomingBytes = manifest.assets.reduce(
      (sum, a) => sum + a.bytes,
      0,
    );

    const { data: commitRow } = await supabase
      .from("git_sync_commits")
      .insert({
        user_id: userId,
        trip_id: existingTrip?.id ?? null,
        trip_slug: manifest.tripSlug,
        commit_sha: manifest.commitSha,
        branch: manifest.branch,
        commit_message: manifest.commitMessage ?? "Dry-run de verificación Git Pro",
        files_added: manifest.assets.length + manifest.notes.length,
        files_updated: 0,
        files_removed: 0,
        bytes_delta: totalIncomingBytes,
        strip_gps: manifest.stripGps,
        source,
        status: "dry_run",
      })
      .select("*")
      .maybeSingle();

    return NextResponse.json({
      ok: true,
      dryRun: true,
      tripExists: Boolean(existingTrip),
      tripSlug: manifest.tripSlug,
      existingMemoriesCount: existingCount,
      validatedAssetsCount: manifest.assets.length,
      validatedNotesCount: manifest.notes.length,
      stripGps: manifest.stripGps,
      estimatedBytes: totalIncomingBytes,
      commit: commitRow
        ? mapGitCommitRow(commitRow as GitSyncCommitRow)
        : null,
      message:
        "Validación Zod y conexión correctas (Dry-run: no se ha modificado ningún viaje).",
    });
  }

  // LIVE SYNC: create or update the trip
  let tripId = existingTrip?.id ?? null;

  if (!tripId) {
    const shareToken = crypto.randomBytes(12).toString("hex");
    const expiresAt = new Date(
      Date.now() + DEFAULT_GALLERY_RETENTION_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString();

    const { data: createdTrip, error: createTripError } = await supabase
      .from("trips")
      .insert({
        owner_id: userId,
        slug: manifest.tripSlug,
        title: manifest.tripTitle,
        destination: manifest.destination ?? null,
        summary: manifest.summary ?? null,
        start_date: nowIso.slice(0, 10),
        visibility: manifest.visibility,
        share_token: shareToken,
        author_label: authorLabel,
        storage_limit_bytes: DEFAULT_GALLERY_LIMIT_BYTES,
        retention_days: DEFAULT_GALLERY_RETENTION_DAYS,
        expires_at: expiresAt,
        aws_region: awsRegion,
        aws_storage_class: "STANDARD",
        updated_at: nowIso,
      })
      .select("id")
      .single();

    if (createTripError || !createdTrip) {
      return NextResponse.json(
        {
          error:
            createTripError?.message ??
            "No se pudo crear el viaje desde el manifiesto Git.",
        },
        { status: 500 },
      );
    }
    tripId = createdTrip.id;
  } else {
    await supabase
      .from("trips")
      .update({
        title: manifest.tripTitle,
        destination: manifest.destination ?? null,
        summary: manifest.summary ?? null,
        visibility: manifest.visibility,
        updated_at: nowIso,
      })
      .eq("id", tripId)
      .eq("owner_id", userId);
  }

  // Inspect existing memories in this trip for SHA-256 deduplication / updates
  const { data: existingMemories } = await supabase
    .from("trip_memories")
    .select("id, filename, content_sha256, bytes")
    .eq("trip_id", tripId)
    .eq("owner_id", userId);

  const bySha = new Map<string, { id: string; bytes: number }>();
  const byFilename = new Map<string, { id: string; bytes: number }>();
  for (const row of existingMemories ?? []) {
    if (typeof row.content_sha256 === "string" && row.content_sha256) {
      bySha.set(row.content_sha256.toLowerCase(), {
        id: row.id,
        bytes: Number(row.bytes ?? 0),
      });
    }
    byFilename.set(row.filename, {
      id: row.id,
      bytes: Number(row.bytes ?? 0),
    });
  }

  let filesAdded = 0;
  let filesUpdated = 0;
  let filesRemoved = 0;
  let bytesDelta = 0;
  let firstCoverUrl: string | null = null;
  const incomingFilenames = new Set<string>();

  for (let i = 0; i < manifest.assets.length; i += 1) {
    const asset = manifest.assets[i]!;
    incomingFilenames.add(asset.filename);
    const hashLower = asset.sha256.toLowerCase();
    const objectKey =
      asset.storageObjectKey ||
      `${userId}/git/${manifest.tripSlug}/${hashLower.slice(0, 12)}-${asset.filename.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

    let resolvedPublicUrl = asset.publicUrl ?? "";
    if (!resolvedPublicUrl) {
      const { data: pubData } = supabase.storage
        .from("trip-memories")
        .getPublicUrl(objectKey);
      resolvedPublicUrl = pubData.publicUrl;
    }

    if (!firstCoverUrl && asset.mimeType.startsWith("image/")) {
      firstCoverUrl = resolvedPublicUrl;
    }

    const sanitizedExif = asset.exif
      ? {
          ...asset.exif,
          gpsRedacted: manifest.stripGps ? true : asset.exif.gpsRedacted,
        }
      : manifest.stripGps
        ? { gpsRedacted: true }
        : null;

    const storageLocation = {
      provider: "aws",
      bucket: bucketName,
      region: awsRegion,
      objectKey,
      storageClass: "standard",
      bytes: asset.bytes,
      traceId: `git-${manifest.commitSha.slice(0, 10)}`,
      recordedAt: nowIso,
    };

    const existing = bySha.get(hashLower) ?? byFilename.get(asset.filename);
    if (existing) {
      await supabase
        .from("trip_memories")
        .update({
          caption: asset.caption ?? null,
          alt: asset.alt ?? asset.filename,
          location_label: asset.locationLabel ?? null,
          visibility: manifest.visibility,
          sort_order: asset.order ?? i,
          exif: sanitizedExif,
          content_sha256: hashLower,
        })
        .eq("id", existing.id)
        .eq("owner_id", userId);
      filesUpdated += 1;
    } else {
      const { error: insertMemError } = await supabase
        .from("trip_memories")
        .insert({
          trip_id: tripId,
          owner_id: userId,
          filename: asset.filename,
          mime_type: asset.mimeType,
          width: asset.width,
          height: asset.height,
          bytes: asset.bytes,
          alt: asset.alt ?? asset.filename,
          caption: asset.caption ?? null,
          location_label: asset.locationLabel ?? null,
          captured_at: asset.capturedAt ?? nowIso,
          preview_url: resolvedPublicUrl,
          visibility: manifest.visibility,
          storage_location: storageLocation,
          exif: sanitizedExif,
          content_sha256: hashLower,
          sort_order: asset.order ?? i,
        });

      if (!insertMemError) {
        filesAdded += 1;
        bytesDelta += asset.bytes;
      }
    }
  }

  // Sync typographic Markdown notes from Git repo
  for (let i = 0; i < manifest.notes.length; i += 1) {
    const note = manifest.notes[i]!;
    incomingFilenames.add(note.filename);
    const noteBytes = Buffer.byteLength(note.body, "utf8");
    const existing = byFilename.get(note.filename);
    const noteContent = {
      kind: note.kind,
      body: note.body,
      fontFamily: note.fontFamily,
      tone: note.tone,
      align: "left",
      textSize: "md",
      fullWidth: note.kind === "headline",
    };

    if (existing) {
      await supabase
        .from("trip_memories")
        .update({
          caption: note.title ?? null,
          bytes: noteBytes,
          note_content: noteContent,
          sort_order: note.order ?? manifest.assets.length + i,
        })
        .eq("id", existing.id)
        .eq("owner_id", userId);
      filesUpdated += 1;
    } else {
      const noteId = crypto.randomUUID();
      const { error: insertNoteError } = await supabase
        .from("trip_memories")
        .insert({
          id: noteId,
          trip_id: tripId,
          owner_id: userId,
          filename: note.filename,
          mime_type: "text/markdown",
          width: 1600,
          height: 1200,
          bytes: noteBytes,
          alt: note.title ?? note.filename,
          caption: note.title ?? null,
          captured_at: nowIso,
          preview_url: `note://${noteId}`,
          visibility: manifest.visibility,
          storage_location: {
            provider: "aws",
            bucket: bucketName,
            region: awsRegion,
            objectKey: `notes/${manifest.tripSlug}/${note.filename}`,
            storageClass: "standard",
            bytes: noteBytes,
            traceId: `git-${manifest.commitSha.slice(0, 10)}`,
            recordedAt: nowIso,
          },
          note_content: noteContent,
          sort_order: note.order ?? manifest.assets.length + i,
        });

      if (!insertNoteError) {
        filesAdded += 1;
        bytesDelta += noteBytes;
      }
    }
  }

  // Optional prune mode: delete trip_memories removed from the Git commit
  if (manifest.pruneRemoved && incomingFilenames.size > 0) {
    for (const row of existingMemories ?? []) {
      if (!incomingFilenames.has(row.filename)) {
        const { error: delError } = await supabase
          .from("trip_memories")
          .delete()
          .eq("id", row.id)
          .eq("owner_id", userId);
        if (!delError) {
          filesRemoved += 1;
          bytesDelta -= Number(row.bytes ?? 0);
        }
      }
    }
  }

  if (firstCoverUrl) {
    await supabase
      .from("trips")
      .update({ cover_url: firstCoverUrl, updated_at: nowIso })
      .eq("id", tripId)
      .eq("owner_id", userId)
      .is("cover_url", null);
  }

  const { data: commitRow } = await supabase
    .from("git_sync_commits")
    .insert({
      user_id: userId,
      trip_id: tripId,
      trip_slug: manifest.tripSlug,
      commit_sha: manifest.commitSha,
      branch: manifest.branch,
      commit_message: manifest.commitMessage ?? null,
      files_added: filesAdded,
      files_updated: filesUpdated,
      files_removed: filesRemoved,
      bytes_delta: bytesDelta,
      strip_gps: manifest.stripGps,
      source,
      status: "synced",
    })
    .select("*")
    .maybeSingle();

  return NextResponse.json({
    ok: true,
    dryRun: false,
    tripId,
    tripSlug: manifest.tripSlug,
    tripUrl: `/trips/${tripId}`,
    filesAdded,
    filesUpdated,
    filesRemoved,
    bytesDelta,
    commit: commitRow ? mapGitCommitRow(commitRow as GitSyncCommitRow) : null,
  });
}
