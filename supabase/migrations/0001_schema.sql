-- ============================================================
-- Business OS — migration 0001 : schéma complet
-- Supabase / PostgreSQL. Aucune donnée réelle : schéma uniquement.
-- À exécuter dans le SQL Editor Supabase, dans l'ordre.
-- ============================================================

-- Nécessaire pour gen_random_uuid() sur les anciennes versions.
create extension if not exists "pgcrypto";

-- ---------- Types énumérés ----------
do $$ begin
  create type staff_role as enum ('owner', 'cashier', 'scanner');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_method as enum ('momo', 'cash', 'card', 'credit');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum ('pending', 'paid', 'failed', 'refunded', 'partial');
exception when duplicate_object then null; end $$;

-- ---------- Fonctions utilitaires ----------
-- updated_at automatique.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Les fonctions is_business_member / is_business_owner sont définies après
-- la création des tables businesses et business_staff (voir plus bas) :
-- PostgreSQL vérifie leurs références à ces tables dès leur création.

-- ---------- 1. businesses ----------
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null,
  slug text not null unique,
  custom_domain text unique,
  domain_status text not null default 'none'
    check (domain_status in ('none', 'pending', 'active', 'failed')),
  domain_expires_at timestamptz,
  country_code text not null default 'GH'
    check (country_code in ('GH', 'TG', 'CI', 'FR', 'NG', 'KE', 'ZA', 'US', 'GB')),
  currency text not null default 'GHS'
    check (currency in ('GHS', 'XOF', 'USD', 'EUR', 'NGN', 'KES', 'ZAR', 'GBP')),
  phone_whatsapp text,
  google_review_url text,
  logo_url text,
  sms_balance integer not null default 100 check (sms_balance >= 0),
  active_modules jsonb not null default '{"catalog": true, "pos": false, "reviews": false, "tickets": false}'::jsonb,
  subscription_status text not null default 'trial'
    check (subscription_status in ('trial', 'active', 'past_due', 'cancelled')),
  subscription_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists businesses_owner_id_idx on public.businesses (owner_id);
create index if not exists businesses_custom_domain_idx on public.businesses (custom_domain);

-- ---------- 2. business_staff ----------
create table if not exists public.business_staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null,
  role staff_role not null default 'cashier',
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);
create index if not exists business_staff_business_id_idx on public.business_staff (business_id);
create index if not exists business_staff_user_id_idx on public.business_staff (user_id);

-- ---------- Fonctions RLS (après création des tables) ----------
-- Membre d'une entreprise (évite la récursion RLS : ne lit que business_staff
-- pour l'utilisateur courant, sans repasser par les politiques de businesses).
create or replace function public.is_business_member(p_business_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.business_staff s
    where s.business_id = p_business_id
      and s.user_id = auth.uid()
  );
$$;

create or replace function public.is_business_owner(p_business_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.businesses b
    where b.id = p_business_id
      and b.owner_id = auth.uid()
  ) or exists (
    select 1 from public.business_staff s
    where s.business_id = p_business_id
      and s.user_id = auth.uid()
      and s.role = 'owner'
  );
$$;

-- ---------- 3. payment_settings ----------
-- La clé secrète n'est JAMAIS stockée en clair : encrypted_secret_key
-- contient le chiffré AES-GCM (voir src/lib/crypto.ts).
create table if not exists public.payment_settings (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  provider text check (provider in ('paystack', 'stripe', 'flutterwave', 'momo_direct', 'cash', null)),
  public_key text,
  encrypted_secret_key text,
  momo_number text,
  momo_name text,
  momo_network text check (momo_network in ('MTN', 'Telecel', 'AT', 'AirtelTigo', 'Orange', 'Moov', 'Wave', null)),
  updated_at timestamptz not null default now()
);

-- ---------- 4. products ----------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  description text,
  price numeric(12, 2) not null check (price >= 0),
  -- Prix d'achat caché : visible uniquement par le owner (couche applicative :
  -- les requêtes caissier doivent exclure cette colonne, la RLS ne masque pas les colonnes).
  cost_price numeric(12, 2) check (cost_price is null or cost_price >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_business_id_idx on public.products (business_id);
create index if not exists products_business_active_idx on public.products (business_id, is_active);

-- ---------- 5. orders ----------
-- items (JSONB) : tableau d'objets
--   { "product_id": uuid, "name": text, "quantity": int,
--     "unit_price": number, "unit_cost_price": number | null }
-- unit_cost_price est figé au moment de la vente pour le calcul du bénéfice.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  order_number text not null,
  source text not null default 'shop' check (source in ('shop', 'pos', 'event')),
  cashier_id uuid,
  customer_name text not null,
  customer_phone text,
  delivery_location text,
  customer_gps jsonb,
  items jsonb not null default '[]'::jsonb,
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  payment_method payment_method not null default 'cash',
  payment_status payment_status not null default 'pending',
  due_date date,
  payment_reference text,
  created_at timestamptz not null default now(),
  unique (business_id, order_number)
);
create index if not exists orders_business_id_idx on public.orders (business_id);
create index if not exists orders_business_created_idx on public.orders (business_id, created_at desc);
create index if not exists orders_payment_status_idx on public.orders (business_id, payment_status);

-- ---------- 6. expenses ----------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  recorded_by uuid,
  title text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now()
);
create index if not exists expenses_business_id_idx on public.expenses (business_id);
create index if not exists expenses_business_created_idx on public.expenses (business_id, created_at desc);

-- ---------- 7. review_requests ----------
create table if not exists public.review_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_name text,
  customer_phone text,
  rating integer check (rating between 1 and 5),
  private_feedback text,
  redirected_to_google boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists review_requests_business_id_idx on public.review_requests (business_id);

-- ---------- 8. events ----------
-- ticket_types (JSONB) : tableau d'objets
--   { "name": "Standard" | "VIP", "price": number, "quantity": int | null }
-- Un prix de 0 / montant libre sert aux collectes et cotisations.
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null,
  description text,
  event_date timestamptz,
  location text,
  banner_url text,
  ticket_types jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists events_business_id_idx on public.events (business_id);

-- ---------- 9. tickets ----------
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  buyer_name text not null,
  buyer_phone text,
  ticket_type text not null,
  amount_paid numeric(12, 2) not null default 0 check (amount_paid >= 0),
  qr_token text not null unique,
  is_scanned boolean not null default false,
  scanned_at timestamptz,
  scanned_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists tickets_event_id_idx on public.tickets (event_id);
create index if not exists tickets_business_id_idx on public.tickets (business_id);
create index if not exists tickets_qr_token_idx on public.tickets (qr_token);

-- ---------- Triggers updated_at ----------
drop trigger if exists businesses_set_updated_at on public.businesses;
create trigger businesses_set_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();
drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();
drop trigger if exists events_set_updated_at on public.events;
create trigger events_set_updated_at before update on public.events
  for each row execute function public.set_updated_at();

-- ---------- Trigger : déduction du stock sur vente payée ----------
-- Se déclenche une seule fois, au passage à 'paid' (insert déjà payée ou
-- update pending -> paid). Les items sans product_id sont ignorés.
create or replace function public.deduct_stock_on_paid_order()
returns trigger
language plpgsql
as $$
declare
  item jsonb;
  v_product_id uuid;
  v_quantity integer;
begin
  if new.payment_status = 'paid'
     and (tg_op = 'INSERT' or old.payment_status is distinct from 'paid') then
    for item in select * from jsonb_array_elements(coalesce(new.items, '[]'::jsonb))
    loop
      v_product_id := nullif(item ->> 'product_id', '')::uuid;
      v_quantity := coalesce((item ->> 'quantity')::integer, 0);
      if v_product_id is not null and v_quantity > 0 then
        update public.products
        set stock_quantity = greatest(0, stock_quantity - v_quantity),
            updated_at = now()
        where id = v_product_id and business_id = new.business_id;
      end if;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_deduct_stock on public.orders;
create trigger orders_deduct_stock
  after insert or update of payment_status on public.orders
  for each row execute function public.deduct_stock_on_paid_order();

-- ---------- Fonction : bénéfice net réel d'un jour ----------
-- (ventes payées - prix d'achat des articles vendus) - dépenses du jour.
-- Les commandes 'credit' non payées ne comptent pas tant qu'elles ne sont pas payées.
create or replace function public.daily_net_profit(p_business_id uuid, p_day date)
returns numeric
language sql
stable
as $$
  with sales as (
    select coalesce(sum(
      (item ->> 'quantity')::numeric
      * coalesce((item ->> 'unit_price')::numeric, 0)
      - (item ->> 'quantity')::numeric
      * coalesce((item ->> 'unit_cost_price')::numeric, 0)
    ), 0) as gross_profit
    from public.orders o,
         jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) as item
    where o.business_id = p_business_id
      and o.payment_status = 'paid'
      and o.created_at::date = p_day
  ),
  day_expenses as (
    select coalesce(sum(amount), 0) as total
    from public.expenses e
    where e.business_id = p_business_id
      and e.created_at::date = p_day
  )
  select (select gross_profit from sales) - (select total from day_expenses);
$$;

-- ============================================================
-- RLS strict : isolation par business_id.
-- Les vitrines publiques (/shop, /review, /events) doivent passer par
-- le rôle service_role côté serveur ou une vue sans colonnes sensibles :
-- AUCUNE politique anonyme n'est accordée ici, par sécurité.
-- ============================================================
alter table public.businesses enable row level security;
alter table public.business_staff enable row level security;
alter table public.payment_settings enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.expenses enable row level security;
alter table public.review_requests enable row level security;
alter table public.events enable row level security;
alter table public.tickets enable row level security;

-- businesses : owner tout, staff lecture seule.
drop policy if exists businesses_owner_all on public.businesses;
create policy businesses_owner_all on public.businesses
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists businesses_staff_select on public.businesses;
create policy businesses_staff_select on public.businesses
  for select using (public.is_business_member(id));

-- business_staff : lecture de sa propre ligne ; owner gère son équipe.
drop policy if exists business_staff_self_select on public.business_staff;
create policy business_staff_self_select on public.business_staff
  for select using (user_id = auth.uid() or public.is_business_owner(business_id));
drop policy if exists business_staff_owner_manage on public.business_staff;
create policy business_staff_owner_manage on public.business_staff
  for all using (public.is_business_owner(business_id))
  with check (public.is_business_owner(business_id));

-- payment_settings : owner uniquement (clés chiffrées).
drop policy if exists payment_settings_owner_all on public.payment_settings;
create policy payment_settings_owner_all on public.payment_settings
  for all using (public.is_business_owner(business_id))
  with check (public.is_business_owner(business_id));

-- products : membres lecture/écriture, suppression owner uniquement.
-- cost_price n'est PAS masqué par la RLS : l'application doit exclure
-- cette colonne des requêtes du rôle cashier.
drop policy if exists products_member_select on public.products;
create policy products_member_select on public.products
  for select using (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists products_member_write on public.products;
create policy products_member_write on public.products
  for insert with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists products_member_update on public.products;
create policy products_member_update on public.products
  for update using (public.is_business_member(business_id) or public.is_business_owner(business_id))
  with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists products_owner_delete on public.products;
create policy products_owner_delete on public.products
  for delete using (public.is_business_owner(business_id));

-- orders : membres lecture/insertion/mise à jour, suppression owner uniquement
-- (le caissier ne peut ni supprimer ni annuler une vente passée côté app ;
-- la politique RLS l'interdit aussi).
drop policy if exists orders_member_select on public.orders;
create policy orders_member_select on public.orders
  for select using (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists orders_member_insert on public.orders;
create policy orders_member_insert on public.orders
  for insert with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists orders_member_update on public.orders;
create policy orders_member_update on public.orders
  for update using (public.is_business_member(business_id) or public.is_business_owner(business_id))
  with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists orders_owner_delete on public.orders;
create policy orders_owner_delete on public.orders
  for delete using (public.is_business_owner(business_id));

-- expenses : membres lecture/insertion, suppression owner uniquement.
drop policy if exists expenses_member_select on public.expenses;
create policy expenses_member_select on public.expenses
  for select using (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists expenses_member_insert on public.expenses;
create policy expenses_member_insert on public.expenses
  for insert with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists expenses_member_update on public.expenses;
create policy expenses_member_update on public.expenses
  for update using (public.is_business_member(business_id) or public.is_business_owner(business_id))
  with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists expenses_owner_delete on public.expenses;
create policy expenses_owner_delete on public.expenses
  for delete using (public.is_business_owner(business_id));

-- review_requests : membres lecture/insertion, owner mise à jour/suppression.
drop policy if exists review_requests_member_select on public.review_requests;
create policy review_requests_member_select on public.review_requests
  for select using (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists review_requests_member_insert on public.review_requests;
create policy review_requests_member_insert on public.review_requests
  for insert with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists review_requests_owner_write on public.review_requests;
create policy review_requests_owner_write on public.review_requests
  for update using (public.is_business_owner(business_id))
  with check (public.is_business_owner(business_id));
drop policy if exists review_requests_owner_delete on public.review_requests;
create policy review_requests_owner_delete on public.review_requests
  for delete using (public.is_business_owner(business_id));

-- events : membres lecture/écriture, suppression owner uniquement.
drop policy if exists events_member_select on public.events;
create policy events_member_select on public.events
  for select using (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists events_member_write on public.events;
create policy events_member_write on public.events
  for insert with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists events_member_update on public.events;
create policy events_member_update on public.events
  for update using (public.is_business_member(business_id) or public.is_business_owner(business_id))
  with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists events_owner_delete on public.events;
create policy events_owner_delete on public.events
  for delete using (public.is_business_owner(business_id));

-- tickets : membres lecture/insertion/mise à jour (scan), suppression owner.
-- L'achat public de billets passe par le webhook / service_role, pas par RLS.
drop policy if exists tickets_member_select on public.tickets;
create policy tickets_member_select on public.tickets
  for select using (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists tickets_member_insert on public.tickets;
create policy tickets_member_insert on public.tickets
  for insert with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists tickets_member_update on public.tickets;
create policy tickets_member_update on public.tickets
  for update using (public.is_business_member(business_id) or public.is_business_owner(business_id))
  with check (public.is_business_member(business_id) or public.is_business_owner(business_id));
drop policy if exists tickets_owner_delete on public.tickets;
create policy tickets_owner_delete on public.tickets
  for delete using (public.is_business_owner(business_id));
