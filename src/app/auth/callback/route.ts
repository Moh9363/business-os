// GET /auth/callback — échange du code PKCE (confirmation e-mail ou OAuth
// Google) contre une session, puis redirection vers le chemin `next` s'il
// est interne.
//
// Les cookies de session sont écrits DIRECTEMENT sur la réponse de
// redirection : avec le runtime Workers (@opennextjs/cloudflare), les cookies
// posés via `cookies()` de next/headers ne sont pas garantis sur une réponse
// créée à part, ce qui laissait la session absente après un échange pourtant
// réussi côté Supabase (retour immédiat vers /login sans session).
//
// En cas d'échec, l'erreur exacte de Supabase (ou le paramètre d'erreur
// renvoyé par le fournisseur) est transmise à /login pour diagnostic —
// jamais de jeton, jamais de secret, message tronqué.

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

function safeNext(requested: string | null): string {
  if (requested && requested.startsWith("/") && !requested.startsWith("//")) {
    return requested;
  }
  return "/dashboard";
}

function errorRedirect(url: URL, detail: string): NextResponse {
  const redirect = new URL("/login", url.origin);
  redirect.searchParams.set("error", "callback");
  redirect.searchParams.set("detail", detail.slice(0, 160));
  return NextResponse.redirect(redirect);
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const providerError = url.searchParams.get("error");
  const providerDescription =
    url.searchParams.get("error_description") ??
    url.searchParams.get("error_code") ??
    "";
  const next = safeNext(url.searchParams.get("next"));

  // Le fournisseur (Supabase/Google) a refusé le flux : le signaler tel quel.
  if (providerError) {
    return errorRedirect(
      url,
      providerDescription
        ? `${providerError}: ${providerDescription}`
        : providerError,
    );
  }

  if (!code || !isSupabaseConfigured()) {
    return errorRedirect(url, "code-manquant-ou-supabase-non-configure");
  }

  // La réponse de redirection est créée AVANT l'échange : les cookies de
  // session y sont posés par setAll, donc le navigateur les reçoit bien.
  const response = NextResponse.redirect(new URL(next, url.origin));
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder-anon-key",
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options: CookieOptions }[],
        ) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return errorRedirect(url, error.message || "echange-code-impossible");
  }

  return response;
}
