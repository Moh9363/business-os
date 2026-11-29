import { SiteContent } from "@/components/SiteContent";

// Route routable cible de la réécriture multi-domaine (src/middleware.ts).
// Le middleware réécrit chez-akua.monsaas.com/* et chez-akua.com/*
// vers /sites/[domain]/* sans changer l'adresse affichée.
// La résolution domaine -> business (slug / custom_domain) doit se faire
// ici via Supabase (service_role, colonnes publiques uniquement) — à brancher.
export default function SitePage({ params }: { params: { domain: string } }) {
  return <SiteContent domain={decodeURIComponent(params.domain)} />;
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
