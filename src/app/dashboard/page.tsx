import Link from "next/link";
import { ModuleCard } from "@/components/ModuleCard";
import { DEFAULT_ACTIVE_MODULES, MODULES, isModuleActive, type ActiveModules } from "@/lib/modules";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

// Edge Runtime Cloudflare (voir dashboard/layout.tsx) : requis par
// @cloudflare/next-on-pages pour les routes dynamiques avec Supabase.
export const runtime = "edge";

export default async function DashboardPage() {
  const configured = isSupabaseConfigured();
  let activeModules: ActiveModules = DEFAULT_ACTIVE_MODULES;
  let businessName: string | null = null;
  let businessSlug: string | null = null;
  let smsBalance: number | null = null;

  if (configured) {
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      // L'entreprise du propriétaire connecté (la plus récente).
      // Les caissiers/scanners passent par business_staff — à brancher
      // avec la sélection d'entreprise quand plusieurs entreprises existent.
      const { data } = await supabase
        .from("businesses")
        .select("name, slug, sms_balance, active_modules")
        .eq("owner_id", userData.user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) {
        businessName = data.name;
        businessSlug = data.slug;
        smsBalance = typeof data.sms_balance === "number" ? data.sms_balance : null;
        activeModules = (data.active_modules as ActiveModules) ?? DEFAULT_ACTIVE_MODULES;
      }
    }
  }

  const activeCount = MODULES.filter((m) => isModuleActive(activeModules, m.id)).length;

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Tableau de bord</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {businessName ? `Bonjour, ${businessName}` : "Bienvenue sur Business OS"}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-neutral-600">
          {businessName
            ? `${activeCount} module${activeCount > 1 ? "s" : ""} actif${activeCount > 1 ? "s" : ""} sur 4. Choisissez un module pour continuer.`
            : "Créez votre entreprise pour débloquer vos modules, puis ajoutez vos premiers produits."}
        </p>
      </div>

      {!businessName ? (
        <section className="card" aria-label="Premiers pas">
          <h2 className="text-base font-bold">Vos premiers pas</h2>
          <ol className="mt-3 space-y-3">
            {[
              { n: "1", text: "Créez votre entreprise : nom, pays, devise, numéro WhatsApp." },
              { n: "2", text: "Ajoutez vos premiers produits au catalogue." },
              { n: "3", text: "Partagez votre vitrine et encaissez vos premières commandes." },
            ].map((step) => (
              <li key={step.n} className="flex gap-3 text-sm leading-relaxed text-neutral-700">
                <span
                  aria-hidden
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-extrabold text-white"
                >
                  {step.n}
                </span>
                {step.text}
              </li>
            ))}
          </ol>
          <Link href="/dashboard/new" className="btn-primary mt-4">
            Créer mon entreprise
          </Link>
        </section>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {businessSlug && (
            <section className="card">
              <h2 className="text-base font-bold">Votre vitrine</h2>
              <p className="mt-1 text-sm text-neutral-600">
                Partagez ce lien avec vos clients : ils verront vos produits et pourront commander.
              </p>
              <Link href={`/shop/${businessSlug}`} className="btn-secondary mt-3">
                Voir ma vitrine
              </Link>
            </section>
          )}
          <section className="card">
            <h2 className="text-base font-bold">Solde SMS</h2>
            <p className="mt-1 text-sm text-neutral-600">
              {smsBalance !== null ? (
                <>
                  <span className="text-xl font-extrabold text-ink-900">{smsBalance}</span> SMS restants.
                  Chaque abonnement inclut 100 SMS. À 0 SMS, l&apos;envoi est bloqué.
                </>
              ) : (
                "Chaque abonnement inclut 100 SMS. Le solde s'affichera ici une fois votre entreprise créée."
              )}
            </p>
            <Link href="/dashboard/settings/payments" className="btn-ghost mt-2 !px-0">
              Recharger mes SMS →
            </Link>
          </section>
        </div>
      )}

      <div>
        <h2 className="mb-3 text-base font-bold">Vos modules</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {MODULES.map((module) => (
            <ModuleCard key={module.id} module={module} active={isModuleActive(activeModules, module.id)} />
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-neutral-500">
          Les modules verrouillés s&apos;activent par abonnement. Le paiement en
          ligne est en cours d&apos;activation : aucun paiement n&apos;est
          encaissé pour le moment.
        </p>
      </div>
    </div>
  );
}

