// POST /api/business/review-url — le marchand (owner) enregistre son lien
// direct d'avis Google Maps (businesses.google_review_url).
// Authentification + rôle via Supabase (cookies, RLS).

import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { googleReviewUrlSchema } from "@/lib/validation";
import { resolveBusinessForUser } from "@/lib/data";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : le lien ne peut pas être enregistré." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = googleReviewUrlSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Lien d'avis invalide." },
      { status: 400 },
    );
  }

  const resolved = await resolveBusinessForUser();
  if (!resolved || resolved.role !== "owner") {
    return NextResponse.json(
      { error: "Seul le patron peut modifier le lien d'avis Google Maps." },
      { status: 403 },
    );
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("businesses")
    .update({ google_review_url: parsed.data.google_review_url })
    .eq("id", resolved.business.id);
  if (error) {
    return NextResponse.json({ error: "Enregistrement du lien impossible." }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
