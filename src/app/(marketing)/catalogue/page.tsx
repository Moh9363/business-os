import Link from "next/link";
import { formatCurrency } from "@/lib/currency";
import { getCatalogFilterOptions, searchCatalog, CATALOG_PAGE_SIZE } from "@/lib/data";
import { publicLocationLabel } from "@/lib/types";
import { COUNTRIES } from "@/lib/currency";

// Catalogue central — découverte de produits publiés VOLONTAIREMENT par
// les vendeurs (publish_to_catalog). Aucun panier multi-vendeurs, aucun
// checkout central : chaque carte renvoie vers la boutique du vendeur,
// qui encaisse et livre. Recherche Postgres, pagination simple.

export const runtime = "edge";

function filterHref(
  base: Record<string, string | undefined>,
  overrides: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  const merged = { ...base, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/catalogue?${query}` : "/catalogue";
}

export default async function CataloguePage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const q = typeof searchParams.q === "string" ? searchParams.q : undefined;
  const category = typeof searchParams.categorie === "string" ? searchParams.categorie : undefined;
  const continent = typeof searchParams.continent === "string" ? searchParams.continent : undefined;
  const country = typeof searchParams.pays === "string" ? searchParams.pays : undefined;
  const region = typeof searchParams.region === "string" ? searchParams.region : undefined;
  const city = typeof searchParams.ville === "string" ? searchParams.ville : undefined;
  const page = Number(searchParams.page ?? "1") || 1;

  const [result, options] = await Promise.all([
    searchCatalog({ q, category, continent, country, region, city, page }),
    getCatalogFilterOptions(),
  ]);
  const base = { q, categorie: category, continent, pays: country, region, ville: city };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <p className="eyebrow">Catalogue central</p>
      <h1 className="page-title mt-1">
        Découvrez les produits des boutiques
      </h1>
      <p className="page-lead">
        Chaque produit ici a été publié volontairement par son vendeur. Cliquez sur un produit pour
        commander dans sa boutique : c&apos;est le vendeur qui encaisse et qui livre, jamais la plateforme.
      </p>

      <form action="/catalogue" method="get" className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder="Rechercher un produit…"
          aria-label="Rechercher un produit"
          className="input sm:flex-1"
        />
        <button type="submit" className="btn-primary">
          Rechercher
        </button>
      </form>

      <form action="/catalogue" method="get" className="mt-4 flex flex-wrap items-end gap-2">
        <input type="hidden" name="q" value={q ?? ""} />
        <label className="flex flex-col gap-1 text-sm">
          Catégorie
          <select name="categorie" defaultValue={category ?? ""} className="input !w-auto" aria-label="Filtrer par catégorie">
            <option value="">Toutes</option>
            {options.categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Continent
          <select name="continent" defaultValue={continent ?? ""} className="input !w-auto" aria-label="Filtrer par continent">
            <option value="">Tous</option>
            {options.continents.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Pays
          <select name="pays" defaultValue={country ?? ""} className="input !w-auto" aria-label="Filtrer par pays">
            <option value="">Tous</option>
            {options.countries.map((code) => (
              <option key={code} value={code}>
                {COUNTRIES.find((c) => c.code === code)?.label ?? code}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Région
          <input type="search" name="region" defaultValue={region ?? ""} placeholder="Région" aria-label="Filtrer par région" className="input !w-auto" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Ville
          <input type="search" name="ville" defaultValue={city ?? ""} placeholder="Ville" aria-label="Filtrer par ville" className="input !w-auto" />
        </label>
        <button type="submit" className="btn-primary">
          Filtrer
        </button>
        {(q || category || continent || country || region || city) && (
          <Link href="/catalogue" className="btn-secondary">
            Effacer les filtres
          </Link>
        )}
      </form>

      <p className="mt-6 text-sm text-neutral-600">
        {result.total} produit(s) publié(s) — page {result.page} sur {result.pageCount} ({CATALOG_PAGE_SIZE} par page).
      </p>

      {result.entries.length === 0 ? (
        <div className="card mt-4 text-center">
          <p className="text-sm text-neutral-600">
            Aucun produit ne correspond à ces filtres pour le moment. Les vendeurs choisissent eux-mêmes ce qu&apos;ils publient ici.
          </p>
          <Link href="/register" className="btn-primary mt-4">
            Créer ma boutique
          </Link>
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.entries.map((entry) => (
            <li key={entry.id} className="card">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                {entry.category_name ?? "Produit"}
              </p>
              <h2 className="mt-1 font-bold">{entry.name}</h2>
              {entry.description && <p className="mt-1 line-clamp-3 text-sm text-neutral-600">{entry.description}</p>}
              <p className="mt-2 font-semibold">{formatCurrency(entry.price, entry.business_currency as "GHS")}</p>
              <p className="mt-1 text-sm text-neutral-600">
                {entry.business_name}
                {publicLocationLabel({
                  public_location_label: entry.business_public_location_label,
                  city: entry.business_city,
                  region: entry.business_region,
                  country_code: entry.business_country_code,
                }) && (
                  <>
                    {" — "}
                    {publicLocationLabel({
                      public_location_label: entry.business_public_location_label,
                      city: entry.business_city,
                      region: entry.business_region,
                      country_code: entry.business_country_code,
                    })}
                  </>
                )}
              </p>
              <Link href={`/shop/${entry.business_slug}`} className="btn-secondary mt-3">
                Voir dans la boutique →
              </Link>
            </li>
          ))}
        </ul>
      )}

      {result.pageCount > 1 && (
        <nav aria-label="Pagination du catalogue" className="mt-6 flex justify-between gap-3">
          {result.page > 1 ? (
            <Link href={filterHref(base, { page: String(result.page - 1) })} className="btn-secondary">
              ← Page précédente
            </Link>
          ) : (
            <span />
          )}
          {result.page < result.pageCount && (
            <Link href={filterHref(base, { page: String(result.page + 1) })} className="btn-primary">
              Page suivante →
            </Link>
          )}
        </nav>
      )}
    </main>
  );
}
