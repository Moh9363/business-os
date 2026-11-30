// Tarification de la plateforme — CONFIGURATION À CONFIRMER.
// ============================================================
// TODO (Frederico) : renseigner les prix réels en GHS, la période de
// facturation et le nom commercial définitif AVANT tout lancement public.
// Tant que `priceGhs` vaut null, l'interface affiche « Prix à confirmer »
// et aucun paiement n'est encaissé. N'inventer AUCUN prix ici.
//
// Structure des plans (tirée du cahier des charges) :
// - « 1 module » : un seul module au choix.
// - « 2 modules » : deux modules au choix.
// - « Pack complet » : les 4 modules.
// Chaque abonnement inclut 100 SMS (sms_balance), comme prévu
// initialement ; à 0 SMS, l'envoi est bloqué avec « Recharger mes SMS ».

import type { ModuleId } from "./modules";

export type PlanId = "one" | "two" | "full";

export interface PlanDefinition {
  id: PlanId;
  /** Nombre de modules inclus (4 = pack complet). */
  moduleCount: number;
  name: string;
  tagline: string;
  /** Modules couverts quand le plan est fixe ; null = au choix du marchand. */
  moduleIds: ModuleId[] | null;
  features: string[];
  /** Prix en GHS — null = À CONFIRMER, jamais un prix inventé. */
  priceGhs: number | null;
  currency: string;
  recommended?: boolean;
}

export const PLANS: PlanDefinition[] = [
  {
    id: "one",
    moduleCount: 1,
    name: "1 module",
    tagline: "Commencez par l'essentiel de votre activité.",
    moduleIds: null,
    features: [
      "Un module au choix",
      "Boutique ou caisse selon le module choisi",
      "100 SMS inclus par abonnement",
      "Support par e-mail",
    ],
    priceGhs: null,
    currency: "GHS",
  },
  {
    id: "two",
    moduleCount: 2,
    name: "2 modules",
    tagline: "Combinez vente en ligne et gestion sur place.",
    moduleIds: null,
    features: [
      "Deux modules au choix",
      "Données partagées entre vos modules",
      "100 SMS inclus par abonnement",
      "Support par e-mail",
    ],
    priceGhs: null,
    currency: "GHS",
  },
  {
    id: "full",
    moduleCount: 4,
    name: "Pack complet",
    tagline: "Toute la plateforme, sans compromis.",
    moduleIds: ["catalog", "pos", "reviews", "tickets"],
    features: [
      "Les 4 modules : catalogue, caisse POS, avis et billetterie",
      "100 SMS inclus par abonnement",
      "Domaine personnalisé (option)",
      "Support prioritaire",
    ],
    priceGhs: null,
    currency: "GHS",
    recommended: true,
  },
];

/** Libellé de prix affiché — jamais un montant inventé. */
export function formatPlanPrice(plan: PlanDefinition): string {
  if (plan.priceGhs === null) return "Prix à confirmer";
  return `${plan.priceGhs} ${plan.currency}`;
}
