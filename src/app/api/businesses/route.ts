// POST /api/businesses — création d'une entreprise (utilisateur connecté).
// Insère dans businesses (owner_id = utilisateur courant, autorisé par la
// politique RLS businesses_owner_all) puis une ligne business_staff rôle
// "owner" (autorisée par business_staff_owner_manage via is_business_owner).
// Si la 2e insertion échoue, l'entreprise créée est supprimée pour ne pas
// laisser d'orphelin. Slug unique : conflit Postgres 23505 -> message clair.

import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { businessSchema, appearanceSchema } from "@/lib/validation";
import { DEFAULT_ACTIVE_MODULES, ALL_MODULES_ACTIVE, type ActiveModules } from "@/lib/modules";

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

  // Compte propriétaire de la plateforme : la variable serveur
  // PLATFORM_OWNER_EMAIL (jamais préfixée NEXT_PUBLIC_, jamais renvoyée
  // ni journalisée) désigne son adresse e-mail. Si l'utilisateur connecté
  // correspond, les 4 modules sont déverrouillés sans abonnement et
  // l'abonnement passe à "active", quels que soient les choix du
  // formulaire. Sinon, comportement inchangé.
  const platformOwnerEmail = process.env.PLATFORM_OWNER_EMAIL?.trim().toLowerCase();
  const isPlatformOwner =
    !!platformOwnerEmail && !!user.email && user.email.toLowerCase() === platformOwnerEmail;

  const activeModules: ActiveModules = isPlatformOwner
    ? ALL_MODULES_ACTIVE
    : {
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
      ...(isPlatformOwner ? { subscription_status: "active" } : {}),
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

export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : l'apparence ne peut pas être enregistrée." },
      { status: 503 },
    );
  }

  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) {
    return NextResponse.json(
      { error: "Vous devez être connecté pour modifier l'apparence de votre boutique." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = appearanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Réglages d'apparence invalides." },
      { status: 400 },
    );
  }

  // Entreprise du propriétaire connecté (la plus récente, comme le tableau de bord).
  const { data: owned } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!owned) {
    return NextResponse.json(
      { error: "Aucune entreprise trouvée pour ce compte. Créez d'abord votre entreprise." },
      { status: 404 },
    );
  }

  const values = parsed.data;
  // Mise à jour partielle : seuls les champs fournis sont modifiés.
  const updates: Record<string, string | null> = {};
  if (values.primary_color !== undefined) {
    updates.primary_color = values.primary_color === "" ? null : values.primary_color;
  }
  if (values.banner_url !== undefined) {
    updates.banner_url = values.banner_url === "" ? null : values.banner_url;
  }
  if (values.tagline !== undefined) {
    updates.tagline = values.tagline === "" ? null : values.tagline;
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Aucun réglage d'apparence fourni." }, { status: 400 });
  }

  const { data: updated, error } = await supabase
    .from("businesses")
    .update(updates)
    .eq("id", (owned as Record<string, unknown>).id)
    .eq("owner_id", user.id)
    .select("id, slug, primary_color, banner_url, tagline")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: "Enregistrement de l'apparence impossible." }, { status: 500 });
  }

  return NextResponse.json(
    {
      id: updated.id,
      slug: updated.slug,
      primary_color: updated.primary_color,
      banner_url: updated.banner_url,
      tagline: updated.tagline,
    },
    { status: 200 },
  );
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
