// Données "Exemple" — utilisées UNIQUEMENT quand Supabase n'est pas configuré
// (variables d'environnement absentes). Aucun numéro réel, aucun vendeur réel,
// aucun numéro Mobile Money réel : les libellés "Exemple" sont obligatoires
// dans l'interface. Dès que Supabase est branché, ces données ne servent plus.

import type {
  Business,
  Category,
  DeliveryZone,
  Order,
  PaymentSettingsPublic,
  Product,
} from "./types";

export const EXAMPLE_BUSINESS_ID = "00000000-0000-0000-0000-000000000001";

export const EXAMPLE_BUSINESS: Business = {
  id: EXAMPLE_BUSINESS_ID,
  owner_id: "00000000-0000-0000-0000-000000000000",
  name: "Exemple — Boutique de démonstration",
  slug: "exemple-boutique",
  custom_domain: null,
  domain_status: "none",
  domain_expires_at: null,
  country_code: "GH",
  currency: "GHS",
  phone_whatsapp: null,
  logo_url: null,
  primary_color: null,
  banner_url: null,
  tagline: null,
  continent: "Afrique",
  region: "Greater Accra",
  district: null,
  city: "Accra",
  locality: null,
  neighbourhood: null,
  latitude: null,
  longitude: null,
  public_location_label: "Accra, Greater Accra",
  is_suspended: false,
  subscription_status: "trial",
  subscription_ends_at: null,
  is_launch_seller: false,
  launch_trial_ends_at: null,
};

/** Aucun numéro MoMo réel : momo_number est null, l'UI doit l'annoncer clairement. */
export const EXAMPLE_PAYMENT_SETTINGS: PaymentSettingsPublic = {
  business_id: EXAMPLE_BUSINESS_ID,
  provider: "momo_direct",
  public_key: null,
  momo_number: null,
  momo_name: null,
  momo_network: null,
  has_secret_key: false,
};

export const EXAMPLE_CATEGORIES: Category[] = [
  { id: "00000000-0000-0000-0000-000000000011", business_id: EXAMPLE_BUSINESS_ID, name: "Exemple — Plats", sort_order: 0 },
  { id: "00000000-0000-0000-0000-000000000012", business_id: EXAMPLE_BUSINESS_ID, name: "Exemple — Boissons", sort_order: 1 },
];

export const EXAMPLE_DELIVERY_ZONES: DeliveryZone[] = [
  {
    id: "00000000-0000-0000-0000-000000000021",
    business_id: EXAMPLE_BUSINESS_ID,
    name: "Exemple — Accra centre",
    fee: 15,
    min_order: 0,
    estimated_days: "Le jour même",
    pickup: false,
    is_active: true,
  },
  {
    id: "00000000-0000-0000-0000-000000000022",
    business_id: EXAMPLE_BUSINESS_ID,
    name: "Exemple — Retrait sur place",
    fee: 0,
    min_order: 0,
    estimated_days: null,
    pickup: true,
    is_active: true,
  },
];

export const EXAMPLE_PRODUCTS: Product[] = [
  {
    id: "00000000-0000-0000-0000-000000000101",
    business_id: EXAMPLE_BUSINESS_ID,
    name: "Exemple — Plat du jour",
    description: "Plat d'exemple uniquement, pour tester le catalogue de la boutique.",
    price: 45,
    cost_price: 25,
    stock_quantity: 10,
    low_stock_threshold: 5,
    image_url: null,
    is_active: true,
    category_id: EXAMPLE_CATEGORIES[0].id,
    variants: [{ name: "Petite portion", price: 35, stock_quantity: 5 }],
    publish_to_catalog: true,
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
    category_id: EXAMPLE_CATEGORIES[1].id,
    variants: [],
    publish_to_catalog: false,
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
    category_id: null,
    variants: [],
    publish_to_catalog: false,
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
      { product_id: EXAMPLE_PRODUCTS[0].id, name: "Exemple — Plat du jour", variant_name: null, quantity: 2, unit_price: 45, unit_cost_price: 25 },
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
    source: "shop",
    cashier_id: null,
    customer_name: "Exemple — Client en ligne",
    customer_phone: null,
    delivery_location: null,
    customer_gps: null,
    items: [
      { product_id: EXAMPLE_PRODUCTS[0].id, name: "Exemple — Plat du jour", variant_name: "Petite portion", quantity: 1, unit_price: 35, unit_cost_price: 25 },
      { product_id: EXAMPLE_PRODUCTS[1].id, name: "Exemple — Boisson fraîche", variant_name: null, quantity: 2, unit_price: 12, unit_cost_price: 6 },
    ],
    total_amount: 59,
    payment_method: "cash",
    payment_status: "paid",
    due_date: null,
    payment_reference: null,
    created_at: todayIso(1),
  },
];
