// Helpers partagés : panier, reçu, WhatsApp / livreur, GPS, bénéfice net.
// Fonctions pures, sans accès réseau ni secret.

import { formatCurrency } from "./currency";
import type { CustomerGps, Expense, Order, OrderItem } from "./types";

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
    : `À ENCAISSER EN CASH : ${formatCurrency(order.total_amount, currency as "GHS")}`;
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
      : `Paiement : À ENCAISSER EN CASH : ${formatCurrency(order.total_amount, currency as "GHS")}`,
  ];
  if (order.delivery_location) lines.push(`Adresse : ${order.delivery_location}`);
  const maps = googleMapsLink(order.customer_gps);
  if (maps) lines.push(`Position GPS : ${maps}`);
  lines.push("Articles :");
  for (const item of order.items) {
    lines.push(`- ${item.name} × ${item.quantity} — ${formatCurrency(item.unit_price * item.quantity, currency as "GHS")}`);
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
    lines.push(`- ${item.name} × ${item.quantity} — ${formatCurrency(item.unit_price * item.quantity, currency as "GHS")}`);
  }
  lines.push(`Total : ${formatCurrency(order.total_amount, currency as "GHS")}`);
  lines.push(`Paiement : ${order.payment_method} — ${order.payment_status === "paid" ? "payé" : "en attente de validation"}`);
  lines.push(`Vérifier ce reçu : ${verifyUrl}`);
  return lines.join("\n");
}

/** Message de relance poli pour un crédit arrivé à échéance (brouillon, jamais envoyé ici). */
export function buildCreditReminderMessage(
  order: Order,
  businessName: string,
  currency: string,
): string {
  return [
    `Bonjour ${order.customer_name},`,
    `Petit rappel aimable de ${businessName} : votre commande ${order.order_number} de ${formatCurrency(order.total_amount, currency as "GHS")} arrive à échéance le ${order.due_date ?? "date à confirmer"}.`,
    "Merci de nous confirmer votre règlement. Bonne journée !",
  ].join("\n");
}

/**
 * Bénéfice net réel : (ventes payées − prix d'achat des articles vendus) − dépenses.
 * Les ventes à crédit non payées ne comptent pas tant qu'elles ne sont pas payées.
 * Équivalent local de la fonction SQL daily_net_profit() (voir migration 0001).
 */
export function computeNetProfit(
  orders: Pick<Order, "payment_status" | "items">[],
  expenses: Pick<Expense, "amount">[],
): { grossProfit: number; expensesTotal: number; netProfit: number; salesTotal: number } {
  let grossProfit = 0;
  let salesTotal = 0;
  for (const order of orders) {
    if (order.payment_status !== "paid") continue;
    for (const item of order.items as OrderItem[]) {
      salesTotal += item.quantity * item.unit_price;
      grossProfit += item.quantity * (item.unit_price - (item.unit_cost_price ?? 0));
    }
  }
  const expensesTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
  return { grossProfit, expensesTotal, netProfit: grossProfit - expensesTotal, salesTotal };
}

export function isSameDay(isoDate: string, day: Date = new Date()): boolean {
  const d = new Date(isoDate);
  return (
    d.getFullYear() === day.getFullYear() &&
    d.getMonth() === day.getMonth() &&
    d.getDate() === day.getDate()
  );
}

/** Message SMS d'invitation à laisser un avis (brouillon préparé, jamais envoyé ici). */
export function buildReviewInviteMessage(businessName: string, reviewUrl: string): string {
  return `Bonjour, merci pour votre visite chez ${businessName} ! Dites-nous comment ça s'est passé en 10 secondes : ${reviewUrl} Merci !`;
}

/** Message avec le lien du billet numérique (brouillon préparé, jamais envoyé ici). */
export function buildTicketMessage(
  businessName: string,
  eventTitle: string,
  ticketType: string,
  amountLabel: string,
  ticketUrl: string,
  qrToken: string,
): string {
  return [
    `Votre billet — ${eventTitle} (${businessName})`,
    `Catégorie : ${ticketType} — ${amountLabel}`,
    `Code de vérification : ${qrToken}`,
    `Billet numérique : ${ticketUrl}`,
    "Présentez ce billet à l'entrée, il sera scanné.",
  ].join("\n");
}

/** Extrait le qr_token d'un texte scanné : token brut ou URL /tickets/<token>. */
export function extractQrToken(scanned: string): string {
  const value = scanned.trim();
  if (!value) return value;
  try {
    const url = new URL(value);
    const parts = url.pathname.split("/").filter(Boolean);
    const idx = parts.indexOf("tickets");
    if (idx >= 0 && parts[idx + 1]) return decodeURIComponent(parts[idx + 1]);
    return parts[parts.length - 1] ?? value;
  } catch {
    return value;
  }
}
