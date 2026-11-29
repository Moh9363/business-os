"use client";

// Dashboard Avis : configuration du lien Google, préparation de l'invitation
// SMS (message préparé + copie, AUCUN envoi réel sans clé SMS), et liste des
// demandes reçues avec alerte sur les notes 1-3 non traitées.

import { useState } from "react";
import { ConfigWarning, EmptyState } from "@/components/ConfigWarning";
import { buildReviewInviteMessage, whatsappShareLink } from "@/lib/shop-helpers";
import { googleReviewUrlSchema, reviewInviteSchema } from "@/lib/validation";
import type { Business, ReviewRequest } from "@/lib/types";

interface ReviewsClientProps {
  business: Business;
  initialRequests: ReviewRequest[];
  configured: boolean;
  demo: boolean;
}

export function ReviewsClient({ business, initialRequests, configured, demo }: ReviewsClientProps) {
  const [googleUrl, setGoogleUrl] = useState(business.google_review_url ?? "");
  const [googleSaved, setGoogleSaved] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [savingGoogle, setSavingGoogle] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [phone, setPhone] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [invite, setInvite] = useState<{ message: string; link: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [requests] = useState<ReviewRequest[]>(initialRequests);
  const lowRatings = requests.filter((r) => r.rating != null && r.rating <= 3);
  const highRatings = requests.filter((r) => r.rating != null && r.rating >= 4);

  async function saveGoogleUrl(e: React.FormEvent) {
    e.preventDefault();
    setGoogleError(null);
    setGoogleSaved(null);
    const parsed = googleReviewUrlSchema.safeParse({ google_review_url: googleUrl });
    if (!parsed.success) {
      setGoogleError(parsed.error.issues[0]?.message ?? "Lien invalide.");
      return;
    }
    if (demo || !configured) {
      setGoogleSaved("Lien noté en démo (exemple) : il sera enregistré quand Supabase sera configuré.");
      return;
    }
    setSavingGoogle(true);
    try {
      const res = await fetch("/api/business/review-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ google_review_url: parsed.data.google_review_url }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setGoogleError(data.error ?? "Enregistrement impossible.");
      } else {
        setGoogleSaved("Lien d'avis Google Maps enregistré.");
      }
    } catch {
      setGoogleError("Enregistrement impossible (réseau).");
    } finally {
      setSavingGoogle(false);
    }
  }

  function prepareInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);
    setCopied(false);
    const parsed = reviewInviteSchema.safeParse({ customer_name: firstName, customer_phone: phone });
    if (!parsed.success) {
      setInviteError(parsed.error.issues[0]?.message ?? "Données invalides.");
      return;
    }
    const origin = window.location.origin;
    const link = `${origin}/review/${encodeURIComponent(business.slug)}`;
    setInvite({ message: buildReviewInviteMessage(business.name, link), link });
  }

  async function copyInvite() {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.message);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-4">
      {!configured && (
        <ConfigWarning message="Supabase n'est pas configuré : les demandes ci-dessous sont des exemples, l'invitation prépare seulement un message, aucun SMS n'est envoyé." />
      )}
      {demo && configured && (
        <ConfigWarning message="Aucune entreprise trouvée pour ce compte : affichage d'exemple uniquement." />
      )}

      <section className="card space-y-4">
        <h2 className="text-base font-semibold">Lien direct d&apos;avis Google Maps</h2>
        <p className="text-sm text-neutral-600">
          Collez le lien direct fourni par Google Maps pour votre établissement. Les clients qui notent 4 ou 5 étoiles y seront redirigés.
        </p>
        <form onSubmit={saveGoogleUrl} className="space-y-3">
          <div>
            <label className="label" htmlFor="google-review-url">Lien Google Maps</label>
            <input
              id="google-review-url"
              type="url"
              value={googleUrl}
              onChange={(e) => setGoogleUrl(e.target.value)}
              placeholder="https://g.page/r/…"
              className="input"
            />
          </div>
          {googleError && <p role="alert" className="text-sm text-red-700">{googleError}</p>}
          {googleSaved && <p role="status" className="text-sm text-green-800">{googleSaved}</p>}
          <button type="submit" className="btn-primary" disabled={savingGoogle}>
            {savingGoogle ? "Enregistrement…" : "Enregistrer le lien Google"}
          </button>
        </form>
        <p className="text-xs text-neutral-500">
          Solde SMS : {business.sms_balance} SMS. L&apos;envoi réel nécessite les clés SMS et un solde &gt; 0 (voir Recharger mes SMS).
        </p>
      </section>

      <section className="card space-y-4">
        <h2 className="text-base font-semibold">Envoyer une demande d&apos;avis</h2>
        <p className="text-sm text-neutral-600">
          Entrez le prénom et le numéro du client. Le message SMS est préparé ci-dessous : aucun envoi automatique n&apos;a lieu sans les clés SMS configurées.
        </p>
        <form onSubmit={prepareInvite} className="space-y-3">
          <div>
            <label className="label" htmlFor="review-first-name">Prénom du client</label>
            <input id="review-first-name" type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Exemple : Ama" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="review-phone">Numéro du client</label>
            <input id="review-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Ex. +233 20 000 0000" className="input" />
          </div>
          {inviteError && <p role="alert" className="text-sm text-red-700">{inviteError}</p>}
          <button type="submit" className="btn-primary">Préparer le message SMS</button>
        </form>
        {invite && (
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
            <p className="text-sm font-medium">Message préparé (non envoyé) :</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-neutral-700">{invite.message}</p>
            <p className="mt-2 break-all text-xs text-neutral-500">{invite.link}</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button type="button" className="btn-secondary" onClick={copyInvite}>
                {copied ? "Message copié ✓" : "Copier le message"}
              </button>
              <a className="btn-secondary" href={whatsappShareLink(invite.message)} target="_blank" rel="noreferrer">
                Partager sur WhatsApp
              </a>
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              L&apos;envoi SMS réel (Arkesel / mNotify) sera branché quand les clés seront configurées. Aucune demande n&apos;est enregistrée tant que le client n&apos;a pas noté.
            </p>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">
          Demandes reçues ({requests.length}) — {highRatings.length} note(s) 4–5 étoiles, {lowRatings.length} plainte(s) privée(s) 1–3 étoiles
        </h2>
        {lowRatings.length > 0 && (
          <div role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            <strong>À traiter en privé :</strong> {lowRatings.length} client(s) a/ont laissé une note de 1 à 3 étoiles. Contactez-les directement, sans avis public.
          </div>
        )}
        {requests.length === 0 ? (
          <EmptyState
            title="Aucune demande d'avis"
            description="Les notes et plaintes privées (review_requests) s'afficheront ici."
          />
        ) : (
          <ul className="space-y-3">
            {requests.map((r) => (
              <li key={r.id} className="card">
                <p className="font-semibold">
                  {r.customer_name ?? "Client"} {r.rating != null ? `— ${r.rating} / 5 ★` : ""}
                  {r.redirected_to_google && <span className="ml-2 text-xs font-medium text-green-800">→ Google Maps</span>}
                  {r.rating != null && r.rating <= 3 && (
                    <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Plainte privée</span>
                  )}
                </p>
                {r.private_feedback && <p className="mt-1 text-sm text-neutral-700">{r.private_feedback}</p>}
                <p className="mt-1 text-xs text-neutral-500">
                  {new Date(r.created_at).toLocaleString("fr-FR")}
                  {r.customer_phone ? ` — ${r.customer_phone}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
