-- Eenmalig: bestaande ingrediënten en boodschappen laten beginnen met een hoofdletter.
-- Nieuwe ingrediënten krijgen dat vanzelf. Veilig om opnieuw te draaien.
update ingredients
set name = case when name ilike 'ij%' then 'IJ' || substr(name, 3) else upper(left(name, 1)) || substr(name, 2) end
where name <> case when name ilike 'ij%' then 'IJ' || substr(name, 3) else upper(left(name, 1)) || substr(name, 2) end;

update shopping_items
set name = case when name ilike 'ij%' then 'IJ' || substr(name, 3) else upper(left(name, 1)) || substr(name, 2) end
where name <> case when name ilike 'ij%' then 'IJ' || substr(name, 3) else upper(left(name, 1)) || substr(name, 2) end;
