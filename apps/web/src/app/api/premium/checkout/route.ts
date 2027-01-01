import crypto from "node:crypto";
import {
  calculatePremiumPlanQuote,
  parsePremiumCheckoutRequest,
  type PremiumCheckoutRequest,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import {
  buildCryptoPaymentRequest,
  createStripePremiumSession,
} from "@/lib/payments/quota-checkout";
import {
  mapPremiumSubscriptionOrderRow,
  type PremiumSubscriptionOrderRow,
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

  let body: PremiumCheckoutRequest;
  try {
    body = parsePremiumCheckoutRequest(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Parámetros de suscripción Premium inválidos." },
      { status: 400 },
    );
  }

  if (body.paymentMethod !== "stripe") {
    return NextResponse.json(
      {
        error:
          "Los pagos con Bitcoin y Ethereum estarán disponibles próximamente. Usa Stripe para activar tu plan.",
      },
      { status: 400 },
    );
  }

  const quote = calculatePremiumPlanQuote(body.billingCycle);
  const orderCode = `PM-${new Date().getUTCFullYear()}-${crypto.randomInt(10000, 99999)}`;
  const origin = new URL(request.url).origin;

  let paymentReference: string | null = null;
  let checkoutUrl: string | null = null;
  let isLiveStripe = false;
  let cryptoPayment = null;

  if (body.paymentMethod === "stripe") {
    const preOrderId = crypto.randomUUID();
    try {
      const stripe = await createStripePremiumSession({
        orderId: preOrderId,
        orderCode,
        billingCycle: body.billingCycle,
        amountCents: quote.amountCents,
        origin,
      });
      paymentReference = stripe.sessionId;
      checkoutUrl = stripe.checkoutUrl;
      isLiveStripe = stripe.isLiveStripe;
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "No se pudo iniciar la sesión de Stripe.",
        },
        { status: 502 },
      );
    }

    const { data: orderRow, error: insertError } = await supabase
      .from("premium_subscription_orders")
      .insert({
        id: preOrderId,
        order_code: orderCode,
        user_id: user.id,
        billing_cycle: body.billingCycle,
        amount_cents: quote.amountCents,
        currency: "EUR",
        payment_method: "stripe",
        payment_status: "pending",
        payment_reference: paymentReference,
      })
      .select("*")
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({
      order: mapPremiumSubscriptionOrderRow(
        orderRow as PremiumSubscriptionOrderRow,
      ),
      quote,
      stripe: {
        sessionId: paymentReference,
        checkoutUrl,
        isLiveStripe,
      },
      crypto: null,
    });
  }

  cryptoPayment = buildCryptoPaymentRequest({
    method: body.paymentMethod,
    orderCode,
    btcAmount: quote.btcAmount,
    ethAmount: quote.ethAmount,
  });

  const { data: orderRow, error: insertError } = await supabase
    .from("premium_subscription_orders")
    .insert({
      order_code: orderCode,
      user_id: user.id,
      billing_cycle: body.billingCycle,
      amount_cents: quote.amountCents,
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
    order: mapPremiumSubscriptionOrderRow(
      orderRow as PremiumSubscriptionOrderRow,
    ),
    quote,
    stripe: null,
    crypto: cryptoPayment,
  });
}
