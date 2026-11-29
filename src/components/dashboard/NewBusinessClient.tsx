"use client";

// Création de la première entreprise : nom, nom court (slug), pays, devise,
// numéro WhatsApp (facultatif) et modules à activer. Aucune donnée réelle
// n'est pré-remplie : tout est saisi par l'utilisateur. Si Supabase n'est
// pas configuré, le formulaire est désactivé et aucune création n'a lieu.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfigWarning } from "@/components/ConfigWarning";
import { COUNTRIES, CURRENCIES, currencyForCountry, type CountryCode, type CurrencyCode } from "@/lib/currency";
import { MODULES, type ActiveModules, type ModuleId } from "@/lib/modules";
import { businessSchema } from "@/lib/validation";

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
  const [modules, setModules] = useState<ActiveModules>({
    catalog: true,
    pos: false,
    reviews: false,
    tickets: false,
  });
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

  function toggleModule(id: ModuleId, checked: boolean) {
    setModules((prev) => ({ ...prev, [id]: checked }));
  }

  async function submitBusiness(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!configured) {
      setFormError("Supabase n'est pas configuré : l'entreprise ne peut pas être créée.");
      return;
    }
    const parsed = businessSchema.safeParse({
      name,
      slug,
      country_code: countryCode,
      currency,
      phone_whatsapp: phoneWhatsapp,
      active_modules: modules,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Données d'entreprise invalides.");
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
        setFormError(data.error ?? "Création de l'entreprise impossible.");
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
        <ConfigWarning message="Supabase n’est pas configuré : aucune entreprise réelle ne peut être créée. Configurez Supabase, puis revenez ici." />
      )}

      <section className="card space-y-4">
        <h2 className="text-base font-semibold">Votre entreprise</h2>
        <form onSubmit={submitBusiness} className="space-y-3">
          <div>
            <label className="label" htmlFor="business-name">Nom de l’entreprise</label>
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
              Votre vitrine sera visible sur <span className="font-medium">/shop/{slug || "votre-nom-court"}</span>.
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
            <legend className="label">Modules à activer</legend>
            <div className="space-y-2">
              {MODULES.map((module) => (
                <label key={module.id} className="flex min-h-[48px] items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1 h-5 w-5 shrink-0"
                    checked={modules[module.id] === true}
                    onChange={(e) => toggleModule(module.id, e.target.checked)}
                    disabled={disabled}
                  />
                  <span>
                    <span className="font-medium">{module.title}</span>
                    <span className="block text-neutral-600">{module.description}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-sm text-neutral-600">
              Le catalogue est activé par défaut. Les modules décochés restent verrouillés et
              s’activent par abonnement depuis le tableau de bord.
            </p>
          </fieldset>

          {formError && (
            <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              {formError}
            </p>
          )}

          <button type="submit" className="btn-primary" disabled={disabled}>
            {saving ? "Création…" : "Créer mon entreprise"}
          </button>
        </form>
      </section>
    </div>
  );
}
