-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Lets a signed-in member delete their own account from the site (Account page).
-- Deleting the auth user also removes their profile, threads, posts and progress (on delete cascade).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
