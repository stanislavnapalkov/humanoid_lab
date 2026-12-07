-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Saves each member's XP, streak and missions so progress follows them between devices.
create table if not exists public.progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
drop policy if exists "own progress read" on public.progress;
create policy "own progress read" on public.progress for select to authenticated using (user_id = auth.uid());
drop policy if exists "own progress insert" on public.progress;
create policy "own progress insert" on public.progress for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "own progress update" on public.progress;
create policy "own progress update" on public.progress for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
