import Link from "next/link";

/**
 * Identité « Business OS » : monogramme typographique simple (pas de
 * logo-image inventé). « Business OS » est le nom de travail de la
 * plateforme — À CONFIRMER par Frederico avant tout lancement public.
 */
export function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="Business OS — accueil">
      <span
        aria-hidden
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-lg font-extrabold text-white shadow-sm"
      >
        B
      </span>
      {!compact && (
        <span className="text-lg font-extrabold leading-none tracking-tight text-ink-900">
          Business&nbsp;OS
        </span>
      )}
    </Link>
  );
}
