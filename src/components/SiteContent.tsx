import Link from "next/link";
import { ShopClient } from "@/components/shop/ShopClient";
import { ShopHeader } from "@/components/shop/ShopHeader";
import { shopThemeStyle } from "@/lib/appearance";
import {
  getBusinessBySlugPublic,
  getPaymentSettingsPublic,
  getPublicCategories,
  getPublicDeliveryZones,
  getPublicProducts,
} from "@/lib/data";

// Contenu partagé des vitrines multi-domaines : la page routable est
// /sites/[domain] (voir src/app/sites/[domain]/page.tsx).
// (Un dossier préfixé "_" n'est pas routable dans Next.js : la réécriture
// du middleware cible donc /sites/[domain].)
//
// Comme /shop/[slug] : si le domaine correspond à une boutique (slug ou
// custom_domain), on affiche sa vitrine avec ses réglages d'apparence
// (couleur, bannière, slogan). Sinon, la page « domaine non relié ».
// Lecture publique service_role, colonnes publiques uniquement
// (jamais cost_price, jamais de clé secrète).
export async function SiteContent({ domain }: { domain: string }) {
  const business = await getBusinessBySlugPublic(domain);

  if (business) {
    const products = await getPublicProducts(business.id);
    const paymentSettings = await getPaymentSettingsPublic(business.id);
    const categories = await getPublicCategories(business.id);
    const zones = await getPublicDeliveryZones(business.id);
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div
          className="shop-theme"
          style={shopThemeStyle(business.primary_color) as React.CSSProperties}
        >
          <ShopHeader business={business} shareUrl={`https://${domain}`} />
          <div className="mt-6">
            <ShopClient
              business={business}
              products={products}
              categories={categories}
              zones={zones}
              paymentSettings={paymentSettings}
              configured
              slug={business.slug}
            />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Vitrine</p>
      <h1 className="mt-2 text-3xl font-bold">Bienvenue sur {domain}</h1>
      <p className="mt-3 text-base text-neutral-600">
        Ce domaine n’est relié à aucune boutique. Une fois Supabase configuré
        et le domaine déclaré dans <code>businesses.custom_domain</code>,
        cette page affichera le catalogue de la boutique correspondante.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link href="/login" className="btn-primary">Accéder à mon tableau de bord</Link>
        <Link href="/" className="btn-secondary">Voir la plateforme</Link>
      </div>
      <p className="mt-6 text-xs text-neutral-400">
        Domaine résolu par le middleware : <code>{domain}</code>
      </p>
    </main>
  );
}
