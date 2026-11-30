import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  MessageSquare,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Wallet,
} from "lucide-react";
import { PricingPlans } from "@/components/PricingPlans";
import { PLANS } from "@/lib/pricing";
import type { ModuleId } from "@/lib/modules";

const MODULE_BENEFITS: Record<ModuleId, string[]> = {
  catalog: [
    "Vitrine en ligne avec vos prix en GHS",
    "Commandes WhatsApp et Mobile Money",
    "Reçu numérique avec QR de vérification",
  ],
  pos: [
    "Rôles patron / caissier anti-vol",
    "Stock partagé en temps réel",
    "Bénéfice net après dépenses, jour par jour",
  ],
  reviews: [
    "Demandes d'avis envoyées par SMS",
    "Les bons avis vont vers Google Maps",
    "Les plaintes restent privées, entre vous et le client",
  ],
  tickets: [
    "Billets avec QR unique, infalsifiables",
    "Scanner caméra à l'entrée",
    "Billet déjà scanné refusé et horodaté",
  ],
};

const MODULE_META: { id: ModuleId; title: string; description: string; icon: typeof Store }[] = [
  {
    id: "catalog",
    title: "Catalogue & Commandes",
    description: "Votre boutique en ligne, ouverte jour et nuit.",
    icon: Store,
  },
  {
    id: "pos",
    title: "Caisse POS",
    description: "La caisse de votre boutique, dans le cloud et sur mobile.",
    icon: ShoppingBag,
  },
  {
    id: "reviews",
    title: "Avis Google Maps",
    description: "Plus d'avis 5 étoiles, moins de plaintes publiques.",
    icon: MessageSquare,
  },
  {
    id: "tickets",
    title: "Billetterie & Scanner QR",
    description: "Vendez des billets, contrôlez l'entrée en un scan.",
    icon: CalendarDays,
  },
];

const STEPS = [
  {
    n: "1",
    title: "Créez votre compte",
    text: "Une adresse e-mail et un mot de passe. La confirmation se fait par e-mail.",
  },
  {
    n: "2",
    title: "Créez votre boutique",
    text: "Nom, pays, devise, numéro WhatsApp : votre vitrine est prête en quelques minutes.",
  },
  {
    n: "3",
    title: "Activez vos modules",
    text: "Catalogue, caisse, avis ou billetterie — un seul module ou le pack complet.",
  },
];

export default function MarketingPage() {
  // Côté serveur uniquement : on ne transmet que le booléen, jamais la clé.
  const paymentsConfigured = Boolean(process.env.PAYSTACK_PLATFORM_PUBLIC_KEY);

  return (
    <main>
      {/* Hero */}
      <section className="bg-brand-900 text-white">
        <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:py-20">
          <p className="eyebrow !text-brand-200">Plateforme pour PME — pensée pour le Ghana</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
            Votre commerce, en ligne et en caisse, dans une seule application.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-brand-100 sm:text-lg">
            Catalogue en ligne, caisse POS anti-vol, avis Google Maps et
            billetterie QR : quatre modules à la carte, pensés mobile-first
            pour les boutiques, restaurants, cliniques et organisateurs
            d&apos;événements.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/register" className="btn-primary !bg-white !text-brand-800 hover:!bg-brand-50">
              Créer mon entreprise <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
            <Link
              href="/#tarifs"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-white/40 px-5 py-3 text-base font-semibold text-white transition hover:bg-white/10 sm:w-auto"
            >
              Voir les tarifs
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap gap-2">
            {[
              { icon: Wallet, label: "Paiement à la livraison" },
              { icon: Smartphone, label: "Mobile Money" },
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

      {/* Modules */}
      <section id="modules" className="scroll-mt-20 border-y border-neutral-200 bg-white">
        <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:py-16">
          <p className="eyebrow">Les 4 modules</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Prenez ce qu&apos;il vous faut. Rien de plus.
          </h2>
          <p className="mt-2 max-w-2xl text-base text-neutral-600">
            Chaque module fonctionne seul ou avec les autres. Vos données
            restent séparées de celles des autres boutiques.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {MODULE_META.map(({ id, title, description, icon: Icon }) => (
              <article key={id} className="card card-hover">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <h3 className="mt-3 text-base font-bold">{title}</h3>
                <p className="mt-1 text-sm text-neutral-600">{description}</p>
                <ul className="mt-3 space-y-1.5">
                  {MODULE_BENEFITS[id].map((benefit) => (
                    <li key={benefit} className="flex gap-2 text-sm text-neutral-700">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                      {benefit}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <div className="mt-6">
            <Link href="/register" className="btn-secondary">
              Commencer avec un module <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* Encaissement */}
      <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:py-16">
        <div className="card flex flex-col gap-4 sm:flex-row sm:items-start">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-100 text-accent-700">
            <Wallet className="h-6 w-6" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-bold">Votre argent reste le vôtre</h2>
            <p className="mt-1 text-sm leading-relaxed text-neutral-600">
              Chaque marchand configure son propre moyen d&apos;encaissement
              (Paystack, Stripe, Flutterwave ou Mobile Money direct). La
              plateforme ne touche pas à l&apos;argent de vos ventes : le
              paiement à la livraison, en espèces ou Mobile Money à la
              réception, reste le mode par défaut.
            </p>
          </div>
        </div>
      </section>

      {/* Tarifs */}
      <section id="tarifs" className="scroll-mt-20 border-t border-neutral-200 bg-white">
        <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:py-16">
          <p className="eyebrow">Tarifs</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Un prix simple, par module.
          </h2>
          <p className="mt-2 max-w-2xl text-base text-neutral-600">
            Choisissez un module, deux modules ou le pack complet. Chaque
            abonnement inclut 100 SMS pour vos avis et vos campagnes.
          </p>
          <div className="mt-6">
            <PricingPlans plans={PLANS} paymentsConfigured={paymentsConfigured} />
          </div>
          <p className="mt-4 text-sm text-neutral-500">
            Le paiement en ligne des abonnements est en cours d&apos;activation.
            En attendant, créez votre compte et votre boutique : aucun paiement
            ne vous sera demandé.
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
              Non. Vos clients peuvent payer à la livraison, en espèces ou en
              Mobile Money à la réception. Le paiement en ligne est une option,
              pas une obligation.
            </p>
          </article>
          <article className="card">
            <h3 className="text-base font-bold">Puis-je commencer par un seul module ?</h3>
            <p className="mt-1 text-sm leading-relaxed text-neutral-600">
              Oui. Activez un seul module, puis ajoutez-en d&apos;autres quand
              votre activité grandit. Vos produits et vos clients suivent.
            </p>
          </article>
          <article className="card">
            <h3 className="text-base font-bold">Mes données sont-elles mélangées aux autres boutiques ?</h3>
            <p className="mt-1 text-sm leading-relaxed text-neutral-600">
              Non. Chaque entreprise est isolée : vos produits, vos commandes
              et vos clients ne sont visibles que par votre équipe.
            </p>
          </article>
        </div>
      </section>

      {/* Appel final */}
      <section className="mx-auto w-full max-w-5xl px-4 pb-14 sm:pb-20">
        <div className="rounded-3xl bg-brand-900 px-6 py-10 text-center text-white sm:px-10">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Prêt à mettre votre commerce en ligne ?
          </h2>
          <p className="mx-auto mt-2 max-w-md text-base text-brand-100">
            Créez votre compte, puis votre boutique. Quelques minutes suffisent.
          </p>
          <Link href="/register" className="btn-primary mx-auto mt-6 !bg-white !text-brand-800 hover:!bg-brand-50">
            Créer mon entreprise <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
