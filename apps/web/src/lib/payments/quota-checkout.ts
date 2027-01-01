import crypto from "node:crypto";

export interface StripeSessionOutput {
  sessionId: string;
  checkoutUrl: string | null;
  isLiveStripe: boolean;
}

export interface CryptoPaymentRequest {
  method: "bitcoin" | "ethereum";
  network: string;
  address: string;
  amount: string;
  uri: string;
  weiHex?: string;
}

/**
 * Creates a real Stripe Checkout Session via the official Stripe REST API when
 * STRIPE_SECRET_KEY is configured; otherwise returns a sandbox session ID
 * allowing immediate end-to-end local testing.
 */
export async function createStripeQuotaSession(params: {
  orderId: string;
  orderCode: string;
  tripTitle: string;
  amountCents: number;
  newLimitMb: number;
  newRetentionDays: number;
  origin: string;
}): Promise<StripeSessionOutput> {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    return {
      sessionId: `cs_test_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`,
      checkoutUrl: null,
      isLiveStripe: false,
    };
  }

  const body = new URLSearchParams({
    mode: "payment",
    success_url: `${params.origin}/dashboard?quota_order=${params.orderId}&stripe_session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${params.origin}/dashboard?quota_cancelled=${params.orderId}`,
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(params.amountCents),
    "line_items[0][price_data][product_data][name]": `gitphoto AWS · ${params.tripTitle}`,
    "line_items[0][price_data][product_data][description]": `Ampliación a ${params.newLimitMb} MB y ${params.newRetentionDays} días de retención`,
    "line_items[0][quantity]": "1",
    "metadata[order_id]": params.orderId,
    "metadata[order_code]": params.orderCode,
  });

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(`Stripe Checkout error (${response.status})`);
  }

  const session = (await response.json()) as {
    id: string;
    url?: string | null;
  };

  return {
    sessionId: session.id,
    checkoutUrl: session.url ?? null,
    isLiveStripe: true,
  };
}

export async function createStripeMigrationSession(params: {
  jobId: string;
  orderCode: string;
  tripTitle: string;
  amountCents: number;
  storedGb: number;
  sourceAwsRegion: string;
  targetJurisdiction: string;
  origin: string;
}): Promise<StripeSessionOutput> {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  if (!secretKey) {
    return {
      sessionId: `cs_test_mig_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`,
      checkoutUrl: null,
      isLiveStripe: false,
    };
  }

  const body = new URLSearchParams({
    mode: "payment",
    success_url: `${params.origin}/dashboard?migration_job=${params.jobId}&stripe_session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${params.origin}/dashboard?migration_cancelled=${params.jobId}`,
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(params.amountCents),
    "line_items[0][price_data][product_data][name]": `gitphoto · Migración a Cloudflare R2 (${params.tripTitle})`,
    "line_items[0][price_data][product_data][description]": `Transferencia única AWS S3 (${params.sourceAwsRegion}) → Cloudflare R2 (${params.targetJurisdiction.toUpperCase()}) · ${params.storedGb.toFixed(2)} GB · CDN 0 € egress`,
    "line_items[0][quantity]": "1",
    "metadata[migration_job_id]": params.jobId,
    "metadata[order_code]": params.orderCode,
  });

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(`Stripe Migration Checkout error (${response.status})`);
  }

  const session = (await response.json()) as {
    id: string;
    url?: string | null;
  };

  return {
    sessionId: session.id,
    checkoutUrl: session.url ?? null,
    isLiveStripe: true,
  };
}

export async function createStripePremiumSession(params: {
  orderId: string;
  orderCode: string;
  billingCycle: "monthly" | "annual";
  amountCents: number;
  origin: string;
}): Promise<StripeSessionOutput> {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    return {
      sessionId: `cs_test_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`,
      checkoutUrl: null,
      isLiveStripe: false,
    };
  }

  const cycleLabel =
    params.billingCycle === "annual"
      ? "Plan Anual (ahorro 17%)"
      : "Plan Mensual";

  const body = new URLSearchParams({
    mode: "payment",
    success_url: `${params.origin}/dashboard?premium_order=${params.orderId}&stripe_session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${params.origin}/dashboard?premium_cancelled=${params.orderId}`,
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(params.amountCents),
    "line_items[0][price_data][product_data][name]": `gitphoto Premium Sin Anuncios · ${cycleLabel}`,
    "line_items[0][price_data][product_data][description]":
      "0 anuncios en el dashboard, 5 GB por viaje (50 GB globales AWS S3 eu-west-1) y 365 días de retención.",
    "line_items[0][quantity]": "1",
    "metadata[order_id]": params.orderId,
    "metadata[order_code]": params.orderCode,
    "metadata[billing_cycle]": params.billingCycle,
  });

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(`Stripe Checkout error (${response.status})`);
  }

  const session = (await response.json()) as {
    id: string;
    url?: string | null;
  };

  return {
    sessionId: session.id,
    checkoutUrl: session.url ?? null,
    isLiveStripe: true,
  };
}

export async function verifyStripeSessionPaid(
  sessionId: string,
): Promise<boolean> {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    // NEVER auto-approve test session IDs in production when STRIPE_SECRET_KEY is missing
    if (process.env.NODE_ENV === "production") {
      return false;
    }
    // Local dev sandbox only
    return sessionId.startsWith("cs_test_");
  }

  const response = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    },
  );
  if (!response.ok) return false;
  const session = (await response.json()) as { payment_status?: string };
  return session.payment_status === "paid";
}

export function buildCryptoPaymentRequest(params: {
  method: "bitcoin" | "ethereum";
  orderCode: string;
  btcAmount: string;
  ethAmount: string;
}): CryptoPaymentRequest {
  if (params.method === "bitcoin") {
    const address =
      process.env.CRYPTO_BTC_ADDRESS ||
      "bc1qgitphotovault7x9k2m4n8q5r3t6v0w2y8z";
    const uri = `bitcoin:${address}?amount=${params.btcAmount}&label=${encodeURIComponent(`gitphoto ${params.orderCode}`)}`;
    return {
      method: "bitcoin",
      network: process.env.CRYPTO_BTC_ADDRESS
        ? "Bitcoin Mainnet (Bech32)"
        : "Bitcoin (BIP-21 · Modo prueba)",
      address,
      amount: params.btcAmount,
      uri,
    };
  }

  const address =
    process.env.CRYPTO_ETH_ADDRESS ||
    "0x71C7656EC7ab88b098defB751B7401B5f6d8976F";
  // Convert ETH string (up to 6 decimals) safely into wei hex for EIP-1193 wallets
  const ethFloat = Number(params.ethAmount);
  const weiBigInt = BigInt(Math.max(1, Math.round(ethFloat * 1e6))) * BigInt(1e12);
  const weiHex = `0x${weiBigInt.toString(16)}`;
  const uri = `ethereum:${address}?value=${weiBigInt.toString()}`;

  return {
    method: "ethereum",
    network: process.env.CRYPTO_ETH_ADDRESS
      ? "Ethereum Mainnet (ERC-20 / ETH)"
      : "Ethereum (EIP-681 · Modo prueba)",
    address,
    amount: params.ethAmount,
    uri,
    weiHex,
  };
}
