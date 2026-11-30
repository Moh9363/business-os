import { ConfigWarning } from "@/components/ConfigWarning";
import { NoBusinessEmptyState } from "@/components/NoBusinessEmptyState";
import { DeliveryZonesClient } from "@/components/dashboard/DeliveryZonesClient";
import { EXAMPLE_DELIVERY_ZONES } from "@/lib/demo-data";
import { getDeliveryZonesForBusiness, resolveBusinessForUser } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "edge";

export default async function DeliverySettingsPage() {
  const configured = isSupabaseConfigured();
  const resolved = await resolveBusinessForUser();

  if (configured && !resolved) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Livraison</h1>
        <NoBusinessEmptyState
          title="Aucune boutique pour ce compte"
          description="Créez votre boutique pour définir vos zones de livraison et le retrait sur place."
        />
      </div>
    );
  }

  if (!configured || !resolved) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Livraison</h1>
        <ConfigWarning message="Supabase n'est pas configuré : les zones ci-dessous sont des exemples, modifiables localement uniquement." />
        <DeliveryZonesClient currency="GHS" initialZones={EXAMPLE_DELIVERY_ZONES} configured={false} />
      </div>
    );
  }

  const zones = await getDeliveryZonesForBusiness(resolved.business.id);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Livraison</h1>
      <p className="text-sm text-neutral-600">
        Définissez vos zones, vos frais et le retrait sur place. Vous gérez vous-même vos livreurs et
        transporteurs : aucune flotte, aucune intégration transporteur dans cette version.
      </p>
      <DeliveryZonesClient currency={resolved.business.currency} initialZones={zones} configured />
    </div>
  );
}
