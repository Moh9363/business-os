import { NextResponse, type NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

// Rapport quotidien automatique (21h00, heure locale d'Accra dans le cron externe).
// Protégé par CRON_SECRET (header : Authorization: Bearer <secret>).
// Envoie un SMS récapitulatif au patron : ventes (Cash vs MoMo), dépenses,
// bénéfice net du jour (fonction SQL daily_net_profit).
// État : squelette — le calcul est prêt côté SQL, l'envoi SMS reste à brancher
// (voir src/lib/sms.ts) et ne doit jamais partir sans CRON_SECRET valide.

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: "CRON_SECRET manquant." }, { status: 503 });
  }
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Configuration serveur manquante." },
      { status: 503 },
    );
  }

  const { data: businesses, error } = await supabase
    .from("businesses")
    .select("id, name, phone_whatsapp, currency, sms_balance");

  if (error) {
    return NextResponse.json({ error: "Lecture des entreprises impossible." }, { status: 500 });
  }

  // Aucun SMS n'est envoyé dans cette version : on renvoie le périmètre traité.
  // L'implémentation complète appellera daily_net_profit() par entreprise,
  // puis sendSms() en décrémentant sms_balance — uniquement si le solde > 0.
  return NextResponse.json({
    ok: true,
    smsSent: 0,
    businessesChecked: businesses?.length ?? 0,
    note: "Envoi SMS du rapport quotidien à brancher (voir README).",
  });
}

// Cloudflare Pages (Workers) : route non statique -> Edge Runtime.
export const runtime = "edge";
