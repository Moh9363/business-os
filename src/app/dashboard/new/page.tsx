import { NewBusinessClient } from "@/components/dashboard/NewBusinessClient";
import { isSupabaseConfigured } from "@/lib/supabase/server";

// Runtime Node.js par défaut (@opennextjs/cloudflare, Workers).

export default async function NewBusinessPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Créer ma boutique</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Renseignez les informations de votre boutique. Vous pourrez ensuite
          ajouter vos produits, vos zones de livraison et vos moyens de paiement.
        </p>
      </div>
      <NewBusinessClient configured={configured} />
    </div>
  );
}
