import { ReviewsClient } from "@/components/reviews/ReviewsClient";
import { NoBusinessEmptyState } from "@/components/NoBusinessEmptyState";
import { EXAMPLE_BUSINESS, EXAMPLE_REVIEW_REQUESTS } from "@/lib/demo-data";
import { getReviewRequestsForBusiness, resolveBusinessForUser } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";

// Edge Runtime Cloudflare : requis par @cloudflare/next-on-pages pour
// les routes dynamiques avec Supabase.
export const runtime = "edge";

export default async function ReviewsPage() {
  const configured = isSupabaseConfigured();
  const resolved = await resolveBusinessForUser();

  if (configured && !resolved) {
    // Supabase configuré mais aucune entreprise : on guide vers la
    // création au lieu d'afficher des demandes d'exemple comme réelles.
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Avis Google Maps</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Envoyez un SMS avec votre lien d&apos;avis. 4–5 étoiles → Google Maps ; 1–3 étoiles → plainte privée.
          </p>
        </div>
        <NoBusinessEmptyState
          title="Aucune entreprise pour ce compte"
          description="Créez votre entreprise pour configurer votre lien d'avis Google et envoyer vos premières demandes par SMS."
        />
      </div>
    );
  }

  if (!configured || !resolved) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Avis Google Maps</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Envoyez un SMS avec votre lien d&apos;avis. 4–5 étoiles → Google Maps ; 1–3 étoiles → plainte privée.
          </p>
        </div>
        <ReviewsClient
          business={EXAMPLE_BUSINESS}
          initialRequests={EXAMPLE_REVIEW_REQUESTS}
          configured={configured}
          demo
        />
      </div>
    );
  }

  const requests = await getReviewRequestsForBusiness(resolved.business.id);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Avis Google Maps</h1>
        <p className="mt-1 text-sm text-neutral-600">
          {resolved.business.name} — rôle {resolved.role}. 4–5 étoiles → Google Maps ; 1–3 étoiles → plainte privée.
        </p>
      </div>
      <ReviewsClient
        business={resolved.business}
        initialRequests={requests}
        configured
        demo={false}
      />
    </div>
  );
}
