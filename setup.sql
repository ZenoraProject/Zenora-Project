-- ZenoraProject: jalankan SEKALI di Supabase > SQL Editor.
-- GANTI dulu email di bawah dengan email login admin kamu (huruf kecil).
create or replace function public.is_admin() returns boolean language sql stable as
$$ select coalesce(auth.jwt()->>'email','') = 'GANTI_EMAIL_ADMIN' $$;

create table if not exists public.products (
  id bigint generated always as identity primary key,
  name text not null, price numeric, description text,
  features text, version text, compatibility text
);
alter table public.products add column if not exists category text;
alter table public.products add column if not exists active boolean not null default true;
alter table public.products add column if not exists image text;

create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique, description text, sort_order int not null default 0
);
create table if not exists public.contacts (
  id bigint generated always as identity primary key,
  label text not null, url text not null, sort_order int not null default 0
);
create table if not exists public.settings (key text primary key, value text);

alter table public.products   enable row level security;
alter table public.categories enable row level security;
alter table public.contacts   enable row level security;
alter table public.settings   enable row level security;

-- Pengunjung hanya boleh membaca
drop policy if exists zen_read on public.products;
create policy zen_read on public.products for select using (active or public.is_admin());
drop policy if exists zen_read on public.categories;
create policy zen_read on public.categories for select using (true);
drop policy if exists zen_read on public.contacts;
create policy zen_read on public.contacts for select using (true);
drop policy if exists zen_read on public.settings;
create policy zen_read on public.settings for select using (true);

-- Hanya admin yang boleh mengubah
drop policy if exists zen_admin on public.products;
create policy zen_admin on public.products for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists zen_admin on public.categories;
create policy zen_admin on public.categories for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists zen_admin on public.contacts;
create policy zen_admin on public.contacts for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists zen_admin on public.settings;
create policy zen_admin on public.settings for all using (public.is_admin()) with check (public.is_admin());

-- Tempat foto plugin
insert into storage.buckets (id, name, public) values ('images','images',true) on conflict (id) do nothing;
drop policy if exists zen_images on storage.objects;
create policy zen_images on storage.objects for all
  using (bucket_id = 'images' and public.is_admin()) with check (bucket_id = 'images' and public.is_admin());

-- Cek policy lama. Selain zen_read / zen_admin, hapus yang terlalu longgar.
select tablename, policyname, cmd from pg_policies where schemaname = 'public';
