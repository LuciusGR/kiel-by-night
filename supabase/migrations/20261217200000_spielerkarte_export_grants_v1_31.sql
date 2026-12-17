-- Kiel by Night · Rechte für die Edge Function spielerkarte-export (v1.31)
-- Die Function liest die Spielerkarte für den Abzug ins Brain. Genau das, nichts mehr: nur SELECT, nur diese zwei Tabellen.
grant select on public.player_map_nodes, public.player_map_edges to service_role;
