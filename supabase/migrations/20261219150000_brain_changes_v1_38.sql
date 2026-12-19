-- Kiel by Night · automatische Übernahme der ST-Karten-Änderungen ins Brain (v1.38)
-- Die Edge Function brain-changes (Token EXPORT_TOKEN) liest die offenen Vormerkungen (st_map_changes, status pending)
-- und trägt das Ergebnis zurück: übernommen (status applied, applied_at) oder Hinweis in note (Konflikt, Fehler).
-- service_role umgeht RLS, braucht aber Tabellenrechte. Keine neue Tabelle, keine neue Policy.
grant select, update on public.st_map_changes to service_role;
