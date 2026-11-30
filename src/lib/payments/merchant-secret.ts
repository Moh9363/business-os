// Lecture serveur de la clé secrète d'un marchand (BYOG), déchiffrée
// AES-GCM juste avant usage. Jamais appelée depuis le navigateur,
// jamais journalisée, jamais renvoyée dans une réponse.

import { decryptSecret } from "@/lib/crypto";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function getDecryptedMerchantSecret(
  businessId: string,
): Promise<{ provider: string; secret: string } | null> {
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return null;
  }
  const { data } = await supabase
    .from("payment_settings")
    .select("provider, encrypted_secret_key")
    .eq("business_id", businessId)
    .maybeSingle();
  if (!data) return null;
  const row = data as Record<string, unknown>;
  const encrypted = row.encrypted_secret_key as string | null;
  if (!encrypted) return null;
  try {
    const secret = await decryptSecret(encrypted);
    return { provider: String(row.provider ?? ""), secret };
  } catch {
    return null;
  }
}
