-- Rollback van 20261212100000_afwasser_proefjes.sql: terug naar daglimieten en de oude prijzen
drop trigger if exists recipes_limit on recipes;
drop function if exists check_recipe_limit();

create or replace function reserve_ai(p_household uuid, p_user uuid, p_kind text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  lim int;
  plan_name text;
  used int;
  new_id bigint;
begin
  if p_kind not in ('recipe_photo', 'recipe_url', 'chat') then raise exception 'Onbekende soort %', p_kind; end if;

  select case p_kind when 'recipe_url' then p.daily_ai_urls when 'chat' then p.daily_ai_chats else p.daily_ai_photos end, p.name
  into lim, plan_name
  from households h join plans p on p.id = h.plan
  where h.id = p_household
  for update of h;
  if not found then raise exception 'Huishouden niet gevonden'; end if;

  if lim = 0 then
    raise exception 'GEENTOEGANG: Dit zit niet in het abonnement %.', plan_name;
  end if;

  select count(*) into used from ai_usage
  where household_id = p_household and kind = p_kind and created_at >= ai_day_start();
  if lim is not null and used >= lim then
    raise exception 'DAGLIMIET: Je hebt vandaag al % % gebruikt (limiet %).',
      used, case p_kind when 'recipe_url' then 'AI-links' when 'chat' then 'chatberichten' else 'AI-foto''s' end, lim;
  end if;

  insert into ai_usage (household_id, user_id, kind) values (p_household, p_user, p_kind) returning id into new_id;
  return new_id;
end $$;

create or replace function ai_quota() returns json
language sql stable security definer set search_path = public as $$
  with u as (
    select
      count(*) filter (where kind = 'recipe_photo') as photos,
      count(*) filter (where kind = 'recipe_url')   as urls,
      count(*) filter (where kind = 'chat')         as chats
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
    'url_remaining', case when p.daily_ai_urls is null then null else greatest(0, p.daily_ai_urls - u.urls) end,
    'chat_limit', p.daily_ai_chats,
    'chat_used', u.chats,
    'chat_remaining', case when p.daily_ai_chats is null then null else greatest(0, p.daily_ai_chats - u.chats) end
  )
  from household_members m
  join households h on h.id = m.household_id
  join plans p on p.id = h.plan
  cross join u
  where m.user_id = auth.uid();
$$;

create or replace function create_link_token(p_name text, p_lang text default 'brabants')
returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_household uuid;
  v_token text;
begin
  select household_id into v_household from household_members where user_id = auth.uid();
  if v_household is null then raise exception 'Je hoort nog niet bij een huishouden'; end if;
  if (select count(*) from link_tokens where user_id = auth.uid()) >= 10 then
    raise exception 'Je hebt al 10 koppelcodes. Trek er eerst een in.';
  end if;
  v_token := 'rk_' || encode(gen_random_bytes(24), 'hex');
  insert into link_tokens (user_id, household_id, name, token_hash, lang)
  values (auth.uid(), v_household, left(coalesce(nullif(trim(p_name), ''), 'Koppeling'), 60),
          encode(digest(v_token, 'sha256'), 'hex'),
          case when p_lang in ('nl', 'zeeuws') then p_lang else 'brabants' end);
  return v_token;
end $$;

create or replace function link_add_shopping(p_token text, p_items jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_tok link_tokens;
  v_item jsonb;
  v_name text;
  v_qty numeric;
  v_unit text;
  v_ing ingredients;
  v_existing shopping_items;
  v_added text[] := '{}';
begin
  select * into v_tok from link_tokens where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  if v_tok.id is null then return jsonb_build_object('error', 'ongeldig'); end if;
  -- Hoort de gebruiker nog bij dit huishouden?
  if not exists (select 1 from household_members where user_id = v_tok.user_id and household_id = v_tok.household_id) then
    return jsonb_build_object('error', 'ongeldig', 'lang', v_tok.lang);
  end if;
  -- Hooguit 100 keer per dag per koppelcode
  if v_tok.uses_day = current_date and v_tok.uses_count >= 100 then
    return jsonb_build_object('error', 'limiet', 'lang', v_tok.lang);
  end if;
  update link_tokens
     set last_used_at = now(),
         uses_count = case when uses_day = current_date then uses_count + 1 else 1 end,
         uses_day = current_date
   where id = v_tok.id;

  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) limit 20 loop
    v_name := left(trim(v_item->>'name'), 60);
    continue when v_name is null or v_name = '';
    v_qty := nullif(v_item->>'quantity', '')::numeric;
    v_unit := nullif(trim(v_item->>'unit'), '');
    select * into v_ing from ingredients
     where household_id = v_tok.household_id and lower(name) = lower(v_name) limit 1;
    if v_ing.id is not null then v_name := v_ing.name; end if;
    -- Samenvoegen met een nog niet afgevinkt item van hetzelfde product en dezelfde eenheid
    select * into v_existing from shopping_items s
     where s.household_id = v_tok.household_id and not s.checked
       and (case when v_ing.id is not null then s.ingredient_id = v_ing.id else lower(s.name) = lower(v_name) end)
       and coalesce(s.unit, '') = coalesce(v_unit, '')
     limit 1;
    if v_existing.id is not null and (v_existing.quantity is not null or v_qty is null) then
      if v_existing.quantity is not null and v_qty is not null then
        update shopping_items set quantity = quantity + v_qty where id = v_existing.id;
      end if;
    else
      insert into shopping_items (household_id, ingredient_id, name, category, quantity, unit)
      values (v_tok.household_id, v_ing.id, upper(left(v_name, 1)) || substr(v_name, 2),
              coalesce(v_ing.category, 'Overig'), v_qty, v_unit);
    end if;
    v_added := v_added || (concat_ws(' ', trim(to_char(v_qty, 'FM999990.##')), v_unit, lower(v_name)));
    v_ing := null;
    v_existing := null;
  end loop;

  return jsonb_build_object(
    'added', to_jsonb(v_added),
    'lang', v_tok.lang,
    'household', (select name from households where id = v_tok.household_id));
end $$;

drop function if exists ai_period_start(text);
update plans set daily_ai_photos = 5, daily_ai_urls = 20, daily_ai_chats = 0, price_cents = 0,
  description = 'Gratis: recepten, weekmenu en boodschappen, met een paar AI-imports per dag.' where id = 'afwasser';
update plans set price_cents = 299, description = 'Meer AI-imports en Chef als kookhulp.' where id = 'hulpkok';
update plans set price_cents = 499, description = 'Alles onbeperkt.' where id = 'chef';
alter table plans drop column if exists siri;
alter table plans drop column if exists max_recipes;
alter table plans drop column if exists quota_period;
