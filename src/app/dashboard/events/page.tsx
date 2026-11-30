import { EventsClient } from "@/components/events/EventsClient";
import { NoBusinessEmptyState } from "@/components/NoBusinessEmptyState";
import { EXAMPLE_BUSINESS, EXAMPLE_EVENTS, EXAMPLE_TICKETS } from "@/lib/demo-data";
import { getEventsForBusiness, getTicketsForBusiness, resolveBusinessForUser } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";

// Edge Runtime Cloudflare : requis par @cloudflare/next-on-pages pour
// les routes dynamiques avec Supabase.
export const runtime = "edge";

export default async function EventsPage() {
  const configured = isSupabaseConfigured();
  const resolved = await resolveBusinessForUser();

  if (configured && !resolved) {
    // Supabase configuré mais aucune entreprise : on guide vers la
    // création au lieu d'afficher des événements d'exemple comme réels.
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Événements &amp; billets</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Créez des événements, des catégories de billets (Standard, VIP, montant libre) et scannez les QR à l&apos;entrée.
          </p>
        </div>
        <NoBusinessEmptyState
          title="Aucune entreprise pour ce compte"
          description="Créez votre entreprise pour publier votre premier événement et vendre vos premiers billets."
        />
      </div>
    );
  }

  if (!configured || !resolved) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Événements &amp; billets</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Créez des événements, des catégories de billets (Standard, VIP, montant libre) et scannez les QR à l&apos;entrée.
          </p>
        </div>
        <EventsClient
          currency={EXAMPLE_BUSINESS.currency}
          initialEvents={EXAMPLE_EVENTS}
          initialTickets={EXAMPLE_TICKETS}
          configured={configured}
          demo
        />
      </div>
    );
  }

  const events = await getEventsForBusiness(resolved.business.id);
  const tickets = await getTicketsForBusiness(resolved.business.id);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Événements &amp; billets</h1>
        <p className="mt-1 text-sm text-neutral-600">
          {resolved.business.name} — rôle {resolved.role}. Seul le patron crée et modifie les événements.
        </p>
      </div>
      <EventsClient
        currency={resolved.business.currency}
        initialEvents={events}
        initialTickets={tickets}
        configured
        demo={false}
      />
    </div>
  );
}
