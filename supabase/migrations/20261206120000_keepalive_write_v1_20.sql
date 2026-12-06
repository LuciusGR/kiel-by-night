-- Kiel by Night · Keepalive mit Schreibzugriff (v1.20)
-- Hintergrund: Supabase pausiert Free-Projekte nach 7 Tagen "geringer Aktivität". Der Lese-Ping public.ping()
-- (stable, nur SELECT) hat die Pause am 06.12.2026 nicht verhindert. Diese Funktion schreibt bei jedem Aufruf
-- eine Zeile (Zähler und Zeitstempel in public.keepalive).
-- Rechte: anon darf nur die Funktion ausführen, keinen Tabellenzugriff. Die Tabelle hat RLS ohne Policy,
-- die Funktion läuft als Besitzer (security definer, fester search_path). Keine neue Policy (bleibt bei 68).

create table public.keepalive (
  id        int primary key check (id = 1),
  pinged_at timestamptz not null default now(),
  n         bigint not null default 0
);
alter table public.keepalive enable row level security;
revoke all on public.keepalive from anon, authenticated;

create or replace function public.ping_write()
returns text language sql volatile security definer set search_path = '' as $$
  insert into public.keepalive as k (id, pinged_at, n) values (1, now(), 1)
  on conflict (id) do update set pinged_at = now(), n = k.n + 1
  returning 'ok:' || k.n::text;
$$;
revoke execute on function public.ping_write() from public;
grant execute on function public.ping_write() to anon;
