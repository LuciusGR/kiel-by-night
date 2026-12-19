-- Kiel by Night 1.48.0: Charaktere ohne zugeordnete Person sind nur für den Storyteller lesbar.
-- Bisher sah jedes Mitglied jeden freigegebenen, sichtbaren Charakter, auch ohne Besitzer. Jetzt gilt:
--   Besitzer: den eigenen immer. Storyteller: alles außer fremden Entwürfen (auch Charaktere ohne Besitzer).
--   Alle anderen: nur freigegebene, sichtbare Charaktere, die einer Person zugeordnet sind (owner_id nicht null).
-- Schreibrechte bleiben unverändert.
drop policy characters_select on public.characters;
create policy characters_select on public.characters
  for select to authenticated
  using (
    (select public.is_member())
    and (
      owner_id = (select auth.uid())
      or ((select public.is_st()) and status <> 'draft')
      or (status = 'approved' and visible and owner_id is not null)
    )
  );
