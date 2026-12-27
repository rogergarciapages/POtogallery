import {
  FREE_ACCOUNT_STORAGE_CAP_BYTES,
  parsePremiumManageRequest,
  type PremiumManageRequest,
} from "@potoalbum/album-schema";
import { NextResponse } from "next/server";
import {
  extractSubscriptionState,
  type ProfileRow,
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

  let body: PremiumManageRequest;
  try {
    body = parsePremiumManageRequest(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Acción de gestión Premium inválida." },
      { status: 400 },
    );
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (body.action === "deactivate") {
    const { data, error } = await supabase
      .from("profiles")
      .update({
        subscription_tier: "free",
        ad_free_enabled: false,
        premium_billing_cycle: null,
        premium_renews_at: null,
        account_storage_cap_bytes: FREE_ACCOUNT_STORAGE_CAP_BYTES,
        updated_at: nowIso,
      })
      .eq("id", user.id)
      .select(
        "subscription_tier, ad_free_enabled, premium_billing_cycle, premium_activated_at, premium_renews_at, account_storage_cap_bytes",
      )
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      subscription: extractSubscriptionState(data as ProfileRow),
    });
  }

  // Switch billing cycle while keeping Premium active
  const nextCycle = body.billingCycle === "annual" ? "annual" : "monthly";
  const nextRenewsAt = new Date(
    nowMs + (nextCycle === "annual" ? 365 : 30) * 24 * 60 * 60 * 1000,
  ).toISOString();

  const { data, error } = await supabase
    .from("profiles")
    .update({
      premium_billing_cycle: nextCycle,
      premium_renews_at: nextRenewsAt,
      updated_at: nowIso,
    })
    .eq("id", user.id)
    .select(
      "subscription_tier, ad_free_enabled, premium_billing_cycle, premium_activated_at, premium_renews_at, account_storage_cap_bytes",
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    subscription: extractSubscriptionState(data as ProfileRow),
  });
}
