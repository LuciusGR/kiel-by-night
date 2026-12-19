-- Kiel by Night · Rechte für die Edge Function wiki-export (v1.51)
-- Die Function liest das Wiki für den Abzug ins Brain. Genau das, nichts mehr: nur SELECT, nur diese zwei Tabellen.
grant select on public.wiki_categories, public.wiki_pages to service_role;
