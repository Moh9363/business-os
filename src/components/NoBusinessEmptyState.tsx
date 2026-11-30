import Link from "next/link";

/**
 * État vide partagé : Supabase est configuré mais aucun business n'est
 * résolu pour ce compte. On guide l'utilisateur vers la création de son
 * entreprise au lieu d'afficher des données d'exemple comme si elles
 * étaient réelles. (Le mode démo sans Supabase, lui, garde ses données
 * « Exemple » étiquetées.)
 */
export function NoBusinessEmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="card space-y-3 text-center">
      <h2 className="text-base font-bold">{title}</h2>
      <p className="mx-auto max-w-md text-sm leading-relaxed text-neutral-600">{description}</p>
      <div className="flex flex-col justify-center gap-3 pt-1 sm:flex-row">
        <Link href="/dashboard/new" className="btn-primary">
          Créer mon entreprise
        </Link>
        <Link href="/dashboard" className="btn-secondary">
          Retour au tableau de bord
        </Link>
      </div>
    </div>
  );
}
