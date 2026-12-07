-- Run once in the Supabase SQL editor for account-wide progress sync.
create table if not exists public.hobbyleague_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.hobbyleague_progress enable row level security;

drop policy if exists "Members can read their own progress" on public.hobbyleague_progress;
create policy "Members can read their own progress"
  on public.hobbyleague_progress for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Members can create their own progress" on public.hobbyleague_progress;
create policy "Members can create their own progress"
  on public.hobbyleague_progress for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Members can update their own progress" on public.hobbyleague_progress;
create policy "Members can update their own progress"
  on public.hobbyleague_progress for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.hobbyleague_progress to authenticated;
