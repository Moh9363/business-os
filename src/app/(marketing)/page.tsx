import { MODULES } from "@/lib/modules";
import Link from "next/link";

export default function MarketingPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
      <header className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Business OS</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">
          Votre entreprise, en ligne — catalogue, caisse, avis et billetterie.
        </h1>
        <p className="mt-3 text-base text-neutral-600">
          Une seule plateforme, quatre modules à la carte. Pensée mobile-first
          pour les commerçants d’Accra et d’ailleurs : rapide sur 3G/4G,
          paiement à la livraison et Mobile Money.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/register" className="btn-primary">
            Créer mon entreprise
          </Link>
          <Link href="/login" className="btn-secondary">
            Se connecter
          </Link>
        </div>
      </header>

      <section aria-label="Modules" className="mt-10 grid gap-4 sm:grid-cols-2">
        {MODULES.map((module) => (
          <article key={module.id} className="card">
            <h2 className="text-base font-semibold">{module.title}</h2>
            <p className="mt-1 text-sm text-neutral-600">{module.description}</p>
          </article>
        ))}
      </section>

      <section className="card mt-4">
        <h2 className="text-base font-semibold">Paiement à la livraison, d’abord</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Chaque marchand configure son propre moyen d’encaissement (Paystack,
          Stripe, Flutterwave ou Mobile Money direct). La plateforme ne touche
          pas à l’argent des ventes des commerçants.
        </p>
        <p className="mt-3 text-sm text-neutral-500">
          Exemple de vitrine : <code>/shop/exemple-boutique</code> — aucune
          boutique réelle n’est encore configurée dans cette version.
        </p>
      </section>
    </main>
  );
}
