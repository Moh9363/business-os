// Adaptateur Paystack (BYOG) — clés du MARCHAND, jamais de la plateforme.
// La plateforme ne touche pas à l'argent des ventes : les paiements
// Paystack vont directement sur le compte du marchand, via ses clés.
// Chaque appel est côté serveur uniquement ; la clé secrète est déchiffrée
// (AES-GCM) juste avant l'appel et n'est jamais renvoyée au navigateur.
// Stripe et Flutterwave n'ont pas d'adaptateur dans cette version :
// voir la page Paiements (« intégration à venir »).

const PAYSTACK_API = "https://api.paystack.co";

/** Devises prises en charge par Paystack, en plus petite unité (×100). */
const SUBUNIT_CURRENCIES = new Set(["GHS", "NGN", "KES", "ZAR", "USD", "GBP", "EUR"]);

export function paystackMinorUnits(amount: number, currency: string): number {
  if (!SUBUNIT_CURRENCIES.has(currency)) {
    throw new Error(
      `Devise ${currency} non prise en charge par Paystack : utilisez Mobile Money direct ou espèces pour cette boutique.`,
    );
  }
  return Math.round(amount * 100);
}

export interface PaystackInitializeResult {
  authorization_url: string;
  access_code: string;
  reference: string;
}

export async function initializePaystackTransaction(args: {
  secretKey: string;
  email: string;
  amount: number;
  currency: string;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, string>;
}): Promise<PaystackInitializeResult> {
  const response = await fetch(`${PAYSTACK_API}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${args.secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: args.email,
      amount: paystackMinorUnits(args.amount, args.currency),
      currency: args.currency,
      reference: args.reference,
      callback_url: args.callbackUrl,
      metadata: args.metadata,
    }),
  });
  const payload = (await response.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: PaystackInitializeResult;
  } | null;
  if (!response.ok || !payload?.status || !payload.data) {
    throw new Error(payload?.message ?? "Initialisation Paystack impossible.");
  }
  return payload.data;
}

export interface PaystackVerifyResult {
  status: string;
  reference: string;
  amount: number;
  currency: string;
}

/** Vérification serveur-à-serveur d'une transaction (webhook + retour). */
export async function verifyPaystackTransaction(
  secretKey: string,
  reference: string,
): Promise<PaystackVerifyResult> {
  const response = await fetch(
    `${PAYSTACK_API}/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${secretKey}` },
    },
  );
  const payload = (await response.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: { status?: string; reference?: string; amount?: number; currency?: string };
  } | null;
  if (!response.ok || !payload?.status || !payload.data) {
    throw new Error(payload?.message ?? "Vérification Paystack impossible.");
  }
  return {
    status: String(payload.data.status ?? ""),
    reference: String(payload.data.reference ?? reference),
    amount: Number(payload.data.amount ?? 0),
    currency: String(payload.data.currency ?? ""),
  };
}
