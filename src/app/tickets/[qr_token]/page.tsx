import Link from "next/link";
import QRCode from "qrcode";
import { EmptyState } from "@/components/ConfigWarning";
import { formatCurrency } from "@/lib/currency";
import { buildTicketMessage, whatsappShareLink } from "@/lib/shop-helpers";
import { EXAMPLE_BUSINESS, EXAMPLE_EVENTS, EXAMPLE_TICKETS } from "@/lib/demo-data";
import { getPublicEventById, getTicketByQrToken } from "@/lib/data";
import { createServiceRoleClient, isSupabaseConfigured } from "@/lib/supabase/server";

// Billet numérique vérifiable : QR encodant l'URL de cette page, code de
// vérification en texte, statut de scan. Le QR est généré côté serveur
// avec la librairie "qrcode" (aucune fausse image).

export default async function TicketPage({ params }: { params: { qr_token: string } }) {
  const qrToken = decodeURIComponent(params.qr_token);
  const configured = isSupabaseConfigured();

  let ticket = null as Awaited<ReturnType<typeof getTicketByQrToken>>;
  let demo = false;
  if (!configured) {
    ticket = EXAMPLE_TICKETS.find((t) => t.qr_token === qrToken) ?? null;
    demo = true;
  } else {
    ticket = await getTicketByQrToken(qrToken);
  }

  if (!ticket) {
    return (
      <main className="mx-auto max-w-md px-4 py-10 text-center">
        <div role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-6">
          <h1 className="text-2xl font-bold text-red-900">Billet invalide</h1>
          <p className="mt-2 text-sm text-red-800">
            Ce code ne correspond à aucun billet. Vérifiez le lien reçu par SMS ou WhatsApp.
          </p>
          <p className="mt-2 break-all font-mono text-xs text-red-700">Code : {qrToken}</p>
        </div>
      </main>
    );
  }

  const event = demo
    ? EXAMPLE_EVENTS.find((e) => e.id === ticket.event_id) ?? EXAMPLE_EVENTS[0]
    : await getPublicEventById(ticket.event_id);

  let businessName = EXAMPLE_BUSINESS.name;
  let currency = EXAMPLE_BUSINESS.currency;
  if (!demo) {
    try {
      const supabase = createServiceRoleClient();
      const { data } = await supabase
        .from("businesses")
        .select("name, currency")
        .eq("id", ticket.business_id)
        .maybeSingle();
      if (data) {
        businessName = String((data as Record<string, unknown>).name);
        currency = String((data as Record<string, unknown>).currency ?? "GHS");
      }
    } catch {
      // Valeurs par défaut conservées.
    }
  }

  const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN ?? "localhost:3000";
  const verifyUrl = `https://${appDomain}/tickets/${encodeURIComponent(ticket.qr_token)}`;
  let qrDataUrl: string | null = null;
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 256 });
  } catch {
    qrDataUrl = null;
  }
  const message = buildTicketMessage(
    businessName,
    event?.title ?? "Événement",
    ticket.ticket_type,
    formatCurrency(ticket.amount_paid, currency as "GHS"),
    verifyUrl,
    ticket.qr_token,
  );

  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <div className="card space-y-4 text-center">
        <p className="text-sm font-medium text-neutral-500">{businessName}</p>
        <h1 className="text-2xl font-bold">{event?.title ?? "Billet"}</h1>
        <p className="text-sm text-neutral-600">
          {event?.location ?? ""}
          {event?.event_date ? ` — ${new Date(event.event_date).toLocaleString("fr-FR")}` : ""}
        </p>

        {qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qrDataUrl} alt="QR de vérification du billet" width={256} height={256} className="mx-auto rounded-2xl border border-neutral-200" />
        ) : (
          <div className="mx-auto flex h-64 w-64 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-center text-sm text-neutral-600">
            QR indisponible — utilisez le code de vérification ci-dessous.
          </div>
        )}
        <div>
          <p className="text-xs text-neutral-500">Code de vérification</p>
          <p className="break-all font-mono text-base font-semibold">{ticket.qr_token}</p>
        </div>

        <dl className="space-y-1 text-left text-sm">
          <div className="flex justify-between"><dt className="text-neutral-500">Acheteur</dt><dd className="font-medium">{ticket.buyer_name}</dd></div>
          <div className="flex justify-between"><dt className="text-neutral-500">Catégorie</dt><dd className="font-medium">{ticket.ticket_type}</dd></div>
          <div className="flex justify-between"><dt className="text-neutral-500">Montant payé</dt><dd className="font-medium">{formatCurrency(ticket.amount_paid, currency as "GHS")}</dd></div>
          <div className="flex justify-between">
            <dt className="text-neutral-500">Statut</dt>
            <dd className={ticket.is_scanned ? "font-semibold text-red-700" : "font-semibold text-green-800"}>
              {ticket.is_scanned
                ? `Déjà scanné${ticket.scanned_at ? ` le ${new Date(ticket.scanned_at).toLocaleString("fr-FR")}` : ""}`
                : "Valide — non scanné"}
            </dd>
          </div>
        </dl>

        {demo && (
          <p className="text-xs text-neutral-500">Billet d&apos;exemple uniquement : aucun billet réel ne correspond à ce code.</p>
        )}

        <a className="btn-secondary" href={whatsappShareLink(message)} target="_blank" rel="noreferrer">
          Partager sur WhatsApp
        </a>
        <p className="break-all text-xs text-neutral-500">Vérifier : {verifyUrl}</p>
        {event && (
          <Link className="text-sm text-brand-700 underline" href={`/events/${event.id}`}>
            Retour à l&apos;événement
          </Link>
        )}
      </div>
    </main>
  );
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
