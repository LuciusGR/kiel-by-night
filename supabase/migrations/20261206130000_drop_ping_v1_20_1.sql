-- Kiel by Night · Lese-Ping entfernt (v1.20.1)
-- public.ping() (nur lesend, liefert die Anzahl der Profile) hat die Supabase-Pause nicht verhindert und wird seit
-- 1.20.0 vom Keepalive nicht mehr aufgerufen (er nutzt ping_write()). Die Funktion gab jedem mit dem Anon-Key die
-- Anzahl der Profile preis und löste zwei Advisor-Warnungen aus. Keine Policy nutzt sie.

drop function if exists public.ping();
