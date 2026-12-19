-- Kiel by Night · Notion-Reste entfernen (v1.36)
-- Die ST-Karte liest seit 1.33.0 aus brain_cache. notion_cache (leer), die Sicherung vom 16.12. und die Zwischentabelle
-- des Imports (brain_stage) werden nicht mehr gebraucht. Die Policies der Tabellen entfallen mit ihnen (4 von notion_cache).
drop table if exists public.notion_cache_bak_20261216;
drop table if exists public.brain_stage;
drop table if exists public.notion_cache;
