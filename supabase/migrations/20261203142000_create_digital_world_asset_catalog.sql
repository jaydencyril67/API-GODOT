create table public.digital_world_assets (
  asset_id text primary key
    check (asset_id ~ '^[A-Z0-9][A-Z0-9_-]{2,79}$'),
  name text not null
    check (char_length(btrim(name)) between 1 and 120),
  category text not null
    check (category ~ '^[a-z][a-z0-9_]{1,39}$'),
  description text,
  version integer not null default 1
    check (version >= 1),
  storage_path text not null unique
    check (char_length(btrim(storage_path)) between 1 and 500),
  content_type text not null default 'model/gltf-binary'
    check (content_type = 'model/gltf-binary'),
  file_size_bytes bigint not null default 0
    check (file_size_bytes >= 0),
  sha256 text
    check (sha256 is null or sha256 ~ '^[a-fA-F0-9]{64}$'),
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  is_published boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index digital_world_assets_catalog_idx
  on public.digital_world_assets (category, name)
  where is_published = true and is_active = true;

alter table public.digital_world_assets enable row level security;

revoke all on table public.digital_world_assets from anon, authenticated, public;
grant select on table public.digital_world_assets to anon, authenticated;

create policy "Anyone can read published active assets"
on public.digital_world_assets
for select
to anon, authenticated
using (is_published = true and is_active = true);
