"use client";

// Création d'une boutique : nom, nom court (slug), pays, devise,
// numéro WhatsApp (facultatif) et localisation structurée (facultative).
// Aucune donnée réelle n'est pré-remplie : tout est saisi par l'utilisateur.
// Si Supabase n'est pas configuré, le formulaire est désactivé et aucune
// création n'a lieu. La migration 0003 doit être appliquée pour les champs
// géographiques et le programme de lancement.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfigWarning } from "@/components/ConfigWarning";
import { COUNTRIES, CURRENCIES, currencyForCountry, type CountryCode, type CurrencyCode } from "@/lib/currency";
import { businessSchema, CONTINENTS } from "@/lib/validation";

function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

export function NewBusinessClient({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [countryCode, setCountryCode] = useState<CountryCode>("GH");
  const [currency, setCurrency] = useState<CurrencyCode>("GHS");
  const [phoneWhatsapp, setPhoneWhatsapp] = useState("");
  const [continent, setContinent] = useState("");
  const [region, setRegion] = useState("");
  const [city, setCity] = useState("");
  const [locality, setLocality] = useState("");
  const [neighbourhood, setNeighbourhood] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  function handleCountryChange(value: CountryCode) {
    setCountryCode(value);
    setCurrency(currencyForCountry(value));
  }

  async function submitBusiness(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!configured) {
      setFormError("Supabase n'est pas configuré : la boutique ne peut pas être créée.");
      return;
    }
    const parsed = businessSchema.safeParse({
      name,
      slug,
      country_code: countryCode,
      currency,
      phone_whatsapp: phoneWhatsapp,
      continent,
      region,
      city,
      locality,
      neighbourhood,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Données de boutique invalides.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/businesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json()) as { error?: string; slug?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Création de la boutique impossible.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setFormError("Création impossible (réseau).");
    } finally {
      setSaving(false);
    }
  }

  const disabled = !configured || saving;

  return (
    <div className="space-y-4">
      {!configured && (
        <ConfigWarning message="Supabase n’est pas configuré : aucune boutique réelle ne peut être créée. Configurez Supabase, puis revenez ici." />
      )}

      <section className="card space-y-4">
        <h2 className="text-base font-semibold">Votre boutique</h2>
        <form onSubmit={submitBusiness} className="space-y-3">
          <div>
            <label className="label" htmlFor="business-name">Nom de la boutique</label>
            <input
              id="business-name"
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Ex. Chez Akua"
              className="input"
              disabled={disabled}
            />
          </div>

          <div>
            <label className="label" htmlFor="business-slug">Nom court (adresse de la vitrine)</label>
            <input
              id="business-slug"
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase());
              }}
              placeholder="ex. chez-akua"
              className="input"
              disabled={disabled}
            />
            <p className="mt-1 text-sm text-neutral-600">
              Votre vitrine sera visible sur <span className="font-medium">/shop/{slug || "votre-nom-court"}</span> et,
              une fois le domaine principal choisi, sur <span className="font-medium">{slug || "votre-nom-court"}.plateforme</span>.
              Minuscules, chiffres et tirets uniquement.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="business-country">Pays</label>
              <select
                id="business-country"
                value={countryCode}
                onChange={(e) => handleCountryChange(e.target.value as CountryCode)}
                className="input"
                disabled={disabled}
              >
                {COUNTRIES.map((country) => (
                  <option key={country.code} value={country.code}>
                    {country.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="business-currency">Devise</label>
              <select
                id="business-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="input"
                disabled={disabled}
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="business-whatsapp">Numéro WhatsApp (facultatif)</label>
            <input
              id="business-whatsapp"
              type="tel"
              value={phoneWhatsapp}
              onChange={(e) => setPhoneWhatsapp(e.target.value)}
              placeholder="Ex. +233 20 000 0000"
              className="input"
              disabled={disabled}
            />
            <p className="mt-1 text-sm text-neutral-600">
              Utilisé pour recevoir les alertes de commande et contacter vos clients.
            </p>
          </div>

          <fieldset>
            <legend className="label">Localisation (facultative, pour le catalogue central)</legend>
            <p className="mb-3 text-sm text-neutral-600">
              Seule la ville ou la région sera affichée en public, jamais votre adresse exacte.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="business-continent">Continent</label>
                <select id="business-continent" value={continent} onChange={(e) => setContinent(e.target.value)} className="input" disabled={disabled}>
                  <option value="">— Non renseigné —</option>
                  {CONTINENTS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="business-region">Région / État</label>
                <input id="business-region" type="text" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Ex. Greater Accra" className="input" disabled={disabled} />
              </div>
              <div>
                <label className="label" htmlFor="business-city">Ville</label>
                <input id="business-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex. Accra" className="input" disabled={disabled} />
              </div>
              <div>
                <label className="label" htmlFor="business-locality">Localité / commune</label>
                <input id="business-locality" type="text" value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="Ex. Madina" className="input" disabled={disabled} />
              </div>
              <div>
                <label className="label" htmlFor="business-neighbourhood">Quartier</label>
                <input id="business-neighbourhood" type="text" value={neighbourhood} onChange={(e) => setNeighbourhood(e.target.value)} placeholder="Ex. East Legon" className="input" disabled={disabled} />
              </div>
            </div>
          </fieldset>

          {formError && (
            <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              {formError}
            </p>
          )}

          <button type="submit" className="btn-primary" disabled={disabled}>
            {saving ? "Création…" : "Créer ma boutique"}
          </button>
        </form>
      </section>
    </div>
  );
}
