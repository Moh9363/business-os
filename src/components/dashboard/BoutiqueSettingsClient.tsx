"use client";

import { useState } from "react";
import { geoSchema, CONTINENTS } from "@/lib/validation";
import type { Business } from "@/lib/types";

export function BoutiqueSettingsClient({
  business,
  configured,
}: {
  business: Business | null;
  configured: boolean;
}) {
  const [continent, setContinent] = useState(business?.continent ?? "");
  const [region, setRegion] = useState(business?.region ?? "");
  const [district, setDistrict] = useState(business?.district ?? "");
  const [city, setCity] = useState(business?.city ?? "");
  const [locality, setLocality] = useState(business?.locality ?? "");
  const [neighbourhood, setNeighbourhood] = useState(business?.neighbourhood ?? "");
  const [latitude, setLatitude] = useState(business?.latitude != null ? String(business.latitude) : "");
  const [longitude, setLongitude] = useState(business?.longitude != null ? String(business.longitude) : "");
  const [publicLocationLabel, setPublicLocationLabel] = useState(business?.public_location_label ?? "");
  const [logoUrl, setLogoUrl] = useState(business?.logo_url ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setIsError(false);
    if (!configured) {
      setIsError(true);
      setStatus("Supabase n'est pas configuré : les réglages ne peuvent pas être enregistrés.");
      return;
    }
    const parsed = geoSchema.safeParse({
      continent,
      region,
      district,
      city,
      locality,
      neighbourhood,
      latitude: latitude.trim() === "" ? null : Number(latitude),
      longitude: longitude.trim() === "" ? null : Number(longitude),
      public_location_label: publicLocationLabel,
    });
    if (!parsed.success) {
      setIsError(true);
      setStatus(parsed.error.issues[0]?.message ?? "Données invalides.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/businesses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          logo_url: logoUrl.trim() === "" ? null : logoUrl.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setIsError(true);
        setStatus(data.error ?? "Enregistrement impossible.");
        return;
      }
      setIsError(false);
      setStatus("Localisation et logo enregistrés. Votre vitrine affiche uniquement la ville ou la région.");
    } catch {
      setIsError(true);
      setStatus("Enregistrement impossible (réseau).");
    } finally {
      setSaving(false);
    }
  }

  const disabled = !configured || saving;

  return (
    <form onSubmit={onSubmit} className="card space-y-4" noValidate>
      <div>
        <label className="label" htmlFor="shop-logo">URL du logo (l&apos;envoi d&apos;images n&apos;est pas encore branché)</label>
        <input id="shop-logo" type="url" className="input" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://…" disabled={disabled} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="shop-continent">Continent</label>
          <select id="shop-continent" className="input" value={continent} onChange={(e) => setContinent(e.target.value)} disabled={disabled}>
            <option value="">— Non renseigné —</option>
            {CONTINENTS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="shop-region">Région / État</label>
          <input id="shop-region" className="input" value={region} onChange={(e) => setRegion(e.target.value)} disabled={disabled} />
        </div>
        <div>
          <label className="label" htmlFor="shop-district">District / département</label>
          <input id="shop-district" className="input" value={district} onChange={(e) => setDistrict(e.target.value)} disabled={disabled} />
        </div>
        <div>
          <label className="label" htmlFor="shop-city">Ville</label>
          <input id="shop-city" className="input" value={city} onChange={(e) => setCity(e.target.value)} disabled={disabled} />
        </div>
        <div>
          <label className="label" htmlFor="shop-locality">Localité / commune</label>
          <input id="shop-locality" className="input" value={locality} onChange={(e) => setLocality(e.target.value)} disabled={disabled} />
        </div>
        <div>
          <label className="label" htmlFor="shop-neighbourhood">Quartier</label>
          <input id="shop-neighbourhood" className="input" value={neighbourhood} onChange={(e) => setNeighbourhood(e.target.value)} disabled={disabled} />
        </div>
        <div>
          <label className="label" htmlFor="shop-lat">Latitude (facultative)</label>
          <input id="shop-lat" type="number" step="any" className="input" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="Ex. 5.6037" disabled={disabled} />
        </div>
        <div>
          <label className="label" htmlFor="shop-lng">Longitude (facultative)</label>
          <input id="shop-lng" type="number" step="any" className="input" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="Ex. -0.1870" disabled={disabled} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="shop-public-label">Libellé public de localisation (facultatif)</label>
        <input id="shop-public-label" className="input" value={publicLocationLabel} onChange={(e) => setPublicLocationLabel(e.target.value)} placeholder="Ex. Accra, Greater Accra" disabled={disabled} />
        <p className="mt-1 text-sm text-neutral-600">S&apos;il est vide, la ville et la région sont affichées.</p>
      </div>
      {status && (
        <p role="status" className={`rounded-xl p-3 text-sm ${isError ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800"}`}>
          {status}
        </p>
      )}
      <button type="submit" disabled={disabled} className="btn-primary">
        {saving ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
