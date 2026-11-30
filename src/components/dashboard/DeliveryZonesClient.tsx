"use client";

import { useState, type FormEvent } from "react";
import { formatCurrency } from "@/lib/currency";
import type { DeliveryZone } from "@/lib/types";
import { deliveryZoneSchema } from "@/lib/validation";

const emptyForm = { name: "", fee: "", min_order: "", estimated_days: "", pickup: false, is_active: true };

export function DeliveryZonesClient({
  currency,
  initialZones,
  configured,
}: {
  currency: string;
  initialZones: DeliveryZone[];
  configured: boolean;
}) {
  const [zones, setZones] = useState<DeliveryZone[]>(initialZones);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setMessage(null);
    const parsed = deliveryZoneSchema.safeParse({
      name: form.name,
      fee: Number(form.fee),
      min_order: form.min_order === "" ? 0 : Number(form.min_order),
      estimated_days: form.estimated_days,
      pickup: form.pickup,
      is_active: form.is_active,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Données invalides.");
      return;
    }
    setSaving(true);
    try {
      if (!configured) {
        const created: DeliveryZone = {
          id: `exemple-${Date.now()}`,
          business_id: "",
          name: parsed.data.name,
          fee: parsed.data.fee,
          min_order: parsed.data.min_order ?? 0,
          estimated_days: parsed.data.estimated_days || null,
          pickup: parsed.data.pickup ?? false,
          is_active: parsed.data.is_active ?? true,
        };
        setZones((prev) => [created, ...prev]);
        setForm(emptyForm);
        setMessage("Zone ajoutée en mode Exemple uniquement.");
        return;
      }
      const res = await fetch("/api/delivery-zones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json()) as { zone?: DeliveryZone; error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Création impossible.");
        return;
      }
      if (data.zone) setZones((prev) => [data.zone as DeliveryZone, ...prev]);
      setForm(emptyForm);
      setMessage("Zone ajoutée.");
    } catch {
      setFormError("Création impossible (réseau).");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(zone: DeliveryZone) {
    if (!window.confirm(`Supprimer la zone « ${zone.name} » ?`)) return;
    if (!configured) {
      setZones((prev) => prev.filter((z) => z.id !== zone.id));
      return;
    }
    const res = await fetch("/api/delivery-zones", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: zone.id }),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      setMessage(data.error ?? "Suppression impossible.");
      return;
    }
    setZones((prev) => prev.filter((z) => z.id !== zone.id));
    setMessage("Zone supprimée.");
  }

  async function toggleActive(zone: DeliveryZone) {
    if (!configured) {
      setZones((prev) => prev.map((z) => (z.id === zone.id ? { ...z, is_active: !z.is_active } : z)));
      return;
    }
    const res = await fetch("/api/delivery-zones", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: zone.id, is_active: !zone.is_active }),
    });
    if (!res.ok) {
      setMessage("Modification impossible.");
      return;
    }
    setZones((prev) => prev.map((z) => (z.id === zone.id ? { ...z, is_active: !z.is_active } : z)));
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="card space-y-4" noValidate>
        <h2 className="text-base font-semibold">Nouvelle zone</h2>
        <div>
          <label className="label" htmlFor="zone-name">Nom de la zone *</label>
          <input id="zone-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex. Accra centre, Tema, Retrait sur place" required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="zone-fee">Frais ({currency}) *</label>
            <input id="zone-fee" type="number" min="0" step="0.01" inputMode="decimal" className="input" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} required />
          </div>
          <div>
            <label className="label" htmlFor="zone-min">Commande minimum ({currency})</label>
            <input id="zone-min" type="number" min="0" step="0.01" inputMode="decimal" className="input" value={form.min_order} onChange={(e) => setForm({ ...form, min_order: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="zone-days">Délai estimé</label>
          <input id="zone-days" className="input" value={form.estimated_days} onChange={(e) => setForm({ ...form, estimated_days: e.target.value })} placeholder="Ex. Le jour même, 2 à 3 jours" />
        </div>
        <label className="flex min-h-[48px] items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={form.pickup} onChange={(e) => setForm({ ...form, pickup: e.target.checked })} className="h-5 w-5" />
          Retrait sur place (pas de livraison)
        </label>
        {formError && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{formError}</p>
        )}
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Enregistrement…" : "Ajouter la zone"}
        </button>
      </form>

      {message && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}

      {zones.length === 0 ? (
        <div className="card text-center">
          <p className="text-sm text-neutral-600">Aucune zone définie. Les acheteurs verront vos zones sur votre vitrine.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {zones.map((zone) => (
            <li key={zone.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {zone.name}
                    {zone.pickup && <span className="ml-2 text-sm font-normal text-neutral-600">(retrait)</span>}
                    {!zone.is_active && <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-600">Inactive</span>}
                  </p>
                  <p className="mt-1 text-sm text-neutral-600">
                    Frais : {formatCurrency(zone.fee, currency as "GHS")}
                    {zone.min_order > 0 && ` — minimum : ${formatCurrency(zone.min_order, currency as "GHS")}`}
                    {zone.estimated_days && ` — ${zone.estimated_days}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn-secondary" onClick={() => void toggleActive(zone)}>
                    {zone.is_active ? "Désactiver" : "Activer"}
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => void onDelete(zone)}>
                    Supprimer
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
