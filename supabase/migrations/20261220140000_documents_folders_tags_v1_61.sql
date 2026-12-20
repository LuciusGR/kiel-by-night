-- Kiel by Night · Dokumente in Ordner einsortieren und mit Tags versehen (v1.61)
-- Neue Spalten: folder (ein Ordnername, leer = ohne Ordner) und tags (Liste). Beide sind einfache Ordnungshilfen ohne eigene Tabelle.
-- Das Spalten-GRANT für UPDATE wird um folder und tags erweitert; die bestehenden Policies (Uploader, ST) gelten unverändert.

alter table public.documents
  add column folder text not null default '' check (char_length(folder) <= 60),
  add column tags   text[] not null default '{}' check (cardinality(tags) <= 12);

create index documents_tags_idx on public.documents using gin (tags);

grant update (folder, tags) on public.documents to authenticated;
