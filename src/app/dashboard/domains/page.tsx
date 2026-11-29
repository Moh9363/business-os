"use client";

import { useState, type FormEvent } from "react";
import { calculateClientPriceGhs } from "@/lib/registrar";

export default function DomainsPage() {
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    // Recherche registrar à brancher : sans clés, searchDomain() lèverait
    // RegistrarNotConfiguredError. On n'affiche ici qu'un calcul d'exemple.
    const examplePrice = calculateClientPriceGhs(10, 15, 150);
    setMessage(
      `Recherche non effectuée : le registrar n’est pas configuré (voir .env.example). ` +
        `À titre d’exemple de calcul de marge uniquement : 10 USD × 15 GHS + 150 GHS = ${examplePrice} GHS pour « ${query || "exemple.com"} ».`,
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Noms de domaine</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Recherchez, achetez et connectez automatiquement un domaine à votre boutique.
          Prix client = (prix API USD × taux USD/GHS) + commission fixe. Vous ne voyez que le prix final en GHS.
        </p>
      </div>
      <form onSubmit={onSubmit} className="card space-y-4">
        <div>
          <label className="label" htmlFor="domain">Nom de domaine recherché</label>
          <input id="domain" type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ex. chez-akua.com" className="input" />
        </div>
        <button type="submit" className="btn-primary">Rechercher (à brancher)</button>
        {message && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
      </form>
      <section className="card">
        <h2 className="text-base font-semibold">Après paiement (flux automatisé, à brancher)</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-neutral-600">
          <li>Achat du domaine via l’API registrar (Porkbun / Dynadot).</li>
          <li>Configuration DNS automatique (CNAME vers notre serveur).</li>
          <li>Déclaration sur Cloudflare for SaaS (Custom Hostnames) pour le certificat SSL.</li>
          <li>Mise à jour de <code>custom_domain</code> et <code>domain_expires_at</code> (+1 an) dans Supabase.</li>
        </ol>
      </section>
    </div>
  );
}
