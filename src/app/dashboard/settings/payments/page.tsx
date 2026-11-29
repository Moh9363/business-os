"use client";

import { useState, type FormEvent } from "react";
import { z } from "zod";

const paymentSchema = z.object({
  provider: z.enum(["paystack", "stripe", "flutterwave", "momo_direct", "cash"]),
  publicKey: z.string().optional(),
  secretKey: z.string().optional(),
  momoNumber: z.string().optional(),
  momoName: z.string().optional(),
  momoNetwork: z.enum(["MTN", "Telecel", "AT"]).optional(),
});

export default function PaymentsSettingsPage() {
  const [provider, setProvider] = useState("momo_direct");
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const parsed = paymentSchema.safeParse({
      provider: data.get("provider"),
      publicKey: data.get("publicKey") || undefined,
      secretKey: data.get("secretKey") || undefined,
      momoNumber: data.get("momoNumber") || undefined,
      momoName: data.get("momoName") || undefined,
      momoNetwork: data.get("momoNetwork") || undefined,
    });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? "Données invalides.");
      return;
    }
    // Sauvegarde à brancher : la clé secrète doit être chiffrée AES-GCM
    // côté serveur (src/lib/crypto.ts) avant stockage dans payment_settings.
    setMessage(
      "Configuration non enregistrée dans cette version : la sauvegarde chiffrée (AES-GCM) et Supabase restent à brancher. Ne saisissez aucune vraie clé ici pour l’instant.",
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Paiements du marchand (BYOG)</h1>
        <p className="mt-1 text-sm text-neutral-600">
          La plateforme ne touche pas à l’argent de vos ventes. Configurez votre propre passerelle ;
          votre clé secrète sera chiffrée (AES-GCM) avant stockage.
        </p>
      </div>
      <form onSubmit={onSubmit} className="card space-y-4">
        <div>
          <label className="label" htmlFor="provider">Mode d’encaissement</label>
          <select id="provider" name="provider" value={provider} onChange={(e) => setProvider(e.target.value)} className="input">
            <option value="paystack">Automatique — Paystack</option>
            <option value="stripe">Automatique — Stripe</option>
            <option value="flutterwave">Automatique — Flutterwave</option>
            <option value="momo_direct">Semi-automatique — Mobile Money direct / Cash</option>
            <option value="cash">Cash uniquement</option>
          </select>
        </div>

        {(provider === "paystack" || provider === "stripe" || provider === "flutterwave") && (
          <>
            <div>
              <label className="label" htmlFor="publicKey">Clé publique</label>
              <input id="publicKey" name="publicKey" type="text" autoComplete="off" className="input" placeholder="Clé publique de votre compte passerelle" />
            </div>
            <div>
              <label className="label" htmlFor="secretKey">Clé secrète (chiffrée avant stockage)</label>
              <input id="secretKey" name="secretKey" type="password" autoComplete="off" className="input" placeholder="Jamais affichée en clair" />
            </div>
            <p className="text-sm text-neutral-500">
              URL de webhook dédiée (à configurer chez votre passerelle) :{" "}
              <code>/api/webhooks/merchant/[business_id]</code>
            </p>
          </>
        )}

        {(provider === "momo_direct" || provider === "cash") && (
          <>
            <div>
              <label className="label" htmlFor="momoNumber">Numéro Mobile Money</label>
              <input id="momoNumber" name="momoNumber" type="tel" className="input" placeholder="Ex. +233 … (votre vrai numéro, à saisir par vous)" />
            </div>
            <div>
              <label className="label" htmlFor="momoName">Nom sur le compte MoMo</label>
              <input id="momoName" name="momoName" type="text" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="momoNetwork">Réseau</label>
              <select id="momoNetwork" name="momoNetwork" className="input" defaultValue="MTN">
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

        {message && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
        <button type="submit" className="btn-primary">Enregistrer (à brancher)</button>
      </form>
    </div>
  );
}
