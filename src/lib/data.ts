// Accès données côté serveur (Server Components / routes API).
// Règles :
// - Vitrines publiques (/shop, /catalogue) : service_role, colonnes
//   publiques UNIQUEMENT (jamais cost_price, jamais encrypted_secret_key).
//   Sans clé service_role, on renvoie null / [] et la page bascule en
//   mode "Exemple".
// - Tableau de bord : client authentifié (cookies, RLS). cost_price
//   n'est sélectionné que pour le owner.
// - Les tables events, tickets, review_requests et expenses restent en
//   base, dormantes : aucune fonction ici ne les lit.

import {
  createClient,
  createServiceRoleClient,
  isSupabaseConfigured,
} from "./supabase/server";
import { toNumber, type Business, type CatalogEntry, type Category, type DeliveryZone, type LaunchChecklist, type Order, type PaymentSettingsPublic, type Product, type ProductVariant, type PublicProduct, type StaffRole } from "./types";

const BUSINESS_COLUMNS =
  "id, owner_id, name, slug, custom_domain, domain_status, domain_expires_at, country_code, currency, phone_whatsapp, logo_url, primary_color, banner_url, tagline, continent, region, district, city, locality, neighbourhood, latitude, longitude, public_location_label, is_suspended, subscription_status, subscription_ends_at, is_launch_seller, launch_trial_ends_at";

const PRODUCT_COLUMNS_OWNER =
  "id, business_id, name, description, price, cost_price, stock_quantity, low_stock_threshold, image_url, is_active, category_id, variants, publish_to_catalog";
const PRODUCT_COLUMNS_PUBLIC =
  "id, name, description, price, stock_quantity, low_stock_threshold, image_url, is_active, category_id, variants, publish_to_catalog";

export function normalizeVariants(raw: unknown): ProductVariant[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => {
      const item = v as Record<string, unknown>;
      return {
        name: String(item.name ?? ""),
        price: toNumber(item.price),
        stock_quantity: toNumber(item.stock_quantity),
      };
    })
    .filter((v) => v.name !== "");
}

function normalizeProduct(row: Record<string, unknown>, includeCost: boolean): Product | PublicProduct {
  const base = {
    id: String(row.id),
    business_id: String(row.business_id ?? ""),
    name: String(row.name),
    description: (row.description as string | null) ?? null,
    price: toNumber(row.price),
    stock_quantity: toNumber(row.stock_quantity),
    low_stock_threshold: toNumber(row.low_stock_threshold, 5),
    image_url: (row.image_url as string | null) ?? null,
    is_active: row.is_active !== false,
    category_id: (row.category_id as string | null) ?? null,
    variants: normalizeVariants(row.variants),
    publish_to_catalog: row.publish_to_catalog === true,
  };
  if (includeCost) {
    return { ...base, cost_price: row.cost_price == null ? null : toNumber(row.cost_price) };
  }
  return base;
}

function normalizeOrder(row: Record<string, unknown>): Order {
  const itemsRaw = Array.isArray(row.items) ? row.items : [];
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    order_number: String(row.order_number),
    source: "shop",
    cashier_id: (row.cashier_id as string | null) ?? null,
    customer_name: String(row.customer_name),
    customer_phone: (row.customer_phone as string | null) ?? null,
    delivery_location: (row.delivery_location as string | null) ?? null,
    customer_gps: (row.customer_gps as Order["customer_gps"]) ?? null,
    items: itemsRaw.map((item) => {
      const it = item as Record<string, unknown>;
      return {
        product_id: (it.product_id as string | null) ?? null,
        name: String(it.name ?? ""),
        variant_name: (it.variant_name as string | null) ?? null,
        quantity: toNumber(it.quantity, 1),
        unit_price: toNumber(it.unit_price),
        unit_cost_price: it.unit_cost_price == null ? null : toNumber(it.unit_cost_price),
      };
    }),
    total_amount: toNumber(row.total_amount),
    payment_method: (row.payment_method as Order["payment_method"]) ?? "cash",
    payment_status: (row.payment_status as Order["payment_status"]) ?? "pending",
    due_date: (row.due_date as string | null) ?? null,
    payment_reference: (row.payment_reference as string | null) ?? null,
    created_at: String(row.created_at),
  };
}

function normalizeBusiness(row: Record<string, unknown>): Business {
  return {
    id: String(row.id),
    owner_id: String(row.owner_id),
    name: String(row.name),
    slug: String(row.slug),
    custom_domain: (row.custom_domain as string | null) ?? null,
    domain_status: (row.domain_status as Business["domain_status"]) ?? "none",
    domain_expires_at: (row.domain_expires_at as string | null) ?? null,
    country_code: String(row.country_code ?? "GH"),
    currency: String(row.currency ?? "GHS"),
    phone_whatsapp: (row.phone_whatsapp as string | null) ?? null,
    logo_url: (row.logo_url as string | null) ?? null,
    primary_color: (row.primary_color as string | null) ?? null,
    banner_url: (row.banner_url as string | null) ?? null,
    tagline: (row.tagline as string | null) ?? null,
    continent: (row.continent as string | null) ?? null,
    region: (row.region as string | null) ?? null,
    district: (row.district as string | null) ?? null,
    city: (row.city as string | null) ?? null,
    locality: (row.locality as string | null) ?? null,
    neighbourhood: (row.neighbourhood as string | null) ?? null,
    latitude: row.latitude == null ? null : toNumber(row.latitude),
    longitude: row.longitude == null ? null : toNumber(row.longitude),
    public_location_label: (row.public_location_label as string | null) ?? null,
    is_suspended: row.is_suspended === true,
    subscription_status: String(row.subscription_status ?? "trial"),
    subscription_ends_at: (row.subscription_ends_at as string | null) ?? null,
    is_launch_seller: row.is_launch_seller === true,
    launch_trial_ends_at: (row.launch_trial_ends_at as string | null) ?? null,
  };
}

function normalizeCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    name: String(row.name),
    sort_order: toNumber(row.sort_order),
  };
}

function normalizeDeliveryZone(row: Record<string, unknown>): DeliveryZone {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    name: String(row.name),
    fee: toNumber(row.fee),
    min_order: toNumber(row.min_order),
    estimated_days: (row.estimated_days as string | null) ?? null,
    pickup: row.pickup === true,
    is_active: row.is_active !== false,
  };
}

export interface ResolvedBusiness {
  business: Business;
  role: StaffRole;
  userId: string;
}

/** Entreprise de l'utilisateur connecté (owner d'abord, puis membre staff). */
export async function resolveBusinessForUser(): Promise<ResolvedBusiness | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return null;

  const { data: owned } = await supabase
    .from("businesses")
    .select(BUSINESS_COLUMNS)
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (owned) {
    return { business: normalizeBusiness(owned as Record<string, unknown>), role: "owner", userId: user.id };
  }

  const { data: staff } = await supabase
    .from("business_staff")
    .select("business_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!staff) return null;

  const { data: businessRow } = await supabase
    .from("businesses")
    .select(BUSINESS_COLUMNS)
    .eq("id", (staff as Record<string, unknown>).business_id)
    .maybeSingle();
  if (!businessRow) return null;
  const role = (staff as Record<string, unknown>).role === "owner" ? "owner" : "cashier";
  return { business: normalizeBusiness(businessRow as Record<string, unknown>), role, userId: user.id };
}

/** Vitrine publique : entreprise par slug ou domaine personnalisé (service_role).
 * Une boutique suspendue n'est jamais servie. */
export async function getBusinessBySlugPublic(slugOrDomain: string): Promise<Business | null> {
  if (!isSupabaseConfigured()) return null;
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return null;
  }
  const { data } = await supabase
    .from("businesses")
    .select(BUSINESS_COLUMNS)
    .or(`slug.eq.${slugOrDomain},custom_domain.eq.${slugOrDomain}`)
    .eq("is_suspended", false)
    .maybeSingle();
  if (!data) return null;
  return normalizeBusiness(data as Record<string, unknown>);
}

export async function getPublicProducts(businessId: string): Promise<PublicProduct[]> {
  if (!isSupabaseConfigured()) return [];
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return [];
  }
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS_PUBLIC)
    .eq("business_id", businessId)
    .eq("is_active", true)
    .order("name");
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map((row) => ({
    ...(normalizeProduct(row, false) as PublicProduct),
    business_id: businessId,
  }));
}

export async function getPaymentSettingsPublic(businessId: string): Promise<PaymentSettingsPublic | null> {
  if (!isSupabaseConfigured()) return null;
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return null;
  }
  const { data, error } = await supabase
    .from("payment_settings")
    .select("business_id, provider, public_key, momo_number, momo_name, momo_network, encrypted_secret_key")
    .eq("business_id", businessId)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as Record<string, unknown>;
  return {
    business_id: String(row.business_id),
    provider: (row.provider as PaymentSettingsPublic["provider"]) ?? null,
    public_key: (row.public_key as string | null) ?? null,
    momo_number: (row.momo_number as string | null) ?? null,
    momo_name: (row.momo_name as string | null) ?? null,
    momo_network: (row.momo_network as string | null) ?? null,
    has_secret_key: Boolean(row.encrypted_secret_key),
  };
}

export async function getProductsForBusiness(
  businessId: string,
  includeCost: boolean,
): Promise<(Product | PublicProduct)[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const columns: string = includeCost ? PRODUCT_COLUMNS_OWNER : PRODUCT_COLUMNS_PUBLIC;
  const { data, error } = await supabase
    .from("products")
    .select(columns)
    .eq("business_id", businessId)
    .order("name");
  if (error || !data) return [];
  return (data as unknown as Record<string, unknown>[]).map((row) => normalizeProduct(row, includeCost));
}

export async function getOrdersForBusiness(businessId: string, limit = 50): Promise<Order[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeOrder);
}

export async function getCategoriesForBusiness(businessId: string): Promise<Category[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, business_id, name, sort_order")
    .eq("business_id", businessId)
    .order("sort_order")
    .order("name");
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeCategory);
}

export async function getPublicCategories(businessId: string): Promise<Category[]> {
  if (!isSupabaseConfigured()) return [];
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return [];
  }
  const { data, error } = await supabase
    .from("categories")
    .select("id, business_id, name, sort_order")
    .eq("business_id", businessId)
    .order("sort_order")
    .order("name");
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeCategory);
}

export async function getDeliveryZonesForBusiness(businessId: string): Promise<DeliveryZone[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("delivery_zones")
    .select("id, business_id, name, fee, min_order, estimated_days, pickup, is_active")
    .eq("business_id", businessId)
    .order("name");
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeDeliveryZone);
}

export async function getPublicDeliveryZones(businessId: string): Promise<DeliveryZone[]> {
  if (!isSupabaseConfigured()) return [];
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return [];
  }
  const { data, error } = await supabase
    .from("delivery_zones")
    .select("id, business_id, name, fee, min_order, estimated_days, pickup, is_active")
    .eq("business_id", businessId)
    .eq("is_active", true)
    .order("name");
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeDeliveryZone);
}

/** Masque unit_cost_price des articles pour les non-owners. */
export function stripOrderCosts(order: Order): Order {
  return {
    ...order,
    items: order.items.map((item) => ({ ...item, unit_cost_price: null })),
  };
}

export interface CustomerSummary {
  name: string;
  phone: string | null;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string;
}

/** Clients d'une boutique, dérivés de ses commandes (aucun envoi SMS). */
export function summarizeCustomers(orders: Order[]): CustomerSummary[] {
  const byPhone = new Map<string, CustomerSummary>();
  for (const order of orders) {
    const key = order.customer_phone ?? `nom:${order.customer_name.toLowerCase()}`;
    const existing = byPhone.get(key);
    if (existing) {
      existing.orderCount += 1;
      existing.totalSpent += order.payment_status === "paid" ? order.total_amount : 0;
      if (order.created_at > existing.lastOrderAt) existing.lastOrderAt = order.created_at;
    } else {
      byPhone.set(key, {
        name: order.customer_name,
        phone: order.customer_phone,
        orderCount: 1,
        totalSpent: order.payment_status === "paid" ? order.total_amount : 0,
        lastOrderAt: order.created_at,
      });
    }
  }
  return [...byPhone.values()].sort((a, b) => b.lastOrderAt.localeCompare(a.lastOrderAt));
}

// ---------- Catalogue central opt-in ----------

export interface CatalogFilters {
  q?: string;
  category?: string;
  continent?: string;
  country?: string;
  region?: string;
  city?: string;
  page?: number;
}

export const CATALOG_PAGE_SIZE = 48;

export interface CatalogResult {
  entries: CatalogEntry[];
  total: number;
  page: number;
  pageCount: number;
}

/** Catalogue central : produits publiés volontairement, boutiques non
 * suspendues. Lecture service_role, colonnes publiques uniquement.
 * Recherche Postgres (ilike + index sur lower(name)) : aucun moteur externe. */
export async function searchCatalog(filters: CatalogFilters): Promise<CatalogResult> {
  const page = Math.max(1, filters.page ?? 1);
  if (!isSupabaseConfigured()) return { entries: [], total: 0, page, pageCount: 0 };
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { entries: [], total: 0, page, pageCount: 0 };
  }
  let query = supabase
    .from("catalog_products")
    .select("*", { count: "exact" })
    .eq("is_active", true);
  if (filters.q) {
    const term = filters.q.trim().replace(/[%_]/g, "");
    if (term) query = query.or(`name.ilike.%${term}%,description.ilike.%${term}%`);
  }
  if (filters.category) query = query.eq("category_name", filters.category);
  if (filters.continent) query = query.eq("business_continent", filters.continent);
  if (filters.country) query = query.eq("business_country_code", filters.country);
  if (filters.region) query = query.ilike("business_region", filters.region);
  if (filters.city) query = query.ilike("business_city", filters.city);
  const from = (page - 1) * CATALOG_PAGE_SIZE;
  const { data, error, count } = await query
    .order("business_name")
    .order("name")
    .range(from, from + CATALOG_PAGE_SIZE - 1);
  if (error || !data) return { entries: [], total: 0, page, pageCount: 0 };
  const entries = (data as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    business_id: String(row.business_id),
    name: String(row.name),
    description: (row.description as string | null) ?? null,
    price: toNumber(row.price),
    stock_quantity: toNumber(row.stock_quantity),
    low_stock_threshold: toNumber(row.low_stock_threshold, 5),
    image_url: (row.image_url as string | null) ?? null,
    is_active: true,
    category_id: (row.category_id as string | null) ?? null,
    variants: normalizeVariants(row.variants),
    publish_to_catalog: true,
    business_name: String(row.business_name),
    business_slug: String(row.business_slug),
    business_country_code: String(row.business_country_code),
    business_currency: String(row.business_currency ?? "GHS"),
    business_continent: (row.business_continent as string | null) ?? null,
    business_region: (row.business_region as string | null) ?? null,
    business_city: (row.business_city as string | null) ?? null,
    business_public_location_label: (row.business_public_location_label as string | null) ?? null,
    business_logo_url: (row.business_logo_url as string | null) ?? null,
    category_name: (row.category_name as string | null) ?? null,
  }));
  const total = count ?? 0;
  return { entries, total, page, pageCount: Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE)) };
}

/** Valeurs distinctes pour les filtres du catalogue (échantillon borné). */
export async function getCatalogFilterOptions(): Promise<{
  categories: string[];
  continents: string[];
  countries: string[];
}> {
  if (!isSupabaseConfigured()) return { categories: [], continents: [], countries: [] };
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { categories: [], continents: [], countries: [] };
  }
  const { data } = await supabase
    .from("catalog_products")
    .select("category_name, business_continent, business_country_code")
    .limit(500);
  const categories = new Set<string>();
  const continents = new Set<string>();
  const countries = new Set<string>();
  for (const row of (data ?? []) as Record<string, unknown>[]) {
    if (row.category_name) categories.add(String(row.category_name));
    if (row.business_continent) continents.add(String(row.business_continent));
    if (row.business_country_code) countries.add(String(row.business_country_code));
  }
  return {
    categories: [...categories].sort(),
    continents: [...continents].sort(),
    countries: [...countries].sort(),
  };
}

// ---------- Programme de lancement (checklist d'activité) ----------

/** Checklist d'activité calculée depuis les données réelles de la boutique. */
export function computeLaunchChecklist(args: {
  business: Business;
  productCount: number;
  productsWithPhoto: number;
  hasDeliveryZone: boolean;
  paymentConfigured: boolean;
  orderCount: number;
}): LaunchChecklist {
  return {
    shopPublished: Boolean(args.business.slug) && !args.business.is_suspended,
    hasNameAndLogo: Boolean(args.business.name) && Boolean(args.business.logo_url),
    hasFiveProducts: args.productCount >= 5 && args.productsWithPhoto >= 5,
    deliveryConfigured: args.hasDeliveryZone,
    paymentConfigured: args.paymentConfigured,
    hasOrder: args.orderCount >= 1,
  };
}
