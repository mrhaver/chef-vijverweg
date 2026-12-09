-- Terugdraaien van 20261209205900_ai_fotos (AI-fotoherkenning, abonnementen en daglimiet).
-- Let op: draai eerst de rollback van 20261209211800_ai_links, die bouwt hierop voort.
-- Verwijdert het verbruik en de abonnementen (ook "onbeperkt" van je huishouden).

drop function if exists ai_quota();
drop function if exists reserve_ai(uuid, uuid, text);
drop function if exists reserve_ai_photo(uuid, uuid);
drop function if exists ai_day_start();
drop table if exists ai_usage;

alter table households drop column if exists plan_until;
alter table households drop column if exists plan;
drop table if exists plans;

-- Leden mogen hun huishouden weer volledig wijzigen (zoals in de basis)
grant update on households to authenticated;
