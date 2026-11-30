// Normalisation minimale d'une boutique pour l'administration de la
// plateforme (service_role). Ne sélectionne jamais de clé ni de secret.

import { computeLaunchChecklist } from "./data";
import { toNumber, type Business } from "./types";
import type { LaunchChecklist } from "./types";

export { computeLaunchChecklist };
export type { LaunchChecklist };

export function normalizeBusinessForAdmin(row: Record<string, unknown>): Business {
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
