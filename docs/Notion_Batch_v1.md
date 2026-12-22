# Notion-Stapel (Batch) · Format `kbn-notion-batch/1`

Stand: 06.12.2026 · Website-Version 1.26.0

Der Storyteller ändert die Beziehungskarte auf der Website nicht direkt in Notion. Jede Änderung geht als Zeile in die Tabelle `st_map_changes` (Puffer). Die Karte zeigt sie als Überlagerung. Wenn der Storyteller den Stapel übergibt („Stapel kopieren“), übernimmt ihn Claude mit den Notion-Werkzeugen in die Datenbanken **NPCs** und **Beziehungen**. Die Website selbst schreibt nie nach Notion (der Notion-Schlüssel der Edge Function hat nur Leserechte).

## Ablauf

1. Karte öffnen, Modus „Bearbeitung“, NPCs und Beziehungen ändern, anlegen oder zum Löschen vormerken. Markierungen: `＋` neu, `✎` geändert, `✕` zum Löschen.
2. Feld „Änderungen für Notion“ unter der Karte prüfen, einzelne Vormerkungen mit „Verwerfen“ entfernen.
3. „Stapel kopieren“ und im Chat einfügen (oder „Als Datei laden“ und die Datei geben).
4. Claude führt die Schritte in Notion aus und berichtet je Schritt: ok, Konflikt oder Fehler.
5. In der Website „Als übernommen markieren“. Die Karte liest Notion danach frisch.

## Aufbau

```json
{
  "format": "kbn-notion-batch/1",
  "erzeugt": "2026-12-06T12:00:00.000Z",
  "datenquellen": { "npcs": "collection://43d92643-...", "beziehungen": "collection://51381fc5-..." },
  "hinweise": ["…"],
  "schritte": [
    { "nr": 1, "id": "<uuid>", "aktion": "npc_create", "seite": null, "bezeichnung": "Neuer Spitzel",
      "setze": { "Name": "Neuer Spitzel", "Wesen": "Sterblicher", "Sekte": "Unabhaengig", "Map-Tags": "", "Notizen": "" },
      "vorher": {} },
    { "nr": 2, "aktion": "npc_update", "seite": "<Notion-Seiten-ID ohne Bindestriche>", "bezeichnung": "Balthasar",
      "setze": { "Status": "Tot" }, "vorher": { "Status": "Aktiv" } }
  ]
}
```

| Feld | Bedeutung |
|---|---|
| `aktion` | `npc_create`, `npc_update`, `rel_create`, `rel_update`, `rel_delete`, `npc_delete` |
| `seite` | Notion-Seiten-ID (32 Zeichen, ohne Bindestriche). Bei `*_create` `null` |
| `setze` | Notion-Eigenschaften, die gesetzt werden. Nur diese ändern. Ein leerer Text oder eine leere Liste leert die Eigenschaft |
| `vorher` | Notion-Stand beim Vormerken, zur Konfliktprüfung. Weicht die Seite ab, Schritt nicht ausführen, melden |
| `id` | Kennung der Vormerkung. Andere Schritte verweisen mit `ref:<id>` auf den NPC, den `npc_create` anlegt |

Reihenfolge der Schritte: `npc_create`, `npc_update`, `rel_create`, `rel_update`, `rel_delete`, `npc_delete`. So existieren neue NPCs, bevor Beziehungen auf sie zeigen, und Beziehungen werden vor ihrem NPC archiviert.

## Eigenschaften

**NPCs** (Datenquelle `collection://43d92643-5cc1-44f9-b12b-8977a87767f4`): `Name` (Titel), `Wesen`, `Sekte` (`Unabhaengig` ohne Umlaut), `Status`, `Kategorie`, `Clan`, `Generation/Rang`, `Fraktion`, `Map-Label`, `Map-Tags` (Trenner `|`), `Notizen`. Auswahlwerte: Wesen Kindred, Sterblicher, Ghoul, Wight, Geist, Werwolf. Status Aktiv, Tot, Verschollen, Gefangen. Kategorie Kernfigur, Nebenfigur, Statist.

**Beziehungen** (Datenquelle `collection://51381fc5-6079-4b3d-bfe7-94a65ead1c6d`): `Beziehung` (Titel, Form `Von → Nach: Beschriftung`, ohne Beschriftung `Von → Nach`), `Von` und `Nach` (Klartext, Map-Label), `Von (NPC)` und `Nach (NPC)` (Relationen zu NPCs, Liste mit einer Seiten-ID oder `ref:<id>`; leer bei Orten und Organisationen), `Richtung` (gerichtet, wechselseitig, ungerichtet), `Beschreibung`.

## Regeln für die Ausführung

- Vor jedem Schritt die Seite lesen und `vorher` vergleichen (Konflikt = nicht ausführen).
- Unbekannte Auswahlwerte nicht in Notion neu anlegen, sondern melden.
- „Archivieren“ heißt Papierkorb, nicht endgültig löschen. Vor dem Archivieren eines NPC dessen Beziehungen prüfen und melden.
- Zeilenumbrüche in `Notizen` und `Beschreibung` als echte Zeilenumbrüche schreiben.
