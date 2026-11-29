import Link from "next/link";
import { ModuleCard } from "@/components/ModuleCard";
import { DEFAULT_ACTIVE_MODULES, MODULES, isModuleActive, type ActiveModules } from "@/lib/modules";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

// Edge Runtime Cloudflare (voir dashboard/layout.tsx) : requis par
// @cloudflare/next-on-pages pour les routes dynamiques avec Supabase.
export const runtime = "edge";

export default async function DashboardPage() {
  let activeModules: ActiveModules = DEFAULT_ACTIVE_MODULES;
  let businessName: string | null = null;

  if (isSupabaseConfigured()) {
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      // L'entreprise du propriétaire connecté (la plus récente).
      // Les caissiers/scanners passent par business_staff — à brancher
      // avec la sélection d'entreprise quand plusieurs entreprises existent.
      const { data } = await supabase
        .from("businesses")
        .select("name, active_modules")
        .eq("owner_id", userData.user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) {
        businessName = data.name;
        activeModules = (data.active_modules as ActiveModules) ?? DEFAULT_ACTIVE_MODULES;
      }
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{businessName ? `Bonjour, ${businessName}` : "Tableau de bord"}</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Choisissez un module. Les modules verrouillés s’activent par abonnement.
        </p>
      </div>

      {!businessName && (
        <div className="card text-center">
          <h2 className="text-base font-semibold">Aucune entreprise configurée</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Créez votre entreprise : nom, pays, devise, puis activez vos modules.
          </p>
          <Link href="/dashboard/new" className="btn-primary mt-3 inline-block">
            Créer mon entreprise
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {MODULES.map((module) => (
          <ModuleCard key={module.id} module={module} active={isModuleActive(activeModules, module.id)} />
        ))}
      </div>

      <section className="card">
        <h2 className="text-base font-semibold">Solde SMS (exemple)</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Chaque abonnement inclut 100 SMS. Le solde réel (<code>sms_balance</code>) s’affichera
          ici une fois Supabase configuré. À 0 SMS, l’envoi est bloqué avec un bouton « Recharger mes SMS ».
        </p>
      </section>
    </div>
  );
}
