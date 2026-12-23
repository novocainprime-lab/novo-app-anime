-- NOVOCAIN V2: per-user anime library sync
-- Run this once in Supabase Dashboard -> SQL Editor.
create table if not exists public.user_anime_library (
  user_id uuid not null references auth.users(id) on delete cascade,
  anime_id bigint not null,
  list_type text not null check (list_type in ('list', 'history')),
  created_at timestamptz not null default now(),
  primary key (user_id, anime_id, list_type)
);

create index if not exists user_anime_library_user_type_created_idx
  on public.user_anime_library (user_id, list_type, created_at desc);

alter table public.user_anime_library enable row level security;

drop policy if exists "Users can read their own anime library" on public.user_anime_library;
create policy "Users can read their own anime library"
  on public.user_anime_library for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can add to their own anime library" on public.user_anime_library;
create policy "Users can add to their own anime library"
  on public.user_anime_library for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove from their own anime library" on public.user_anime_library;
create policy "Users can remove from their own anime library"
  on public.user_anime_library for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, delete on public.user_anime_library to authenticated;
