import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getAdminSupabase } from "@/lib/supabase-admin";

const unauthorized = () => NextResponse.json({ error: "Non autorisé" }, { status: 401 });

export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) return unauthorized();

  const supabase = getAdminSupabase();
  const [list, total] = await Promise.all([
    supabase
      .from("donations")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.rpc("donations_total"),
  ]);

  if (list.error) return NextResponse.json({ error: list.error.message }, { status: 500 });
  if (total.error) return NextResponse.json({ error: total.error.message }, { status: 500 });

  return NextResponse.json({ donations: list.data, totalCents: Number(total.data ?? 0) });
}

export async function POST(req: NextRequest) {
  if (!isAdminRequest(req)) return unauthorized();

  let body: { amountCents?: unknown; donorName?: unknown; source?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  const amountCents = Number(body.amountCents);
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > 100_000_000) {
    return NextResponse.json({ error: "Montant invalide" }, { status: 400 });
  }

  const source = body.source === "test" ? "test" : "manual";
  const donorName =
    typeof body.donorName === "string" && body.donorName.trim()
      ? body.donorName.trim().slice(0, 80)
      : null;

  const { data, error } = await getAdminSupabase()
    .from("donations")
    .insert({ amount_cents: amountCents, donor_name: donorName, source })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ donation: data });
}

export async function DELETE(req: NextRequest) {
  if (!isAdminRequest(req)) return unauthorized();

  const supabase = getAdminSupabase();
  const id = req.nextUrl.searchParams.get("id");
  const all = req.nextUrl.searchParams.get("all") === "true";

  if (id) {
    const { error } = await supabase.from("donations").delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: id });
  }

  if (all) {
    // PostgREST exige un filtre sur DELETE : on cible toutes les lignes.
    const { error } = await supabase
      .from("donations")
      .delete()
      .not("id", "is", null);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: "all" });
  }

  return NextResponse.json({ error: "Paramètre id ou all requis" }, { status: 400 });
}
