// POST /api/payments/initialize — paiement en ligne Paystack (BYOG).
// Pour une commande "pending" existante d'une boutique configurée en
// Paystack : déchiffre la clé du marchand côté serveur, initialise la
// transaction Paystack, enregistre la référence sur la commande et
// renvoie authorization_url. La vitrine redirige l'acheteur vers Paystack.
// Le paiement n'est confirmé que par le webhook vérifié (ou une
// vérification serveur) : jamais sur la foi du retour navigateur.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceRoleClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getDecryptedMerchantSecret } from "@/lib/payments/merchant-secret";
import { initializePaystackTransaction } from "@/lib/payments/paystack";

export const runtime = "edge";

const bodySchema = z.object({
  order_id: z.string().uuid("Commande invalide."),
  email: z.string().trim().email("Une adresse e-mail valide est requise pour le paiement en ligne Paystack."),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 503 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 },
    );
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Configuration serveur manquante." },
      { status: 503 },
    );
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, business_id, order_number, total_amount, payment_status, payment_reference")
    .eq("id", parsed.data.order_id)
    .maybeSingle();
  if (!order) {
    return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });
  }
  const orderRow = order as Record<string, unknown>;
  if (orderRow.payment_status === "paid") {
    return NextResponse.json({ error: "Cette commande est déjà payée." }, { status: 409 });
  }
  const { data: business } = await supabase
    .from("businesses")
    .select("id, slug, currency, is_suspended")
    .eq("id", orderRow.business_id)
    .maybeSingle();
  if (!business || (business as Record<string, unknown>).is_suspended === true) {
    return NextResponse.json({ error: "Boutique introuvable." }, { status: 404 });
  }
  const businessRow = business as Record<string, unknown>;

  const merchant = await getDecryptedMerchantSecret(String(orderRow.business_id));
  if (!merchant || merchant.provider !== "paystack") {
    return NextResponse.json(
      { error: "Cette boutique n'est pas configurée pour le paiement en ligne Paystack. Payez en espèces ou par Mobile Money direct." },
      { status: 400 },
    );
  }

  const reference = `CMD-${String(orderRow.order_number)}-${Date.now().toString(36).toUpperCase()}`;
  const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN ?? "localhost:3000";
  const callbackUrl = `https://${appDomain}/shop/${encodeURIComponent(String(businessRow.slug))}?commande=${encodeURIComponent(String(orderRow.order_number))}&paiement=paystack`;

  let initialized;
  try {
    initialized = await initializePaystackTransaction({
      secretKey: merchant.secret,
      email: parsed.data.email,
      amount: Number(orderRow.total_amount),
      currency: String(businessRow.currency ?? "GHS"),
      reference,
      callbackUrl,
      metadata: {
        order_id: String(orderRow.id),
        business_id: String(orderRow.business_id),
        order_number: String(orderRow.order_number),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Initialisation Paystack impossible." },
      { status: 502 },
    );
  }

  // La référence est enregistrée avant la redirection : le webhook
  // ne marquera payée qu'une commande portant cette référence.
  await supabase
    .from("orders")
    .update({ payment_reference: initialized.reference })
    .eq("id", orderRow.id)
    .eq("business_id", orderRow.business_id);

  return NextResponse.json({ authorization_url: initialized.authorization_url, reference: initialized.reference });
}
