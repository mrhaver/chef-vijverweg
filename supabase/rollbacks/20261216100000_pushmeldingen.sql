-- Terugdraaien: pushmeldingen weg, link_add_shopping zonder 'recepkes.actor'.
select cron.unschedule('recepkes-meldingen');
select cron.unschedule('recepkes-dagelijks');
drop trigger if exists push_recipe on recipes;
drop trigger if exists push_shopping on shopping_items;
drop trigger if exists push_meal on meal_plan;
drop trigger if exists push_member on household_members;
drop function if exists push_daily_tick(), push_tick(), push_call(text), push_forget(uuid[]), push_today(),
  push_claim_reminders(), push_targets(uuid, uuid, text), push_claim(), push_secret(), push_set_url(text),
  push_seen(), push_unsubscribe(text), push_subscribe(text, text, text, text),
  push_trg_member(), push_trg_meal(), push_trg_shopping(), push_trg_recipe(),
  push_enqueue(uuid, uuid, text, uuid, text, jsonb), push_actor();
drop table if exists push_config, push_queue, push_prefs, push_subscriptions;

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
  -- Siri hoort bij het abonnement van het huishouden
  if not exists (select 1 from households h join plans p on p.id = h.plan where h.id = v_tok.household_id and p.siri) then
    return jsonb_build_object('error', 'abonnement', 'lang', v_tok.lang);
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
              coalesce(v_ing.category,
                       (select c.name from categories c where c.name = v_item->>'category'), 'Overig'),
              v_qty, v_unit);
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
