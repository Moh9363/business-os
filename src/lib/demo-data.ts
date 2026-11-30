// Données "Exemple" — utilisées UNIQUEMENT quand Supabase n'est pas configuré
// (variables d'environnement absentes). Aucun numéro réel, aucun vendeur réel,
// aucun numéro Mobile Money réel : les libellés "Exemple" sont obligatoires
// dans l'interface. Dès que Supabase est branché, ces données ne servent plus.

import type {
  Business,
  BusinessEvent,
  Expense,
  Order,
  PaymentSettingsPublic,
  Product,
  ReviewRequest,
  Ticket,
} from "./types";

export const EXAMPLE_BUSINESS_ID = "00000000-0000-0000-0000-000000000001";

export const EXAMPLE_BUSINESS: Business = {
  id: EXAMPLE_BUSINESS_ID,
  owner_id: "00000000-0000-0000-0000-000000000000",
  name: "Exemple — Boutique de démonstration",
  slug: "exemple-boutique",
  custom_domain: null,
  country_code: "GH",
  currency: "GHS",
  phone_whatsapp: null,
  google_review_url: null,
  logo_url: null,
  primary_color: null,
  banner_url: null,
  tagline: null,
  sms_balance: 100,
  active_modules: { catalog: true, pos: true, reviews: false, tickets: false },
};

/** Aucun numéro MoMo réel : momo_number est null, l'UI doit l'annoncer clairement. */
export const EXAMPLE_PAYMENT_SETTINGS: PaymentSettingsPublic = {
  business_id: EXAMPLE_BUSINESS_ID,
  provider: "momo_direct",
  public_key: null,
  momo_number: null,
  momo_name: null,
  momo_network: null,
};

export const EXAMPLE_PRODUCTS: Product[] = [
  {
    id: "00000000-0000-0000-0000-000000000101",
    business_id: EXAMPLE_BUSINESS_ID,
    name: "Exemple — Plat du jour",
    description: "Plat d'exemple uniquement, pour tester le catalogue et la caisse.",
    price: 45,
    cost_price: 25,
    stock_quantity: 10,
    low_stock_threshold: 5,
    image_url: null,
    is_active: true,
  },
  {
    id: "00000000-0000-0000-0000-000000000102",
    business_id: EXAMPLE_BUSINESS_ID,
    name: "Exemple — Boisson fraîche",
    description: "Boisson d'exemple, stock bas pour tester l'alerte.",
    price: 12,
    cost_price: 6,
    stock_quantity: 3,
    low_stock_threshold: 5,
    image_url: null,
    is_active: true,
  },
  {
    id: "00000000-0000-0000-0000-000000000103",
    business_id: EXAMPLE_BUSINESS_ID,
    name: "Exemple — Produit en rupture",
    description: "Produit d'exemple en rupture de stock.",
    price: 30,
    cost_price: 18,
    stock_quantity: 0,
    low_stock_threshold: 5,
    image_url: null,
    is_active: true,
  },
];

function todayIso(hoursOffset = 0): string {
  const d = new Date();
  d.setHours(d.getHours() - hoursOffset);
  return d.toISOString();
}

export const EXAMPLE_ORDERS: Order[] = [
  {
    id: "00000000-0000-0000-0000-000000000201",
    business_id: EXAMPLE_BUSINESS_ID,
    order_number: "CMD-EXEMPLE-001",
    source: "shop",
    cashier_id: null,
    customer_name: "Exemple — Ama",
    customer_phone: null,
    delivery_location: "Exemple — Quartier, Accra",
    customer_gps: { latitude: 5.6037, longitude: -0.187 },
    items: [
      { product_id: EXAMPLE_PRODUCTS[0].id, name: "Exemple — Plat du jour", quantity: 2, unit_price: 45, unit_cost_price: 25 },
    ],
    total_amount: 90,
    payment_method: "momo",
    payment_status: "pending",
    due_date: null,
    payment_reference: null,
    created_at: todayIso(2),
  },
  {
    id: "00000000-0000-0000-0000-000000000202",
    business_id: EXAMPLE_BUSINESS_ID,
    order_number: "CMD-EXEMPLE-002",
    source: "pos",
    cashier_id: null,
    customer_name: "Exemple — Client comptoir",
    customer_phone: null,
    delivery_location: null,
    customer_gps: null,
    items: [
      { product_id: EXAMPLE_PRODUCTS[0].id, name: "Exemple — Plat du jour", quantity: 1, unit_price: 45, unit_cost_price: 25 },
      { product_id: EXAMPLE_PRODUCTS[1].id, name: "Exemple — Boisson fraîche", quantity: 2, unit_price: 12, unit_cost_price: 6 },
    ],
    total_amount: 69,
    payment_method: "cash",
    payment_status: "paid",
    due_date: null,
    payment_reference: null,
    created_at: todayIso(1),
  },
  {
    id: "00000000-0000-0000-0000-000000000203",
    business_id: EXAMPLE_BUSINESS_ID,
    order_number: "CMD-EXEMPLE-003",
    source: "pos",
    cashier_id: null,
    customer_name: "Exemple — Client à crédit",
    customer_phone: null,
    delivery_location: null,
    customer_gps: null,
    items: [
      { product_id: EXAMPLE_PRODUCTS[0].id, name: "Exemple — Plat du jour", quantity: 1, unit_price: 45, unit_cost_price: 25 },
    ],
    total_amount: 45,
    payment_method: "credit",
    payment_status: "pending",
    due_date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    payment_reference: null,
    created_at: todayIso(3),
  },
];

export const EXAMPLE_EXPENSES: Expense[] = [
  {
    id: "00000000-0000-0000-0000-000000000301",
    business_id: EXAMPLE_BUSINESS_ID,
    recorded_by: null,
    title: "Exemple — Électricité",
    amount: 20,
    created_at: todayIso(1),
  },
  {
    id: "00000000-0000-0000-0000-000000000302",
    business_id: EXAMPLE_BUSINESS_ID,
    recorded_by: null,
    title: "Exemple — Transport",
    amount: 10,
    created_at: todayIso(0),
  },
];

// ---------- Modules 3 et 4 : exemples uniquement ----------

export const EXAMPLE_REVIEW_REQUESTS: ReviewRequest[] = [
  {
    id: "00000000-0000-0000-0000-000000000401",
    business_id: EXAMPLE_BUSINESS_ID,
    customer_name: "Exemple — Ama",
    customer_phone: null,
    rating: 5,
    private_feedback: null,
    redirected_to_google: true,
    created_at: todayIso(1),
  },
  {
    id: "00000000-0000-0000-0000-000000000402",
    business_id: EXAMPLE_BUSINESS_ID,
    customer_name: "Exemple — Kofi",
    customer_phone: null,
    rating: 2,
    private_feedback: "Exemple — L'attente a été trop longue, en privé uniquement.",
    redirected_to_google: false,
    created_at: todayIso(0),
  },
  {
    id: "00000000-0000-0000-0000-000000000403",
    business_id: EXAMPLE_BUSINESS_ID,
    customer_name: "Exemple — Efua",
    customer_phone: null,
    rating: 4,
    private_feedback: null,
    redirected_to_google: true,
    created_at: todayIso(3),
  },
];

export const EXAMPLE_EVENT_ID = "00000000-0000-0000-0000-000000000501";
export const EXAMPLE_EVENT_SLUG = "exemple-evenement";

export const EXAMPLE_EVENTS: BusinessEvent[] = [
  {
    id: EXAMPLE_EVENT_ID,
    business_id: EXAMPLE_BUSINESS_ID,
    title: "Exemple — Soirée de démonstration",
    description: "Événement d'exemple uniquement, pour tester la billetterie et le scanner.",
    event_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    location: "Exemple — Accra",
    banner_url: null,
    ticket_types: [
      { name: "Standard", price: 50, quantity: 100 },
      { name: "VIP", price: 120, quantity: 20 },
      { name: "Montant libre (collecte)", price: 0, quantity: null },
    ],
    is_active: true,
    created_at: todayIso(2),
  },
];

export const EXAMPLE_TICKETS: Ticket[] = [
  {
    id: "00000000-0000-0000-0000-000000000601",
    event_id: EXAMPLE_EVENT_ID,
    business_id: EXAMPLE_BUSINESS_ID,
    buyer_name: "Exemple — Ama",
    buyer_phone: null,
    ticket_type: "Standard",
    amount_paid: 50,
    qr_token: "exemple-billet-valide-001",
    is_scanned: false,
    scanned_at: null,
    scanned_by: null,
    created_at: todayIso(1),
  },
  {
    id: "00000000-0000-0000-0000-000000000602",
    event_id: EXAMPLE_EVENT_ID,
    business_id: EXAMPLE_BUSINESS_ID,
    buyer_name: "Exemple — Kofi",
    buyer_phone: null,
    ticket_type: "VIP",
    amount_paid: 120,
    qr_token: "exemple-billet-scanne-002",
    is_scanned: true,
    scanned_at: todayIso(0),
    scanned_by: null,
    created_at: todayIso(2),
  },
];
