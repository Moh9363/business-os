import type { Metadata } from "next";
import { SiteContent } from "@/components/SiteContent";
import { getBusinessBySlugPublic } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";

// Route routable cible de la réécriture multi-domaine (src/middleware.ts).
// Le middleware réécrit chez-akua.monsaas.com/* et chez-akua.com/*
// vers /sites/[domain]/* sans changer l'adresse affichée.
// Résolution domaine -> boutique via Supabase (service_role, colonnes
// publiques uniquement).
export async function generateMetadata({ params }: { params: Promise<{ domain: string }> }): Promise<Metadata> {
  const { domain: rawDomain } = await params;
  const domain = decodeURIComponent(rawDomain);
  const business = isSupabaseConfigured() ? await getBusinessBySlugPublic(domain) : null;
  if (!business) return { title: `${domain} — Business OS` };
  return {
    title: `${business.name} — Business OS`,
    description: business.tagline ?? `Boutique en ligne de ${business.name}.`,
    openGraph: {
      title: business.name,
      description: business.tagline ?? undefined,
      images: business.banner_url ? [business.banner_url] : business.logo_url ? [business.logo_url] : undefined,
      type: "website",
    },
  };
}

export default async function SitePage({ params }: { params: Promise<{ domain: string }> }) {
  const { domain: rawDomain } = await params;
  return <SiteContent domain={decodeURIComponent(rawDomain)} />;
}

// Cloudflare Workers (@opennextjs/cloudflare) : runtime Node.js par défaut.
