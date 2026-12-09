-- Chef Vijverweg – AI-import vanaf een link (website of Instagram)
-- Wordt automatisch uitgevoerd door GitHub Actions (zie README). Alleen deze map bepaalt de database.

-- Aparte daglimiet voor links (null = onbeperkt)
alter table plans add column if not exists daily_ai_urls int;
update plans set daily_ai_urls = 20 where id = 'gratis';
update plans set daily_ai_urls = null where id = 'onbeperkt';

-- Bewaar ook welke link er is gelezen (handig bij problemen)
alter table ai_usage add column if not exists source_url text;

-- Algemene reservering per soort: 'recipe_photo' of 'recipe_url'
create or replace function reserve_ai(p_household uuid, p_user uuid, p_kind text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  lim int;
  used int;
  new_id bigint;
begin
  if p_kind not in ('recipe_photo', 'recipe_url') then raise exception 'Onbekende soort %', p_kind; end if;

  select case when p_kind = 'recipe_url' then p.daily_ai_urls else p.daily_ai_photos end into lim
  from households h join plans p on p.id = h.plan
  where h.id = p_household
  for update of h;
  if not found then raise exception 'Huishouden niet gevonden'; end if;

  select count(*) into used from ai_usage
  where household_id = p_household and kind = p_kind and created_at >= ai_day_start();
  if lim is not null and used >= lim then
    raise exception 'DAGLIMIET: Je hebt vandaag al % % gebruikt (limiet %).',
      used, case when p_kind = 'recipe_url' then 'AI-links' else 'AI-foto''s' end, lim;
  end if;

  insert into ai_usage (household_id, user_id, kind) values (p_household, p_user, p_kind) returning id into new_id;
  return new_id;
end $$;

revoke all on function reserve_ai(uuid, uuid, text) from public, anon, authenticated;
grant execute on function reserve_ai(uuid, uuid, text) to service_role;

-- De bestaande foto-functie telt voortaan alleen foto's
create or replace function reserve_ai_photo(p_household uuid, p_user uuid) returns bigint
language sql security definer set search_path = public as $$
  select reserve_ai(p_household, p_user, 'recipe_photo');
$$;
revoke all on function reserve_ai_photo(uuid, uuid) from public, anon, authenticated;
grant execute on function reserve_ai_photo(uuid, uuid) to service_role;

-- Quotum voor de app: foto's (limit/used/remaining) en links (url_*)
create or replace function ai_quota() returns json
language sql stable security definer set search_path = public as $$
  with u as (
    select
      count(*) filter (where kind = 'recipe_photo') as photos,
      count(*) filter (where kind = 'recipe_url')   as urls
    from ai_usage
    where household_id = (select household_id from household_members where user_id = auth.uid())
      and created_at >= ai_day_start()
  )
  select json_build_object(
    'plan', p.id,
    'plan_name', p.name,
    'limit', p.daily_ai_photos,
    'used', u.photos,
    'remaining', case when p.daily_ai_photos is null then null else greatest(0, p.daily_ai_photos - u.photos) end,
    'url_limit', p.daily_ai_urls,
    'url_used', u.urls,
    'url_remaining', case when p.daily_ai_urls is null then null else greatest(0, p.daily_ai_urls - u.urls) end
  )
  from household_members m
  join households h on h.id = m.household_id
  join plans p on p.id = h.plan
  cross join u
  where m.user_id = auth.uid();
$$;
revoke all on function ai_quota() from public, anon;
grant execute on function ai_quota() to authenticated;
