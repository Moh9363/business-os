import { SiteContent } from "@/components/SiteContent";

// Sous-chemins d'un domaine personnalisé / sous-domaine, réécrits par le
// middleware vers /sites/[domain]/[...slug]. Pour cette fondation, tous les
// sous-chemins affichent la vitrine du domaine ; le routage interne
// (catalogue, événement…) par domaine reste à brancher avec la résolution
// domaine -> business via Supabase.
export default async function SiteSubpathPage({ params }: { params: Promise<{ domain: string; slug: string[] }> }) {
  const { domain: rawDomain } = await params;
  return <SiteContent domain={decodeURIComponent(rawDomain)} />;
}

// Cloudflare Workers (@opennextjs/cloudflare) : runtime Node.js par défaut.
