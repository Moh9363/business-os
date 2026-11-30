"use client";

// Réglages d'apparence de la boutique : couleur (palette fermée),
// bannière (URL uniquement — l'upload d'images R2 n'est pas encore
// branché) et slogan. Aucune valeur réelle n'est pré-remplie au-delà
// des réglages déjà enregistrés par le marchand. Si Supabase n'est pas
// configuré, le formulaire est désactivé et rien n'est enregistré.

import { useState } from "react";
import Link from "next/link";
import { ConfigWarning } from "@/components/ConfigWarning";
import {
  APPEARANCE_PALETTE,
  DEFAULT_PRIMARY_COLOR,
  darkenHex,
  resolvePrimaryColor,
} from "@/lib/appearance";
import { appearanceSchema } from "@/lib/validation";

export function AppearanceClient({
  configured,
  slug,
  initialPrimaryColor,
  initialBannerUrl,
  initialTagline,
}: {
  configured: boolean;
  slug: string;
  initialPrimaryColor: string | null;
  initialBannerUrl: string | null;
  initialTagline: string | null;
}) {
  const [primaryColor, setPrimaryColor] = useState<string | null>(initialPrimaryColor);
  const [bannerUrl, setBannerUrl] = useState(initialBannerUrl ?? "");
  const [tagline, setTagline] = useState(initialTagline ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [saving, setSaving] = useState(false);

  const previewPrimary = resolvePrimaryColor(primaryColor);
  const disabled = !configured || saving;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setIsError(false);
    if (!configured) {
      setIsError(true);
      setStatus("Supabase n'est pas configuré : l'apparence ne peut pas être enregistrée.");
      return;
    }
    const parsed = appearanceSchema.safeParse({
      primary_color: primaryColor,
      banner_url: bannerUrl,
      tagline,
    });
    if (!parsed.success) {
      setIsError(true);
      setStatus(parsed.error.issues[0]?.message ?? "Réglages invalides.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/businesses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primary_color: parsed.data.primary_color ?? null,
          banner_url: parsed.data.banner_url ?? null,
          tagline: parsed.data.tagline ?? null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setIsError(true);
        setStatus(data.error ?? "Enregistrement impossible.");
        return;
      }
      setIsError(false);
      setStatus("Apparence enregistrée. Votre vitrine utilise désormais ces réglages.");
    } catch {
      setIsError(true);
      setStatus("Enregistrement impossible (réseau).");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {!configured && (
        <ConfigWarning message="Supabase n’est pas configuré : l’apparence ne peut pas être enregistrée. Configurez Supabase, puis revenez ici." />
      )}

      <form onSubmit={onSubmit} className="card space-y-5">
        <fieldset>
          <legend className="label">Couleur principale de la vitrine</legend>
          <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Couleur principale">
            {APPEARANCE_PALETTE.map((color) => {
              const selected = resolvePrimaryColor(primaryColor) === color.hex;
              return (
                <button
                  key={color.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={color.name}
                  title={color.name}
                  disabled={disabled}
                  onClick={() => setPrimaryColor(color.hex)}
                  className="flex h-12 w-12 items-center justify-center rounded-full transition disabled:opacity-50"
                  style={{
                    backgroundColor: color.hex,
                    outline: selected ? `3px solid ${color.hex}` : "2px solid transparent",
                    outlineOffset: 2,
                  }}
                >
                  {selected && <span aria-hidden className="text-lg font-bold text-white">✓</span>}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setPrimaryColor(null)}
              disabled={disabled}
              className="btn-secondary !min-h-[48px]"
            >
              Couleur par défaut
            </button>
          </div>
          <p className="mt-2 text-sm text-neutral-600">
            Couleur choisie : {primaryColor ? APPEARANCE_PALETTE.find((c) => c.hex === primaryColor)?.name ?? primaryColor : `par défaut (${DEFAULT_PRIMARY_COLOR})`}.
            Elle colore l’en-tête, les boutons et les accents de votre vitrine.
          </p>
        </fieldset>

        <div>
          <label className="label" htmlFor="appearance-banner">URL de la bannière (facultatif)</label>
          <input
            id="appearance-banner"
            type="url"
            value={bannerUrl}
            onChange={(e) => setBannerUrl(e.target.value)}
            placeholder="Ex. https://…/banniere.jpg"
            className="input"
            disabled={disabled}
          />
          <p className="mt-1 text-sm text-neutral-600">
            L’upload d’images n’est pas encore branché : collez ici l’adresse d’une image déjà en
            ligne. Laissez vide pour ne pas afficher de bannière.
          </p>
        </div>

        <div>
          <label className="label" htmlFor="appearance-tagline">Slogan (facultatif, 120 caractères max)</label>
          <input
            id="appearance-tagline"
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Ex. Le goût d’Accra, livré chez vous"
            maxLength={120}
            className="input"
            disabled={disabled}
          />
          <p className="mt-1 text-sm text-neutral-600">Affiché sous le nom de votre boutique sur la vitrine.</p>
        </div>

        <div>
          <p className="label">Aperçu</p>
          <div
            className="rounded-2xl px-4 py-4"
            style={{ backgroundColor: `${previewPrimary}14` }}
          >
            <p className="text-lg font-bold">Votre boutique</p>
            {tagline.trim() && <p className="text-sm text-neutral-600">{tagline.trim()}</p>}
            <span
              className="mt-3 inline-flex min-h-[48px] items-center rounded-xl px-5 py-3 text-base font-semibold text-white"
              style={{ backgroundColor: previewPrimary }}
              onMouseOver={(e) => {
                (e.currentTarget as HTMLSpanElement).style.backgroundColor = darkenHex(previewPrimary);
              }}
              onMouseOut={(e) => {
                (e.currentTarget as HTMLSpanElement).style.backgroundColor = previewPrimary;
              }}
            >
              Ajouter au panier
            </span>
          </div>
        </div>

        {status && (
          <p
            role="status"
            className={
              isError
                ? "rounded-xl bg-red-50 p-3 text-sm text-red-800"
                : "rounded-xl bg-green-50 p-3 text-sm text-green-800"
            }
          >
            {status}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="submit" className="btn-primary" disabled={disabled}>
            {saving ? "Enregistrement…" : "Enregistrer l’apparence"}
          </button>
          <Link href={`/shop/${slug}`} className="btn-secondary">
            Voir ma vitrine
          </Link>
        </div>
      </form>
    </div>
  );
}
