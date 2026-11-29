// POST /api/tickets — achat de billet(s) depuis la page publique d'un événement.
// Page sans session : service_role, validation Zod, prix et quantité
// contrôlés côté serveur depuis ticket_types en base (jamais depuis le
// client seul). Chaque billet reçoit un qr_token unique imprévisible
// (crypto.randomUUID). Aucune déduction de stock produits.
// Le paiement effectif dépend du mode configuré par le marchand : la
// passerelle (Paystack/Stripe/Flutterwave) reste à brancher, MoMo Direct /
// Cash attend la validation du marchand. Les billets sont créés avec le
// montant payé déclaré ; la réponse l'indique clairement.

import { NextResponse, type NextRequest } from "next/server";
import { createServiceRoleClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { ticketPurchaseSchema } from "@/lib/validation";
import { toNumber, type TicketType } from "@/lib/types";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : le billet ne peut pas être créé." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = ticketPurchaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données de billet invalides." },
      { status: 400 },
    );
  }
  const values = parsed.data;
  const quantity = values.quantity ?? 1;

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Configuration serveur manquante." },
      { status: 503 },
    );
  }

  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select("id, business_id, title, ticket_types, is_active")
    .eq("id", values.event_id)
    .maybeSingle();
  if (eventError || !eventRow) {
    return NextResponse.json({ error: "Événement introuvable." }, { status: 404 });
  }
  if (eventRow.is_active === false) {
    return NextResponse.json({ error: "Cet événement n'est plus disponible." }, { status: 400 });
  }
  const event = eventRow as Record<string, unknown>;
  const ticketTypes = (Array.isArray(event.ticket_types) ? event.ticket_types : []) as Record<string, unknown>[];
  const ticketType = ticketTypes.find((t) => String(t.name) === values.ticket_type) as
    | Record<string, unknown>
    | undefined;
  if (!ticketType) {
    return NextResponse.json({ error: "Catégorie de billet inconnue pour cet événement." }, { status: 400 });
  }
  const typePrice = toNumber(ticketType.price);
  const typeQuantity = ticketType.quantity == null ? null : toNumber(ticketType.quantity);
  const typeDef: TicketType = {
    name: String(ticketType.name),
    price: typePrice,
    quantity: typeQuantity,
  };

  // Prix : montant libre (0) = montant choisi par l'acheteur (>= 0) ;
  // sinon le montant payé doit couvrir au moins le prix de la catégorie.
  if (typeDef.price > 0 && values.amount_paid < typeDef.price * quantity) {
    return NextResponse.json(
      { error: `Le montant doit être au moins ${typeDef.price * quantity} pour ${quantity} billet(s) ${typeDef.name}.` },
      { status: 400 },
    );
  }

  // Quantité : si la catégorie est limitée, on compte les billets déjà vendus.
  if (typeDef.quantity != null) {
    const { count, error: countError } = await supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("event_id", values.event_id)
      .eq("ticket_type", values.ticket_type);
    if (countError) {
      return NextResponse.json({ error: "Vérification des places impossible." }, { status: 500 });
    }
    if ((count ?? 0) + quantity > typeDef.quantity) {
      return NextResponse.json(
        { error: `Plus assez de billets ${typeDef.name} disponibles (reste ${Math.max(0, typeDef.quantity - (count ?? 0))}).` },
        { status: 409 },
      );
    }
  }

  const paymentSettings = await supabase
    .from("payment_settings")
    .select("provider, momo_number, momo_name, momo_network")
    .eq("business_id", String(event.business_id))
    .maybeSingle();
  const settings = (paymentSettings.data ?? null) as Record<string, unknown> | null;
  const provider = (settings?.provider as string | null) ?? null;
  const isGateway = provider === "paystack" || provider === "stripe" || provider === "flutterwave";

  const rows = Array.from({ length: quantity }, () => ({
    event_id: values.event_id,
    business_id: String(event.business_id),
    buyer_name: values.buyer_name,
    buyer_phone: values.buyer_phone,
    ticket_type: values.ticket_type,
    amount_paid: quantity > 1 ? values.amount_paid / quantity : values.amount_paid,
    qr_token: crypto.randomUUID(),
  }));

  const { data: tickets, error: insertError } = await supabase
    .from("tickets")
    .insert(rows)
    .select("id, ticket_type, amount_paid, qr_token, created_at");
  if (insertError || !tickets) {
    return NextResponse.json({ error: "Création du billet impossible." }, { status: 500 });
  }

  const note = isGateway
    ? "Billet(s) créé(s). Le paiement via la passerelle du marchand reste à brancher : le marchand doit confirmer l'encaissement avant l'entrée."
    : settings?.momo_number
      ? "Billet(s) créé(s). Paiement Mobile Money / cash : suivez les instructions affichées et faites valider le paiement par le marchand avant l'entrée."
      : "Billet(s) créé(s). Aucun moyen de paiement n'est encore configuré par le marchand : contactez-le pour confirmer votre paiement avant l'entrée.";

  return NextResponse.json(
    {
      tickets: (tickets as Record<string, unknown>[]).map((t) => ({
        id: String(t.id),
        ticket_type: String(t.ticket_type),
        amount_paid: toNumber(t.amount_paid),
        qr_token: String(t.qr_token),
        ticket_url: `/tickets/${String(t.qr_token)}`,
      })),
      event_title: String(event.title),
      note,
      momo: settings
        ? {
            number: (settings.momo_number as string | null) ?? null,
            name: (settings.momo_name as string | null) ?? null,
            network: (settings.momo_network as string | null) ?? null,
          }
        : null,
    },
    { status: 201 },
  );
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
