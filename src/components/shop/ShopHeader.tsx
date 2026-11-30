"use client";

// En-tête partagé des vitrines publiques (/shop/[slug] et /sites/[domain]).
// Affiche la bannière, le logo, le nom, le slogan et le WhatsApp du
// marchand, teintés de la couleur primaire choisie (palette fermée,
// jamais de CSS libre). Sans réglage, le rendu est celui d'aujourd'hui.
// Seule la ville/région est affichée comme localisation publique, jamais
// l'adresse exacte.

import { useState } from "react";
import type { Business } from "@/lib/types";
import { publicLocationLabel } from "@/lib/types";
import { resolvePrimaryColor } from "@/lib/appearance";
import { ShareButtons } from "@/components/shop/ShareButtons";

export function ShopHeader({ business, shareUrl }: { business: Business; shareUrl: string }) {
  const primary = resolvePrimaryColor(business.primary_color);
  const [bannerFailed, setBannerFailed] = useState(false);
  const showBanner = !!business.banner_url && !bannerFailed;
  const location = publicLocationLabel(business);

  return (
    <div>
      {showBanner && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={business.banner_url as string}
          alt=""
          aria-hidden
          onError={() => setBannerFailed(true)}
          className="h-40 w-full rounded-2xl object-cover sm:h-52"
        />
      )}
      <div
        className="mt-4 flex items-center gap-3 rounded-2xl px-4 py-4"
        style={{ backgroundColor: `${primary}14` }}
      >
        {business.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={business.logo_url}
            alt={`Logo ${business.name}`}
            className="h-14 w-14 shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <span
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white"
            style={{ backgroundColor: primary }}
          >
            {business.name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">{business.name}</h1>
          {business.tagline && <p className="mt-0.5 text-sm text-neutral-600">{business.tagline}</p>}
          {location && <p className="text-sm text-neutral-600">Localisation : {location}</p>}
          {business.phone_whatsapp && <p className="text-sm text-neutral-600">WhatsApp : {business.phone_whatsapp}</p>}
        </div>
      </div>
      <ShareButtons shopUrl={shareUrl} shopName={business.name} />
    </div>
  );
}
