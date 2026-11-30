// /api/categories — CRUD des catégories d'une boutique (owner uniquement).
// Lecture via GET pour le tableau de bord ; les vitrines lisent les
// catégories via le service_role (colonnes publiques uniquement).

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { categorySchema } from "@/lib/validation";
import { resolveBusinessForUser } from "@/lib/data";

export const runtime = "edge";

async function requireOwner() {
  const resolved = await resolveBusinessForUser();
  if (!resolved) return { error: NextResponse.json({ error: "Vous devez être connecté." }, { status: 401 }) };
  if (resolved.role !== "owner") {
    return { error: NextResponse.json({ error: "Seul le propriétaire peut gérer les catégories." }, { status: 403 }) };
  }
  return { resolved };
}

export async function GET() {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 503 });
  const { resolved, error } = await requireOwner();
  if (error) return error;
  const supabase = createClient();
  const { data, error: selectError } = await supabase
    .from("categories")
    .select("id, business_id, name, sort_order")
    .eq("business_id", resolved!.business.id)
    .order("sort_order")
    .order("name");
  if (selectError) return NextResponse.json({ error: "Lecture des catégories impossible." }, { status: 500 });
  return NextResponse.json({ categories: data ?? [] });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 503 });
  const { resolved, error } = await requireOwner();
  if (error) return error;
  const body = await request.json().catch(() => null);
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  }
  const supabase = createClient();
  const { data, error: insertError } = await supabase
    .from("categories")
    .insert({
      business_id: resolved!.business.id,
      name: parsed.data.name,
      sort_order: parsed.data.sort_order ?? 0,
    })
    .select("id, business_id, name, sort_order")
    .single();
  if (insertError) {
    if ((insertError as { code?: string }).code === "23505") {
      return NextResponse.json({ error: "Cette catégorie existe déjà pour votre boutique." }, { status: 409 });
    }
    return NextResponse.json({ error: "Création de la catégorie impossible." }, { status: 500 });
  }
  return NextResponse.json({ category: data }, { status: 201 });
}

const deleteSchema = z.object({ id: z.string().uuid() });

export async function DELETE(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 503 });
  const { resolved, error } = await requireOwner();
  if (error) return error;
  const body = await request.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Catégorie invalide." }, { status: 400 });
  const supabase = createClient();
  const { error: deleteError } = await supabase
    .from("categories")
    .delete()
    .eq("id", parsed.data.id)
    .eq("business_id", resolved!.business.id);
  if (deleteError) return NextResponse.json({ error: "Suppression impossible." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
