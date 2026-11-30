"use client";

import { useEffect, useState, type FormEvent } from "react";
import { paymentSettingsSchema } from "@/lib/validation";
import type { GatewayProvider } from "@/lib/types";

interface LoadedSettings {
  provider: GatewayProvider | null;
  public_key: string | null;
  momo_number: string | null;
  momo_name: string | null;
  momo_network: string | null;
  has_secret_key: boolean;
}

export default function PaymentsSettingsPage() {
  const [provider, setProvider] = useState<string>("momo_direct");
  const [loaded, setLoaded] = useState<LoadedSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/payment-settings");
        const data = (await res.json()) as { settings?: LoadedSettings; error?: string };
        if (res.ok && data.settings) {
          setLoaded(data.settings);
          if (data.settings.provider) setProvider(data.settings.provider);
        }
      } catch {
        // La page reste utilisable : l'enregistrement affichera l'erreur.
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setIsError(false);
    const data = new FormData(event.currentTarget);
    const parsed = paymentSettingsSchema.safeParse({
      provider: data.get("provider"),
      publicKey: data.get("publicKey") || undefined,
      secretKey: data.get("secretKey") || undefined,
      momoNumber: data.get("momoNumber") || undefined,
      momoName: data.get("momoName") || undefined,
      momoNetwork: data.get("momoNetwork") || undefined,
    });
    if (!parsed.success) {
      setIsError(true);
      setMessage(parsed.error.issues[0]?.message ?? "Données invalides.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/payment-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = (await res.json()) as { error?: string; has_secret_key?: boolean };
      if (!res.ok) {
        setIsError(true);
        setMessage(result.error ?? "Enregistrement impossible.");
        return;
      }
      setIsError(false);
      setMessage(
        parsed.data.provider === "paystack"
          ? "Configuration Paystack enregistrée. La clé secrète est chiffrée (AES-GCM) côté serveur et ne sera jamais réaffichée."
          : "Configuration enregistrée. La plateforme ne touche pas à l'argent de vos ventes.",
      );
      setLoaded((prev) => ({
        provider: parsed.data.provider as GatewayProvider,
        public_key: parsed.data.publicKey || prev?.public_key || null,
        momo_number: parsed.data.momoNumber || null,
        momo_name: parsed.data.momoName || null,
        momo_network: parsed.data.momoNetwork || null,
        has_secret_key: Boolean(result.has_secret_key),
      }));
      // Ne jamais garder la clé secrète dans le formulaire après envoi.
      const secretInput = event.currentTarget.querySelector<HTMLInputElement>("#secretKey");
      if (secretInput) secretInput.value = "";
    } catch {
      setIsError(true);
      setMessage("Enregistrement impossible (réseau).");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Paiements du marchand (BYOG)</h1>
        <p className="mt-1 text-sm text-neutral-600">
          La plateforme ne touche pas à l’argent de vos ventes. Configurez votre propre passerelle ;
          votre clé secrète est chiffrée (AES-GCM) avant stockage et n&apos;est jamais affichée.
          Sans passerelle, le paiement à la livraison et le Mobile Money direct fonctionnent.
        </p>
        {loading ? (
          <p className="mt-2 text-sm text-neutral-500">Chargement de votre configuration…</p>
        ) : loaded ? (
          <p className="mt-2 rounded-xl bg-green-50 p-3 text-sm text-green-800">
            Configuration enregistrée : {loaded.provider ?? "aucune"}
            {loaded.has_secret_key ? " — clé secrète chiffrée enregistrée (jamais affichée)." : ""}
            {loaded.momo_number ? ` — MoMo : ${loaded.momo_number}.` : ""}
          </p>
        ) : (
          <p className="mt-2 text-sm text-neutral-600">Aucune configuration enregistrée pour le moment.</p>
        )}
      </div>
      <form onSubmit={onSubmit} className="card space-y-4">
        <div>
          <label className="label" htmlFor="provider">Mode d’encaissement</label>
          <select id="provider" name="provider" value={provider} onChange={(e) => setProvider(e.target.value)} className="input">
            <option value="paystack">Automatique — Paystack</option>
            <option value="stripe">Stripe — intégration à venir</option>
            <option value="flutterwave">Flutterwave — intégration à venir</option>
            <option value="momo_direct">Semi-automatique — Mobile Money direct / Cash</option>
            <option value="cash">Cash uniquement</option>
          </select>
        </div>

        {(provider === "stripe" || provider === "flutterwave") && (
          <p role="note" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            Intégration à venir : {provider === "stripe" ? "Stripe" : "Flutterwave"} ne peut pas encore encaisser
            automatiquement sur cette plateforme. Utilisez Paystack ou Mobile Money direct pour l&apos;instant.
            Aucune clé ne sera enregistrée pour ce fournisseur.
          </p>
        )}

        {provider === "paystack" && (
          <>
            <div>
              <label className="label" htmlFor="publicKey">Clé publique Paystack</label>
              <input id="publicKey" name="publicKey" type="text" autoComplete="off" className="input" placeholder="pk_…" defaultValue={loaded?.public_key ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="secretKey">
                Clé secrète Paystack {loaded?.has_secret_key ? "(déjà enregistrée, chiffrée — laissez vide pour la conserver)" : "(chiffrée avant stockage)"}
              </label>
              <input id="secretKey" name="secretKey" type="password" autoComplete="off" className="input" placeholder="sk_… — jamais affichée en clair" />
            </div>
            <p className="text-sm text-neutral-500">
              URL de webhook dédiée (à configurer chez Paystack, avec votre identifiant de boutique) :{" "}
              <code>/api/webhooks/merchant/[business_id]</code>. La signature est vérifiée (HMAC-SHA512) avant
              toute confirmation de commande.
            </p>
          </>
        )}

        {(provider === "momo_direct" || provider === "cash") && (
          <>
            <div>
              <label className="label" htmlFor="momoNumber">Numéro Mobile Money</label>
              <input id="momoNumber" name="momoNumber" type="tel" className="input" placeholder="Ex. +233 … (votre vrai numéro, à saisir par vous)" defaultValue={loaded?.momo_number ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="momoName">Nom sur le compte MoMo</label>
              <input id="momoName" name="momoName" type="text" className="input" defaultValue={loaded?.momo_name ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="momoNetwork">Réseau</label>
              <select id="momoNetwork" name="momoNetwork" className="input" defaultValue={loaded?.momo_network ?? "MTN"}>
                <option value="MTN">MTN</option>
                <option value="Telecel">Telecel</option>
                <option value="AT">AT (AirtelTigo)</option>
              </select>
            </div>
            <p className="text-sm text-neutral-500">
              À la commande, l’acheteur voit vos instructions de transfert ; vous cliquez ensuite sur
              « Valider le paiement » pour déclencher la déduction du stock.
            </p>
          </>
        )}

        {message && (
          <p role="status" className={`rounded-xl p-3 text-sm ${isError ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800"}`}>
            {message}
          </p>
        )}
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Enregistrement…" : "Enregistrer"}
        </button>
      </form>
    </div>
  );
}
