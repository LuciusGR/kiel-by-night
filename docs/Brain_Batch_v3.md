# Brain-Stapel (Batch) · Format `kbn-notion-batch/1`, automatische Ausführung

> **Veraltet seit Version 1.87.0 (22.12.2026).** Die ST-Karte speichert direkt in der Datenbank und gleicht sich mit dem Brain ab, siehe Technische Doku, Abschnitt 4.19. Bleibt als Verlauf stehen.

Stand: 19.12.2026 · Website-Version 1.38.0 · Ersetzt `Brain_Batch_v2.md` im Ablauf (das Format bleibt gleich; v2 bleibt als Verlauf).

## Ablauf (automatisch)
1. Karte öffnen, Modus „Bearbeitung“, ändern, anlegen oder zum Löschen vormerken (Tabelle `st_map_changes`).
2. Unter der Karte „Ins Brain übernehmen“. Die Function `brain-apply` startet den Workflow „Brain-Übernahme“ (`.github/workflows/brain-apply.yml` im Repo `LuciusGR/vtm-brain`).
3. Der Workflow holt die offenen Vormerkungen (`brain-changes`), baut den Stapel (Reihenfolge: npc_create, npc_update, rel_create, rel_update, rel_delete, npc_delete) und setzt jeden Schritt mit `tools/apply-batch.mjs` um. Je Schritt: ok, konflikt oder fehler.
4. Commit auf `main`, Cache an die Website (`brain-import`), Ergebnis zurück (`brain-changes` POST). Nur `ok` gilt als übernommen; Konflikte und Fehler bleiben offen und zeigen den Hinweis an der Änderung.
5. Die Website fragt ab und lädt die Karte neu.

Notlösung ohne Workflow: „Stapel kopieren“, im Chat einfügen, Claude setzt ihn nach `docs/Brain_Batch_v2.md` um, dann „Als übernommen markieren“. Lokal: `node tools/apply-batch.mjs stapel.json [--dry]` im Brain-Repo.

## Zuordnung der Schlüssel (`setze`, `vorher`)
Unverändert zu v2 (Name = `map_name`, Map-Label = `map_label`, Map-Tags = `map_tags`, Wesen, Sekte, Clan, Status, Kategorie = `kategorie_chronik`, Generation/Rang = `generation_rang`, Fraktion, Notizen = Fließtext, Beziehung = Zeile `| Von | Typ | Nach | Notiz |`).

## Verhalten des Umsetzers
- **Konflikt:** Weicht ein Feld in `vorher` vom Brain ab (und das Brain hat den neuen Wert nicht schon), wird der Schritt nicht ausgeführt. Ein erneuter Lauf ist harmlos: bereits gesetzte Werte zählen als ok.
- **Notizen:** Der Fließtext wird zeilenweise gegen die Seite abgeglichen. Unberührte Zeilen, `[[Links]]` und Überschriften bleiben; in geänderten Zeilen werden `[[Links]]` wiederhergestellt, wenn der angezeigte Name noch vorkommt. Der Abschnitt „Beziehungen“ der Seite bleibt immer unberührt.
- **Neue Figur:** Seite `wiki/figuren/<slug>.md` mit `notion_id: brain-<slug>`, Eintrag in `wiki/index.md` und `wiki/log.md`. Gibt es den Seitennamen schon, ist es ein Konflikt.
- **Neue Kante:** Zeile in der Clusterseite, in der die Enden schon die meisten Kanten haben (sonst `unabhaengige-und-sonstige.md`); der Zähler „enthält **N Kanten**“ wird nachgezogen. Beschriftung und Beschreibung stehen zusammen in der Spalte Notiz (`Beschriftung: Beschreibung`).
- **Kante ändern:** Beschreibung, Richtung, Enden. Eine reine Beschriftungsänderung bei vorhandener Notiz ist ein Konflikt (im Brain gibt es nur die Spalte Notiz).
- **Archivieren:** Seite nach `_archiv/<Datum>-st-karte/`, alle Kantenzeilen der Figur entfallen, Indexzeile entfällt. Verweise in anderen Seiten bleiben stehen und werden im Bericht genannt.

## Einrichtung (einmalig)
- Brain-Repo: Workflow `brain-apply.yml` auf `main` (Secrets `SUPABASE_URL`, `EXPORT_TOKEN` sind schon da).
- Supabase: Migration `20261219150000_brain_changes_v1_38`, Functions `brain-changes` und `brain-apply` deployen, Secret `BRAIN_DISPATCH_TOKEN` setzen (GitHub-Token, fein abgestuft, nur Repo `vtm-brain`, „Actions: Read and write“). In `kbn_admin.migrations` vermerken.
