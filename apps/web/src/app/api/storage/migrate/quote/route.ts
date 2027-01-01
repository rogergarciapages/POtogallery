import {
  calculateStorageMigrationQuote,
  parseR2Jurisdiction,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Returns a transparent one-time migration quote to move a trip from AWS S3
 * to Cloudflare R2 (zero egress CDN) based on actual stored bytes and source AWS region.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  let body: { tripId?: string; targetJurisdiction?: string };
  try {
    body = (await request.json()) as {
      tripId?: string;
      targetJurisdiction?: string;
    };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const tripId = typeof body.tripId === "string" ? body.tripId.trim() : "";
  if (!tripId) {
    return NextResponse.json(
      { error: "Falta el identificador del viaje." },
      { status: 400 },
    );
  }

  const [tripRes, memoriesRes] = await Promise.all([
    supabase
      .from("trips")
      .select("id, owner_id, title, storage_backend, aws_region, r2_jurisdiction")
      .eq("id", tripId)
      .eq("owner_id", user.id)
      .maybeSingle(),
    supabase
      .from("trip_memories")
      .select("bytes")
      .eq("trip_id", tripId)
      .eq("owner_id", user.id),
  ]);

  if (!tripRes.data) {
    return NextResponse.json(
      { error: "Viaje no encontrado o sin permisos." },
      { status: 404 },
    );
  }

  if (tripRes.data.storage_backend === "cloudflare_r2") {
    return NextResponse.json(
      { error: "Este viaje ya está servido desde Cloudflare R2 (0 € egress)." },
      { status: 400 },
    );
  }

  const rows = memoriesRes.data ?? [];
  const storedBytes = rows.reduce((sum, r) => sum + Number(r.bytes ?? 0), 0);
  const targetJurisdiction = parseR2Jurisdiction(
    body.targetJurisdiction ?? tripRes.data.r2_jurisdiction,
  );

  const quote = calculateStorageMigrationQuote({
    storedBytes,
    sourceAwsRegion: tripRes.data.aws_region,
    targetJurisdiction,
  });

  return NextResponse.json({
    tripId: tripRes.data.id,
    tripTitle: tripRes.data.title,
    objectsCount: rows.length,
    quote,
  });
}
