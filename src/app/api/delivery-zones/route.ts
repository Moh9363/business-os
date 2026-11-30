// /api/delivery-zones — CRUD des zones de livraison d'une boutique
// (owner uniquement). Aucune intégration transporteur : le vendeur
// définit ses zones, ses frais et le retrait sur place, et gère
// lui-même ses livraisons.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { deliveryZoneSchema } from "@/lib/validation";
import { resolveBusinessForUser } from "@/lib/data";

export const runtime = "edge";

async function requireOwner() {
  const resolved = await resolveBusinessForUser();
  if (!resolved) return { error: NextResponse.json({ error: "Vous devez être connecté." }, { status: 401 }) };
  if (resolved.role !== "owner") {
    return { error: NextResponse.json({ error: "Seul le propriétaire peut gérer les zones de livraison." }, { status: 403 }) };
  }
  return { resolved };
}

export async function GET() {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 503 });
  const { resolved, error } = await requireOwner();
  if (error) return error;
  const supabase = createClient();
  const { data, error: selectError } = await supabase
    .from("delivery_zones")
    .select("id, business_id, name, fee, min_order, estimated_days, pickup, is_active")
    .eq("business_id", resolved!.business.id)
    .order("name");
  if (selectError) return NextResponse.json({ error: "Lecture des zones impossible." }, { status: 500 });
  return NextResponse.json({ zones: data ?? [] });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 503 });
  const { resolved, error } = await requireOwner();
  if (error) return error;
  const body = await request.json().catch(() => null);
  const parsed = deliveryZoneSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  }
  const supabase = createClient();
  const { data, error: insertError } = await supabase
    .from("delivery_zones")
    .insert({
      business_id: resolved!.business.id,
      name: parsed.data.name,
      fee: parsed.data.fee,
      min_order: parsed.data.min_order ?? 0,
      estimated_days: parsed.data.estimated_days || null,
      pickup: parsed.data.pickup ?? false,
      is_active: parsed.data.is_active ?? true,
    })
    .select("id, business_id, name, fee, min_order, estimated_days, pickup, is_active")
    .single();
  if (insertError) return NextResponse.json({ error: "Création de la zone impossible." }, { status: 500 });
  return NextResponse.json({ zone: data }, { status: 201 });
}

const idSchema = z.object({ id: z.string().uuid() });

export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 503 });
  const { resolved, error } = await requireOwner();
  if (error) return error;
  const body = await request.json().catch(() => null);
  const parsed = idSchema.merge(deliveryZoneSchema.partial()).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  }
  const { id, ...updates } = parsed.data;
  const supabase = createClient();
  const { data, error: updateError } = await supabase
    .from("delivery_zones")
    .update(updates)
    .eq("id", id)
    .eq("business_id", resolved!.business.id)
    .select("id, business_id, name, fee, min_order, estimated_days, pickup, is_active")
    .single();
  if (updateError) return NextResponse.json({ error: "Modification impossible." }, { status: 500 });
  return NextResponse.json({ zone: data });
}

export async function DELETE(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 503 });
  const { resolved, error } = await requireOwner();
  if (error) return error;
  const body = await request.json().catch(() => null);
  const parsed = idSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Zone invalide." }, { status: 400 });
  const supabase = createClient();
  const { error: deleteError } = await supabase
    .from("delivery_zones")
    .delete()
    .eq("id", parsed.data.id)
    .eq("business_id", resolved!.business.id);
  if (deleteError) return NextResponse.json({ error: "Suppression impossible." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
