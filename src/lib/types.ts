// Types partagés — calqués sur supabase/migrations/0001_schema.sql.
// Les montants numeric(12,2) arrivent en number (ou string) depuis Supabase :
// on les normalise avec toNumber() dans les couches d'accès.

export type StaffRole = "owner" | "cashier" | "scanner";
export type PaymentMethod = "momo" | "cash" | "card" | "credit";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded" | "partial";
export type GatewayProvider =
  | "paystack"
  | "stripe"
  | "flutterwave"
  | "momo_direct"
  | "cash";

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  custom_domain: string | null;
  country_code: string;
  currency: string;
  phone_whatsapp: string | null;
  google_review_url: string | null;
  logo_url: string | null;
  /** Couleur primaire de la vitrine (palette fermée, null = couleur de la marque). Migration 0002. */
  primary_color: string | null;
  /** URL de la bannière de la vitrine (upload R2 non branché : URL uniquement). Migration 0002. */
  banner_url: string | null;
  /** Slogan affiché sous le nom sur la vitrine. Migration 0002. */
  tagline: string | null;
  sms_balance: number;
  active_modules: Record<string, boolean>;
}

export interface Product {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  price: number;
  /** Prix d'achat caché — owner uniquement, jamais exposé au caissier ni à la vitrine. */
  cost_price: number | null;
  stock_quantity: number;
  low_stock_threshold: number;
  image_url: string | null;
  is_active: boolean;
}

/** Produit tel qu'il est servi à la vitrine publique et à la caisse non-owner : sans cost_price. */
export interface PublicProduct {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock_quantity: number;
  low_stock_threshold: number;
  image_url: string | null;
  is_active: boolean;
}

export interface OrderItem {
  product_id: string | null;
  name: string;
  quantity: number;
  unit_price: number;
  /** Figé au moment de la vente ; null côté vitrine / caissier. */
  unit_cost_price: number | null;
}

export interface CustomerGps {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export interface Order {
  id: string;
  business_id: string;
  order_number: string;
  source: "shop" | "pos" | "event";
  cashier_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  delivery_location: string | null;
  customer_gps: CustomerGps | null;
  items: OrderItem[];
  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  due_date: string | null;
  payment_reference: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  business_id: string;
  recorded_by: string | null;
  title: string;
  amount: number;
  created_at: string;
}

/** Demande d'avis / plainte privée (table review_requests). */
export interface ReviewRequest {
  id: string;
  business_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  rating: number | null;
  private_feedback: string | null;
  redirected_to_google: boolean;
  created_at: string;
}

/** Catégorie de billet (élément du JSONB ticket_types de events). */
export interface TicketType {
  name: string;
  /** Prix en devise de l'entreprise. 0 = montant libre (collectes / cotisations). */
  price: number;
  /** Nombre total de billets pour cette catégorie, null = illimité. */
  quantity: number | null;
}

export interface BusinessEvent {
  id: string;
  business_id: string;
  title: string;
  description: string | null;
  event_date: string | null;
  location: string | null;
  banner_url: string | null;
  ticket_types: TicketType[];
  is_active: boolean;
  created_at: string;
}

export interface Ticket {
  id: string;
  event_id: string;
  business_id: string;
  buyer_name: string;
  buyer_phone: string | null;
  ticket_type: string;
  amount_paid: number;
  qr_token: string;
  is_scanned: boolean;
  scanned_at: string | null;
  scanned_by: string | null;
  created_at: string;
}

/** Paramètres de paiement publics — JAMAIS la clé secrète chiffrée. */
export interface PaymentSettingsPublic {
  business_id: string;
  provider: GatewayProvider | null;
  public_key: string | null;
  momo_number: string | null;
  momo_name: string | null;
  momo_network: string | null;
}

export function toNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "string" ? Number(value) : (value as number);
  return Number.isFinite(n) ? n : fallback;
}

export function isLowStock(product: {
  stock_quantity: number;
  low_stock_threshold: number;
}): boolean {
  return product.stock_quantity <= product.low_stock_threshold;
}

export function isOutOfStock(product: { stock_quantity: number }): boolean {
  return product.stock_quantity <= 0;
}
