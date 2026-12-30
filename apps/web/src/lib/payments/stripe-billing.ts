import crypto from "node:crypto";
import {
  PLAN_CATALOG,
  calculateMarketplaceDirectCharge,
  isBillingIntervalAllowedForPlan,
  parseMarketplaceConnectCheckoutRequest,
  parseSubscriptionCheckoutRequest,
  type BillingInterval,
  type PlanId,
} from "@potoalbum/album-schema";

export interface PlanSubscriptionSessionOutput {
  sessionId: string;
  checkoutUrl: string | null;
  isLiveStripe: boolean;
  planId: PlanId;
  billingInterval: BillingInterval;
  amountCents: number;
  currency: "EUR";
}

export interface MarketplaceDirectChargeSessionOutput {
  sessionId: string;
  checkoutUrl: string | null;
  isLiveStripe: boolean;
  chargeType: "direct_charge";
  connectedAccountId: string;
  amountCents: number;
  marketplaceFeeRate: number;
  applicationFeeAmountCents: number;
  currency: "EUR";
}

export interface StripeFeeDetailItem {
  amount: number;
  currency: string;
  type: string;
  description: string | null;
  application: string | null;
}

export interface StripeBalanceTransactionLike {
  id: string;
  amount: number;
  fee: number;
  net: number;
  currency: string;
  fee_details?: Array<{
    amount: number;
    currency: string;
    type: string;
    description?: string | null;
    application?: string | null;
  }>;
}

export interface RealStripeFeeAudit {
  balanceTransactionId: string;
  currency: string;
  grossAmountCents: number;
  netAmountCents: number;
  actualFeeCents: number;
  actualFeeEur: number;
  feeDetails: StripeFeeDetailItem[];
  source: "balance_transaction";
}

/**
 * Creates a Stripe Checkout subscription session validating `billingInterval`
 * strictly against `PLAN_CATALOG[planId].allowedBillingIntervals` on the server.
 * Explicitly rejects `month` for `archive`.
 */
export async function createPlanSubscriptionCheckoutSession(params: {
  planId: PlanId;
  billingInterval: BillingInterval;
  userId: string;
  customerEmail?: string | null;
  origin: string;
}): Promise<PlanSubscriptionSessionOutput> {
  const validated = parseSubscriptionCheckoutRequest({
    planId: params.planId,
    billingInterval: params.billingInterval,
  });

  if (
    !isBillingIntervalAllowedForPlan(
      validated.planId,
      validated.billingInterval,
    )
  ) {
    throw new Error(
      `El ciclo de facturación "${validated.billingInterval}" no está permitido para el plan "${validated.planId}".`,
    );
  }

  if (validated.planId === "free" || validated.billingInterval === "none") {
    throw new Error(
      "El plan Gratis no requiere sesión de cobro en Stripe.",
    );
  }

  const plan = PLAN_CATALOG[validated.planId];
  const amountEur =
    validated.billingInterval === "year"
      ? plan.annualTotalEur
      : plan.monthlyEur;

  if (amountEur == null || amountEur <= 0) {
    throw new Error(
      `El plan "${plan.name}" no admite cobro en intervalo "${validated.billingInterval}".`,
    );
  }

  const amountCents = Math.round(amountEur * 100);
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    return {
      sessionId: `cs_sub_test_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`,
      checkoutUrl: null,
      isLiveStripe: false,
      planId: validated.planId,
      billingInterval: validated.billingInterval,
      amountCents,
      currency: "EUR",
    };
  }

  const body = new URLSearchParams({
    mode: "subscription",
    success_url: `${params.origin}/dashboard?plan_checkout=success&plan=${validated.planId}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${params.origin}/transparency?plan_checkout=cancelled&plan=${validated.planId}`,
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(amountCents),
    "line_items[0][price_data][recurring][interval]": validated.billingInterval,
    "line_items[0][price_data][product_data][name]": `POtoalbum · Plan ${plan.name}`,
    "line_items[0][price_data][product_data][description]": `${plan.storageLimitGb} GB almacenamiento · ${plan.cdnBandwidthLimitGb} GB/mes CDN · 0 anuncios`,
    "line_items[0][quantity]": "1",
    "metadata[plan_id]": validated.planId,
    "metadata[billing_interval]": validated.billingInterval,
    "metadata[user_id]": params.userId,
    "subscription_data[metadata][plan_id]": validated.planId,
    "subscription_data[metadata][billing_interval]": validated.billingInterval,
    "subscription_data[metadata][user_id]": params.userId,
  });

  if (params.customerEmail) {
    body.set("customer_email", params.customerEmail);
  }

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(
      `Stripe Subscription Checkout error (${response.status}): ${errorText.slice(0, 180)}`,
    );
  }

  const session = (await response.json()) as {
    id: string;
    url?: string | null;
  };

  return {
    sessionId: session.id,
    checkoutUrl: session.url ?? null,
    isLiveStripe: true,
    planId: validated.planId,
    billingInterval: validated.billingInterval,
    amountCents,
    currency: "EUR",
  };
}

/**
 * Creates a Stripe Connect Direct Charge Checkout Session on the seller's
 * connected account (`Stripe-Account` header) with Stripe-managed fees and
 * `application_fee_amount` calculated in cents from `PLAN_CATALOG[sellerPlanId].marketplaceFeeRate`
 * (0.08 for free/archive, 0.03 for photographer_git/studio), enforcing >= 10 €.
 */
export async function createMarketplaceConnectDirectChargeSession(params: {
  productTitle: string;
  amountEur: number;
  sellerPlanId: PlanId;
  connectedAccountId: string;
  orderId?: string;
  origin: string;
}): Promise<MarketplaceDirectChargeSessionOutput> {
  const validated = parseMarketplaceConnectCheckoutRequest({
    productTitle: params.productTitle,
    amountEur: params.amountEur,
    sellerPlanId: params.sellerPlanId,
    connectedAccountId: params.connectedAccountId,
    orderId: params.orderId,
  });

  const chargeCalc = calculateMarketplaceDirectCharge({
    amountEur: validated.amountEur,
    sellerPlanId: validated.sellerPlanId,
  });

  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    return {
      sessionId: `cs_connect_test_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`,
      checkoutUrl: null,
      isLiveStripe: false,
      chargeType: "direct_charge",
      connectedAccountId: validated.connectedAccountId,
      amountCents: chargeCalc.amountCents,
      marketplaceFeeRate: chargeCalc.marketplaceFeeRate,
      applicationFeeAmountCents: chargeCalc.applicationFeeAmountCents,
      currency: "EUR",
    };
  }

  const body = new URLSearchParams({
    mode: "payment",
    success_url: `${params.origin}/market?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${params.origin}/market?checkout=cancelled`,
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(chargeCalc.amountCents),
    "line_items[0][price_data][product_data][name]": validated.productTitle,
    "line_items[0][quantity]": "1",
    // Direct charge on connected account: Stripe manages gateway fees on the connected account
    // and routes the platform's marketplace fee via application_fee_amount.
    "payment_intent_data[application_fee_amount]": String(
      chargeCalc.applicationFeeAmountCents,
    ),
    "payment_intent_data[metadata][seller_plan_id]": validated.sellerPlanId,
    "payment_intent_data[metadata][marketplace_fee_rate]": String(
      chargeCalc.marketplaceFeeRate,
    ),
    "metadata[charge_type]": "direct_charge",
    "metadata[seller_plan_id]": validated.sellerPlanId,
    "metadata[connected_account_id]": validated.connectedAccountId,
  });

  if (validated.orderId) {
    body.set("metadata[order_id]", validated.orderId);
    body.set("payment_intent_data[metadata][order_id]", validated.orderId);
  }

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Stripe-Account": validated.connectedAccountId,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(
      `Stripe Connect Direct Charge error (${response.status}): ${errorText.slice(0, 180)}`,
    );
  }

  const session = (await response.json()) as {
    id: string;
    url?: string | null;
  };

  return {
    sessionId: session.id,
    checkoutUrl: session.url ?? null,
    isLiveStripe: true,
    chargeType: "direct_charge",
    connectedAccountId: validated.connectedAccountId,
    amountCents: chargeCalc.amountCents,
    marketplaceFeeRate: chargeCalc.marketplaceFeeRate,
    applicationFeeAmountCents: chargeCalc.applicationFeeAmountCents,
    currency: "EUR",
  };
}

/**
 * Verifies Stripe webhook signature (`stripe-signature` header: `t=...,v1=...`)
 * using constant-time HMAC-SHA256 comparison.
 */
export function verifyStripeWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  webhookSecret: string;
  toleranceSeconds?: number;
}): boolean {
  if (!params.signatureHeader) return false;
  const parts = params.signatureHeader.split(",").map((part) => part.trim());
  let timestamp: string | null = null;
  const signatures: string[] = [];

  for (const part of parts) {
    const [key, value] = part.split("=", 2);
    if (key === "t" && value) timestamp = value;
    if (key === "v1" && value) signatures.push(value);
  }

  if (!timestamp || signatures.length === 0) return false;

  const tsNum = Number(timestamp);
  const tolerance = params.toleranceSeconds ?? 300;
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > tolerance) return false;

  const signedPayload = `${timestamp}.${params.rawBody}`;
  const expectedHex = crypto
    .createHmac("sha256", params.webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");
  const expectedBuf = Buffer.from(expectedHex, "utf8");

  return signatures.some((sig) => {
    const sigBuf = Buffer.from(sig, "utf8");
    if (sigBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expectedBuf);
  });
}

/**
 * Extracts real gateway fee & itemized fee_details from a Stripe `balance_transaction`
 * object (never uses hardcoded or estimated percentages).
 */
export function extractRealBalanceTransactionFees(
  bt: StripeBalanceTransactionLike,
): RealStripeFeeAudit {
  const feeDetails: StripeFeeDetailItem[] = Array.isArray(bt.fee_details)
    ? bt.fee_details.map((item) => ({
        amount: Math.round(Number(item.amount ?? 0)),
        currency: String(item.currency ?? bt.currency ?? "eur").toLowerCase(),
        type: String(item.type ?? "stripe_fee"),
        description: item.description ?? null,
        application: item.application ?? null,
      }))
    : [];

  // Use real `fee` field from balance_transaction; if omitted, sum real fee_details entries.
  const actualFeeCents = Number.isFinite(bt.fee)
    ? Math.round(bt.fee)
    : feeDetails.reduce((acc, item) => acc + item.amount, 0);

  return {
    balanceTransactionId: bt.id,
    currency: String(bt.currency ?? "eur").toLowerCase(),
    grossAmountCents: Math.round(Number(bt.amount ?? 0)),
    netAmountCents: Math.round(Number(bt.net ?? 0)),
    actualFeeCents,
    actualFeeEur: Number((actualFeeCents / 100).toFixed(2)),
    feeDetails,
    source: "balance_transaction",
  };
}

/**
 * Fetches a Stripe BalanceTransaction by ID to obtain real `fee` and `fee_details`.
 */
export async function fetchStripeBalanceTransaction(
  balanceTransactionId: string,
  stripeAccount?: string,
): Promise<StripeBalanceTransactionLike | null> {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return null;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${secretKey}`,
  };
  if (stripeAccount) {
    headers["Stripe-Account"] = stripeAccount;
  }

  const response = await fetch(
    `https://api.stripe.com/v1/balance_transactions/${encodeURIComponent(balanceTransactionId)}`,
    { headers },
  );
  if (!response.ok) return null;
  return (await response.json()) as StripeBalanceTransactionLike;
}

async function fetchStripeChargeWithBalanceTransaction(
  chargeId: string,
  stripeAccount?: string,
): Promise<StripeBalanceTransactionLike | null> {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return null;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${secretKey}`,
  };
  if (stripeAccount) {
    headers["Stripe-Account"] = stripeAccount;
  }

  const response = await fetch(
    `https://api.stripe.com/v1/charges/${encodeURIComponent(chargeId)}?expand[]=balance_transaction`,
    { headers },
  );
  if (!response.ok) return null;
  const charge = (await response.json()) as {
    balance_transaction?: string | StripeBalanceTransactionLike | null;
  };
  if (!charge.balance_transaction) return null;
  if (typeof charge.balance_transaction === "string") {
    return fetchStripeBalanceTransaction(
      charge.balance_transaction,
      stripeAccount,
    );
  }
  return charge.balance_transaction;
}

export interface StripeWebhookEventLike {
  id: string;
  type: string;
  account?: string;
  data?: {
    object?: Record<string, unknown>;
  };
}

/**
 * Resolves real `fee` and `fee_details` from a Stripe webhook event's
 * `balance_transaction` (expanded inline or retrieved via Stripe API).
 */
export async function resolveRealStripeFeeFromWebhookEvent(
  event: StripeWebhookEventLike,
): Promise<RealStripeFeeAudit | null> {
  const obj = event.data?.object;
  if (!obj) return null;

  const stripeAccount =
    typeof event.account === "string" ? event.account : undefined;

  // Case 1: balance_transaction already present on the object (e.g. charge.succeeded)
  const directBt = obj.balance_transaction as
    | string
    | StripeBalanceTransactionLike
    | undefined
    | null;
  if (directBt) {
    if (typeof directBt === "object" && typeof directBt.id === "string") {
      return extractRealBalanceTransactionFees(directBt);
    }
    if (typeof directBt === "string") {
      const fetched = await fetchStripeBalanceTransaction(
        directBt,
        stripeAccount,
      );
      if (fetched) return extractRealBalanceTransactionFees(fetched);
    }
  }

  // Case 2: latest_charge on payment_intent.succeeded or charge on invoice.paid
  const chargeRef = (obj.latest_charge ?? obj.charge) as
    | string
    | {
        id?: string;
        balance_transaction?: string | StripeBalanceTransactionLike | null;
      }
    | undefined
    | null;

  if (chargeRef) {
    if (typeof chargeRef === "object") {
      if (
        chargeRef.balance_transaction &&
        typeof chargeRef.balance_transaction === "object"
      ) {
        return extractRealBalanceTransactionFees(chargeRef.balance_transaction);
      }
      if (typeof chargeRef.balance_transaction === "string") {
        const fetched = await fetchStripeBalanceTransaction(
          chargeRef.balance_transaction,
          stripeAccount,
        );
        if (fetched) return extractRealBalanceTransactionFees(fetched);
      }
      if (typeof chargeRef.id === "string") {
        const fetched = await fetchStripeChargeWithBalanceTransaction(
          chargeRef.id,
          stripeAccount,
        );
        if (fetched) return extractRealBalanceTransactionFees(fetched);
      }
    } else if (typeof chargeRef === "string") {
      const fetched = await fetchStripeChargeWithBalanceTransaction(
        chargeRef,
        stripeAccount,
      );
      if (fetched) return extractRealBalanceTransactionFees(fetched);
    }
  }

  return null;
}
