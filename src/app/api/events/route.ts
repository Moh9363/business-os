// POST /api/events — création d'un événement (owner uniquement).
// PUT /api/events — modification d'un événement (owner uniquement).
// Validation Zod, contrôle que l'événement appartient à l'entreprise
// résolue. Aucune déduction de stock produits ici.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { eventSchema } from "@/lib/validation";
import { resolveBusinessForUser } from "@/lib/data";

const updateSchema = eventSchema.extend({ id: z.string().uuid("Événement invalide.") });

async function requireOwner() {
  const resolved = await resolveBusinessForUser();
  if (!resolved || resolved.role !== "owner") return null;
  return resolved;
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : l'événement ne peut pas être créé." },
      { status: 503 },
    );
  }
  const resolved = await requireOwner();
  if (!resolved) {
    return NextResponse.json(
      { error: "Seul le patron peut créer un événement." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données d'événement invalides." },
      { status: 400 },
    );
  }
  const values = parsed.data;

  const supabase = createClient();
  const { data: event, error } = await supabase
    .from("events")
    .insert({
      business_id: resolved.business.id,
      title: values.title,
      description: values.description || null,
      event_date: values.event_date || null,
      location: values.location || null,
      banner_url: values.banner_url || null,
      ticket_types: values.ticket_types,
      is_active: values.is_active,
    })
    .select("id, title")
    .single();
  if (error || !event) {
    return NextResponse.json({ error: "Création de l'événement impossible." }, { status: 500 });
  }
  return NextResponse.json({ event }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : l'événement ne peut pas être modifié." },
      { status: 503 },
    );
  }
  const resolved = await requireOwner();
  if (!resolved) {
    return NextResponse.json(
      { error: "Seul le patron peut modifier un événement." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données d'événement invalides." },
      { status: 400 },
    );
  }
  const values = parsed.data;

  const supabase = createClient();
  const { data: event, error } = await supabase
    .from("events")
    .update({
      title: values.title,
      description: values.description || null,
      event_date: values.event_date || null,
      location: values.location || null,
      banner_url: values.banner_url || null,
      ticket_types: values.ticket_types,
      is_active: values.is_active,
    })
    .eq("id", values.id)
    .eq("business_id", resolved.business.id)
    .select("id, title")
    .single();
  if (error || !event) {
    return NextResponse.json({ error: "Modification de l'événement impossible." }, { status: 500 });
  }
  return NextResponse.json({ event }, { status: 200 });
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
