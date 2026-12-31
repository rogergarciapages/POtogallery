import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const revokedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from("git_access_tokens")
    .update({ revoked_at: revokedAt })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, revoked_at")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json(
      { error: "Token no encontrado." },
      { status: 404 },
    );
  }

  return NextResponse.json({ revoked: true, id: data.id, revokedAt });
}
