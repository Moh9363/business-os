"use client";

// Dashboard Événements : création / modification d'événements avec
// catégories de billets (Standard, VIP, montant libre), liste des
// événements et des billets vendus (statut de scan). Aucune vente réelle
// n'est inventée : en démo, les listes sont des exemples étiquetés.

import { useState } from "react";
import Link from "next/link";
import { ConfigWarning, EmptyState } from "@/components/ConfigWarning";
import { formatCurrency } from "@/lib/currency";
import { eventSchema, type TicketTypeFormValues } from "@/lib/validation";
import type { BusinessEvent, Ticket } from "@/lib/types";

interface EventsClientProps {
  currency: string;
  initialEvents: BusinessEvent[];
  initialTickets: Ticket[];
  configured: boolean;
  demo: boolean;
}

const EMPTY_TYPE: TicketTypeFormValues = { name: "", price: 0, quantity: null };

function toInputDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16);
}

export function EventsClient({ currency, initialEvents, initialTickets, configured, demo }: EventsClientProps) {
  const [events, setEvents] = useState<BusinessEvent[]>(initialEvents);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [location, setLocation] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [ticketTypes, setTicketTypes] = useState<TicketTypeFormValues[]>([
    { name: "Standard", price: 50, quantity: null },
    { name: "VIP", price: 120, quantity: null },
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [formOk, setFormOk] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function startEdit(event: BusinessEvent) {
    setEditingId(event.id);
    setTitle(event.title);
    setDescription(event.description ?? "");
    setEventDate(toInputDate(event.event_date));
    setLocation(event.location ?? "");
    setBannerUrl(event.banner_url ?? "");
    setIsActive(event.is_active);
    setTicketTypes(
      event.ticket_types.length > 0
        ? event.ticket_types.map((t) => ({ name: t.name, price: t.price, quantity: t.quantity }))
        : [{ ...EMPTY_TYPE }],
    );
    setFormError(null);
    setFormOk(null);
  }

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setEventDate("");
    setLocation("");
    setBannerUrl("");
    setIsActive(true);
    setTicketTypes([
      { name: "Standard", price: 50, quantity: null },
      { name: "VIP", price: 120, quantity: null },
    ]);
  }

  function updateType(index: number, patch: Partial<TicketTypeFormValues>) {
    setTicketTypes((prev) => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  }

  async function submitEvent(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormOk(null);
    const parsed = eventSchema.safeParse({
      title,
      description,
      event_date: eventDate ? new Date(eventDate).toISOString() : "",
      location,
      banner_url: bannerUrl,
      ticket_types: ticketTypes,
      is_active: isActive,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Données d'événement invalides.");
      return;
    }
    if (demo || !configured) {
      setFormOk("Événement noté en démo (exemple) : il sera enregistré quand Supabase sera configuré.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/events", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { ...parsed.data, id: editingId } : parsed.data),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Enregistrement impossible.");
        return;
      }
      setFormOk(editingId ? "Événement modifié." : "Événement créé.");
      resetForm();
    } catch {
      setFormError("Enregistrement impossible (réseau).");
    } finally {
      setSaving(false);
    }
  }

  const ticketsByEvent = new Map<string, Ticket[]>();
  for (const ticket of initialTickets) {
    const list = ticketsByEvent.get(ticket.event_id) ?? [];
    list.push(ticket);
    ticketsByEvent.set(ticket.event_id, list);
  }

  return (
    <div className="space-y-4">
      {!configured && (
        <ConfigWarning message="Supabase n'est pas configuré : les événements et billets ci-dessous sont des exemples, modifiables localement uniquement." />
      )}
      {demo && configured && (
        <ConfigWarning message="Aucune entreprise trouvée pour ce compte : affichage d'exemple uniquement." />
      )}

      <section className="card space-y-4">
        <h2 className="text-base font-semibold">{editingId ? "Modifier l'événement" : "Créer un événement"}</h2>
        <form onSubmit={submitEvent} className="space-y-3">
          <div>
            <label className="label" htmlFor="event-title">Titre</label>
            <input id="event-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Concert, collecte, conférence…" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="event-description">Description</label>
            <textarea id="event-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="input" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="event-date">Date et heure</label>
              <input id="event-date" type="datetime-local" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="event-location">Lieu</label>
              <input id="event-location" type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ex. Accra" className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="event-banner">URL de l&apos;affiche (facultatif)</label>
            <input id="event-banner" type="url" value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} placeholder="https://… (stockage R2 à brancher)" className="input" />
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-neutral-700">Catégories de billets</legend>
            <p className="text-xs text-neutral-500">Prix 0 = montant libre (collectes / cotisations). Quantité vide = illimitée.</p>
            {ticketTypes.map((type, index) => (
              <div key={index} className="flex flex-col gap-2 rounded-xl border border-neutral-200 p-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="label" htmlFor={`type-name-${index}`}>Nom</label>
                  <input
                    id={`type-name-${index}`}
                    type="text"
                    value={type.name}
                    onChange={(e) => updateType(index, { name: e.target.value })}
                    placeholder="Standard, VIP…"
                    className="input"
                  />
                </div>
                <div className="w-full sm:w-32">
                  <label className="label" htmlFor={`type-price-${index}`}>Prix ({currency})</label>
                  <input
                    id={`type-price-${index}`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={type.price}
                    onChange={(e) => updateType(index, { price: Number(e.target.value) })}
                    className="input"
                  />
                </div>
                <div className="w-full sm:w-32">
                  <label className="label" htmlFor={`type-qty-${index}`}>Quantité</label>
                  <input
                    id={`type-qty-${index}`}
                    type="number"
                    min={0}
                    step={1}
                    value={type.quantity ?? ""}
                    onChange={(e) => updateType(index, { quantity: e.target.value === "" ? null : Number(e.target.value) })}
                    placeholder="Illimitée"
                    className="input"
                  />
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setTicketTypes((prev) => prev.filter((_, i) => i !== index))}
                  disabled={ticketTypes.length <= 1}
                >
                  Retirer
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={() => setTicketTypes((prev) => [...prev, { ...EMPTY_TYPE }])}>
                Ajouter une catégorie
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setTicketTypes((prev) => [...prev, { name: "Montant libre (collecte)", price: 0, quantity: null }])}
              >
                Ajouter « montant libre »
              </button>
            </div>
          </fieldset>

          <label className="flex min-h-[48px] items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-5 w-5" />
            Événement actif (visible sur la page publique)
          </label>

          {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
          {formOk && <p role="status" className="text-sm text-green-800">{formOk}</p>}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? "Enregistrement…" : editingId ? "Modifier l'événement" : "Créer l'événement"}
            </button>
            {editingId && (
              <button type="button" className="btn-secondary" onClick={resetForm}>
                Annuler la modification
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Événements ({events.length})</h2>
        {events.length === 0 ? (
          <EmptyState
            title="Aucun événement"
            description="Créez votre premier événement avec le formulaire ci-dessus. Les billets génèrent un qr_token unique."
          />
        ) : (
          <ul className="space-y-3">
            {events.map((event) => {
              const sold = ticketsByEvent.get(event.id) ?? [];
              const scanned = sold.filter((t) => t.is_scanned).length;
              return (
                <li key={event.id} className="card space-y-2">
                  <p className="font-semibold">
                    {event.title}
                    {!event.is_active && <span className="ml-2 text-xs font-medium text-neutral-500">(inactif)</span>}
                  </p>
                  {event.description && <p className="text-sm text-neutral-600">{event.description}</p>}
                  <p className="text-sm text-neutral-600">
                    {event.event_date ? new Date(event.event_date).toLocaleString("fr-FR") : "Date à confirmer"}
                    {event.location ? ` — ${event.location}` : ""}
                  </p>
                  <p className="text-sm text-neutral-700">
                    Billets : {event.ticket_types.map((t) => `${t.name} — ${t.price === 0 ? "montant libre" : formatCurrency(t.price, currency as "GHS")}${t.quantity != null ? ` (max ${t.quantity})` : ""}`).join(" · ")}
                  </p>
                  <p className="text-sm text-neutral-600">
                    Vendus : {sold.length} — scannés : {scanned}
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button type="button" className="btn-secondary" onClick={() => startEdit(event)}>
                      Modifier
                    </button>
                    <Link className="btn-secondary" href={`/events/${event.id}`}>
                      Voir la page publique
                    </Link>
                    <Link className="btn-secondary" href="/scanner">
                      Ouvrir le scanner QR
                    </Link>
                  </div>
                  {sold.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-neutral-100 pt-2">
                      {sold.map((ticket) => (
                        <li key={ticket.id} className="text-sm">
                          {ticket.buyer_name} — {ticket.ticket_type} — {formatCurrency(ticket.amount_paid, currency as "GHS")}
                          {ticket.is_scanned ? (
                            <span className="ml-2 text-green-800">
                              Scanné{ticket.scanned_at ? ` le ${new Date(ticket.scanned_at).toLocaleString("fr-FR")}` : ""}
                            </span>
                          ) : (
                            <span className="ml-2 text-neutral-500">Non scanné</span>
                          )}
                          {" — "}
                          <Link className="underline" href={`/tickets/${ticket.qr_token}`}>
                            Voir le billet
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
