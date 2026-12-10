-- Recepkes – Chef(ke): AI-chat. Daglimiet per huishouden, net als foto's en links.

alter table plans add column if not exists daily_ai_chats int;
update plans set daily_ai_chats = 25 where id = 'gratis';
update plans set daily_ai_chats = null where id = 'onbeperkt';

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
