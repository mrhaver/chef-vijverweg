-- Terug naar de situatie van 20261212100000_afwasser_proefjes (zonder recept-plaatjes).
-- De bucket recept-plaatjes blijft staan: Supabase staat verwijderen via SQL niet toe (leeg hem via het dashboard).

create or replace function reserve_ai(p_household uuid, p_user uuid, p_kind text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  lim int;
  plan_name text;
  period text;
  used int;
  new_id bigint;
begin
  if p_kind not in ('recipe_photo', 'recipe_url', 'chat') then raise exception 'Onbekende soort %', p_kind; end if;

  select case p_kind when 'recipe_url' then p.daily_ai_urls when 'chat' then p.daily_ai_chats else p.daily_ai_photos end,
         p.name, p.quota_period
  into lim, plan_name, period
  from households h join plans p on p.id = h.plan
  where h.id = p_household
  for update of h;
  if not found then raise exception 'Huishouden niet gevonden'; end if;

  if lim = 0 then
    raise exception 'GEENTOEGANG: Dit zit niet in het abonnement %.', plan_name;
  end if;

  select count(*) into used from ai_usage
  where household_id = p_household and kind = p_kind and created_at >= ai_period_start(period);
  if lim is not null and used >= lim then
    raise exception 'DAGLIMIET: Je hebt % al % % gebruikt (limiet %).',
      case period when 'week' then 'deze week' else 'vandaag' end,
      used, case p_kind when 'recipe_url' then 'AI-links' when 'chat' then 'chatberichten' else 'AI-foto''s' end, lim;
  end if;

  insert into ai_usage (household_id, user_id, kind) values (p_household, p_user, p_kind) returning id into new_id;
  return new_id;
end $$;

create or replace function ai_quota() returns json
language sql stable security definer set search_path = public as $$
  with m as (
    select h.id as household_id, p.*
    from household_members hm
    join households h on h.id = hm.household_id
    join plans p on p.id = h.plan
    where hm.user_id = auth.uid()
  ), u as (
    select
      count(*) filter (where a.kind = 'recipe_photo') as photos,
      count(*) filter (where a.kind = 'recipe_url')   as urls,
      count(*) filter (where a.kind = 'chat')         as chats
    from ai_usage a join m on a.household_id = m.household_id
    where a.created_at >= ai_period_start(m.quota_period)
  )
  select json_build_object(
    'plan', m.id,
    'plan_name', m.name,
    'period', m.quota_period,
    'max_recipes', m.max_recipes,
    'recipes', (select count(*) from recipes r where r.household_id = m.household_id),
    'siri', m.siri,
    'limit', m.daily_ai_photos,
    'used', u.photos,
    'remaining', case when m.daily_ai_photos is null then null else greatest(0, m.daily_ai_photos - u.photos) end,
    'url_limit', m.daily_ai_urls,
    'url_used', u.urls,
    'url_remaining', case when m.daily_ai_urls is null then null else greatest(0, m.daily_ai_urls - u.urls) end,
    'chat_limit', m.daily_ai_chats,
    'chat_used', u.chats,
    'chat_remaining', case when m.daily_ai_chats is null then null else greatest(0, m.daily_ai_chats - u.chats) end
  )
  from m cross join u;
$$;

delete from ai_usage where kind = 'recipe_image';
alter table recipes drop column if exists image_credit;
alter table plans drop column if exists daily_ai_images;
