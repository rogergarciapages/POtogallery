import {
  PREMIUM_ACCOUNT_STORAGE_CAP_BYTES,
  PREMIUM_TRIP_LIMIT_BYTES,
  PREMIUM_TRIP_RETENTION_DAYS,
  parsePremiumConfirmRequest,
  type PremiumConfirmRequest,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import { scaleTripOnAwsS3 } from "@/lib/aws/s3-scaling";
import { verifyStripeSessionPaid } from "@/lib/payments/quota-checkout";
import {
  extractSubscriptionState,
  mapPremiumSubscriptionOrderRow,
  mapTripRow,
  type PremiumSubscriptionOrderRow,
  type ProfileRow,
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

  let body: PremiumConfirmRequest;
  try {
    body = parsePremiumConfirmRequest(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Datos de confirmación Premium inválidos." },
      { status: 400 },
    );
  }

  const { data: orderRow } = await supabase
    .from("premium_subscription_orders")
    .select("*")
    .eq("id", body.orderId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!orderRow) {
    return NextResponse.json(
      { error: "Orden Premium no encontrada." },
      { status: 404 },
    );
  }

  const existingOrder = mapPremiumSubscriptionOrderRow(
    orderRow as PremiumSubscriptionOrderRow,
  );

  // Idempotent return if already completed
  if (existingOrder.paymentStatus === "paid") {
    const [profileRes, tripsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "subscription_tier, ad_free_enabled, premium_billing_cycle, premium_activated_at, premium_renews_at, account_storage_cap_bytes",
        )
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("trips")
        .select("*")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

    return NextResponse.json({
      order: existingOrder,
      subscription: extractSubscriptionState(
        profileRes.data as ProfileRow | null,
      ),
      upgradedTrips: ((tripsRes.data ?? []) as TripRow[]).map(mapTripRow),
      upgradedTripsCount: existingOrder.upgradedTripsCount,
    });
  }

  // Verify payment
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

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const renewalDays = existingOrder.billingCycle === "annual" ? 365 : 30;
  const renewsAtIso = new Date(
    nowMs + renewalDays * 24 * 60 * 60 * 1000,
  ).toISOString();

  // 1. Activate Premium Sin Anuncios on user's profile
  const fallbackDisplayName =
    (typeof user.user_metadata?.display_name === "string" &&
      user.user_metadata.display_name) ||
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name) ||
    user.email?.split("@")[0] ||
    "Usuario";

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  const subscriptionPatch = {
    subscription_tier: "premium",
    ad_free_enabled: true,
    premium_billing_cycle: existingOrder.billingCycle,
    premium_activated_at: nowIso,
    premium_renews_at: renewsAtIso,
    account_storage_cap_bytes: PREMIUM_ACCOUNT_STORAGE_CAP_BYTES,
    updated_at: nowIso,
  };

  const profileResult = existingProfile
    ? await supabase
        .from("profiles")
        .update(subscriptionPatch)
        .eq("id", user.id)
        .select(
          "subscription_tier, ad_free_enabled, premium_billing_cycle, premium_activated_at, premium_renews_at, account_storage_cap_bytes",
        )
        .single()
    : await supabase
        .from("profiles")
        .insert({
          id: user.id,
          display_name: fallbackDisplayName,
          ...subscriptionPatch,
        })
        .select(
          "subscription_tier, ad_free_enabled, premium_billing_cycle, premium_activated_at, premium_renews_at, account_storage_cap_bytes",
        )
        .single();

  if (profileResult.error) {
    return NextResponse.json(
      { error: profileResult.error.message },
      { status: 500 },
    );
  }

  // 2. Automatically upgrade all existing trips below the Premium floor (5 GB / 365 days)
  const { data: tripsData } = await supabase
    .from("trips")
    .select("*")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  const allTrips = (tripsData ?? []) as TripRow[];
  const upgradedTrips = [];
  let upgradedTripsCount = 0;

  for (const row of allTrips) {
    const currentLimit = Number(row.storage_limit_bytes ?? 0);
    const currentRetention = Number(row.retention_days ?? 0);
    const needsUpgrade =
      currentLimit < PREMIUM_TRIP_LIMIT_BYTES ||
      currentRetention < PREMIUM_TRIP_RETENTION_DAYS;

    if (!needsUpgrade) {
      upgradedTrips.push(mapTripRow(row));
      continue;
    }

    const nextLimitBytes = Math.max(currentLimit, PREMIUM_TRIP_LIMIT_BYTES);
    const nextRetentionDays = Math.max(
      currentRetention,
      PREMIUM_TRIP_RETENTION_DAYS,
    );

    const { result: awsResult, lifecycleXml, tagsPayload } =
      await scaleTripOnAwsS3({
        tripId: row.id,
        userId: user.id,
        newLimitBytes: nextLimitBytes,
        newRetentionDays: nextRetentionDays,
        awsRegion: row.aws_region,
      });

    await supabase.from("aws_scaling_events").insert({
      trip_id: row.id,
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
        source: "premium_plan_activation",
        premiumOrderCode: existingOrder.orderCode,
        lifecycleXml,
        tags: tagsPayload,
      },
    });

    const nextExpiresIso = new Date(
      nowMs + nextRetentionDays * 24 * 60 * 60 * 1000,
    ).toISOString();

    const { data: updatedTripRow } = await supabase
      .from("trips")
      .update({
        storage_limit_bytes: nextLimitBytes,
        retention_days: nextRetentionDays,
        expires_at: nextExpiresIso,
        archived_at: null,
        aws_storage_class: awsResult.storageClass,
        aws_lifecycle_rule_id: awsResult.lifecycleRuleId,
        updated_at: nowIso,
      })
      .eq("id", row.id)
      .eq("owner_id", user.id)
      .select("*")
      .single();

    if (updatedTripRow) {
      upgradedTrips.push(mapTripRow(updatedTripRow as TripRow));
      upgradedTripsCount += 1;
    } else {
      upgradedTrips.push(mapTripRow(row));
    }
  }

  // 3. Mark order paid
  const { data: updatedOrderRow, error: orderUpdateError } = await supabase
    .from("premium_subscription_orders")
    .update({
      payment_status: "paid",
      payment_reference: paymentReference,
      upgraded_trips_count: upgradedTripsCount,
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
    order: mapPremiumSubscriptionOrderRow(
      updatedOrderRow as PremiumSubscriptionOrderRow,
    ),
    subscription: extractSubscriptionState(profileResult.data as ProfileRow),
    upgradedTrips,
    upgradedTripsCount,
  });
}
