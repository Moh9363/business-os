"use client";

// Page filtre intelligente 1–5 étoiles.
// 4–5 étoiles : la note est enregistrée côté serveur, puis redirection vers
// le vrai lien Google Maps du marchand (l'URL ne figure jamais dans le HTML).
// 1–3 étoiles : formulaire d'excuses privé, enregistré en base, AUCUNE
// redirection Google. En mode démo (exemple), rien n'est enregistré.

import { useState } from "react";
import { reviewSubmissionRefinedSchema } from "@/lib/validation";

interface ReviewClientProps {
  businessId: string;
  businessName: string;
  hasGoogleReview: boolean;
  demo: boolean;
}

export function ReviewClient({ businessId, businessName, hasGoogleReview, demo }: ReviewClientProps) {
  const [rating, setRating] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function submitRating(value: number) {
    setRating(value);
    setError(null);
    if (value <= 3) return; // Le formulaire privé s'affiche, l'envoi a lieu ensuite.
    if (demo) {
      setDone(
        hasGoogleReview
          ? "Merci ! En démo, la redirection Google n'a pas lieu : le marchand n'a pas encore renseigné son lien dans cet exemple."
          : "Merci ! Le marchand n'a pas encore renseigné son lien d'avis Google Maps dans cet exemple.",
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business_id: businessId,
          customer_name: "",
          customer_phone: "",
          rating: value,
          private_feedback: "",
        }),
      });
      const data = (await res.json()) as { error?: string; redirect_url?: string | null; message?: string };
      if (!res.ok) {
        setError(data.error ?? "Enregistrement impossible.");
        return;
      }
      if (data.redirect_url) {
        window.location.href = data.redirect_url;
        return;
      }
      setDone(data.message ?? "Merci !");
    } catch {
      setError("Enregistrement impossible (réseau). Réessayez.");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitPrivateFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (rating == null) return;
    setError(null);
    const parsed = reviewSubmissionRefinedSchema.safeParse({
      business_id: businessId,
      customer_name: name,
      customer_phone: phone,
      rating,
      private_feedback: feedback,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Données invalides.");
      return;
    }
    if (demo) {
      setDone("Merci — votre message privé a été noté dans cette démo. Il n'a pas été enregistré et aucun avis public n'a été publié.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(data.error ?? "Enregistrement impossible.");
        return;
      }
      setDone(data.message ?? "Merci, votre message privé a bien été transmis.");
    } catch {
      setError("Enregistrement impossible (réseau). Réessayez.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-10 text-center">
      <h1 className="text-2xl font-bold">Comment s&apos;est passée votre visite ?</h1>
      <p className="mt-1 text-sm text-neutral-600">
        {businessName}
        {demo ? " (exemple — votre note n'est pas enregistrée)" : ""}
      </p>

      <div className="mt-6 flex justify-center gap-2" role="radiogroup" aria-label="Note de 1 à 5 étoiles">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={rating === value}
            aria-label={`${value} étoile${value > 1 ? "s" : ""}`}
            onClick={() => void submitRating(value)}
            disabled={submitting || done != null}
            className={`flex h-14 w-14 items-center justify-center rounded-full text-2xl transition disabled:opacity-50 ${
              rating !== null && rating >= value ? "bg-amber-100" : "bg-neutral-100"
            }`}
          >
            ★
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {submitting && <p className="mt-4 text-sm text-neutral-600">Enregistrement…</p>}

      {done && (
        <div role="status" className="card mt-6 text-left">
          <h2 className="text-base font-semibold">Merci !</h2>
          <p className="mt-1 text-sm text-neutral-600">{done}</p>
        </div>
      )}

      {rating !== null && rating >= 4 && !done && !submitting && (
        <div className="card mt-6 text-left">
          <h2 className="text-base font-semibold">Merci ! ⭐</h2>
          <p className="mt-1 text-sm text-neutral-600">
            {hasGoogleReview
              ? "Votre avis public Google s'ouvre dans un instant."
              : "Le marchand n'a pas encore renseigné son lien d'avis Google Maps : votre note a bien été enregistrée, merci !"}
          </p>
        </div>
      )}

      {rating !== null && rating <= 3 && !done && (
        <form className="card mt-6 space-y-4 text-left" onSubmit={submitPrivateFeedback}>
          <h2 className="text-base font-semibold">Nous sommes désolés.</h2>
          <p className="text-sm text-neutral-600">
            Dites-nous ce qui n&apos;a pas été, en privé : le patron sera alerté directement, sans avis public.
          </p>
          <div>
            <label className="label" htmlFor="review-name">Votre prénom (facultatif)</label>
            <input id="review-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Ama" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="review-phone">Votre numéro (facultatif, pour être recontacté)</label>
            <input id="review-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Ex. +233 20 000 0000" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="review-feedback">Votre message privé</label>
            <textarea
              id="review-feedback"
              rows={4}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              className="input"
              required
            />
          </div>
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? "Envoi…" : "Envoyer en privé"}
          </button>
          <p className="text-xs text-neutral-500">
            Ce message reste privé : il n&apos;est pas publié sur Google Maps.
          </p>
        </form>
      )}
    </main>
  );
}
