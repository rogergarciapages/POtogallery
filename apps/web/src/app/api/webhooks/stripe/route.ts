import {
  PLAN_CATALOG,
  type PlanId,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import {
  resolveRealStripeFeeFromWebhookEvent,
  verifyStripeWebhookSignature,
  type StripeWebhookEventLike,
} from "@/lib/payments/stripe-billing";
import { createServiceRoleClient } from "@/lib/supabase/service";

const HANDLED_EVENT_TYPES = new Set([
  "charge.succeeded",
  "payment_intent.succeeded",
  "invoice.paid",
  "checkout.session.completed",
  "customer.subscription.deleted",
]);

function extractMetadata(
  obj: Record<string, unknown> | undefined,
): Record<string, string> {
  if (!obj) return {};
  const candidates = [
    obj.metadata,
    (obj.subscription_details as Record<string, unknown> | undefined)?.metadata,
    (obj.parent as Record<string, unknown> | undefined)?.subscription_details &&
      (
        (obj.parent as Record<string, unknown>).subscription_details as Record<
          string,
          unknown
        >
      ).metadata,
  ];

  const merged: Record<string, string> = {};
  for (const candidate of candidates) {
    if (candidate && typeof candidate === "object") {
      for (const [key, val] of Object.entries(
        candidate as Record<string, unknown>,
      )) {
        if (typeof val === "string" && val.trim()) {
          merged[key] = val.trim();
        }
      }
    }
  }
  return merged;
}

function parsePaidPlanId(value: string | undefined): Exclude<PlanId, "free"> | null {
  if (
    value === "archive" ||
    value === "photographer_git" ||
    value === "studio"
  ) {
    return value;
  }
  return null;
}

/**
 * Stripe Webhook endpoint.
 * 1. Verifies HMAC-SHA256 `stripe-signature` (mandatory in production).
 * 2. Reads real `fee` and `fee_details` directly from Stripe's `balance_transaction`
 *    and records them idempotently in `public.stripe_fee_ledger`.
 * 3. Synchronizes `PLAN_CATALOG` quotas (`plan_id`, `account_storage_cap_bytes`,
 *    `cdn_bandwidth_limit_gb`, renewal dates) onto `public.profiles`.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!webhookSecret && process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET no configurado en producción." },
      { status: 503 },
    );
  }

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

  const obj = event.data?.object;
  const meta = extractMetadata(obj);
  const realFeeAudit = await resolveRealStripeFeeFromWebhookEvent(event);
  const serviceClient = createServiceRoleClient();

  let planSynced: PlanId | null = null;
  let ledgerRecorded = false;

  if (serviceClient) {
    // 1. Persist real Stripe balance_transaction fee audit (idempotent on stripe_event_id)
    if (realFeeAudit) {
      const { error: ledgerError } = await serviceClient
        .from("stripe_fee_ledger")
        .upsert(
          {
            stripe_event_id: event.id,
            event_type: event.type,
            stripe_account: event.account ?? "platform",
            balance_transaction_id: realFeeAudit.balanceTransactionId,
            currency: realFeeAudit.currency,
            gross_amount_cents: realFeeAudit.grossAmountCents,
            net_amount_cents: realFeeAudit.netAmountCents,
            actual_fee_cents: realFeeAudit.actualFeeCents,
            fee_details: realFeeAudit.feeDetails,
            plan_id: meta.plan_id ?? null,
            user_id: meta.user_id ?? null,
          },
          { onConflict: "stripe_event_id" },
        );
      ledgerRecorded = !ledgerError;
    }

    // 2. Sync PLAN_CATALOG subscription activation / renewal to public.profiles
    if (
      event.type === "checkout.session.completed" ||
      event.type === "invoice.paid"
    ) {
      const planId = parsePaidPlanId(meta.plan_id);
      const userId = meta.user_id;
      if (planId && userId) {
        const plan = PLAN_CATALOG[planId];
        const billingInterval =
          meta.billing_interval === "month" ? "month" : "year";
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const renewalDays = billingInterval === "year" ? 365 : 30;
        const renewsAtIso = new Date(
          nowMs + renewalDays * 24 * 60 * 60 * 1000,
        ).toISOString();
        const storageCapBytes = plan.storageLimitGb * 1024 * 1024 * 1024;

        const stripeCustomerId =
          typeof obj?.customer === "string" ? obj.customer : undefined;
        const stripeSubscriptionId =
          typeof obj?.subscription === "string" ? obj.subscription : undefined;

        const { error: profileError } = await serviceClient
          .from("profiles")
          .update({
            plan_id: planId,
            subscription_tier: "premium",
            ad_free_enabled: true,
            premium_billing_cycle:
              billingInterval === "year" ? "annual" : "monthly",
            premium_activated_at: nowIso,
            premium_renews_at: renewsAtIso,
            account_storage_cap_bytes: storageCapBytes,
            cdn_bandwidth_limit_gb: plan.cdnBandwidthLimitGb,
            ...(stripeCustomerId ? { stripe_customer_id: stripeCustomerId } : {}),
            ...(stripeSubscriptionId
              ? { stripe_subscription_id: stripeSubscriptionId }
              : {}),
            updated_at: nowIso,
          })
          .eq("id", userId);

        if (!profileError) {
          planSynced = planId;
        }
      }
    }

    // 3. Handle subscription cancellation -> cleanly revert account to Free plan quotas
    if (event.type === "customer.subscription.deleted") {
      const userId = meta.user_id;
      const stripeSubId = typeof obj?.id === "string" ? obj.id : null;
      const freePlan = PLAN_CATALOG.free;
      const patch = {
        plan_id: "free" as const,
        subscription_tier: "free",
        ad_free_enabled: false,
        premium_billing_cycle: null,
        premium_renews_at: null,
        account_storage_cap_bytes: freePlan.storageLimitGb * 1024 * 1024 * 1024,
        cdn_bandwidth_limit_gb: freePlan.cdnBandwidthLimitGb,
        stripe_subscription_id: null,
        updated_at: new Date().toISOString(),
      };

      if (userId) {
        const { error } = await serviceClient
          .from("profiles")
          .update(patch)
          .eq("id", userId);
        if (!error) planSynced = "free";
      } else if (stripeSubId) {
        const { error } = await serviceClient
          .from("profiles")
          .update(patch)
          .eq("stripe_subscription_id", stripeSubId);
        if (!error) planSynced = "free";
      }
    }
  }

  return NextResponse.json({
    received: true,
    eventId: event.id,
    eventType: event.type,
    stripeAccount: event.account ?? "platform",
    feeSource: realFeeAudit ? realFeeAudit.source : "pending_balance_transaction",
    realFeeAudit,
    ledgerRecorded,
    planSynced,
  });
}
