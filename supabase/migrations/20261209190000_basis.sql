-- Chef Vijverweg – databaseschema voor Supabase
-- Wordt automatisch uitgevoerd door GitHub Actions (zie README). Alleen deze map bepaalt de database.
-- Het script is veilig om opnieuw te draaien op een lege database.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------
-- Huishoudens en leden
-- ---------------------------------------------------------------
create table if not exists households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  invite_code text not null unique default upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 8)),
  created_at  timestamptz not null default now()
);

create table if not exists household_members (
  household_id uuid not null references households(id) on delete cascade,
  user_id      uuid not null unique references auth.users(id) on delete cascade, -- één huishouden per gebruiker
  display_name text,
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- Hulpfunctie voor de beveiligingsregels (security definer voorkomt recursie in RLS)
create or replace function is_member(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from household_members where household_id = h and user_id = auth.uid());
$$;

-- ---------------------------------------------------------------
-- Ingrediënten (vaste lijst per huishouden)
-- ---------------------------------------------------------------
create table if not exists ingredients (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name         text not null,
  category     text not null default 'Overig',
  default_unit text,
  created_at   timestamptz not null default now()
);
create unique index if not exists ingredients_household_name on ingredients (household_id, lower(name));

-- ---------------------------------------------------------------
-- Recepten
-- ---------------------------------------------------------------
create table if not exists recipes (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  title        text not null,
  description  text,
  servings     int  not null default 4 check (servings > 0),
  prep_minutes int,
  steps        text[] not null default '{}',
  tags         text[] not null default '{}',
  source       text,          -- bv. "Boek: Jamie's 30 minuten, p. 42" of een URL
  image_url    text,
  share_token  text unique,   -- gevuld = recept is deelbaar via link
  created_by   uuid default auth.uid() references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists recipe_ingredients (
  id            uuid primary key default gen_random_uuid(),
  recipe_id     uuid not null references recipes(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete restrict,
  quantity      numeric,
  unit          text,
  note          text,          -- bv. "fijngesneden"
  position      int not null default 0
);
create index if not exists recipe_ingredients_recipe on recipe_ingredients (recipe_id);
create index if not exists recipe_ingredients_ingredient on recipe_ingredients (ingredient_id);

-- ---------------------------------------------------------------
-- Boodschappenlijst en weekmenu
-- ---------------------------------------------------------------
create table if not exists shopping_items (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references households(id) on delete cascade,
  ingredient_id uuid references ingredients(id) on delete set null,
  name          text not null,
  category      text not null default 'Overig',
  quantity      numeric,
  unit          text,
  checked       boolean not null default false,
  created_at    timestamptz not null default now()
);

create table if not exists meal_plan (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  day          date not null,
  recipe_id    uuid not null references recipes(id) on delete cascade,
  servings     int not null default 4,
  created_at   timestamptz not null default now()
);
create index if not exists meal_plan_day on meal_plan (household_id, day);

-- ---------------------------------------------------------------
-- Rechten voor de app. Nieuwe Supabase-projecten geven die niet meer automatisch;
-- welke rijen iemand ziet wordt hieronder door Row Level Security bepaald.
-- ---------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  households, household_members, ingredients, recipes, recipe_ingredients, shopping_items, meal_plan
  to authenticated;

-- ---------------------------------------------------------------
-- Beveiliging (Row Level Security): alleen leden zien hun huishouden
-- ---------------------------------------------------------------
alter table households         enable row level security;
alter table household_members  enable row level security;
alter table ingredients        enable row level security;
alter table recipes            enable row level security;
alter table recipe_ingredients enable row level security;
alter table shopping_items     enable row level security;
alter table meal_plan          enable row level security;

drop policy if exists "leden lezen huishouden" on households;
create policy "leden lezen huishouden" on households for select using (is_member(id));
drop policy if exists "leden wijzigen huishouden" on households;
create policy "leden wijzigen huishouden" on households for update using (is_member(id));

drop policy if exists "leden zien medeleden" on household_members;
create policy "leden zien medeleden" on household_members for select using (is_member(household_id));
drop policy if exists "eigen naam wijzigen" on household_members;
create policy "eigen naam wijzigen" on household_members for update using (user_id = auth.uid());
drop policy if exists "zelf vertrekken" on household_members;
create policy "zelf vertrekken" on household_members for delete using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['ingredients', 'recipes', 'shopping_items', 'meal_plan'] loop
    execute format('drop policy if exists "huishouden" on %I', t);
    execute format('create policy "huishouden" on %I for all using (is_member(household_id)) with check (is_member(household_id))', t);
  end loop;
end $$;

drop policy if exists "via recept" on recipe_ingredients;
create policy "via recept" on recipe_ingredients for all
  using (exists (select 1 from recipes r where r.id = recipe_id and is_member(r.household_id)))
  with check (exists (select 1 from recipes r where r.id = recipe_id and is_member(r.household_id)));

-- ---------------------------------------------------------------
-- Functies (aangeroepen vanuit de app)
-- ---------------------------------------------------------------

-- Nieuw huishouden aanmaken; de maker wordt meteen lid.
create or replace function create_household(p_name text, p_display_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'Niet ingelogd'; end if;
  insert into households (name) values (p_name) returning id into h;
  insert into household_members (household_id, user_id, display_name) values (h, auth.uid(), p_display_name);
  return h;
end $$;

-- Aansluiten bij een bestaand huishouden met de uitnodigingscode.
create or replace function join_household(p_code text, p_display_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'Niet ingelogd'; end if;
  select id into h from households where invite_code = upper(trim(p_code));
  if h is null then raise exception 'Onbekende uitnodigingscode'; end if;
  insert into household_members (household_id, user_id, display_name) values (h, auth.uid(), p_display_name);
  return h;
end $$;

-- Gedeeld recept ophalen via link (werkt ook zonder account).
create or replace function get_shared_recipe(p_token text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'title', r.title, 'description', r.description, 'servings', r.servings,
    'prep_minutes', r.prep_minutes, 'steps', r.steps, 'tags', r.tags,
    'source', r.source, 'image_url', r.image_url,
    'ingredients', coalesce((
      select json_agg(json_build_object(
        'name', i.name, 'category', i.category, 'quantity', ri.quantity, 'unit', ri.unit, 'note', ri.note
      ) order by ri.position)
      from recipe_ingredients ri join ingredients i on i.id = ri.ingredient_id
      where ri.recipe_id = r.id), '[]'::json)
  )
  from recipes r where r.share_token = p_token and p_token is not null;
$$;

-- Gedeeld recept kopiëren naar je eigen huishouden. Ingrediënten worden op naam gekoppeld of aangemaakt.
create or replace function import_shared_recipe(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  src recipes;
  h uuid;
  new_id uuid;
  ing record;
  ing_id uuid;
begin
  select household_id into h from household_members where user_id = auth.uid();
  if h is null then raise exception 'Je bent nog geen lid van een huishouden'; end if;
  select * into src from recipes where share_token = p_token and p_token is not null;
  if src.id is null then raise exception 'Recept niet gevonden'; end if;

  insert into recipes (household_id, title, description, servings, prep_minutes, steps, tags, source, image_url)
  values (h, src.title, src.description, src.servings, src.prep_minutes, src.steps, src.tags,
          coalesce(src.source, 'Gedeeld recept'), src.image_url)
  returning id into new_id;

  for ing in
    select i.name, i.category, i.default_unit, ri.quantity, ri.unit, ri.note, ri.position
    from recipe_ingredients ri join ingredients i on i.id = ri.ingredient_id
    where ri.recipe_id = src.id
  loop
    select id into ing_id from ingredients where household_id = h and lower(name) = lower(ing.name);
    if ing_id is null then
      insert into ingredients (household_id, name, category, default_unit)
      values (h, ing.name, ing.category, ing.default_unit) returning id into ing_id;
    end if;
    insert into recipe_ingredients (recipe_id, ingredient_id, quantity, unit, note, position)
    values (new_id, ing_id, ing.quantity, ing.unit, ing.note, ing.position);
  end loop;
  return new_id;
end $$;

revoke all on function create_household(text, text)  from public, anon;
revoke all on function join_household(text, text)    from public, anon;
revoke all on function import_shared_recipe(text)    from public, anon;
grant execute on function create_household(text, text) to authenticated;
grant execute on function join_household(text, text)   to authenticated;
grant execute on function import_shared_recipe(text)   to authenticated;
grant execute on function get_shared_recipe(text)      to anon, authenticated;

-- Live bijwerken (boodschappenlijst en weekmenu verversen op alle telefoons)
do $$
begin
  alter publication supabase_realtime add table shopping_items;
exception when others then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table meal_plan;
exception when others then null;
end $$;
