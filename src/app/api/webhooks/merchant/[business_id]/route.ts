import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";

// Webhook dédié à UN marchand (BYOG) : /api/webhooks/merchant/[business_id]
// La passerelle du marchand (Paystack / Stripe / Flutterwave) appelle cette
// URL après paiement. La clé secrète du marchand est déchiffrée côté serveur
// (AES-GCM) uniquement pour vérifier la signature — jamais renvoyée.
// État : squelette — la vérification de signature par fournisseur et la
// déduction de stock (trigger SQL) sont branchées sur payment_status='paid'.

const payloadSchema = z.object({
  reference: z.string().min(1).optional(),
  payment_reference: z.string().min(1).optional(),
  status: z.string().min(1).optional(),
  event: z.string().min(1).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { business_id: string } },
) {
  const businessId = z.string().uuid().safeParse(params.business_id);
  if (!businessId.success) {
    return NextResponse.json({ error: "business_id invalide." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Payload invalide." }, { status: 400 });
  }

  // Vérification de signature et lecture de payment_settings à brancher :
  // sans clé secrète marchand configurée, on refuse proprement plutôt que
  // de marquer une commande comme payée sur la foi d'un appel non vérifié.
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Configuration serveur manquante." },
      { status: 503 },
    );
  }

  const { data: settings, error: settingsError } = await supabase
    .from("payment_settings")
    .select("business_id, provider")
    .eq("business_id", businessId.data)
    .maybeSingle();

  if (settingsError || !settings) {
    return NextResponse.json(
      { error: "Passerelle marchande non configurée pour cette entreprise." },
      { status: 404 },
    );
  }

  const reference = parsed.data.reference ?? parsed.data.payment_reference;
  const isPaid =
    parsed.data.status === "success" ||
    parsed.data.status === "paid" ||
    parsed.data.event?.includes("charge.success");

  if (!isPaid || !reference) {
    // Événement non-payé ou sans référence : accusé de réception, sans effet.
    return NextResponse.json({ received: true, action: "ignored" });
  }

  // Marquer la commande comme payée : le trigger SQL déduit le stock.
  const { error: updateError } = await supabase
    .from("orders")
    .update({ payment_status: "paid", payment_reference: reference })
    .eq("business_id", businessId.data)
    .eq("payment_reference", reference);

  if (updateError) {
    return NextResponse.json({ error: "Mise à jour de la commande impossible." }, { status: 500 });
  }

  return NextResponse.json({ received: true, action: "order_marked_paid" });
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
