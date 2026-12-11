-- Rollback van 20261211120000_zeeuws.sql: Zeeuws-Vlaamse koppelcodes worden Brabants
update link_tokens set lang = 'brabants' where lang = 'zeeuws';
alter table link_tokens drop constraint if exists link_tokens_lang_check;
alter table link_tokens add constraint link_tokens_lang_check check (lang in ('brabants', 'nl'));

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
