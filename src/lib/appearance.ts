// Apparence de la boutique : palette fermée de couleurs primaires.
// Seules ces 8 couleurs sont acceptées (validation côté application ET
// contrainte CHECK en base) : aucun CSS libre fourni par le marchand
// n'est jamais injecté dans la vitrine. Tant que le marchand n'a rien
// choisi (primary_color null), la vitrine garde la couleur actuelle
// de la marque.

export interface PaletteColor {
  id: string;
  name: string;
  hex: string;
}

export const APPEARANCE_PALETTE: PaletteColor[] = [
  { id: "vert-profond", name: "Vert profond", hex: "#166534" },
  { id: "vert-foret", name: "Vert forêt", hex: "#14532d" },
  { id: "bleu-nuit", name: "Bleu nuit", hex: "#1e3a5f" },
  { id: "bordeaux", name: "Bordeaux", hex: "#7f1d2d" },
  { id: "violet", name: "Violet", hex: "#5b21b6" },
  { id: "turquoise", name: "Turquoise", hex: "#0f766e" },
  { id: "orange-brule", name: "Orange brûlé", hex: "#c2410c" },
  { id: "ardoise", name: "Ardoise", hex: "#334155" },
];

/** Couleur de la marque quand le marchand n'a rien choisi. */
export const DEFAULT_PRIMARY_COLOR = "#166534";

const PALETTE_HEXES = new Set(APPEARANCE_PALETTE.map((c) => c.hex.toLowerCase()));

/** Vrai uniquement pour une couleur exacte de la palette (insensible à la casse). */
export function isPaletteColor(value: string | null | undefined): boolean {
  if (!value) return false;
  return PALETTE_HEXES.has(value.trim().toLowerCase());
}

/** Couleur effective de la vitrine : choix du marchand, sinon la marque. */
export function resolvePrimaryColor(primaryColor: string | null | undefined): string {
  if (isPaletteColor(primaryColor)) {
    return (primaryColor as string).trim().toLowerCase();
  }
  return DEFAULT_PRIMARY_COLOR;
}

/** Assombrit un hex #RRGGBB d'un facteur (0..1), pour le survol des boutons. */
export function darkenHex(hex: string, factor = 0.8): string {
  const clean = hex.replace("#", "");
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor));
  const toHex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Variables CSS à poser sur le conteneur de la vitrine (.shop-theme). */
export function shopThemeStyle(primaryColor: string | null | undefined): Record<string, string> {
  const primary = resolvePrimaryColor(primaryColor);
  return {
    "--shop-primary": primary,
    "--shop-primary-dark": darkenHex(primary),
  };
}
