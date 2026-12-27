-- Version 1.122.0: Der Storyteller wählt, welche Sessions auf der Übersicht unter "Nächste Session" für alle stehen.
alter table public.sessions add column on_overview boolean not null default false;

-- Nur der Storyteller darf die Auswahl setzen oder ändern; alle anderen Spalten bleiben für Mitglieder wie bisher beschreibbar.
create or replace function public.sessions_guard_overview() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.on_overview and not public.is_st() then new.on_overview := false; end if;
  elsif new.on_overview is distinct from old.on_overview and not public.is_st() then
    new.on_overview := old.on_overview;
  end if;
  return new;
end $$;
create trigger sessions_guard_overview before insert or update on public.sessions
  for each row execute function public.sessions_guard_overview();
