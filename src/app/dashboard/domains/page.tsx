"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";

// Domaines — mode manuel vérifié uniquement. Aucun achat automatique :
// le vendeur achète son domaine chez son registrar habituel, puis le
// connecte ici avec un CNAME. Le statut "pending" signifie "déclaré,
// en attente de vérification DNS" ; la vérification automatique et
// l'achat via registrar ne sont pas branchés (voir README).

export default function DomainsPage() {
  const [slug, setSlug] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [domainStatus, setDomainStatus] = useState<string>("none");
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      if (typeof window === "undefined") return;
      try {
        const supabase = createClient();
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) return;
        const { data } = await supabase
          .from("businesses")
          .select("slug, custom_domain, domain_status")
          .eq("owner_id", userData.user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data) {
          const row = data as Record<string, unknown>;
          setSlug(String(row.slug ?? ""));
          setCustomDomain(String(row.custom_domain ?? ""));
          setDomainStatus(String(row.domain_status ?? "none"));
        }
      } catch {
        // Affichage par défaut, l'enregistrement affichera l'erreur.
      }
    }
    void load();
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setIsError(false);
    setSaving(true);
    try {
      const res = await fetch("/api/businesses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ custom_domain: customDomain.trim() === "" ? null : customDomain.trim().toLowerCase() }),
      });
      const data = (await res.json()) as { error?: string; custom_domain?: string | null; domain_status?: string };
      if (!res.ok) {
        setIsError(true);
        setMessage(data.error ?? "Enregistrement impossible.");
        return;
      }
      setDomainStatus(data.domain_status ?? "pending");
      setMessage(
        customDomain.trim() === ""
          ? "Domaine personnalisé retiré. Votre boutique reste accessible par son sous-domaine."
          : "Domaine déclaré (en attente de vérification DNS). Configurez le CNAME ci-dessous, puis vérifiez que votre vitrine s'affiche sur ce domaine.",
      );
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
        <h1 className="text-2xl font-bold">Domaines</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Votre boutique a un sous-domaine gratuit. Vous pouvez aussi connecter un domaine que vous possédez déjà —
          manuellement, sans achat automatique sur cette plateforme.
        </p>
      </div>

      <section className="card">
        <h2 className="text-base font-semibold">Sous-domaine gratuit</h2>
        <p className="mt-1 text-sm text-neutral-600">
          {slug ? (
            <>
              Votre boutique : <code className="font-semibold">{slug}.plateforme</code> (le domaine principal de la
              plateforme sera confirmé avant le lancement public) et <code className="font-semibold">/shop/{slug}</code>.
            </>
          ) : (
            "Créez d'abord votre boutique pour connaître votre sous-domaine."
          )}
        </p>
      </section>

      <form onSubmit={onSubmit} className="card space-y-4">
        <h2 className="text-base font-semibold">Domaine personnalisé (connexion manuelle)</h2>
        <div>
          <label className="label" htmlFor="domain">Votre domaine</label>
          <input
            id="domain"
            type="text"
            value={customDomain}
            onChange={(e) => setCustomDomain(e.target.value)}
            placeholder="ex. www.chez-akua.com"
            className="input"
          />
          <p className="mt-1 text-sm text-neutral-600">
            Statut actuel :{" "}
            <strong>
              {domainStatus === "active"
                ? "vérifié"
                : domainStatus === "pending"
                  ? "déclaré, en attente de vérification DNS"
                  : domainStatus === "failed"
                    ? "échec de vérification"
                    : "aucun domaine personnalisé"}
            </strong>
            . Laissez vide pour retirer le domaine personnalisé.
          </p>
        </div>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Enregistrement…" : "Enregistrer mon domaine"}
        </button>
        {message && (
          <p role="status" className={`rounded-xl p-3 text-sm ${isError ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800"}`}>
            {message}
          </p>
        )}
      </form>

      <section className="card">
        <h2 className="text-base font-semibold">Connexion DNS, étape par étape</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-neutral-600">
          <li>Achetez votre domaine chez le registrar de votre choix (hors de cette plateforme).</li>
          <li>Chez votre registrar, créez un enregistrement CNAME qui pointe votre domaine vers le domaine principal de la plateforme.</li>
          <li>Déclarez le domaine ci-dessus et attendez la propagation DNS (jusqu&apos;à 24 h).</li>
          <li>Vérifiez que votre vitrine s&apos;affiche sur votre domaine. Le certificat SSL est fourni par l&apos;hébergement (Cloudflare) une fois le domaine rattaché.</li>
        </ol>
        <p className="mt-3 text-sm text-neutral-600">
          L&apos;achat automatique de domaine et la connexion automatique ne sont pas branchés dans cette version :
          aucune promesse d&apos;achat ou de connexion automatique n&apos;est faite ici.
        </p>
      </section>
    </div>
  );
}
