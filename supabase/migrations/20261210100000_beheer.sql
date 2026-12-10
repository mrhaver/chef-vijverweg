-- Recepkes – beheer: systeembrede categorieën en eenheden, en beheerders.
-- Alles wat een beheerder kan, loopt via admin_*-functies die zelf controleren of je beheerder bent.
-- Zo kan het beheer later ook naar een losse beheersite zonder de database te wijzigen.

-- ---------------------------------------------------------------
-- Beheerders
-- ---------------------------------------------------------------
create table if not exists app_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table app_admins enable row level security;
drop policy if exists "eigen beheerrol lezen" on app_admins;
create policy "eigen beheerrol lezen" on app_admins for select using (user_id = auth.uid());
grant select on app_admins to authenticated;

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_admins where user_id = auth.uid());
$$;
grant execute on function is_admin() to authenticated;

-- Eerste beheerder: het eerste lid van het eerste huishouden met het abonnement 'onbeperkt'
-- (dat is het eigen huishouden van de maker). Later toevoegen kan met:
--   insert into app_admins (user_id) select id from auth.users where email = '...';
insert into app_admins (user_id)
select m.user_id
from household_members m join households h on h.id = m.household_id
where h.plan = 'onbeperkt'
order by h.created_at, m.joined_at
limit 1
on conflict do nothing;

-- ---------------------------------------------------------------
-- Categorieën (supermarktafdelingen) en eenheden
-- ---------------------------------------------------------------
create table if not exists categories (
  name     text primary key check (btrim(name) <> ''),
  position int  not null default 0
);
create table if not exists units (
  name     text primary key check (btrim(name) <> ''),
  position int  not null default 0
);

insert into categories (name, position) values
  ('Groente & fruit', 1), ('Vlees & vis', 2), ('Zuivel & eieren', 3), ('Brood & bakkerij', 4), ('Droge waren', 5),
  ('Kruiden & specerijen', 6), ('Conserven & sauzen', 7), ('Diepvries', 8), ('Dranken', 9), ('Overig', 10)
on conflict (name) do nothing;

insert into units (name, position)
select u, i from unnest(array['g', 'kg', 'ml', 'cl', 'dl', 'l', 'el', 'tl', 'snufje', 'scheutje', 'stuk', 'teen', 'blik',
  'pak', 'zak', 'pot', 'fles', 'bos', 'takje', 'plak', 'kopje', 'handvol']) with ordinality as x(u, i)
on conflict (name) do nothing;

alter table categories enable row level security;
alter table units enable row level security;
drop policy if exists "iedereen leest categorieën" on categories;
create policy "iedereen leest categorieën" on categories for select using (true);
drop policy if exists "beheerders wijzigen categorieën" on categories;
create policy "beheerders wijzigen categorieën" on categories for all using (is_admin()) with check (is_admin());
drop policy if exists "iedereen leest eenheden" on units;
create policy "iedereen leest eenheden" on units for select using (true);
drop policy if exists "beheerders wijzigen eenheden" on units;
create policy "beheerders wijzigen eenheden" on units for all using (is_admin()) with check (is_admin());
grant select on categories, units to anon, authenticated;
grant insert, update, delete on categories, units to authenticated;

create or replace function assert_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Alleen voor beheerders' using errcode = '42501'; end if;
end;
$$;

-- Hernoemen werkt door in alle huishoudens (ingrediënten en boodschappenlijsten)
create or replace function admin_rename_category(p_old text, p_new text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin();
  p_new := btrim(p_new);
  if p_new = '' then raise exception 'Naam mag niet leeg zijn'; end if;
  if p_new = p_old then return; end if;
  if exists (select 1 from categories where name = p_new) then raise exception 'Die categorie bestaat al'; end if;
  update categories set name = p_new where name = p_old;
  if not found then raise exception 'Categorie niet gevonden'; end if;
  update ingredients set category = p_new where category = p_old;
  update shopping_items set category = p_new where category = p_old;
end;
$$;

-- Verwijderen: wat in deze categorie zat, gaat naar p_move_to
create or replace function admin_delete_category(p_name text, p_move_to text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin();
  if p_name = p_move_to then raise exception 'Kies een andere categorie om naartoe te verplaatsen'; end if;
  if not exists (select 1 from categories where name = p_move_to) then raise exception 'Categorie niet gevonden'; end if;
  update ingredients set category = p_move_to where category = p_name;
  update shopping_items set category = p_move_to where category = p_name;
  delete from categories where name = p_name;
end;
$$;

create or replace function admin_rename_unit(p_old text, p_new text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin();
  p_new := btrim(p_new);
  if p_new = '' then raise exception 'Naam mag niet leeg zijn'; end if;
  if p_new = p_old then return; end if;
  if exists (select 1 from units where name = p_new) then raise exception 'Die eenheid bestaat al'; end if;
  update units set name = p_new where name = p_old;
  if not found then raise exception 'Eenheid niet gevonden'; end if;
  update ingredients set default_unit = p_new where default_unit = p_old;
  update recipe_ingredients set unit = p_new where unit = p_old;
  update shopping_items set unit = p_new where unit = p_old;
end;
$$;

-- Volgorde opslaan: de namen in de gewenste volgorde
create or replace function admin_reorder(p_table text, p_names text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin();
  if p_table = 'categories' then
    update categories c set position = x.i from unnest(p_names) with ordinality as x(n, i) where c.name = x.n;
  elsif p_table = 'units' then
    update units u set position = x.i from unnest(p_names) with ordinality as x(n, i) where u.name = x.n;
  else
    raise exception 'Onbekende lijst %', p_table;
  end if;
end;
$$;

-- ---------------------------------------------------------------
-- Huishoudens en abonnementen
-- ---------------------------------------------------------------
create or replace function admin_households()
returns table (id uuid, name text, plan text, created_at timestamptz, members bigint, recipes bigint, ai_today bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_admin();
  return query
  select h.id, h.name, h.plan, h.created_at,
    (select count(*) from household_members m where m.household_id = h.id),
    (select count(*) from recipes r where r.household_id = h.id),
    (select count(*) from ai_usage a where a.household_id = h.id and a.created_at >= ai_day_start())
  from households h
  order by h.created_at;
end;
$$;

create or replace function admin_set_plan(p_household uuid, p_plan text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin();
  update households set plan = p_plan where id = p_household;
  if not found then raise exception 'Huishouden niet gevonden'; end if;
end;
$$;

revoke execute on function assert_admin(), admin_rename_category(text, text), admin_delete_category(text, text),
  admin_rename_unit(text, text), admin_reorder(text, text[]), admin_households(), admin_set_plan(uuid, text) from public, anon;
grant execute on function admin_rename_category(text, text), admin_delete_category(text, text),
  admin_rename_unit(text, text), admin_reorder(text, text[]), admin_households(), admin_set_plan(uuid, text) to authenticated;
