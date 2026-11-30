// Validation Zod — client ET routes API (mêmes schémas, messages en français).
// Aucune donnée réelle n'est validée ici : ce sont les règles applicables
// aux données saisies par le marchand / l'acheteur.
// Seul le module boutique existe : aucun schéma avis, billetterie, POS ou SMS.

import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .min(1, "Le numéro de téléphone est obligatoire.")
  .regex(
    /^\+?[0-9][0-9\s\-()]{7,14}$/,
    "Numéro de téléphone invalide. Exemple : +233 20 000 0000.",
  );

export const optionalPhoneSchema = z
  .string()
  .trim()
  .optional()
  .refine(
    (v) => v === undefined || v === "" || /^\+?[0-9][0-9\s\-()]{7,14}$/.test(v),
    "Numéro de téléphone invalide.",
  );

// ---------- Produits : catégories, variantes, publication au catalogue ----------

export const variantSchema = z.object({
  name: z.string().trim().min(1, "Le nom de la variante est obligatoire.").max(80),
  price: z.number({ invalid_type_error: "Le prix de la variante doit être un nombre." }).min(0, "Le prix ne peut pas être négatif."),
  stock_quantity: z.number().int("Le stock de la variante doit être un nombre entier.").min(0, "Le stock ne peut pas être négatif."),
});

export type VariantFormValues = z.infer<typeof variantSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Le nom de la catégorie est obligatoire.").max(80),
  sort_order: z.number().int().min(0).optional(),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;

export const productSchema = z.object({
  name: z.string().trim().min(2, "Le nom du produit est obligatoire (2 caractères minimum).").max(120),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  price: z.number({ invalid_type_error: "Le prix doit être un nombre." }).min(0, "Le prix ne peut pas être négatif."),
  cost_price: z
    .number({ invalid_type_error: "Le prix d'achat doit être un nombre." })
    .min(0, "Le prix d'achat ne peut pas être négatif.")
    .nullable()
    .optional(),
  stock_quantity: z.number().int("Le stock doit être un nombre entier.").min(0, "Le stock ne peut pas être négatif."),
  low_stock_threshold: z.number().int().min(0, "Le seuil d'alerte ne peut pas être négatif."),
  image_url: z.string().trim().url("L'URL de l'image doit être une URL valide.").optional().or(z.literal("")),
  is_active: z.boolean(),
  category_id: z.string().uuid("Catégorie invalide.").nullable().optional(),
  variants: z.array(variantSchema).max(20, "20 variantes maximum par produit.").optional(),
  publish_to_catalog: z.boolean().optional(),
});

export type ProductFormValues = z.infer<typeof productSchema>;

// ---------- Commandes (vitrine) ----------

export const orderItemSchema = z.object({
  product_id: z.string().uuid().nullable(),
  name: z.string().trim().min(1),
  variant_name: z.string().trim().max(80).nullable().optional(),
  quantity: z.number().int().min(1, "La quantité doit être au moins 1."),
  unit_price: z.number().min(0),
});

export const gpsSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().min(0).optional(),
});

export const orderBaseSchema = z.object({
  customer_name: z.string().trim().min(2, "Votre nom est obligatoire."),
  customer_phone: phoneSchema,
  delivery_location: z.string().trim().max(500).optional().or(z.literal("")),
  customer_gps: gpsSchema.nullable().optional(),
  items: z.array(orderItemSchema).min(1, "Le panier est vide."),
  payment_method: z.enum(["momo", "cash", "card"]),
});

export const createOrderSchema = orderBaseSchema;

export type CreateOrderValues = z.infer<typeof createOrderSchema>;

// ---------- Livraison : zones définies par le vendeur ----------

export const deliveryZoneSchema = z.object({
  name: z.string().trim().min(1, "Le nom de la zone est obligatoire.").max(120),
  fee: z.number({ invalid_type_error: "Les frais doivent être un nombre." }).min(0, "Les frais ne peuvent pas être négatifs."),
  min_order: z.number().min(0, "Le minimum de commande ne peut pas être négatif.").optional(),
  estimated_days: z.string().trim().max(80).optional().or(z.literal("")),
  pickup: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export type DeliveryZoneFormValues = z.infer<typeof deliveryZoneSchema>;

// ---------- Onboarding : création d'une boutique ----------

export const CONTINENTS = ["Afrique", "Europe", "Amérique du Nord", "Amérique du Sud", "Asie", "Océanie"] as const;

export const geoSchema = z.object({
  continent: z.string().trim().max(60).optional().or(z.literal("")),
  region: z.string().trim().max(120).optional().or(z.literal("")),
  district: z.string().trim().max(120).optional().or(z.literal("")),
  city: z.string().trim().max(120).optional().or(z.literal("")),
  locality: z.string().trim().max(120).optional().or(z.literal("")),
  neighbourhood: z.string().trim().max(120).optional().or(z.literal("")),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  public_location_label: z.string().trim().max(160).optional().or(z.literal("")),
});

export type GeoFormValues = z.infer<typeof geoSchema>;

/** Création d'une boutique (API /api/businesses + formulaire /dashboard/new). */
export const businessSchema = z.object({
  name: z.string().trim().min(2, "Le nom de l'entreprise est obligatoire (2 caractères minimum).").max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Le nom court doit contenir au moins 3 caractères.")
    .max(50, "Le nom court doit contenir au plus 50 caractères.")
    .regex(
      /^[a-z0-9][a-z0-9-]*[a-z0-9]$/,
      "Le nom court ne peut contenir que des minuscules, des chiffres et des tirets, sans tiret au début ni à la fin.",
    ),
  country_code: z.enum(["GH", "TG", "CI", "FR", "NG", "KE", "ZA", "US", "GB"]),
  currency: z.enum(["GHS", "XOF", "USD", "EUR", "NGN", "KES", "ZAR", "GBP"]),
  phone_whatsapp: optionalPhoneSchema,
}).merge(geoSchema);

export type BusinessFormValues = z.infer<typeof businessSchema>;

// ---------- Domaine personnalisé (manuel, vérifié) ----------

const hostnameRegex = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.[a-z0-9-]{1,63})*\.[a-z]{2,}$/i;

export const domainSchema = z.object({
  custom_domain: z
    .string()
    .trim()
    .toLowerCase()
    .max(253)
    .nullable()
    .optional()
    .refine(
      (v) => v === undefined || v === null || v === "" || hostnameRegex.test(v),
      "Nom de domaine invalide. Exemple : www.chez-akua.com",
    ),
});

export type DomainFormValues = z.infer<typeof domainSchema>;

// ---------- Apparence de la boutique (migration 0002) ----------

import { isPaletteColor } from "./appearance";

/** Réglages d'apparence : palette fermée, URL http(s), slogan 120 caractères max. */
export const appearanceSchema = z.object({
  primary_color: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine(
      (v) => v === undefined || v === null || v === "" || isPaletteColor(v),
      "Choisissez une couleur dans la palette proposée.",
    ),
  banner_url: z
    .string()
    .trim()
    .max(500, "L'URL de la bannière est trop longue.")
    .nullable()
    .optional()
    .refine((v) => {
      if (v === undefined || v === null || v === "") return true;
      try {
        const url = new URL(v);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    }, "L'URL de la bannière doit être une URL valide commençant par http:// ou https://."),
  tagline: z.string().trim().max(120, "Le slogan doit contenir au plus 120 caractères.").nullable().optional(),
  logo_url: z
    .string()
    .trim()
    .max(500, "L'URL du logo est trop longue.")
    .nullable()
    .optional()
    .refine((v) => {
      if (v === undefined || v === null || v === "") return true;
      try {
        const url = new URL(v);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    }, "L'URL du logo doit être une URL valide commençant par http:// ou https://."),
});

export type AppearanceFormValues = z.infer<typeof appearanceSchema>;

// ---------- Paiements du marchand (BYOG) ----------

export const paymentSettingsSchema = z.object({
  provider: z.enum(["paystack", "stripe", "flutterwave", "momo_direct", "cash"]),
  publicKey: z.string().trim().max(500).optional().or(z.literal("")),
  secretKey: z.string().max(500).optional().or(z.literal("")),
  momoNumber: z.string().trim().max(30).optional().or(z.literal("")),
  momoName: z.string().trim().max(120).optional().or(z.literal("")),
  momoNetwork: z.enum(["MTN", "Telecel", "AT", "AirtelTigo", "Orange", "Moov", "Wave"]).optional().or(z.literal("")),
});

export type PaymentSettingsFormValues = z.infer<typeof paymentSettingsSchema>;
