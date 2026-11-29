// POST /api/businesses — création d'une entreprise (utilisateur connecté).
// Insère dans businesses (owner_id = utilisateur courant, autorisé par la
// politique RLS businesses_owner_all) puis une ligne business_staff rôle
// "owner" (autorisée par business_staff_owner_manage via is_business_owner).
// Si la 2e insertion échoue, l'entreprise créée est supprimée pour ne pas
// laisser d'orphelin. Slug unique : conflit Postgres 23505 -> message clair.

import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { businessSchema } from "@/lib/validation";
import { DEFAULT_ACTIVE_MODULES, type ActiveModules } from "@/lib/modules";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : l'entreprise ne peut pas être créée." },
      { status: 503 },
    );
  }

  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) {
    return NextResponse.json(
      { error: "Vous devez être connecté pour créer une entreprise." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = businessSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données d'entreprise invalides." },
      { status: 400 },
    );
  }
  const values = parsed.data;

  const activeModules: ActiveModules = {
    ...DEFAULT_ACTIVE_MODULES,
    ...(values.active_modules ?? {}),
  };

  const { data: business, error } = await supabase
    .from("businesses")
    .insert({
      owner_id: user.id,
      name: values.name,
      slug: values.slug,
      country_code: values.country_code,
      currency: values.currency,
      phone_whatsapp: values.phone_whatsapp || null,
      active_modules: activeModules,
    })
    .select("id, slug")
    .single();

  if (error || !business) {
    if ((error as { code?: string } | null)?.code === "23505") {
      return NextResponse.json(
        { error: "Ce nom court est déjà utilisé par une autre entreprise. Choisissez-en un autre." },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Création de l'entreprise impossible." }, { status: 500 });
  }

  const { error: staffError } = await supabase.from("business_staff").insert({
    business_id: business.id,
    user_id: user.id,
    role: "owner",
  });
  if (staffError) {
    // Pas d'orphelin : on supprime l'entreprise créée.
    await supabase.from("businesses").delete().eq("id", business.id).eq("owner_id", user.id);
    return NextResponse.json(
      { error: "Création de l'entreprise impossible (rôle patron non enregistré)." },
      { status: 500 },
    );
  }

  return NextResponse.json({ id: business.id, slug: business.slug }, { status: 201 });
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
