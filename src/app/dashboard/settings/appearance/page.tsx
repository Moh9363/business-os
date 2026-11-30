import { ConfigWarning } from "@/components/ConfigWarning";
import { NoBusinessEmptyState } from "@/components/NoBusinessEmptyState";
import { AppearanceClient } from "@/components/dashboard/AppearanceClient";
import { resolveBusinessForUser } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";

// Edge Runtime Cloudflare (voir dashboard/layout.tsx) : requis par
// @cloudflare/next-on-pages pour les routes dynamiques avec Supabase.
export const runtime = "edge";

export default async function AppearanceSettingsPage() {
  const configured = isSupabaseConfigured();
  const resolved = await resolveBusinessForUser();

  if (configured && !resolved) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Apparence de la boutique</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Couleur, bannière et slogan de votre vitrine publique.
          </p>
        </div>
        <NoBusinessEmptyState
          title="Aucune boutique pour ce compte"
          description="Créez votre boutique pour personnaliser l'apparence de votre vitrine : elle apparaîtra ici, avec vos couleurs et votre slogan."
        />
      </div>
    );
  }

  if (resolved && resolved.role !== "owner") {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Apparence de la boutique</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Couleur, bannière et slogan de votre vitrine publique.
          </p>
        </div>
        <div className="card">
          <p className="text-sm text-neutral-600">
            L’apparence de la boutique est réservée au propriétaire de la boutique. Demandez-lui de
            modifier ces réglages.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Apparence de la boutique</h1>
        <p className="mt-1 text-sm text-neutral-600">
          {resolved
            ? `Personnalisez la vitrine de ${resolved.business.name} : elle s’applique immédiatement à /shop/${resolved.business.slug}.`
            : "Couleur, bannière et slogan de votre vitrine publique."}
        </p>
      </div>
      {!configured && (
        <ConfigWarning message="Supabase n’est pas configuré : les réglages ci-dessous sont affichés à titre d’aperçu, sans enregistrement." />
      )}
      <AppearanceClient
        configured={configured}
        slug={resolved?.business.slug ?? "votre-nom-court"}
        initialPrimaryColor={resolved?.business.primary_color ?? null}
        initialBannerUrl={resolved?.business.banner_url ?? null}
        initialTagline={resolved?.business.tagline ?? null}
      />
    </div>
  );
}
