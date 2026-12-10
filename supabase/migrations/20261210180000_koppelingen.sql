-- Koppelingen: persoonlijke koppelcode waarmee bv. Siri (iPhone-opdracht) iets op de
-- boodschappenlijst van je huishouden zet, zonder in te loggen. Alleen de hash wordt bewaard.

create table if not exists link_tokens (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  household_id  uuid not null references households(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  token_hash    text not null unique,
  lang          text not null default 'brabants' check (lang in ('brabants', 'nl')),
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz,
  uses_day      date,
  uses_count    integer not null default 0
);
alter table link_tokens enable row level security;
drop policy if exists "eigen koppelingen lezen" on link_tokens;
create policy "eigen koppelingen lezen" on link_tokens for select using (user_id = auth.uid());
drop policy if exists "eigen koppelingen intrekken" on link_tokens;
create policy "eigen koppelingen intrekken" on link_tokens for delete using (user_id = auth.uid());
revoke all on link_tokens from anon, authenticated;
grant select (id, name, lang, created_at, last_used_at), delete on link_tokens to authenticated;

-- Nieuwe koppelcode maken; de code zelf wordt maar één keer teruggegeven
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
          encode(digest(v_token, 'sha256'), 'hex'), case when p_lang = 'nl' then 'nl' else 'brabants' end);
  return v_token;
end $$;
revoke all on function create_link_token(text, text) from public, anon;
grant execute on function create_link_token(text, text) to authenticated;

-- Boodschappen toevoegen met een koppelcode (alleen voor de Edge Function "boodschap", met de service role).
-- p_items: [{ "name": "melk", "quantity": 2, "unit": "l" }, ...]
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
revoke all on function link_add_shopping(text, jsonb) from public, anon, authenticated;
grant execute on function link_add_shopping(text, jsonb) to service_role;
