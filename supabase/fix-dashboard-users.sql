-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Fixes "Database error creating new user" when adding a user in the dashboard.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username) values (
    new.id,
    case when new.raw_user_meta_data->>'username' ~ '^[A-Za-z0-9_]{3,24}$'
         then new.raw_user_meta_data->>'username'
         else 'user_' || substr(replace(new.id::text, '-', ''), 1, 8) end
  );
  return new;
end;
$$;
