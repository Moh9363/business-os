// Accès données côté serveur (Server Components / routes API).
// Règles :
// - Vitrines publiques (/shop) : service_role, colonnes publiques UNIQUEMENT
//   (jamais cost_price, jamais encrypted_secret_key). Sans clé service_role,
//   on renvoie null et la page bascule en mode "Exemple".
// - Dashboard / POS : client authentifié (cookies, RLS). cost_price n'est
//   sélectionné que pour le owner ; le caissier reçoit les produits sans
//   cette colonne (la RLS seule ne masque pas les colonnes — voir migration).

import {
  createClient,
  createServiceRoleClient,
  isSupabaseConfigured,
} from "./supabase/server";
import { computeNetProfit } from "./shop-helpers";
import { toNumber, type Business, type BusinessEvent, type Expense, type Order, type PaymentSettingsPublic, type Product, type PublicProduct, type ReviewRequest, type StaffRole, type Ticket, type TicketType } from "./types";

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
    source: (row.source as Order["source"]) ?? "shop",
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

function normalizeExpense(row: Record<string, unknown>): Expense {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    recorded_by: (row.recorded_by as string | null) ?? null,
    title: String(row.title),
    amount: toNumber(row.amount),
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
    country_code: String(row.country_code ?? "GH"),
    currency: String(row.currency ?? "GHS"),
    phone_whatsapp: (row.phone_whatsapp as string | null) ?? null,
    google_review_url: (row.google_review_url as string | null) ?? null,
    logo_url: (row.logo_url as string | null) ?? null,
    primary_color: (row.primary_color as string | null) ?? null,
    banner_url: (row.banner_url as string | null) ?? null,
    tagline: (row.tagline as string | null) ?? null,
    sms_balance: toNumber(row.sms_balance, 100),
    active_modules: (row.active_modules as Record<string, boolean>) ?? {},
  };
}

function normalizeReviewRequest(row: Record<string, unknown>): ReviewRequest {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    customer_name: (row.customer_name as string | null) ?? null,
    customer_phone: (row.customer_phone as string | null) ?? null,
    rating: row.rating == null ? null : toNumber(row.rating),
    private_feedback: (row.private_feedback as string | null) ?? null,
    redirected_to_google: row.redirected_to_google === true,
    created_at: String(row.created_at),
  };
}

function normalizeTicketType(raw: unknown): TicketType {
  const t = (raw ?? {}) as Record<string, unknown>;
  return {
    name: String(t.name ?? ""),
    price: toNumber(t.price),
    quantity: t.quantity == null ? null : toNumber(t.quantity),
  };
}

function normalizeEvent(row: Record<string, unknown>): BusinessEvent {
  const rawTypes = Array.isArray(row.ticket_types) ? row.ticket_types : [];
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    title: String(row.title),
    description: (row.description as string | null) ?? null,
    event_date: (row.event_date as string | null) ?? null,
    location: (row.location as string | null) ?? null,
    banner_url: (row.banner_url as string | null) ?? null,
    ticket_types: rawTypes.map(normalizeTicketType).filter((t) => t.name !== ""),
    is_active: row.is_active !== false,
    created_at: String(row.created_at),
  };
}

function normalizeTicket(row: Record<string, unknown>): Ticket {
  return {
    id: String(row.id),
    event_id: String(row.event_id),
    business_id: String(row.business_id),
    buyer_name: String(row.buyer_name),
    buyer_phone: (row.buyer_phone as string | null) ?? null,
    ticket_type: String(row.ticket_type),
    amount_paid: toNumber(row.amount_paid),
    qr_token: String(row.qr_token),
    is_scanned: row.is_scanned === true,
    scanned_at: (row.scanned_at as string | null) ?? null,
    scanned_by: (row.scanned_by as string | null) ?? null,
    created_at: String(row.created_at),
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
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return null;

  const { data: owned } = await supabase
    .from("businesses")
    .select("id, owner_id, name, slug, custom_domain, country_code, currency, phone_whatsapp, google_review_url, logo_url, primary_color, banner_url, tagline, sms_balance, active_modules")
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
    .select("id, owner_id, name, slug, custom_domain, country_code, currency, phone_whatsapp, google_review_url, logo_url, primary_color, banner_url, tagline, sms_balance, active_modules")
    .eq("id", (staff as Record<string, unknown>).business_id)
    .maybeSingle();
  if (!businessRow) return null;
  const role = (staff as Record<string, unknown>).role as StaffRole;
  return { business: normalizeBusiness(businessRow as Record<string, unknown>), role, userId: user.id };
}

/** Vitrine publique : entreprise par slug ou domaine personnalisé (service_role). */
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
    .select("id, owner_id, name, slug, custom_domain, country_code, currency, phone_whatsapp, google_review_url, logo_url, primary_color, banner_url, tagline, sms_balance, active_modules")
    .or(`slug.eq.${slugOrDomain},custom_domain.eq.${slugOrDomain}`)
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
    .select("id, business_id, name, description, price, stock_quantity, low_stock_threshold, image_url, is_active")
    .eq("business_id", businessId)
    .eq("is_active", true)
    .order("name");
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map((row) => normalizeProduct(row, false) as PublicProduct);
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
    .select("business_id, provider, public_key, momo_number, momo_name, momo_network")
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
  };
}

export async function getProductsForBusiness(
  businessId: string,
  includeCost: boolean,
): Promise<(Product | PublicProduct)[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = createClient();
  const columns = includeCost
    ? "id, business_id, name, description, price, cost_price, stock_quantity, low_stock_threshold, image_url, is_active"
    : "id, business_id, name, description, price, stock_quantity, low_stock_threshold, image_url, is_active";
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
  const supabase = createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeOrder);
}

export async function getExpensesForBusiness(businessId: string, limit = 50): Promise<Expense[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("expenses")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeExpense);
}

export interface DailySummary {
  grossProfit: number;
  expensesTotal: number;
  netProfit: number;
  salesTotal: number;
  paidCount: number;
}

/** Résumé du jour : essaie la fonction SQL, sinon calcul local sur les données du jour. */
export async function getDailySummary(businessId: string, day: Date = new Date()): Promise<DailySummary> {
  const orders = await getOrdersForBusiness(businessId, 200);
  const expenses = await getExpensesForBusiness(businessId, 200);
  const dayStart = new Date(day);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const todayOrders = orders.filter((o) => {
    const d = new Date(o.created_at);
    return d >= dayStart && d < dayEnd;
  });
  const todayExpenses = expenses.filter((e) => {
    const d = new Date(e.created_at);
    return d >= dayStart && d < dayEnd;
  });
  const local = computeNetProfit(todayOrders, todayExpenses);

  // Fonction SQL daily_net_profit() quand elle est disponible.
  let netProfit = local.netProfit;
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const dayStr = dayStart.toISOString().slice(0, 10);
      const { data, error } = await supabase.rpc("daily_net_profit", {
        p_business_id: businessId,
        p_day: dayStr,
      });
      if (!error && data != null) netProfit = toNumber(data);
    } catch {
      // On garde le calcul local, déjà correct.
    }
  }
  return {
    ...local,
    netProfit,
    paidCount: todayOrders.filter((o) => o.payment_status === "paid").length,
  };
}

/** Masque unit_cost_price des articles pour les non-owners (caissier / vitrine). */
export function stripOrderCosts(order: Order): Order {
  return {
    ...order,
    items: order.items.map((item) => ({ ...item, unit_cost_price: null })),
  };
}

// ---------- Modules 3 et 4 ----------

/** Demandes d'avis d'une entreprise (utilisateur authentifié, RLS). */
export async function getReviewRequestsForBusiness(businessId: string, limit = 50): Promise<ReviewRequest[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("review_requests")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeReviewRequest);
}

/** Événements d'une entreprise (utilisateur authentifié, RLS). */
export async function getEventsForBusiness(businessId: string): Promise<BusinessEvent[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("business_id", businessId)
    .order("event_date", { ascending: true });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeEvent);
}

/** Billets d'une entreprise (utilisateur authentifié, RLS). */
export async function getTicketsForBusiness(businessId: string, limit = 100): Promise<Ticket[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(normalizeTicket);
}

/** Événement public par identifiant (service_role, colonnes sans secret). */
export async function getPublicEventById(eventId: string): Promise<BusinessEvent | null> {
  if (!isSupabaseConfigured()) return null;
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return null;
  }
  const { data, error } = await supabase
    .from("events")
    .select("id, business_id, title, description, event_date, location, banner_url, ticket_types, is_active, created_at")
    .eq("id", eventId)
    .maybeSingle();
  if (error || !data) return null;
  return normalizeEvent(data as Record<string, unknown>);
}

/** Billet par qr_token (service_role, page de vérification publique). */
export async function getTicketByQrToken(qrToken: string): Promise<Ticket | null> {
  if (!isSupabaseConfigured()) return null;
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return null;
  }
  const { data, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("qr_token", qrToken)
    .maybeSingle();
  if (error || !data) return null;
  return normalizeTicket(data as Record<string, unknown>);
}
