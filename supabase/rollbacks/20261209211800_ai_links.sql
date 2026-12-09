-- Terugdraaien van 20261209211800_ai_links (AI-import vanaf een link).
-- Daarna werkt "Van link" niet meer; foto's blijven werken. Het verbruik van links wordt verwijderd.

delete from ai_usage where kind = 'recipe_url';

-- Oude versies van de functies terugzetten (zoals in 20261209205900_ai_fotos)
drop function if exists reserve_ai_photo(uuid, uuid);
create or replace function reserve_ai_photo(p_household uuid, p_user uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  lim int;
  used int;
  new_id bigint;
begin
  -- Rij vergrendelen zodat twee gelijktijdige aanvragen de limiet niet samen overschrijden
  select p.daily_ai_photos into lim
  from households h join plans p on p.id = h.plan
  where h.id = p_household
  for update of h;
  if not found then raise exception 'Huishouden niet gevonden'; end if;

  select count(*) into used from ai_usage where household_id = p_household and created_at >= ai_day_start();
  if lim is not null and used >= lim then
    raise exception 'DAGLIMIET: Je hebt vandaag al % AI-foto''s gebruikt (limiet %).', used, lim;
  end if;

  insert into ai_usage (household_id, user_id) values (p_household, p_user) returning id into new_id;
  return new_id;
end $$;
revoke all on function reserve_ai_photo(uuid, uuid) from public, anon, authenticated;
grant execute on function reserve_ai_photo(uuid, uuid) to service_role;

drop function if exists ai_quota();
create or replace function ai_quota() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'plan', p.id,
    'plan_name', p.name,
    'limit', p.daily_ai_photos,
    'used', (select count(*) from ai_usage u where u.household_id = h.id and u.created_at >= ai_day_start()),
    'remaining', case when p.daily_ai_photos is null then null
                      else greatest(0, p.daily_ai_photos - (select count(*) from ai_usage u where u.household_id = h.id and u.created_at >= ai_day_start())) end
  )
  from household_members m
  join households h on h.id = m.household_id
  join plans p on p.id = h.plan
  where m.user_id = auth.uid();
$$;

revoke all on function ai_quota() from public, anon;
grant execute on function ai_quota() to authenticated;

drop function if exists reserve_ai(uuid, uuid, text);
alter table ai_usage drop column if exists source_url;
alter table plans drop column if exists daily_ai_urls;
