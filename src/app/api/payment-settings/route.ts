// /api/payment-settings — paramètres de paiement du marchand (BYOG).
// GET : état enregistré, sans jamais renvoyer la clé secrète.
// POST : enregistre provider / clé publique / MoMo, et chiffre la clé
// secrète AES-GCM avant stockage. Si ENCRYPTION_KEY est absente, la
// sauvegarde d'une clé de passerelle répond 503 et ne stocke rien en
// clair. La plateforme ne touche pas à l'argent des ventes.

import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { encryptSecret } from "@/lib/crypto";
import { paymentSettingsSchema } from "@/lib/validation";
import { resolveBusinessForUser } from "@/lib/data";

export const runtime = "edge";

const GATEWAY_PROVIDERS = new Set(["paystack", "stripe", "flutterwave"]);

function requireOwner(resolved: Awaited<ReturnType<typeof resolveBusinessForUser>>) {
  if (!resolved) return NextResponse.json({ error: "Vous devez être connecté." }, { status: 401 });
  if (resolved.role !== "owner") {
    return NextResponse.json({ error: "Seul le propriétaire de la boutique peut modifier ses paiements." }, { status: 403 });
  }
  return null;
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 503 });
  }
  const resolved = await resolveBusinessForUser();
  const denied = requireOwner(resolved);
  if (denied) return denied;
  const supabase = createClient();
  const { data, error } = await supabase
    .from("payment_settings")
    .select("business_id, provider, public_key, momo_number, momo_name, momo_network, encrypted_secret_key")
    .eq("business_id", resolved!.business.id)
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: "Lecture des paramètres de paiement impossible." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ settings: null });
  }
  const row = data as Record<string, unknown>;
  return NextResponse.json({
    settings: {
      business_id: row.business_id,
      provider: row.provider ?? null,
      public_key: row.public_key ?? null,
      momo_number: row.momo_number ?? null,
      momo_name: row.momo_name ?? null,
      momo_network: row.momo_network ?? null,
      has_secret_key: Boolean(row.encrypted_secret_key),
    },
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase n'est pas configuré : les paiements ne peuvent pas être enregistrés." }, { status: 503 });
  }
  const resolved = await resolveBusinessForUser();
  const denied = requireOwner(resolved);
  if (denied) return denied;
  const business = resolved!.business;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const parsed = paymentSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données de paiement invalides." },
      { status: 400 },
    );
  }
  const values = parsed.data;

  if ((values.provider === "stripe" || values.provider === "flutterwave")) {
    return NextResponse.json(
      { error: "L'intégration Stripe / Flutterwave est à venir : choisissez Paystack ou Mobile Money direct pour l'instant. Aucune clé n'a été enregistrée." },
      { status: 400 },
    );
  }

  const supabase = createClient();
  const { data: existing } = await supabase
    .from("payment_settings")
    .select("encrypted_secret_key")
    .eq("business_id", business.id)
    .maybeSingle();
  const existingSecret = (existing as Record<string, unknown> | null)?.encrypted_secret_key as string | null;

  let encryptedSecretKey: string | null = existingSecret;
  if (GATEWAY_PROVIDERS.has(values.provider)) {
    if (values.secretKey) {
      try {
        encryptedSecretKey = await encryptSecret(values.secretKey);
      } catch {
        return NextResponse.json(
          { error: "ENCRYPTION_KEY n'est pas définie sur le serveur : la clé secrète ne peut pas être chiffrée et n'a pas été enregistrée. Définissez ENCRYPTION_KEY dans Cloudflare (Production et Preview), puis réessayez." },
          { status: 503 },
        );
      }
    } else if (!existingSecret) {
      return NextResponse.json(
        { error: "La clé secrète Paystack est obligatoire pour activer le paiement en ligne." },
        { status: 400 },
      );
    }
    if (!values.publicKey && !existingSecret) {
      return NextResponse.json({ error: "La clé publique Paystack est obligatoire." }, { status: 400 });
    }
  } else {
    // MoMo direct / cash : aucune clé de passerelle à conserver.
    encryptedSecretKey = null;
  }

  const { error } = await supabase.from("payment_settings").upsert(
    {
      business_id: business.id,
      provider: values.provider,
      public_key: GATEWAY_PROVIDERS.has(values.provider) ? (values.publicKey || null) : null,
      encrypted_secret_key: encryptedSecretKey,
      momo_number: values.provider === "momo_direct" ? (values.momoNumber || null) : null,
      momo_name: values.provider === "momo_direct" ? (values.momoName || null) : null,
      momo_network: values.provider === "momo_direct" ? (values.momoNetwork || null) : null,
    },
    { onConflict: "business_id" },
  );
  if (error) {
    return NextResponse.json({ error: "Enregistrement des paiements impossible." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, has_secret_key: Boolean(encryptedSecretKey) });
}
