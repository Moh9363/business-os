"use client";

import { EmptyState } from "@/components/ConfigWarning";

export default function CrmPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Clients (mini-CRM)</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Numéros collectés via les 4 modules, meilleurs clients (VIP) et campagnes SMS groupées.
        </p>
      </div>
      <EmptyState
        title="Aucun client (exemple)"
        description="Les contacts apparaîtront ici automatiquement à partir des commandes, avis et billets — sans inventer de numéros. Aucun contact réel n’est présent dans cette version."
      />
      <form className="card space-y-4" onSubmit={(e) => e.preventDefault()}>
        <div>
          <label className="label" htmlFor="campaign">Message de campagne SMS (exemple)</label>
          <textarea id="campaign" rows={3} placeholder="Exemple : Promotion ce week-end…" className="input" />
        </div>
        <button type="submit" className="btn-primary">Envoyer la campagne (à brancher)</button>
        <p className="text-xs text-neutral-500">Chaque SMS décrémente sms_balance de 1. Solde à 0 : envoi bloqué, bouton « Recharger mes SMS ».</p>
      </form>
    </div>
  );
}
