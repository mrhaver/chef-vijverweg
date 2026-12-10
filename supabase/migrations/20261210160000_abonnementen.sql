-- Recepkes – drie abonnementen in plaats van Gratis/Onbeperkt:
--   Afwasser  (gratis): AI-foto's en -links met daglimiet, geen chat
--   Hulpkok:            meer AI-imports en Chef(ke) met daglimiet
--   Chef-kok:           alles onbeperkt
-- Limiet null = onbeperkt, 0 = zit niet in het abonnement.

alter table plans add column if not exists position int not null default 0;
alter table plans add column if not exists description text;

insert into plans (id, name, position, daily_ai_photos, daily_ai_urls, daily_ai_chats, price_cents, description) values
  ('afwasser', 'Afwasser', 1, 5,    20,   0,    0,   'Gratis: recepten, weekmenu en boodschappen, met een paar AI-imports per dag.'),
  ('hulpkok',  'Hulpkok',  2, 20,   50,   25,   299, 'Meer AI-imports en Chef als kookhulp.'),
  ('chef',     'Chef-kok', 3, null, null, null, 499, 'Alles onbeperkt.')
on conflict (id) do update set
  name = excluded.name, position = excluded.position, daily_ai_photos = excluded.daily_ai_photos,
  daily_ai_urls = excluded.daily_ai_urls, daily_ai_chats = excluded.daily_ai_chats, description = excluded.description;

-- Bestaande huishoudens overzetten: Gratis → Afwasser, Onbeperkt → Chef-kok
update households set plan = 'afwasser' where plan = 'gratis';
update households set plan = 'chef' where plan = 'onbeperkt';
alter table households alter column plan set default 'afwasser';
delete from plans where id in ('gratis', 'onbeperkt');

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
