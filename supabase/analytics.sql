-- HUMANOID//LAB visit statistics (applied as migration "visit_analytics").
-- Rows are written only by the Edge Function supabase/functions/track with the service role; only site admins can read them.
-- Rows older than 13 months are deleted automatically (trigger visits_auto_prune at the end of this file).

-- Visit analytics for the site owner. Rows are written only by the "track" Edge Function (service role);
-- only site admins can read them. Visitors never read or write these tables directly.
create table if not exists public.site_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.site_admins enable row level security;
insert into public.site_admins(user_id) values ('8ed9fbf1-d603-4efc-9eff-6c697dcff4bd') on conflict do nothing;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.site_admins where user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, anon;

create policy "admins read admins" on public.site_admins for select to authenticated using (public.is_admin());

create table if not exists public.visits (
  id bigserial primary key,
  ts timestamptz not null default now(),
  event text not null default 'view',          -- view | leave | pixel
  path text, title text, referrer text, ref_host text,
  utm_source text, utm_medium text, utm_campaign text,
  visitor_id text, session_id text, user_id uuid,
  kind text,                                     -- human | ai_agent | ai_crawler | search_bot | bot | automation
  agent_name text,                               -- e.g. ChatGPT-User, ClaudeBot, Googlebot, HeadlessChrome
  user_agent text, browser text, browser_version text, os text, device text,
  ua_brands text, ua_mobile boolean, ua_platform text,
  screen text, viewport text, dpr real, color_depth int, touch_points int,
  cpu_cores int, memory_gb real, connection text, color_scheme text,
  language text, languages text, timezone text, tz_offset_min int,
  webdriver boolean, cookies boolean, dnt text, gpc boolean,
  load_ms int, time_on_page_s int, scroll_pct int,
  ip inet, ip_version int, country text, country_code text, region text, city text, postal text,
  latitude real, longitude real, ip_timezone text, isp text, org text, asn text, connection_type text,
  is_proxy boolean, is_hosting boolean,
  extra jsonb
);
create index if not exists visits_ts_idx on public.visits (ts desc);
create index if not exists visits_visitor_idx on public.visits (visitor_id);
alter table public.visits enable row level security;
create policy "admins read visits" on public.visits for select to authenticated using (public.is_admin());
create policy "admins delete visits" on public.visits for delete to authenticated using (public.is_admin());

-- GitHub's own traffic counts for the site's repository (GitHub keeps 14 days; saved daily so they are kept for good)
create table if not exists public.traffic_github (
  day date primary key, views int not null, uniques int not null, fetched_at timestamptz not null default now()
);
create table if not exists public.traffic_github_top (
  fetched_on date not null, kind text not null, name text not null, title text, views int, uniques int,
  primary key (fetched_on, kind, name)
);
alter table public.traffic_github enable row level security;
alter table public.traffic_github_top enable row level security;
create policy "admins read gh traffic" on public.traffic_github for select to authenticated using (public.is_admin());
create policy "admins read gh top" on public.traffic_github_top for select to authenticated using (public.is_admin());

-- keep visit rows 13 months
create or replace function public.prune_visits() returns void language sql security definer set search_path = public
as $$ delete from public.visits where ts < now() - interval '13 months' $$;
revoke all on function public.prune_visits() from public, anon, authenticated;;

-- Only signed-in users may ask "am I an admin?"; nobody calls prune_visits() from the website.
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke execute on function public.prune_visits() from public, anon, authenticated;

-- Retention: about every 50th new visit also deletes rows older than 13 months (no cron needed).
create or replace function public.visits_auto_prune() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if random() < 0.02 then delete from public.visits where ts < now() - interval '13 months'; end if;
  return null;
end $$;
revoke execute on function public.visits_auto_prune() from public, anon, authenticated;
drop trigger if exists visits_auto_prune on public.visits;
create trigger visits_auto_prune after insert on public.visits for each statement execute function public.visits_auto_prune();

-- 2026-12-21: the internet address is no longer stored. The tracker looks it up once for the city, country and VPN signs
-- (vpn_reason says why a visit counts as VPN / proxy); ip, region, postcode, coordinates and network were cleared.
alter table public.visits add column if not exists vpn_reason text;
update public.visits set ip = null, ip_version = null, region = null, postal = null, latitude = null, longitude = null, ip_timezone = null, isp = null, org = null, asn = null;
