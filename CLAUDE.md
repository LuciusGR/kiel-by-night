# Hinweise für Claude · Kiel by Night

Projektwissen steht in `docs/Technische_Doku.md` und `docs/Benutzerhandbuch.md`. Diese Datei hält nur Arbeitsregeln fest.

## VTM-Brain (Nachschlagewerk zu V5 und zur Chronik)

Regelwissen zu Vampire: The Masquerade V5 und Chronik-Wissen stehen im privaten Repo `LuciusGR/vtm-brain` (LLM-Wiki, Muster nach Karpathy). Es ist bewusst nicht in diesem öffentlichen Repo, weil es Regelbuch-Auszüge und Geheimnisse des Storytellers enthalten kann.

- Bei Regelfragen, NPC- oder Orts-Fragen zur Chronik und vor Änderungen an Würfel- oder Charakterregeln zuerst das Brain anhängen (`add_repo` mit `LuciusGR/vtm-brain`, danach klonen) und dort `index.md` lesen.
- Das Schema und die Arbeitsabläufe (Ingest, Query, Lint, Zitierpflicht mit Buch und Seite) stehen in der `CLAUDE.md` des Brain-Repos und gelten dort. Nichts daraus hier duplizieren.
- Neues Wissen aus Sessions oder Regelentscheidungen wird im Brain abgelegt, nicht in diesem Repo.
- Inhalte mit `sichtbarkeit: st-only` aus dem Brain nie in dieses Repo, in Tests, Beispieldaten oder Commit-Texte übernehmen.

## Testsuiten laufen über einen günstigen Unteragenten

Regel des Betreibers (12.11.2026): Die Testsuiten startet nicht die Hauptsitzung, sondern ein günstiger Unteragent (Agent-Werkzeug mit `model: "haiku"`). Grund: Die Läufe dauern lange und erzeugen viel Ausgabe, die im teuren Hauptmodell nichts verloren hat.

- Der Unteragent führt nur aus und berichtet. Er ändert keine Dateien, committet nicht und behebt keine Fehler.
- Sein Bericht enthält je Suite: Gesamtzahl, grün, rot, und zu jedem roten Fall Kennung, Name und die Fehlermeldung im Wortlaut.
- Die Hauptsitzung wertet den Bericht aus und entscheidet, was zu tun ist.

### Merge-Tor in GitHub (seit 1.83.0, 22.12.2026)

Die Tests sind keine bloße Arbeitsregel mehr: Der Workflow `tests.yml` („Tests“) führt `npm test` bei jedem Pull Request gegen `main` aus, und das Ruleset für `main` verlangt die grüne Prüfung „Tests“. `pages.yml` veröffentlicht nur nach grünen Tests. Eine zweite Person muss nicht freigeben: Ist „Tests“ grün, mergt der Thread eigenverantwortlich. Ist es rot, wird der Fehler im Branch behoben, nie das Ruleset umgangen oder Tests übersprungen. Die lokalen Läufe unten bleiben als Vorabprüfung; der Vollauf in GitHub ersetzt den Vollauf vor dem Merge, den bisher der Unteragent startete. Die Haiku-Regel oben bleibt ausdrückliche Betreiberregel für jede Suite, die ein Thread selbst startet.

### Wann welche Tests (Stufenregel, 06.12.2026)

- **Vor jedem Commit oder Push:** nur Rechte, Function und die Browser-Fälle zur geänderten Stelle (Muster, z. B. `node ui_uat.mjs "^U(230|231)$"`). Dauer unter 1 bis 2 Minuten.
- **Vor dem Merge nach `main`:** der volle Lauf ist Sache von GitHub (`tests.yml`, Prüfungen „Tests“ und „Echte Datenbank“ am Pull Request, Pages veröffentlicht erst danach). Lokal genügen die gezielten Tests zur geänderten Stelle. Den ganzen Lauf `npm test` lokal nur, wenn der Thread ihn selbst braucht, etwa zum Eingrenzen eines roten Laufs in GitHub.
- Shards: 8 sind das Optimum (12 waren langsamer, 193 s gegen 155 s). Jeder Browser-Fall hat ein Zeitlimit von 120 s. U231 braucht unter Last bis zu 50 s.

Aufrufe (aus `tests/uat`, Abhängigkeiten einmalig mit `npm ci` in `tests/uat` **und** in `web`; die Browser-Fälle bauen die Website selbst):

| Suite | Aufruf | Dauer |
|---|---|---|
| **Standard: Build, Typprüfung, Datenbanktypen, Rechte, Function, Browser und alle `tests/*_test.mjs` parallel** | `npm test` (= `node run_parallel.mjs`, 8 Browser-Shards, Exit-Code 1 bei Fehlern) | rund 2,5 Minuten |
| Browser einzeln (seriell) | `node ui_uat.mjs` (optional mit Muster, z. B. `"^U(31\|39)$"`) | rund 13 Minuten |
| Typprüfung | `npm run typecheck` in `web` | Sekunden |
| Datenbanktypen | `node tools/db-types.mjs --check` (ohne `--check` neu schreiben, nach jeder Migration) | Sekunden |
| Rechte | `node run_rls.mjs` | unter 1 Minute |
| Edge Function | `node fn_uat.mjs` | unter 1 Minute |
| Würfelregeln | `node ../dice_test.mjs` | Sekunden |
| Smoke | `node smoke.mjs` in `tests/browser` | rund 2 Minuten |

In der Claude-Cloud-Umgebung ist Chromium vorinstalliert: `CHROME=/opt/pw-browsers/chromium` setzen und Playwright nicht neu installieren.

## Versionsnummer

Regel des Betreibers (06.12.2026): Die Versionsnummer wird nur beim Merge erhöht. Ein Branch trägt höchstens eine Erhöhung gegenüber `main`, weitere Änderungen im Branch kommen unter denselben Eintrag in `CHANGELOG.md`.
