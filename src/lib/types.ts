// Types partagés — calqués sur supabase/migrations/0001_schema.sql,
// 0002_business_appearance.sql et 0003_shop_catalog_geo.sql.
// Les montants numeric(12,2) arrivent en number (ou string) depuis Supabase :
// on les normalise avec toNumber() dans les couches d'accès.
// Seul le module boutique existe : les tables events, tickets,
// review_requests et expenses restent en base, dormantes, sans code
// qui les utilise (voir README).

export type StaffRole = "owner" | "cashier";
export type PaymentMethod = "momo" | "cash" | "card";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded" | "partial";
export type GatewayProvider =
  | "paystack"
  | "stripe"
  | "flutterwave"
  | "momo_direct"
  | "cash";

/** Statut de vérification d'un domaine personnalisé (migration 0001). */
export type DomainStatus = "none" | "pending" | "active" | "failed";

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  custom_domain: string | null;
  domain_status: DomainStatus;
  domain_expires_at: string | null;
  country_code: string;
  currency: string;
  phone_whatsapp: string | null;
  logo_url: string | null;
  /** Couleur primaire de la vitrine (palette fermée, null = couleur de la marque). Migration 0002. */
  primary_color: string | null;
  /** URL de la bannière de la vitrine (upload R2 non branché : URL uniquement). Migration 0002. */
  banner_url: string | null;
  /** Slogan affiché sous le nom sur la vitrine. Migration 0002. */
  tagline: string | null;
  /** Géographie structurée (migration 0003). En public, seule la
   * ville/région est affichée, jamais l'adresse exacte. */
  continent: string | null;
  region: string | null;
  district: string | null;
  city: string | null;
  locality: string | null;
  neighbourhood: string | null;
  latitude: number | null;
  longitude: number | null;
  public_location_label: string | null;
  /** Suspendue par l'administrateur de la plateforme : vitrine et
   * catalogue masqués. Migration 0003. */
  is_suspended: boolean;
  subscription_status: string;
  subscription_ends_at: string | null;
  /** Programme de lancement des 1 000 premiers vendeurs (migration 0003). */
  is_launch_seller: boolean;
  launch_trial_ends_at: string | null;
}

/** Catégorie de produits, propre à une boutique (migration 0003). */
export interface Category {
  id: string;
  business_id: string;
  name: string;
  sort_order: number;
}

/** Variante simple d'un produit, stockée en JSONB (migration 0003).
 * Le stock du produit reste la source de vérité pour la déduction
 * à la vente ; le stock de variante est vérifié à la commande. */
export interface ProductVariant {
  name: string;
  price: number;
  stock_quantity: number;
}

export interface Product {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  price: number;
  /** Prix d'achat caché — owner uniquement, jamais exposé à la vitrine. */
  cost_price: number | null;
  stock_quantity: number;
  low_stock_threshold: number;
  image_url: string | null;
  is_active: boolean;
  category_id: string | null;
  variants: ProductVariant[];
  /** Publication volontaire au catalogue central (/catalogue). */
  publish_to_catalog: boolean;
}

/** Produit tel qu'il est servi à la vitrine publique : sans cost_price. */
export interface PublicProduct {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  price: number;
  stock_quantity: number;
  low_stock_threshold: number;
  image_url: string | null;
  is_active: boolean;
  category_id: string | null;
  variants: ProductVariant[];
  publish_to_catalog: boolean;
}

/** Produit publié au catalogue central, avec l'identité publique minimale
 * de sa boutique (jamais cost_price, jamais de clé). */
export interface CatalogEntry extends PublicProduct {
  business_id: string;
  business_name: string;
  business_slug: string;
  business_country_code: string;
  business_currency: string;
  business_continent: string | null;
  business_region: string | null;
  business_city: string | null;
  business_public_location_label: string | null;
  business_logo_url: string | null;
  category_name: string | null;
}

export interface OrderItem {
  product_id: string | null;
  name: string;
  /** Nom de la variante choisie, le cas échéant. */
  variant_name: string | null;
  quantity: number;
  unit_price: number;
  /** Figé au moment de la vente ; null côté vitrine. */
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
  source: "shop";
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

/** Zone de livraison définie par le vendeur (migration 0003).
 * Aucune intégration transporteur : le vendeur gère ses livraisons. */
export interface DeliveryZone {
  id: string;
  business_id: string;
  name: string;
  fee: number;
  min_order: number;
  estimated_days: string | null;
  pickup: boolean;
  is_active: boolean;
}

/** Paramètres de paiement publics — JAMAIS la clé secrète chiffrée. */
export interface PaymentSettingsPublic {
  business_id: string;
  provider: GatewayProvider | null;
  public_key: string | null;
  momo_number: string | null;
  momo_name: string | null;
  momo_network: string | null;
  /** Vrai si une clé secrète chiffrée est enregistrée (jamais sa valeur). */
  has_secret_key: boolean;
}

/** Critères d'activité du programme des 1 000 premiers vendeurs. */
export interface LaunchChecklist {
  shopPublished: boolean;
  hasNameAndLogo: boolean;
  hasFiveProducts: boolean;
  deliveryConfigured: boolean;
  paymentConfigured: boolean;
  hasOrder: boolean;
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

/** Libellé public de localisation : ville/région uniquement. */
export function publicLocationLabel(business: Pick<Business, "public_location_label" | "city" | "region" | "country_code">): string | null {
  if (business.public_location_label) return business.public_location_label;
  const parts = [business.city, business.region].filter(Boolean);
  if (parts.length > 0) return parts.join(", ");
  return business.country_code || null;
}
