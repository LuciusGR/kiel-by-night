# Brain-Stapel (Batch) · Format `kbn-notion-batch/1` (Ausführung im Brain)

> **Veraltet seit Version 1.87.0 (22.12.2026).** Die ST-Karte speichert direkt in der Datenbank und gleicht sich mit dem Brain ab, siehe Technische Doku, Abschnitt 4.19. Bleibt als Verlauf stehen.

Stand: 19.12.2026 · Website-Version 1.33.0 · Ersetzt `Notion_Batch_v1.md` (nicht mehr gültig, bleibt als Verlauf).

Die ST-Karte liest ihre NPCs und Beziehungen seit 1.33.0 aus dem Brain-Repo `LuciusGR/vtm-brain` (Seiten `wiki/figuren`, `wiki/beziehungen`), nicht mehr aus Notion. Der Ablauf der Vormerkungen in der Tabelle `st_map_changes` ist unverändert; der Stapel wird aber im Brain umgesetzt.

## Ablauf
1. Karte öffnen, Modus „Bearbeitung“, ändern, anlegen oder zum Löschen vormerken.
2. Feld „Änderungen fürs Brain“ unter der Karte prüfen, „Stapel kopieren“, im Chat einfügen.
3. Claude hängt das Brain an, liest dessen `CLAUDE.md` (Abschnitt „Brain als Quelle der ST-Karte“) und setzt jeden Schritt in den Seiten um. Je Schritt: ok, Konflikt oder Fehler.
4. Änderung ins Brain committen und auf `main` bringen. Der Workflow „Brain-Cache“ schickt die Daten an die Website (`brain-import`).
5. In der Website „Als übernommen markieren“; die Karte lädt neu.

## Zuordnung der Schlüssel (`setze`, `vorher`)
| Schlüssel im Stapel | Ziel im Brain |
|---|---|
| Name | `map_name` (Frontmatter); `titel` bleibt Seitentitel |
| Map-Label | `map_label` |
| Map-Tags | `map_tags` (Liste, aus `Tag1|Tag2`) |
| Wesen, Status | `wesen`, `status` |
| Kategorie | `kategorie_chronik` |
| Clan, Fraktion, Generation/Rang | `clan`, `fraktion`, `generation_rang` |
| Sekte | `sekte` (sonst aus `clan_sekte` abgeleitet) |
| Notizen | Fließtext der Seite |
| Beziehung (Titel, Beschreibung, Richtung) | Zeile `\| Von \| Typ \| Nach \| Notiz \|` in der passenden Clusterseite unter `wiki/beziehungen/` |

## Regeln
- `notion_id` im Frontmatter ist der stabile Schlüssel der Figur in der Website (Kartenpositionen, Szenen-NPCs). Nie ändern. Neue Figuren: `notion_id: brain-<slug>`.
- Neue Figur: Seite in `wiki/figuren/` (Frontmatter nach Schema, siehe `CLAUDE.md` des Brain), Index und Log nachziehen.
- Archivieren: Seite nach `_archiv/` verschieben, Kantenzeilen entfernen, Verweise prüfen.
- Weicht `vorher` vom Stand im Brain ab: Schritt nicht ausführen, Konflikt melden.
