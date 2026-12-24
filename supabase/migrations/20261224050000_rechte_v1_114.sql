-- Kiel by Night · Rechte und Prüfungen nachgezogen (v1.114)
-- 1) Verlauf der Wiki-Seiten: Jeder Stand merkt sich, ob er zum Zeitpunkt des Speicherns nur für den ST bestimmt war.
-- 2) Kanon-Kennzeichen: gilt für den Text, den der ST bestätigt hat. Ändert jemand anderes Titel oder Text, ist die Seite wieder unbestätigt.
-- 3) Spielerkarte: is_pc setzt auch beim Anlegen nur der ST (beim Ändern galt das schon).
-- 4) Browserfehler: Den Zeitpunkt setzt die Datenbank.
-- 5) Push: nur Adressen der bekannten Push-Dienste.
-- Es werden keine Daten gelöscht. Policies: weiter gleiche Anzahl.

-- ---------- 1) Verlauf ----------
-- Standard true: Ein Stand ohne Angabe (z. B. aus einer älteren Sicherung) ist im Zweifel nur für den ST.
alter table public.wiki_page_versions add column st_only boolean not null default true;
-- Bestand: Was Spieler geschrieben haben, war für Spieler sichtbar. Alles andere bleibt vorsichtshalber dem ST vorbehalten.
update public.wiki_page_versions v set st_only = false
 where exists (select 1 from public.profiles p where p.id = v.saved_by and p.role = 'player');

create or replace function public.wiki_pages_keep_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.title is distinct from old.title or new.body is distinct from old.body or new.tags is distinct from old.tags then
    insert into public.wiki_page_versions(page_id, title, body, tags, saved_at, saved_by, st_only)
      values (old.id, old.title, old.body, old.tags, old.updated_at, old.updated_by,
              old.st_only or coalesce((select c.st_only from public.wiki_categories c where c.id = old.category_id), true));
    delete from public.wiki_page_versions v
      where v.page_id = old.id
        and v.id not in (select x.id from public.wiki_page_versions x where x.page_id = old.id order by x.saved_at desc, x.id limit 30);
  end if;
  return new;
end;
$$;

drop policy wiki_page_versions_select on public.wiki_page_versions;
create policy wiki_page_versions_select on public.wiki_page_versions
  for select to authenticated
  using ((not st_only or (select public.is_st())) and exists (select 1 from public.wiki_pages p where p.id = page_id));

-- ---------- 2) Kanon-Kennzeichen ----------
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
  if tg_op = 'UPDATE' and new.kanonisch and (new.title is distinct from old.title or new.body is distinct from old.body)
     and auth.uid() is not null and not public.is_st() then
    new.kanonisch := false;
  end if;
  return new;
end;
$$;

-- ---------- 3) Spielerkarte ----------
create or replace function public.player_map_nodes_guard_pc()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if ((tg_op = 'INSERT' and new.is_pc) or (tg_op = 'UPDATE' and new.is_pc is distinct from old.is_pc))
     and auth.uid() is not null and not public.is_st() then
    raise exception 'Nur der Storyteller ändert, ob ein Knoten ein Spielercharakter ist.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger player_map_nodes_guard_pc on public.player_map_nodes;
create trigger player_map_nodes_guard_pc before insert or update on public.player_map_nodes
  for each row execute function public.player_map_nodes_guard_pc();

-- ---------- 4) Browserfehler ----------
create or replace function public.client_errors_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  if (select count(*) from public.client_errors where user_id = new.user_id and created_at > now() - interval '1 hour') >= 60 then
    return null;
  end if;
  if random() < 0.05 then
    delete from public.client_errors where created_at < now() - interval '30 days';
    delete from public.client_errors where id in (select id from public.client_errors order by id desc offset 2000);
  end if;
  return new;
end $$;

-- ---------- 5) Push ----------
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_ua text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'Nur Mitglieder.' using errcode = '42501'; end if;
  -- Chrome, Edge, Opera, Samsung (Google/Microsoft), Firefox (Mozilla), Safari (Apple)
  if p_endpoint is null or p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/' then
    raise exception 'Der Push-Dienst dieses Browsers wird nicht unterstützt.' using errcode = '22023';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(coalesce(p_ua, ''), 300))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent;
end;
$$;
