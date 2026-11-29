// Interface registrar de noms de domaine (Porkbun / Dynadot).
// AUCUN achat réel tant que les clés sont absentes : les fonctions lèvent
// RegistrarNotConfiguredError. Le calcul de marge, lui, est purement
// arithmétique et testable sans clé.
//
// Prix client = (prix API USD × taux USD/GHS) + commission fixe (GHS).
// Le client ne voit que le prix final en GHS.

export class RegistrarNotConfiguredError extends Error {
  constructor(
    message = "Registrar non configuré : clés API manquantes (voir .env.example).",
  ) {
    super(message);
    this.name = "RegistrarNotConfiguredError";
  }
}

export interface DomainSearchResult {
  domain: string;
  available: boolean;
  /** Prix API en USD, si fourni par le registrar. */
  priceUsd?: number;
  /** Prix final client en GHS (marge incluse), si le prix API est connu. */
  priceGhs?: number;
}

export function calculateClientPriceGhs(
  priceUsd: number,
  usdGhsRate: number,
  commissionGhs: number,
): number {
  return Math.round((priceUsd * usdGhsRate + commissionGhs) * 100) / 100;
}

export function getRegistrarConfig() {
  const provider = process.env.DOMAIN_REGISTRAR === "dynadot" ? "dynadot" : "porkbun";
  const commissionGhs = Number(process.env.DOMAIN_COMMISSION_GHS ?? "150");
  const usdGhsRate = Number(process.env.USD_GHS_RATE ?? "15");
  return { provider, commissionGhs, usdGhsRate };
}

export async function searchDomain(domain: string): Promise<DomainSearchResult> {
  const { provider } = getRegistrarConfig();
  const configured =
    provider === "porkbun"
      ? Boolean(process.env.PORKBUN_API_KEY && process.env.PORKBUN_SECRET_KEY)
      : Boolean(process.env.DYNADOT_API_KEY);
  if (!configured) throw new RegistrarNotConfiguredError();
  // Appel registrar à brancher au moment de la configuration réelle.
  throw new Error(`Recherche de domaine (${provider}) pour ${domain} non implémentée : à brancher avec les clés réelles.`);
}

export async function purchaseDomain(_domain: string): Promise<{ domain: string; expiresAt: string }> {
  const { provider } = getRegistrarConfig();
  const configured =
    provider === "porkbun"
      ? Boolean(process.env.PORKBUN_API_KEY && process.env.PORKBUN_SECRET_KEY)
      : Boolean(process.env.DYNADOT_API_KEY);
  if (!configured) throw new RegistrarNotConfiguredError();
  // Étapes après paiement Paystack validé (à brancher) :
  // 1. achat via API registrar, 2. DNS CNAME, 3. Cloudflare for SaaS,
  // 4. mise à jour de businesses.custom_domain / domain_expires_at (+1 an).
  throw new Error(`Achat de domaine (${provider}) non implémenté : à brancher avec les clés réelles.`);
}
