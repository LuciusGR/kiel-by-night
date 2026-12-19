-- Kiel by Night · Rechte für Vollabzug und Wiederherstellung der Spielerkarte (v1.34)
-- spielerkarte-export liest zusätzlich die Positionen der Spielerkarte (map_positions, scope 'player').
-- spielerkarte-restore stellt die Spielerkarte aus der Kopie im Brain wieder her: nur diese drei Tabellen.
-- service_role umgeht RLS, braucht aber Tabellenrechte (neue Tabellen bekommt es in diesem Projekt nicht automatisch).
grant select on public.map_positions to service_role;
grant insert, update, delete on public.player_map_nodes, public.player_map_edges, public.map_positions to service_role;
