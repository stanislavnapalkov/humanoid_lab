-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Adds post types (ask / code / build / compare), language, robots and "solved" to threads.
alter table public.threads add column if not exists kind text not null default 'ask' check (kind in ('ask','code','build','compare'));
alter table public.threads add column if not exists lang text check (lang in ('Python','C++','ROS 2','Rust'));
alter table public.threads add column if not exists robots text[] not null default '{}' check (cardinality(robots) <= 3);
alter table public.threads add column if not exists accepted_post_id bigint;

-- The author of a thread can mark one reply as the accepted answer.
drop policy if exists "authors mark solved" on public.threads;
create policy "authors mark solved" on public.threads for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
