-- Kiel by Night · Dokumente mit Wiki-Seiten verknüpfen (v1.53)
-- Neuer Geltungsbereich 'wiki' in document_links: node_key = wiki_pages.id (als Text). Wer die Wiki-Seite lesen darf
-- (RLS auf wiki_pages, also auch versteckte Seiten nur für den ST) und das Dokument sieht (Entwürfe nur ST),
-- sieht, legt an und löst die Verknüpfung. Wird die Seite gelöscht, verschwinden ihre Verknüpfungen.

alter table public.document_links drop constraint document_links_scope_check;
alter table public.document_links add constraint document_links_scope_check check (scope in ('player','st','wiki'));

drop policy document_links_select on public.document_links;
create policy document_links_select on public.document_links
  for select to authenticated using (
    (select public.is_member())
    and (scope = 'player' or (select public.is_st())
         or (scope = 'wiki' and exists (select 1 from public.wiki_pages w where w.id::text = node_key)))
    and exists (select 1 from public.documents d where d.id = document_id));

drop policy document_links_insert on public.document_links;
create policy document_links_insert on public.document_links
  for insert to authenticated with check (
    created_by = (select auth.uid())
    and exists (select 1 from public.documents d where d.id = document_id)
    and ((scope = 'player' and (select public.is_member()))
         or (scope = 'st' and (select public.is_st()))
         or (scope = 'wiki' and (select public.is_member()) and exists (select 1 from public.wiki_pages w where w.id::text = node_key))));

drop policy document_links_delete on public.document_links;
create policy document_links_delete on public.document_links
  for delete to authenticated using (
    exists (select 1 from public.documents d where d.id = document_id)
    and ((scope = 'player' and (select public.is_member()))
         or (select public.is_st())
         or (scope = 'wiki' and (select public.is_member()) and exists (select 1 from public.wiki_pages w where w.id::text = node_key))));

create function public.wiki_page_links_cleanup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.document_links where scope = 'wiki' and node_key = old.id::text;
  return old;
end $$;
revoke execute on function public.wiki_page_links_cleanup() from public, anon, authenticated;
create trigger wiki_pages_links_cleanup after delete on public.wiki_pages
  for each row execute function public.wiki_page_links_cleanup();
