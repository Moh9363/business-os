// POST /api/businesses — création d'une boutique (utilisateur connecté).
// Insère dans businesses (owner_id = utilisateur courant, autorisé par la
// politique RLS businesses_owner_all) puis une ligne business_staff rôle
// "owner". Si la 2e insertion échoue, la boutique créée est supprimée
// pour ne pas laisser d'orphelin. Slug unique : conflit 23505 -> 409.
//
// Programme de lancement : si moins de 1 000 boutiques existent au total,
// la boutique est vendeuse de lancement (is_launch_seller), essai de
// 6 mois ; sinon essai de 14 jours. Le compte propriétaire de la
// plateforme (PLATFORM_OWNER_EMAIL) reste en abonnement "active", sans
// essai. Après l'essai : formule à confirmer, aucun débit automatique.
//
// PATCH /api/businesses — mise à jour partielle de SA boutique (owner) :
// apparence, géographie structurée, logo, domaine personnalisé déclaré
// manuellement (domain_status "pending" tant que la vérification DNS
// n'est pas faite — aucun achat automatique).

import { NextResponse, type NextRequest } from "next/server";
import { createClient, createServiceRoleClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { appearanceSchema, businessSchema, domainSchema, geoSchema } from "@/lib/validation";

export const runtime = "edge";

const LAUNCH_SELLER_LIMIT = 1000;

function geoValues(values: Record<string, unknown>): Record<string, string | number | null> {
  const out: Record<string, string | number | null> = {};
  const textFields = ["continent", "region", "district", "city", "locality", "neighbourhood", "public_location_label"] as const;
  for (const field of textFields) {
    const v = values[field];
    if (typeof v === "string" && v.trim() !== "") out[field] = v.trim();
  }
  if (typeof values.latitude === "number") out.latitude = values.latitude;
  if (typeof values.longitude === "number") out.longitude = values.longitude;
  return out;
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : la boutique ne peut pas être créée." },
      { status: 503 },
    );
  }

  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) {
    return NextResponse.json(
      { error: "Vous devez être connecté pour créer une boutique." },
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
      { error: parsed.error.issues[0]?.message ?? "Données de boutique invalides." },
      { status: 400 },
    );
  }
  const values = parsed.data;

  // Compte propriétaire de la plateforme : variable serveur
  // PLATFORM_OWNER_EMAIL (jamais préfixée NEXT_PUBLIC_, jamais renvoyée
  // ni journalisée). Son abonnement passe à "active" sans essai.
  const platformOwnerEmail = process.env.PLATFORM_OWNER_EMAIL?.trim().toLowerCase();
  const isPlatformOwner =
    !!platformOwnerEmail && !!user.email && user.email.toLowerCase() === platformOwnerEmail;

  // Nombre total de boutiques (service_role, pour le programme de
  // lancement) : sans clé service_role, on retombe sur l'essai de 14 jours.
  let totalBusinesses: number | null = null;
  if (!isPlatformOwner) {
    try {
      const admin = createServiceRoleClient();
      const { count } = await admin.from("businesses").select("id", { count: "exact", head: true });
      totalBusinesses = count;
    } catch {
      totalBusinesses = null;
    }
  }
  const isLaunchSeller = !isPlatformOwner && totalBusinesses !== null && totalBusinesses < LAUNCH_SELLER_LIMIT;
  const trialDays = isLaunchSeller ? 182 : 14;
  const trialEndsAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString();

  const { data: business, error } = await supabase
    .from("businesses")
    .insert({
      owner_id: user.id,
      name: values.name,
      slug: values.slug,
      country_code: values.country_code,
      currency: values.currency,
      phone_whatsapp: values.phone_whatsapp || null,
      ...geoValues(values as unknown as Record<string, unknown>),
      ...(isPlatformOwner
        ? { subscription_status: "active" }
        : {
            subscription_status: "trial",
            subscription_ends_at: trialEndsAt,
            is_launch_seller: isLaunchSeller,
            launch_trial_ends_at: isLaunchSeller ? trialEndsAt : null,
          }),
    })
    .select("id, slug")
    .single();

  if (error || !business) {
    if ((error as { code?: string } | null)?.code === "23505") {
      return NextResponse.json(
        { error: "Ce nom court est déjà utilisé par une autre boutique. Choisissez-en un autre." },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Création de la boutique impossible." }, { status: 500 });
  }

  const { error: staffError } = await supabase.from("business_staff").insert({
    business_id: business.id,
    user_id: user.id,
    role: "owner",
  });
  if (staffError) {
    await supabase.from("businesses").delete().eq("id", business.id).eq("owner_id", user.id);
    return NextResponse.json(
      { error: "Création de la boutique impossible (rôle propriétaire non enregistré)." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { id: business.id, slug: business.slug, is_launch_seller: isLaunchSeller, trial_ends_at: isPlatformOwner ? null : trialEndsAt },
    { status: 201 },
  );
}

export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : la boutique ne peut pas être modifiée." },
      { status: 503 },
    );
  }

  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) {
    return NextResponse.json(
      { error: "Vous devez être connecté pour modifier votre boutique." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const bodyRecord = (body ?? {}) as Record<string, unknown>;
  const appearance = appearanceSchema.safeParse(bodyRecord);
  const geo = geoSchema.safeParse(bodyRecord);
  const domain = domainSchema.safeParse(bodyRecord);
  if (!appearance.success && !geo.success && !domain.success) {
    return NextResponse.json(
      { error: "Réglages invalides." },
      { status: 400 },
    );
  }

  const { data: owned } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!owned) {
    return NextResponse.json(
      { error: "Aucune boutique trouvée pour ce compte. Créez d'abord votre boutique." },
      { status: 404 },
    );
  }

  const updates: Record<string, string | number | null> = {};
  if (appearance.success) {
    const v = appearance.data;
    if (v.primary_color !== undefined) updates.primary_color = v.primary_color === "" ? null : v.primary_color;
    if (v.banner_url !== undefined) updates.banner_url = v.banner_url === "" ? null : v.banner_url;
    if (v.tagline !== undefined) updates.tagline = v.tagline === "" ? null : v.tagline;
    if (v.logo_url !== undefined) updates.logo_url = v.logo_url === "" ? null : v.logo_url;
  }
  if (geo.success) {
    Object.assign(updates, geoValues(geo.data as unknown as Record<string, unknown>));
    // Effacement explicite des champs géographiques envoyés vides.
    for (const field of ["continent", "region", "district", "city", "locality", "neighbourhood", "public_location_label"] as const) {
      if (bodyRecord[field] === "") updates[field] = null;
    }
    if (bodyRecord.latitude === null) updates.latitude = null;
    if (bodyRecord.longitude === null) updates.longitude = null;
  }
  if (domain.success && bodyRecord.custom_domain !== undefined) {
    const domainValue = domain.data.custom_domain;
    if (!domainValue) {
      updates.custom_domain = null;
      updates.domain_status = "none";
    } else {
      updates.custom_domain = domainValue;
      // Déclaration manuelle : en attente de vérification DNS.
      updates.domain_status = "pending";
    }
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Aucun réglage fourni." }, { status: 400 });
  }

  const { data: updated, error } = await supabase
    .from("businesses")
    .update(updates)
    .eq("id", (owned as Record<string, unknown>).id)
    .eq("owner_id", user.id)
    .select("id, slug, primary_color, banner_url, tagline, logo_url, custom_domain, domain_status")
    .single();

  if (error || !updated) {
    if ((error as { code?: string } | null)?.code === "23505") {
      return NextResponse.json(
        { error: "Ce domaine est déjà utilisé par une autre boutique." },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Enregistrement impossible." }, { status: 500 });
  }

  return NextResponse.json(
    {
      id: updated.id,
      slug: updated.slug,
      primary_color: updated.primary_color,
      banner_url: updated.banner_url,
      tagline: updated.tagline,
      logo_url: updated.logo_url,
      custom_domain: updated.custom_domain,
      domain_status: updated.domain_status,
    },
    { status: 200 },
  );
}
