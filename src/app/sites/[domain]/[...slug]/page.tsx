import { SiteContent } from "@/components/SiteContent";

// Sous-chemins d'un domaine personnalisé / sous-domaine, réécrits par le
// middleware vers /sites/[domain]/[...slug]. Pour cette fondation, tous les
// sous-chemins affichent la vitrine du domaine ; le routage interne
// (catalogue, événement…) par domaine reste à brancher avec la résolution
// domaine -> business via Supabase.
export default function SiteSubpathPage({ params }: { params: { domain: string; slug: string[] } }) {
  return <SiteContent domain={decodeURIComponent(params.domain)} />;
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
