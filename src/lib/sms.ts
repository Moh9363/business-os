// Interface d'envoi SMS (Arkesel / mNotify) — Ghana.
// AUCUN faux envoi : si les clés d'environnement sont absentes, l'appel
// lève SmsNotConfiguredError et l'interface doit afficher le bouton
// « Recharger mes SMS » / le message de configuration manquante.
// Le décompte du portefeuille (sms_balance) se fait côté appelant, après
// un envoi confirmé, jamais avant.

export class SmsNotConfiguredError extends Error {
  constructor(message = "SMS non configuré : clé API ou expéditeur manquant (voir .env.example).") {
    super(message);
    this.name = "SmsNotConfiguredError";
  }
}

export interface SendSmsParams {
  to: string;
  message: string;
}

export interface SmsResult {
  provider: string;
  messageId?: string;
}

export function getSmsProvider(): "arkesel" | "mnotify" {
  return process.env.SMS_PROVIDER === "mnotify" ? "mnotify" : "arkesel";
}

export async function sendSms(params: SendSmsParams): Promise<SmsResult> {
  const provider = getSmsProvider();

  if (provider === "arkesel") {
    const apiKey = process.env.ARKESEL_API_KEY;
    const sender = process.env.ARKESEL_SENDER_ID;
    if (!apiKey || !sender) throw new SmsNotConfiguredError();
    // Appel Arkesel à implémenter au moment de la configuration réelle :
    // POST https://sms.arkesel.com/api/v2/sms/send avec api_key, from, to, sms.
    throw new Error(
      "Envoi Arkesel non implémenté : fournisseur configuré mais appel API à brancher (voir README).",
    );
  }

  const apiKey = process.env.MNOTIFY_API_KEY;
  const sender = process.env.MNOTIFY_SENDER_ID;
  if (!apiKey || !sender) throw new SmsNotConfiguredError();
  // Appel mNotify à implémenter au moment de la configuration réelle.
  throw new Error(
    "Envoi mNotify non implémenté : fournisseur configuré mais appel API à brancher (voir README).",
  );
}
