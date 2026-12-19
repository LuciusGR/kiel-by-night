-- Kiel by Night · Verknüpfte Dokumente der Spielerkarte im Vollabzug und bei der Wiederherstellung (v1.34)
-- spielerkarte-export liest document_links und documents (Dateien über die Storage-API mit dem service_role-Schlüssel).
-- spielerkarte-restore schreibt sie zurück. Dokumente werden nie gelöscht, nur Verknüpfungen der Spielerkarte (scope 'player').
grant select on public.document_links, public.documents to service_role;
grant insert, update, delete on public.document_links to service_role;
grant insert, update on public.documents to service_role;
