-- Kiel by Night · Desires je Session in der Zu- und Absage (v1.50)
-- Jede Antwort in session_rsvps trägt optional die Desires der Person für diese Session (Freitext, höchstens 300 Zeichen).
-- Rechte unverändert: alle Mitglieder lesen, nur die eigene Antwort schreiben und ändern.

alter table public.session_rsvps
  add column desires text not null default '' check (length(desires) <= 300);
