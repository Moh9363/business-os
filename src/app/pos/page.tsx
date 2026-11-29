import Link from "next/link";
import { PosClient } from "@/components/pos/PosClient";
import { ConfigWarning } from "@/components/ConfigWarning";
import {
  EXAMPLE_BUSINESS,
  EXAMPLE_EXPENSES,
  EXAMPLE_ORDERS,
  EXAMPLE_PRODUCTS,
} from "@/lib/demo-data";
import {
  getDailySummary,
  getExpensesForBusiness,
  getOrdersForBusiness,
  getProductsForBusiness,
  resolveBusinessForUser,
  stripOrderCosts,
} from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import type { PublicProduct } from "@/lib/types";
import { isSameDay } from "@/lib/shop-helpers";

// Edge Runtime Cloudflare : requis par @cloudflare/next-on-pages pour
// les routes dynamiques avec Supabase.
export const runtime = "edge";

// Caisse POS — Server Component : résolution du rôle et chargement des
// données, puis PosClient pour l'interactivité. cost_price n'est jamais
// transmis au client (les produits POS sont des PublicProduct, sans coût).
// Sans session résolue : mode démo verrouillé en lecture seule.

function toPublicProducts(): PublicProduct[] {
  return EXAMPLE_PRODUCTS.filter((p) => p.is_active).map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    stock_quantity: p.stock_quantity,
    low_stock_threshold: p.low_stock_threshold,
    image_url: p.image_url,
    is_active: p.is_active,
  }));
}

export default async function PosPage() {
  const configured = isSupabaseConfigured();
  const resolved = await resolveBusinessForUser();

  if (!configured || !resolved) {
    // Mode démo / lecture seule : les coûts d'achat sont TOUJOURS masqués
    // (stripOrderCosts), comme pour un caissier en mode branché.
    const demoSales = EXAMPLE_ORDERS.filter((o) => isSameDay(o.created_at)).map(stripOrderCosts);
    const demoCredits = EXAMPLE_ORDERS.filter((o) => o.payment_method === "credit").map(stripOrderCosts);
    const demoSummary = {
      grossProfit: 32,
      expensesTotal: 30,
      netProfit: 2,
      salesTotal: 69,
      paidCount: 1,
    };
    return (
      <main className="mx-auto max-w-3xl px-4 pb-10 pt-6">
        <header className="no-print flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Caisse POS</h1>
            <p className="mt-1 text-sm text-neutral-600">
              {configured
                ? "Aucune session staff résolue — mode démo verrouillé en lecture seule."
                : "Produits d'exemple uniquement — aucune vente réelle n'est enregistrée sans Supabase."}
            </p>
          </div>
          <Link href="/dashboard" className="btn-secondary shrink-0">
            Tableau de bord
          </Link>
        </header>
        <div className="no-print mt-4">
          {!configured && (
            <ConfigWarning message="Supabase n'est pas configuré : la caisse fonctionne avec des données d'exemple locales." />
          )}
          {configured && !resolved && (
            <ConfigWarning message="Connectez-vous avec un compte owner ou cashier pour encaisser. Le mode affiché est verrouillé en lecture seule." />
          )}
        </div>
        <div className="mt-6">
          <PosClient
            businessId={EXAMPLE_BUSINESS.id}
            businessName={EXAMPLE_BUSINESS.name}
            currency={EXAMPLE_BUSINESS.currency}
            role="demo"
            isOwner={false}
            configured={false}
            readOnly={configured && !resolved}
            initialProducts={toPublicProducts()}
            initialExpenses={EXAMPLE_EXPENSES}
            initialSales={demoSales}
            initialCreditOrders={demoCredits}
            initialSummary={demoSummary}
          />
        </div>
      </main>
    );
  }

  const { business, role } = resolved;
  const isOwner = role === "owner";
  const products = (await getProductsForBusiness(business.id, false)) as PublicProduct[];
  const expenses = await getExpensesForBusiness(business.id);
  const orders = await getOrdersForBusiness(business.id, 100);
  const todayOrders = orders.filter((o) => isSameDay(o.created_at));
  const todayExpenses = expenses.filter((e) => isSameDay(e.created_at));
  const summary = await getDailySummary(business.id);
  const creditOrders = orders.filter((o) => o.payment_method === "credit");
  // Le caissier ne reçoit jamais unit_cost_price dans les commandes affichées.
  const visibleSales = isOwner ? todayOrders : todayOrders.map(stripOrderCosts);
  const visibleCredits = isOwner ? creditOrders : creditOrders.map(stripOrderCosts);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-10 pt-6">
      <header className="no-print flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Caisse POS — {business.name}</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Rôle : {role} — {isOwner ? "accès complet (bénéfices, suppression)" : "encaissement uniquement, sans bénéfices ni suppression"}.
          </p>
        </div>
        <Link href="/dashboard" className="btn-secondary shrink-0">
          Tableau de bord
        </Link>
      </header>
      <div className="mt-6">
        <PosClient
          businessId={business.id}
          businessName={business.name}
          currency={business.currency}
          role={role}
          isOwner={isOwner}
          configured
          readOnly={false}
          initialProducts={products}
          initialExpenses={todayExpenses}
          initialSales={visibleSales}
          initialCreditOrders={visibleCredits}
          initialSummary={summary}
        />
      </div>
    </main>
  );
}
