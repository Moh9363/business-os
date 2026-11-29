import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "./lib/supabase/middleware";

// Domaine principal de la plateforme (ex. app.monsaas.com en production).
// En local : localhost:3000. À remplacer par le vrai domaine quand il sera choisi.
function getMainDomain(): string {
  return (process.env.NEXT_PUBLIC_APP_DOMAIN ?? "localhost:3000").split(":")[0].toLowerCase();
}

function isMainDomain(hostname: string): boolean {
  const main = getMainDomain();
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname.endsWith(".localhost") ||
    hostname === main ||
    hostname === `www.${main}`
  );
}

/**
 * Middleware multi-domaine :
 * - Domaine principal : comportement normal + protection /dashboard et /pos
 *   (redirection vers /login si l'utilisateur n'est pas connecté — la session
 *   est rafraîchie par updateSession ; la vérification d'authentification
 *   définitive a lieu dans les layouts, qui lisent la session serveur).
 * - Sous-domaine (chez-akua.monsaas.com) ou domaine personnalisé
 *   (chez-akua.com) : réécriture interne vers /sites/[domain]/* sans
 *   changer la barre d'adresse. La résolution slug/domaine -> business_id
 *   se fait dans la page sites/[domain] via Supabase (service_role).
 *   (Le cahier des charges nommait cette cible /_sites/[domain] ; un dossier
 *   préfixé "_" n'étant pas routable dans Next.js — vérifié : 404 — la
 *   route servie est /sites/[domain], le fichier _sites est conservé
 *   pour l'arborescence et partage le même contenu.)
 */
export async function middleware(request: NextRequest) {
  const response = await updateSession(request);
  const hostname = request.headers.get("host")?.split(":")[0].toLowerCase() ?? "";
  const pathname = request.nextUrl.pathname;

  // Ne jamais réécrire les API, les fichiers statiques, les pages
  // sites elles-mêmes, ni la route de callback d'authentification
  // (/auth/callback, échange du code PKCE Supabase).
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/sites/") ||
    pathname.startsWith("/_sites/") ||
    pathname.includes(".")
  ) {
    return response;
  }

  if (isMainDomain(hostname)) {
    return response;
  }

  // Sous-domaine du domaine principal : chez-akua.app.monsaas.com -> "chez-akua".
  const main = getMainDomain();
  let domainKey = hostname;
  if (hostname.endsWith(`.${main}`)) {
    domainKey = hostname.slice(0, -(`.${main}`.length));
  }
  // Sinon, hostname complet = domaine personnalisé (ex. chez-akua.com).

  const url = request.nextUrl.clone();
  url.pathname = `/sites/${domainKey}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
