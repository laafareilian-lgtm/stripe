-- =========================================================
-- Cagnotte live : schéma Supabase
-- À exécuter dans Supabase > SQL Editor
-- =========================================================

create extension if not exists "pgcrypto";

create table if not exists public.donations (
  id              uuid primary key default gen_random_uuid(),
  stripe_event_id text unique,
  donor_name      text,
  amount_cents    integer not null check (amount_cents > 0),
  source          text not null default 'stripe',
  created_at      timestamptz not null default now()
);

create index if not exists donations_created_at_idx
  on public.donations (created_at desc);

-- Realtime : renvoyer la ligne complète dans les événements
alter table public.donations replica identity full;

-- Ajout à la publication Realtime (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'donations'
  ) then
    alter publication supabase_realtime add table public.donations;
  end if;
end $$;

-- Row Level Security
alter table public.donations enable row level security;

-- Lecture publique (écran géant, clé anon)
drop policy if exists "Public read donations" on public.donations;
create policy "Public read donations"
  on public.donations
  for select
  to anon, authenticated
  using (true);

-- Aucune policy INSERT / UPDATE / DELETE : toute écriture côté client est refusée.
-- Seule la SUPABASE_SERVICE_ROLE_KEY (serveur) contourne RLS et peut écrire.
revoke insert, update, delete, truncate on public.donations from anon, authenticated;

-- Total agrégé (évite de rapatrier toutes les lignes côté écran)
create or replace function public.donations_total()
returns bigint
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(sum(amount_cents), 0)::bigint from public.donations;
$$;

grant execute on function public.donations_total() to anon, authenticated;
