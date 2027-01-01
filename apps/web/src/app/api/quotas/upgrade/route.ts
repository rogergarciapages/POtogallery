import {
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_GALLERY_RETENTION_DAYS,
  calculateQuotaUpgradeQuote,
  parseQuotaUpgradeRequest,
  type QuotaUpgradeRequest,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import {
  buildCryptoPaymentRequest,
  createStripeQuotaSession,
} from "@/lib/payments/quota-checkout";
import {
  mapQuotaUpgradeOrderRow,
  type QuotaUpgradeOrderRow,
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

  let body: QuotaUpgradeRequest;
  try {
    body = parseQuotaUpgradeRequest(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Parámetros de ampliación inválidos." },
      { status: 400 },
    );
  }

  if (body.paymentMethod !== "stripe") {
    return NextResponse.json(
      {
        error:
          "Los pagos con Bitcoin y Ethereum estarán disponibles próximamente. Usa Stripe para ampliar cuota.",
      },
      { status: 400 },
    );
  }

  const { data: tripRow } = await supabase
    .from("trips")
    .select(
      "id, owner_id, title, storage_limit_bytes, retention_days, aws_region",
    )
    .eq("id", body.tripId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!tripRow) {
    return NextResponse.json(
      { error: "Viaje no encontrado o sin permisos." },
      { status: 404 },
    );
  }

  const currentLimitBytes = Number(
    tripRow.storage_limit_bytes ?? DEFAULT_GALLERY_LIMIT_BYTES,
  );
  const currentRetentionDays = Number(
    tripRow.retention_days ?? DEFAULT_GALLERY_RETENTION_DAYS,
  );
  const targetLimitBytes = body.targetLimitMb * 1024 * 1024;

  const quote = calculateQuotaUpgradeQuote({
    currentLimitBytes,
    targetLimitBytes,
    currentRetentionDays,
    targetRetentionDays: body.targetRetentionDays,
    awsRegion: tripRow.aws_region,
  });

  if (quote.totalCents <= 0) {
    return NextResponse.json(
      {
        error:
          "Selecciona un límite de tamaño o duración superior al actual para escalar AWS.",
      },
      { status: 400 },
    );
  }

  const orderCode = `QU-${new Date().getFullYear()}-${Math.floor(
    1000 + Math.random() * 9000,
  )}`;
  const origin = new URL(request.url).origin;

  let paymentReference: string | null = null;
  let stripeCheckoutUrl: string | null = null;
  let isLiveStripe = false;
  let cryptoPayment = null;

  if (body.paymentMethod === "stripe") {
    const tempOrderId = crypto.randomUUID();
    const stripeSession = await createStripeQuotaSession({
      orderId: tempOrderId,
      orderCode,
      tripTitle: tripRow.title,
      amountCents: quote.totalCents,
      newLimitMb: quote.storageTierMb,
      newRetentionDays: quote.retentionDays,
      origin,
    });
    paymentReference = stripeSession.sessionId;
    stripeCheckoutUrl = stripeSession.checkoutUrl;
    isLiveStripe = stripeSession.isLiveStripe;

    const { data: inserted, error: insertError } = await supabase
      .from("quota_upgrade_orders")
      .insert({
        id: tempOrderId,
        order_code: orderCode,
        trip_id: tripRow.id,
        user_id: user.id,
        previous_limit_bytes: currentLimitBytes,
        new_limit_bytes: quote.storageTierMb * 1024 * 1024,
        previous_retention_days: currentRetentionDays,
        new_retention_days: quote.retentionDays,
        amount_cents: quote.totalCents,
        currency: "EUR",
        payment_method: "stripe",
        payment_status: "pending",
        payment_reference: paymentReference,
      })
      .select("*")
      .single();

    if (insertError) {
      return NextResponse.json(
        { error: insertError.message },
        { status: 500 },
      );
    }

    return NextResponse.json({
      order: mapQuotaUpgradeOrderRow(inserted as QuotaUpgradeOrderRow),
      quote,
      stripeCheckoutUrl,
      isLiveStripe,
    });
  }

  cryptoPayment = buildCryptoPaymentRequest({
    method: body.paymentMethod,
    orderCode,
    btcAmount: quote.btcAmount,
    ethAmount: quote.ethAmount,
  });

  const { data: inserted, error: insertError } = await supabase
    .from("quota_upgrade_orders")
    .insert({
      order_code: orderCode,
      trip_id: tripRow.id,
      user_id: user.id,
      previous_limit_bytes: currentLimitBytes,
      new_limit_bytes: quote.storageTierMb * 1024 * 1024,
      previous_retention_days: currentRetentionDays,
      new_retention_days: quote.retentionDays,
      amount_cents: quote.totalCents,
      currency: "EUR",
      payment_method: body.paymentMethod,
      payment_status: "awaiting_crypto",
      crypto_amount: cryptoPayment.amount,
      crypto_address: cryptoPayment.address,
    })
    .select("*")
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  return NextResponse.json({
    order: mapQuotaUpgradeOrderRow(inserted as QuotaUpgradeOrderRow),
    quote,
    cryptoPayment,
  });
}
