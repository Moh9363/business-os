// GET /auth/callback — échange du code PKCE de confirmation e-mail
// (lien envoyé par Supabase) contre une session, puis redirection vers
// le chemin `next` s'il est interne. Sans code ou en cas d'échec,
// redirection vers /login avec un message d'erreur lisible.
// Aucun jeton n'est journalisé ni conservé dans l'URL finale.

import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

// Cloudflare Pages (Workers) : route dynamique -> Edge Runtime.
export const runtime = "edge";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const requestedNext = url.searchParams.get("next") ?? "/dashboard";
  // N'accepter que des chemins internes (évite les redirections ouvertes).
  const next =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/dashboard";

  if (code && isSupabaseConfigured()) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }

  return NextResponse.redirect(new URL("/login?error=confirmation", url.origin));
}
