import { EventClient } from "@/components/events/EventClient";
import { EmptyState } from "@/components/ConfigWarning";
import { EXAMPLE_BUSINESS, EXAMPLE_EVENTS, EXAMPLE_EVENT_SLUG, EXAMPLE_PAYMENT_SETTINGS } from "@/lib/demo-data";
import { getPaymentSettingsPublic, getPublicEventById } from "@/lib/data";
import { createServiceRoleClient, isSupabaseConfigured } from "@/lib/supabase/server";

// Page publique d'un événement. Le paramètre [slug] est l'identifiant
// de l'événement (uuid) quand Supabase est branché ; "exemple-evenement"
// est l'identifiant de démonstration.

export default async function EventPage({ params }: { params: { slug: string } }) {
  const slug = decodeURIComponent(params.slug);
  const configured = isSupabaseConfigured();

  if (!configured || slug === EXAMPLE_EVENT_SLUG) {
    const event = EXAMPLE_EVENTS[0];
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-bold">{event.title}</h1>
        <p className="mt-1 text-sm text-neutral-600">
          {event.location ?? ""} — {event.event_date ? new Date(event.event_date).toLocaleString("fr-FR") : "Date à confirmer"}
        </p>
        {event.description && <p className="mt-3 text-neutral-700">{event.description}</p>}
        <div className="mt-6">
          <EventClient
            event={event}
            businessName={EXAMPLE_BUSINESS.name}
            currency={EXAMPLE_BUSINESS.currency}
            paymentSettings={EXAMPLE_PAYMENT_SETTINGS}
            demo
          />
        </div>
      </main>
    );
  }

  const event = await getPublicEventById(slug);
  if (!event) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-bold">Événement introuvable</h1>
        <div className="mt-6">
          <EmptyState
            title="Aucun événement ne correspond à ce lien"
            description="Vérifiez le lien reçu par SMS ou WhatsApp, ou contactez l'organisateur."
          />
        </div>
      </main>
    );
  }

  if (!event.is_active) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-bold">{event.title}</h1>
        <div className="mt-6">
          <EmptyState
            title="Événement indisponible"
            description="Cet événement n'est plus actif : les billets ne sont plus en vente."
          />
        </div>
      </main>
    );
  }

  // Nom et devise de l'organisateur (service_role, colonnes publiques).
  let businessName = "Organisateur";
  let currency = "GHS";
  try {
    const supabase = createServiceRoleClient();
    const { data } = await supabase
      .from("businesses")
      .select("name, currency")
      .eq("id", event.business_id)
      .maybeSingle();
    if (data) {
      businessName = String((data as Record<string, unknown>).name);
      currency = String((data as Record<string, unknown>).currency ?? "GHS");
    }
  } catch {
    // On garde les valeurs par défaut, la page reste affichable.
  }
  const paymentSettings = await getPaymentSettingsPublic(event.business_id);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">{event.title}</h1>
      <p className="mt-1 text-sm text-neutral-600">
        {businessName}
        {event.location ? ` — ${event.location}` : ""}
        {event.event_date ? ` — ${new Date(event.event_date).toLocaleString("fr-FR")}` : ""}
      </p>
      {event.banner_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={event.banner_url} alt={`Affiche — ${event.title}`} className="mt-4 w-full rounded-2xl" />
      )}
      {event.description && <p className="mt-3 text-neutral-700">{event.description}</p>}
      <div className="mt-6">
        <EventClient
          event={event}
          businessName={businessName}
          currency={currency}
          paymentSettings={paymentSettings}
          demo={false}
        />
      </div>
    </main>
  );
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
