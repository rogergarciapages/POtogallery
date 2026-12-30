import {
  MARKETPLACE_MIN_PRICE_EUR,
  parseMarketplaceConnectCheckoutRequest,
  type MarketplaceConnectCheckoutRequest,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import { createMarketplaceConnectDirectChargeSession } from "@/lib/payments/stripe-billing";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  let body: MarketplaceConnectCheckoutRequest;
  try {
    body = parseMarketplaceConnectCheckoutRequest(await request.json());
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : `Importe o datos inválidos. El precio mínimo del marketplace es ${MARKETPLACE_MIN_PRICE_EUR} €.`,
      },
      { status: 400 },
    );
  }

  const origin = new URL(request.url).origin;

  try {
    const session = await createMarketplaceConnectDirectChargeSession({
      productTitle: body.productTitle,
      amountEur: body.amountEur,
      sellerPlanId: body.sellerPlanId,
      connectedAccountId: body.connectedAccountId,
      orderId: body.orderId,
      origin,
    });

    return NextResponse.json({
      stripe: session,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "No se pudo iniciar el cobro directo de Stripe Connect.",
      },
      { status: 502 },
    );
  }
}
