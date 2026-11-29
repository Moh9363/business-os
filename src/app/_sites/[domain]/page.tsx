import { SiteContent } from "@/components/SiteContent";

// Arborescence demandée par le cahier des charges (_sites).
// NOTE : un dossier préfixé "_" n'est pas routable dans Next.js — cette page
// n'est donc jamais servie directement. La route réellement servie est
// /sites/[domain] (même contenu, via SiteContent) ; le middleware réécrit
// vers celle-ci. Ce fichier est conservé pour la conformité d'arborescence.
export default function LegacySitePage({ params }: { params: { domain: string } }) {
  return <SiteContent domain={decodeURIComponent(params.domain)} />;
}
