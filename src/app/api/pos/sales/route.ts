// POST /api/pos/sales — vente encaissée à la caisse (owner ou cashier).
// Authentification + rôle via Supabase (cookies, RLS). Le scanner ne peut
// pas vendre. Les ventes cash/MoMo/carte sont insérées "paid" : le trigger
// SQL déduit le stock. Les ventes à crédit sont insérées "pending" avec
// due_date. Le prix d'achat est figé dans items (unit_cost_price) côté
// serveur uniquement et n'est jamais renvoyé au caissier.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { posSaleSchema } from "@/lib/validation";
import { cartTotal } from "@/lib/shop-helpers";

const businessIdSchema = z.object({
  business_id: z.string().uuid("Entreprise invalide."),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : la vente ne peut pas être enregistrée." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  // Validation en deux temps : la vente (avec la règle crédit -> due_date)
  // puis l'identifiant d'entreprise. posSaleSchema est un ZodEffects
  // (superRefine) et ne peut pas être étendu directement.
  const parsed = posSaleSchema.safeParse(body);
  const parsedBusiness = businessIdSchema.safeParse(body);
  if (!parsed.success || !parsedBusiness.success) {
    const message =
      parsed.success === false
        ? parsed.error.issues[0]?.message
        : parsedBusiness.success === false
          ? parsedBusiness.error.issues[0]?.message
          : undefined;
    return NextResponse.json(
      { error: message ?? "Données de vente invalides." },
      { status: 400 },
    );
  }
  const values = { ...parsed.data, business_id: parsedBusiness.data.business_id };

  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) {
    return NextResponse.json({ error: "Vous devez être connecté pour utiliser la caisse." }, { status: 401 });
  }

  // Résolution du rôle : owner de l'entreprise, sinon membre staff.
  const { data: owned } = await supabase
    .from("businesses")
    .select("id")
    .eq("id", values.business_id)
    .eq("owner_id", user.id)
    .maybeSingle();
  let role: string | null = owned ? "owner" : null;
  if (!role) {
    const { data: staff } = await supabase
      .from("business_staff")
      .select("role")
      .eq("business_id", values.business_id)
      .eq("user_id", user.id)
      .maybeSingle();
    role = (staff as Record<string, unknown> | null)?.role as string | null;
  }
  if (role !== "owner" && role !== "cashier") {
    return NextResponse.json({ error: "Rôle insuffisant pour encaisser une vente." }, { status: 403 });
  }

  const productIds = values.items
    .map((item) => item.product_id)
    .filter((id): id is string => id !== null);
  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("id, name, price, cost_price, stock_quantity, is_active")
    .eq("business_id", values.business_id)
    .in("id", productIds);
  if (productsError) {
    return NextResponse.json({ error: "Lecture des produits impossible." }, { status: 500 });
  }

  const productRows = (products ?? []) as unknown as Record<string, unknown>[];
  const byId = new Map(productRows.map((p) => [String(p.id), p]));
  const serverItems: { product_id: string | null; name: string; quantity: number; unit_price: number; unit_cost_price: number | null }[] = [];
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
    serverItems.push({
      product_id: item.product_id,
      name: String(product.name),
      quantity: item.quantity,
      unit_price: Number(product.price),
      unit_cost_price: product.cost_price == null ? null : Number(product.cost_price),
    });
  }
  const total = cartTotal(serverItems);
  const orderNumber = `POS-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const isCredit = values.payment_method === "credit";

  const { data: order, error: insertError } = await supabase
    .from("orders")
    .insert({
      business_id: values.business_id,
      order_number: orderNumber,
      source: "pos",
      cashier_id: user.id,
      customer_name: values.customer_name,
      customer_phone: values.customer_phone,
      delivery_location: values.delivery_location || null,
      customer_gps: values.customer_gps ?? null,
      items: serverItems,
      total_amount: total,
      payment_method: values.payment_method,
      payment_status: isCredit ? "pending" : "paid",
      due_date: isCredit ? values.due_date ?? null : null,
    })
    .select("id, order_number, total_amount, payment_method, payment_status, due_date, created_at")
    .single();

  if (insertError || !order) {
    return NextResponse.json({ error: "Enregistrement de la vente impossible." }, { status: 500 });
  }

  return NextResponse.json({ order }, { status: 201 });
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
