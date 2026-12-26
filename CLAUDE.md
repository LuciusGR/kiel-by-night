# Hinweise für Claude · Kiel by Night

Projektwissen: `docs/Technische_Doku.md`, `docs/Benutzerhandbuch.md`.

## VTM-Brain

Wissen zu V5 und Chronik steht im privaten Repo `LuciusGR/vtm-brain`, nicht in diesem öffentlichen.

- Bei Regel-, NPC- oder Orts-Fragen und vor Änderungen an Würfel- oder Charakterregeln: Brain anhängen (`add_repo`, klonen), `index.md` lesen. Für die Arbeit dort gilt dessen `CLAUDE.md`.
- Neues Wissen und Regelentscheidungen ins Brain, nicht hierher.
- Inhalte mit `sichtbarkeit: st-only` nie in dieses Repo, in Tests, Beispieldaten oder Commit-Texte.

## Tests

- Testsuiten startet nur ein Unteragent mit `model: "haiku"`. Er ändert, committet und behebt nichts. Er meldet je Suite Gesamtzahl, grün, rot und je rotem Fall Kennung, Name, Fehlermeldung im Wortlaut.
- Vor Commit oder Push: nur Rechte, Function und die Browser-Fälle zur geänderten Stelle. `npm test` lokal nur bei Bedarf, etwa um einen roten Lauf einzugrenzen.
- Merge nach `main`: GitHub verlangt grüne Prüfungen („Tests“, „Echte Datenbank“). Grün: selbst mergen. Rot: im Branch beheben, nie Ruleset umgehen oder Tests überspringen.

Aufrufe aus `tests/uat` (vorher einmal `npm ci` dort und in `web`; in der Cloud `CHROME=/opt/pw-browsers/chromium`, Playwright nicht neu installieren):

| Suite | Aufruf |
|---|---|
| Alles | `npm test` |
| Browser (Muster optional) | `node ui_uat.mjs "^U(230\|231)$"` |
| Rechte | `node run_rls.mjs` |
| Edge Function | `node fn_uat.mjs` |
| Würfelregeln | `node ../dice_test.mjs` |
| Typprüfung (in `web`) | `npm run typecheck` |
| Datenbanktypen (aus Repo-Wurzel) | `node tools/db-types.mjs --check`, nach Migrationen ohne `--check` |
| Smoke (in `tests/browser`) | `node smoke.mjs` |

## Versionsnummer

Nur beim Merge erhöhen. Höchstens eine Erhöhung je Branch gegenüber `main`, alles unter demselben Eintrag in `CHANGELOG.md`.
