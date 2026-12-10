-- Rollback van 20261210120000_chef_chat: chatlimiet weghalen, functies terug naar de versie van ai_links.
delete from ai_usage where kind = 'chat';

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
    'plan', p.id, 'plan_name', p.name,
    'limit', p.daily_ai_photos, 'used', u.photos,
    'remaining', case when p.daily_ai_photos is null then null else greatest(0, p.daily_ai_photos - u.photos) end,
    'url_limit', p.daily_ai_urls, 'url_used', u.urls,
    'url_remaining', case when p.daily_ai_urls is null then null else greatest(0, p.daily_ai_urls - u.urls) end
  )
  from household_members m
  join households h on h.id = m.household_id
  join plans p on p.id = h.plan
  cross join u
  where m.user_id = auth.uid();
$$;

alter table plans drop column if exists daily_ai_chats;
