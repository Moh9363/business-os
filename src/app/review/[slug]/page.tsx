import { notFound } from "next/navigation";
import { ReviewClient } from "@/components/reviews/ReviewClient";
import { EXAMPLE_BUSINESS } from "@/lib/demo-data";
import { getBusinessBySlugPublic } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";

// Page filtre intelligente, côté serveur : le lien Google du marchand
// (google_review_url) n'est jamais rendu dans le HTML. Seul un booléen
// "lien configuré" est transmis au client ; la redirection est décidée
// par /api/reviews après enregistrement de la note.

export default async function ReviewPage({ params }: { params: { slug: string } }) {
  const slug = decodeURIComponent(params.slug);
  const configured = isSupabaseConfigured();

  if (!configured || slug === EXAMPLE_BUSINESS.slug) {
    return (
      <ReviewClient
        businessId={EXAMPLE_BUSINESS.id}
        businessName={EXAMPLE_BUSINESS.name}
        hasGoogleReview={false}
        demo
      />
    );
  }

  const business = await getBusinessBySlugPublic(slug);
  if (!business) notFound();

  return (
    <ReviewClient
      businessId={business.id}
      businessName={business.name}
      hasGoogleReview={Boolean(business.google_review_url)}
      demo={false}
    />
  );
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
