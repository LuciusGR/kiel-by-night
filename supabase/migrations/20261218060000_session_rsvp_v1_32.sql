-- Kiel by Night · Zu- und Absagen zum nächsten Termin (v1.32)
-- Jede Person sagt je Session zu, unter Vorbehalt oder ab, mit kurzer Anmerkung. Alle Mitglieder sehen alle Antworten.
-- Schreiben, ändern und löschen nur die eigene Antwort; der ST darf Antworten löschen (z. B. ein Konto, das nicht mehr spielt).

create table public.session_rsvps (
  session_number int  not null references public.sessions(number) on delete cascade,
  user_id        uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  status         text not null check (status in ('yes', 'maybe', 'no')),
  note           text not null default '' check (length(note) <= 200),
  updated_at     timestamptz not null default now(),
  primary key (session_number, user_id)
);

revoke all on public.session_rsvps from anon, authenticated;
grant select, insert, update, delete on public.session_rsvps to authenticated;
alter table public.session_rsvps enable row level security;

create policy session_rsvps_select on public.session_rsvps
  for select to authenticated using ((select public.is_member()));
create policy session_rsvps_insert on public.session_rsvps
  for insert to authenticated with check ((select public.is_member()) and user_id = (select auth.uid()));
create policy session_rsvps_update on public.session_rsvps
  for update to authenticated using (user_id = (select auth.uid())) with check ((select public.is_member()) and user_id = (select auth.uid()));
create policy session_rsvps_delete on public.session_rsvps
  for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_st()));
