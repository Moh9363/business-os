// Vérification du compte propriétaire de la plateforme, côté serveur
// uniquement. PLATFORM_OWNER_EMAIL n'est jamais préfixée NEXT_PUBLIC_,
// jamais renvoyée dans une réponse, jamais journalisée.

import { createClient } from "@/lib/supabase/server";

export async function isPlatformOwner(): Promise<boolean> {
  const expected = process.env.PLATFORM_OWNER_EMAIL?.trim().toLowerCase();
  if (!expected) return false;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  return Boolean(email && email === expected);
}
