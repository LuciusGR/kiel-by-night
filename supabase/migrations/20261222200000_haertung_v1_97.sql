-- Kiel by Night · Härtung der Tabellenrechte (v1.97)
-- Befund der Sicherheitsprüfung: Auf mehreren Tabellen (z. B. brain_cache) standen für anon und authenticated noch die Rechte
-- TRUNCATE, REFERENCES und TRIGGER. Row Level Security gilt für TRUNCATE nicht. Die Daten-API (PostgREST) bietet TRUNCATE nicht an,
-- das Recht ist also nicht über die Seite auslösbar, aber es gehört nicht dorthin (Verteidigung in der Tiefe).
-- Beide Rollen brauchen diese drei Rechte nirgends: Alles Nötige steht in den Einzel-GRANTs der früheren Migrationen.

revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

-- Künftige Tabellen (angelegt von der Rolle, die Migrationen einspielt) bekommen die drei Rechte gar nicht erst.
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

-- Triggerfunktion ohne Aufrufrecht für die Daten-API (sie wird nur vom Trigger gebraucht; EXECUTE wird beim Auslösen nicht geprüft).
revoke execute on function public.wiki_pages_guard_visibility() from public, anon, authenticated;
