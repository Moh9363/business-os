import Link from "next/link";

// Contenu partagé des vitrines multi-domaines : la page routable est
// /sites/[domain] (voir src/app/sites/[domain]/page.tsx) ; la page
// src/app/_sites/[domain]/page.tsx réutilise ce même contenu pour
// conserver l'arborescence demandée dans le cahier des charges.
// (Un dossier préfixé "_" n'est pas routable dans Next.js : la réécriture
// du middleware cible donc /sites/[domain].)
export function SiteContent({ domain }: { domain: string }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Vitrine</p>
      <h1 className="mt-2 text-3xl font-bold">Bienvenue sur {domain}</h1>
      <p className="mt-3 text-base text-neutral-600">
        Ce domaine n’est relié à aucune boutique dans cette version de démonstration.
        Une fois Supabase configuré et le domaine déclaré dans <code>businesses.custom_domain</code>,
        cette page affichera le catalogue de la boutique correspondante.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link href="/login" className="btn-primary">Accéder à mon tableau de bord</Link>
        <Link href="/" className="btn-secondary">Voir la plateforme</Link>
      </div>
      <p className="mt-6 text-xs text-neutral-400">
        Domaine résolu par le middleware : <code>{domain}</code>
      </p>
    </main>
  );
}
