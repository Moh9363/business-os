// Webhook dédié à UN marchand (BYOG) : /api/webhooks/merchant/[business_id]
// Paystack UNIQUEMENT, avec vérification HMAC-SHA512 de la signature sur
// le corps brut (Web Crypto), à partir de la clé secrète du marchand
// déchiffrée côté serveur (AES-GCM) — jamais renvoyée, jamais journalisée.
// Idempotence : une commande déjà "paid" n'est jamais re-marquée.
// Seuls les événements charge.success dont la référence correspond à une
// commande existante, après vérification serveur-à-serveur auprès de
// Paystack, ont un effet. Stripe / Flutterwave n'ont pas d'adaptateur :
// leurs événements sont accusés sans effet, et aucune commande n'est
// marquée payée sans vérification.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { getDecryptedMerchantSecret } from "@/lib/payments/merchant-secret";
import { verifyPaystackTransaction } from "@/lib/payments/paystack";


function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function verifyPaystackSignature(secret: string, rawBody: string, signatureHex: string): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-512" },
      false,
      ["verify"],
    );
    const signature = hexToBytes(signatureHex);
    return await crypto.subtle.verify("HMAC", key, signature as BufferSource, new TextEncoder().encode(rawBody));
  } catch {
    return false;
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ business_id: string }> },
) {
  const { business_id: rawBusinessId } = await params;
  const businessId = z.string().uuid().safeParse(rawBusinessId);
  if (!businessId.success) {
    return NextResponse.json({ error: "business_id invalide." }, { status: 400 });
  }

  const rawBody = await request.text();
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody) as unknown;
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const event = (payload as Record<string, unknown>)?.event as string | undefined;
  const data = (payload as Record<string, unknown>)?.data as Record<string, unknown> | undefined;
  const reference = data?.reference as string | undefined;

  if (event !== "charge.success" || !reference) {
    return NextResponse.json({ received: true, action: "ignored" });
  }

  const merchant = await getDecryptedMerchantSecret(businessId.data);
  if (!merchant || merchant.provider !== "paystack") {
    // Aucune vérification possible : on n'agit jamais sur la foi de
    // l'appel seul.
    return NextResponse.json({ received: true, action: "ignored_no_paystack" });
  }

  const signature = request.headers.get("x-paystack-signature") ?? "";
  const signatureOk = await verifyPaystackSignature(merchant.secret, rawBody, signature);
  if (!signatureOk) {
    return NextResponse.json({ error: "Signature Paystack invalide." }, { status: 401 });
  }

  // Vérification serveur-à-serveur avant tout effet en base.
  let verified;
  try {
    verified = await verifyPaystackTransaction(merchant.secret, reference);
  } catch {
    return NextResponse.json({ error: "Vérification Paystack impossible." }, { status: 502 });
  }
  if (verified.status !== "success") {
    return NextResponse.json({ received: true, action: "ignored_not_success" });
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

  // Marquer payée uniquement si la commande porte cette référence et
  // n'est pas déjà payée : le trigger SQL déduit alors le stock.
  const { data: updated, error } = await supabase
    .from("orders")
    .update({ payment_status: "paid", payment_reference: reference })
    .eq("business_id", businessId.data)
    .eq("payment_reference", reference)
    .neq("payment_status", "paid")
    .select("id");
  if (error) {
    return NextResponse.json({ error: "Mise à jour de la commande impossible." }, { status: 500 });
  }
  if (!updated || updated.length === 0) {
    return NextResponse.json({ received: true, action: "ignored_unknown_or_already_paid" });
  }
  return NextResponse.json({ received: true, action: "order_marked_paid" });
}
