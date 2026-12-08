import Stripe from "stripe";
import { NextResponse, type NextRequest } from "next/server";
import { getAdminSupabase } from "@/lib/supabase-admin";

let stripe: Stripe | null = null;
function getStripe(): Stripe {
  if (stripe) return stripe;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY n'est pas définie.");
  stripe = new Stripe(key);
  return stripe;
}

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "STRIPE_WEBHOOK_SECRET manquante" }, { status: 500 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Signature Stripe absente" }, { status: 400 });
  }

  // Le corps brut est indispensable pour vérifier la signature.
  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, signature, secret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Signature invalide";
    return NextResponse.json({ error: `Webhook Error: ${message}` }, { status: 400 });
  }

  if (
    event.type !== "checkout.session.completed" &&
    event.type !== "checkout.session.async_payment_succeeded"
  ) {
    return NextResponse.json({ received: true, ignored: event.type });
  }

  const session = event.data.object as Stripe.Checkout.Session;

  // Paiements différés (SEPA…) : on attend async_payment_succeeded.
  if (event.type === "checkout.session.completed" && session.payment_status !== "paid") {
    return NextResponse.json({ received: true, pending: true });
  }

  const amountCents = session.amount_total ?? 0;
  if (amountCents <= 0) {
    return NextResponse.json({ received: true, skipped: "amount_total nul" });
  }

  const donorName = session.customer_details?.name?.trim() || null;

  const { error } = await getAdminSupabase()
    .from("donations")
    .upsert(
      {
        stripe_event_id: event.id,
        donor_name: donorName,
        amount_cents: amountCents,
        source: "stripe",
      },
      { onConflict: "stripe_event_id", ignoreDuplicates: true },
    );

  if (error) {
    console.error("[stripe-webhook] insertion Supabase échouée", error);
    // 500 => Stripe réessaiera ; l'idempotence empêche tout double comptage.
    return NextResponse.json({ error: "Insertion impossible" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
