-- Pushmeldingen (Web Push).
-- push_subscriptions: één rij per toestel (browser), gekoppeld aan de inlogsessie. Uitloggen of een verlopen sessie
--   = geen meldingen meer (push_targets controleert auth.sessions).
-- push_prefs: per gebruiker welke soorten uit staan, na hoeveel dagen een herinnering, en wanneer laatst actief.
-- push_queue: wat er gebeurde (triggers). Elke minuut kijkt pg_cron of er iets klaarstaat en roept dan de
--   Edge Function 'meldingen' aan (pg_net). Gebeurtenissen van dezelfde persoon worden 90 seconden gebundeld,
--   zodat vijf boodschappen één melding worden.
-- Eén keer per dag (14:00 UTC) de herinneringen en "vandaag op het menu".

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table if not exists push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  endpoint   text not null unique check (endpoint like 'https://%' and char_length(endpoint) < 1000),
  p256dh     text not null check (char_length(p256dh) < 200),
  auth       text not null check (char_length(auth) < 100),
  session_id uuid,
  lang       text not null default 'brabants' check (lang in ('brabants', 'zeeuws', 'nl')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on push_subscriptions (user_id);
alter table push_subscriptions enable row level security;

create table if not exists push_prefs (
  user_id           uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  off               text[] not null default '{}'
                    check (off <@ array['recept', 'boodschappen', 'afgevinkt', 'weekmenu', 'huisgenoot', 'vandaag', 'herinnering']),
  herinnering_dagen integer not null default 5 check (herinnering_dagen between 1 and 60),
  last_active_at    timestamptz not null default now(),
  last_reminder_at  timestamptz
);
alter table push_prefs enable row level security;
grant select, insert, update on push_prefs to authenticated;
drop policy if exists "eigen voorkeuren" on push_prefs;
create policy "eigen voorkeuren" on push_prefs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists push_queue (
  id           bigserial primary key,
  household_id uuid not null references households(id) on delete cascade,
  actor        uuid,
  kind         text not null,
  ref          uuid,
  text         text,
  extra        jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists push_queue_created on push_queue (created_at);
alter table push_queue enable row level security;

-- Adres van de Edge Function en het geheim waarmee pg_cron zich meldt. Alleen voor de database zelf.
create table if not exists push_config (
  id     boolean primary key default true check (id),
  url    text,
  secret text not null default encode(gen_random_bytes(32), 'hex')
);
insert into push_config (id) values (true) on conflict do nothing;
alter table push_config enable row level security;
revoke all on push_config, push_queue, push_subscriptions from anon, authenticated;
grant select, insert, update, delete on push_config, push_queue, push_subscriptions, push_prefs to service_role;

-- ---------------------------------------------------------------
-- Gebeurtenissen vastleggen
-- ---------------------------------------------------------------
create or replace function push_actor() returns uuid
language sql stable as $$
  select coalesce(auth.uid(), nullif(current_setting('recepkes.actor', true), '')::uuid);
$$;

create or replace function push_enqueue(p_household uuid, p_actor uuid, p_kind text, p_ref uuid, p_text text, p_extra jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- Alleen als er in dit huishouden iemand anders meldingen aan heeft staan
  if exists (select 1 from push_subscriptions s join household_members m on m.user_id = s.user_id
              where m.household_id = p_household and m.user_id is distinct from p_actor) then
    insert into push_queue (household_id, actor, kind, ref, text, extra)
    values (p_household, p_actor, p_kind, p_ref, left(p_text, 120), p_extra);
  end if;
end $$;
revoke all on function push_enqueue(uuid, uuid, text, uuid, text, jsonb) from public, anon, authenticated;

create or replace function push_trg_recipe() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform push_enqueue(new.household_id, coalesce(push_actor(), new.created_by), 'recept', new.id, new.title);
  return null;
end $$;

create or replace function push_trg_shopping() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform push_enqueue(new.household_id, push_actor(), 'boodschappen', new.id, new.name);
  elsif new.checked and not old.checked then
    perform push_enqueue(new.household_id, push_actor(), 'afgevinkt', new.id, new.name);
  end if;
  return null;
end $$;

create or replace function push_trg_meal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform push_enqueue(new.household_id, push_actor(), 'weekmenu', new.recipe_id,
                       (select title from recipes where id = new.recipe_id), jsonb_build_object('day', new.day));
  return null;
end $$;

create or replace function push_trg_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform push_enqueue(new.household_id, new.user_id, 'huisgenoot', new.user_id, new.display_name);
  return null;
end $$;

drop trigger if exists push_recipe on recipes;
create trigger push_recipe after insert on recipes for each row execute function push_trg_recipe();
drop trigger if exists push_shopping on shopping_items;
create trigger push_shopping after insert or update of checked on shopping_items for each row execute function push_trg_shopping();
drop trigger if exists push_meal on meal_plan;
create trigger push_meal after insert on meal_plan for each row execute function push_trg_meal();
drop trigger if exists push_member on household_members;
create trigger push_member after insert on household_members for each row execute function push_trg_member();

-- ---------------------------------------------------------------
-- Voor de app
-- ---------------------------------------------------------------
create or replace function push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_lang text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd'; end if;
  insert into push_subscriptions (user_id, endpoint, p256dh, auth, session_id, lang)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, nullif(auth.jwt()->>'session_id', '')::uuid,
          case when p_lang in ('zeeuws', 'nl') then p_lang else 'brabants' end)
  on conflict (endpoint) do update
     set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
         session_id = excluded.session_id, lang = excluded.lang, updated_at = now();
  insert into push_prefs (user_id) values (auth.uid()) on conflict do nothing;
end $$;

-- Ook zonder sessie (verlopen): wie het adres van het toestel kent, mag het afmelden.
create or replace function push_unsubscribe(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint;
$$;

-- Laatst actief (voor de herinnering als je een tijdje niet geweest bent)
create or replace function push_seen()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into push_prefs (user_id, last_active_at) values (auth.uid(), now())
  on conflict (user_id) do update set last_active_at = now();
end $$;

revoke all on function push_subscribe(text, text, text, text), push_unsubscribe(text), push_seen() from public, anon;
grant execute on function push_subscribe(text, text, text, text), push_seen() to authenticated;
grant execute on function push_unsubscribe(text) to anon, authenticated;

-- ---------------------------------------------------------------
-- Voor de Edge Function 'meldingen' (service_role)
-- ---------------------------------------------------------------
create or replace function push_set_url(p_url text) returns void
language sql security definer set search_path = public as $$
  update push_config set url = p_url where url is distinct from p_url;
$$;

create or replace function push_secret() returns text
language sql stable security definer set search_path = public as $$
  select secret from push_config;
$$;

-- Gebundelde gebeurtenissen die klaar zijn om te versturen (en meteen uit de wachtrij).
create or replace function push_claim()
returns table (household_id uuid, actor uuid, kind text, actor_name text, household_name text, items jsonb)
language sql security definer set search_path = public as $$
  with ready as (
    select q.household_id, q.actor, q.kind from push_queue q
     group by 1, 2, 3
    having max(q.created_at) < now() - interval '90 seconds' or min(q.created_at) < now() - interval '10 minutes'
  ), del as (
    delete from push_queue q using ready r
     where q.household_id = r.household_id and q.actor is not distinct from r.actor and q.kind = r.kind
    returning q.*
  )
  select d.household_id, d.actor, d.kind,
         (select m.display_name from household_members m where m.user_id = d.actor),
         (select h.name from households h where h.id = d.household_id),
         jsonb_agg(jsonb_build_object('ref', d.ref, 'text', d.text, 'extra', d.extra) order by d.created_at)
    from del d group by 1, 2, 3;
$$;

-- Toestellen die deze melding moeten krijgen: huisgenoten (niet wie het deed), soort staat aan, nog ingelogd.
create or replace function push_targets(p_household uuid, p_actor uuid, p_kind text)
returns table (id uuid, user_id uuid, endpoint text, p256dh text, auth text, lang text)
language sql stable security definer set search_path = public, auth as $$
  select s.id, s.user_id, s.endpoint, s.p256dh, s.auth, s.lang
    from push_subscriptions s
    join household_members m on m.user_id = s.user_id and m.household_id = p_household
    left join push_prefs p on p.user_id = s.user_id
   where s.user_id is distinct from p_actor
     and not (p_kind = any (coalesce(p.off, '{}')))
     and (s.session_id is null or exists (
           select 1 from auth.sessions a
            where a.id = s.session_id and a.user_id = s.user_id and (a.not_after is null or a.not_after > now())));
$$;

-- Herinneringen: wie al herinnering_dagen niet in de app was (één keer per keer dat je wegblijft).
create or replace function push_claim_reminders()
returns table (user_id uuid, household_id uuid, suggestion text)
language sql security definer set search_path = public as $$
  with due as (
    update push_prefs p set last_reminder_at = now()
     where p.last_active_at < now() - make_interval(days => p.herinnering_dagen)
       and (p.last_reminder_at is null or p.last_reminder_at < p.last_active_at)
       and not ('herinnering' = any (p.off))
       and exists (select 1 from push_subscriptions s where s.user_id = p.user_id)
    returning p.user_id
  )
  select d.user_id, m.household_id,
         (select r.title from recipes r
           where r.household_id = m.household_id
             and not exists (select 1 from meal_plan mp where mp.recipe_id = r.id and mp.day > current_date - 21)
           order by random() limit 1)
    from due d join household_members m on m.user_id = d.user_id;
$$;

-- Wat er vandaag (Nederlandse tijd) op het weekmenu staat, per huishouden
create or replace function push_today()
returns table (household_id uuid, titles text[])
language sql stable security definer set search_path = public as $$
  select mp.household_id, array_agg(r.title order by mp.created_at)
    from meal_plan mp join recipes r on r.id = mp.recipe_id
   where mp.day = (now() at time zone 'Europe/Amsterdam')::date
   group by 1;
$$;

create or replace function push_forget(p_ids uuid[]) returns void
language sql security definer set search_path = public as $$
  delete from push_subscriptions where id = any (p_ids);
$$;

revoke all on function push_set_url(text), push_secret(), push_claim(), push_targets(uuid, uuid, text),
  push_claim_reminders(), push_today(), push_forget(uuid[]) from public, anon, authenticated;
grant execute on function push_set_url(text), push_secret(), push_claim(), push_targets(uuid, uuid, text),
  push_claim_reminders(), push_today(), push_forget(uuid[]) to service_role;

-- ---------------------------------------------------------------
-- Inplannen (pg_cron) en de Edge Function aanroepen (pg_net)
-- ---------------------------------------------------------------
create or replace function push_call(p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare c push_config;
begin
  select * into c from push_config;
  if c.url is null then return; end if;
  perform net.http_post(
    url := c.url,
    body := jsonb_build_object('action', p_action),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-recepkes-geheim', c.secret),
    timeout_milliseconds := 30000);
end $$;

create or replace function push_tick() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from push_queue where created_at < now() - interval '1 day';
  if exists (select 1 from push_queue q group by q.household_id, q.actor, q.kind
              having max(q.created_at) < now() - interval '90 seconds' or min(q.created_at) < now() - interval '10 minutes') then
    perform push_call('wachtrij');
  end if;
end $$;

create or replace function push_daily_tick() returns void
language sql security definer set search_path = public as $$
  select push_call('dagelijks');
$$;

revoke all on function push_call(text), push_tick(), push_daily_tick(), push_actor(),
  push_trg_recipe(), push_trg_shopping(), push_trg_meal(), push_trg_member() from public, anon, authenticated;

select cron.schedule('recepkes-meldingen', '* * * * *', 'select public.push_tick()');
select cron.schedule('recepkes-dagelijks', '0 14 * * *', 'select public.push_daily_tick()');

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
  -- Wie het deed, voor de pushmeldingen (die gaan dan niet naar jezelf)
  perform set_config('recepkes.actor', v_tok.user_id::text, true);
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
