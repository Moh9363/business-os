"use client";

// Page publique d'achat de billets : choix de la catégorie, nom + téléphone,
// montant (libre si la catégorie est à 0), mode de paiement du marchand.
// L'achat crée des billets avec qr_token unique côté serveur. Le paiement
// via passerelle reste à brancher ; MoMo Direct / Cash = instructions du
// marchand + validation par le marchand. Aucun faux paiement ici.

import { useMemo, useState } from "react";
import Link from "next/link";
import { ConfigWarning } from "@/components/ConfigWarning";
import { formatCurrency } from "@/lib/currency";
import { buildTicketMessage, whatsappShareLink } from "@/lib/shop-helpers";
import { ticketPurchaseSchema } from "@/lib/validation";
import type { BusinessEvent, PaymentSettingsPublic } from "@/lib/types";

interface EventClientProps {
  event: BusinessEvent;
  businessName: string;
  currency: string;
  paymentSettings: PaymentSettingsPublic | null;
  demo: boolean;
}

interface CreatedTicket {
  id: string;
  ticket_type: string;
  amount_paid: number;
  qr_token: string;
  ticket_url: string;
}

export function EventClient({ event, businessName, currency, paymentSettings, demo }: EventClientProps) {
  const [ticketType, setTicketType] = useState(event.ticket_types[0]?.name ?? "");
  const [quantity, setQuantity] = useState(1);
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [amount, setAmount] = useState<number | "">("");
  const [paymentMethod, setPaymentMethod] = useState<"momo" | "cash" | "card">("momo");
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedTicket[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const selected = useMemo(
    () => event.ticket_types.find((t) => t.name === ticketType),
    [event.ticket_types, ticketType],
  );
  const isFreeAmount = selected?.price === 0;
  const unitPrice = selected?.price ?? 0;
  const totalDue = isFreeAmount ? (typeof amount === "number" ? amount : 0) : unitPrice * quantity;
  const amountToPay = isFreeAmount
    ? typeof amount === "number"
      ? amount
      : 0
    : unitPrice * quantity;

  async function submitPurchase(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNote(null);
    const parsed = ticketPurchaseSchema.safeParse({
      event_id: event.id,
      ticket_type: ticketType,
      buyer_name: buyerName,
      buyer_phone: buyerPhone,
      amount_paid: amountToPay,
      quantity,
      payment_method: paymentMethod,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Données invalides.");
      return;
    }
    if (demo) {
      setError("Démo (exemple) : l'achat n'est pas enregistré. Branchez Supabase pour vendre de vrais billets.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json()) as {
        error?: string;
        tickets?: CreatedTicket[];
        note?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Achat impossible.");
        return;
      }
      setCreated(data.tickets ?? []);
      setNote(data.note ?? null);
    } catch {
      setError("Achat impossible (réseau). Réessayez.");
    } finally {
      setSubmitting(false);
    }
  }

  if (created.length > 0) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return (
      <div className="space-y-4">
        <div className="card">
          <h2 className="text-base font-semibold">Vos billets sont créés ✓</h2>
          <p className="mt-1 text-sm text-neutral-600">{note}</p>
          <ul className="mt-3 space-y-3">
            {created.map((ticket) => {
              const ticketUrl = `${origin}${ticket.ticket_url}`;
              const message = buildTicketMessage(
                businessName,
                event.title,
                ticket.ticket_type,
                formatCurrency(ticket.amount_paid, currency as "GHS"),
                ticketUrl,
                ticket.qr_token,
              );
              return (
                <li key={ticket.id} className="rounded-2xl border border-neutral-200 p-4">
                  <p className="font-semibold">
                    {ticket.ticket_type} — {formatCurrency(ticket.amount_paid, currency as "GHS")}
                  </p>
                  <p className="mt-1 break-all font-mono text-sm">Code : {ticket.qr_token}</p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Link className="btn-secondary" href={ticket.ticket_url}>
                      Voir le billet numérique
                    </Link>
                    <a className="btn-secondary" href={whatsappShareLink(message)} target="_blank" rel="noreferrer">
                      Partager sur WhatsApp
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-sm text-neutral-600">
            Présentez chaque billet à l&apos;entrée : il sera scanné une seule fois.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {demo && (
        <ConfigWarning message="Exemple uniquement : aucun billet réel n'est vendu ici, Supabase n'est pas configuré." />
      )}
      <form className="card space-y-4" onSubmit={submitPurchase}>
        <fieldset>
          <legend className="label">Catégorie de billet</legend>
          <div className="flex flex-col gap-2">
            {event.ticket_types.map((type) => (
              <label
                key={type.name}
                className={`flex min-h-[56px] cursor-pointer items-center justify-between rounded-xl border px-4 py-3 ${
                  ticketType === type.name ? "border-brand-600 bg-brand-50" : "border-neutral-300"
                }`}
              >
                <span className="flex items-center gap-2 text-base font-medium">
                  <input
                    type="radio"
                    name="ticket-type"
                    checked={ticketType === type.name}
                    onChange={() => setTicketType(type.name)}
                    className="h-5 w-5"
                  />
                  {type.name}
                  {type.quantity != null && <span className="text-xs text-neutral-500">(max {type.quantity})</span>}
                </span>
                <span className="font-semibold">
                  {type.price === 0 ? "Montant libre" : formatCurrency(type.price, currency as "GHS")}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="label" htmlFor="ticket-qty">Nombre de billets (1 à 10)</label>
          <input
            id="ticket-qty"
            type="number"
            min={1}
            max={10}
            value={quantity}
            onChange={(e) => setQuantity(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
            className="input"
          />
        </div>

        <div>
          <label className="label" htmlFor="buyer-name">Votre nom</label>
          <input id="buyer-name" type="text" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} placeholder="Ex. Ama Mensah" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="buyer-phone">Votre numéro de téléphone</label>
          <input id="buyer-phone" type="tel" value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} placeholder="Ex. +233 20 000 0000" className="input" />
        </div>

        {isFreeAmount ? (
          <div>
            <label className="label" htmlFor="ticket-amount">Montant de votre contribution ({currency})</label>
            <input
              id="ticket-amount"
              type="number"
              min={0}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="Ex. 30"
              className="input"
            />
          </div>
        ) : (
          <p className="text-base">
            Total à payer : <strong>{formatCurrency(totalDue, currency as "GHS")}</strong>
          </p>
        )}

        <div>
          <label className="label" htmlFor="ticket-payment">Mode de paiement</label>
          <select id="ticket-payment" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as "momo" | "cash" | "card")} className="input">
            <option value="momo">Mobile Money</option>
            <option value="cash">Espèces (à l&apos;entrée / au marchand)</option>
            <option value="card">Carte</option>
          </select>
        </div>

        {paymentSettings?.momo_number ? (
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm">
            <p className="font-medium">Paiement Mobile Money du marchand :</p>
            <p className="mt-1">
              {paymentSettings.momo_network ?? "Mobile Money"} — {paymentSettings.momo_number}
              {paymentSettings.momo_name ? ` (${paymentSettings.momo_name})` : ""}
            </p>
            <p className="mt-1 text-neutral-600">
              Envoyez {formatCurrency(amountToPay, currency as "GHS")} puis faites valider votre paiement par le marchand.
            </p>
          </div>
        ) : (
          <p className="text-sm text-neutral-600">
            Aucun numéro Mobile Money n&apos;est configuré par le marchand pour cet événement : contactez-le pour confirmer votre paiement.
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Création…" : `Acheter ${quantity} billet(s)`}
        </button>
        <p className="text-xs text-neutral-500">
          Le paiement via la passerelle du marchand (Paystack / Stripe / Flutterwave) sera branché quand ses clés seront configurées.
        </p>
      </form>
    </div>
  );
}
