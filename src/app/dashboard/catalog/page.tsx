import { ConfigWarning } from "@/components/ConfigWarning";
import { NoBusinessEmptyState } from "@/components/NoBusinessEmptyState";
import { CatalogClient } from "@/components/catalog/CatalogClient";
import {
  EXAMPLE_BUSINESS,
  EXAMPLE_CATEGORIES,
  EXAMPLE_ORDERS,
  EXAMPLE_PAYMENT_SETTINGS,
  EXAMPLE_PRODUCTS,
} from "@/lib/demo-data";
import {
  getCategoriesForBusiness,
  getOrdersForBusiness,
  getPaymentSettingsPublic,
  getProductsForBusiness,
  resolveBusinessForUser,
  stripOrderCosts,
} from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import type { Order, Product, PublicProduct } from "@/lib/types";

// Edge Runtime Cloudflare : requis par @cloudflare/next-on-pages pour
// les routes dynamiques avec Supabase.
export const runtime = "edge";

export default async function CatalogPage() {
  const configured = isSupabaseConfigured();
  const resolved = await resolveBusinessForUser();

  if (configured && !resolved) {
    // Supabase configuré mais aucune entreprise : on guide vers la
    // création au lieu d'afficher des produits d'exemple comme réels.
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Catalogue &amp; commandes</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Produits, stock, prix de vente et prix d&apos;achat caché (owner uniquement).
          </p>
        </div>
        <NoBusinessEmptyState
          title="Aucune boutique pour ce compte"
          description="Créez votre boutique pour ajouter vos premiers produits : ils apparaîtront ici et sur votre vitrine."
        />
      </div>
    );
  }

  if (!configured || !resolved) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Catalogue &amp; commandes</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Produits, stock, prix de vente et prix d&apos;achat caché (owner uniquement).
          </p>
        </div>
        {!configured && (
          <ConfigWarning message="Supabase n'est pas configuré : les données ci-dessous sont des exemples, modifiables localement uniquement." />
        )}
        {configured && !resolved && (
          <ConfigWarning message="Aucune boutique trouvée pour ce compte. Créez d'abord votre boutique, puis revenez ici." />
        )}
        <CatalogClient
          businessId={EXAMPLE_BUSINESS.id}
          businessName={EXAMPLE_BUSINESS.name}
          currency={EXAMPLE_BUSINESS.currency}
          initialProducts={EXAMPLE_PRODUCTS}
          initialCategories={EXAMPLE_CATEGORIES}
          initialOrders={EXAMPLE_ORDERS}
          isOwner
          configured={false}
          paymentSettings={EXAMPLE_PAYMENT_SETTINGS}
        />
      </div>
    );
  }

  const { business, role } = resolved;
  const isOwner = role === "owner";
  const products = await getProductsForBusiness(business.id, isOwner);
  const categories = await getCategoriesForBusiness(business.id);
  const orders = await getOrdersForBusiness(business.id);
  const paymentSettings = await getPaymentSettingsPublic(business.id);
  // Le caissier ne reçoit jamais unit_cost_price dans les commandes affichées.
  const visibleOrders = isOwner ? orders : orders.map(stripOrderCosts);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Catalogue &amp; commandes</h1>
        <p className="mt-1 text-sm text-neutral-600">
          {business.name} — {isOwner ? "rôle owner" : `rôle ${role}`} — le prix d&apos;achat est visible uniquement par le owner.
        </p>
      </div>
      <CatalogClient
        businessId={business.id}
        businessName={business.name}
        currency={business.currency}
        initialProducts={products as (Product | PublicProduct)[]}
        initialCategories={categories}
        initialOrders={visibleOrders as Order[]}
        isOwner={isOwner}
        configured
        paymentSettings={paymentSettings}
      />
    </div>
  );
}
