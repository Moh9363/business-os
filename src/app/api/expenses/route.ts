// POST /api/expenses — dépense de caisse (owner ou cashier, RLS).
// Les dépenses du jour entrent dans le bénéfice net réel.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { expenseSchema } from "@/lib/validation";

const bodySchema = expenseSchema.extend({
  business_id: z.string().uuid("Entreprise invalide."),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : la dépense ne peut pas être enregistrée." },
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
      { error: parsed.error.issues[0]?.message ?? "Données de dépense invalides." },
      { status: 400 },
    );
  }
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return NextResponse.json({ error: "Vous devez être connecté pour enregistrer une dépense." }, { status: 401 });
  }
  const { data: expense, error } = await supabase
    .from("expenses")
    .insert({
      business_id: parsed.data.business_id,
      recorded_by: userData.user.id,
      title: parsed.data.title,
      amount: parsed.data.amount,
    })
    .select("id, title, amount, created_at")
    .single();
  if (error || !expense) {
    return NextResponse.json({ error: "Enregistrement de la dépense impossible." }, { status: 500 });
  }
  return NextResponse.json({ expense }, { status: 201 });
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
