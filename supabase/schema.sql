-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  created_at timestamptz not null default now()
);

create table public.threads (
  id bigint generated always as identity primary key,
  author_id uuid not null references public.profiles(id) on delete cascade,
  topic text not null default 'general' check (char_length(topic) <= 80),
  title text not null check (char_length(title) between 3 and 120),
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table public.posts (
  id bigint generated always as identity primary key,
  thread_id bigint not null references public.threads(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create index threads_topic_idx on public.threads (topic, created_at desc);
create index posts_thread_idx on public.posts (thread_id, created_at);

-- Creates the public profile (username only, never the email) when someone signs up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Users created outside the site (for example in the Supabase dashboard) have no username,
  -- so fall back to a generated one instead of failing.
  insert into public.profiles (id, username) values (
    new.id,
    case when new.raw_user_meta_data->>'username' ~ '^[A-Za-z0-9_]{3,24}$'
         then new.raw_user_meta_data->>'username'
         else 'user_' || substr(replace(new.id::text, '-', ''), 1, 8) end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row security: everyone can read; only signed-in members can write as themselves
-- and delete their own posts.
alter table public.profiles enable row level security;
alter table public.threads  enable row level security;
alter table public.posts    enable row level security;

create policy "anyone can read profiles" on public.profiles for select using (true);
create policy "anyone can read threads"  on public.threads  for select using (true);
create policy "anyone can read posts"    on public.posts    for select using (true);

create policy "members add own threads" on public.threads for insert to authenticated with check (author_id = auth.uid());
create policy "members add own posts"   on public.posts   for insert to authenticated with check (author_id = auth.uid());

create policy "members delete own threads" on public.threads for delete to authenticated using (author_id = auth.uid());
create policy "members delete own posts"   on public.posts   for delete to authenticated using (author_id = auth.uid());
