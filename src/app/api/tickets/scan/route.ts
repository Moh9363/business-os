// POST /api/tickets/scan — vérification d'un billet à l'entrée.
// La validation est TOUJOURS serveur : le client ne décide jamais seul.
// Rôles autorisés : owner ou scanner uniquement (le caissier ne scanne pas).
// - Billet valide jamais scanné : marquage is_scanned=true, scanned_at,
//   scanned_by (mise à jour conditionnelle is_scanned=false pour éviter
//   un double marquage concurrent) -> écran vert.
// - Déjà scanné : écran rouge avec l'heure du premier scan.
// - Introuvable : écran rouge, billet invalide.

import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { ticketScanSchema } from "@/lib/validation";
import { resolveBusinessForUser } from "@/lib/data";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : le billet ne peut pas être vérifié." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = ticketScanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Code de billet invalide." },
      { status: 400 },
    );
  }
  const values = parsed.data;

  const resolved = await resolveBusinessForUser();
  if (!resolved || resolved.business.id !== values.business_id) {
    return NextResponse.json({ error: "Entreprise introuvable pour ce compte." }, { status: 403 });
  }
  if (resolved.role !== "owner" && resolved.role !== "scanner") {
    return NextResponse.json(
      { error: "Seuls le patron et le rôle scanner peuvent scanner les billets." },
      { status: 403 },
    );
  }

  const supabase = createClient();
  const { data: ticket, error } = await supabase
    .from("tickets")
    .select("id, event_id, buyer_name, buyer_phone, ticket_type, amount_paid, qr_token, is_scanned, scanned_at, created_at")
    .eq("business_id", values.business_id)
    .eq("qr_token", values.qr_token)
    .maybeSingle();
  if (error || !ticket) {
    return NextResponse.json(
      { status: "invalid", ticket: null, message: "Billet invalide : ce code ne correspond à aucun billet de cette entreprise." },
      { status: 200 },
    );
  }
  const row = ticket as Record<string, unknown>;
  if (row.is_scanned === true) {
    return NextResponse.json(
      {
        status: "already_scanned",
        ticket: {
          buyer_name: String(row.buyer_name),
          ticket_type: String(row.ticket_type),
          amount_paid: Number(row.amount_paid),
          scanned_at: row.scanned_at as string | null,
        },
        message: "Billet déjà scanné.",
      },
      { status: 200 },
    );
  }

  // Marquage conditionnel : seule une ligne encore non scannée est mise à jour.
  const scannedAt = new Date().toISOString();
  const { data: updated, error: updateError } = await supabase
    .from("tickets")
    .update({ is_scanned: true, scanned_at: scannedAt, scanned_by: resolved.userId })
    .eq("id", String(row.id))
    .eq("is_scanned", false)
    .select("id, buyer_name, ticket_type, amount_paid, scanned_at")
    .maybeSingle();
  if (updateError || !updated) {
    // Concurrent : le billet vient d'être scanné entre la lecture et l'écriture.
    const { data: rechecked } = await supabase
      .from("tickets")
      .select("buyer_name, ticket_type, amount_paid, scanned_at")
      .eq("id", String(row.id))
      .maybeSingle();
    const re = rechecked as Record<string, unknown> | null;
    return NextResponse.json(
      {
        status: "already_scanned",
        ticket: re
          ? {
              buyer_name: String(re.buyer_name),
              ticket_type: String(re.ticket_type),
              amount_paid: Number(re.amount_paid),
              scanned_at: re.scanned_at as string | null,
            }
          : null,
        message: "Billet déjà scanné.",
      },
      { status: 200 },
    );
  }
  const upd = updated as Record<string, unknown>;
  return NextResponse.json(
    {
      status: "valid",
      ticket: {
        buyer_name: String(upd.buyer_name),
        ticket_type: String(upd.ticket_type),
        amount_paid: Number(upd.amount_paid),
        scanned_at: upd.scanned_at as string | null,
      },
      message: "Billet valide — entrée autorisée.",
    },
    { status: 200 },
  );
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
