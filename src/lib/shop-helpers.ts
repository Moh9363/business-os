// Helpers partagés : panier, reçu, WhatsApp / livreur, GPS.
// Fonctions pures, sans accès réseau ni secret.

import { formatCurrency } from "./currency";
import type { CustomerGps, Order, OrderItem } from "./types";

export function generateOrderNumber(): string {
  const random = Math.floor(1000 + Math.random() * 9000);
  return `CMD-${Date.now().toString(36).toUpperCase()}-${random}`;
}

export function cartTotal(items: { quantity: number; unit_price: number }[]): number {
  return items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
}

/** Lien Google Maps vers une position GPS (texte "lat, lng" ou objet). */
export function googleMapsLink(gps: CustomerGps | string | null | undefined): string | null {
  if (!gps) return null;
  if (typeof gps === "string") {
    const trimmed = gps.trim();
    if (!trimmed) return null;
    return `https://www.google.com/maps?q=${encodeURIComponent(trimmed)}`;
  }
  return `https://www.google.com/maps?q=${gps.latitude},${gps.longitude}`;
}

export function parseGpsText(value: string): CustomerGps | null {
  const parts = value.split(",").map((p) => p.trim());
  if (parts.length !== 2) return null;
  const latitude = Number(parts[0]);
  const longitude = Number(parts[1]);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
}

export function paymentStatusLabel(order: Order, currency: string): string {
  return order.payment_status === "paid"
    ? "DÉJÀ PAYÉ"
    : `À ENCAISSER : ${formatCurrency(order.total_amount, currency as "GHS")}`;
}

/** Libellé d'un article, variante comprise. */
export function orderItemLabel(item: OrderItem): string {
  return item.variant_name ? `${item.name} — ${item.variant_name}` : item.name;
}

/** Message "Envoyer au livreur (WhatsApp)" — nom, téléphone, statut, lien GPS. */
export function buildRiderMessage(order: Order, businessName: string, currency: string): string {
  const lines = [
    `Livraison — ${businessName}`,
    `Commande ${order.order_number}`,
    `Client : ${order.customer_name}`,
    `Téléphone : ${order.customer_phone ?? "non renseigné"}`,
    order.payment_status === "paid"
      ? "Paiement : DÉJÀ PAYÉ"
      : `Paiement : À ENCAISSER : ${formatCurrency(order.total_amount, currency as "GHS")}`,
  ];
  if (order.delivery_location) lines.push(`Adresse : ${order.delivery_location}`);
  const maps = googleMapsLink(order.customer_gps);
  if (maps) lines.push(`Position GPS : ${maps}`);
  lines.push("Articles :");
  for (const item of order.items) {
    lines.push(`- ${orderItemLabel(item)} × ${item.quantity} — ${formatCurrency(item.unit_price * item.quantity, currency as "GHS")}`);
  }
  lines.push(`Total : ${formatCurrency(order.total_amount, currency as "GHS")}`);
  return lines.join("\n");
}

export function whatsappShareLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function verificationLink(origin: string, slug: string, orderNumber: string): string {
  const base = origin.replace(/\/$/, "");
  return `${base}/shop/${encodeURIComponent(slug)}?recu=${encodeURIComponent(orderNumber)}`;
}

/** Texte du reçu numérique, partageable en 1 clic sur WhatsApp. */
export function buildReceiptMessage(
  order: Order,
  businessName: string,
  currency: string,
  verifyUrl: string,
): string {
  const lines = [
    `Reçu — ${businessName}`,
    `Commande ${order.order_number}`,
    `Client : ${order.customer_name}`,
    "Articles :",
  ];
  for (const item of order.items) {
    lines.push(`- ${orderItemLabel(item)} × ${item.quantity} — ${formatCurrency(item.unit_price * item.quantity, currency as "GHS")}`);
  }
  lines.push(`Total : ${formatCurrency(order.total_amount, currency as "GHS")}`);
  lines.push(`Paiement : ${order.payment_method} — ${order.payment_status === "paid" ? "payé" : "en attente de validation"}`);
  lines.push(`Vérifier ce reçu : ${verifyUrl}`);
  return lines.join("\n");
}

export function isSameDay(isoDate: string, day: Date = new Date()): boolean {
  const d = new Date(isoDate);
  return (
    d.getFullYear() === day.getFullYear() &&
    d.getMonth() === day.getMonth() &&
    d.getDate() === day.getDate()
  );
}
