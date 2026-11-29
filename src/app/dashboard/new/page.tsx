import { NewBusinessClient } from "@/components/dashboard/NewBusinessClient";
import { isSupabaseConfigured } from "@/lib/supabase/server";

// Edge Runtime Cloudflare (voir dashboard/layout.tsx) : requis par
// @cloudflare/next-on-pages pour les routes dynamiques avec Supabase.
export const runtime = "edge";

export default async function NewBusinessPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Créer mon entreprise</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Renseignez les informations de votre entreprise. Vous pourrez ensuite
          ajouter vos produits, votre caisse et vos autres modules.
        </p>
      </div>
      <NewBusinessClient configured={configured} />
    </div>
  );
}
