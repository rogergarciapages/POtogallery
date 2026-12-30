import { NextResponse } from "next/server";
import {
  resolveRealStripeFeeFromWebhookEvent,
  verifyStripeWebhookSignature,
  type StripeWebhookEventLike,
} from "@/lib/payments/stripe-billing";

const HANDLED_EVENT_TYPES = new Set([
  "charge.succeeded",
  "payment_intent.succeeded",
  "invoice.paid",
  "checkout.session.completed",
]);

/**
 * Stripe Webhook endpoint.
 * Reads real `fee` and `fee_details` directly from Stripe's `balance_transaction`
 * (never hardcoded gateway estimates) so gross margin & the tiered contributor pool
 * (15% base -> 20% > 500 active paid subscribers) always reflect true gateway costs.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (webhookSecret) {
    const signatureHeader = request.headers.get("stripe-signature");
    const valid = verifyStripeWebhookSignature({
      rawBody,
      signatureHeader,
      webhookSecret,
    });
    if (!valid) {
      return NextResponse.json(
        { error: "Firma de webhook Stripe inválida." },
        { status: 400 },
      );
    }
  }

  let event: StripeWebhookEventLike;
  try {
    event = JSON.parse(rawBody) as StripeWebhookEventLike;
  } catch {
    return NextResponse.json(
      { error: "Payload JSON de Stripe inválido." },
      { status: 400 },
    );
  }

  if (!event.id || !event.type) {
    return NextResponse.json(
      { error: "Evento de Stripe incompleto." },
      { status: 400 },
    );
  }

  if (!HANDLED_EVENT_TYPES.has(event.type)) {
    return NextResponse.json({
      received: true,
      ignored: true,
      eventType: event.type,
    });
  }

  const realFeeAudit = await resolveRealStripeFeeFromWebhookEvent(event);

  return NextResponse.json({
    received: true,
    eventId: event.id,
    eventType: event.type,
    stripeAccount: event.account ?? "platform",
    feeSource: realFeeAudit ? realFeeAudit.source : "pending_balance_transaction",
    realFeeAudit,
  });
}
