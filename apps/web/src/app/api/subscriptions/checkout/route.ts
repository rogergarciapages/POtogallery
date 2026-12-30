import {
  PLAN_CATALOG,
  isBillingIntervalAllowedForPlan,
  parseSubscriptionCheckoutRequest,
  type SubscriptionCheckoutRequest,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import { createPlanSubscriptionCheckoutSession } from "@/lib/payments/stripe-billing";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  let body: SubscriptionCheckoutRequest;
  try {
    body = parseSubscriptionCheckoutRequest(await request.json());
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Parámetros de plan o ciclo de facturación inválidos.",
      },
      { status: 400 },
    );
  }

  // Server-side guard against allowedBillingIntervals (e.g. rejects month for archive)
  if (!isBillingIntervalAllowedForPlan(body.planId, body.billingInterval)) {
    return NextResponse.json(
      {
        error:
          body.planId === "archive" && body.billingInterval === "month"
            ? "El plan Archivo solo admite pago anual (34,80 €/año) para evitar 12 comisiones fijas de 0,25 €."
            : `El ciclo "${body.billingInterval}" no está permitido para el plan "${body.planId}".`,
      },
      { status: 400 },
    );
  }

  if (body.planId === "free") {
    return NextResponse.json({
      plan: PLAN_CATALOG.free,
      billingInterval: "none",
      stripe: null,
      message: "El plan Gratis (1 GB, 1 viaje, 5 GB CDN) no requiere pago.",
    });
  }

  const origin = new URL(request.url).origin;
  try {
    const session = await createPlanSubscriptionCheckoutSession({
      planId: body.planId,
      billingInterval: body.billingInterval,
      userId: user.id,
      customerEmail: user.email ?? null,
      origin,
    });

    return NextResponse.json({
      plan: PLAN_CATALOG[body.planId],
      billingInterval: body.billingInterval,
      stripe: session,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "No se pudo crear la sesión de suscripción en Stripe.",
      },
      { status: 502 },
    );
  }
}
