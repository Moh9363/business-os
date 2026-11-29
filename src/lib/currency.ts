// Multi-devises et multi-pays : chaque entreprise choisit son pays et sa devise.
// Les montants sont stockés en numeric(12,2) en base ; l'affichage seul est localisé.

export type CurrencyCode = "GHS" | "XOF" | "USD" | "EUR" | "NGN" | "KES" | "ZAR" | "GBP";
export type CountryCode = "GH" | "TG" | "CI" | "FR" | "NG" | "KE" | "ZA" | "US" | "GB";

export const COUNTRIES: { code: CountryCode; label: string; currency: CurrencyCode; locale: string }[] = [
  { code: "GH", label: "Ghana", currency: "GHS", locale: "en-GH" },
  { code: "TG", label: "Togo", currency: "XOF", locale: "fr-TG" },
  { code: "CI", label: "Côte d'Ivoire", currency: "XOF", locale: "fr-CI" },
  { code: "FR", label: "France", currency: "EUR", locale: "fr-FR" },
  { code: "NG", label: "Nigeria", currency: "NGN", locale: "en-NG" },
  { code: "KE", label: "Kenya", currency: "KES", locale: "en-KE" },
  { code: "ZA", label: "Afrique du Sud", currency: "ZAR", locale: "en-ZA" },
  { code: "US", label: "États-Unis", currency: "USD", locale: "en-US" },
  { code: "GB", label: "Royaume-Uni", currency: "GBP", locale: "en-GB" },
];

export const CURRENCIES: CurrencyCode[] = ["GHS", "XOF", "USD", "EUR", "NGN", "KES", "ZAR", "GBP"];

const LOCALE_BY_CURRENCY: Record<CurrencyCode, string> = {
  GHS: "en-GH",
  XOF: "fr-TG",
  USD: "en-US",
  EUR: "fr-FR",
  NGN: "en-NG",
  KES: "en-KE",
  ZAR: "en-ZA",
  GBP: "en-GB",
};

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = "GHS",
  locale?: string,
): string {
  try {
    return new Intl.NumberFormat(locale ?? LOCALE_BY_CURRENCY[currency], {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "XOF" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function currencyForCountry(countryCode: CountryCode): CurrencyCode {
  return COUNTRIES.find((c) => c.code === countryCode)?.currency ?? "GHS";
}
