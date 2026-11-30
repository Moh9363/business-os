import Link from "next/link";
import { AdminBusinessActions } from "@/components/AdminBusinessActions";
import { createServiceRoleClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { isPlatformOwner } from "@/lib/platform-owner";
import { computeLaunchChecklist, normalizeBusinessForAdmin } from "@/lib/admin-data";

// Administration de la plateforme — réservée au compte propriétaire
// (PLATFORM_OWNER_EMAIL, vérifié côté serveur). Sans cet e-mail :
// accès refusé, aucune donnée de boutique n'est lue ni affichée.

export const runtime = "edge";

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="text-2xl font-bold">Administration</h1>
        <p className="mt-2 text-sm text-neutral-600">Supabase n&apos;est pas configuré.</p>
      </main>
    );
  }
  if (!(await isPlatformOwner())) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="text-2xl font-bold">Accès refusé</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Cette page est réservée au propriétaire de la plateforme.
        </p>
        <Link href="/dashboard" className="btn-primary mt-6">
          Retour au tableau de bord
        </Link>
      </main>
    );
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="text-2xl font-bold">Administration</h1>
        <p className="mt-2 text-sm text-neutral-600">Configuration serveur manquante.</p>
      </main>
    );
  }

  const [{ data: businesses }, { data: products }, { data: orders }, { data: payments }, { data: zones }] =
    await Promise.all([
      supabase.from("businesses").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("products").select("id, business_id, image_url").limit(5000),
      supabase.from("orders").select("id, business_id").limit(5000),
      supabase.from("payment_settings").select("business_id, provider").limit(1000),
      supabase.from("delivery_zones").select("id, business_id").limit(1000),
    ]);

  const rows = (businesses ?? []).map((row) => {
    const business = normalizeBusinessForAdmin(row as Record<string, unknown>);
    const businessProducts = (products ?? []).filter(
      (p) => String((p as Record<string, unknown>).business_id) === business.id,
    );
    const checklist = computeLaunchChecklist({
      business,
      productCount: businessProducts.length,
      productsWithPhoto: businessProducts.filter((p) => (p as Record<string, unknown>).image_url).length,
      hasDeliveryZone: (zones ?? []).some(
        (z) => String((z as Record<string, unknown>).business_id) === business.id,
      ),
      paymentConfigured: (payments ?? []).some(
        (p) => String((p as Record<string, unknown>).business_id) === business.id,
      ),
      orderCount: (orders ?? []).filter(
        (o) => String((o as Record<string, unknown>).business_id) === business.id,
      ).length,
    });
    const done = Object.values(checklist).filter(Boolean).length;
    return { business, checklist, done, productCount: businessProducts.length };
  });

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Plateforme</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Administration</h1>
          <p className="mt-1 text-sm text-neutral-600">
            {rows.length} boutique(s) affichée(s) (100 maximum). Les critères du programme
            des 1 000 premiers vendeurs sont calculés depuis les données réelles.
          </p>
        </div>
        <Link href="/dashboard" className="btn-secondary">
          Tableau de bord
        </Link>
      </div>

      <ul className="mt-6 space-y-3">
        {rows.map(({ business, checklist, done, productCount }) => (
          <li key={business.id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {business.name}
                  {business.is_suspended && (
                    <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Suspendue</span>
                  )}
                  {business.is_launch_seller && (
                    <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-800">Lancement</span>
                  )}
                </p>
                <p className="mt-1 text-sm text-neutral-600">
                  {business.slug} · {business.country_code}
                  {business.city ? ` · ${business.city}` : ""} · {business.subscription_status}
                  {productCount} produit(s)
                </p>
                <p className="mt-1 text-sm text-neutral-600">
                  Programme 1 000 : {done}/6 critères — boutique publiée : {checklist.shopPublished ? "oui" : "non"},
                  nom et logo : {checklist.hasNameAndLogo ? "oui" : "non"}, 5 produits avec photos :{" "}
                  {checklist.hasFiveProducts ? "oui" : "non"}, livraison : {checklist.deliveryConfigured ? "oui" : "non"},
                  paiement : {checklist.paymentConfigured ? "oui" : "non"}, commande : {checklist.hasOrder ? "oui" : "non"}.
                </p>
              </div>
              <AdminBusinessActions businessId={business.id} businessName={business.name} isSuspended={business.is_suspended} />
            </div>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="card text-sm text-neutral-600">Aucune boutique pour le moment.</li>
        )}
      </ul>
    </main>
  );
}
