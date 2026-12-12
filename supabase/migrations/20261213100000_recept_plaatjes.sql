-- Plaatjes bij recepten via Chefke: foto zoeken bij Pexels (gratis) of een AI-plaatje laten maken.
-- daily_ai_images: AI-plaatjes per periode (0 = niet in het abonnement, null = onbeperkt).
-- Met 0 zit het hele plaatjes-zoeken niet in het abonnement.
alter table plans add column if not exists daily_ai_images int;
update plans set daily_ai_images = 0  where id = 'afwasser';
update plans set daily_ai_images = 1  where id = 'hulpkok';
update plans set daily_ai_images = 10 where id = 'chef';
alter table plans alter column daily_ai_images set default 0;

-- Wie de foto maakte (bv. "Naam / Pexels") of "AI" voor een AI-plaatje
alter table recipes add column if not exists image_credit text check (char_length(image_credit) <= 120);

-- Openbare bucket voor AI-plaatjes; alleen de Edge Function (service role) schrijft erin
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('recept-plaatjes', 'recept-plaatjes', true, 3145728, array['image/webp', 'image/jpeg', 'image/png'])
    on conflict (id) do nothing;
  end if;
end $$;

create or replace function reserve_ai(p_household uuid, p_user uuid, p_kind text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  lim int;
  plan_name text;
  period text;
  used int;
  new_id bigint;
begin
  if p_kind not in ('recipe_photo', 'recipe_url', 'chat', 'recipe_image') then raise exception 'Onbekende soort %', p_kind; end if;

  select case p_kind when 'recipe_url' then p.daily_ai_urls when 'chat' then p.daily_ai_chats
                     when 'recipe_image' then p.daily_ai_images else p.daily_ai_photos end,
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
      used, case p_kind when 'recipe_url' then 'AI-links' when 'chat' then 'chatberichten'
                        when 'recipe_image' then 'AI-plaatjes' else 'AI-foto''s' end, lim;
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
      count(*) filter (where a.kind = 'chat')         as chats,
      count(*) filter (where a.kind = 'recipe_image') as images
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
    'chat_remaining', case when m.daily_ai_chats is null then null else greatest(0, m.daily_ai_chats - u.chats) end,
    'image_limit', m.daily_ai_images,
    'image_used', u.images,
    'image_remaining', case when m.daily_ai_images is null then null else greatest(0, m.daily_ai_images - u.images) end
  )
  from m cross join u;
$$;
