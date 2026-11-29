import Link from "next/link";
import { redirect } from "next/navigation";
import { ScannerClient } from "@/components/events/ScannerClient";
import { ConfigWarning } from "@/components/ConfigWarning";
import { EXAMPLE_BUSINESS, EXAMPLE_TICKETS } from "@/lib/demo-data";
import { resolveBusinessForUser } from "@/lib/data";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

// Scanner QR à l'entrée : rôles owner et scanner uniquement.
// La vérification et le marquage sont faits côté serveur (/api/tickets/scan).

// Edge Runtime Cloudflare : requis par @cloudflare/next-on-pages pour
// les routes dynamiques avec Supabase.
export const runtime = "edge";

export default async function ScannerPage() {
  const configured = isSupabaseConfigured();

  if (!configured) {
    return (
      <main className="mx-auto max-w-xl px-4 py-6">
        <h1 className="text-2xl font-bold">Scanner QR</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Vérifiez les billets à l&apos;entrée : écran vert = valide, écran rouge = déjà scanné ou invalide.
        </p>
        <div className="mt-4">
          <ScannerClient
            businessId={EXAMPLE_BUSINESS.id}
            currency={EXAMPLE_BUSINESS.currency}
            demo
            demoTickets={EXAMPLE_TICKETS}
          />
        </div>
        <Link className="mt-4 inline-block text-sm text-brand-700 underline" href="/dashboard/events">
          Retour aux événements
        </Link>
      </main>
    );
  }

  const supabase = createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const resolved = await resolveBusinessForUser();
  if (!resolved) {
    return (
      <main className="mx-auto max-w-xl px-4 py-6">
        <h1 className="text-2xl font-bold">Scanner QR</h1>
        <div className="mt-4">
          <ConfigWarning message="Aucune entreprise trouvée pour ce compte. Seul un membre de l'entreprise (owner ou scanner) peut scanner les billets." />
        </div>
      </main>
    );
  }

  if (resolved.role !== "owner" && resolved.role !== "scanner") {
    return (
      <main className="mx-auto max-w-xl px-4 py-6">
        <h1 className="text-2xl font-bold">Scanner QR</h1>
        <div role="alert" className="mt-4 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <strong>Accès refusé.</strong> Votre rôle ({resolved.role}) ne permet pas de scanner les billets. Seuls le patron et le rôle scanner y ont accès.
        </div>
        <Link className="mt-4 inline-block text-sm text-brand-700 underline" href="/dashboard">
          Retour au tableau de bord
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-6">
      <h1 className="text-2xl font-bold">Scanner QR</h1>
      <p className="mt-1 text-sm text-neutral-600">
        {resolved.business.name} — rôle {resolved.role}. Écran vert = valide, écran rouge = déjà scanné ou invalide.
      </p>
      <div className="mt-4">
        <ScannerClient
          businessId={resolved.business.id}
          currency={resolved.business.currency}
          demo={false}
          demoTickets={[]}
        />
      </div>
      <Link className="mt-4 inline-block text-sm text-brand-700 underline" href="/dashboard/events">
        Retour aux événements
      </Link>
    </main>
  );
}
