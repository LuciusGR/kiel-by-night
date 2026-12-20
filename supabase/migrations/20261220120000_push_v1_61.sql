-- Kiel by Night · Push-Benachrichtigungen (v1.61)
-- Jedes Gerät, das Benachrichtigungen erlaubt, hat eine Zeile (Endpunkt und Schlüssel des Browsers). Angelegt wird nur über die
-- Funktion push_subscribe (übernimmt ein Gerät, das vorher einem anderen Konto gehörte). Jede Person sieht und löscht nur eigene Geräte.
-- Versand: Edge Function `push` (service_role). Empfänger je Session bestimmt push_recipients nach denselben Regeln wie session_visible.

create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  endpoint   text not null unique check (length(endpoint) between 20 and 2000 and endpoint like 'https://%'),
  p256dh     text not null check (length(p256dh) between 20 and 200),
  auth       text not null check (length(auth) between 10 and 100),
  user_agent text not null default '' check (length(user_agent) <= 300),
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions(user_id);

revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
alter table public.push_subscriptions enable row level security;
create policy push_subscriptions_select on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy push_subscriptions_delete on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_ua text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'Nur Mitglieder.' using errcode = '42501'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(coalesce(p_ua, ''), 300))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent;
end;
$$;
revoke execute on function public.push_subscribe(text, text, text, text) from public, anon;
grant execute on function public.push_subscribe(text, text, text, text) to authenticated;

-- Empfänger einer Session-Meldung: alle Geräte außer denen des Absenders, nur von Konten, die die Session sehen dürfen
-- (ST, Basic-Spieler, eingetragene optionale Spieler, oder die Session liegt schon in der Vergangenheit).
create or replace function public.push_recipients(n int, except_user uuid)
returns table (id uuid, user_id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.user_id, s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.profiles p on p.id = s.user_id
  where s.user_id is distinct from except_user
    and (p.role = 'st' or p.player_kind = 'basic'
         or exists (select 1 from public.session_attendees a where a.session_number = n and a.user_id = p.id)
         or exists (select 1 from public.sessions x where x.number = n and x.play_date is not null and x.play_date <= (now() at time zone 'Europe/Berlin')::date));
$$;
revoke execute on function public.push_recipients(int, uuid) from public, anon, authenticated;
grant execute on function public.push_recipients(int, uuid) to service_role;

-- Die Function liest die Session und löscht abgelaufene Geräte
grant select, delete on public.push_subscriptions to service_role;
grant select on public.sessions to service_role;
