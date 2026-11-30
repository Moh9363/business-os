// POST /api/admin/businesses — suspendre / réactiver une boutique.
// Réservé au compte propriétaire de la plateforme (PLATFORM_OWNER_EMAIL,
// vérifié côté serveur). Sans cet e-mail : refus, sans fuite de données.

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceRoleClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { isPlatformOwner } from "@/lib/platform-owner";

export const runtime = "edge";

const bodySchema = z.object({
  business_id: z.string().uuid("Boutique invalide."),
  action: z.enum(["suspend", "reactivate"]),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 503 });
  }
  if (!(await isPlatformOwner())) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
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
  const { error } = await supabase
    .from("businesses")
    .update({ is_suspended: parsed.data.action === "suspend" })
    .eq("id", parsed.data.business_id);
  if (error) {
    return NextResponse.json({ error: "Mise à jour impossible." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
