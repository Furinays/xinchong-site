-- Xinchong gallery - Supabase schema and Storage setup (P2-18).
-- Run this whole file in Supabase Dashboard -> SQL Editor.
-- The service_role key stays server-side; this file contains no secrets.

-- Accounts and sessions
create table if not exists public.users (
  username text primary key,
  password_hash text not null,
  role text not null default 'guest' check (role in ('guest', 'admin')),
  created_at timestamptz not null default now()
);

create unique index if not exists users_username_lower_idx
  on public.users (lower(username));

create table if not exists public.sessions (
  token_hash text primary key,
  username text not null references public.users(username) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists sessions_username_idx on public.sessions(username);

-- Gallery submissions
create table if not exists public.gallery_items (
  id text primary key,
  name text not null,
  author text not null,
  type text not null check (type in ('sprite', 'l2')),
  license text,
  description text,
  image_path text not null,
  width int,
  height int,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  submitted_by text references public.users(username) on delete set null,
  reviewed_by text,
  reject_reason text,
  size_kb int
);

-- Row Level Security
alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.gallery_items enable row level security;

drop policy if exists "gallery_items_public_read_approved" on public.gallery_items;
create policy "gallery_items_public_read_approved"
  on public.gallery_items
  for select
  to anon, authenticated
  using (status = 'approved');

grant select on public.gallery_items to anon, authenticated;
grant all on public.gallery_items to service_role;
grant all on public.users to service_role;
grant all on public.sessions to service_role;

-- Storage buckets
insert into storage.buckets (id, name, public)
values ('gallery-art', 'gallery-art', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('gallery-pending', 'gallery-pending', false)
on conflict (id) do update set public = false;

-- Public bucket: anyone can read. Writes are service_role only.
drop policy if exists "gallery_art_public_read" on storage.objects;
create policy "gallery_art_public_read"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'gallery-art');

-- Private bucket gallery-pending has no public read policy.
-- Only the server-side service_role key can read or write it.

-- Default admin: username Admin, initial password 123456 (scrypt hash).
insert into public.users (username, password_hash, role)
values (
  'Admin',
  'scrypt$d2f4f612968a1d443d3677f12fe8160c$1254d8d7d66dd7b89fa64f0a3929a91a5860a53620341900f245d8c70b050caaf3dbffb5b90ba1166198725eea50eb80ee33b074bc18e510f46759d47f496702',
  'admin'
)
on conflict (username) do nothing;
