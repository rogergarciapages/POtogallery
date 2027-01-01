import {
  parseQuotaConfirmRequest,
  type QuotaConfirmRequest,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import { scaleTripOnAwsS3 } from "@/lib/aws/s3-scaling";
import { verifyStripeSessionPaid } from "@/lib/payments/quota-checkout";
import {
  mapQuotaUpgradeOrderRow,
  mapTripRow,
  type QuotaUpgradeOrderRow,
  type TripRow,
} from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  let body: QuotaConfirmRequest;
  try {
    body = parseQuotaConfirmRequest(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Datos de confirmación inválidos." },
      { status: 400 },
    );
  }

  const { data: orderRow } = await supabase
    .from("quota_upgrade_orders")
    .select("*")
    .eq("id", body.orderId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!orderRow) {
    return NextResponse.json(
      { error: "Orden de ampliación no encontrada." },
      { status: 404 },
    );
  }

  const existingOrder = mapQuotaUpgradeOrderRow(
    orderRow as QuotaUpgradeOrderRow,
  );

  // Idempotent return if already completed
  if (existingOrder.paymentStatus === "paid") {
    const { data: tripRow } = await supabase
      .from("trips")
      .select("*")
      .eq("id", existingOrder.tripId)
      .single();

    return NextResponse.json({
      order: existingOrder,
      trip: tripRow ? mapTripRow(tripRow as TripRow) : null,
      awsScalingResult: existingOrder.awsScalingResult,
    });
  }

  // Verify payment according to method
  let paymentReference = existingOrder.paymentReference ?? null;
  if (existingOrder.paymentMethod !== "stripe") {
    return NextResponse.json(
      {
        error:
          "Los pagos con criptomonedas están desactivados temporalmente (Coming soon) hasta activar verificación on-chain.",
      },
      { status: 400 },
    );
  }

  const sessionId =
    body.stripeSessionId || existingOrder.paymentReference || "";
  const isPaid = await verifyStripeSessionPaid(sessionId);
  if (!isPaid) {
    return NextResponse.json(
      { error: "El pago en Stripe todavía no se ha confirmado." },
      { status: 402 },
    );
  }
  paymentReference = sessionId;

  // Fetch current trip to honor its immutable AWS region and creation date
  const { data: currentTripRow } = await supabase
    .from("trips")
    .select("*")
    .eq("id", existingOrder.tripId)
    .eq("owner_id", user.id)
    .single();

  // 1. Execute AWS S3 scaling in the trip's configured AWS region
  const { result: awsResult, lifecycleXml, tagsPayload } =
    await scaleTripOnAwsS3({
      tripId: existingOrder.tripId,
      userId: user.id,
      newLimitBytes: existingOrder.newLimitBytes,
      newRetentionDays: existingOrder.newRetentionDays,
      awsRegion: currentTripRow?.aws_region as string | null | undefined,
    });

  // 2. Persist AWS scaling audit event
  await supabase.from("aws_scaling_events").insert({
    trip_id: existingOrder.tripId,
    order_id: existingOrder.id,
    user_id: user.id,
    provider: awsResult.provider,
    region: awsResult.region,
    bucket: awsResult.bucket,
    prefix: awsResult.prefix,
    storage_class: awsResult.storageClass,
    lifecycle_rule_id: awsResult.lifecycleRuleId,
    max_bytes: awsResult.maxBytes,
    retention_days: awsResult.retentionDays,
    execution_mode: awsResult.executionMode,
    aws_request_id: awsResult.awsRequestId,
    payload: {
      lifecycleXml,
      tags: tagsPayload,
    },
  });

  // 3. Compute new expiration date (extending from trip creation or from now if expired)

  const nowMs = Date.now();
  const createdMs = currentTripRow
    ? new Date(currentTripRow.created_at as string).getTime()
    : nowMs;
  const candidateExpiresMs =
    createdMs + existingOrder.newRetentionDays * 24 * 60 * 60 * 1000;
  const finalExpiresIso = new Date(
    Math.max(
      candidateExpiresMs,
      nowMs + existingOrder.newRetentionDays * 24 * 60 * 60 * 1000,
    ),
  ).toISOString();

  const nowIso = new Date().toISOString();

  // 4. Update trip limits + AWS class/lifecycle rule (and unarchive if previously soft-archived)
  const { data: updatedTripRow, error: tripUpdateError } = await supabase
    .from("trips")
    .update({
      storage_limit_bytes: existingOrder.newLimitBytes,
      retention_days: existingOrder.newRetentionDays,
      expires_at: finalExpiresIso,
      archived_at: null,
      aws_storage_class: awsResult.storageClass,
      aws_lifecycle_rule_id: awsResult.lifecycleRuleId,
      updated_at: nowIso,
    })
    .eq("id", existingOrder.tripId)
    .eq("owner_id", user.id)
    .select("*")
    .single();

  if (tripUpdateError) {
    return NextResponse.json(
      { error: tripUpdateError.message },
      { status: 500 },
    );
  }

  // 5. Mark upgrade order paid with AWS scaling trace
  const { data: updatedOrderRow, error: orderUpdateError } = await supabase
    .from("quota_upgrade_orders")
    .update({
      payment_status: "paid",
      payment_reference: paymentReference,
      aws_scaling_result: awsResult,
      completed_at: nowIso,
    })
    .eq("id", existingOrder.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (orderUpdateError) {
    return NextResponse.json(
      { error: orderUpdateError.message },
      { status: 500 },
    );
  }

  return NextResponse.json({
    order: mapQuotaUpgradeOrderRow(updatedOrderRow as QuotaUpgradeOrderRow),
    trip: mapTripRow(updatedTripRow as TripRow),
    awsScalingResult: awsResult,
  });
}
