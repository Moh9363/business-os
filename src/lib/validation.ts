// Validation Zod — client ET routes API (mêmes schémas, messages en français).
// Aucune donnée réelle n'est validée ici : ce sont les règles applicables
// aux données saisies par le marchand / l'acheteur / le caissier.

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
});

export type ProductFormValues = z.infer<typeof productSchema>;

export const orderItemSchema = z.object({
  product_id: z.string().uuid().nullable(),
  name: z.string().trim().min(1),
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
  payment_method: z.enum(["momo", "cash", "card", "credit"]),
});

export const createOrderSchema = orderBaseSchema;

export type CreateOrderValues = z.infer<typeof createOrderSchema>;

export const posSaleBaseSchema = orderBaseSchema.extend({
  due_date: z.string().optional(),
});

export const posSaleSchema = posSaleBaseSchema.superRefine((values, ctx) => {
  if (values.payment_method === "credit") {
    if (!values.due_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["due_date"],
        message: "La date d'échéance est obligatoire pour une vente à crédit.",
      });
    }
  }
});

export type PosSaleValues = z.infer<typeof posSaleSchema>;

export const expenseSchema = z.object({
  title: z.string().trim().min(2, "Le libellé de la dépense est obligatoire.").max(120),
  amount: z.number({ invalid_type_error: "Le montant doit être un nombre." }).min(0, "Le montant ne peut pas être négatif."),
});

export type ExpenseFormValues = z.infer<typeof expenseSchema>;

// ---------- Module 3 : avis Google Maps ----------

/** Invitation SMS préparée dans le dashboard (prénom + téléphone, aucun envoi ici). */
export const reviewInviteSchema = z.object({
  customer_name: z.string().trim().min(2, "Le prénom du client est obligatoire.").max(80),
  customer_phone: phoneSchema,
});

export type ReviewInviteValues = z.infer<typeof reviewInviteSchema>;

/** Lien direct d'avis Google Maps renseigné par le marchand. */
export const googleReviewUrlSchema = z.object({
  google_review_url: z
    .string()
    .trim()
    .url("Le lien d'avis doit être une URL valide (ex. https://g.page/r/…).")
    .max(500),
});

export type GoogleReviewUrlValues = z.infer<typeof googleReviewUrlSchema>;

/** Note déposée sur /review/[slug] (API /api/reviews). */
export const reviewSubmissionSchema = z.object({
  business_id: z.string().uuid("Entreprise invalide."),
  customer_name: z.string().trim().max(80).optional().or(z.literal("")),
  customer_phone: optionalPhoneSchema,
  rating: z
    .number({ invalid_type_error: "La note est obligatoire." })
    .int("La note doit être un entier.")
    .min(1, "La note doit être entre 1 et 5.")
    .max(5, "La note doit être entre 1 et 5."),
  private_feedback: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const reviewSubmissionRefinedSchema = reviewSubmissionSchema.superRefine((values, ctx) => {
  if (values.rating <= 3 && !values.private_feedback?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["private_feedback"],
      message: "Dites-nous ce qui n'a pas été, en quelques mots, pour que le patron puisse vous répondre en privé.",
    });
  }
});

export type ReviewSubmissionValues = z.infer<typeof reviewSubmissionSchema>;

// ---------- Module 4 : billetterie & scanner QR ----------

export const ticketTypeSchema = z.object({
  name: z.string().trim().min(1, "Le nom de la catégorie est obligatoire.").max(60),
  price: z.number({ invalid_type_error: "Le prix doit être un nombre." }).min(0, "Le prix ne peut pas être négatif."),
  quantity: z
    .number()
    .int("La quantité doit être un nombre entier.")
    .min(0, "La quantité ne peut pas être négative.")
    .nullable()
    .optional(),
});

export type TicketTypeFormValues = z.infer<typeof ticketTypeSchema>;

export const eventSchema = z.object({
  title: z.string().trim().min(2, "Le titre de l'événement est obligatoire.").max(160),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  event_date: z.string().trim().optional().or(z.literal("")),
  location: z.string().trim().max(200).optional().or(z.literal("")),
  banner_url: z.string().trim().url("L'URL de l'affiche doit être une URL valide.").optional().or(z.literal("")),
  ticket_types: z.array(ticketTypeSchema).min(1, "Ajoutez au moins une catégorie de billets."),
  is_active: z.boolean(),
});

export type EventFormValues = z.infer<typeof eventSchema>;

export const ticketPurchaseSchema = z.object({
  event_id: z.string().uuid("Événement invalide."),
  ticket_type: z.string().trim().min(1, "Choisissez une catégorie de billet."),
  buyer_name: z.string().trim().min(2, "Votre nom est obligatoire.").max(80),
  buyer_phone: phoneSchema,
  amount_paid: z.number({ invalid_type_error: "Le montant doit être un nombre." }).min(0, "Le montant ne peut pas être négatif."),
  quantity: z.number().int("La quantité doit être un nombre entier.").min(1).max(10).optional(),
  payment_method: z.enum(["momo", "cash", "card"]),
});

export type TicketPurchaseValues = z.infer<typeof ticketPurchaseSchema>;

export const ticketScanSchema = z.object({
  business_id: z.string().uuid("Entreprise invalide."),
  qr_token: z.string().trim().min(8, "Le code du billet est invalide."),
});

export type TicketScanValues = z.infer<typeof ticketScanSchema>;

// ---------- Onboarding : création de la première entreprise ----------

/** Création d'une entreprise (API /api/businesses + formulaire /dashboard/new). */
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
  active_modules: z
    .object({
      catalog: z.boolean().optional(),
      pos: z.boolean().optional(),
      reviews: z.boolean().optional(),
      tickets: z.boolean().optional(),
    })
    .partial()
    .optional(),
});

export type BusinessFormValues = z.infer<typeof businessSchema>;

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
});

export type AppearanceFormValues = z.infer<typeof appearanceSchema>;
