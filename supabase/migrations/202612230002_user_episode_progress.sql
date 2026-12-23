create table public.user_episode_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  episode_id bigint not null references public.anime_episodes(id) on delete cascade,
  anime_id integer not null,
  episode_number integer not null,
  position_seconds numeric(12,3) not null default 0 check (position_seconds >= 0),
  duration_seconds numeric(12,3) check (duration_seconds is null or duration_seconds >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, episode_id)
);

create index user_episode_progress_user_updated_idx
  on public.user_episode_progress (user_id, updated_at desc);

alter table public.user_episode_progress enable row level security;

create policy "Users can view their own episode progress"
  on public.user_episode_progress for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own episode progress"
  on public.user_episode_progress for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own episode progress"
  on public.user_episode_progress for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own episode progress"
  on public.user_episode_progress for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.user_episode_progress to authenticated;
