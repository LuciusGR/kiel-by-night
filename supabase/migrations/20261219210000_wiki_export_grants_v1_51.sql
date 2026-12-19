-- Kiel by Night · Rechte für die Edge Function wiki-export (v1.51)
-- Die Function liest das Wiki für den Abzug ins Brain. Genau das, nichts mehr: nur SELECT, nur diese zwei Tabellen.
grant select on public.wiki_categories, public.wiki_pages to service_role;

-- Kennzeichen „kanonisch“ je Wiki-Seite (v1.51): Seiten der Website sind nicht durchgehend kanonisch.
-- Neue und bestehende Spielerseiten gelten als nicht kanonisch; die aus dem Brain befüllten Regelseiten (ohne Ersteller) als kanonisch.
-- Setzen darf es nur der ST (der Spieler sieht das Kennzeichen in der Oberfläche nicht).
alter table public.wiki_pages add column kanonisch boolean not null default false;
update public.wiki_pages set kanonisch = true where created_by is null;

create or replace function public.wiki_pages_guard_visibility()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT' and (new.st_only or new.kanonisch)) or (tg_op = 'UPDATE' and (new.st_only is distinct from old.st_only or new.kanonisch is distinct from old.kanonisch)) then
    if not public.is_st() then
      raise exception 'Nur der ST kann Sichtbarkeit und Kanon-Kennzeichen einer Wiki-Seite ändern.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
