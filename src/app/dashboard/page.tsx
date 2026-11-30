import Link from "next/link";
import {
  computeLaunchChecklist,
  getDeliveryZonesForBusiness,
  getOrdersForBusiness,
  getPaymentSettingsPublic,
  getProductsForBusiness,
  resolveBusinessForUser,
} from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";

// Edge Runtime Cloudflare (voir dashboard/layout.tsx) : requis par
// @cloudflare/next-on-pages pour les routes dynamiques avec Supabase.
export const runtime = "edge";

const LAUNCH_CRITERIA: { key: keyof ReturnType<typeof computeLaunchChecklist>; label: string }[] = [
  { key: "shopPublished", label: "Boutique publiée (non suspendue)" },
  { key: "hasNameAndLogo", label: "Nom et logo renseignés" },
  { key: "hasFiveProducts", label: "Au moins 5 produits réels avec photos, prix et stock" },
  { key: "deliveryConfigured", label: "Zone de livraison ou retrait configuré" },
  { key: "paymentConfigured", label: "Moyen de paiement configuré" },
  { key: "hasOrder", label: "Au moins 1 commande réelle ou test validé" },
];

export default async function DashboardPage() {
  const configured = isSupabaseConfigured();
  const resolved = configured ? await resolveBusinessForUser() : null;

  if (!resolved) {
    return (
      <div className="space-y-5">
        <div>
          <p className="eyebrow">Tableau de bord</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Bienvenue sur Business OS
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-neutral-600">
            Créez votre boutique pour vendre en ligne avec votre propre nom, votre catalogue et vos moyens de paiement.
          </p>
        </div>
        <section className="card" aria-label="Premiers pas">
          <h2 className="text-base font-bold">Vos premiers pas</h2>
          <ol className="mt-3 space-y-3">
            {[
              { n: "1", text: "Créez votre boutique : nom, pays, devise, numéro WhatsApp, ville et région." },
              { n: "2", text: "Ajoutez vos premiers produits, avec catégories et photos." },
              { n: "3", text: "Configurez vos zones de livraison et votre paiement, puis partagez votre vitrine." },
            ].map((step) => (
              <li key={step.n} className="flex gap-3 text-sm leading-relaxed text-neutral-700">
                <span
                  aria-hidden
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-extrabold text-white"
                >
                  {step.n}
                </span>
                {step.text}
              </li>
            ))}
          </ol>
          <Link href="/dashboard/new" className="btn-primary mt-4">
            Créer ma boutique
          </Link>
        </section>
      </div>
    );
  }

  const { business } = resolved;
  const products = await getProductsForBusiness(business.id, true);
  const orders = await getOrdersForBusiness(business.id, 200);
  const zones = await getDeliveryZonesForBusiness(business.id);
  const paymentSettings = await getPaymentSettingsPublic(business.id);
  const checklist = computeLaunchChecklist({
    business,
    productCount: products.length,
    productsWithPhoto: products.filter((p) => p.image_url).length,
    hasDeliveryZone: zones.length > 0,
    paymentConfigured: Boolean(paymentSettings?.provider),
    orderCount: orders.length,
  });
  const pendingOrders = orders.filter((o) => o.payment_status === "pending").length;

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Tableau de bord</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Bonjour, {business.name}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-neutral-600">
          {products.length} produit(s) · {orders.length} commande(s), dont {pendingOrders} en attente · Abonnement :{" "}
          {business.subscription_status}
          {business.subscription_ends_at
            ? ` jusqu'au ${new Date(business.subscription_ends_at).toLocaleDateString("fr-FR")}`
            : ""}
          . La formule payante est à confirmer : aucun débit automatique.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="card">
          <h2 className="text-base font-bold">Votre vitrine</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Partagez ce lien avec vos clients : ils verront vos produits et pourront commander. Votre boutique garde votre nom et votre identité.
          </p>
          <Link href={`/shop/${business.slug}`} className="btn-secondary mt-3">
            Voir ma vitrine
          </Link>
          <Link href="/catalogue" className="btn-ghost mt-2 !px-0">
            Voir le catalogue central →
          </Link>
        </section>
        <section className="card">
          <h2 className="text-base font-bold">Commandes et catalogue</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Ajoutez des produits, gérez le stock, validez les paiements Mobile Money et espèces, et suivez vos clients.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/dashboard/catalog" className="btn-primary">
              Catalogue &amp; commandes
            </Link>
            <Link href="/dashboard/clients" className="btn-secondary">
              Clients
            </Link>
          </div>
        </section>
      </div>

      {(business.is_launch_seller || business.subscription_status === "trial") && (
        <section className="card" aria-label="Programme de lancement">
          <h2 className="text-base font-bold">
            {business.is_launch_seller
              ? "Programme des 1 000 premiers vendeurs — 6 mois gratuits"
              : "Période d'essai"}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-neutral-600">
            Pour rester dans le programme, votre boutique doit être réellement active. Les critères ci-dessous sont
            calculés depuis vos données, sans déclaration sur l&apos;honneur. Après l&apos;essai, vous choisirez une
            formule payante : aucun débit automatique.
            {business.launch_trial_ends_at
              ? ` Fin de l'essai : ${new Date(business.launch_trial_ends_at).toLocaleDateString("fr-FR")}.`
              : ""}
          </p>
          <ul className="mt-3 space-y-1.5">
            {LAUNCH_CRITERIA.map(({ key, label }) => (
              <li key={key} className="flex gap-2 text-sm text-neutral-700">
                <span aria-hidden>{checklist[key] ? "✓" : "○"}</span>
                {label}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2 className="text-base font-bold">Configurer votre boutique</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/dashboard/settings/delivery" className="btn-secondary">
            Livraison
          </Link>
          <Link href="/dashboard/settings/payments" className="btn-secondary">
            Paiements
          </Link>
          <Link href="/dashboard/domains" className="btn-secondary">
            Domaines
          </Link>
          <Link href="/dashboard/settings/appearance" className="btn-secondary">
            Apparence
          </Link>
          <Link href="/dashboard/settings/boutique" className="btn-secondary">
            Localisation
          </Link>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-neutral-500">
          La plateforme ne détient pas l&apos;argent de vos ventes et ne gère pas vos livreurs : vous gardez vos
          propres moyens de paiement et vos propres transporteurs.
        </p>
      </section>
    </div>
  );
}
