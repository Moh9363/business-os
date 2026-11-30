# Business OS — SaaS modulaire multi-tenant

Super App tout-en-un pour PME, commerçants, restaurants, cliniques et
organisateurs d'événements. Conçue pour le Ghana en priorité (paiement à la
livraison, Mobile Money, réseaux 3G/4G, smartphones Android), prête pour
l'international.

**État : fondation / squelette fonctionnel.** Les écrans, le schéma SQL, le
middleware multi-domaine et les utilitaires sont en place. Les paiements,
SMS, achats de domaines et envois réels ne fonctionnent pas tant que les
comptes et clés listés en bas de ce README n'ont pas été fournis.

## Modules

1. **Catalogue e-commerce** — produits, commandes WhatsApp / MoMo, reçu
   numérique, lien livreur (Rider Link).
2. **Caisse POS cloud « anti-vol »** — rôles `owner` / `cashier`, stock
   partagé, dépenses, bénéfice net, crédits clients, mode hors-ligne.
3. **Avis Google Maps** — page filtre 1–5 étoiles, redirection 4–5 étoiles,
   plainte privée 1–3 étoiles.
4. **Billetterie événements** — billets à QR unique, scanner caméra.

Fonctionnalités transversales : mini-CRM et campagnes SMS, portefeuille de
crédits SMS, achat automatique de noms de domaine.

## Stack

Next.js 14 (App Router), TypeScript strict, Tailwind CSS, Lucide React,
Supabase (PostgreSQL + Auth + RLS), Cloudflare Pages via
`@cloudflare/next-on-pages` 1.13.15 (build vérifié en local, non déployé),
R2 (prévu, non configuré), PWA (manifest + service worker minimal).

## Installation

```bash
cd business-os
npm install
cp .env.example .env.local
# Remplir .env.local avec les vraies valeurs (voir .env.example)
npm run dev      # http://localhost:3000
npm run build    # build de production (fonctionne sans clés, pages dégradées)
npm run typecheck
```

> Sans variables Supabase, l'application démarre mais l'authentification et
> les données affichent un message clair « configuration manquante ». Aucune
> fausse donnée réelle n'est inventée.

## Base de données (Supabase)

1. Créer un projet Supabase.
2. Dans **SQL Editor**, exécuter dans l'ordre :
   `supabase/migrations/0001_schema.sql`
3. Vérifier que RLS est activé sur les 9 tables et que les politiques sont
   créées (le script les crée).
4. Renseigner les variables Supabase dans `.env.local`.

Tables : `businesses`, `business_staff`, `payment_settings`, `products`,
`orders`, `expenses`, `review_requests`, `events`, `tickets`.

Règles importantes (appliquées par le schéma + à respecter côté app) :

- Isolation par `business_id` via RLS.
- `cost_price` (prix d'achat) : visible uniquement par le `owner`. La RLS
  protège les lignes, pas les colonnes : les requêtes du caissier doivent
  explicitement exclure `cost_price` (jamais `select *` côté POS).
- Le stock est déduit automatiquement par trigger quand une commande passe
  à `payment_status = 'paid'`.
- Les clés secrètes marchands sont chiffrées AES-GCM avant stockage
  (`payment_settings.encrypted_secret_key`) — voir `src/lib/crypto.ts`.

## Arborescence

```
src/
  app/
    (marketing)/            Landing page
    (auth)/login|register   Authentification Supabase
    dashboard/              Tableau de bord, catalogue, avis, événements,
                            settings/payments, domains, crm
    pos/                    Caisse (rôle cashier/owner)
    shop/[slug]/            Vitrine publique d'une boutique
    review/[slug]/          Page filtre d'avis
    events/[slug]/          Page publique d'un événement
    sites/[domain]/         Cible routable de la réécriture multi-domaine
                            (_sites/[domain]/ conservé, même contenu : un
                            dossier "_" n'est pas routable dans Next.js)
    api/webhooks/merchant/[business_id]/  Webhook passerelle marchand (BYOG)
    api/cron/daily-report/  Rapport quotidien 21h (protégé par CRON_SECRET)
  components/               Shell dashboard, cartes modules, navigation mobile
  lib/
    supabase/               Clients browser / server / middleware (@supabase/ssr)
    crypto.ts               AES-GCM via crypto.subtle (Edge-compatible)
    modules.ts              Définition des 4 modules + verrouillage
    currency.ts             GHS / XOF / USD / EUR, pays GH / TG / CI / FR
    sms.ts                  Interface SMS (erreur propre si clés absentes)
    registrar.ts            Interface registrar + calcul de marge domaine
  middleware.ts             Hostname → slug/domaine, réécriture /_sites, protection
public/
  manifest.webmanifest      PWA
  sw.js                     Service worker minimal (cache, hors-ligne POS à compléter)
supabase/migrations/0001_schema.sql
```

## Déploiement Cloudflare Pages (configuration prête, non déployé)

L'adaptateur est installé et le build Pages a été vérifié en local
(`@cloudflare/next-on-pages` 1.13.15 + `wrangler` 3, voir ci-dessous).
Aucun déploiement n'a été effectué : il reste les étapes dashboard.

1. Pousser le code sur GitHub (aucun commit n'a été fait par ce scaffold ;
   ne jamais commiter `.env.local` — voir `.gitignore`).
2. Dans Cloudflare Pages, créer un projet depuis le dépôt GitHub.
3. Paramètres de build du projet Pages :
   - **Framework preset** : Aucun (« Aucun » — le preset « Next.js
     (Static HTML Export) » écrase la commande par `npx next build`
     et la sortie par `out`, ce qui casse le déploiement).
   - **Build command** : `npm run pages:build`
     (= `npx @cloudflare/next-on-pages`, sortie dans `.vercel/output`).
   - **Output directory** : `.vercel/output/static` — OBLIGATOIRE.
     Le laisser vide fait valider par Pages le répertoire `.next/`
     (dont le cache webpack de 44 à 57 Mio), ce qui échoue avec
     « Pages only supports files up to 25 MiB in size ».
     Ne pas mettre `.next` ni `out`).
     Important : enregistrer les réglages AVANT de déclencher le
     build — un déploiement lancé avec d'anciens réglages
     (commande `npx next build`, sortie vide) échoue avec
     « Invalid pages_build_output_dir: expected directory to exist
     at '/opt/buildhome/repo/.vercel/output/static' » parce que
     `.vercel/output/static` n'est jamais créé sans l'adaptateur.
     Ceinture et bretelles : `next.config.js` désactive le cache
     webpack en production (`config.cache = false`), donc
     `.next/cache` ne dépasse plus quelques centaines de Ko.
   - **Node.js version** : 20 ou plus récente.
4. **Compatibility Flags** (obligatoire, sinon 503 au runtime) :
   Settings > Functions > Compatibility Flags = `nodejs_compat`.
   Le bundle Next.js 14.2 importe `node:buffer` et `node:async_hooks`
   (contexte de requête du middleware) ; sans ce flag le Worker répond
   « Error - no nodejs_compat compatibility flag ». Le fichier
   `wrangler.toml` porte aussi ce flag, mais uniquement pour les
   commandes locales (`npm run pages:preview`) : le dashboard ne le
   lit pas pour les builds Git.
5. Ajouter les variables d'environnement de `.env.example` dans
   Pages (Settings > Environment variables, environnements Production
   et Preview) : au minimum `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `ENCRYPTION_KEY`, `CRON_SECRET` et `NEXT_PUBLIC_APP_DOMAIN`
   (le vrai domaine de production, ex. `app.monsaas.com`).
   Pour que le compte propriétaire accède aux 4 modules sans payer,
   définir aussi `PLATFORM_OWNER_EMAIL` (adresse e-mail du propriétaire,
   variable serveur uniquement, jamais `NEXT_PUBLIC_`) : les entreprises
   créées par ce compte ont les 4 modules déverrouillés et l'abonnement
   « active » (voir POST `/api/businesses`).
   Redéployer après chaque changement de variable.
6. Vérifier en ligne : page d'accueil, `/login`, une vitrine
   `/shop/[slug]` et `/pos` ; puis configurer Cloudflare for SaaS
   (Custom Hostnames) pour les domaines personnalisés des boutiques.

Vérifications locales effectuées :

```bash
npm run typecheck   # tsc --noEmit : succès
npm run build       # next build : succès, 24 routes
npm run pages:build # adaptateur Cloudflare : succès,
                    # sortie .vercel/output/static/_worker.js/index.js
npm run pages:preview # wrangler pages dev local, avec nodejs_compat :
                    # / , /shop/exemple-boutique et /pos répondent 200
```

Notes de compatibilité (vérifiées) :

- `@cloudflare/next-on-pages` 1.13.16 exige Next `>= 14.3.0` (inexistant
  en stable) : la version **1.13.15** est épinglée, compatible avec
  Next 14.2.35. La 1.13.5 échoue au bundling du worker
  (`Could not resolve "async_hooks"`) : ne pas redescendre.
- Les 25 routes dynamiques (10 API + 15 pages, dont tout /dashboard/*
  via le layout, /pos et /scanner) exportent
  `export const runtime = "edge"` — exigé par l'adaptateur dès que
  Supabase est configuré, sinon le build Cloudflare échoue avec
  « routes were not configured to run with the Edge Runtime ».
  Les pages clientes du dashboard (CRM, domaines, paiements) ne peuvent
  pas l'exporter elles-mêmes (« use client ») : c'est le layout qui le porte.
  `src/lib/crypto.ts` n'utilise que Web Crypto (`crypto.subtle`) et
  `src/app/api/tickets/route.ts` utilise `crypto.randomUUID()` global :
  aucun import `node:` ne subsiste dans `src/`.
- L'adaptateur est marqué déprécié par Cloudflare au profit de
  l'adaptateur OpenNext (`@opennextjs/cloudflare`) : si le projet migre
  un jour vers Next 15+, c'est la voie recommandée. En l'état, la
  configuration next-on-pages ci-dessus fonctionne et est vérifiée.

## Identité, tarification et monétisation (À CONFIRMER)

Refonte du 30 novembre 2026 : identité visuelle unifiée (tokens Tailwind
`brand`/`ink`/`accent` dans `tailwind.config.ts`, classes partagées dans
`globals.css`, monogramme typographique `src/components/Brand.tsx`),
page d'accueil marketing reconstruite (hero, étapes, 4 modules, tarifs,
FAQ) et tableau de bord soigné (premiers pas, vitrine, solde SMS réel).

- **Nom commercial** : « Business OS » reste le nom de travail. Aucun
  nouveau nom, logo ou slogan n'a été inventé.
- **Tarification** : `src/lib/pricing.ts` définit les plans « 1 module »,
  « 2 modules » et « Pack complet » (100 SMS inclus par abonnement, comme
  prévu initialement). Les prix sont `null` et l'interface affiche
  « Prix à confirmer » — **Frederico doit renseigner les prix réels en GHS
  et la période de facturation avant tout lancement public.**
- **Paiement des abonnements (Paystack plateforme)** : le bouton
  « S'abonner » affiche un message clair tant que le checkout n'est pas
  branché. Variables attendues (noms uniquement, voir `.env.example`) :
  `PAYSTACK_PLATFORM_SECRET_KEY`, `PAYSTACK_PLATFORM_PUBLIC_KEY`,
  `PAYSTACK_PLATFORM_WEBHOOK_SECRET`. Aucune clé n'est écrite dans le code,
  aucun compte Paystack n'est créé ici : les clés sont à renseigner par
  Frederico dans Cloudflare Pages (Production et Preview), puis le
  checkout + webhook restent à brancher. Le booléen transmis au composant
  de tarification ne contient jamais la clé elle-même.
- **Aucun faux contenu** : pas de témoignage, pas de chiffre de clients
  ou de revenus, pas de boutique inventée. Quand Supabase est configuré
  mais qu'aucune entreprise n'existe, les pages catalogue / avis /
  événements guident vers la création au lieu d'afficher des données
  d'exemple comme réelles (le mode démo sans Supabase garde ses données
  « Exemple » étiquetées).

## Ce qui manque pour être « 100 % fonctionnel en live »

Rien n'est en ligne, aucun compte n'a été créé. Frederico (ou l'équipe) doit
fournir / configurer :

- [ ] Projet Supabase créé + migration SQL appliquée + URL / clés dans `.env.local`.
- [ ] `ENCRYPTION_KEY` secrète (générée, jamais partagée en clair).
- [ ] Compte Paystack **plateforme** (abonnements, SMS, domaines) + clés + webhook.
- [ ] Comptes passerelles **marchands** (Paystack / Stripe / Flutterwave) — saisis
      par chaque marchand dans `/dashboard/settings/payments`, jamais inventés.
- [ ] Compte SMS Arkesel ou mNotify + clé API + sender ID.
- [ ] Compte registrar (Porkbun ou Dynadot) + clés API, taux USD/GHS réel.
- [ ] Bucket Cloudflare R2 + clés S3 + URL publique.
- [ ] Domaine principal réel (ex. `app.monsaas.com`) + DNS, et Cloudflare for
      SaaS pour les domaines personnalisés.
- [ ] Vrais numéros WhatsApp / Mobile Money des marchands, vrais vendeurs,
      vrais produits — aucune donnée réelle n'est présente dans ce scaffold.
- [ ] Implémentation à compléter : checkout réel, sauvegarde des
      `payment_settings` marchands, file d'attente hors-ligne IndexedDB
      du POS, impression thermique, campagnes SMS, achat de domaine
      automatisé (les interfaces sont prêtes, les appels externes
      lèvent une erreur propre tant que les clés manquent). Le scanner
      QR (`html5-qrcode`) et la file hors-ligne de base sont en place.
- [ ] Déploiement Cloudflare Pages : dépôt GitHub + projet Pages +
      variables d'environnement + flag `nodejs_compat` (voir section
      Déploiement ci-dessus). Build adaptateur vérifié en local.
