-- ============================================================
-- Business OS — migration 0003 : boutique, catalogue opt-in,
-- géographie structurée, zones de livraison, programme de lancement.
-- À exécuter APRÈS 0001 et 0002, dans l'éditeur SQL Supabase.
-- Idempotente (if not exists / drop policy if exists).
-- AUCUN DROP de table : les tables events, tickets, review_requests
-- et expenses restent en base, dormantes, sans code qui les utilise.
-- ============================================================

-- ---------- 1. Boutiques : géographie, suspension, lancement ----------

alter table public.businesses
  add column if not exists continent text,
  add column if not exists region text,
  add column if not exists district text,
  add column if not exists city text,
  add column if not exists locality text,
  add column if not exists neighbourhood text,
  add column if not exists latitude numeric(10, 7) check (latitude is null or (latitude >= -90 and latitude <= 90)),
  add column if not exists longitude numeric(10, 7) check (longitude is null or (longitude >= -180 and longitude <= 180)),
  add column if not exists public_location_label text,
  add column if not exists is_suspended boolean not null default false,
  add column if not exists is_launch_seller boolean not null default false,
  add column if not exists launch_trial_ends_at timestamptz;

-- domain_status existe déjà (migration 0001 : none/pending/active/failed).
-- Flux manuel des domaines personnalisés : "pending" = domaine déclaré,
-- en attente de vérification DNS ; "active" = vérifié ; "none" = aucun.

create index if not exists businesses_geo_idx
  on public.businesses (country_code, city);
create index if not exists businesses_suspended_idx
  on public.businesses (is_suspended);
create index if not exists businesses_launch_idx
  on public.businesses (is_launch_seller);

-- ---------- 2. Catégories (par boutique) ----------

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (business_id, name)
);
create index if not exists categories_business_id_idx on public.categories (business_id);

-- ---------- 3. Produits : catégorie, variantes, publication au catalogue ----------

alter table public.products
  add column if not exists category_id uuid references public.categories (id) on delete set null,
  add column if not exists variants jsonb not null default '[]'::jsonb,
  add column if not exists publish_to_catalog boolean not null default false;

create index if not exists products_business_id_idx on public.products (business_id);
create index if not exists products_catalog_idx
  on public.products (business_id, publish_to_catalog, is_active);
-- Recherche du catalogue central : index sur le nom en minuscules.
create index if not exists products_name_lower_idx
  on public.products (lower(name));
create index if not exists products_category_idx on public.products (category_id);

-- ---------- 4. Zones de livraison (définies par le vendeur) ----------

create table if not exists public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  fee numeric(12, 2) not null default 0 check (fee >= 0),
  min_order numeric(12, 2) not null default 0 check (min_order >= 0),
  estimated_days text,
  pickup boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists delivery_zones_business_id_idx on public.delivery_zones (business_id);

-- ---------- 5. RLS : calquée sur le modèle des produits (0001) ----------
-- Aucune politique anonyme sur les tables : les lectures publiques
-- passent par le service_role côté serveur (colonnes explicites) ou
-- par la vue catalog_products ci-dessous (colonnes publiques uniquement,
-- jamais cost_price, jamais de clé). La RLS seule ne masque pas les
-- colonnes : ne jamais accorder de SELECT anonyme direct sur products.

alter table public.categories enable row level security;
alter table public.delivery_zones enable row level security;

drop policy if exists categories_member_select on public.categories;
create policy categories_member_select on public.categories
  for select using (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists categories_member_write on public.categories;
create policy categories_member_write on public.categories
  for insert with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists categories_member_update on public.categories;
create policy categories_member_update on public.categories
  for update using (public.is_business_member(business_id) or public.is_business_owner(business_id))
  with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists categories_owner_delete on public.categories;
create policy categories_owner_delete on public.categories
  for delete using (public.is_business_owner(business_id));

drop policy if exists delivery_zones_member_select on public.delivery_zones;
create policy delivery_zones_member_select on public.delivery_zones
  for select using (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists delivery_zones_member_write on public.delivery_zones;
create policy delivery_zones_member_write on public.delivery_zones
  for insert with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists delivery_zones_member_update on public.delivery_zones;
create policy delivery_zones_member_update on public.delivery_zones
  for update using (public.is_business_member(business_id) or public.is_business_owner(business_id))
  with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists delivery_zones_owner_delete on public.delivery_zones;
create policy delivery_zones_owner_delete on public.delivery_zones
  for delete using (public.is_business_owner(business_id));

-- ---------- 6. Vue publique du catalogue central (opt-in) ----------
-- Colonnes publiques uniquement : pas de cost_price, pas de clé, pas
-- d'adresse exacte (ville/région via public_location_label uniquement).
-- La vue est lue par le service_role côté serveur ; le grant anon /
-- authenticated permet aussi une lecture directe limitée, sans jamais
-- exposer les colonnes sensibles de la table products.

create or replace view public.catalog_products as
select
  p.id,
  p.business_id,
  p.name,
  p.description,
  p.price,
  p.stock_quantity,
  p.low_stock_threshold,
  p.image_url,
  p.is_active,
  p.category_id,
  p.variants,
  c.name as category_name,
  b.name as business_name,
  b.slug as business_slug,
  b.country_code as business_country_code,
  b.currency as business_currency,
  b.continent as business_continent,
  b.region as business_region,
  b.city as business_city,
  b.public_location_label as business_public_location_label,
  b.logo_url as business_logo_url
from public.products p
join public.businesses b on b.id = p.business_id
left join public.categories c on c.id = p.category_id
where p.publish_to_catalog = true
  and p.is_active = true
  and b.is_suspended = false;

grant select on public.catalog_products to anon, authenticated;
