-- Rollback van 20261210160000_abonnementen: terug naar Gratis/Onbeperkt.
insert into plans (id, name, daily_ai_photos, daily_ai_urls, daily_ai_chats, price_cents) values
  ('gratis',    'Gratis',    5,    20,   25,   0),
  ('onbeperkt', 'Onbeperkt', null, null, null, null)
on conflict (id) do nothing;
update households set plan = 'gratis' where plan in ('afwasser', 'hulpkok');
update households set plan = 'onbeperkt' where plan = 'chef';
alter table households alter column plan set default 'gratis';
delete from plans where id in ('afwasser', 'hulpkok', 'chef');
alter table plans drop column if exists description;
alter table plans drop column if exists position;

create or replace function reserve_ai(p_household uuid, p_user uuid, p_kind text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  lim int;
  used int;
  new_id bigint;
begin
  if p_kind not in ('recipe_photo', 'recipe_url', 'chat') then raise exception 'Onbekende soort %', p_kind; end if;
  select case p_kind when 'recipe_url' then p.daily_ai_urls when 'chat' then p.daily_ai_chats else p.daily_ai_photos end into lim
  from households h join plans p on p.id = h.plan
  where h.id = p_household
  for update of h;
  if not found then raise exception 'Huishouden niet gevonden'; end if;
  select count(*) into used from ai_usage
  where household_id = p_household and kind = p_kind and created_at >= ai_day_start();
  if lim is not null and used >= lim then
    raise exception 'DAGLIMIET: Je hebt vandaag al % % gebruikt (limiet %).',
      used, case p_kind when 'recipe_url' then 'AI-links' when 'chat' then 'chatberichten' else 'AI-foto''s' end, lim;
  end if;
  insert into ai_usage (household_id, user_id, kind) values (p_household, p_user, p_kind) returning id into new_id;
  return new_id;
end $$;
