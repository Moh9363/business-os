import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { ConfigWarning } from "@/components/ConfigWarning";
import { ShopClient } from "@/components/shop/ShopClient";
import { ShopHeader } from "@/components/shop/ShopHeader";
import {
  EXAMPLE_BUSINESS,
  EXAMPLE_CATEGORIES,
  EXAMPLE_DELIVERY_ZONES,
  EXAMPLE_PAYMENT_SETTINGS,
  EXAMPLE_PRODUCTS,
} from "@/lib/demo-data";
import {
  getBusinessBySlugPublic,
  getPaymentSettingsPublic,
  getPublicCategories,
  getPublicDeliveryZones,
  getPublicProducts,
} from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { shopThemeStyle } from "@/lib/appearance";
import type { PublicProduct } from "@/lib/types";

// Vitrine publique d'une boutique.
// Données via service_role, colonnes publiques uniquement (jamais cost_price,
// jamais de clé secrète). Sans Supabase configuré : boutique d'exemple.

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);
  const business = isSupabaseConfigured() ? await getBusinessBySlugPublic(slug) : null;
  if (!business) {
    return { title: `Boutique — Business OS` };
  }
  return {
    title: `${business.name} — Business OS`,
    description: business.tagline ?? `Boutique en ligne de ${business.name}. Commandez et payez à la livraison ou par Mobile Money.`,
    openGraph: {
      title: business.name,
      description: business.tagline ?? undefined,
      images: business.banner_url ? [business.banner_url] : business.logo_url ? [business.logo_url] : undefined,
      type: "website",
    },
  };
}

export default async function ShopPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);
  const configured = isSupabaseConfigured();
  const host = (await headers()).get("host") ?? "localhost:3000";
  const shareUrl = `https://${host}/shop/${encodeURIComponent(slug)}`;

  if (!configured) {
    const demoProducts: PublicProduct[] = EXAMPLE_PRODUCTS.filter((p) => p.is_active).map((p) => ({
      id: p.id,
      business_id: p.business_id,
      name: p.name,
      description: p.description,
      price: p.price,
      stock_quantity: p.stock_quantity,
      low_stock_threshold: p.low_stock_threshold,
      image_url: p.image_url,
      is_active: p.is_active,
      category_id: p.category_id,
      variants: p.variants,
      publish_to_catalog: p.publish_to_catalog,
    }));
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-bold">{EXAMPLE_BUSINESS.name}</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Vitrine d&apos;exemple pour le slug « {slug} » — aucune boutique réelle ne correspond encore à ce slug.
        </p>
        <div className="mt-4">
          <ConfigWarning message="Supabase n'est pas configuré : le catalogue, le panier et la commande ci-dessous fonctionnent en mode Exemple uniquement." />
        </div>
        <div className="mt-6">
          <ShopHeader business={{ ...EXAMPLE_BUSINESS, slug }} shareUrl={shareUrl} />
          <div className="mt-6">
            <ShopClient
              business={{ ...EXAMPLE_BUSINESS, slug }}
              products={demoProducts}
              categories={EXAMPLE_CATEGORIES}
              zones={EXAMPLE_DELIVERY_ZONES}
              paymentSettings={EXAMPLE_PAYMENT_SETTINGS}
              configured={false}
              slug={slug}
            />
          </div>
        </div>
      </main>
    );
  }

  const business = await getBusinessBySlugPublic(slug);
  if (!business) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-bold">Boutique introuvable</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Aucune boutique ne correspond au slug « {slug} ». Vérifiez le lien ou contactez le marchand.
        </p>
        <Link href="/" className="btn-primary mt-6">
          Retour à l&apos;accueil
        </Link>
      </main>
    );
  }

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
        <ShopHeader business={business} shareUrl={shareUrl} />
        <div className="mt-6">
          <ShopClient
            business={business}
            products={products}
            categories={categories}
            zones={zones}
            paymentSettings={paymentSettings}
            configured
            slug={slug}
          />
        </div>
      </div>
    </main>
  );
}

// Cloudflare Workers (@opennextjs/cloudflare) : runtime Node.js par défaut.
