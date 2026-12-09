-- Chef Vijverweg – AI-fotoherkenning: abonnementen en daglimiet
-- Wordt automatisch uitgevoerd door GitHub Actions (zie README). Alleen deze map bepaalt de database.

-- ---------------------------------------------------------------
-- Abonnementen. Later uit te breiden met betaalde varianten (prijs, betaal-id's).
-- daily_ai_photos = null betekent onbeperkt.
-- ---------------------------------------------------------------
create table if not exists plans (
  id              text primary key,
  name            text not null,
  daily_ai_photos int,
  price_cents     int,           -- voor later (abonnementsmodel)
  created_at      timestamptz not null default now()
);

insert into plans (id, name, daily_ai_photos, price_cents) values
  ('gratis',    'Gratis',    5,    0),
  ('onbeperkt', 'Onbeperkt', null, null)
on conflict (id) do update set name = excluded.name, daily_ai_photos = excluded.daily_ai_photos;

alter table households add column if not exists plan text not null default 'gratis' references plans(id);
alter table households add column if not exists plan_until timestamptz; -- voor later: einddatum betaald abonnement

-- Leden mogen alleen de naam van hun huishouden wijzigen, niet het abonnement
revoke update on households from authenticated;
grant update (name) on households to authenticated;

alter table plans enable row level security;
drop policy if exists "iedereen leest abonnementen" on plans;
create policy "iedereen leest abonnementen" on plans for select using (true);
grant select on plans to anon, authenticated;

-- ---------------------------------------------------------------
-- Verbruik: één rij per AI-foto-aanvraag
-- ---------------------------------------------------------------
create table if not exists ai_usage (
  id            bigserial primary key,
  household_id  uuid not null references households(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete set null,
  kind          text not null default 'recipe_photo',
  model         text,
  input_tokens  int,
  output_tokens int,
  created_at    timestamptz not null default now()
);
create index if not exists ai_usage_household_day on ai_usage (household_id, created_at);

alter table ai_usage enable row level security;
drop policy if exists "leden zien verbruik" on ai_usage;
create policy "leden zien verbruik" on ai_usage for select using (is_member(household_id));
grant select on ai_usage to authenticated;
-- Schrijven gebeurt alleen door de Edge Function (service role), zodat niemand zijn teller kan terugzetten.

-- Begin van 'vandaag' in Nederlandse tijd
create or replace function ai_day_start() returns timestamptz
language sql stable as $$
  select (date_trunc('day', now() at time zone 'Europe/Amsterdam')) at time zone 'Europe/Amsterdam';
$$;

-- Plek reserveren binnen de daglimiet (alleen voor de Edge Function)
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

-- Hoeveel AI-foto's heeft mijn huishouden vandaag nog? (voor de app)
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
