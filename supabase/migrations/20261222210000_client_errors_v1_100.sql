-- Kiel by Night · Browserfehler erfassen (v1.100)
-- Die Seite meldet nicht abgefangene Fehler (window.onerror, unhandledrejection, Ladefehler) an diese Tabelle.
-- Kein fremder Dienst: Die Zeilen liegen in der eigenen Datenbank, lesen und löschen darf nur der Storyteller.
-- Jede angemeldete Person darf nur eigene Meldungen anlegen (user_id = auth.uid()). Der Trigger begrenzt Menge und Alter.

create table public.client_errors (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  user_id     uuid not null default auth.uid(),
  app_version text not null default '' check (length(app_version) <= 20),
  route       text not null default '' check (length(route) <= 200),
  kind        text not null check (kind in ('error', 'promise', 'resource', 'load')),
  message     text not null check (length(message) between 1 and 600),
  stack       text not null default '' check (length(stack) <= 3000),
  source      text not null default '' check (length(source) <= 300),
  user_agent  text not null default '' check (length(user_agent) <= 300)
);
create index client_errors_created_idx on public.client_errors (created_at desc);

alter table public.client_errors enable row level security;
revoke all on public.client_errors from anon, authenticated, service_role;
grant select, insert, delete on public.client_errors to authenticated;
create policy client_errors_insert on public.client_errors for insert to authenticated with check (user_id = (select auth.uid()));
create policy client_errors_select on public.client_errors for select to authenticated using ((select public.is_st()));
create policy client_errors_delete on public.client_errors for delete to authenticated using ((select public.is_st()));
-- Nicht in supabase_realtime, nicht Teil der Sicherung: Die Meldungen sind kurzlebig.

-- Begrenzung: höchstens 60 Meldungen je Person und Stunde, höchstens 2000 Zeilen insgesamt, nichts über 30 Tage.
create function public.client_errors_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.client_errors where user_id = new.user_id and created_at > now() - interval '1 hour') >= 60 then
    return null;
  end if;
  if random() < 0.05 then
    delete from public.client_errors where created_at < now() - interval '30 days';
    delete from public.client_errors where id in (select id from public.client_errors order by id desc offset 2000);
  end if;
  return new;
end $$;
revoke execute on function public.client_errors_limit() from public, anon, authenticated;
create trigger client_errors_limit before insert on public.client_errors for each row execute function public.client_errors_limit();
