# Kiel by Night · Technische Dokumentation

Stand: 19.12.2026 · gilt für Website-Version 1.38.0 (siehe `CHANGELOG.md`)

Dieses Dokument ist ein **lebendes Dokument**. Es wird bei jeder Änderung an Funktionen, Rechten, Datenbank, Edge Function oder Betrieb mitgepflegt. Jede Änderung steht unten in der Änderungsliste. Die Bedienung beschreibt das [Benutzerhandbuch](Benutzerhandbuch.md).

## 1. Überblick

Chronik-Website für die VTM-V5-Chronik „Kiel by Night“. Es gibt zwei Rollen: **Storyteller (ST)** und **Spieler**. Die Seite ist statisch (kein Build-Schritt) und läuft auf GitHub Pages. Login, Daten, Dateien und Realtime liefert Supabase. Die NPCs und Beziehungen der Chronik liegen seit 1.33.0 im Brain-Repo (`LuciusGR/vtm-brain`), werden per Workflow in die Tabelle `brain_cache` geschoben und nur für den ST über die Edge Function `brain-proxy` gelesen. Notion wird nicht mehr verwendet; die Abschnitte unten, die Notion nennen, beschreiben den Stand bis 1.32.0 (Verlauf), maßgeblich ist Abschnitt 7a.

```mermaid
flowchart LR
  B["Browser<br/>Website aus web/"] -->|HTTPS| P["GitHub Pages"]
  B -->|"supabase-js: Auth, REST, Realtime, Storage"| S[("Supabase<br/>Postgres + RLS, Storage, Auth")]
  B -->|"functions.invoke (nur ST)"| F["Edge Function notion-proxy"]
  F -->|"nur Lesen"| N["Notion<br/>NPCs, Beziehungen"]
  F -->|"Cache schreiben (service_role)"| S
  G["GitHub Actions"] -->|"Deploy web/"| P
  G -->|"ping_write() 2x täglich"| S
```

| Baustein | Wert |
|---|---|
| Website | https://luciusgr.github.io/kiel-by-night/ |
| Repository (öffentlich) | https://github.com/LuciusGR/kiel-by-night (Branch `main`) |
| Supabase-Projekt | Ref `ueiqslwzpjzfpexiwtbb`, Region eu-central-1 (Frankfurt), Free-Plan |
| Supabase-URL | https://ueiqslwzpjzfpexiwtbb.supabase.co |
| Edge Function | `/functions/v1/notion-proxy` |
| Bibliotheken (lokal in `web/vendor/`) | cytoscape 3.33.1 (Script-Tag), @supabase/supabase-js 2.45.4 (ESM-Import in `core.js`, mit esbuild aus dem npm-Paket gebündelt: `esbuild in.js --bundle --format=esm --minify`). Schriften lokal in `web/fonts/` |
| Schriften | Google Fonts (Alegreya Sans, IBM Plex Mono, Libre Caslon Display) |

## 2. Repository-Aufbau

```
web/                         Frontend ohne Build-Schritt
  index.html                 Rahmen, lädt cytoscape und js/app.js
  css/theme.css              Design (hell/dunkel per Variablen)
  css/theme-v5.css           Stil „Rulebook“ (Look der V5-Regelbücher), nur aktiv bei <html data-style="rulebook">
  js/config.js               Supabase-URL und öffentlicher Key (kein Geheimnis)
  js/app.js                  Start, Anmeldung, Navigation, Theme, Passwort-Dialog
  js/core.js                 Supabase-Client, Zustand S, Router (go/render), Profile/Charaktere laden
  js/lib.js                  DOM-Helfer h(), Toast, Fehlermeldungen, guard(), Datumsformate
  js/rules_v5.js             Regeldaten des Creators (14 Clans, Disziplinen mit Amalgam-Kräften, Jagdtypen, Vorteile, Loresheets, Pfade)
  js/creator_logic.js        Regelprüfung und Bogenableitung des Creators (rein, ohne DOM)
  js/views/*.js              ein Modul pro Bereich (siehe Abschnitt 4)
supabase/migrations/         Schema, Rechte, Storage, Startdaten und spätere Änderungen
supabase/functions/notion-proxy/index.ts   Edge Function
supabase/config.toml         verify_jwt = false für notion-proxy
.github/workflows/           pages.yml (Deploy), keepalive.yml (Ping)
docs/                        Setup-Anleitung (versioniert), Review v1.0, diese Doku, Benutzerhandbuch
tests/                       RLS-Tests, Function-Test, Browser-Smoke-Test
```

## 3. Konten und Anmeldung

- **Selbstregistrierung ist aus** (Supabase: *Authentication → Sign In / Providers → Allow new users to sign up* = aus). Nur der Anbieter *Email* ist aktiv. Konten legt der ST im Dashboard an.
- **Benutzername statt E-Mail:** Supabase Auth braucht eine E-Mail als Kennung. Die Website zeigt ein Feld „Benutzername“ und macht daraus intern `name@kbn.invalid` (`toLoginEmail` in `app.js`, `.invalid` kann nie eine echte Adresse sein, es werden keine Mails verschickt). Erlaubt sind 2 bis 32 Zeichen: Kleinbuchstaben, Zahlen, Punkt, Minus, Unterstrich. Eine eingetippte Adresse mit `@` geht unverändert durch (alte Konten).
- **Mitgliedschaft = Profil.** Ein Konto ohne Eintrag in `public.profiles` sieht nichts (alle Policies verlangen `is_member()`). Profile entstehen **nicht** automatisch.
- **Konto anlegen:** Dashboard → *Authentication → Users → Add user → Create new user*. E-Mail `benutzername@kbn.invalid`, Passwort, **Auto Confirm User** anhaken. Danach im SQL-Editor das Profil anlegen:
  ```sql
  insert into public.profiles (id, display_name, role) values ('<UID des Kontos>', 'Anzeigename', 'player');
  update public.characters set owner_id = '<UID>' where clan = '<Clan>';
  ```
- **Adresse eines Kontos ändern:** Das Dashboard bietet das nicht an. Per SQL `auth.users.email` und `auth.identities.identity_data->>'email'` gemeinsam ändern (`provider_id` ist die Konto-ID und bleibt).
- **Passwort:** Jede Person ändert es selbst in der Kopfzeile („Passwort“). Eine Passwort-vergessen-Mail gibt es nicht (Pseudo-Adressen). Vergessen: Konto im Dashboard löschen und neu anlegen (UID ändert sich, Profil und Charakter-Zuordnung neu setzen) oder Passwort per SQL setzen (nicht getestet).
- **Aktuelle Konten:** `storyteller` (Roland, Rolle st), `lukas` (Tremere), `johana` (Ventrue). Damien Dark (Malkavian) folgt, sein Charakter hat noch keinen Besitzer.

## 4. Frontend

Reine ES-Module ohne Bundler. Alle Texte kommen als Textknoten in den DOM (`h()` in `lib.js`), nirgends `innerHTML` mit Nutzerdaten. Die Symbole der Karten entstehen als Data-URI beziehungsweise CSS-Maske aus festen Pfaden in `map.js`.

### 4.1 Start und Router
- `app.js` prüft `config.js`, holt die Sitzung, lädt Profile und Charaktere und ruft `go(view)`. Ohne Sitzung erscheint das Login-Formular. Ohne Profil erscheint „Für dieses Konto gibt es kein Profil“.
- `core.js` hält den Zustand `S` (Nutzer, `isST`, Profile, Charaktere, aktuelle Ansicht, Aufräumfunktionen). `go(view, arg, opts)` ruft zuerst alle Aufräumfunktionen (zum Beispiel ausstehende Speicherungen) und rendert dann die Ansicht.
- **Adressen und Verlauf (seit 1.14.0):** Die Adresse hat die Form `#bereich` oder `#bereich/schlüssel`. `ROUTE_KEY` in `core.js` legt je Bereich fest, welches Feld von `S.arg` in der Adresse steht: `chars` und `chronicles` → `id`, `wiki` → `page`, `sessions` → `session`, `private` → `id`, `search` → `q`, `st` → `tab`, `scenes` → `mode`, `play` → `session`. `toHash()` und `parseHash()` wandeln um. `go()` legt mit `pushState` einen Verlaufseintrag an (`{ replace: true }` ersetzt ihn), `setRoute(arg, push)` führt die Adresse innerhalb eines Bereichs nach, ohne neu zu zeichnen (gewählte Wiki-Seite mit Verlaufseintrag, aufgeklappte Session und Suchbegriff ohne). `app.js` hört auf `popstate` und `hashchange` (`syncFromHash()`), vergleicht mit `S.route` und zeigt den Bereich zur Adresse. Beim Start wird die Adresse ausgewertet, ein Direktlink übersteht also Anmeldung und Neuladen. Andere Felder von `S.arg` (zum Beispiel `focus`) stehen nicht in der Adresse.
- `renderNav()` setzt den Seitentitel („Wiki · Kiel by Night“), holt den aktuellen Reiter in die Mitte der Leiste und setzt die Klassen `more-left` und `more-right` (Verlauf am Rand, `navFade()`).
- Gültige Ansichten: `start`, `chars`, `chronicles`, `sessions`, `map`, `wiki`, `docs`, `search`, `manual`, `private` (nur Spieler) sowie für den ST `st`, `scenes` und `play`. Die drei ST-Ansichten teilen sich den Reiter „Storyteller“ der Kopfleiste (`ST_VIEWS` und `stTabs()` in `views/sttabs.js`).
- `render()` zeigt nach 150 ms einen Ladebalken unter der Kopfzeile (`#loadbar`), bis die Ansicht ihre Daten hat. `enterInner()` in `app.js` führt die Marken `kbn-seen:<Konto>` und `kbn-seen-prev:<Konto>` in `localStorage` (neuer Besuch nach 30 Minuten Pause) und setzt `S.lastVisit`.

### 4.2 Ansichten (`web/js/views/`)

| Datei | Bereich | Wichtiges |
|---|---|---|
| `overview.js` | Übersicht | `nextBox()` (früheste Session mit `play_date` ab heute; seit 1.32.0 mit „In den Kalender“ über `sessionIcs()` aus `web/js/ics.js` und `rsvpBox()` für Zu- und Absagen aus `session_rsvps`), `recapBox()` (seit 1.32.0: letzte gespielte Session, fünf Zeilen aus `session_info.summary`, eigene Notizen, Ambition/Desire/Touchstones eigener Charaktere), Charakterkarten, „Letzte Änderungen“ aus Wiki, Dokumenten, Session-Notizen (RLS blendet Verstecktes aus) mit Schild „Neu“ für Einträge anderer seit `S.lastVisit`, für den ST `todoBox()` (Lücken und offene Szenen). Ausschnitte ohne Wiki-Klammern (`plainLinks()`) |
| `play.js` | Spielabend (nur ST) | `#play/<Session>`: eine Szene groß mit Status-Knöpfen und Weiterblättern, Coterie mit Hunger, Health und Willpower zum Anklicken (`patchSheet()` lädt den Bogen frisch, ändert ein Feld, speichert; Auffrischen alle 30 Sekunden), ST-Notiz je Session als eigene `private_notes`-Zeile mit Titel „Spielabend · Session N“ |
| `dicelog.js` | Würfelprotokoll (`#dice`, alle) | `postRoll()` schreibt einen Wurf nach `dice_rolls` (genutzt von `dicePanel()` in `characters.js` und vom NPC-Wurf), `openRequests(characterId)` liefert offene Anforderungen, `rollCard()` zeichnet einen Wurf. Live über `watchTables("kbn-dice", …)`. ST-Werkzeuge (`stTools()`): anfordern, NPC-Wurf, Protokoll leeren. Urteilstext aus `verdictText()` in `dice.js` |
| `sttabs.js` | Reiter des ST-Bereichs | `stTabs(active)`: Beziehungskarte, Szenen, Spielabend, Private Spielernotizen, Gruppe |
| `characters.js` | Charaktere | V5-Bogen als ein JSON-Dokument (`characters.sheet`). **Modi Ansicht (Standard) und Bearbeitung**. Autospeichern 800 ms nach der letzten Eingabe, beim Zurückschalten oder Verlassen sofort. Nur ST: `newCharForm()` (anlegen), `charAdmin()` (Spieler zuordnen, löschen) und `xpForm()` (XP vergeben). Seit 1.15.0 im Bogen-JSON: `merits` (Liste `{ name, kind, dots }`), `xplog` (Liste `{ d, t, n }`), `portrait` (`{ id, path }` eines Bild-Dokuments, Anzeige über signierte Adresse, `portraitImg()`). `sectionNav()` (Sprungmarken), `dicePanel()` (Würfeln, Regeln in `web/js/dice.js`), Vorschlagsliste `CLANS`. Speichern prüft `updated_at` (Abschnitt 4.6) |
| `search.js` | Suche | Lädt alle lesbaren Tabellen einmal und sucht im Browser (alle Wörter müssen vorkommen, ab zwei Zeichen). Treffer je Bereich mit Ausschnitt (`snippet()`), Sprung per `go()`. RLS entscheidet, was gefunden wird; `scenes` und `scene_npcs` lädt nur der ST |
| `sessions.js` | Sessions | Liste aufklappbarer Zeilen (`details.session-item`), je Session eine. Höchstens eine ist offen, ihr Inhalt (Notizen, `infoBlock()`, Szenenblock) wird erst beim Aufklappen aufgebaut. Beim Start ist die neueste offen, `S.arg.session` öffnet eine bestimmte und scrollt dorthin. Beim Aufklappen springt die Seite an den Anfang der Session (`scrollIntoView` im `toggle`-Handler, `scroll-margin-top` aus `--top-h`). Jede Person schreibt einen eigenen Abschnitt, der ST bearbeitet alle. Ein Abschnitt ist ein `details.entry` (`entry()`), anfangs zu, mit Autor, Datum und Textanfang in der Zeile; offene Abschnitte merkt sich `openNotes` bis zum Verlassen des Bereichs. Text mit Verweisen (`richText()`), Entwürfe über `bindDraft()`, Schild „Entwurf“ je Zeile (`hasDraft()`). Titel und Spieldatum in `sessions`. Dazu `infoBlock()` (Chronik, Kapitel, Ingame-Datum, Zusammenfassung aus `session_info`) und für den ST der Szenenblock |
| `chronicles.js` | Chroniken | Liste und Zeitleiste (Chronik → Kapitel → Sessions). Der ST legt an, bearbeitet, verwaltet Kapitel und ordnet Sessions zu. Lädt `chronicles`, `chapters`, `session_info`, `sessions`, `session_notes` |
| `scenepool.js` | Szenen (nur ST) | Reiter „Szenen“ des ST-Bereichs (`#scenes`): Vorrat, Zugeordnet, Alle, Suche und „Fäden“ (`threadsView()`: alle `threads` über alle Szenen, offen solange eine Szene offen oder verschoben ist; seit 1.32.0 gruppiert nach `threadKey()` aus `web/js/threads_logic.js`, mit Umbenennen, Vereinheitlichen und Zusammenführen ähnlicher Fäden über `renameInScenes()`; Test `tests/threads_test.mjs`). Nutzt `sceneBoard()` aus `scenes.js`. Spieler bekommen nur einen Hinweis |
| `scenes.js` | Szenenkarten (nur ST) | Block in der Session-Ansicht: Karten, Status, Reihenfolge, Bearbeiten, Import (`parseScenes`, Vorschau, NPC-Abgleich `matchNpc`), `sceneMentions` für die ST-Karte |
| `private.js` | Privat | Private Notizen (Spieler), Adresse `#private/<id>`, Entwürfe; der ST liest und ändert sie im Storyteller-Bereich |
| `playermap.js` | Spielerkarte | gemeinsame Karte (Knoten, Kanten, Positionen), Realtime für Knoten und Kanten. Detailfeld zeigt verknüpfte Dokumente (`nodeExtras`), `S.arg.focus` wählt einen Knoten aus |
| `doclinks.js` | Dokument-Verknüpfungen | `docLinksBox(scope, key, label, canEdit)`: Liste der verknüpften Dokumente im Detailfeld eines Knotens, Auswahl und „Verknüpfen“ nur bei `canEdit` (Spielerkarte: Modus Bearbeitung; Storytellerkarte: immer) |
| `mapchanges.js` | Puffer der ST-Karte | Datenbankzugriff auf `st_map_changes` (`queueCreate`, `queueUpdate`, `queueDelete`, `discard`) und das Feld „Änderungen für Notion“ (`changesPanel()`); reine Logik (Notion-Eigenschaften, Unterschied, Überlagerung, Stapel) in `web/js/mapchanges_logic.js` |
| `map.js` | Kartenansicht | von Spielerkarte und ST-Karte genutzt (Cytoscape). Auswahl „Symbolstil" (`select#map-symstyle`) |
| `../glyphs.js` | Symbolstile der Karten | `STYLES` (holzschnitt, sigil, spritzer: Umriss, Zierlinien, Symbole je Art), `nodeFaceUri()`, `glyphIcon()`, `frameClip()`, `getStyleId()`/`setStyleId()` (`localStorage` `kbn_symstyle`, Standard `spritzer`) |
| `storyteller.js` | Storyteller | Beziehungskarte aus Notion (lesend; Änderungen gehen über den Puffer `st_map_changes`, `notionSource()`), private Spielernotizen (`stPrivate()`: lesen, ändern, löschen) und Gruppe (`stGroup()`: Anzeigenamen und Rollen ändern, Profil zu einer User-ID anlegen, Sicherung als JSON (`backup()`, Format `kbn-backup/1`, alle für den ST lesbaren Tabellen, ohne Dateien); `revealDialog()` überträgt einen NPC mit gewählten Angaben (Typ, Sekte, Beschreibung) auf die Spielerkarte; kein Löschen von Profilen, weil `session_notes`, `private_notes` und `documents` per `on delete cascade` mitgingen) |
| `wiki.js` | Wiki | Kategorien, Tags, Verweise `[[Seitentitel]]`, Adresse `#wiki/<Seiten-ID>` (`openPage()`), Entwürfe, Verlauf aus `wiki_page_versions` (`historyBox()`, ansehen und wiederherstellen; fehlt die Tabelle, bleibt der Block weg). Seit 1.32.0 `tocBox()` (Gliederung ab drei Überschriften) und `backlinkBox()` („Verlinkt von“), Logik in `web/js/wiki_logic.js` (`linkTitles()`, `backlinksOf()`, `headingsOf()`, Test `tests/wiki_test.mjs`) |
| `docs.js` | Dokumente | Upload und Öffnen über signierte URLs, Titel und Beschreibung nachträglich ändern (`editForm()`), verknüpfte Karten-Elemente als Chips (`linkChips()`), `S.arg.focus` scrollt zu einem Dokument und hebt es hervor |
| `manual.js` | Anleitung | Zeigt `docs/Benutzerhandbuch.md` live aus GitHub (Abschnitt 4.12). Für alle Rollen |

### 4.3 Charakterbogen
- JSON-Felder: `attr` (9 Attribute 1–5), `skills` (je `{v, spec}`), `disc` (`[{name, lvl, powers}]`), `health` und `wp` (Arrays 0/1/2 = leer/oberflächlich/schwer), `hunger`, `humanity`, `stains`, `bp`, `xpTotal`, `xpSpent`, seit 1.32.0 `goals` (Ziele `{ t, kind, done, d }`) und `history` (Änderungsprotokoll `{ d, by, ch }`, geschrieben in `flush()` über `sheetDiff()`/`addHistory()` aus `web/js/sheet_history.js` und in `xpForm()`, Anzeige `historyPanel()`) und Textfelder (concept, ambition, desire, predator, sire, generation, resonance, touchstones, advantages, notes). Health = Stamina + 3, Willpower = Composure + Resolve. `normSheet()` ergänzt fehlende Felder.
- `name` und `clan` liegen als eigene Spalten. Gespeichert wird immer der ganze Bogen (**der letzte Speicherstand gewinnt**).
- Bearbeiten dürfen Besitzer und ST. Ohne Recht gibt es nur die Ansicht ohne Umschalter.
- Zahlenfelder (Blood Potency, XP) zeichnen den Bogen nicht neu, nur „XP frei“ wird nachgeführt.
- **Würfeln oben (seit 1.37.0):** `diceWrap` steht in `viewSheet()` vor `quickWrap` und `wrap`. Der ST-Wurf mit Attribut, Fertigkeit und Disziplin ist `complexRoll()` in `dicelog.js` (importiert `ATTR`, `SKILLS`, `normSheet` aus `characters.js`, Modulzyklus nur zur Laufzeit), Test U342.
- **Schnellleiste (seit 1.32.0):** `quickBar()` in `viewSheet()`, sichtbar wenn `canEdit` (auch im Modus Ansicht). Logik in `web/js/quick_logic.js` (`damage()`, `heal()`, `rouse()`, `snapshot()`/`restore()`, `summary()`; Test `node tests/quick_test.mjs`). `damage()` ordnet den Tracker wie auf dem Papierbogen (schwer, oberflächlich, leer) und wandelt bei vollem Tracker oberflächlich in schwer. Rückgängig-Stapel (20) nur im Speicher der Seite. `dicePanel(s, c, apply)` bekommt dieselben Aktionen (`apply.rouse`, `apply.spendWp`), damit Rouse Check und Willenskraft-Neuwurf eintragen; `drawSheet()` zeichnet Bogen und Leiste neu, ohne das Würfelergebnis zu verlieren.

### 4.4 Karten (`map.js`)
- `MapView(root, src)` bekommt eine Quelle `src` (Laden, Speichern der Positionen, optional Schreibfunktionen und Realtime). Die **Spielerkarte** ist bearbeitbar und schreibt direkt. Die **ST-Karte** liest aus Notion und ist über den **Puffer** bearbeitbar (4.15); `src.freeLayout` lässt Verschieben und „Neu anordnen“ auch in der Ansicht zu. Weitere optionale Haken der Quelle: `types`, `nodeFields`, `formNote`, `descLabel`, `canEditNode`, `canDeleteNode`, `noDeleteText`, `deleteLabel`; Knoten und Kanten mit `pending` (`new`, `edit`, `delete`) werden markiert (Präfix, `underlay`, gestrichelt).
- **Modi Ansicht (Standard) und Bearbeitung** nur bei bearbeitbaren Karten. In der Ansicht sind Anlegen, Bearbeiten, Löschen, Verschieben (`autoungrabify`) und „Neu anordnen“ gesperrt. Suche, Filter und Auswählen bleiben. Die Suche zeigt alle Treffer als Liste aus `<details>`-Einträgen im Seitenfeld, zugeklappt bei mehr als einem Treffer, offen bei genau einem (`resultsView()`).
- **Vollbild:** Knopf „Vollbild“ in `.map-tools` setzt `map-full` auf `.map-grid` (`position:fixed`, füllt das Fenster, Knotenliste ausgeblendet, am Handy erscheint das Detailfeld nur als Einblendung) und ruft, wo verfügbar, `requestFullscreen()` auf. Beenden über Knopf, Esc oder Verlassen des Browser-Vollbilds; `cy.resize()` und `cy.fit()` danach. `onCleanup` stellt `body.map-lock` und den Browser-Vollbildmodus zurück.
- **Feste Anordnungen (`src.presetLayouts`):** Eine Quelle kann Anordnungen `{ label, title, positions }` mitgeben, `positions` = Anzeigename → `[x, y]`. `map.js` zeigt je Eintrag einen Knopf neben „Neu anordnen“ (gleiche Sichtbarkeit) und setzt mit `applyPreset()` alle Knoten, deren Anzeigename vorkommt, speichert sie über `queuePos` und setzt Knoten ohne Eintrag (neu oder umbenannt) in freie Nähe ihrer platzierten Nachbarn (Mindestabstand 190 × 110), ohne Nachbarn in eine Reihe unter die Karte. Die Storytellerkarte nutzt das für „Cluster-Anordnung“ (`views/stlayout.js`, `ST_CLUSTER_LAYOUT`, Stand 06.12.2026, 128 Knoten in 12 Gruppen). Schlüssel ist der Anzeigename, nicht die Notion-Id; wird ein NPC in Notion umbenannt, fällt er auf die Nachbar-Regel zurück, bis die Tabelle angepasst ist.
- Cytoscape wird mit `layout: preset` gestartet. Sonst legt die Bibliothek ein Raster über die gespeicherten Positionen. Fehlende Positionen werden zufällig im sichtbaren Bereich gesetzt, die Erstanordnung (Cose-Layout) wird gespeichert.
- Positionen: Tabelle `map_positions` (scope `player` oder `st`, Schlüssel = Knoten-ID bzw. Notion-ID ohne Bindestriche oder `lbl:<Text>`). Schreiben gebündelt 700 ms nach dem Ziehen, Rest beim Verlassen der Ansicht. Andere sehen Positionsänderungen erst nach Neuladen.
- Beide Karten (seit 1.17.0): **Symbol je Wesen, Farbe je Sekte**. Knoten sind seit 1.18.0 keine Kreise mehr, seit 1.19.0 gibt es drei umschaltbare Stile in `glyphs.js` (`STYLES`: Holzschnitt, Sigil, Spritzer, je eigener Umriss und eigener Symbolsatz, `NODE_SIZE` 44). Der ganze Knoten ist ein SVG-Bild, das `nodeFaceUri()` zusammensetzt (Umriss mit Rand aus `darken()`, Symbol aus `STYLES[…].g` im 24×24-Raster, Farbe schwarz oder weiß je Helligkeit der Fläche über `inkOn()`, Bruchlinie bei Toten, Doppelrahmen bei Spielercharakteren, Zusatzrahmen bei Auswahl) und als `background-image` setzt (`background-fit: contain`; das SVG trägt `width`/`height`, sonst gibt Chrome ihm 300×150 und Cytoscape setzt es verschoben und angeschnitten ein), Zwischenspeicher je Zustand. Grund: Cytoscape 3.33 wirft bei `shape: polygon` mit `border-width` einen Fehler (`hasMiterBounds`). Der Knoten ist deshalb ein Polygon ohne Füllung und ohne `border-width` (`shape-polygon-points` aus `framePolygon()`, gleicher Umriss wie das Bild, damit die Pfeile der Kanten am sichtbaren Rand enden), `background-color` trägt weiter die Sektenfarbe aus `sectColor()` und `SECT_TOK`. Legende und Typ-Filter nutzen dieselben Pfade als CSS-Maske (`glyphIcon()` aus `glyphs.js`, Klasse `.glyph`), also ohne `innerHTML`. Neue Typen bekommen die Raute (`sonst`), neue Symbole gehören in `GLYPH`. Knotendaten tragen `sect` (normalisiert über `normSect()`). Tote abgedunkelt, Spielercharakter mit Doppelring. „Auf Spielerkarte“ legt nur den Namen an (`ensurePlayerNode()` in `storyteller.js`: `type` bleibt leer, die Spieler tragen ihn selbst ein; keine Beschreibung, keine Tags), bei Verbindungen ohne Beschriftung.

- Typ eines Knotens (Spielerkarte): `select#nf-type` mit Standardtypen, vorhandenen Typen, „— ohne Typ —“ und „＋ Neuer Typ …“ (`input#nf-type-new`, Pflicht bei dieser Wahl).
- Detailfeld: `src.nodeExtras(n, id, nodes, { edit })` liefert zusätzliche Bausteine (Szenen-Vorkommen, Dokumente). `edit` ist wahr bei bearbeitbarer Karte im Modus Bearbeitung. `src.focus` wählt nach dem Laden einen Knoten aus (`selectNode()`).

### 4.5 Dokumente
- Privater Bucket `documents`, Pfad `<uploader-uuid>/<zufall>-<bereinigter-name>`. Erlaubt: PDF, PNG, JPEG, WEBP, GIF, TXT, Markdown, höchstens 20 MB (Bucket-Limit und Prüfung im Browser). `documents` führt Titel, Beschreibung, Pfad, Größe, `draft` und Uploader. Öffnen über signierte URL (1 Stunde), Bildvorschau ebenso.
- **Verknüpfungen mit Karten:** Tabelle `document_links` (`scope` `player` oder `st`, `node_key` = Knoten-ID der Spielerkarte bzw. Notion-ID des NPC, `label` = Name zum Zeitpunkt des Verknüpfens). Sprung von der Karte: `go("docs", { focus: <Dokument-ID> })`. Sprung vom Dokument: `go("map", { focus: <Knoten-ID> })` bzw. `go("st", { tab: "map", focus: <Notion-ID> })`. `docs.js` zeigt `st`-Verknüpfungen nur dem ST (zusätzlich zu RLS). Fehlt die Tabelle noch, bleibt die Liste leer.
- **Bild drehen (seit 1.32.0):** Für JPEG, PNG und WEBP (`ROTATABLE` in `docs.js`) zeigt das Formular eine Vorschau mit „Drehen ↻“ (`data-rotate`, je Klick 90 Grad). `rotated(file)` zeichnet das Bild beim Hochladen gedreht auf ein Canvas und erzeugt eine neue Datei mit gleichem Namen und Typ. GIF bleibt ungedreht (Animation ginge verloren). Browser U339.

### 4.6 Sonstiges
- **Speichern mit Netz (seit 1.15.0, `core.js`):** `saveChecked(table, row, patch, okMsg)` schreibt nur, wenn `updated_at` noch dem geladenen Wert entspricht (`.eq("updated_at", …)`, Rückgabe über `.select("id")`). Kommt keine Zeile zurück, fragt `ask()` (Dialog in `lib.js`), ob überschrieben werden soll. Genutzt für Session-Notizen, private Notizen und Wiki-Seiten. Der Charakterbogen macht dasselbe in `flush()` und zeigt bei Konflikt einen Hinweis mit „Neu laden“ und „Überschreiben“. `deleteWithUndo(table, row, after)` löscht und bietet acht Sekunden „Rückgängig“ (`toast(msg, bad, { label, run })`), das die Zeile unverändert wieder anlegt (bei fremden Wiki-Seiten mit dem ST als Ersteller, weil die Policy `created_by = auth.uid()` verlangt).
- **Formatierung (`wikilinks.js`):** `formatInto(out, text, link)` setzt Text zeilenweise: `**fett**`, `*kursiv*`, `[[Titel]]`, Zeilenanfang `# `, `## `, `### ` als Zwischenüberschrift (`.fmt-h`), `- ` oder `* ` als Aufzählungspunkt (`.fmt-li`). Alles als DOM-Knoten, kein `innerHTML`. `richText()` und `body()` im Wiki nutzen es.
- **Live (Realtime, `core.js` `watchTables()`):** Sessions (`session_notes`, `sessions`, `session_info`), Wiki (`wiki_pages`) und Spielabend (`characters`) abonnieren Änderungen und laden neu. Ist ein Editor offen, erscheint nur ein Hinweis. Ohne Migration `20261112120000` kommen keine Ereignisse, die Seite verhält sich dann wie zuvor.
- **Speichern beim Verbergen (seit 1.32.0):** `onHide(fn)` in `lib.js` (`visibilitychange` auf hidden und `pagehide`) nutzen `characters.js`, `creator.js` und `map.js` (Positionen), um offene Änderungen sofort zu schreiben. `sb` in `core.js` hat einen eigenen `fetch`, der bei verborgener Seite schreibenden Anfragen unter 60 KB `keepalive: true` mitgibt. Test U325.
- **Würfeln (`web/js/dice.js`):** `rollPool(pool, hunger)`, `evaluate(roll, difficulty)`, `rerollWillpower(roll)`, `d10()` (Zufall aus `crypto.getRandomValues`, ohne Schieflage). Reine Funktionen, Test `node tests/dice_test.mjs`. Würfelanimation (seit 1.35.0): `web/js/dice_anim.js` zeichnet ein Vollbild-Canvas (`data-dice-anim`, `pointer-events:none`, `aria-hidden`), aufgerufen aus `postRoll()` in `dicelog.js`; `symbolFor()` und `bannerFor()` sind rein und in `tests/dice_anim_test.mjs` getestet. Pool im Bogen (`dicePanel` in `characters.js`, seit 1.34.1): Attribut + optionale Fertigkeit (oder zweites Attribut) + optionale Disziplin + Modifikator, getrennte Auswahlen `#dice-skill` und `#dice-disc`.
- **Karte:** Farben je Sekte in `SECT_TOK` (`map.js`): Camarilla `--slate`, Anarch `--rust`, Sabbat `--blood`, Unabhängig `--teal`, Second Inquisition `--plum`, sonst `--grey`. Unter 900 px ist das Detailfeld eine Einblendung am unteren Rand (`.map-panel.sheet-open`, `closeSheet()`). `drawNodeList()` liefert alle Knoten als Liste für Tastatur und Screenreader. `src.canDeleteNode(n)` blendet „Löschen“ aus (Spielerkarte: Spielercharaktere nur ST).
- **Entwürfe (seit 1.14.0, `lib.js`):** `bindDraft(key, { name: Feld })` schreibt bei jeder Eingabe den Inhalt der Felder nach `localStorage` (`kbn-draft:<Konto-ID>:<Art>:<ID>`, Schlüssel aus `draftKey()` in `core.js`), stellt ihn beim nächsten Öffnen wieder her und liefert `{ notice, clear }`. `clear()` nach Speichern, Abbrechen oder Löschen. Ein `MutationObserver` meldet per Toast, wenn ein Editor mit ungespeichertem Text aus der Seite verschwindet. Genutzt in `sessions.js` (`note:<id>` bzw. `note:new:<Session>`), `wiki.js` (`wiki:<id>`, `wiki:new`), `private.js` (`priv:<id>`, `priv:new`) und im Szenen-Editor (`scene:<id>`, ohne NPC-Zeilen und Chronik-Auswahl). Entwürfe liegen nur im Browser, nie in der Datenbank.
- **Verweise außerhalb des Wikis (`wikilinks.js`):** `richText(text, attrs)` zeigt Text sofort und ersetzt `[[Titel]]` nach dem Laden der Seitentitel (`wikiTitles()`, 60 Sekunden Cache, `forgetWikiTitles()` nach Änderungen im Wiki) durch einen Link `go("wiki", { page })`. Genutzt für Session-Notizen, Zusammenfassungen und private Notizen.
- **Wischen (`swipe.js`):** `mountSwipe(nav)` hört auf Touch-Ereignisse am Fenster. Ein waagerechter Wisch (mindestens 70 px, höchstens 700 ms, waagerechter Anteil mindestens doppelt so groß wie der senkrechte) klickt den Nachbar-Reiter in `#nav` an. Ausgenommen: Start in `input`, `textarea`, `select`, `.map-canvas`, `nav.tabs`, `dialog`, in seitlich scrollbaren Elementen, in den äußeren 24 px des Bildschirms, bei markiertem Text oder offenem Dialog. Mit der Klasse `no-swipe` lässt sich ein Bereich ausnehmen. `html, body { overscroll-behavior-x: none }` verhindert, dass Chromium mit Touch beim seitlichen Überziehen zusätzlich „Zurück“ auslöst. Ein kurzes Einblenden (`swipe-next`, `swipe-prev`, nur Deckkraft, damit Cytoscape die Lage der Karte richtig misst) entfällt bei „Bewegung reduzieren“.
- **Handy (`theme.css`, Block „v1.14“):** Unter 600 px steht die Kopfzeile in einer Zeile, Theme, Passwort und Abmelden liegen hinter „Menü“ (`.who-toggle`, `.who-items`, Klasse `open`, schließt bei Klick außerhalb, Escape und Bereichswechsel). `app.js` schreibt die Höhe der Kopfzeile als `--top-h` nach `:root` (`ResizeObserver`), Sprungziele nutzen sie als `scroll-margin-top`. `revealOnNarrow(el, maxWidth, block)` scrollt bei einspaltigem Layout zum Detailbereich (Karte 900 px, Wiki 1000 px, Privat 860 px). Unter 600 px oder bei `pointer:coarse` sind Knöpfe mindestens 40 px hoch, Punkte und Kästchen des Bogens 28 px.
- Theme hell/dunkel/automatisch (`data-theme`, gemerkt in `localStorage` `kbn-theme`).
- Fehlertexte aus PostgREST-Codes in `lib.js` (`errMsg`), Rückfragen vor Löschen (`confirmBtn`).

### 4.7 Szenen-Import

Format `kbn-scenes/1`, Beschreibung in `docs/Szenenformat_v1.md`. `parseScenes()` prüft die Datei vollständig (Fehlerliste, nichts wird gespeichert) und normalisiert sie. NPC-Namen werden gegen die NPC-Liste der Edge Function `notion-proxy` abgeglichen (`loadNotionNpcs()`, Antwort aus dem Cache, `refresh: false`). Bei Treffer wird die **Notion-ID** in `scene_npcs.notion_id` gespeichert. Der Import hängt neue Szenen hinten an und wählt gleichnamige Szenen der Session ab, er ersetzt nie von allein. Schreibt die Datenbank mittendrin nicht mehr, bleiben schon angelegte Szenen bestehen (kein Rollback, der Aufruf läuft über einzelne API-Anfragen). Die ST-Karte öffnet mit `go("st", { focus: notionId })` direkt einen Knoten (`MapView`: `src.focus`).

### 4.8 Szenen-Vorrat

Szenen ohne Session haben `session_number = null` (Vorrat). `sceneBoard({ session, mode })` in `scenes.js` zeigt je nach Aufruf die Szenen einer Session (`sceneBlock(n)`, `mode` leer) oder im Tab Szenen die Ansichten `pool`, `assigned` und `all`. `relocate()` ordnet zu, verschiebt und legt zurück in den Vorrat (setzt `session_number` und hängt die Position hinten an, `maxPosition()`). Die Auswahl der Sessions kommt aus `sessions`, `session_info`, `session_notes` und `scenes` (`loadSessionNumbers()`), dazu „Session N+1 (neu)“. Der Import im Tab Szenen legt immer im Vorrat an, in einer Session-Ansicht in dieser Session. `session` in der Datei ist optional (`parseScenes()`). Die Suche filtert im Browser (`setQuery()`), die Pfeile für die Reihenfolge sind bei Suche und in den Ansichten „Zugeordnet“ und „Alle“ ausgeblendet.

### 4.11 Migrationen automatisch einspielen (`db-migrate`)

Edge Function `supabase/functions/db-migrate/index.ts`, Aufrufskript `tools/db-migrate.mjs` (`status`, `apply <name> [--dry-run]`, `baseline --through <name>`). Die Function verbindet sich über die eingebaute `SUPABASE_DB_URL` mit der Datenbank und führt eine Migrationsdatei aus.

- **Schutz:** Ohne Secret `MIGRATE_TOKEN` (mindestens 32 Zeichen) ist sie abgeschaltet (503), der Schlüssel wird in konstanter Zeit verglichen. Es läuft nur `supabase/migrations/<name>.sql` des Repos `LuciusGR/kiel-by-night` unter einem festen Commit (`sha`). Die Function prüft über die GitHub-API (`compare/<sha>...main`), dass der Commit auf `main` liegt, lädt die Datei unter diesem Commit von `raw.githubusercontent.com` und vergleicht deren SHA-256 mit dem mitgeschickten Wert (das Skript zeigt vorher SQL und Hash an). Der Name muss `^\d{14}_[a-z0-9_]+$` entsprechen (keine Pfadtricks). Datei höchstens 1 MB, Anfrage höchstens 64 KB.
- **Ablauf:** Jede Migration läuft in **einer Transaktion** (mit Advisory Lock gegen parallele Läufe) und wird danach in `kbn_admin.migrations` vermerkt. Das Schema `kbn_admin` wird bei Bedarf angelegt, `anon` und `authenticated` haben keine Rechte darauf, und es ist nicht in der API freigegeben. Eine vermerkte Migration läuft nie ein zweites Mal (409). Ein SQL-Fehler rollt alles zurück (500 mit Fehlercode, Meldung und Position). `dry_run: true` führt die Migration aus und rollt sie zurück, es wird nichts vermerkt.
- **Baseline:** Bereits von Hand angewendete Migrationen werden einmalig mit `baseline` vermerkt (prüft nur, dass die Dateien auf `main` liegen, führt nichts aus).
- **Grenzen:** `CREATE INDEX CONCURRENTLY` und andere Befehle, die keine Transaktion vertragen, gehen so nicht. Die GitHub-API ohne Anmeldung hat ein Ratenlimit (60 Anfragen je Stunde und IP); optional Secret `GITHUB_TOKEN` setzen. Die Function ist ein mächtiger Zugang: Wer `MIGRATE_TOKEN` hat **und** auf `main` schreiben kann, kann SQL in die Produktion bringen. Bei Verdacht Secret ändern oder löschen, dann ist der Weg zu.
- **Einrichten (einmalig, macht der Nutzer):** (1) Schlüssel erzeugen (mindestens 32 Zeichen, z. B. `openssl rand -hex 32`). (2) Dashboard → Edge Functions → neue Function `db-migrate`, Inhalt von `index.ts` einfügen, JWT-Prüfung aus, deployen. (3) Secret `MIGRATE_TOKEN` setzen. (4) Denselben Wert als `KBN_MIGRATE_TOKEN` in der Claude-Umgebung hinterlegen (die Supabase-Domain ist dort schon freigegeben). (5) Einmal `baseline --through <letzte von Hand angewendete Migration>`.
- **Test:** `node tests/db_migrate_test.mjs` (Node 22, Datenbank und GitHub im Speicher, 17 Fälle).

### 4.10 Karten-Export (CSV, Excel)

`MapView` zeigt „Herunterladen“ (`details.export-menu`): Bild (.png) über `mapPng(cy, !!src.legend)` in `map.js` (`cy.png({ output: "blob-promise", full: true, scale: 2, bg: --surface })` für die ganze Karte, dann auf einem Canvas ein Legendenstreifen darunter: Symbole je Art über `nodeFaceUri()` in Grau, Sektenfarben im Umriss aus `framePolygon()`, Listen `LEGEND_TYPES` und `SEKTEN` wie die Legende auf der Seite; ohne Bibliothek), Excel mit den Blättern Knoten und Verbindungen oder je eine CSV. Die Tabellen baut `mapTables()` in `web/js/export.js` aus den geladenen Knoten und Kanten (Verbindungen mit Namen, Knoten mit Anzahl der Verbindungen, ID als letzte Spalte; bei der ST-Karte zusätzlich Kategorie und Verstorben). `toCsv()` schreibt UTF-8 mit BOM und Semikolon (deutsches Excel) und entschärft Zellen, die mit `= + - @` beginnen, mit einem vorangestellten `'`. `toXlsx()` schreibt eine schlichte .xlsx von Hand (ZIP ohne Kompression, Textzellen, fette Kopfzeile, fixierte erste Zeile), ohne Bibliothek und ohne CDN. Der Export liest nur, was die Person ohnehin sieht, es gibt kein neues Recht. Quelle gibt den Dateinamen über `src.exportName` vor. Test: `node tests/export_test.mjs`.

### 4.9 Szenen-Import ohne Hochladen (`scene-import`)

Edge Function `supabase/functions/scene-import/index.ts`. Sie nimmt eine Szenendatei `kbn-scenes/1` per `POST` entgegen und legt die Szenen an, damit Claude sie aus einer Chronik-Datei (Markdown) direkt einspielen kann. Aufruf: Header `x-import-token`, optional `?dry_run=1` (prüft und gleicht ab, schreibt nichts). Aufrufskript: `tools/import-scenes.mjs`.

- **Sicherheit:** Das Gateway prüft kein JWT (`verify_jwt = false` in `supabase/config.toml`), die Function prüft jeden Aufruf selbst gegen das Secret `IMPORT_TOKEN` (Vergleich in konstanter Zeit). Ist das Secret leer oder kürzer als 32 Zeichen, ist die Function abgeschaltet (503). Die Function legt nur neue Zeilen in `scenes` und `scene_npcs` an. Sie ändert und löscht nichts Vorhandenes (außer einer Szene, deren NPC-Zeilen nicht gespeichert werden konnten, die nimmt sie zurück). Sie liest `chronicles`, `session_info`, `scenes` (Titel, Position) und `notion_cache` (NPC-Liste). Grenzen: Datei höchstens 2 MB, 100 Szenen, Texte 20 000 Zeichen.
- **Regeln wie beim Hochladen:** vollständige Prüfung vor dem Schreiben (`parseScenes` ist in der Function nachgebaut, bei Änderungen am Format beide anpassen), neue Szenen hinten angehängt, gleichnamige Szenen derselben Chronik im Ziel werden übersprungen, NPC-Abgleich wie `matchNpc` (exakt auf Name oder Map-Label, sonst eindeutiger Teiltreffer) gegen den Cache der ST-Karte.
- **Chronik:** `chronik` in der Datei muss dem Titel einer Chronik entsprechen (ohne Beachtung der Schreibweise), sonst Antwort 422 `unknown_chronicle` mit den vorhandenen Titeln. Fehlt `chronik`, gilt bei einer Session deren Chronik aus `session_info`, sonst keine.
- **Einrichten (einmalig, macht der Nutzer):** (1) Migrationen `20261022120500` und `20261022120600` im SQL-Editor anwenden (die zweite gibt `service_role` die nötigen Rechte, in diesem Projekt bekommt es neue Tabellen nicht automatisch). (2) Supabase → Edge Functions → neue Function `scene-import`, Inhalt von `index.ts` einfügen, JWT-Prüfung aus (wie bei `notion-proxy`). (3) Unter Secrets `IMPORT_TOKEN` setzen (zufällig, mindestens 32 Zeichen, z. B. `openssl rand -hex 32`). (4) Denselben Wert als Umgebungsvariable `KBN_IMPORT_TOKEN` in der Claude-Umgebung hinterlegen, und die Domain des Supabase-Projekts in der Netzwerkfreigabe der Umgebung erlauben. Den Schlüssel nie ins Repo. Bei Verdacht auf Missbrauch: Secret ändern oder löschen, dann ist der Weg sofort zu.
- **Test:** `node tests/scene_import_test.mjs` (Node 22, Datenbank im Speicher, 21 Fälle).

## 5. Datenbank (Supabase Postgres)

| Tabelle | Inhalt |
|---|---|
| `profiles` | `id` (= Auth-Konto), `display_name`, `role` (`st` oder `player`) |
| `characters` | `owner_id`, `name`, `clan`, `sheet` (jsonb), `sort`, seit 1.24.0 `status` (`draft`, `submitted`, `approved`, Standard `approved`), `visible` (Standard `true`), `st_feedback`, `submitted_at`, `creation` (jsonb, Rohdaten des Creators) |
| `sessions` | `number` (Schlüssel), `title`, `play_date` |
| `session_notes` | `session_number`, `author_id`, `body` |
| `private_notes` | `owner_id`, `title`, `body` |
| `wiki_categories` | `name`, `sort`, `st_only`, `created_by` |
| `wiki_pages` | `category_id`, `title`, `tags`, `body`, `created_by` (unveränderlich), `updated_by`, `st_only` (Seite nur für den ST, seit 1.10.0) |
| `documents` | Metadaten zu Dateien im Bucket, `draft` |
| `document_links` | `document_id` (Cascade), `scope` (`player`, `st`), `node_key`, `label`, `created_by`. Eindeutig je (`document_id`, `scope`, `node_key`) |
| `player_map_nodes` | `label` (eindeutig ohne Groß/Klein), `type`, `tags`, `description`, `is_pc`, `character_id` |
| `wiki_page_versions` | frühere Stände einer Wiki-Seite (seit 1.15.0): `page_id` (Cascade), `title`, `body`, `tags`, `saved_at`, `saved_by`. Schreibt nur der Trigger `wiki_pages_keep_version` (bei Änderung von Titel, Text oder Tags, höchstens 30 je Seite) |
| `player_map_edges` | `from_node`, `to_node`, `label`, `direction` (directed, mutual, undirected), `description` |
| `map_positions` | `scope`, `node_key`, `x`, `y` |
| `chronicles` | `title`, `description`, `status` (`draft`, `running`, `done`), `started_on`, `sort` |
| `chapters` | `chronicle_id`, `number` (je Chronik eindeutig), `title` |
| `session_info` | `session_number` (Schlüssel), `chronicle_id`, `chapter_id` (beide `on delete set null`), `ingame_date`, `summary`. Nur der ST schreibt |
| `scenes` | `session_number` (null = Vorrat), `chronicle_id` (Chronik, null = ohne, bei gelöschter Chronik bleibt die Szene), `position`, `title`, `place`, `mood`, `goal`, `antagonist`, `outcomes` und `threads` (jsonb-Listen), `body`, `details`, `status` (`open`, `played`, `skipped`, `postponed`). Nur ST |
| `scene_npcs` | `scene_id` (Cascade), `notion_id` (Schlüssel zur ST-Karte), `name` (Rückfall), `motivation` (gilt nur für diese Szene). Nur ST |
| `dice_rolls` | Würfelprotokoll (seit 1.30.0): `user_id`, `character_id` (set null), `who`, `kind` (`pool`, `reroll`, `rouse`), `label`, `pool`, `hunger`, `normal_dice`, `hunger_dice` (int[]), `difficulty`, `successes`, `win`, `critical`, `messy`, `bestial`, `request_id` (set null). Trigger `dice_rolls_check` prüft Werte (1 bis 10, Zahl passt zu Pool und Hunger) und berechnet die Ergebnisfelder neu |
| `dice_requests` | vom ST angeforderte Würfe: `created_by`, `character_id` (null = alle, Cascade), `label`, `difficulty`. „Offen“ ist eine Anforderung, solange kein `dice_rolls` mit ihrer `request_id` vorliegt (bei „alle“: je Person); keine Statusspalte |
| `session_rsvps` | Zu- und Absagen (seit 1.32.0): Schlüssel `session_number` + `user_id`, `status` (`yes`, `maybe`, `no`), `note` (bis 200 Zeichen), `updated_at`. Löschen der Session löscht die Antworten |
| `brain_cache` | genau eine Zeile (`id = 1`): `payload` (jsonb: `npcs`, `rels`) und `fetched_at`; ersetzt seit 1.33.0 `notion_cache` (mit 1.36.0 gelöscht) |
| `st_map_changes` | Puffer für Änderungen an der ST-Karte (nur ST): `kind` (`npc_create`, `npc_update`, `npc_delete`, `rel_create`, `rel_update`, `rel_delete`), `target` (Notion-Seiten-ID, bei `*_create` leer, per Prüfung erzwungen), `target_label`, `payload` (Notion-Eigenschaften, nur der Unterschied), `before` (Stand davor), `status` (`pending`, `applied`), `note`, `created_by`, `applied_at`. Index `(status, created_at)` |

**Funktionen** (alle `security definer` mit festem `search_path`): `is_st()`, `is_member()`, `wiki_category_visible(uuid)`, `ping_write()` (schreibt `public.keepalive` und liefert `ok:<Zähler>`, `volatile`, für den Keepalive). **Trigger:** `player_node_links_cleanup` (entfernt Verknüpfungen eines gelöschten Spielerkarten-Knotens), `touch_updated` (`updated_at`), `wiki_touch` (hält `created_by` unveränderlich), `wiki_pages_guard_visibility` (nur ST setzt `st_only`), `profiles_guard` (nur der ST ändert Rollen, nicht die eigene). **Realtime:** nur `player_map_nodes` und `player_map_edges`.

### Migrationen (in dieser Reihenfolge anwenden, nie ändern, Änderungen kommen als neue Datei)

| Datei | Inhalt |
|---|---|
| `20261020120000_schema_v1_0.sql` | Tabellen, Hilfsfunktionen, Trigger |
| `20261020120100_rls_v1_0.sql` | GRANTs, RLS, Policies, Realtime |
| `20261020120200_storage_v1_0.sql` | Bucket `documents` und Datei-Policies |
| `20261020120300_seed_v1_0.sql` | 3 Charaktere, Spielerkarten-Knoten, Wiki-Kategorien |
| `20261020120400_notion_cache_service_role_v1_0.sql` | `service_role` darf `notion_cache` schreiben |
| `20261021120000_st_admin_v1_1.sql` | Storyteller als Administrator |
| `20261022120000_chronicles_v1_4.sql` | Chroniken, Kapitel, Session-Infos, Szenenkarten mit Rechten |
| `20261022120100_chronicles_grants_v1_4.sql` | entzieht `anon` und den Zusatzrechten die Default Privileges der neuen Tabellen |
| `20261022120200_scenes_pool_v1_5.sql` | `scenes.session_number` darf null sein (Szenen-Vorrat) |
| `20261023130000_wiki_page_visibility_v1_10.sql` | `wiki_pages.st_only`; Lesen, Anlegen und Ändern versteckter Seiten nur ST; Trigger lässt nur den ST `st_only` setzen |
| `20261022120300_documents_edit_v1_6.sql` | Dokumente: Spalten-GRANT für UPDATE (title, description, draft), Policy `documents_update_own` |
| `20261022120500_scenes_chronicle_v1_8.sql` | `scenes.chronicle_id` (Fremdschlüssel auf `chronicles`, `on delete set null`) und Index, Rechte unverändert |
| `20261022120600_scene_import_grants_v1_9.sql` | `service_role` darf für `scene-import` Chroniken und Session-Infos lesen, Szenen lesen, anlegen und löschen, NPC-Zeilen lesen und anlegen (sonst nichts) |
| `20261023120000_player_map_sect_v1_9.sql` | `player_map_nodes.sect` (Sekte, CHECK auf die fünf Sekten oder leer), Rechte unverändert |
| `20261022120400_document_links_v1_7.sql` | Tabelle `document_links` mit Rechten (nur SELECT, INSERT, DELETE), drei Policies, Trigger `player_node_links_cleanup` |
| `20261206140000_drop_ping_v1_25.sql` | Entfernt die Funktion `ping()` (ungenutzt seit 1.20.0, gab die Anzahl der Profile preis) |
| `20261206150000_st_map_changes_v1_26.sql` | Tabelle `st_map_changes` (RLS, eine Policy `st_map_changes_all` nur für den ST, `anon` ohne Rechte, Trigger `touch_updated`). Policies 68 → 69 |
| `20261213120100_wiki_regeln_xp_haven_v1_29.sql` | Kategorie „Regeln“ mit 6 Wiki-Seiten (nur Daten; durch `20261213130000` ersetzt) |
| `20261217120000_dice_log_v1_30.sql` | Tabellen `dice_rolls` und `dice_requests` mit Rechten, 6 Policies, Trigger `dice_rolls_check`, Realtime (nur Schema, keine Daten) |
| `20261218060000_session_rsvp_v1_32.sql` | Tabelle `session_rsvps` mit Rechten (SELECT, INSERT, UPDATE, DELETE für `authenticated`, `anon` ohne), 4 Policies. Policies 75 → 79 (nur Schema, keine Daten) |
| `20261213130000_wiki_themen_v1_29_1.sql` | Wiki-Seiten thematisch neu geordnet: Kategorie „Disziplinen“ (15 Seiten) und „Regeln“ (5 Seiten), ersetzt die Seiten der v1.29-Migration (nur Daten, kein Schema) |
| `20261206120000_keepalive_write_v1_20.sql` | Tabelle `keepalive` (eine Zeile, RLS ohne Policy, keine Rechte für `anon` und `authenticated`) und Funktion `ping_write()` (nur `anon` darf ausführen). Policies bleiben bei 68 |
| `20261206130000_character_creator_v1_24.sql` | Charakter-Creator: Spalten `status`, `visible`, `st_feedback`, `submitted_at`, `creation` an `characters`; Policies `characters_select`, `characters_insert`, `characters_delete` ersetzen `characters_select`, `characters_insert_st`, `characters_delete_st` (weiter 68 Policies); Trigger `characters_guard`; Funktion `return_character(uuid, text)` (nur ST, `security definer`); Index `characters_status_idx` |
| `20261112120000_guards_history_v1_15.sql` | Policy `pmn_delete` (Spielercharakter-Knoten löscht nur der ST) und Trigger `player_map_nodes_guard_pc` (`is_pc` ändert nur der ST); Tabelle `wiki_page_versions` mit Policy `wiki_page_versions_select` und Trigger `wiki_pages_keep_version`; Realtime zusätzlich für `session_notes`, `sessions`, `session_info`, `wiki_pages`, `characters`. Jetzt 68 Policies |

Anwenden: Supabase-Dashboard → *SQL Editor* (jede Datei ganz einfügen, Run) oder `npx supabase db push`. Der SQL-Editor führt ein Skript als eine Transaktion aus. **Achtung bei neuen Tabellen:** Supabase vergibt auf neue Tabellen in `public` automatisch alle Rechte an `anon` und `authenticated` (Default Privileges). Jede Migration mit neuen Tabellen muss sie wieder entziehen und gezielt vergeben. `tests/mock_supabase.sql` bildet die Default Privileges nach, so fängt der Rechte-Test (R191, R192) einen vergessenen Entzug ab.

## 6. Rechte

Grundsatz: `anon` darf nichts außer `ping_write()`. `authenticated` bekommt Tabellenrechte, RLS schränkt je Zeile ein. **Mitglied** = hat ein Profil, **ST** = `role = 'st'`.

| Daten | Lesen | Schreiben |
|---|---|---|
| `profiles` | Mitglieder | Anzeigename: jede Person selbst. ST: Anzeigename und Rolle aller (nicht die eigene Rolle), Profile anlegen und löschen (nicht das eigene) |
| `characters` | Besitzer: eigene Zeilen in jedem Status. ST: eingereichte und freigegebene. Übrige Mitglieder: nur `approved` und `visible`. Entwürfe sieht nur der Besitzer (auch der ST nicht) | Besitzer und ST ändern (Trigger `characters_guard`, siehe 4.14); Mitglieder legen nur eigene Entwürfe an und löschen nur eigene Entwürfe; ST legt an und löscht |
| `sessions` | Mitglieder | Mitglieder; Löschen ST |
| `session_notes` | Mitglieder | eigene; ST alle (auch im Namen anderer anlegen) |
| `private_notes` | Besitzer und ST | Besitzer; ST alle |
| `wiki_categories` | Mitglieder (`st_only` nur ST) | Mitglieder legen an (nicht `st_only`); umbenennen und löschen nur ST |
| `wiki_pages` | je Kategorie sichtbar; mit `st_only` nur ST | in sichtbaren Kategorien anlegen und ändern; `st_only` setzen und ändern nur ST (Trigger `wiki_pages_guard_visibility`); löschen Ersteller und ST |
| `documents` | Mitglieder (Entwürfe nur ST) | anlegen Mitglieder (Entwurf nur ST); Titel und Beschreibung ändern Uploader (nur eigene, veröffentlichte) und ST; Entwurf/Freigabe ST; löschen Uploader und ST. Das Spalten-GRANT erlaubt UPDATE nur auf `title`, `description`, `draft` |
| `document_links` | `player`: Mitglieder, `st`: ST (jeweils nur zu sichtbaren Dokumenten) | anlegen: `created_by` = eigene ID, `player` Mitglieder, `st` ST; löschen: `player` Mitglieder, `st` ST. Kein UPDATE |
| `dice_rolls` | alle Mitglieder | anlegen: nur eigene (`user_id` = Konto), `character_id` nur eigener Charakter oder ST; Trigger rechnet das Ergebnis nach; ändern: niemand; löschen: ST |
| `dice_requests` | alle Mitglieder | anlegen und löschen: ST |
| `session_rsvps` | alle Mitglieder | eigene Antwort anlegen, ändern, löschen; der ST löscht zusätzlich fremde |
| `player_map_*` | Mitglieder | Mitglieder; Knoten mit `is_pc` löscht nur der ST, `is_pc` ändert nur der ST (seit Migration `20261112120000`) |
| `wiki_page_versions` | wer die Seite sieht | niemand direkt (nur der Trigger) |
| `map_positions` | `player`: Mitglieder, `st`: ST | wie Lesen |
| `chronicles` | Mitglieder (Entwürfe nur ST) | ST |
| `chapters` | Mitglieder, soweit die Chronik sichtbar ist | ST |
| `session_info` | Mitglieder, soweit die Chronik sichtbar ist (ohne Chronik: alle) | ST |
| `scenes`, `scene_npcs` | ST | ST |
| `brain_cache` | ST (nur lesen) | ST liest direkt; geschrieben nur von `brain-import` über `service_role` |
| `st_map_changes` | ST | ST |
| Storage `documents` | eigener Ordner, ST alles, Mitglieder: Dateien zu freigegebenen Dokumenten | hochladen: eigener Ordner (ST jeder Ordner); löschen: eigener Ordner und ST |

Wichtig: Die Spalte `role` ist per Spalten-GRANT änderbar. Der Trigger `profiles_guard` lässt Änderungen nur dem ST zu (nicht an der eigenen Rolle). Ohne ihn könnte ein Spieler sich selbst zum ST machen. Der Trigger greift nicht im SQL-Editor und bei `service_role` (`auth.uid()` ist leer).

## 7a. Brain statt Notion (seit 1.33.0)

- **Datenfluss:** Brain-Seiten (`wiki/figuren`, Tabellen in `wiki/beziehungen`) → `tools/brain-to-cache.mjs` → `tools/brain-push.mjs` → Edge Function `brain-import` (Header `x-export-token`, Secret `EXPORT_TOKEN`) → Tabelle `brain_cache` (id 1, `payload` `{ npcs, rels }`, `fetched_at`) → Edge Function `brain-proxy` (nur ST, `refresh` wird ignoriert) → Browser. `scene-import` liest `brain_cache` für die NPC-Verknüpfung.
- **Stabile Schlüssel:** `npcs[].id` ist die frühere Notion-Seiten-ID (`notion_id` im Frontmatter der Figur); Kartenpositionen (`map_positions`), `scene_npcs.notion_id` und `document_links.node_key` bleiben gültig. Kanten-IDs sind Hashes aus Enden, Richtung und Notiz (`brain-e-…`); ändert sich eine Kante, ändert sich ihre ID.
- **Änderungen auf der ST-Karte** gehen über `st_map_changes` und werden seit 1.38.0 automatisch im Brain umgesetzt (Abschnitt 4.17). Der Stapel zum Kopieren bleibt als Notlösung (`docs/Brain_Batch_v3.md`).
- **Betrieb:** GitHub-Secrets im Brain-Repo `SUPABASE_URL`, `EXPORT_TOKEN` (gleiches Secret wie Spielerkarte-Sync); Supabase-Secret `EXPORT_TOKEN`. Kein Notion-Token mehr nötig.

- **Spielerkarte sichern und wiederherstellen (seit 1.34.0):** `spielerkarte-export` (GET, Token) liefert `kbn-spielerkarte/2` mit allen Spalten und den Positionen (`scope = 'player'`). Der Brain-Workflow „Spielerkarte-Sync“ legt daraus `wiki/beziehungen/spielerkarte-daten.json` an. `spielerkarte-restore` (POST, Token) nimmt diese Datei entgegen: Body `{ apply, replace, data }`; ohne `apply` nur Zusammenfassung, mit `replace` werden zusätzlich Knoten und Kanten gelöscht, die nicht in der Datei stehen (Kanten und Positionen der gelöschten Knoten gehen mit). Aufruf im Brain: `node tools/spielerkarte-restore.mjs [--apply] [--replace] [--file ...]`. Seit dem Zusatz in 1.34.0 gehören auch die verknüpften Dokumente der Spielerkarte dazu (`document_links` mit scope `player`, Dokumentzeilen, Dateien als Base64; je Datei höchstens 3 MB, gesamt 12 MB). Grenzen: Datei höchstens 17 MB, 1000 Knoten, 5000 Kanten; nicht enthalten sind Verknüpfungen der ST-Karte und Dokumente ohne Verknüpfung zur Spielerkarte.

## 7. Edge Function `notion-proxy` (bis 1.32.0, entfernt)

Datei `supabase/functions/notion-proxy/index.ts`, `verify_jwt = false` (Gateway prüft nicht, die Function prüft selbst).

- **Aufruf:** `POST` mit `Authorization: Bearer <JWT des Nutzers>`, Body `{"refresh": true|false}`. Im Browser: `sb.functions.invoke("notion-proxy", { body: { refresh } })`.
- **Ablauf:** (1) Nutzer per `auth.getUser()` prüfen, (2) `is_st()` prüfen, sonst 403, (3) ohne `refresh` den Cache (`notion_cache.id = 1`) liefern, sonst (4) NPCs und Beziehungen aus Notion lesen, (5) Cache mit `service_role` speichern, (6) Antwort `{ npcs, rels, fetched_at, source: "cache"|"notion", warning? }`. Fällt Notion aus, liefert sie den Cache mit `warning`.
- **Fehler:** 401 `unauthorized`, 403 `forbidden`, 405 `method_not_allowed`, 500 `config_missing` / `role_check_failed` / `notion_token_missing`, 502 `notion_failed`.
- **Notion:** Datenquellen NPCs `43d92643-5cc1-44f9-b12b-8977a87767f4` (Datenbank `8b4c5c76db7b4d4db57c7bdc32c652c8`) und Beziehungen `51381fc5-6079-4b3d-bfe7-94a65ead1c6d` (Datenbank `484bef7b8d764db9b1447c06987ea3c8`), überschreibbar per Secret. API `POST /data_sources/{id}/query` (Version 2025-09-03), bei 400/404 Rückfall auf `POST /databases/{id}/query` (2022-06-28). 100 Zeilen pro Seite, 350 ms Pause, bis zu 5 Versuche bei 429/5xx (Retry-After). Es wird **nur gelesen**.
- **Feldzuordnung NPC:** Name, Map-Label (`label`), Map-Tags (`tags`, Trenner `\|`), Notizen (`<br>` wird Zeilenumbruch), Fraktion, Generation/Rang, Clan, Clan/Sekte, Sekte (Form), Status (`Tot` = abgedunkelt), Kategorie, Wesen (Typ und Farbe). **Beziehungen:** Beziehung (Titel), Von, Nach, Von (NPC), Nach (NPC), Beschreibung, Richtung (gerichtet, wechselseitig, ungerichtet). Endpunkte ohne Relation werden über das Label gesucht, sonst entsteht ein Platzhalter-Knoten `lbl:<Text>` („Ohne NPC-Eintrag“).
- **CORS:** erlaubt nur die Herkunft aus dem Secret `ALLOWED_ORIGIN` (`https://luciusgr.github.io`). Ohne das Secret gilt `*`.

## 8. Konfiguration und Secrets (nur Fundorte, keine Werte)

| Wo | Was |
|---|---|
| `web/js/config.js` | `SUPABASE_URL` und `SUPABASE_ANON_KEY` (öffentlicher Publishable-Key, darf im Repo stehen) |
| Supabase → Edge Functions → Secrets | `NOTION_TOKEN` (Notion-Integration, nur Lesen), `ALLOWED_ORIGIN`. `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` stellt Supabase automatisch bereit. Optional: `NOTION_NPC_SOURCE`, `NOTION_NPC_DB`, `NOTION_REL_SOURCE`, `NOTION_REL_DB` |
| Supabase → Edge Functions → notion-proxy → Settings | „Verify JWT with legacy secret“ **aus** |
| GitHub → Settings → Secrets and variables → Actions | `SUPABASE_URL`, `SUPABASE_ANON_KEY` (für den Keepalive) |
| GitHub → Settings → Pages | Source: GitHub Actions |
| Notion → Entwicklertools → Verbindungen | Verbindung „Kiel by Night“: nur „Inhalt lesen“, Zugriff auf die Seite „Kiel by Night“ samt Unterseiten |

Niemals den `service_role`- oder `secret`-Schlüssel ins Repo oder in den Browser schreiben.

## 9. Betrieb

- **Deploy:** Jeder Push auf `main`, der `web/**` oder `pages.yml` ändert, startet `pages.yml` und veröffentlicht den Ordner `web/` (Dauer etwa eine Minute). Browser-Cache zwingt ggf. zu Strg+F5.
- **Keepalive:** `keepalive.yml` ruft zweimal täglich (05:17 und 17:17 UTC) `POST /rest/v1/rpc/ping_write` auf, damit Supabase das Free-Projekt nicht nach 7 Tagen pausiert. Der frühere reine Lese-Ping `ping()` hat am 06.12.2026 die Pause nicht verhindert (alle Läufe grün, Projekt trotzdem pausiert) und ist seit 1.20.1 entfernt. `ping_write()` schreibt bei jedem Aufruf die Zeile `id = 1` in `public.keepalive` (Zähler `n`, `pinged_at`); `anon` darf nur die Funktion ausführen, die Tabelle hat RLS ohne Policy und keine Rechte. Ob Supabase das als Aktivität wertet, ist nicht offiziell belegt. **Reihenfolge:** `tools/db-migrate.mjs` spielt nur Migrationen von `main` ein, der Stand kommt also zuerst nach `main`. Läufe vor dem Einspielen enden mit 404 und sind harmlos. Ein pausiertes Projekt startet nur das Dashboard (*Restore project*), Pings entpausieren nicht. Manuell startbar (Actions → Run workflow). GitHub deaktiviert geplante Workflows nach 60 Tagen ohne Repo-Aktivität, dann in *Actions* wieder einschalten.
- **Notion pflegen:** Änderungen in den Datenbanken NPCs und Beziehungen erscheinen nach „Aus Notion neu laden“ auf der ST-Karte. Neue Felder müssen in `index.ts` (Zuordnung) und `storyteller.js` (`buildGraph`) ergänzt werden.
- **Datenänderungen per SQL** im SQL-Editor, immer mit Blick auf die Profile und Fremdschlüssel (Löschen eines Profils löscht dessen Notizen und Dokument-Einträge).
- **Sicherung:** Im Free-Plan gibt es keine automatische Wiederherstellung (nicht geprüft). Der Storyteller lädt unter „Gruppe“ eine Sicherung als JSON herunter (alle Tabellen, ohne Dateien, Abschnitt 4.2). Das regelmäßig tun und die Datei sicher ablegen.
- **Version 1.15.0 in Betrieb nehmen (einmalig):** (1) Stand nach `main` bringen, Pages veröffentlicht die Seite. (2) Migration einspielen: `node tools/db-migrate.mjs apply 20261112120000_guards_history_v1_15 --dry-run`, dann ohne `--dry-run` (Abschnitt 4.11), oder die Datei im SQL-Editor ausführen. Danach im Dashboard prüfen: 68 Policies, `wiki_page_versions` ohne Rechte für `anon`. Die Reihenfolge ist unkritisch: Die Seite läuft auch ohne Migration, es fehlen dann nur Wiki-Verlauf, Live-Aktualisierung und der Datenbank-Schutz der Spielercharakter-Knoten.

### 4.14 Charakter-Creator und Freischaltung (seit 1.24.0)

- **Dateien:** `web/js/rules_v5.js` (Regeldaten: Clans, Disziplinen mit Kräften der Stufen 1 bis 3, Jagdtypen, Vorteile und Nachteile, Verteilungen), `web/js/creator_logic.js` (reine Funktionen ohne DOM: `defaultCreation`, `normCreation`, `buildSheet(raw)` leitet den Bogen ab, `validate(raw)` liefert Probleme je Schritt mit Stufe `err` oder `warn`), `web/js/views/creator.js` (Ansicht `create`, Route `#create/<id>`, 9 Schritte, Autospeichern 700 ms, `newDraft()`). Tests der Logik: `node tests/creator_test.mjs`.
- **Datenhaltung:** `characters.creation` hält die Rohdaten der Schritte, `characters.sheet` wird bei jeder Änderung daraus neu abgeleitet (der Bogen bleibt so im üblichen Format, die Ansicht `characters.js` ändert nichts). Die Regelprüfung läuft im Browser, die Datenbank prüft nur den Ablauf der Status.
- **Ablauf:** `draft` (nur Besitzer) → `submitted` (ST sieht, Besitzer kann zurückziehen, Bogen gesperrt) → `approved` (Liste). Der ST schaltet frei (`status`, `visible = true`, `st_feedback` leer) oder gibt über `rpc("return_character", { p_id, p_feedback })` an den Spieler zurück (Rückmeldung Pflicht).
- **Warum eine Funktion beim Zurückgeben:** Ein UPDATE mit WHERE prüft die Leserichtlinie auch an der neuen Zeile. Ein zurückgegebener Entwurf ist für den ST unsichtbar, ein normales UPDATE scheitert daher mit 42501. `return_character` läuft als `security definer`, prüft `is_st()` selbst und nur Status `submitted`.
- **Trigger `characters_guard`:** gilt für Mitglieder ohne ST (und `auth.uid() is null` wie Skripte darf alles). Verboten: Besitzer, `visible`, `st_feedback`, `submitted_at` ändern; Statuswechsel außer `draft` → `submitted` (setzt `submitted_at`) und `submitted` → `draft` (zurückziehen); Änderung von Name, Clan, Bogen oder `creation` bei `submitted`. Beim Einfügen werden `visible`, `st_feedback` und `submitted_at` auf Standard gesetzt.
- **Liste (`core.js`, `characters.js`):** `loadChars()` trennt Zeilen in `S.chars` (freigegeben) und `S.pending` (eingereicht, eigene Entwürfe), mit zusätzlichem Filter im Browser. Fehlt `status`, gilt die Zeile als freigegeben, fehlt `visible`, als sichtbar (Seite läuft auch ohne Migration). `statusOf(c)`, `isHidden(c)`. Der ST-Schalter `input[data-vis]` schreibt `visible`. Die Karte „Prüfen“ (`reviewBox`) zeigt Regelprüfung, Rückmeldungsfeld, `data-approve`, `data-return`.
- **Regelquellen (seit 1.27.0):** Grundregelwerk, Players Guide (Clans, Bane-Varianten, Oblivion, Amalgam-Kräfte, Jäger-Typen, Advantages Master List, Caitiff, Thin-Bloods), The Black Hand (Sabbat-Jäger-Typen, Paths of Enlightenment, Ritae), Blood Sigils (Rituale und Formeln der Stufe 1) und Loresheet-Titel aus Grundregelwerk, Anarch, Camarilla und Black Hand. Die Daten stehen als reine Daten in `rules_v5.js`: `CLANS` (mit `src`), `CLAN_VARIANTS`, `DISCIPLINES` (Kräfte je Stufe 1 bis 3, einschließlich Oblivion), `AMALGAM` (Schlüssel `Disziplin|Kraft` mit `amalgam: [Disziplin, Stufe]`, `pre` und `preAny`), `CEREMONIES_L1`, `FORMULAE_L1`, `RITUALS_L1`, `PREDATORS` (24 Typen; `fixed` fester Disziplin-Punkt, `only` Clanliste, `alts` und `alts2` Wahlgruppen, `sabbat`), `ADVANTAGES` (mit `only` für Caitiff, `sabbat`, `group: "Loresheet"`), `LORESHEETS`, `PATHS`, `THIN_MERITS`, `THIN_FLAWS`.
- **Neue Felder in `creation`:** `baneVariant`, `path`, `ceremony`, `formula`, `thinDisc`, `predator.alt2`, `convictions[].path`. `normCreation` füllt sie bei älteren Ständen auf. `finalDisciplines()` berücksichtigt bis zu zwei Jäger-Punkte (`predatorDiscs`) sowie bei Thin-Bloods Discipline Affinity und Thin-Blood Alchemy. `advBlock(c, eintrag)` liefert den Sperrgrund eines Katalogeintrags (Caitiff, Sabbat) und steuert Angebot und Prüfung.
- **Bekannte Grenzen:** Blutlinien, weitere Loresheets und Clan-Coterie-Merits sind freie Eingaben. XP-Bonus für Neonat (15) und Ancilla (35) steht in `xpTotal` und wird später im normalen Bogen ausgegeben. Vorteile und Nachteile aus dem Jagdtyp zählen nicht gegen das Budget 7 und 2.

### 4.12 Anleitung

Der Tab „Anleitung“ (`#manual`, für Spieler und ST) enthält keinen eigenen Text. `manual.js` holt bei jedem Aufruf `docs/Benutzerhandbuch.md` vom Branch `main` über `https://raw.githubusercontent.com/LuciusGR/kiel-by-night/main/docs/Benutzerhandbuch.md` (`fetch` mit `cache: "no-cache"`, 12 s Zeitlimit; die Konstanten stehen am Anfang der Datei). Wer das Handbuch auf `main` ändert, ändert damit die Anleitung, ohne dass die Seite neu ausgeliefert werden muss. GitHubs Raw-Server halten eine Datei bis zu etwa 5 Minuten im Cache, „Neu laden“ in der Ansicht holt sie erneut.

- **Darstellung:** `renderMarkdown()` baut das Markdown als DOM auf (`h()`, kein `innerHTML`, keine Bibliothek). Unterstützt sind Überschriften (die H1 der Datei entfällt, `##` wird zu `h3`, `###` zu `h4`), Absätze, Aufzählungen mit Verschachtelung über die Einrückung, nummerierte Listen, Tabellen, Codeblöcke, Zitate, Trennlinien sowie **fett**, `Code`, `[Text](Ziel)` und bloße `https://`-Adressen. Kursiv, Bilder und HTML werden nicht ausgewertet und erscheinen als Text.
- **Links:** nur `http(s)://`-Adressen werden Links (neuer Tab, `rel="noopener noreferrer"`). Relative Verweise auf Dateien im Repository, `javascript:`, `data:` und `#…` bleiben Text, die Anleitung verweist nirgends auf GitHub. Es gibt auch keinen „Auf GitHub öffnen“-Knopf.
- **Gliederung:** Die Überschriften der Ebene 2 stehen links als Liste „Inhalt“ (am Handy eingeklappt) und springen per `scrollIntoView` zum Abschnitt.
- **Ausfall:** Jede erfolgreich geladene Fassung liegt im `localStorage` (`kbn-manual`). Ist GitHub nicht erreichbar (Ausfall, Werbeblocker, kein Netz), zeigt die Seite diese Fassung mit Datum und Hinweis. Ohne Zwischenspeicher erscheint eine Fehlermeldung (ohne Link) und „Neu laden“.
- **Sicherheit:** Der Inhalt kommt aus dem öffentlichen Repository und ist kein Geheimnis. Eine Änderung an `docs/Benutzerhandbuch.md` auf `main` erscheint ungeprüft in der Seite, deshalb gehören dort weder Zugangsdaten noch interne Betriebsdetails hinein (siehe Abschnitt 12).

### 4.13 Stil „Rulebook“

Voreingestelltes Erscheinungsbild, neben dem der bisherige Look („Klassisch“, nur `theme.css`) wählbar bleibt. `theme-v5.css` wird nach `theme.css` geladen und wirkt nur, wenn `<html data-style="rulebook">` gesetzt ist. Es überschreibt dieselben Variablen (`--paper`, `--surface`, `--ink`, `--sea` …) und ergänzt Schriften und Bausteine. Alle Selektoren beginnen mit `:root[data-style="rulebook"]`, `theme.css` bleibt unverändert und ist der Look „Klassisch“.

- **Auswählen:** Ein Dropdown „Theme“ (`<select id="theme-select">` in `<label class="hbtn theme-pick">`, `themePicker()` in `app.js`, auch vor der Anmeldung sichtbar) wählt direkt eine der sechs Kombinationen aus Stil (Rulebook, Klassisch) und Farbmodus (Auto, Hell, Dunkel): `MODES` = Rulebook Auto, Hell, Dunkel, Klassisch Auto, Hell, Dunkel, Option-Wert `stil:farbmodus`, Anzeige „Rulebook · Auto“ usw. (vorher ein Knopf, der bei jedem Klick weiterschaltete). Gespeichert wird getrennt im `localStorage`: `kbn-theme` (`light`/`dark`, sonst Auto) und `kbn-style` (nicht vorhanden = Rulebook, Voreinstellung auch bei gesperrtem `localStorage`, `classic` = Klassisch). Das Skript im `<head>` von `index.html` setzt `data-theme` und `data-style="rulebook"` vor dem ersten Rendern (kein Aufblitzen). Das Stylesheet hat die Blöcke hell, dunkel (System, `prefers-color-scheme`) und erzwungen dunkel.
- **Karten:** `lib.js` beobachtet neben `data-theme` auch `data-style`, damit die Cytoscape-Karten ihre Farben (`tok()`) neu lesen.
- **Look:** Vorlage sind die V5-Regelbücher. Papierweiß (hell) bzw. Fast-Schwarz (dunkel), Karmesinrot als Akzent (`--sea`), Gold nur sparsam (`--brass`), Titel in Bodoni Moda (Didone, kursiv bei Namen und Marke), Fließtext in EB Garamond, Beschriftungen als gesperrte Versalien in Montserrat (`--f-label`), Haarlinien statt Schatten und Rundungen (`--r: 2px`), rote Reiter an Karten und Artikeln, Zierlinie unter dem Seitenkopf und das Ornament aus verschränkten Dreiecken (`--orn`, SVG als Data-URI) rechts im Seitenkopf, sofern dort keine Knöpfe stehen.
- **Schriften:** `web/fonts/BodoniModa-var.woff2`, `BodoniModa-Italic-var.woff2`, `EBGaramond-var.woff2`, `EBGaramond-Italic-var.woff2`, `Montserrat-var.woff2` (variable Schriften, SIL OFL 1.1, auf Latein zugeschnitten, zusammen rund 420 KB). Sie liegen auf der eigenen Domain, es gibt keine Verbindung zu Google. Der Browser lädt eine Schrift erst, wenn Text sie benutzt, im Stil „Klassisch“ werden sie also nicht geholt. Lizenzhinweise in `web/fonts/LICENSE.md`.
- **Pflege:** Neue Bausteine mit festen Farben oder Schriften brauchen im Rulebook-Stil nur dann eine Regel, wenn sie Variablen umgehen. Kontrast prüfen (Tests U250a und U250b).

### 4.16 Spielerkarte-Export fürs Brain (`spielerkarte-export`, seit 1.31.0)

Edge Function `supabase/functions/spielerkarte-export/index.ts`. `GET` mit Header `x-export-token` (Secret `EXPORT_TOKEN`, Vergleich in konstanter Zeit, mindestens 32 Zeichen, JWT-Prüfung aus) liefert `{ format: "kbn-spielerkarte/1", nodes, edges }` aus `player_map_nodes` und `player_map_edges`. Rechte: Migration `20261217200000_spielerkarte_export_grants_v1_31` (SELECT für `service_role`, sonst nichts). Abnehmer ist `tools/spielerkarte-sync.mjs` samt Workflow im Repo `vtm-brain` (alle 6 Stunden, GitHub-Secrets `SUPABASE_URL` und `SPIELERKARTE_EXPORT_TOKEN`). Einrichten: Secret `EXPORT_TOKEN` in Supabase setzen, denselben Wert als GitHub-Secret hinterlegen.

### 4.17 Automatische Übernahme ins Brain (`brain-apply`, `brain-changes`, seit 1.38.0)

- **Ablauf:** Knopf „Ins Brain übernehmen“ (`mapchanges.js`, `startApply()`) → Edge Function `brain-apply` (JWT, nur ST; `POST https://api.github.com/repos/LuciusGR/vtm-brain/actions/workflows/brain-apply.yml/dispatches`, `ref: main`, Bearer `BRAIN_DISPATCH_TOKEN`) → Workflow „Brain-Übernahme“ im Brain-Repo: `tools/brain-apply.mjs fetch` (GET `brain-changes`) → `tools/apply-batch.mjs` → Commit auf `main` → `tools/brain-push.mjs --push` (Cache) → `tools/brain-apply.mjs ack` (POST `brain-changes`). Die Website fragt danach alle 4 s (höchstens 30 Mal) `st_map_changes` ab und lädt die Karte neu, sobald Vormerkungen übernommen sind.
- **`brain-changes`:** Token `EXPORT_TOKEN` (Header `x-export-token`, wie `brain-import`). `GET` liefert `{ format: "kbn-brain-changes/1", changes }` (nur `status = pending`). `POST { results: [{ id, status: "ok"|"konflikt"|"fehler", note }] }`: `ok` setzt `applied` und `applied_at`, die anderen schreiben nur `note` („Konflikt: …“, „Fehler: …“); jeweils nur auf Zeilen, die noch `pending` sind. Rechte: Migration `20261219150000_brain_changes_v1_38` (SELECT, UPDATE für `service_role`).
- **`brain-apply`:** Secrets `BRAIN_DISPATCH_TOKEN` (Pflicht, sonst 503 mit Hinweis), optional `BRAIN_REPO`, `BRAIN_WORKFLOW`, `BRAIN_REF`. GitHub-Fehler kommen als 502 ohne Token in der Antwort.
- **Reihenfolge im Workflow:** Der Cache geht vor der Rückmeldung an die Website, damit die Karte nach „übernommen“ schon den neuen Stand liest. Schlägt Push oder Cache fehl, bleibt der Lauf rot und die Vormerkungen bleiben offen (ein erneuter Lauf meldet bereits angelegte Figuren als Konflikt).
- **Grenzen:** Eine Kante kennt im Brain nur die Spalte Notiz; Beschriftung und Beschreibung stehen dort zusammen. Eine reine Beschriftungsänderung bei vorhandener Notiz wird als Konflikt gemeldet. Die Kantenkennungen sind Hashes über Enden, Richtung und Notiz; nach jeder Änderung einer Kante ändert sich ihre Kennung (der Cache liefert sie neu).

### 4.15 ST-Karte bearbeiten über den Puffer (`st_map_changes`)

- **Warum:** Notion ist die Quelle der NPCs und Beziehungen, der Notion-Schlüssel der Edge Function hat nur Leserechte. Der Storyteller will auf der Karte ändern, ohne direkt in Notion zu schreiben. Änderungen gehen deshalb in eine Puffertabelle und später als Stapel nach Notion (durch Claude mit den Notion-Werkzeugen). Format und Ausführungsregeln: `docs/Notion_Batch_v1.md`.
- **Ablauf in `notionSource()`:** `load()` liest Notion (nur beim ersten Mal und bei „Aus Notion neu laden“, sonst aus dem Speicher der Ansicht), die offenen Zeilen aus `st_map_changes` und die Positionen. `overlay()` legt die Vormerkungen über das Ergebnis von `buildGraph()` (neue Knoten und Kanten haben die ID `new:<Zeilen-ID>`, betroffene Einträge `pending` und `changeId`). Schreibt der Storyteller, ruft `map.js` `addNode`, `updateNode`, `deleteNode`, `addEdge`, `updateEdge`, `deleteEdge` der Quelle, die in den Puffer schreiben (`views/mapchanges.js`).
- **Nur der Unterschied:** `npcValues()` übersetzt das Formular in Notion-Eigenschaften, `diffProps()` vergleicht mit `npcBefore()` (Notion-Zeile). Bei Beziehungen bildet `relDiff()` den Unterschied; Titel und Endpunkte kommen nur hinein, wenn Beschriftung oder Endpunkte geändert wurden. Bleibt kein Unterschied, entfällt die Vormerkung (Hinweis „Keine Änderung gegenüber Notion“). Pro Eintrag und Art gibt es höchstens eine offene Zeile; Löschen vormerken entfernt offene Änderungen am selben Eintrag.
- **Neue Einträge:** `npc_create` und `rel_create` haben kein `target`. Beziehungen zu einem noch nicht angelegten NPC tragen `ref:<Zeilen-ID>` in `Von (NPC)` bzw. `Nach (NPC)`. Wird der NPC verworfen, entfallen seine neuen Beziehungen (`discardCreate()`). Orte und Organisationen (Knoten `lbl:…`, ohne NPC-Seite) sind nicht änderbar, nur als Endpunkt wählbar (Klartext, leere Relation).
- **Auswahlwerte:** `WESEN`, `STATUS`, `KATEGORIE`, `CLANS` in `mapchanges_logic.js` spiegeln die Notion-Datenbank (Stand 06.12.2026). Ändert sich eine Auswahl in Notion, dort und hier nachziehen. Sekte wird mit Notion-Schreibweise (`Unabhaengig`) gespeichert.
- **Stapel:** `buildBatch()` ordnet `npc_create`, `npc_update`, `rel_create`, `rel_update`, `rel_delete`, `npc_delete` und fügt `hinweise` bei. „Stapel kopieren“ schreibt Text mit JSON-Block in die Zwischenablage (Rückfall: Datei). „Als übernommen markieren“ setzt `status = 'applied'` und `applied_at`, danach lädt die Karte Notion frisch (`reload()`); „wieder öffnen“ stellt `pending` her.
- **Ohne Migration:** `loadChanges()` scheitert, die Karte zeigt „Änderungspuffer nicht verfügbar“ und bleibt lesbar.

## 10. Tests

| Test | Aufruf | Prüft |
|---|---|---|
| RLS | `tests/run_tests.sh` (PostgreSQL 16 mit Nachbau von auth/storage, `tests/mock_supabase.sql`) | Rechte aller Rollen |
| Edge Function | `deno run --allow-net --allow-env --allow-read --allow-sys tests/notion_proxy_test.ts` | Ablauf mit gespieltem Notion und Supabase |
| Browser-Smoke | `cd tests/browser && npm install && npm test` | alle Bereiche, beide Rollen, hell und dunkel (Attrappe von Supabase ohne RLS) |

Die Puffer-Logik der ST-Karte prüft `node tests/mapchanges_test.mjs` (10 Fälle). Der umfangreiche UAT liegt im Repo unter `tests/uat` (Rechte: 347 Fälle auf PGlite, Edge Function `notion-proxy`: 24 Fälle, Browser: 224 Fälle, Würfelregeln: 7 Fälle, Creator-Logik: 20 Fälle in `tests/creator_test.mjs`; Stand 06.12.2026 vor Auslieferung 1.24.0, Gesamtlauf siehe CHANGELOG). Aufruf und Voraussetzungen stehen in `tests/uat/README.md`. Der Bericht dazu liegt beim Skill `kiel-by-night-website`.

## 11. Bekannte Einschränkungen

- Letzter Speicherstand gewinnt bei gleichzeitigem Bearbeiten (Bogen, Wiki, Notizen).
- Adressen gibt es für Bogen, Wiki-Seite, Session, Chronik, private Notiz, Suche und die Reiter von Storyteller und Szenen. Ein gewählter Kartenknoten oder ein hervorgehobenes Dokument steht nicht in der Adresse.
- Entwürfe liegen nur im jeweiligen Browser. Ändert jemand anderes den Eintrag in der Zwischenzeit, überschreibt das Speichern des Entwurfs dessen Stand (wie bisher: letzter Speicherstand gewinnt).
- Die Suche lädt alle lesbaren Tabellen in den Browser. Bei sehr vielen Notizen wird das Öffnen des Bereichs langsamer.
- Konten (Benutzername, Passwort) legt weiterhin nur das Supabase-Dashboard an. Die Seite legt Profile an, löscht aber keine. Eine Edge Function dafür (`account-admin`, Konto anlegen und Passwort setzen durch den ST) wurde gebaut und getestet, aber bewusst nicht übernommen. Sie steht im Verlauf des Repos (Commit `468c0be`), falls sie später gewünscht ist.
- „Neu seit deinem letzten Besuch“ und Entwürfe liegen je Browser, nicht je Konto: Auf einem zweiten Gerät beginnt beides neu.
- Die Sicherung ist ein Abzug zum Aufbewahren. Ein Wiederherstellen aus der Datei gibt es in der Seite nicht, hochgeladene Dateien sind nicht enthalten.
- Die Fäden-Übersicht fasst Schreibweisen zusammen, die sich nur in Groß/Klein, Umlauten, Anführungszeichen oder Satzzeichen am Ende unterscheiden. Andere Abweichungen (z. B. „Brief“ und „Der Brief“) bleiben zwei Fäden, bis man sie umbenennt.
- Die Formatierung deutet Sternchen und Rauten: Ein Text wie `*so*` erscheint kursiv, eine Zeile, die mit `# ` beginnt, als Überschrift. Das gilt auch für ältere Notizen. Seit 1.32.0 hebt ein Rückstrich davor die Wirkung auf (`escapeMarks()` in `wikilinks.js`).
- Keine Content-Security-Policy (GitHub Pages setzt keine Header). Schriften und Bibliotheken liegen lokal (`web/fonts/`, `web/vendor/`); ein Update von supabase-js oder Cytoscape heißt, die Datei in `vendor/` neu zu erzeugen.
- Es gibt bewusst weder Impressum noch Datenschutzerklärung (Entscheidung des Betreibers). `web/js/legal.js` zeigt nur den Hinweis „Inoffizielles Fan-Projekt“ in der Fußzeile.
- Der Tab „Anleitung“ hängt von `raw.githubusercontent.com` ab (bis etwa 5 Minuten Cache, Rückfall auf die zuletzt geladene Fassung im Browser). Wird das Repository privat gemacht oder der Branch umbenannt, zeigt der Tab nur noch die Fehlermeldung.

## 12. Doku pflegen

Bei jeder Änderung an Funktionen, Rechten, Datenbank, Function, Konfiguration oder Betrieb diese Doku **und** das Benutzerhandbuch anpassen, die Änderung unten eintragen und im `CHANGELOG.md` erwähnen. Schema-Änderungen kommen immer als neue Migration, Setup-Anleitung und Review sind versionierte Schnappschüsse (`_vX_Y`). Das Benutzerhandbuch erscheint zusätzlich live im Tab „Anleitung“ (Abschnitt 4.12): Es ist für alle Mitglieder lesbar, deshalb keine Zugangsdaten, Schlüssel oder Betriebsinterna hineinschreiben, und Überschriften der Ebene 2 knapp halten (sie bilden die Gliederung).

## 13. Änderungen an dieser Doku

- **19.12.2026 (Version 1.35.0):** Würfelanimation als Vollbild-Overlay (`dice_anim.js`), Test U341 und `dice_anim_test.mjs`.
- **19.12.2026 (Version 1.34.1):** Würfeln: Disziplin als dritter, optionaler Pool-Bestandteil (getrennte Auswahlen Fertigkeit und Disziplin), Abschnitt Würfeln im Bogen, Test U340.
- **18.12.2026 (Version 1.32.0):** Schnellleiste am Bogen (Abschnitt 4.3), `quick_logic.js`, Test `tests/quick_test.mjs` und Browser U324. Speichern beim Verbergen der Seite (`onHide()`, `keepalive`, Abschnitt 4.6), Einschränkung zu den 800 ms aus Abschnitt 11 entfernt, Browser U325. Wiki: „Verlinkt von“ und Gliederung (`wiki_logic.js`, Browser U326). Fäden: `threads_logic.js`, Umbenennen und Zusammenführen in `scenepool.js`, Vorschläge und Schreibweise beim Speichern in `scenes.js`, Browser U327; Einschränkung in Abschnitt 11 angepasst. Übersicht: `recapBox()`, Browser U328. Änderungsprotokoll im Bogen (`sheet_history.js`, Abschnitt 4.3, Browser U330). Zu- und Absagen: Migration `20261218060000_session_rsvp_v1_32`, Tabelle `session_rsvps` (Policies 75 → 79), `rsvpBox()` in `overview.js`, Kalenderdatei `web/js/ics.js` (Test `tests/ics_test.mjs`), Rechte R499 bis R513, Browser U331. Szenen duplizieren (`scenes.js`, Browser U332), XP-Übersicht `xpOverview()` im Reiter Gruppe (`storyteller.js`, Browser U333), Sicherung enthält `session_rsvps`. Schriftgröße: `fontPicker()` in `app.js`, `kbn-fs` im Speicher des Browsers, `html[data-fs]` in `theme.css` (112,5 % und 125 %, alle Größen in rem), Setzen vor dem ersten Rendern in `index.html`, Browser U334. Bogen als Datei: `web/js/sheet_file.js` (`sheetToFile()`, `parseSheetFile()`, Format `kbn-sheet/1`), Knöpfe in `viewSheet()`, Test `tests/sheet_file_test.mjs`, Browser U335. Ziele am Bogen (`sheet.goals`, `{ t, kind, done, d }`), in `recapBox()` als „Offene Ziele“, Browser U336. Nachtuhr im Spielabend (`play.js`, `web/js/night_clock.js`, Speicher `kbn-clock:<Session>`), Browser U337. Gegner im Kampf im Spielabend (`play.js`, `damage()`/`heal()` aus `quick_logic.js`, Speicher `kbn-foes:<Session>`), Browser U338. Bild vor dem Hochladen drehen (`docs.js`, Abschnitt 4.5), Browser U339. Formatierung mit Rückstrich (`escapeMarks()`/`unescapeMarks()` in `wikilinks.js`, Platzhalter U+E001 bis U+E005), Browser U329. Veralteter Eintrag „kein gemeinsames Würfelprotokoll“ aus Abschnitt 11 entfernt.
- **17.12.2026 (Version 1.30.0):** Gemeinsames Würfelprotokoll: Migration `20261217120000_dice_log_v1_30`, Ansicht `dicelog.js`, Tabellen `dice_rolls` und `dice_requests` (Policies 69 → 75, Realtime 7 → 9 Tabellen), Trigger rechnet Ergebnis nach. Rechte-Tests R470 bis R498, Browser-Tests U321 bis U323. Die Würfel selbst würfelt weiter der Browser; die Datenbank verhindert nur falsche Ergebnisse und unmögliche Werte, nicht manipulierte Würfel.
- **13.12.2026 (Version 1.29.1):** Wiki-Seiten zu V5 thematisch statt nach Buch geordnet: Kräfte, Rituale, Zeremonien und Formeln aller Bücher stehen bei ihrer Disziplin (Buch und Seite im Eintrag), Dubletten zusammengelegt. Migration `20261213130000_wiki_themen_v1_29_1`; die nie eingespielte Datei `20261213120000_wiki_disziplinen_v1_29` entfällt.
- **13.12.2026 (Version 1.29.0):** Wiki mit V5-Regelseiten befüllt: zwei Datenmigrationen (`20261213120000_wiki_disziplinen_v1_29`, `20261213120100_wiki_regeln_xp_haven_v1_29`), Kategorien „Disziplinen“ und „Regeln“, 29 Seiten aus dem Brain (nur offizielle V5-Bücher, Status Entwurf). Seiten ohne Ersteller (`created_by` leer), löschen darf nur der ST. Tabellen der Quelle sind in Aufzählungen umgesetzt, weil `formatInto()` keine Tabellen kennt. Keine Code- und Rechteänderung.
- **06.12.2026 (Version 1.28.0):** Entwürfe löschen: `deleteDraft()` in `creator.js` (Rückfrage, `delete().select("id")`, Meldung bei 0 Zeilen), Knopf `data-delete-draft` an der Karte in `characters.js` (nur eigene Entwürfe) und `data-discard` in der Kopfzeile des Creators. Keine Datenbankänderung, Policy `characters_delete` seit 1.24.0.
- **06.12.2026 (Version 1.27.0):** Charakter-Creator berücksichtigt alle V5-Regelbücher (Abschnitt 4.14): neue Clans, Bane-Varianten, Oblivion und Amalgam-Kräfte, 14 neue Jäger-Typen (8 nur Sabbat), Path of Enlightenment, Master List, Caitiff-Vorteile, Loresheet-Katalog, Thin-Blood-Erweiterungen. Keine Datenbankänderung.
- **06.12.2026 (Version 1.26.0):** ST-Karte über Puffer bearbeitbar: Tabelle `st_map_changes` (Migration `20261206150000`, Policy `st_map_changes_all`, Policies 69), `web/js/mapchanges_logic.js` (Formular ↔ Notion-Eigenschaften, `diffProps`, `relDiff`, `overlay`, `describe`, `buildBatch`), `views/mapchanges.js` (Datenbank, `changesPanel()`), `storyteller.js` (`notionSource()` mit `addNode`, `updateNode`, `deleteNode`, `addEdge`, `updateEdge`, `deleteEdge` auf den Puffer, `undoBtn()`), `map.js` (Haken `types`, `nodeFields`, `freeLayout`, Vormerk-Markierung). Stapelformat `docs/Notion_Batch_v1.md`. Tests R451 bis R465, `tests/mapchanges_test.mjs`, U310 bis U315.
- **06.12.2026 (Version 1.25.0):** Zusammenführung: `ping()` entfernt (Migration `20261206140000`, vorher 1.20.1), Rechte-Tests R05, R137, R193 angepasst (Funktionsrechte jetzt 5), `tests/rls_test.sql` ruft `ping_write()`; Charakterbogen-Kacheln aus 1.21.0 übernommen.
- **06.12.2026 (Version 1.20.0):** Keepalive schreibt: Migration `20261206120000` (Tabelle `keepalive`, Funktion `ping_write()`), `keepalive.yml` zweimal täglich auf `rpc/ping_write`. Tests R361 bis R368, R193 auf 6 Funktionsrechte.
- **05.12.2026 (Version 1.19.3):** Keepalive läuft alle 6 Stunden statt montags und donnerstags, nachdem Supabase trotz Ping eine Pause-Warnung geschickt hat.
- **16.11.2026 (Version 1.19.2):** Knotenbild mit fester Größe und `contain`, damit es mittig sitzt (Abschnitt 4.4).

- **16.11.2026 (Version 1.19.1):** Knoten tragen den Umriss des Symbolstils für die Kanten (Abschnitt 4.4).

- **16.11.2026 (Version 1.19.0):** Symbolstil umschaltbar, neue Datei `glyphs.js` (Abschnitte 4.3 und 4.4).

- **16.11.2026 (Version 1.18.0):** Karten kantig: gesplitterter Umriss, neue Symbole, Zustände im Knotenbild (Abschnitt 4.4).

- **16.11.2026 (Version 1.17.1):** Knoten 36 px, Symbole Kindred Ankh, Ghoul Blutstropfen, Gegenstand Schlüssel (Abschnitt 4.4).

- **16.11.2026 (Version 1.17.0):** Karten: Symbol je Wesen, Farbe je Sekte (Abschnitte 4.1 und 4.4, 7).

- **12.11.2026 (Version 1.16.0):** `sessions.js`: Abschnitte als `details.entry` (anfangs zu, `openNotes`), Sprung an den Anfang der geöffneten Session. Tests U291, U292, Test-Harness klappt Abschnitte für ältere Fälle auf (`o.entries`).
- **12.11.2026 (Version 1.15.0):** Übersicht (`nextBox()`, `todoBox()`, `S.lastVisit`), Bogen (`dice.js`, `merits`, `xplog`, `portrait`, `sectionNav()`, Konfliktprüfung in `flush()`, `xpForm()`), `saveChecked()`, `deleteWithUndo()`, `ask()`, `formatInto()`, `watchTables()`, Ladebalken, Karte (Farben, Einblendung, `drawNodeList()`, `canDeleteNode`, `revealDialog()`), Spielabend (`play.js`), `sttabs.js`, Fäden-Übersicht, Sicherung, Wiki-Verlauf, Migration `20261112120000_guards_history_v1_15.sql` (68 Policies). Abschnitte 4.1, 4.2, 4.6, 5, 6, 9, 10, 11. Der Hinweis zum Badge-Kontrast entfällt (seit 1.6.1 behoben, Tests U155b und U250).
- **12.11.2026 (Version 1.14.1):** Farben je Typ in `TYPE_TOK` (`map.js`): Sterbliche `--mortal` (neuer Ton in `theme.css` und `theme-v5.css`), Orte `--slate`, Organisationen `--plum`, `FALLBACK_TOK` ohne diese Töne.
- **12.11.2026 (Version 1.14.0):** Router mit Adressen und Verlauf (`ROUTE_KEY`, `toHash()`, `parseHash()`, `setRoute()`, `syncFromHash()`), Entwürfe (`bindDraft()`, `draftKey()`), Verweise außerhalb des Wikis (`wikilinks.js`), Suche (`search.js`), Wischen (`swipe.js`), Handy-Kopfzeile mit Menü, `--top-h`, `revealOnNarrow()`, größere Tippflächen, ST-Verwaltung in der Oberfläche (`newCharForm()`, `charAdmin()`, `stPrivate()`, `stGroup()`, Bearbeiten fremder Session-Notizen). Keine Migration, keine Änderung an Rechten. Abschnitte 4.1, 4.2, 4.6, 10 und 11.
- **01.11.2026 (Version 1.13.2):** Der Stil-Knopf ist im Theme-Knopf aufgegangen (`cycleTheme()`, `MODES`, `applyMode()` in `app.js`, `toggleStyle()` entfällt). Test U07 neu gefasst, U248 und U248b angepasst, Kopfzeile zeigt wieder drei Knöpfe.
- **01.11.2026 (Version 1.13.1):** Rulebook ist voreingestellt, der alte Look heißt „Klassisch“ (`kbn-style` = `classic`). `<head>`-Skript, `toggleStyle()`, Tests U248 bis U252 angepasst, Test-Harness setzt standardmäßig `classic`.
- **01.11.2026 (Version 1.13.0):** Stil „Rulebook“ (`css/theme-v5.css`, Knopf „Stil“ in `app.js`, `data-style` und `kbn-style`, `lib.js` beobachtet `data-style`, fünf lokale WOFF2-Schriften, Abschnitt 4.13). Kopfzeile bricht am Handy um (`.who-box`). Tests U248 bis U252.
- **25.10.2026 (Version 1.12.1):** Datenschutzerklärung und `LEGAL` in `config.js` entfernt; `legal.js` zeigt nur noch den Markenhinweis in der Fußzeile.
- **24.10.2026 (Version 1.12.0):** Fußzeile mit Datenschutz und Markenhinweis (kein Impressum) (`legal.js`, `LEGAL` in `config.js`). Schriften nach `web/fonts/`, Cytoscape und supabase-js nach `web/vendor/`; kein Google-Fonts- und kein jsDelivr-Aufruf mehr. Test U159 angepasst.
- **24.10.2026 (Version 1.11.0):** Tab „Anleitung“ (`manual.js`): zeigt `docs/Benutzerhandbuch.md` live aus GitHub, eigener Markdown-Renderer ohne `innerHTML`, Gliederung, Rückfall auf die zuletzt geladene Fassung (Abschnitt 4.12), kein Link auf GitHub. `APP_VERSION` in `config.js` von 1.0.0 auf 1.11.0 nachgezogen. Tests U240 bis U247, U04 und U05 angepasst.
- **23.10.2026 (Version 1.10.0):** Wiki-Seiten einzeln für den ST verstecken (`wiki_pages.st_only`, Migration `20261023130000`, Trigger `wiki_pages_guard_visibility`). Oberfläche in `wiki.js` (Umschalter, Häkchen im Formular, Kennzeichen „versteckt“).
- **23.10.2026 (Version 1.9.2):** Edge Function `db-migrate` und `tools/db-migrate.mjs` (Abschnitt 4.11). Spielerkarte: Sekte als Auswahl (`player_map_nodes.sect`, Migration `20261023120000`), Form folgt der Sekte (`SEKTEN`, `shapeForSekte()`, `src.sects`/`src.legend` in `playermap.js`), Vorschau im Formular, Spalte „Sekte“ im Export.
- **23.10.2026 (Version 1.9.1):** `MapView`: Kantenbeschriftung dauerhaft sichtbar (`min-zoomed-font-size`), Verbindungsdetails in der Infokarte (`nodeBody()`).
- **22.10.2026 (Version 1.9.0):** Karten als CSV oder Excel herunterladen (Abschnitt 4.10, `export.js`). Szenen gehören zu einer Chronik (`scenes.chronicle_id`, Migration `20261022120500`, Auswahl im Editor, Filter im Tab Szenen, Auswahl in der Import-Vorschau). Edge Function `scene-import` und `tools/import-scenes.mjs` für den automatischen Import (Abschnitt 4.9). Szenenformat 1.2.
- **22.10.2026 (Version 1.8.0):** Dokumente mit Elementen der Spielerkarte und der Storytellerkarte verknüpfen, in beide Richtungen (`doclinks.js`, `linkChips()` in `docs.js`, `nodeExtras` und `focus` in `map.js`, `playermap.js`, `storyteller.js`). Migration `20261022120400` (Tabelle `document_links`, Trigger `player_node_links_cleanup`, jetzt 67 Policies). Typ-Auswahl statt Freitext auf der Spielerkarte (Pull Request 1). Tests R300 bis R327, U112, U112b, U230 bis U232.
- **22.10.2026 (Version 1.7.0):** Dokumente umbenennen und beschreiben (`editForm()` in `docs.js`), Migration `20261022120300` (Spalten-GRANT, Policy `documents_update_own`, jetzt 64 Policies). Tests R94, R97 bis R99b, R164, R164a, U109.
- **22.10.2026 (Version 1.6.1):** Dunkelmodus: `--blood` von `#d76675` auf `#df7482` (Kontrast roter Badges 5,2:1, Test U155b grün).
- **22.10.2026 (Version 1.6.0):** Tab Szenen mit Szenen-Vorrat (`scenepool.js`, `sceneBoard()`), Migration `20261022120200` (`session_number` nullable), Zuordnen und Verschieben (`relocate()`), Suche, `session` im Szenenformat optional (Version 1.1), „Kommt vor in“ zeigt Vorrat. Tests U220 bis U225, R231 und R268 bis R272.
- **22.10.2026 (Version 1.5.3):** `lib.js` überspringt leere Kinder (`null`, `undefined`, `false`) bei `append`, `prepend` und `replaceChildren` (vorher erschien der Text „null“). Handy-Regeln in `theme.css` (`.toggle.wrap`, flachere `.session-item`, kleinere Innenabstände unter 600 px). Tests U217, U163.
- **22.10.2026 (Version 1.5.2):** Sessions-Ansicht als Akkordeon (`item()`, `sessionBody()` in `sessions.js`, Inhalt lazy), statt Liste links und Inhalt rechts. Neue UAT-Fälle U61, U62.
- **22.10.2026 (Version 1.5.1):** Anmeldung unterscheidet Netzfehler-Ursachen (`diagnoseNetwork()` in `lib.js`).
- **22.10.2026 (Version 1.5):** Chroniken, Kapitel, `session_info` und Szenenkarten (Migrationen 20261022120000 und 20261022120100, Ansichten `chronicles.js` und `scenes.js`, Szenen-Import mit NPC-Verknüpfung, „Kommt vor in“ auf der ST-Karte). Rechte-Test bildet Default Privileges nach.
- **21.10.2026 (Version 1.4):** „Auf Spielerkarte“ überträgt keinen Typ mehr (`ensurePlayerNode()`). Kartensuche in `map.js`: `searchIds()` liefert alle Treffer (Label, Alias), `applySearch()` markiert sie, `resultsView()` zeigt je Treffer ein `<details>`, offen nur bei genau einem Treffer. Zustand `resultsOn`, endet beim Antippen eines Knotens. UAT-Skripte liegen jetzt in `tests/uat`.
- **21.10.2026 (Version 1.3):** Erste Fassung. Stand: Login mit Benutzernamen, Modi Ansicht und Bearbeitung, Kartenfix, ST als Administrator.
- **17.12.2026 (Version 1.31.0):** Edge Function `spielerkarte-export` und Migration `20261217200000_spielerkarte_export_grants_v1_31` für den regelmäßigen Abzug der Spielerkarte ins Brain (Abschnitt 4.16).
- **19.12.2026 (Version 1.38.0):** Automatische Übernahme der ST-Karten-Änderungen ins Brain: Edge Functions `brain-changes` und `brain-apply`, Migration `20261219150000_brain_changes_v1_38`, Knopf „Ins Brain übernehmen“ (Abschnitt 4.17).
