import Link from "next/link";
import {
  ArrowRight,
  Check,
  Globe,
  MapPin,
  Search,
  ShieldCheck,
  Smartphone,
  Store,
  Wallet,
} from "lucide-react";
import { PricingPlans } from "@/components/PricingPlans";
import { PLANS } from "@/lib/pricing";

const STEPS = [
  {
    n: "1",
    title: "Créez votre compte",
    text: "Une adresse e-mail et un mot de passe. La confirmation se fait par e-mail.",
  },
  {
    n: "2",
    title: "Créez votre boutique",
    text: "Nom, pays, devise, produits, zones de livraison et paiement : votre vitrine est prête en quelques minutes.",
  },
  {
    n: "3",
    title: "Partagez votre lien",
    text: "Votre sous-domaine gratuit, votre propre domaine, ou le catalogue central si vous choisissez d'y publier vos produits.",
  },
];

const LAUNCH_CONDITIONS = [
  "Boutique publiée, avec nom et logo",
  "Au moins 5 produits réels, avec photos, prix et stock",
  "Zone de livraison et moyen de paiement configurés",
  "Au moins 1 commande réelle ou un test validé",
  "Boutique mise à jour régulièrement pendant l'essai",
];

export default function MarketingPage() {
  // Côté serveur uniquement : on ne transmet que le booléen, jamais la clé.
  const paymentsConfigured = Boolean(process.env.PAYSTACK_PLATFORM_PUBLIC_KEY);

  return (
    <main>
      {/* Hero */}
      <section className="bg-brand-900 text-white">
        <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:py-20">
          <p className="eyebrow !text-brand-200">Plateforme de boutiques indépendantes — Accra d&apos;abord, le monde ensuite</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
            Votre propre boutique en ligne. Votre nom, vos clients, votre argent.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-brand-100 sm:text-lg">
            Créez votre boutique indépendante sans programmer : catalogue, commandes, livraison et
            paiements à vous. Pas une marketplace qui efface votre identité, pas de stock
            acheté par la plateforme, pas de flotte de livraison, et jamais la plateforme
            ne détient l&apos;argent de vos ventes.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/register" className="btn-primary !bg-white !text-brand-800 hover:!bg-brand-50">
              Créer ma boutique <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
            <Link
              href="/catalogue"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-white/40 px-5 py-3 text-base font-semibold text-white transition hover:bg-white/10 sm:w-auto"
            >
              Voir le catalogue
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap gap-2">
            {[
              { icon: Store, label: "Sous-domaine gratuit" },
              { icon: Wallet, label: "Vos propres paiements (BYOG)" },
              { icon: MapPin, label: "Livraison sous votre contrôle" },
              { icon: ShieldCheck, label: "Chaque boutique isolée" },
            ].map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-sm font-medium"
              >
                <Icon className="h-4 w-4" aria-hidden /> {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Comment ça marche */}
      <section id="comment-ca-marche" className="mx-auto w-full max-w-5xl scroll-mt-20 px-4 py-12 sm:py-16">
        <p className="eyebrow">Comment ça marche</p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
          En ligne en trois étapes, sans informaticien.
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map((step) => (
            <article key={step.n} className="card card-hover">
              <span
                aria-hidden
                className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-700 text-base font-extrabold text-white"
              >
                {step.n}
              </span>
              <h3 className="mt-3 text-base font-bold">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-neutral-600">{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Boutique indépendante + catalogue opt-in */}
      <section className="scroll-mt-20 border-y border-neutral-200 bg-white">
        <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:py-16">
          <p className="eyebrow">Votre boutique, votre identité</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Une boutique à vous — et un catalogue de découverte, seulement si vous le voulez.
          </h2>
          <p className="mt-2 max-w-2xl text-base text-neutral-600">
            Votre boutique porte votre nom, vos couleurs, votre logo et votre domaine. Le catalogue
            central est un simple index de découverte : vous choisissez, produit par produit, ce que
            vous y publiez. Rien n&apos;y est publié par défaut, et chaque produit renvoie vers votre boutique.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <article className="card card-hover">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Store className="h-6 w-6" aria-hidden />
              </span>
              <h3 className="mt-3 text-base font-bold">Boutique indépendante</h3>
              <p className="mt-1 text-sm text-neutral-600">
                Sous-domaine gratuit, domaine personnel, apparence, catégories, variantes, stock et clients.
              </p>
            </article>
            <article className="card card-hover">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Search className="h-6 w-6" aria-hidden />
              </span>
              <h3 className="mt-3 text-base font-bold">Catalogue opt-in</h3>
              <p className="mt-1 text-sm text-neutral-600">
                Recherche et filtres géographiques (monde, continent, pays, région, ville). Publication
                volontaire, produit par produit. Pas de panier multi-vendeurs, pas de commission sur vos ventes.
              </p>
            </article>
            <article className="card card-hover">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Globe className="h-6 w-6" aria-hidden />
              </span>
              <h3 className="mt-3 text-base font-bold">Prêt pour le monde</h3>
              <p className="mt-1 text-sm text-neutral-600">
                Accra d&apos;abord, puis un pays à la fois. Chaque vendeur reste responsable de son activité,
                de ses prestataires et de ses obligations. La plateforme ne prend pas en charge les opérations
                locales de chaque pays.
              </p>
            </article>
          </div>
          <div className="mt-6">
            <Link href="/catalogue" className="btn-secondary">
              Explorer le catalogue <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* Encaissement + livraison */}
      <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:py-16">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="card flex flex-col gap-4 sm:flex-row sm:items-start">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-100 text-accent-700">
              <Wallet className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold">Votre argent reste le vôtre</h2>
              <p className="mt-1 text-sm leading-relaxed text-neutral-600">
                Apportez votre propre passerelle (Paystack, puis Stripe et Flutterwave) : vos clés
                secrètes sont chiffrées côté serveur et ne sont jamais affichées. Le paiement à la
                livraison et le Mobile Money direct restent les parcours par défaut. La plateforme
                n&apos;encaisse ni ne redistribue l&apos;argent des acheteurs.
              </p>
            </div>
          </div>
          <div className="card flex flex-col gap-4 sm:flex-row sm:items-start">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-100 text-accent-700">
              <Smartphone className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold">La livraison, c&apos;est vous</h2>
              <p className="mt-1 text-sm leading-relaxed text-neutral-600">
                Vos zones, vos frais, vos délais, le retrait sur place et votre propre livreur.
                Aucune flotte propre à la plateforme, aucune intégration transporteur imposée.
                En public, seule la ville ou la région est affichée — jamais votre adresse exacte.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Programme 1000 */}
      <section id="programme" className="scroll-mt-20 border-t border-neutral-200 bg-white">
        <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:py-16">
          <p className="eyebrow">Programme de lancement — 1 000 premiers vendeurs</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Six mois gratuits pour les 1 000 premiers vendeurs actifs.
          </h2>
          <p className="mt-2 max-w-2xl text-base text-neutral-600">
            Les boutiques créées tant que le nombre total de boutiques est inférieur à 1 000
            bénéficient d&apos;un essai de 6 mois. Après l&apos;essai, la formule payante sera
            confirmée — aucun débit automatique n&apos;est prévu. Les vendeurs suivants
            bénéficient d&apos;un essai de 14 jours.
          </p>
          <ul className="mt-6 space-y-2">
            {LAUNCH_CONDITIONS.map((condition) => (
              <li key={condition} className="flex gap-2 text-sm text-neutral-700">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                {condition}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-neutral-500">
            Une boutique qui ne remplit pas ces conditions d&apos;activité pendant l&apos;essai
            peut perdre le bénéfice du programme. Les critères sont vérifiés dans votre tableau de bord.
          </p>
        </div>
      </section>

      {/* Tarifs */}
      <section id="tarifs" className="scroll-mt-20 border-t border-neutral-200 bg-white">
        <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:py-16">
          <p className="eyebrow">Tarifs</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Un abonnement, pas de commission sur vos ventes.
          </h2>
          <p className="mt-2 max-w-2xl text-base text-neutral-600">
            Le revenu de la plateforme vient uniquement des abonnements. Les prix sont en cours de
            confirmation, par marché — aucun paiement ne vous sera demandé pour créer votre boutique.
          </p>
          <div className="mt-6">
            <PricingPlans plans={PLANS} paymentsConfigured={paymentsConfigured} />
          </div>
          <p className="mt-4 text-sm text-neutral-500">
            Le paiement en ligne des abonnements est en cours d&apos;activation.
            En attendant, créez votre compte et votre boutique : aucun paiement ne vous sera demandé.
          </p>
        </div>
      </section>

      {/* Questions fréquentes */}
      <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:py-16">
        <p className="eyebrow">Questions fréquentes</p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Ce qu&apos;on nous demande souvent</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <article className="card">
            <h3 className="text-base font-bold">Faut-il payer en ligne pour vendre ?</h3>
            <p className="mt-1 text-sm leading-relaxed text-neutral-600">
              Non. Vos clients peuvent payer à la livraison, en espèces ou en Mobile Money à la
              réception. Le paiement en ligne est une option, avec votre propre passerelle.
            </p>
          </article>
          <article className="card">
            <h3 className="text-base font-bold">Mes produits sont-ils publiés dans le catalogue central ?</h3>
            <p className="mt-1 text-sm leading-relaxed text-neutral-600">
              Seulement si vous le décidez, produit par produit. Votre boutique reste indépendante
              dans tous les cas, et vous pouvez retirer un produit du catalogue à tout moment.
            </p>
          </article>
          <article className="card">
            <h3 className="text-base font-bold">Mes données sont-elles mélangées aux autres boutiques ?</h3>
            <p className="mt-1 text-sm leading-relaxed text-neutral-600">
              Non. Chaque boutique est isolée : vos produits, vos commandes et vos clients ne sont
              visibles que par votre équipe.
            </p>
          </article>
        </div>
      </section>

      {/* Appel final */}
      <section className="mx-auto w-full max-w-5xl px-4 pb-14 sm:pb-20">
        <div className="rounded-3xl bg-brand-900 px-6 py-10 text-center text-white sm:px-10">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Prêt à ouvrir votre boutique ?
          </h2>
          <p className="mx-auto mt-2 max-w-md text-base text-brand-100">
            Créez votre compte, puis votre boutique. Quelques minutes suffisent.
          </p>
          <Link href="/register" className="btn-primary mx-auto mt-6 !bg-white !text-brand-800 hover:!bg-brand-50">
            Créer ma boutique <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
