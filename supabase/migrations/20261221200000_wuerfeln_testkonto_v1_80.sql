-- Kiel by Night · Würfeln nur für eigene Charaktere, Testkonto unsichtbar (v1.80)
-- 1) Spieler würfeln nur für einen eigenen Charakter. Bisher durfte ein Spieler auch ohne Charakter einen Wurf
--    (frei beschriftet) ins Protokoll schreiben; das bleibt dem ST vorbehalten. Ändern fremder Charaktere sperrten
--    schon die Policy characters_update (Besitzer oder ST) und der Trigger characters_guard.
-- 2) profiles.hidden: Ein verborgenes Konto (Testspieler) und alles, was es angelegt hat, ist für andere Spieler
--    unsichtbar. Der ST und das Konto selbst sehen alles. Umgesetzt mit restriktiven SELECT-Policies (zusätzlich zu den
--    bestehenden Policies, sie ersetzen nichts). Setzen darf das Flag nur der ST.

-- ---------- 1) Würfeln ----------
drop policy dice_rolls_insert on public.dice_rolls;
create policy dice_rolls_insert on public.dice_rolls
  for insert to authenticated with check (
    (select public.is_member())
    and user_id = (select auth.uid())
    and ((select public.is_st())
         or (character_id is not null
             and exists (select 1 from public.characters c where c.id = character_id and c.owner_id = (select auth.uid())))));

-- ---------- 2) Verborgenes Konto ----------
alter table public.profiles add column hidden boolean not null default false;
comment on column public.profiles.hidden is 'true = Testkonto: für andere Spieler unsichtbar (Profil und alle Inhalte), der Storyteller sieht es';
grant update (hidden) on public.profiles to authenticated;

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
  if auth.uid() is not null and new.hidden is distinct from old.hidden and not public.is_st() then
    raise exception 'Nur der Storyteller darf ein Konto verbergen' using errcode = '42501';
  end if;
  return new;
end $$;

-- true, wenn die Zeile einer Person gehört, die die abfragende Person sehen darf
create or replace function public.shown_to_me(uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select uid is null or uid = auth.uid() or public.is_st()
         or not exists (select 1 from public.profiles p where p.id = uid and p.hidden);
$$;
revoke execute on function public.shown_to_me(uuid) from public, anon;
grant execute on function public.shown_to_me(uuid) to authenticated;

create policy hide_profiles on public.profiles as restrictive for select to authenticated using ((select public.shown_to_me(id)));
create policy hide_characters on public.characters as restrictive for select to authenticated using ((select public.shown_to_me(owner_id)));
create policy hide_dice_rolls on public.dice_rolls as restrictive for select to authenticated using ((select public.shown_to_me(user_id)));
create policy hide_session_notes on public.session_notes as restrictive for select to authenticated using ((select public.shown_to_me(author_id)));
create policy hide_session_rsvps on public.session_rsvps as restrictive for select to authenticated using ((select public.shown_to_me(user_id)));
create policy hide_session_attendees on public.session_attendees as restrictive for select to authenticated using ((select public.shown_to_me(user_id)));
create policy hide_documents on public.documents as restrictive for select to authenticated using ((select public.shown_to_me(uploader_id)));
create policy hide_document_links on public.document_links as restrictive for select to authenticated using ((select public.shown_to_me(created_by)));
create policy hide_wiki_pages on public.wiki_pages as restrictive for select to authenticated using ((select public.shown_to_me(created_by)));
create policy hide_wiki_page_versions on public.wiki_page_versions as restrictive for select to authenticated using ((select public.shown_to_me(saved_by)));
create policy hide_player_map_nodes on public.player_map_nodes as restrictive for select to authenticated using ((select public.shown_to_me(created_by)));
create policy hide_player_map_edges on public.player_map_edges as restrictive for select to authenticated using ((select public.shown_to_me(created_by)));

-- Push: Meldungen eines verborgenen Kontos gehen nur an Storyteller
create or replace function public.push_recipients(n int, except_user uuid)
returns table (id uuid, user_id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.user_id, s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.profiles p on p.id = s.user_id
  where s.user_id is distinct from except_user
    and (p.role = 'st' or not exists (select 1 from public.profiles h where h.id = except_user and h.hidden))
    and (p.role = 'st' or p.player_kind = 'basic'
         or exists (select 1 from public.session_attendees a where a.session_number = n and a.user_id = p.id)
         or exists (select 1 from public.sessions x where x.number = n and x.play_date is not null and x.play_date <= (now() at time zone 'Europe/Berlin')::date));
$$;
revoke execute on function public.push_recipients(int, uuid) from public, anon, authenticated;
grant execute on function public.push_recipients(int, uuid) to service_role;

-- Das vorhandene Konto „testspieler“ verbergen (falls es existiert)
update public.profiles set hidden = true
 where id in (select id from auth.users where lower(email) = 'testspieler@kbn.invalid');
