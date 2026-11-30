import Link from "next/link";
import { Brand } from "@/components/Brand";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  const year = new Date().getFullYear();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4">
          <Brand />
          <nav aria-label="Navigation principale" className="hidden items-center gap-6 text-sm font-medium text-neutral-700 sm:flex">
            <Link href="/catalogue" className="hover:text-brand-700">Catalogue</Link>
            <Link href="/#comment-ca-marche" className="hover:text-brand-700">Comment ça marche</Link>
            <Link href="/#tarifs" className="hover:text-brand-700">Tarifs</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="btn-ghost">
              Se connecter
            </Link>
            <Link href="/register" className="btn-primary !min-h-[44px] !w-auto px-4 py-2 text-sm">
              Créer ma boutique
            </Link>
          </div>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <Brand />
            <p className="max-w-xs text-sm text-neutral-600">
              Votre propre boutique en ligne, indépendante : catalogue, commandes,
              paiements et livraison à vous. Accra d&apos;abord, prête pour
              l&apos;international.
            </p>
          </div>
          <nav aria-label="Pied de page" className="flex flex-col gap-2 text-sm font-medium text-neutral-700">
            <Link href="/catalogue" className="hover:text-brand-700">Catalogue</Link>
            <Link href="/#tarifs" className="hover:text-brand-700">Tarifs</Link>
            <Link href="/register" className="hover:text-brand-700">Créer ma boutique</Link>
            <Link href="/login" className="hover:text-brand-700">Se connecter</Link>
          </nav>
        </div>
        <p className="border-t border-neutral-100 py-4 text-center text-xs text-neutral-400">
          © {year} Business OS — nom de travail de la plateforme.
        </p>
      </footer>
    </div>
  );
}
