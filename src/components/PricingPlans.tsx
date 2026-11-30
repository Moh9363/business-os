"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { formatPlanPrice, type PlanDefinition } from "@/lib/pricing";

/**
 * Grille des plans d'abonnement. Aucun paiement réel n'est branché :
 * le bouton « S'abonner » affiche un message clair au lieu d'échouer
 * silencieusement (le checkout Paystack de la plateforme reste à brancher
 * — voir README, variables PAYSTACK_PLATFORM_*).
 */
export function PricingPlans({
  plans,
  paymentsConfigured,
}: {
  plans: PlanDefinition[];
  paymentsConfigured: boolean;
}) {
  const [noticedPlan, setNoticedPlan] = useState<string | null>(null);

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {plans.map((plan) => (
        <article
          key={plan.id}
          className={`card flex flex-col ${plan.recommended ? "border-brand-500 ring-1 ring-brand-500" : "card-hover"}`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold">{plan.name}</h3>
            {plan.recommended && <span className="chip">Le plus complet</span>}
          </div>
          <p className="mt-1 text-sm text-neutral-600">{plan.tagline}</p>
          <p className={`mt-4 font-extrabold tracking-tight ${plan.recommended ? "text-3xl" : "text-2xl"}`}>
            {formatPlanPrice(plan)}
          </p>
          <p className="text-xs text-neutral-500">
            {plan.priceGhs === null
              ? "Tarif en cours de confirmation — aucun paiement n'est demandé."
              : `par période de facturation, en ${plan.currency}.`}
          </p>
          <ul className="mt-4 flex-1 space-y-2">
            {plan.features.map((feature) => (
              <li key={feature} className="flex gap-2 text-sm text-neutral-700">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                {feature}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn-primary mt-5"
            onClick={() => setNoticedPlan(plan.id)}
            aria-describedby={`notice-${plan.id}`}
          >
            S&apos;abonner
          </button>
          {noticedPlan === plan.id && (
            <p id={`notice-${plan.id}`} role="status" className="mt-3 rounded-xl bg-accent-50 p-3 text-sm text-accent-700">
              {paymentsConfigured
                ? "L'achat d'abonnement sera activé prochainement. Votre compte reste utilisable : créez votre boutique et explorez le tableau de bord."
                : "Le paiement en ligne sera activé prochainement — contactez-nous pour être prévenu. Aucun paiement n'est encaissé pour le moment."}
            </p>
          )}
        </article>
      ))}
    </div>
  );
}
