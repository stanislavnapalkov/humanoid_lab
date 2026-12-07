-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- 1) Slows down spam: a member can start at most 10 threads and write at most 40 replies per hour.
-- 2) Thread authors can change only the "accepted answer" field, and only to a reply in the same thread.

create or replace function public.limit_posting() returns trigger
language plpgsql as $$
declare n int;
begin
  if auth.uid() is null then return new; end if;   -- the SQL editor and server tools are not limited
  if tg_table_name = 'threads' then
    select count(*) into n from public.threads where author_id = new.author_id and created_at > now() - interval '1 hour';
    if n >= 10 then raise exception 'You are posting too fast. Try again in a few minutes.'; end if;
  else
    select count(*) into n from public.posts where author_id = new.author_id and created_at > now() - interval '1 hour';
    if n >= 40 then raise exception 'You are posting too fast. Try again in a few minutes.'; end if;
  end if;
  return new;
end;
$$;

drop trigger if exists limit_threads on public.threads;
create trigger limit_threads before insert on public.threads for each row execute function public.limit_posting();
drop trigger if exists limit_posts on public.posts;
create trigger limit_posts before insert on public.posts for each row execute function public.limit_posting();

revoke update on public.threads from anon, authenticated;
grant update (accepted_post_id) on public.threads to authenticated;

create or replace function public.check_accepted_post() returns trigger
language plpgsql as $$
begin
  if new.accepted_post_id is not null and not exists (select 1 from public.posts where id = new.accepted_post_id and thread_id = new.id) then
    raise exception 'That reply does not belong to this thread.';
  end if;
  return new;
end;
$$;

drop trigger if exists check_accepted on public.threads;
create trigger check_accepted before update of accepted_post_id on public.threads for each row execute function public.check_accepted_post();
