-- ============================================================
-- Business OS — migration 0002 : apparence de la boutique
-- Ajoute trois colonnes NULLABLES à public.businesses uniquement :
--   primary_color (palette fermée, validée aussi côté application),
--   banner_url (URL d'image de bannière, upload R2 non branché),
--   tagline (slogan affiché sur la vitrine).
-- Aucune politique RLS modifiée : les politiques owner existantes
-- (businesses_owner_all) couvrent ces nouvelles colonnes.
-- Aucune donnée insérée : NULL = rendu actuel inchangé.
-- À exécuter dans le SQL Editor Supabase, après la migration 0001.
-- NE PAS appliquer deux fois sans vérifier : les ajouts sont idempotents.
-- ============================================================

alter table public.businesses
  add column if not exists primary_color text
    check (primary_color is null or primary_color ~ '^#[0-9a-fA-F]{6}$');

alter table public.businesses
  add column if not exists banner_url text;

alter table public.businesses
  add column if not exists tagline text
    check (tagline is null or char_length(tagline) <= 120);
