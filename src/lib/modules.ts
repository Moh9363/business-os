// Définition des 4 modules à la carte + helpers de verrouillage.
// active_modules est stocké en JSONB sur businesses :
//   {"catalog": true, "pos": false, "reviews": false, "tickets": false}

export type ModuleId = "catalog" | "pos" | "reviews" | "tickets";

export interface ModuleDefinition {
  id: ModuleId;
  title: string;
  description: string;
  href: string;
  priceLabel: string;
}

export const MODULES: ModuleDefinition[] = [
  {
    id: "catalog",
    title: "Catalogue & Commandes",
    description: "Boutique en ligne, panier, commandes WhatsApp / Mobile Money et reçu numérique.",
    href: "/dashboard/catalog",
    priceLabel: "Inclus dans l'abonnement",
  },
  {
    id: "pos",
    title: "Caisse POS",
    description: "Caisse cloud anti-vol, stock en temps réel, dépenses et bénéfice net.",
    href: "/pos",
    priceLabel: "Module payant",
  },
  {
    id: "reviews",
    title: "Avis Google Maps",
    description: "Envois SMS d'avis, page filtre 1–5 étoiles, plaintes privées.",
    href: "/dashboard/reviews",
    priceLabel: "Module payant",
  },
  {
    id: "tickets",
    title: "Billetterie & Scanner QR",
    description: "Événements, billets infalsifiables et scanner caméra à l'entrée.",
    href: "/dashboard/events",
    priceLabel: "Module payant",
  },
];

export type ActiveModules = Partial<Record<ModuleId, boolean>>;

export function isModuleActive(
  activeModules: ActiveModules | null | undefined,
  moduleId: ModuleId,
): boolean {
  return activeModules?.[moduleId] === true;
}

/** Valeur par défaut quand active_modules est absent (nouvelle entreprise). */
export const DEFAULT_ACTIVE_MODULES: ActiveModules = {
  catalog: true,
  pos: false,
  reviews: false,
  tickets: false,
};

/** Tous les modules déverrouillés : compte propriétaire de la plateforme
 * (voir PLATFORM_OWNER_EMAIL, appliqué dans POST /api/businesses). */
export const ALL_MODULES_ACTIVE: ActiveModules = {
  catalog: true,
  pos: true,
  reviews: true,
  tickets: true,
};
