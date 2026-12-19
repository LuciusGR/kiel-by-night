-- Kiel by Night · Spieler in Basic und Optional einteilen (v1.53)
-- Basic: sieht alle Sessions wie bisher. Optional: sieht eine geplante Session (Spieldatum nach heute oder ohne Datum;
-- samt Zusammenfassung, Notizen, Zu- und Absagen) nur, wenn der ST die Person dort hinzugefügt hat (Tabelle session_attendees).
-- Sessions mit Spieldatum bis heute (Berlin) sind für alle sichtbar. Der ST sieht immer alles.
-- Setzen darf die Einteilung und die Teilnehmer nur der ST. Bestehende Konten bleiben basic.

alter table public.profiles
  add column player_kind text not null default 'basic' check (player_kind in ('basic', 'optional'));
grant update (player_kind) on public.profiles to authenticated;

-- Die Spalte darf wie die Rolle nur der ST ändern (die Selbst-Policy erlaubt sonst das Update der eigenen Zeile).
create or replace function public.profiles_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and new.role is distinct from old.role then
    if not public.is_st() then
      raise exception 'Nur der Storyteller darf Rollen ändern' using errcode = '42501';
    end if;
    if old.id = auth.uid() then
      raise exception 'Die eigene Rolle lässt sich nicht ändern' using errcode = '42501';
    end if;
  end if;
  if auth.uid() is not null and new.player_kind is distinct from old.player_kind and not public.is_st() then
    raise exception 'Nur der Storyteller darf die Spielerart ändern' using errcode = '42501';
  end if;
  return new;
end $$;

create table public.session_attendees (
  session_number int  not null references public.sessions(number) on delete cascade,
  user_id        uuid not null references public.profiles(id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (session_number, user_id)
);

-- security definer: liest session_attendees und profiles ohne deren RLS, damit die Policies nicht rekursiv werden.
create or replace function public.session_visible(n int)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and (p.role = 'st' or p.player_kind = 'basic'
           or exists (select 1 from public.session_attendees a where a.session_number = n and a.user_id = p.id)
           or exists (select 1 from public.sessions s where s.number = n and s.play_date is not null and s.play_date <= (now() at time zone 'Europe/Berlin')::date)));
$$;
revoke execute on function public.session_visible(int) from public, anon;
grant execute on function public.session_visible(int) to authenticated;

revoke all on public.session_attendees from anon, authenticated;
grant select, insert, delete on public.session_attendees to authenticated;
alter table public.session_attendees enable row level security;
create policy session_attendees_select on public.session_attendees
  for select to authenticated using ((select public.is_st()) or user_id = (select auth.uid()) or (select public.session_visible(session_number)));
create policy session_attendees_insert_st on public.session_attendees
  for insert to authenticated with check ((select public.is_st()));
create policy session_attendees_delete_st on public.session_attendees
  for delete to authenticated using ((select public.is_st()));

-- Sichtbarkeit der Sessions und ihrer Inhalte
drop policy sessions_select on public.sessions;
create policy sessions_select on public.sessions
  for select to authenticated using ((select public.is_member()) and (select public.session_visible(number)));
drop policy sessions_update on public.sessions;
create policy sessions_update on public.sessions
  for update to authenticated using ((select public.session_visible(number))) with check ((select public.is_member()) and (select public.session_visible(number)));

drop policy session_notes_select on public.session_notes;
create policy session_notes_select on public.session_notes
  for select to authenticated using ((select public.is_member()) and (select public.session_visible(session_number)));
drop policy session_notes_insert on public.session_notes;
create policy session_notes_insert on public.session_notes
  for insert to authenticated with check (author_id = (select auth.uid()) and (select public.session_visible(session_number)));

drop policy session_info_select on public.session_info;
create policy session_info_select on public.session_info
  for select to authenticated using (
    (select public.is_member()) and (select public.session_visible(session_number))
    and (chronicle_id is null or exists (select 1 from public.chronicles c where c.id = chronicle_id)));

drop policy session_rsvps_select on public.session_rsvps;
create policy session_rsvps_select on public.session_rsvps
  for select to authenticated using ((select public.is_member()) and (select public.session_visible(session_number)));
drop policy session_rsvps_insert on public.session_rsvps;
create policy session_rsvps_insert on public.session_rsvps
  for insert to authenticated with check ((select public.is_member()) and user_id = (select auth.uid()) and (select public.session_visible(session_number)));

-- Optionale Spieler legen keine Sessions an (sie sähen sie danach nicht); der ST und Basic-Spieler wie bisher.
drop policy sessions_insert on public.sessions;
create policy sessions_insert on public.sessions
  for insert to authenticated with check ((select public.is_member()) and (select public.session_visible(number)));
