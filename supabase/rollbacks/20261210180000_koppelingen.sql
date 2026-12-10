-- Rollback van 20261210180000_koppelingen.sql
drop function if exists link_add_shopping(text, jsonb);
drop function if exists create_link_token(text, text);
drop table if exists link_tokens;
