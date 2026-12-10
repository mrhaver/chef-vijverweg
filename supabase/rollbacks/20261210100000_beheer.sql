-- Rollback van 20261210100000_beheer: beheerfuncties en -tabellen weghalen.
-- Ingrediënten en boodschappen houden hun (eventueel hernoemde) categorie- en eenheidsnamen.
drop function if exists admin_set_plan(uuid, text);
drop function if exists admin_households();
drop function if exists admin_reorder(text, text[]);
drop function if exists admin_rename_unit(text, text);
drop function if exists admin_delete_category(text, text);
drop function if exists admin_rename_category(text, text);
drop function if exists assert_admin();
drop table if exists units;
drop table if exists categories;
drop function if exists is_admin();
drop table if exists app_admins;
