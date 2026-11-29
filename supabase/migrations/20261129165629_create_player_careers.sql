create table public.player_careers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  founder_name text not null check (char_length(btrim(founder_name)) between 1 and 80),
  company_name text not null check (char_length(btrim(company_name)) between 1 and 80),
  insignia_id smallint not null default 1 check (insignia_id between 1 and 50),
  career_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.player_careers enable row level security;

revoke all on table public.player_careers from anon, public;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.player_careers to authenticated;

create policy "Players can read their own career"
on public.player_careers for select to authenticated
using ((select auth.uid()) = owner_id);

create policy "Players can create their own career"
on public.player_careers for insert to authenticated
with check ((select auth.uid()) = owner_id);

create policy "Players can update their own career"
on public.player_careers for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create policy "Players can delete their own career"
on public.player_careers for delete to authenticated
using ((select auth.uid()) = owner_id);
