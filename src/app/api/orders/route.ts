// POST /api/orders — création d'une commande depuis la vitrine publique.
// La vitrine n'a pas de session : on passe par le service_role, avec
// validation Zod, recomptage du total depuis les prix en base (prix de la
// variante quand elle est choisie), et contrôle du stock (produit et
// variante). La commande naît "pending" : le paiement est confirmé ensuite
// par le webhook Paystack vérifié ou par "Valider le paiement" (MoMo/cash).
// Le trigger SQL déduit le stock du produit uniquement au passage à "paid" ;
// le stock de variante est vérifié ici et reste indicatif ensuite.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceRoleClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createOrderSchema } from "@/lib/validation";
import { generateOrderNumber, cartTotal } from "@/lib/shop-helpers";
import { normalizeVariants } from "@/lib/data";

const bodySchema = createOrderSchema.extend({
  business_id: z.string().uuid("Entreprise invalide."),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : la commande ne peut pas être enregistrée." },
      { status: 503 },
    );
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
      { error: parsed.error.issues[0]?.message ?? "Données de commande invalides." },
      { status: 400 },
    );
  }
  const values = parsed.data;

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Configuration serveur manquante." },
      { status: 503 },
    );
  }

  const { data: business, error: businessError } = await supabase
    .from("businesses")
    .select("id, currency, is_suspended")
    .eq("id", values.business_id)
    .maybeSingle();
  if (businessError || !business) {
    return NextResponse.json({ error: "Boutique introuvable." }, { status: 404 });
  }
  if ((business as Record<string, unknown>).is_suspended === true) {
    return NextResponse.json({ error: "Cette boutique est suspendue." }, { status: 403 });
  }

  const productIds = values.items
    .map((item) => item.product_id)
    .filter((id): id is string => id !== null);
  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, name, price, stock_quantity, is_active, variants")
    .eq("business_id", values.business_id)
    .in("id", productIds);
  if (productsError) {
    return NextResponse.json({ error: "Lecture des produits impossible." }, { status: 500 });
  }

  // Recomptage serveur : le total vient des prix en base, jamais du client.
  const byId = new Map((products ?? []).map((p) => [String((p as Record<string, unknown>).id), p as Record<string, unknown>]));
  const serverItems: { product_id: string | null; name: string; variant_name: string | null; quantity: number; unit_price: number; unit_cost_price: null }[] = [];
  for (const item of values.items) {
    if (!item.product_id) {
      return NextResponse.json({ error: "Chaque article doit correspondre à un produit du catalogue." }, { status: 400 });
    }
    const product = byId.get(item.product_id);
    if (!product || product.is_active === false) {
      return NextResponse.json({ error: `Produit indisponible : ${item.name}.` }, { status: 400 });
    }
    if (Number(product.stock_quantity) < item.quantity) {
      return NextResponse.json(
        { error: `Stock insuffisant pour ${product.name as string} (reste ${Number(product.stock_quantity)}).` },
        { status: 409 },
      );
    }
    let unitPrice = Number(product.price);
    let variantName: string | null = null;
    if (item.variant_name) {
      const variant = normalizeVariants(product.variants).find((v) => v.name === item.variant_name);
      if (!variant) {
        return NextResponse.json({ error: `Variante indisponible : ${item.variant_name}.` }, { status: 400 });
      }
      if (variant.stock_quantity < item.quantity) {
        return NextResponse.json(
          { error: `Stock insuffisant pour la variante ${variant.name} (reste ${variant.stock_quantity}).` },
          { status: 409 },
        );
      }
      unitPrice = variant.price;
      variantName = variant.name;
    }
    serverItems.push({
      product_id: item.product_id,
      name: String(product.name),
      variant_name: variantName,
      quantity: item.quantity,
      unit_price: unitPrice,
      unit_cost_price: null,
    });
  }
  const total = cartTotal(serverItems);

  const orderNumber = generateOrderNumber();
  const { data: order, error: insertError } = await supabase
    .from("orders")
    .insert({
      business_id: values.business_id,
      order_number: orderNumber,
      source: "shop",
      customer_name: values.customer_name,
      customer_phone: values.customer_phone,
      delivery_location: values.delivery_location || null,
      customer_gps: values.customer_gps ?? null,
      items: serverItems,
      total_amount: total,
      payment_method: values.payment_method,
      payment_status: "pending",
    })
    .select("id, order_number, total_amount, payment_method, payment_status, created_at")
    .single();

  if (insertError || !order) {
    return NextResponse.json({ error: "Enregistrement de la commande impossible." }, { status: 500 });
  }

  return NextResponse.json(
    {
      order,
      note:
        "Commande enregistrée en attente de validation du paiement. Le stock sera déduit uniquement quand le paiement passera à « payé ».",
    },
    { status: 201 },
  );
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
