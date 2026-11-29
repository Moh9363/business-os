"use client";

import { formatCurrency } from "@/lib/currency";
import { buildReceiptMessage, whatsappShareLink } from "@/lib/shop-helpers";
import type { Order } from "@/lib/types";

/**
 * Reçu numérique : logo/nom, numéro, articles, total, statut, et code de
 * vérification (texte + lien). Le QR lui-même est représenté par ce code :
 * aucune image de QR n'est fabriquée — la vérification se fait via le lien.
 */
export function Receipt({
  order,
  businessName,
  logoUrl,
  currency,
  verifyUrl,
  showShare = true,
}: {
  order: Order;
  businessName: string;
  logoUrl: string | null;
  currency: string;
  verifyUrl: string;
  showShare?: boolean;
}) {
  const shareMessage = buildReceiptMessage(order, businessName, currency, verifyUrl);

  return (
    <section className="card" aria-label="Reçu numérique">
      <div className="flex items-start gap-3">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt={`Logo ${businessName}`} className="h-12 w-12 rounded-xl object-cover" />
        ) : (
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 text-lg font-bold text-brand-700">
            {businessName.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div>
          <h2 className="text-base font-bold">{businessName}</h2>
          <p className="text-sm text-neutral-600">Reçu numérique — commande {order.order_number}</p>
        </div>
      </div>

      <ul className="mt-4 space-y-2 border-t border-neutral-200 pt-4 text-sm">
        {order.items.map((item, index) => (
          <li key={`${item.product_id ?? item.name}-${index}`} className="flex justify-between gap-3">
            <span>
              {item.name} × {item.quantity}
            </span>
            <span className="font-semibold">{formatCurrency(item.unit_price * item.quantity, currency as "GHS")}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex justify-between border-t border-neutral-200 pt-3 text-base font-bold">
        <span>Total</span>
        <span>{formatCurrency(order.total_amount, currency as "GHS")}</span>
      </p>
      <p className="mt-2 text-sm text-neutral-600">
        Client : {order.customer_name}
        {order.customer_phone ? ` — ${order.customer_phone}` : ""}
      </p>
      <p className="text-sm text-neutral-600">
        Paiement : {order.payment_method} — {order.payment_status === "paid" ? "payé" : "en attente de validation"}
      </p>

      <div className="mt-4 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-3 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Code de vérification du reçu</p>
        <p className="mt-1 font-mono text-base font-bold tracking-widest">{order.order_number}</p>
        <p className="mt-1 break-all text-xs text-neutral-500">{verifyUrl}</p>
      </div>

      {showShare && (
        <a
          href={whatsappShareLink(shareMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary mt-4"
        >
          Partager le reçu sur WhatsApp
        </a>
      )}
    </section>
  );
}
