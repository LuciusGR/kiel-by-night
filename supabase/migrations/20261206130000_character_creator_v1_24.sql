-- Kiel by Night · Charakter-Creator v1.24
-- Spieler legen Charaktere selbst an (Entwurf), reichen sie beim Storyteller ein und der gibt sie frei.
-- Erst freigegebene Charaktere erscheinen in der Liste. Der Storyteller kann jeden freigegebenen Charakter
-- mit dem Feld "visible" in der Liste ein- und ausblenden.
-- Die Website 1.24.0 braucht diese Migration (neue Spalten). Bestehende Charaktere bleiben freigegeben und sichtbar.

-- ---------- 1) Neue Spalten ----------
alter table public.characters
  add column status       text        not null default 'approved' check (status in ('draft', 'submitted', 'approved')),
  add column visible      boolean     not null default true,
  add column st_feedback  text        not null default '',
  add column submitted_at timestamptz,
  add column creation     jsonb       not null default '{}'::jsonb;

comment on column public.characters.status is 'draft = in Arbeit (nur Besitzer), submitted = beim Storyteller zur Prüfung, approved = freigegeben';
comment on column public.characters.visible is 'Storyteller-Schalter: false blendet einen freigegebenen Charakter für alle außer Besitzer und Storyteller aus';
comment on column public.characters.creation is 'Eingaben des Creators (Rohdaten der Schritte), aus ihnen wird sheet abgeleitet';

-- Neue Spalten erben die Tabellenrechte (grant ... on public.characters gilt für alle Spalten), die Policies steuern den Rest.

-- ---------- 2) Policies ----------
-- Lesen: Entwürfe sieht nur der Besitzer (auch der Storyteller nicht). Eingereichte und freigegebene Charaktere sieht der
-- Storyteller immer, Besitzer ihren eigenen immer, alle anderen Mitglieder nur freigegebene und nicht ausgeblendete.
drop policy characters_select on public.characters;
create policy characters_select on public.characters
  for select to authenticated
  using (
    (select public.is_member())
    and (
      owner_id = (select auth.uid())
      or ((select public.is_st()) and status <> 'draft')
      or (status = 'approved' and visible)
    )
  );

-- Anlegen: der Storyteller wie bisher beliebig, Mitglieder nur einen eigenen Entwurf
drop policy characters_insert_st on public.characters;
create policy characters_insert on public.characters
  for insert to authenticated
  with check (
    (select public.is_st())
    or ((select public.is_member()) and owner_id = (select auth.uid()) and status = 'draft')
  );

-- Ändern: Besitzer und Storyteller wie bisher (characters_update bleibt). Was ein Spieler an status und visible
-- ändern darf, regelt der Trigger unten.

-- Löschen: der Storyteller wie bisher, Spieler nur eigene Entwürfe
drop policy characters_delete_st on public.characters;
create policy characters_delete on public.characters
  for delete to authenticated
  using ((select public.is_st()) or (owner_id = (select auth.uid()) and status = 'draft'));

-- ---------- 3) Schutz der Statuswechsel ----------
create or replace function public.characters_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Skripte ohne Anmeldung (service_role, SQL-Editor) und der Storyteller dürfen alles
  if auth.uid() is null or public.is_st() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.visible := true;
    new.st_feedback := '';
    new.submitted_at := null;
    return new;
  end if;

  if new.owner_id is distinct from old.owner_id then
    raise exception 'Nur der Storyteller ändert, wem ein Charakter gehört.' using errcode = '42501';
  end if;
  if new.visible is distinct from old.visible then
    raise exception 'Nur der Storyteller blendet Charaktere ein oder aus.' using errcode = '42501';
  end if;
  if new.st_feedback is distinct from old.st_feedback or new.submitted_at is distinct from old.submitted_at then
    raise exception 'Rückmeldung und Einreichdatum setzt der Storyteller.' using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    if old.status = 'draft' and new.status = 'submitted' then
      new.submitted_at := now();
    elsif old.status = 'submitted' and new.status = 'draft' then
      null; -- zurückziehen
    else
      raise exception 'Diesen Statuswechsel nimmt nur der Storyteller vor.' using errcode = '42501';
    end if;
  elsif old.status = 'submitted'
        and (new.name is distinct from old.name or new.clan is distinct from old.clan
             or new.sheet is distinct from old.sheet or new.creation is distinct from old.creation) then
    raise exception 'Der Charakter liegt beim Storyteller zur Prüfung. Zuerst zurückziehen, dann bearbeiten.' using errcode = '42501';
  end if;

  return new;
end;
$$;
revoke execute on function public.characters_guard() from public, anon, authenticated;
create trigger characters_guard before insert or update on public.characters
  for each row execute function public.characters_guard();

-- ---------- 4) Zurückgeben an den Spieler ----------
-- Ein zurückgegebener Entwurf ist für den Storyteller unsichtbar (Entwürfe sieht nur der Besitzer). Ein normales UPDATE
-- scheitert deshalb an der Leserichtlinie (die neue Zeile müsste für den Storyteller sichtbar sein). Darum eine Funktion.
create or replace function public.return_character(p_id uuid, p_feedback text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_st() then
    raise exception 'Nur der Storyteller gibt Charaktere zurück.' using errcode = '42501';
  end if;
  if coalesce(btrim(p_feedback), '') = '' then
    raise exception 'Bitte eine Rückmeldung für den Spieler angeben.' using errcode = '22023';
  end if;
  update public.characters
     set status = 'draft', st_feedback = btrim(p_feedback)
   where id = p_id and status = 'submitted';
  if not found then
    raise exception 'Kein eingereichter Charakter mit dieser ID.' using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function public.return_character(uuid, text) from public, anon;
grant execute on function public.return_character(uuid, text) to authenticated;

-- Auswertungen über Status (Liste, Prüfung)
create index characters_status_idx on public.characters(status);
