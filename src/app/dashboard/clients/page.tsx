import Link from "next/link";
import { ConfigWarning } from "@/components/ConfigWarning";
import { NoBusinessEmptyState } from "@/components/NoBusinessEmptyState";
import { getOrdersForBusiness, resolveBusinessForUser, summarizeCustomers } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { EXAMPLE_ORDERS } from "@/lib/demo-data";
import { formatCurrency } from "@/lib/currency";

export const runtime = "edge";

export default async function ClientsPage() {
  const configured = isSupabaseConfigured();
  const resolved = await resolveBusinessForUser();

  if (configured && !resolved) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Clients</h1>
        <NoBusinessEmptyState
          title="Aucune boutique pour ce compte"
          description="Créez votre boutique pour retrouver vos clients à partir de leurs commandes."
        />
      </div>
    );
  }

  const orders = configured && resolved ? await getOrdersForBusiness(resolved.business.id) : EXAMPLE_ORDERS;
  const currency = resolved?.business.currency ?? "GHS";
  const customers = summarizeCustomers(orders);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Clients</h1>
      <p className="text-sm text-neutral-600">
        Vos clients sont regroupés à partir de leurs commandes (nom, téléphone, adresse de livraison).
        Aucune campagne ni envoi de messages n&apos;est proposé dans cette version.
      </p>
      {!configured && (
        <ConfigWarning message="Supabase n'est pas configuré : les clients ci-dessous sont des exemples." />
      )}
      {customers.length === 0 ? (
        <div className="card text-center">
          <p className="text-sm text-neutral-600">Aucun client pour le moment. Partagez le lien de votre boutique pour recevoir vos premières commandes.</p>
          {resolved && (
            <Link href={`/shop/${resolved.business.slug}`} className="btn-primary mt-3">
              Voir ma boutique
            </Link>
          )}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {customers.map((customer) => (
            <li key={customer.phone ?? customer.name} className="card">
              <p className="font-semibold">{customer.name || "Client sans nom"}</p>
              {customer.phone && <p className="mt-1 text-sm text-neutral-600">{customer.phone}</p>}
              <p className="mt-2 text-sm text-neutral-600">
                {customer.orderCount} commande(s) — total payé {formatCurrency(customer.totalSpent, currency as "GHS")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
