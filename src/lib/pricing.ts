// Tarification de la plateforme — CONFIGURATION À CONFIRMER.
// ============================================================
// TODO (Frederico) : renseigner les prix réels, la période de
// facturation et le nom commercial définitif AVANT tout lancement public.
// Tant que `priceGhs` vaut null, l'interface affiche « Prix à confirmer »
// et aucun paiement n'est encaissé. N'inventer AUCUN prix ici.
//
// Plans de la nouvelle stratégie (boutique uniquement, pas de modules,
// pas de SMS) :
// - Starter : boutique de base et gestion des produits.
// - Growth : fonctionnalités avancées, statistiques et outils commerciaux.
// - Business (Pro) : davantage de personnalisation, de capacité et
//   d'intégrations.
// Le checkout d'abonnement de la plateforme reste à brancher
// (variables PAYSTACK_PLATFORM_*) : aucun débit automatique.

export type PlanId = "starter" | "growth" | "business";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  tagline: string;
  features: string[];
  /** Prix en GHS — null = À CONFIRMER, jamais un prix inventé. */
  priceGhs: number | null;
  currency: string;
  recommended?: boolean;
}

export const PLANS: PlanDefinition[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "Votre boutique en ligne, simple et indépendante.",
    features: [
      "Boutique indépendante avec sous-domaine gratuit",
      "Catalogue de produits et gestion du stock",
      "Commandes et clients",
      "Paiement à la livraison et Mobile Money direct",
      "Partage sur WhatsApp et réseaux sociaux",
    ],
    priceGhs: null,
    currency: "GHS",
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "Faites grandir votre boutique et votre visibilité.",
    features: [
      "Tout Starter",
      "Publication volontaire au catalogue central",
      "Statistiques de ventes",
      "Zones de livraison et retrait sur place",
      "Domaine personnalisé",
    ],
    priceGhs: null,
    currency: "GHS",
    recommended: true,
  },
  {
    id: "business",
    name: "Business (Pro)",
    tagline: "Davantage de personnalisation, de capacité et d'intégrations.",
    features: [
      "Tout Growth",
      "Personnalisation avancée de la boutique",
      "Plus de produits et de capacité",
      "Intégrations de paiement (Paystack, puis Stripe et Flutterwave)",
      "Support prioritaire",
    ],
    priceGhs: null,
    currency: "GHS",
  },
];

/** Libellé de prix affiché — jamais un montant inventé. */
export function formatPlanPrice(plan: PlanDefinition): string {
  if (plan.priceGhs === null) return "Prix à confirmer";
  return `${plan.priceGhs} ${plan.currency}`;
}
