// POST /api/reviews — note déposée sur /review/[slug].
// Page publique sans session : service_role, validation Zod.
// 4-5 étoiles : enregistrement avec redirected_to_google=true et renvoi de
// l'URL Google (jamais exposée dans le HTML de la page) pour redirection.
// 1-3 étoiles : enregistrement de la plainte privée, AUCUNE redirection.
// Le lien Google reste côté serveur : seule l'URL de redirection est
// renvoyée au client qui vient de noter 4-5 étoiles.

import { NextResponse, type NextRequest } from "next/server";
import { createServiceRoleClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { reviewSubmissionRefinedSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase n'est pas configuré : votre note ne peut pas être enregistrée." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = reviewSubmissionRefinedSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données d'avis invalides." },
      { status: 400 },
    );
  }
  const values = parsed.data;

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Configuration serveur manquante." },
      { status: 503 },
    );
  }

  const { data: business, error: businessError } = await supabase
    .from("businesses")
    .select("id, google_review_url")
    .eq("id", values.business_id)
    .maybeSingle();
  if (businessError || !business) {
    return NextResponse.json({ error: "Boutique introuvable." }, { status: 404 });
  }

  const googleReviewUrl = (business as Record<string, unknown>).google_review_url as string | null;
  const redirectedToGoogle = values.rating >= 4 && Boolean(googleReviewUrl);

  const { error: insertError } = await supabase.from("review_requests").insert({
    business_id: values.business_id,
    customer_name: values.customer_name?.trim() || null,
    customer_phone: values.customer_phone?.trim() || null,
    rating: values.rating,
    private_feedback: values.rating <= 3 ? values.private_feedback?.trim() || null : null,
    redirected_to_google: redirectedToGoogle,
  });
  if (insertError) {
    return NextResponse.json({ error: "Enregistrement de votre note impossible." }, { status: 500 });
  }

  if (values.rating >= 4) {
    return NextResponse.json(
      {
        redirected_to_google: redirectedToGoogle,
        redirect_url: redirectedToGoogle ? googleReviewUrl : null,
        message: googleReviewUrl
          ? "Merci ! Vous allez être redirigé vers Google Maps."
          : "Merci ! Le marchand n'a pas encore renseigné son lien d'avis Google Maps.",
      },
      { status: 201 },
    );
  }

  return NextResponse.json(
    {
      redirected_to_google: false,
      redirect_url: null,
      message:
        "Merci, votre message privé a bien été transmis au patron. Aucun avis public n'a été publié.",
    },
    { status: 201 },
  );
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
