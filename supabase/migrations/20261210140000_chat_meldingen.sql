-- Recepkes – meldingen uit de chat ("hier kwam ik niet uit") en lessen voor Chef(ke).
-- Meldingen: door Chef zelf (bron 'ai') of door de gebruiker (bron 'gebruiker'). Alleen beheerders lezen ze.
-- Lessen: korte instructies die de beheerder toevoegt; de chat stuurt de actieve lessen mee naar de AI.

create table if not exists chat_reports (
  id           bigint generated always as identity primary key,
  household_id uuid references households(id) on delete cascade,
  user_id      uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  source       text not null check (source in ('ai', 'gebruiker')),
  reason       text,
  messages     jsonb not null default '[]',
  status       text not null default 'open' check (status in ('open', 'afgehandeld')),
  admin_note   text
);
create index if not exists chat_reports_status on chat_reports (status, created_at desc);

create table if not exists chef_lessons (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  text       text not null check (char_length(text) between 1 and 500),
  active     boolean not null default true
);

alter table chat_reports enable row level security;
alter table chef_lessons enable row level security;
drop policy if exists "beheerders lezen meldingen" on chat_reports;
create policy "beheerders lezen meldingen" on chat_reports for select using (is_admin());
drop policy if exists "beheerders wijzigen meldingen" on chat_reports;
create policy "beheerders wijzigen meldingen" on chat_reports for update using (is_admin()) with check (is_admin());
drop policy if exists "beheerders verwijderen meldingen" on chat_reports;
create policy "beheerders verwijderen meldingen" on chat_reports for delete using (is_admin());
drop policy if exists "beheerders beheren lessen" on chef_lessons;
create policy "beheerders beheren lessen" on chef_lessons for all using (is_admin()) with check (is_admin());
grant select, update, delete on chat_reports to authenticated;
grant select, insert, update, delete on chef_lessons to authenticated;

-- Melden door de gebruiker: alleen voor het eigen huishouden, met een beperkte hoeveelheid tekst
create or replace function report_chat(p_messages jsonb, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  h uuid;
  recent int;
begin
  select household_id into h from household_members where user_id = auth.uid();
  if h is null then raise exception 'Je hoort nog niet bij een huishouden'; end if;
  if jsonb_typeof(p_messages) <> 'array' or length(p_messages::text) > 20000 then raise exception 'Melding te groot'; end if;
  select count(*) into recent from chat_reports where user_id = auth.uid() and created_at > now() - interval '1 day';
  if recent >= 20 then raise exception 'Je hebt vandaag al genoeg gemeld, dank je wel!'; end if;
  insert into chat_reports (household_id, user_id, source, reason, messages)
  values (h, auth.uid(), 'gebruiker', left(p_reason, 1000), p_messages);
end $$;
revoke all on function report_chat(jsonb, text) from public, anon;
grant execute on function report_chat(jsonb, text) to authenticated;
