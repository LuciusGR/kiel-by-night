-- Kiel by Night · Gemeinsames Würfelprotokoll (v1.30)
-- Jeder Wurf (Pool, Rouse Check, Willenskraft-Neuwurf, ST-Wurf) landet in dice_rolls. Alle Mitglieder lesen das Protokoll
-- live (Realtime), schreiben darf jeder nur eigene Würfe, ändern gibt es nicht, löschen (Protokoll leeren) nur der ST.
-- dice_requests: Der ST fordert einen Wurf an (für einen Charakter oder für alle). Offen ist eine Anforderung, solange kein
-- Wurf mit ihrer request_id vorliegt (bei "alle": je Person). Ein Trigger berechnet das Ergebnis aus den Würfeln selbst
-- nach (V5: Erfolg ab 6, je Paar Zehnen zwei Zusatzerfolge, Messy, Bestial), ein gefälschtes Ergebnis wird überschrieben.
-- Die Würfel selbst würfelt weiter der Browser; die Datenbank prüft nur Wertebereich und Anzahl.

create table public.dice_requests (
  id           uuid primary key default gen_random_uuid(),
  created_by   uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  character_id uuid references public.characters(id) on delete cascade,   -- null = für alle
  label        text not null check (length(label) between 1 and 120),
  difficulty   int  not null default 0 check (difficulty between 0 and 20),
  created_at   timestamptz not null default now()
);

create table public.dice_rolls (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  character_id   uuid references public.characters(id) on delete set null,
  who            text not null default '' check (length(who) <= 80),       -- Name zum Zeitpunkt des Wurfs (Charakter oder ST-Beschriftung)
  kind           text not null default 'pool' check (kind in ('pool', 'reroll', 'rouse')),
  label          text not null default '' check (length(label) <= 120),
  pool           int  not null check (pool between 1 and 30),
  hunger         int  not null default 0 check (hunger between 0 and 5),
  normal_dice    int[] not null default '{}',
  hunger_dice    int[] not null default '{}',
  difficulty     int  not null default 0 check (difficulty between 0 and 20),
  successes      int  not null default 0,
  win            boolean not null default false,
  critical       boolean not null default false,
  messy          boolean not null default false,
  bestial        boolean not null default false,
  request_id     uuid references public.dice_requests(id) on delete set null,
  created_at     timestamptz not null default now()
);
create index on public.dice_rolls(created_at desc);
create index on public.dice_rolls(request_id);

-- Ergebnis aus den Würfeln neu berechnen und Wertebereich prüfen
create function public.dice_rolls_check()
returns trigger language plpgsql set search_path = '' as $$
declare v int; allv int[]; base int; tens int; pairs int;
begin
  allv := new.normal_dice || new.hunger_dice;
  if coalesce(array_length(allv, 1), 0) <> new.pool then raise exception 'Zahl der Würfel passt nicht zum Pool'; end if;
  if coalesce(array_length(new.hunger_dice, 1), 0) <> new.hunger then raise exception 'Zahl der Hunger-Würfel passt nicht'; end if;
  if new.hunger > new.pool then raise exception 'Hunger größer als Pool'; end if;
  foreach v in array allv loop
    if v is null or v < 1 or v > 10 then raise exception 'Würfelwert außerhalb 1 bis 10'; end if;
  end loop;
  select count(*) filter (where x >= 6), count(*) filter (where x = 10) into base, tens from unnest(allv) x;
  pairs := tens / 2;
  new.successes := base + pairs * 2;
  new.win := case when new.difficulty > 0 then new.successes >= new.difficulty else new.successes > 0 end;
  new.critical := pairs > 0 and new.win;
  new.messy := new.critical and 10 = any (new.hunger_dice);
  new.bestial := not new.win and 1 = any (new.hunger_dice);
  if new.kind = 'rouse' then new.messy := false; new.critical := false; new.bestial := false; end if;
  return new;
end $$;
revoke execute on function public.dice_rolls_check() from public, anon, authenticated;
create trigger dice_rolls_check before insert on public.dice_rolls
  for each row execute function public.dice_rolls_check();

-- Neue Tabellen bekommen in Supabase automatisch alle Rechte für anon und authenticated: entziehen, gezielt vergeben
revoke all on public.dice_rolls, public.dice_requests from anon, authenticated;
grant select, insert, delete on public.dice_rolls to authenticated;
grant select, insert, delete on public.dice_requests to authenticated;

alter table public.dice_rolls enable row level security;
alter table public.dice_requests enable row level security;

create policy dice_rolls_select on public.dice_rolls
  for select to authenticated using ((select public.is_member()));
-- Eigene Würfe; ein Charakter nur, wenn er einem gehört (der ST darf für jeden Charakter und für NPCs würfeln)
create policy dice_rolls_insert on public.dice_rolls
  for insert to authenticated with check (
    (select public.is_member())
    and user_id = (select auth.uid())
    and (character_id is null
         or (select public.is_st())
         or exists (select 1 from public.characters c where c.id = character_id and c.owner_id = (select auth.uid()))));
create policy dice_rolls_delete on public.dice_rolls
  for delete to authenticated using ((select public.is_st()));

create policy dice_requests_select on public.dice_requests
  for select to authenticated using ((select public.is_member()));
create policy dice_requests_insert on public.dice_requests
  for insert to authenticated with check ((select public.is_st()) and created_by = (select auth.uid()));
create policy dice_requests_delete on public.dice_requests
  for delete to authenticated using ((select public.is_st()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.dice_rolls, public.dice_requests;
  end if;
end $$;
