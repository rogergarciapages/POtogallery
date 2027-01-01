import crypto from "node:crypto";
import {
  calculateStorageMigrationQuote,
  parseAwsRegionCode,
  parseR2Jurisdiction,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import { createStripeMigrationSession } from "@/lib/payments/quota-checkout";
import { mapTripRow, type TripRow } from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

/**
 * Starts a 1-click AWS S3 -> Cloudflare R2 migration job for a trip.
 * - If the trip currently has 0 stored bytes, switches immediately for 0 €.
 * - Otherwise creates a Stripe Checkout session for the exact one-time AWS egress + 15% fee.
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
      .select("*")
      .eq("id", tripId)
      .eq("owner_id", user.id)
      .maybeSingle(),
    supabase
      .from("trip_memories")
      .select("id, bytes")
      .eq("trip_id", tripId)
      .eq("owner_id", user.id),
  ]);

  if (!tripRes.data) {
    return NextResponse.json(
      { error: "Viaje no encontrado o sin permisos." },
      { status: 404 },
    );
  }

  const tripRow = tripRes.data as TripRow;
  if (tripRow.storage_backend === "cloudflare_r2") {
    return NextResponse.json(
      { error: "Este viaje ya está alojado en Cloudflare R2." },
      { status: 400 },
    );
  }

  const memories = memoriesRes.data ?? [];
  const storedBytes = memories.reduce((sum, r) => sum + Number(r.bytes ?? 0), 0);
  const sourceRegion = parseAwsRegionCode(tripRow.aws_region);
  const targetJurisdiction = parseR2Jurisdiction(
    body.targetJurisdiction ?? tripRow.r2_jurisdiction,
  );

  const quote = calculateStorageMigrationQuote({
    storedBytes,
    sourceAwsRegion: sourceRegion,
    targetJurisdiction,
  });

  const jobId = crypto.randomUUID();
  const orderCode = `MG-${new Date().getUTCFullYear()}-${crypto.randomInt(10000, 99999)}`;
  const nowIso = new Date().toISOString();

  // Instant & free switch when the trip has no stored bytes yet
  if (quote.isFreeInstantSwitch) {
    const [{ data: updatedTrip, error: tripErr }, { data: insertedJob, error: jobErr }] =
      await Promise.all([
        supabase
          .from("trips")
          .update({
            storage_backend: "cloudflare_r2",
            r2_jurisdiction: targetJurisdiction,
            monthly_egress_cap_gb: 10000,
            updated_at: nowIso,
          })
          .eq("id", tripId)
          .eq("owner_id", user.id)
          .select("*")
          .single(),
        supabase
          .from("storage_migration_jobs")
          .insert({
            id: jobId,
            order_code: orderCode,
            trip_id: tripId,
            user_id: user.id,
            source_backend: "aws_s3",
            source_region: sourceRegion,
            target_backend: "cloudflare_r2",
            target_jurisdiction: targetJurisdiction,
            stored_bytes: 0,
            objects_total: 0,
            objects_migrated: 0,
            amount_cents: 0,
            currency: "EUR",
            payment_status: "free_switch",
            job_status: "completed",
            execution_mode: "instant_switch",
            completed_at: nowIso,
          })
          .select("*")
          .single(),
      ]);

    if (tripErr || jobErr) {
      return NextResponse.json(
        { error: tripErr?.message || jobErr?.message || "No se pudo cambiar a Cloudflare R2." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      completedImmediately: true,
      job: insertedJob,
      quote,
      trip: mapTripRow(updatedTrip as TripRow),
      stripeCheckoutUrl: null,
      isLiveStripe: false,
    });
  }

  // Otherwise create a Stripe Checkout session for the exact migration cost
  const origin = new URL(request.url).origin;
  const stripe = await createStripeMigrationSession({
    jobId,
    orderCode,
    tripTitle: tripRow.title,
    amountCents: quote.totalCents,
    storedGb: quote.storedGb,
    sourceAwsRegion: sourceRegion,
    targetJurisdiction,
    origin,
  });

  const { data: insertedJob, error: insertError } = await supabase
    .from("storage_migration_jobs")
    .insert({
      id: jobId,
      order_code: orderCode,
      trip_id: tripId,
      user_id: user.id,
      source_backend: "aws_s3",
      source_region: sourceRegion,
      target_backend: "cloudflare_r2",
      target_jurisdiction: targetJurisdiction,
      stored_bytes: storedBytes,
      objects_total: memories.length,
      objects_migrated: 0,
      amount_cents: quote.totalCents,
      currency: "EUR",
      payment_status: "pending",
      payment_reference: stripe.sessionId,
      job_status: "pending_payment",
      execution_mode: "pending",
    })
    .select("*")
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  return NextResponse.json({
    completedImmediately: false,
    job: insertedJob,
    quote,
    stripeCheckoutUrl: stripe.checkoutUrl,
    isLiveStripe: stripe.isLiveStripe,
    sessionId: stripe.sessionId,
  });
}
