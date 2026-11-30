import Link from "next/link";
import { formatCurrency } from "@/lib/currency";
import { isLowStock, isOutOfStock } from "@/lib/types";

/**
 * Carte produit partagée (Figma : « Carte / Produit ») : photo, nom,
 * vendeur et ville, prix bien visible, badges stock et catalogue,
 * appel à l'action unique. Aucune donnée inventée : sans photo, un
 * emplacement neutre avec l'initiale du produit, jamais une fausse photo.
 */
export function ProductCard({
  name,
  description,
  price,
  currency,
  sellerName,
  location,
  imageUrl,
  stockQuantity,
  lowStockThreshold,
  showCatalogBadge,
  href,
  actionLabel,
  categoryName,
}: {
  name: string;
  description?: string | null;
  price: number;
  currency: string;
  sellerName?: string;
  location?: string | null;
  imageUrl?: string | null;
  stockQuantity: number;
  lowStockThreshold?: number;
  showCatalogBadge?: boolean;
  href: string;
  actionLabel: string;
  categoryName?: string | null;
}) {
  const out = isOutOfStock({ stock_quantity: stockQuantity });
  const low =
    !out &&
    isLowStock({ stock_quantity: stockQuantity, low_stock_threshold: lowStockThreshold ?? 5 });

  return (
    <article className="product-card w-full">
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={name} loading="lazy" className="h-44 w-full object-cover" />
      ) : (
        <div
          aria-hidden
          className="flex h-44 w-full items-center justify-center bg-brand-100 text-3xl font-extrabold text-brand-800"
        >
          {name.slice(0, 1).toUpperCase()}
        </div>
      )}
      <div className="flex flex-1 flex-col p-4">
        {categoryName && (
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{categoryName}</p>
        )}
        <h2 className="text-lg font-bold leading-snug">{name}</h2>
        {(sellerName || location) && (
          <p className="mt-0.5 text-sm text-neutral-600">
            {[sellerName, location].filter(Boolean).join(" · ")}
          </p>
        )}
        {description && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-neutral-600">{description}</p>}
        <p className="product-price mt-2">{formatCurrency(price, currency as "GHS")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {out ? (
            <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800">Rupture</span>
          ) : low ? (
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
              Stock bas — {stockQuantity} restant(s)
            </span>
          ) : (
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800">En stock</span>
          )}
          {showCatalogBadge && <span className="chip">Publié au catalogue</span>}
        </div>
        <Link href={href} className="btn-primary mt-4 w-full">
          {actionLabel}
        </Link>
      </div>
    </article>
  );
}
