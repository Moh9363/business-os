import Link from "next/link";
import { ConfigWarning } from "@/components/ConfigWarning";
import { ShopClient } from "@/components/shop/ShopClient";
import {
  EXAMPLE_BUSINESS,
  EXAMPLE_PAYMENT_SETTINGS,
  EXAMPLE_PRODUCTS,
} from "@/lib/demo-data";
import {
  getBusinessBySlugPublic,
  getPaymentSettingsPublic,
  getPublicProducts,
} from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import type { PublicProduct } from "@/lib/types";

// Vitrine publique d'une boutique.
// Données via service_role, colonnes publiques uniquement (jamais cost_price,
// jamais de clé secrète). Sans Supabase configuré : boutique d'exemple.

export default async function ShopPage({ params }: { params: { slug: string } }) {
  const slug = decodeURIComponent(params.slug);
  const configured = isSupabaseConfigured();

  if (!configured) {
    const demoProducts: PublicProduct[] = EXAMPLE_PRODUCTS.filter((p) => p.is_active).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: p.price,
      stock_quantity: p.stock_quantity,
      low_stock_threshold: p.low_stock_threshold,
      image_url: p.image_url,
      is_active: p.is_active,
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
          <ShopClient
            business={{ ...EXAMPLE_BUSINESS, slug }}
            products={demoProducts}
            paymentSettings={EXAMPLE_PAYMENT_SETTINGS}
            configured={false}
            slug={slug}
          />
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

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex items-center gap-3">
        {business.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={business.logo_url} alt={`Logo ${business.name}`} className="h-14 w-14 rounded-2xl object-cover" />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-xl font-bold text-brand-700">
            {business.name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div>
          <h1 className="text-2xl font-bold">{business.name}</h1>
          {business.phone_whatsapp && <p className="text-sm text-neutral-600">WhatsApp : {business.phone_whatsapp}</p>}
        </div>
      </div>
      <div className="mt-6">
        <ShopClient
          business={business}
          products={products}
          paymentSettings={paymentSettings}
          configured
          slug={slug}
        />
      </div>
    </main>
  );
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
