# UAT (Rechte, Edge Function, Browser)

Umfangreiche Abnahmetests für die Website. Sie laufen lokal und ändern nichts an Supabase, GitHub oder dem Brain.

| Test | Aufruf | Prüft | Soll-Stand 12.11.2026 |
|---|---|---|---|
| Rechte | `npm run rls` | alle Rollen (anonym, ohne Profil, Spieler, ST) lesen, anlegen, ändern, löschen, dazu Konfiguration der Datenbank. Läuft auf PGlite (PostgreSQL) mit allen Migrationen aus `supabase/migrations` | 296 von 296 |
| Edge Function | `npm run function` | alle Functions mit gespieltem Supabase | 60 von 60 |
| Browser | `npm run ui` | alle Bereiche, beide Rollen, Handy, Barrierefreiheit, Kontrast, Sicherheit, Modi (Chrome, Attrappe von Supabase ohne RLS aus `tests/browser/fake-supabase.js`) | 211 von 211 |
| Echte Datenbank | `npm run integration` | Anmeldung, Rechte, Storage, Functions, ST-Karte und Browser-Login gegen eine lokale Supabase (nur im Job „Echte Datenbank“ oder mit lokalem Docker; nicht Teil von `npm test`) | 13 von 13 |


## Voraussetzungen
- Node.js 24 (TypeScript-Dateien laufen direkt) und Chrome. Pfad zu Chrome per `CHROME` setzen, zum Beispiel `CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe"`. Ohne `CHROME` nutzt Playwright seinen eigenen Browser (`npx playwright install chromium`).
- Einmal in `tests/uat` und in `web`: `npm ci`. Die Browser-Fälle bauen die Website selbst (unter einer Sekunde) und prüfen den fertigen Build aus `web/dist`; ausgetauscht werden nur `config` und `supabase` (`tests/site.mjs`).

## Hinweise
- **GitHub-Merge-Tor (seit 1.83.0):** `.github/workflows/tests.yml` startet `npm test` bei jedem Pull Request gegen `main` und vor jeder Veröffentlichung. Lokal läuft derselbe Befehl; ein roter Lauf in GitHub sperrt den Merge.
- **Standardlauf: `npm test`** (= `node run_parallel.mjs [Shards]`, Standard 8) startet Rechte, Function, alle `tests/*_test.mjs` und den Browser-Lauf aufgeteilt auf mehrere Prozesse (`SHARD="i/n"` in `ui_uat.mjs`) und führt die Ergebnisse in `out/ui_results.json` zusammen. Gesamtdauer rund 2,5 Minuten statt 12 (12 Kerne). Die Einzelaufrufe `npm run rls|function|ui` bleiben für einzelne Fälle (`ui` mit Muster, läuft seriell). Exit-Code 1 bei Fehlern.
- `npm run ui` akzeptiert ein Muster für einzelne Fälle: `node ui_uat.mjs "^U(31|39)$"`. Ein Teillauf überschreibt `out/ui_results.json`.
- Touch-Fälle (Wischen, U261 und U262) öffnen die Seite mit `openApp(…, { touch: true })` und senden die Geste über CDP (`swipe()`).
- Läuft Playwright mit einem bereits installierten Chromium, den Pfad per `CHROME` setzen. Der serielle Browser-Lauf dauert rund 12 Minuten.
- Ergebnisse und Bildschirmfotos fehlgeschlagener Fälle landen in `out/` (nicht im Git).
- **Rechte-Test niemals gegen die echte Datenbank ausführen** (legt Testkonten an).
- Ändert sich ein Recht, die Erwartung in `uat_rls.sql` anpassen: `pg_temp.q('Rxx', 'Beschreibung', Rolle, 'Rolle', 'SQL', 'Erwartung')` mit `err`, `rows=N`, `n=N` oder Alternativen mit `|`. Gegenproben für Spieler ergänzen.
- Ändert sich die Bedienung, die Fälle in `ui_uat.mjs` anpassen (`T("Uxx", Bereich, Name, async () => { ... })`).
- Zu Aufbau und Rechten siehe `docs/Technische_Doku.md`.
