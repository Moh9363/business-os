# Business OS — Boutiques en ligne indépendantes

Plateforme SaaS qui permet à chaque commerçant, artisan ou petite entreprise de créer sa
propre boutique en ligne professionnelle, sans programmer : catalogue, commandes, livraison
et paiements à lui. **Ce n'est pas une marketplace** : la plateforme n'achète ni ne stocke
les produits, ne possède pas de flotte de livraison et ne détient jamais l'argent des
acheteurs. Chaque vendeur encaisse avec son propre moyen de paiement (BYOG) et gère sa
livraison.

Lancement en phases : **Accra d'abord**, puis un catalogue central de découverte, puis un
pays à la fois. Aucune opération locale n'est prise en charge par la plateforme dans chaque
pays : chaque vendeur reste responsable de son activité, de ses prestataires et de ses
obligations.

**État :** branche `next16-opennext` — migration vers Next.js 16 +
@opennextjs/cloudflare (Workers), vérifiée en local (typecheck + build
Next.js + build OpenNext + prévisualisation Wrangler). Aucune vraie boutique
n'a encore été créée. Les prix des abonnements sont « Prix à confirmer » :
aucun prix n'a été inventé. Le déploiement en ligne sur Workers n'est PAS
configuré : la configuration Cloudflare Pages de `main` n'est pas modifiée
par cette branche.

## Ce que fait la plateforme

- **Boutique indépendante** — sous-domaine gratuit, domaine personnel connecté
  manuellement (CNAME), nom, logo, couleurs (palette fermée), slogan, bannière.
- **Catalogue et produits** — catégories par boutique, variantes simples (nom, prix,
  stock), stock, publication volontaire au catalogue central, produit par produit.
- **Commandes et clients** — commandes de la boutique, clients regroupés à partir des
  commandes, reçu, lien WhatsApp / livreur.
- **Livraison** — zones de livraison (frais, minimum, délai estimé) et retrait sur place,
  définis par le vendeur. Aucune flotte, aucune intégration transporteur.
- **Paiements BYOG** — Paystack branché (initialisation + webhook vérifié HMAC-SHA512),
  Mobile Money direct / cash comme parcours par défaut. Les clés secrètes marchandes sont
  chiffrées AES-GCM côté serveur et ne sont jamais affichées. Stripe et Flutterwave :
  intégration à venir, affichée comme telle dans l'interface.
- **Catalogue central** (`/catalogue`) — recherche Postgres et filtres géographiques
  (continent, pays, région, ville) sur les seuls produits publiés volontairement, d'une
  boutique non suspendue. Pas de panier multi-vendeurs, pas de checkout central : chaque
  carte renvoie vers la boutique du vendeur.
- **Programme de lancement — 1 000 premiers vendeurs actifs** — les boutiques créées tant
  que le nombre total de boutiques est inférieur à 1 000 obtiennent un essai de 6 mois
  (`is_launch_seller`, `launch_trial_ends_at`) ; les suivantes, 14 jours. Conditions
  d'activité affichées sur la page d'accueil et vérifiées par une checklist calculée dans
  le tableau de bord. Après l'essai : formule à confirmer, aucun débit automatique.
- **Administration plateforme** (`/admin`) — réservée à l'e-mail `PLATFORM_OWNER_EMAIL`
  vérifié côté serveur : liste des boutiques, compteurs, progression du programme 1 000,
  suspension / réactivation. Sans cette variable ou sans cet e-mail : accès refusé, sans
  fuite de données.

## Modules supprimés (30 novembre 2026)

Sur décision de Frederico, la caisse POS, les avis Google Maps, la billetterie / scanner QR,
le CRM / SMS et l'achat automatique de domaines ont été **supprimés du code** : routes,
composants, API, liens et mentions. Les tables Supabase correspondantes
(`events`, `tickets`, `review_requests`, `expenses`) **restent en base, dormantes, sans
code qui les utilise** : aucune table live n'a été supprimée. La migration 0003 ne
contient aucun `DROP`.

## Stack

Next.js 16 (App Router), TypeScript strict, Tailwind CSS, Lucide React, Supabase
(PostgreSQL + Auth + RLS), Cloudflare Workers via `@opennextjs/cloudflare` 1.20.19
(build vérifié en local, runtime Node.js), R2 (prévu, non branché), PWA (manifest +
service worker minimal). Aucune route n'exporte plus `runtime = "edge"` : le runtime
Edge n'est pas supporté par @opennextjs/cloudflare. `src/middleware.ts` est conservé
(Next.js 16 le signale comme déprécié au profit de `proxy.ts`, dont le support
OpenNext est expérimental depuis la 1.20.3) : la réécriture multi-domaine y reste.

## Système de design (niveau maquette, dans le code)

Aucun fichier ni lien Figma n'a été fourni, et aucun connecteur Figma n'est disponible :
**aucune maquette Figma n'a été importée**. Le système de design est donc défini dans le
code, de façon centralisée, et partagé par la landing, le tableau de bord, la vitrine et
le catalogue :

- **Tokens** — `tailwind.config.ts` : couleurs `brand` (vert profond, confiance et
  commerce), `ink`, `accent` (ambre), ombres `card` / `lift`, pile de polices système
  (aucun téléchargement de police, rendu rapide sur 3G/4G).
- **Composants partagés** — `src/app/globals.css` (`@layer components`) : `.btn-primary`,
  `.btn-secondary`, `.btn-ghost`, `.input`, `.label`, `.card`, `.card-hover`, `.chip`,
  `.eyebrow`, `.page-title`, `.page-lead`. Une seule hiérarchie visuelle, mêmes rayons
  (12–16 px), mêmes espacements.
- **Accessibilité** — mobile-first, cibles tactiles d'au moins 44–48 px, focus visible
  (`focus-visible:ring`) sur les boutons et les champs, contrastes vérifiés sur les
  couleurs de marque, états vides guidés partout (pas de données d'exemple présentées
  comme réelles quand Supabase est configuré).
- **Vitrine personnalisée** — la couleur primaire choisie par le marchand (palette
  fermée, `src/lib/appearance.ts`) recolore boutons et accents via les variables
  `--shop-primary` / `--shop-primary-dark` sur le conteneur `.shop-theme`.
- **Textes français** — terminologie unique et relue : *boutique*, *vendeur*,
  *commande*, *catalogue*. Si Frederico fournit plus tard un lien Figma, les tokens
  pourront être alignés dessus.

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

> Sans variables Supabase, l'application démarre mais l'authentification et les données
> affichent un message clair « configuration manquante ». Aucune fausse donnée réelle
> n'est inventée. En mode démo (sans Supabase), les données affichées sont étiquetées
> « Exemple ».

## Base de données (Supabase)

1. Créer un projet Supabase.
2. Dans **SQL Editor**, exécuter **dans l'ordre** :
   `supabase/migrations/0001_schema.sql`, puis `0002_business_appearance.sql`, puis
   **`0003_shop_catalog_geo.sql`** (nouvelle migration de cette refonte — à appliquer
   manuellement ; elle est idempotente, avec `if not exists`).
3. Vérifier que RLS est activé sur les tables et que les politiques sont créées (les
   scripts les créent).
4. Renseigner les variables Supabase dans `.env.local` (puis dans le Worker Cloudflare (après basculement),
   Production et Preview).

La migration 0003 ajoute : champs géographiques structurés sur `businesses` (continent,
région, district, ville, localité, quartier, latitude/longitude facultatives,
`public_location_label`), `is_suspended`, `is_launch_seller`, `launch_trial_ends_at`,
`domain_status` (réutilisé, flux manuel) ; tables `categories` et `delivery_zones` ;
colonnes `products.category_id` (FK `on delete set null`), `variants` (JSONB) et
`publish_to_catalog` (défaut `false`) ; index (géographie, suspension, lancement,
catalogue, `lower(name)`, catégorie) ; politiques RLS calquées sur celles des produits ;
vue publique `public.catalog_products` (colonnes publiques uniquement, jamais
`cost_price` ni clé, localisation publique seule, boutiques non suspendues) avec
`grant select` à `anon` et `authenticated`.

Règles importantes (appliquées par le schéma + à respecter côté app) :

- Isolation par `business_id` via RLS.
- `cost_price` (prix d'achat) : visible uniquement par le `owner`. La RLS protège les
  lignes, pas les colonnes : les requêtes publiques et non-owner doivent utiliser des
  colonnes explicites (jamais `select *`). Les lectures publiques passent par la vue
  `catalog_products` ou par le `service_role` avec colonnes explicites — **aucune
  politique SELECT anonyme directe n'a été ajoutée sur la table `products`**, car elle
  aurait exposé `cost_price` pour les produits publiés.
- Le stock produit est déduit automatiquement par trigger quand une commande passe à
  `payment_status = 'paid'`. Le stock de variante est vérifié à la commande et reste
  indicatif ensuite (documenté dans le code).
- En public, seule la ville ou la région est affichée, jamais l'adresse exacte.
- Les clés secrètes marchandes sont chiffrées AES-GCM avant stockage
  (`payment_settings.encrypted_secret_key`) — voir `src/lib/crypto.ts`. Si
  `ENCRYPTION_KEY` est absente, `/api/payment-settings` répond 503 avec un message
  français clair et ne stocke jamais en clair.

Tables : `businesses`, `business_staff`, `payment_settings`, `products`, `orders`,
`categories`, `delivery_zones`, plus les tables dormantes `expenses`,
`review_requests`, `events`, `tickets`.

## Paiements marchands (BYOG) — fonctionnement

- `POST /api/payment-settings` (Edge, session owner vérifiée) : enregistre le
  fournisseur, la clé publique, les coordonnées MoMo, et chiffre la clé secrète avec
  `encryptSecret()` (AES-GCM, `src/lib/crypto.ts`) avant stockage. La page
  `/dashboard/settings/payments` appelle cette route et affiche l'état enregistré sans
  jamais réafficher la clé. Aucune clé n'est stockée dans le navigateur.
- `POST /api/payments/initialize` : pour une commande `pending` existante d'une boutique
  Paystack, déchiffre la clé côté serveur, appelle Paystack `transaction/initialize`
  (montant en plus petite unité, devise de la boutique, référence unique enregistrée sur
  la commande) et renvoie `authorization_url` ; la vitrine redirige l'acheteur.
- Webhook `POST /api/webhooks/merchant/[business_id]` : Paystack uniquement, signature
  vérifiée HMAC-SHA512 (Web Crypto) sur le corps brut avec la clé déchiffrée côté
  serveur, vérification serveur-à-serveur, idempotence (ne remarque `paid` que si pas
  déjà `paid`). Seuls les événements `charge.success` avec une référence connue ont un
  effet. Stripe / Flutterwave ne peuvent pas marquer une commande payée sans
  vérification. Aucun test de paiement réel n'a été effectué.

## Arborescence

```
src/
  app/
    (marketing)/            Landing page + catalogue central (/catalogue)
    (auth)/login|register   Authentification Supabase
    dashboard/              Tableau de bord boutique, catalogue, clients,
                            settings/payments, settings/delivery,
                            settings/boutique, settings/appearance, domains, new
    admin/                  Administration plateforme (propriétaire uniquement)
    shop/[slug]/            Vitrine publique d'une boutique
    sites/[domain]/         Cible routable de la réécriture multi-domaine
    api/businesses|orders|categories|delivery-zones|payment-settings|
        payments/initialize|admin/businesses
    api/webhooks/merchant/[business_id]/  Webhook Paystack marchand (BYOG)
  components/               Shell dashboard, navigation mobile, vitrine,
                            catalogue, partage, administration
  lib/
    supabase/               Clients browser / server / middleware (@supabase/ssr)
    crypto.ts               AES-GCM via crypto.subtle (Edge-compatible)
    payments/paystack.ts    Adaptateur Paystack marchand
    payments/merchant-secret.ts  Déchiffrement serveur des clés marchandes
    platform-owner.ts       Vérification serveur de PLATFORM_OWNER_EMAIL
    currency.ts             Devises et pays
    pricing.ts              Plans Starter / Growth / Business (prix à confirmer)
    validation.ts           Schémas Zod (produits, variantes, catégories,
                            zones de livraison, géographie, domaines, paiements)
    data.ts                 Lectures Supabase (colonnes explicites), recherche
                            catalogue, checklist programme 1 000
  middleware.ts             Hostname → slug/domaine, réécriture /sites,
                            protection /dashboard
public/
  manifest.webmanifest      PWA
  sw.js                     Service worker minimal
supabase/migrations/0001_schema.sql
supabase/migrations/0002_business_appearance.sql
supabase/migrations/0003_shop_catalog_geo.sql
```

## Déploiement Cloudflare Workers (branche `next16-opennext` — NON configuré en ligne)

> **À ne pas confondre avec le déploiement Pages de `main`.** Le projet Pages
> « business-os » existe déjà et a déjà servi pour `main` (Next.js 14 +
> `@cloudflare/next-on-pages`, archivé). **Cette branche ne modifie pas sa
> configuration et ne doit pas y être déployée.** Le basculement vers Workers
> exige une décision de Frederico et la création d'un Worker Cloudflare
> distinct (Workers Builds ou `npm run deploy`), avec les mêmes variables
> d'environnement, `nodejs_compat` + `global_fetch_strictly_public` et
> `compatibility_date` ≥ `2025-05-05`.

En local (valeurs Supabase factices, mode « Exemple ») :

```bash
npm run typecheck
npm run build            # build Next.js (Turbopack)
npx @opennextjs/cloudflare build   # build OpenNext -> .open-next/
npm run preview          # prévisualisation dans workerd (wrangler dev)
```

Vérifié en local le 30 novembre 2026 : `/`, `/login`, `/catalogue` et
`/shop/exemple-boutique` répondent 200, `/dashboard` redirige vers `/login`
sans session (307). Taille du Worker en dry-run Wrangler :
8 491,60 Kio / 1 736,23 Kio compressés, sous la limite de 3 Mio du plan
Workers gratuit. Aucun déploiement en ligne n'a été effectué depuis cette
branche, aucune session réelle ni aucun webhook réel n'ont été testés.

Variables d'environnement (noms uniquement, voir `.env.example`) à renseigner
dans le Worker (Settings > Variables) le jour du basculement : au minimum
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY` (**à définir avant tout
enregistrement de clé marchande**) et `NEXT_PUBLIC_APP_DOMAIN` (le vrai domaine
principal, à choisir). Définir aussi `PLATFORM_OWNER_EMAIL` (adresse e-mail du
propriétaire, variable serveur uniquement, jamais `NEXT_PUBLIC_`) : les
boutiques créées par ce compte ont l'abonnement « active » sans payer, et lui
seul accède à `/admin`.

Notes de compatibilité (vérifiées) :

- `@opennextjs/cloudflare` 1.20.19 est épinglée (MIT), compatible Next.js
  `>= 16.4.5` (peer) ; Next.js 16.4.6, React / React DOM 19.3.1, Wrangler
  4.169.1, `@supabase/ssr` 0.12.7 et `@supabase/supabase-js` 2.120.0 (MIT).
- Les API de requête synchrones de Next.js 15 sont supprimées en Next.js 16 :
  `cookies()`, `headers()`, `params` et `searchParams` sont attendus
  (`await`) — `src/lib/supabase/server.ts:createClient` est désormais
  asynchrone et tous ses appelants côté serveur l'attendent.
- `src/lib/crypto.ts` n'utilise que Web Crypto (`crypto.subtle`) : aucun import
  `node:` ne subsiste dans `src/`.
- `next lint` n'existe plus en Next.js 16 : le script `lint` appelle
  directement `eslint .` (ESLint 8 + `eslint-config-next` 14 conservés,
  configuration `.eslintrc.json` inchangée).

## Identité, tarification et monétisation (À CONFIRMER)

- **Nom commercial** : « Business OS » reste le nom de travail. Aucun nouveau nom, logo
  ou slogan n'a été inventé. Le domaine principal reste à choisir.
- **Tarification** : `src/lib/pricing.ts` définit les plans Starter, Growth et Business
  (Pro), fonctionnalités boutique uniquement, sans SMS ni modules. Les prix sont `null`
  et l'interface affiche « Prix à confirmer » — **Frederico doit renseigner les prix
  réels en GHS et la période de facturation avant tout lancement public.**
- **Paiement des abonnements (Paystack plateforme)** : le bouton « S'abonner » affiche
  un message clair tant que le checkout n'est pas branché. Variables attendues (noms
  uniquement, voir `.env.example`) : `PAYSTACK_PLATFORM_SECRET_KEY`,
  `PAYSTACK_PLATFORM_PUBLIC_KEY`, `PAYSTACK_PLATFORM_WEBHOOK_SECRET`. Aucune clé n'est
  écrite dans le code, aucun compte Paystack n'est créé ici : les clés sont à renseigner
  par Frederico dans Cloudflare (Worker, Production et Preview), puis le checkout + webhook
  restent à brancher. Le booléen transmis au composant de tarification ne contient jamais
  la clé elle-même.
- **Aucun faux contenu** : pas de témoignage, pas de chiffre de clients ou de revenus,
  pas de boutique inventée.

## Crédits open-source (licences permissives vérifiées)

Aucun SaaS complet n'a été copié. La refonte s'appuie sur la pile déjà en place et sur
des patterns UI légers adaptés au code existant ; **aucune nouvelle dépendance n'a été
ajoutée** dans ce lot. Licences lues dans les `package.json` des paquets installés :

| Élément | Version | Licence | Usage |
| --- | --- | --- | --- |
| Next.js | 16.4.6 | MIT | Framework App Router, runtime Node.js (Workers) |
| React / React DOM | 19.3.1 | MIT | Interface |
| Tailwind CSS | 3.4.19 | MIT | Tokens et utilitaires de style |
| Lucide React | 0.577.0 | ISC | Icônes |
| Zod | 3.25.76 | MIT | Validation des formulaires et API |
| @supabase/supabase-js, @supabase/ssr | 2.120.0 / 0.12.7 | MIT | Auth, données, RLS |
| @opennextjs/cloudflare | 1.20.19 | MIT | Adaptateur Cloudflare Workers |
| Wrangler | 4.169.1 | MIT ou Apache-2.0 | CLI / prévisualisation workerd |

Éléments évalués et **écartés** :

- **Medusa / Saleor (SaaS e-commerce complets)** — trop lourds, architecture propre
  (base, files, workers) incompatible avec l'architecture multi-tenant Edge / RLS déjà
  en place ; les réécrire aurait coûté plus cher que la refonte ciblée. Non copiés.
- **shadcn/ui (MIT, composants Radix)** — non adopté : aurait exigé les primitives
  Radix, une reconfiguration Tailwind et des composants clients supplémentaires, sans
  gain net face au système de design déjà centralisé (tokens + classes partagées) et
  sans bénéfice prouvé sur le Edge Runtime. Patterns de formulaires et de cartes
  conservés dans le code propre du projet.
- **Figma** — aucun fichier ni lien fourni, aucun connecteur disponible : aucune
  maquette importée, aucun plugin ni export utilisé. Le système de design ci-dessus
  tient lieu de maquette dans le code (voir section dédiée).
- **Aucune bibliothèque de télémétrie, aucun code non vérifié, aucun secret** n'a été
  ajouté. Les dépendances `html5-qrcode`, `qrcode` et `@types/qrcode` (scanner et
  billets supprimés) ont été retirées de `package.json`.

## Ce qui reste non branché (honnête)

- [ ] Migration 0003 à appliquer manuellement dans l'éditeur SQL Supabase (ordre 0001,
      0002, 0003).
- [ ] `ENCRYPTION_KEY` à définir dans Cloudflare (Worker, Production + Preview) avant tout
      enregistrement de clé marchande.
- [ ] Nom commercial définitif et domaine principal à choisir.
- [ ] Compte Paystack **plateforme** + clés + checkout d'abonnement à brancher.
- [ ] Adaptateurs Stripe / Flutterwave marchands (affichés « intégration à venir »).
- [ ] Upload d'images R2 (seules des URL sont stockées pour l'instant).
- [ ] Achat de domaine automatique et vérification DNS automatique (connexion manuelle
      CNAME uniquement).
- [ ] SMS / campagnes (supprimés du code, non branchés).
- [ ] Première vraie boutique à créer (avec un compte connecté), puis vérification en
      ligne : tableau de bord, apparence, lien de confirmation e-mail, paiement Paystack
      marchand en conditions réelles.
- [ ] Vrais numéros WhatsApp / Mobile Money des vendeurs, vrais produits — aucune donnée
      réelle n'est présente dans ce code.
