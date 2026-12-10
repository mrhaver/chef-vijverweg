-- Rollback van 20261210140000_chat_meldingen. Let op: meldingen en lessen gaan verloren.
drop function if exists report_chat(jsonb, text);
drop table if exists chef_lessons;
drop table if exists chat_reports;
