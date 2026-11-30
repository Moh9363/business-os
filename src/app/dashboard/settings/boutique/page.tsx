import { ConfigWarning } from "@/components/ConfigWarning";
import { NoBusinessEmptyState } from "@/components/NoBusinessEmptyState";
import { BoutiqueSettingsClient } from "@/components/dashboard/BoutiqueSettingsClient";
import { resolveBusinessForUser } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "edge";

export default async function BoutiqueSettingsPage() {
  const configured = isSupabaseConfigured();
  const resolved = await resolveBusinessForUser();

  if (configured && !resolved) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Boutique &amp; localisation</h1>
        <NoBusinessEmptyState
          title="Aucune boutique pour ce compte"
          description="Créez votre boutique pour renseigner sa localisation et ses coordonnées."
        />
      </div>
    );
  }

  if (!configured || !resolved) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Boutique &amp; localisation</h1>
        <ConfigWarning message="Supabase n'est pas configuré : les réglages ci-dessous ne seront pas enregistrés." />
        <BoutiqueSettingsClient business={null} configured={false} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Boutique &amp; localisation</h1>
      <p className="text-sm text-neutral-600">
        Seule la ville ou la région est affichée en public, jamais votre adresse exacte. La géolocalisation
        précise (latitude/longitude) reste facultative et n&apos;est jamais publiée telle quelle.
      </p>
      <BoutiqueSettingsClient business={resolved.business} configured />
    </div>
  );
}
