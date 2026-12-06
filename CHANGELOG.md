# Changelog · Kiel by Night Website

Versionierung: `MAJOR.MINOR.PATCH`. MAJOR steht für Architekturwechsel, MINOR für neue Funktionen oder Schemaänderungen, PATCH für Korrekturen.
Dokumente in `docs/` und Migrationen tragen ihre Version im Dateinamen (`_vX_Y`) und werden nie überschrieben. Ausnahme: `Technische_Doku.md` und `Benutzerhandbuch.md` sind lebende Dokumente (Version im Kopf, Änderungsliste am Ende) und werden bei jeder Änderung an Funktionen, Rechten, Datenbank oder Betrieb mitgepflegt. Änderungen am Schema kommen immer als **neue** Migration.

## 1.24.3 – 06.12.2026
- **Seitenbreite folgt der Bildschirmauflösung.** Kopfzeile, Inhalt und Fußzeile waren auf 1280 px begrenzt, auf großen Bildschirmen blieb viel Fläche leer. Jetzt füllen alle Seiten die ganze Fensterbreite (`--page-w: none`), der seitliche Rand wächst mit (`--pad-x`, 16 bis 48 px). Auf den Karten sind Karte und Detailfeld größer: Kartenhöhe bis 72 % der Fensterhöhe (Deckel 1600 statt 820 px), Detailfeld 340 bis 520 px breit. Nur `theme.css`, keine Migration, Rechte unverändert.
- **Theme als Dropdown.** Stil und Farbmodus werden in der Kopfzeile nicht mehr durchgeklickt, sondern in einem Auswahlfeld „Theme“ direkt gewählt (Rulebook/Klassisch × Auto/Hell/Dunkel, sechs Einträge, am Handy im Menü). Gespeichert wird wie bisher (`kbn-theme`, `kbn-style`). `app.js` (`themePicker()` statt `cycleTheme()`), `theme.css`. Keine Migration, Rechte unverändert. Tests U07, U248, U248b, U249 und der Handy-Menü-Test angepasst.
- **Karten: Namen 25 % größer, Legende im Vollbild.** Die Namen der Knoten stehen auf beiden Karten jetzt in 12,5 statt 10 px (`font-size` und `text-max-width` 130 → 162 in `cyStyle()`), auch im PNG-Download. Im Vollbild liegt die Legende (Symbole und Farben) zwischen Suche/Filtern und der Karte und kehrt nach dem Beenden an ihren Platz über der Karte zurück. Keine Migration, Rechte unverändert. Test U308 erweitert.

## 1.24.2 – 06.12.2026
- **Karten: Bild-Download mit Legende.** Das PNG aus „Herunterladen → Bild (.png)“ (1.23.0) hat jetzt immer einen Legendenstreifen am unteren Rand: „Symbol = Art“ (alle zehn Arten mit ihrem Symbol im aktuellen Symbolstil) und „Farbe = Sekte“ (alle Sekten plus „ohne Sekte“ im Umriss des Stils). Das Bild ist damit auch ohne die Seite verständlich. Hintergrund und Schrift folgen dem hellen oder dunklen Modus, lange Reihen brechen um. Die Legende gibt es bei beiden Karten (Spieler- und Storytellerkarte), weil beide eine Legende haben. Der Inhalt kommt aus denselben Listen wie die Legende auf der Seite (`LEGEND_TYPES`, `SEKTEN`), neue Funktion `mapPng()` in `map.js`. Keine Migration, Rechte unverändert.
- **Tests:** keine Suiten; Einzelprüfung im Browser (ST und Spieler, hell und dunkel, Bild angesehen).

## 1.24.1 – 06.12.2026
- **Karten: Vollbild.** Auf Spielerkarte und Storytellerkarte gibt es oben rechts in der Filterzeile den Knopf **„Vollbild“**. Der Kartenbereich (Suche, Filter, Karte, Detailfeld) füllt dann das ganze Fenster, wo der Browser es erlaubt, zusätzlich im Vollbildmodus des Browsers (am iPhone nur als Überlagerung). Beenden mit **„Vollbild beenden“** oder Esc. Die Karte wird beim Wechsel neu eingepasst, am Handy erscheint das Detailfeld weiter als Einblendung unten. Nur `map.js` und `theme.css`, keine Migration, Rechte unverändert. Test U308.
- **Karten: doppelte Zoom-Empfindlichkeit.** Das Mausrad zoomt auf Spielerkarte und Storytellerkarte doppelt so schnell (`wheelSensitivity: 2` in `map.js`, vorher Cytoscape-Standard 1). Keine Migration, Rechte unverändert, keine Testläufe.

## 1.24.0 – 06.12.2026
- **Storytellerkarte: Knopf „Cluster-Anordnung“.** Neben „Neu anordnen“ stellt er eine feste, gespeicherte Anordnung wieder her: 128 Figuren und Orte nach ihren Beziehungen in 12 Gruppen (Koterie in der Mitte, Johanas und Lukas' Welt, Loge, Hof der Fürstin, Veritas, Svea und Markus, Anarchs, Cherrymoon, Sabbat, Tatiana-Linie, Second Inquisition), jede Gruppe eng beisammen mit Abstand zur nächsten, Figuren ohne Verbindung in einem Streifen unten. Die Positionen stehen in `views/stlayout.js` (Schlüssel = Anzeigename). Knoten ohne Eintrag (neu oder umbenannt) werden neben ihre Nachbarn gesetzt. Die Anordnung wird beim Anwenden wie jede andere gespeichert (`map_positions`, Bereich `st`). Allgemein: Kartenquellen können über `presetLayouts` feste Anordnungen mitgeben, je Eintrag ein Knopf. Keine Migration, Rechte unverändert. Test U307.
- **Charakter-Creator.** Jedes Mitglied legt im Bereich Charaktere über **„Charakter erstellen“** einen eigenen Charakter an. Ein Assistent führt in 9 Schritten nach dem V5-Grundregelwerk: Konzept, Clan und Alter (Kind, Neonat, Ancilla), Attribute (1×4, 3×3, 4×2, 1×1), Fertigkeiten (Jack of all Trades, ausgewogen, Spezialist) mit kostenlosen Spezialisierungen, Disziplinen (2+1 Punkte), Jagdtyp, Überzeugungen mit Touchstones, Vorteile und Nachteile (7 und 2 Punkte) und eine Abschlussprüfung. Der Assistent speichert selbst (Entwurf), prüft die Regeln laufend und leitet Werte (Gesundheit, Willenskraft, Menschlichkeit, Blutpotenz, Hunger) aus den Eingaben ab. Dünnblüter, Caitiff und Clans aus Ergänzungsbänden sind als freie Eingabe möglich.
- **Einreichen und Freischalten.** Ein Entwurf sieht **nur der Spieler** (auch der ST nicht). Mit „Einreichen“ geht er zur Prüfung an den ST und ist dann gesperrt (Spieler kann ihn zurückziehen). Der ST sieht ihn unter „Zur Prüfung“ mit Regelprüfung und kann ihn **freischalten** oder **mit Rückmeldung zurückgeben**. Erst freigegebene Charaktere erscheinen in der Liste. In der Übersicht zeigt „Offene Punkte“ dem ST, wie viele Charaktere warten.
- **Ein- und Ausblenden (ST).** Jeder freigegebene Charakter hat den Schalter **„In der Liste sichtbar“** (`characters.visible`). Ausgeblendete Charaktere sehen nur ihr Besitzer und der ST (mit Markierung „ausgeblendet“).
- **Datenbank:** neue Migration `20261206130000_character_creator_v1_24` (Spalten `status`, `visible`, `st_feedback`, `submitted_at`, `creation`; Policies `characters_select`, `characters_insert`, `characters_delete` neu; Trigger `characters_guard` schützt Statuswechsel, Besitzer, `visible` und Rückmeldung; Funktion `return_character()` nur für den ST; Index `characters_status_idx`). Bestehende Charaktere bleiben freigegeben und sichtbar. Policies bleiben bei 68, Funktionsrechte 7.
- **Inbetriebnahme:** Stand nach `main` bringen, Migration einspielen (`node tools/db-migrate.mjs apply 20261206130000_character_creator_v1_24 --dry-run`, dann ohne `--dry-run`). Ohne Migration läuft die Seite weiter (fehlender Status gilt als freigegeben), der Creator kann dann aber nichts speichern.
- **Tests:** Rechte 347 Fälle (neu R401 bis R447 mit R436a bis R436d, R193 erwartet 7 Funktionsrechte), `tests/creator_test.mjs` (20 Fälle für Regelprüfung und Bogenableitung), Browser U294 bis U306. Die Attrappe `fake-supabase.js` kennt `return_character`.
- **Nicht abgedeckt (bewusst):** Loresheets und Ergänzungsclans sind freie Einträge, die der ST bei der Prüfung ansieht; einen Karten-Knoten für einen neuen Spielercharakter legt der ST wie bisher an.

## 1.23.0 – 06.12.2026
- **Karten: Download als Bild (PNG).** Im Menü „Herunterladen“ über Spielerkarte und Storytellerkarte gibt es neu **Bild (.png)** vor Excel und CSV. Das Bild zeigt die ganze Karte (nicht nur den sichtbaren Ausschnitt) in doppelter Auflösung, mit Hintergrund passend zum aktuellen Modus (hell/dunkel) und aktuellem Symbolstil. Erzeugt mit `cy.png()` aus Cytoscape, keine neue Bibliothek, keine Migration, Rechte unverändert (es wird nur exportiert, was die Person ohnehin sieht). Dateiname `spielerkarte_<Datum>.png` bzw. `storytellerkarte_<Datum>.png`.
- **Tests:** keine Testläufe; Einzelprüfung im Browser (siehe Bericht).

## 1.21.0 – 06.12.2026
- **Charakterbogen: Vorteile, Hintergründe und Nachteile in eigenen Kacheln.** Statt einer gemeinsamen Kachel mit Auswahl „Art“ gibt es drei Kacheln nebeneinander (am Handy untereinander), jede mit eigener Summe, eigenen Einträgen und eigenem Knopf („Vorteil hinzufügen“, „Hintergrund hinzufügen“, „Nachteil hinzufügen“). Die Sprungmarke „Vorteile“ springt zur Reihe. Datenformat unverändert (`sheet.merits` mit `kind`), also keine Migration, bestehende Einträge landen automatisch in der passenden Kachel. Rechte unverändert.
- **Freitext je Eintrag.** Jeder Vorteil, Hintergrund und Nachteil hat einen Block „Beschreibung / Regelbezug“ für genauere Beschreibung und Regelbezug (z. B. Buchseite). Er ist standardmäßig eingeklappt und klappt per Klick auf. Mehrere Blöcke können gleichzeitig offen sein, der Aufklappzustand bleibt bei Änderungen am Bogen erhalten (wird nicht gespeichert). Der Knopf „Alle aufklappen / Alle zuklappen“ über den Kacheln steuert alle Blöcke auf einmal. Neues optionales Feld `note` im Eintrag von `sheet.merits`, keine Migration. In der Ansicht gibt es den Block nur bei Einträgen mit Text.
- **Tests:** U276 angepasst (drei Kacheln, Eintrag landet unter Hintergründe, Freitext standardmäßig zu, mehrere gleichzeitig offen, Knopf „Alle auf-/zuklappen“, Text wird gespeichert). U276 grün (Einzellauf); volle Browser-Suite nicht gelaufen.

## 1.20.0 – 06.12.2026
- **Betrieb: Keepalive schreibt.** Supabase hat das Projekt am 06.12.2026 pausiert, obwohl alle Läufe des Lese-Pings `ping()` grün waren (auch die 6-Stunden-Läufe aus 1.19.3). Ein reiner Lesezugriff zählt offenbar nicht als Aktivität (nicht offiziell belegt). Neue Migration `20261206120000_keepalive_write_v1_20.sql`: Tabelle `public.keepalive` (eine Zeile, RLS ohne Policy, keine Rechte für `anon`/`authenticated`) und Funktion `ping_write()` (`security definer`, fester `search_path`, nur `anon` darf ausführen), die bei jedem Aufruf Zähler und Zeitstempel schreibt. `keepalive.yml` ruft sie zweimal täglich (05:17 und 17:17 UTC) auf. `ping()` bleibt bestehen.
- **Inbetriebnahme:** Projekt im Dashboard entpausieren, Stand nach `main` bringen, dann Migration einspielen (`node tools/db-migrate.mjs apply 20261206120000_keepalive_write_v1_20 --dry-run`, dann ohne `--dry-run`, oder Datei im SQL-Editor). Keepalive-Läufe vor dem Einspielen enden mit 404 und sind harmlos. Policies unverändert (68).
- **Tests:** Rechte 296 Fälle (neu R361 bis R368, R193 erwartet 6 Funktionsrechte).

## 1.19.3 – 05.12.2026
- **Betrieb: Keepalive alle 6 Stunden.** Supabase hat am 05.12.2026 trotz Ping (montags und donnerstags, alle Läufe grün) eine Pause-Warnung geschickt. Zwei Anfragen pro Woche genügen offenbar nicht als „Aktivität“. `keepalive.yml` ruft jetzt täglich viermal `rpc/ping` auf. Keine Migration, Rechte unverändert, keine Testläufe.

## 1.19.2 – 16.11.2026
- **Karten: Knotenbild sitzt mittig, Verbindungen zeigen auf die Mitte.** Das Knotenbild war ein SVG ohne eigene Größe (nur `viewBox`). Chrome gibt solchen Bildern 300×150 als natürliche Größe, Cytoscape setzte es mit `background-fit: cover` ein: Das Bild war verschoben und angeschnitten, besonders bei starkem Zoom und auf dem Handy. Die Kanten liefen dadurch scheinbar neben die Mitte. Jetzt hat das SVG `width` und `height` (40×40, Maske der Legende 24×24) und wird mit `background-fit: contain` eingesetzt. Knotenmitte, Bildmitte und Umriss für die Kanten stimmen überein. Keine Migration, Rechte unverändert, keine Testläufe (auf Wunsch).

## 1.19.1 – 16.11.2026
- **Karten: Pfeile treffen den Rand der Symbole.** Seit 1.18.0 waren die Knoten Rechtecke ohne Rand, nur das Bild darin hatte die Form. Cytoscape berechnete die Enden der Kanten deshalb am Rechteck, und die Pfeile endeten sichtbar vor dem Knoten, besonders in den Ecken. Jetzt trägt der Knoten denselben Umriss wie das Bild (`shape: polygon` mit `shape-polygon-points` aus `framePolygon()` in `glyphs.js`, ohne `border-width`, sonst wirft Cytoscape 3.33 einen Fehler). Der Umriss wechselt mit dem Symbolstil. Keine Migration, Rechte unverändert.

## 1.19.0 – 16.11.2026
- **Karten: Symbolstil umschaltbar.** Über beiden Karten gibt es die Auswahl „Symbolstil" mit **Holzschnitt** (wackliger Block, schwere Silhouetten mit Schnitten), **Sigil** (schmale Raute, dünne okkulte Linienzeichen) und **Spritzer** (Blutspritzer-Umriss, wie geritzte Schnitte, Standard). Die Wahl bleibt im Browser gespeichert (`kbn_symstyle`) und gilt für beide Karten. Legende, Typ-Filter und Sektenpunkte folgen dem Stil.
- **Spritzer überarbeitet:** kürzere Zacken, größerer Körper, größere Symbolfläche (23 statt 22), kräftigere Schnitte (Bissmale, Tropfbalken, Netz, Dolch).
- **Code:** Neue Datei `web/js/glyphs.js` (Stile mit Umriss, Symbolsatz und Zierlinien, `nodeFaceUri()`, `glyphIcon()`, `frameClip()`, Speicherung der Wahl). `map.js` behält Zuordnung Art → Symbol, Sektenfarben und die Knoten. Keine Migration, Rechte unverändert.
- **Tests:** Browser 211 Fälle (neu U293: Auswahl, Knotenbild, Legende, Speicherung).

## 1.18.0 – 16.11.2026
- **Karten: kantig und grimmig.** Kein Kreis mehr: Jeder Knoten hat denselben gesplitterten Umriss (neun Ecken, leicht schief) mit hartem, stark abgedunkeltem Rand in der Sektenfarbe. Die Symbole sind neu gezeichnet und bestehen nur aus Spitzen und Kanten: Ankh mit spitzer Schlaufe, Klingen als Querbalken und Stachel als Fuß (Kindred), facettierter Tropfen mit Kerbe (Ghoul), Sechskopf mit Trapezschultern (Sterblicher), Haus mit gebrochenem Giebel (Ort), Säulenhalle (Organisation), Schädel mit Dreieckshöhlen (Wight), Kapuzengespenst mit zerfetztem Saum (Geist), drei Klauenspuren (Werwolf), Rautenschlüssel mit gezacktem Bart (Gegenstand), geradliniges Fragezeichen, vierzackiger Splitter für andere Typen. Unterscheidbarkeit geht vor Lesbarkeit.
- **Zustände im Knotenbild:** Tote haben gestrichelten Rand und eine Bruchlinie durch das Symbol statt bloßer Abdunklung, Spielercharaktere einen doppelten Rahmen, der gewählte Knoten einen roten Zusatzrahmen. Knoten 44 px.
- **Technik:** Der ganze Knoten ist ein SVG-Bild (`nodeFace()` in `map.js`, Zwischenspeicher je Zustand). Grund: Cytoscape 3.33 wirft bei `shape: polygon` mit `border-width` einen Fehler (`hasMiterBounds`). Die Knoten sind deshalb Rechtecke ohne Füllung und ohne Rand, die Sektenfarbe steht weiter in `background-color`. Die Legende zeichnet dieselben Symbole als CSS-Maske, die Sektenpunkte tragen denselben Umriss (`clip-path`). Keine Migration, Rechte unverändert.
- **Tests:** U119 und U131 prüfen den Umriss im Knotenbild statt der Form.

## 1.17.1 – 16.11.2026
- **Karten: größere Knoten, neue Symbole.** Knoten 36 px statt 28 px, Symbol 66 % der Fläche (vorher 62 %), Kantenlänge der Erstanordnung 95 statt 80. Kindred tragen jetzt den **Ankh** (Erkennungszeichen der Kindred, vorher Blutstropfen), Ghoule den **Blutstropfen** (Vitae, vorher Kelch), Gegenstände einen **Schlüssel** (vorher Kiste). Die übrigen Symbole bleiben. Keine Migration, Rechte unverändert.

## 1.17.0 – 16.11.2026
- **Karten: Symbol und Farbe umgekehrt.** Das **Symbol** im Knoten zeigt jetzt die Art des Wesens, die **Farbe** die Sekte. Vorher war es andersherum (Form je Sekte, Farbe je Wesen). Alle Knoten sind Kreise gleicher Größe (28 px). Symbole (ab 1.17.1 geändert: Kindred Ankh, Ghoul Blutstropfen, Gegenstand Schlüssel): Kindred Blutstropfen, Ghoul Kelch, Sterblicher Person, Ort Haus, Organisation Säulenbau, Wight Schädel, Geist Gespenst, Werwolf Pfote, Gegenstand Kiste, ohne Typ und „Ohne NPC-Eintrag“ Fragezeichen, unbekannte Typen Raute. Farben: Camarilla blau (`--slate`), Anarch orange (`--rust`), Sabbat dunkelrot (`--blood`), Unabhängig türkis (`--teal`), Second Inquisition violett (`--plum`), ohne Sekte grau. Das Symbol wechselt je nach Helligkeit der Fläche zwischen hell und dunkel, damit es in beiden Themes lesbar bleibt.
- **Legende und Filter:** Die Legende über beiden Karten hat zwei Zeilen („Symbol = Art“, „Farbe = Sekte“). Die Typ-Knöpfe tragen das Symbol statt eines Farbpunkts. Im Knotenformular der Spielerkarte wechseln beim Ändern von Typ oder Sekte Symbol und Farbe sofort, „Abbrechen“ stellt den gespeicherten Stand wieder her.
- **Code:** `map.js` (`GLYPH`, `glyphKey()`, `sectColor()`, `normSect()`, `glyphIcon()`, `shapeLegend()`). `shapeForSekte()`, `SEKTE_SHAPE`, `typeColor()` und `TYPE_TOK` entfallen. Knotendaten tragen `sect` statt `shape`. Keine Migration, Rechte unverändert.
- **Tests:** U119, U131, U141 und U281 an die neue Logik angepasst (Browser weiter 210 Fälle).

## 1.16.1 – 15.11.2026
- **Session-Titel und -Datum:** Die Bearbeitung gab es schon, sie steckte aber nur in der aufgeklappten Session. Beschriftung jetzt „Titel und Datum ändern“. Auf der Startseite gibt es dafür bewusst keinen Knopf. Keine Migration, Rechte unverändert (jedes Mitglied darf `sessions` ändern).

## 1.16.0 – 12.11.2026
- **Sessions, Sprung behoben:** Wer am Handy eine Session öffnete, landete am Ende ihres Eintrags. Ursache: Die zuvor offene Session darüber klappt zu, der Inhalt rutscht nach oben. Jetzt springt die Seite an den Anfang der geöffneten Session, direkt unter die Kopfzeile.
- **Abschnitte aufklappbar:** Die Notizen der einzelnen Personen innerhalb einer Session sind eigene aufklappbare Zeilen und anfangs zu. Die Zeile zeigt Autor, Datum und den Anfang des Textes, „Bearbeiten“ steht im aufgeklappten Abschnitt. Ein bearbeiteter Abschnitt bleibt nach dem Speichern offen. Gilt auch für „Nur meine“.
- **Tests:** Browser 210 Fälle (neu U291 und U292). Die älteren Fälle klappen die Abschnitte über den Test-Harness automatisch auf (`openApp` ohne `entries`). Keine Migration.

## 1.15.0 – 12.11.2026
Zweite Runde nach der Durchsicht: alles, was zur Bestnote fehlte und sich ohne die Gruppe bauen ließ. **Eine Migration** (`20261112120000_guards_history_v1_15.sql`). Die Seite läuft auch ohne sie, dann fehlen Wiki-Verlauf, Live-Aktualisierung und der Schutz der Spielercharakter-Knoten in der Datenbank.
- **Übersicht:** nächste Session mit Wochentag und Countdown, „Neu seit deinem letzten Besuch“ mit Schild und „Als gelesen markieren“, für den ST „Offene Punkte“ (fehlende Zusammenfassungen, Titel, Chronik, offene Szenen, Vorrat).
- **Charakterbogen:** Würfeln nach V5 mit Hunger-Würfeln, Messy Critical, Bestial Failure, Willenskraft-Neuwurf und Rouse Check (`web/js/dice.js`). Vorteile, Hintergründe und Nachteile als Einträge mit Punkten. XP-Verlauf. Porträt aus den Dokumenten. Clan-Vorschläge. Sprungmarken zu den Abschnitten.
- **Gleichzeitiges Bearbeiten:** Bogen, Session-Notizen, private Notizen und Wiki-Seiten speichern nur, wenn der Eintrag seit dem Laden unverändert ist, sonst fragt die Seite nach (`saveChecked()`).
- **Rückgängig:** Nach dem Löschen einer Notiz, privaten Notiz oder Wiki-Seite bietet die Meldung acht Sekunden „Rückgängig“ an.
- **Formatierung:** `**fett**`, `*kursiv*`, Zwischenüberschriften (`# `) und Aufzählungspunkte (`- `) in Notizen, Zusammenfassungen und Wiki-Seiten, Zeilenumbrüche bleiben erhalten.
- **Live:** Änderungen anderer an Session-Notizen, Sessions, Wiki-Seiten und (im Spielabend) Bögen erscheinen ohne Neuladen (braucht die Migration).
- **Wiki-Verlauf:** frühere Stände ansehen und wiederherstellen, 30 je Seite (braucht die Migration).
- **Karte:** Detailfeld am Handy als Einblendung über der Karte, alle Knoten als Liste für Tastatur und Screenreader, Bildvorschau verknüpfter Dokumente. Knoten von Spielercharakteren löscht nur der ST (Oberfläche sofort, Datenbank mit der Migration).
- **Storyteller:** In der Kopfleiste steht nur noch „Storyteller“, dahinter Beziehungskarte, Szenen, Spielabend, Private Spielernotizen und Gruppe. Neu: **Spielabend** (eine Szene groß, Status und Weiterblättern, Coterie mit Hunger, Health und Willpower zum Anklicken, eigene Notizen), **Fäden**-Übersicht über alle Szenen, Fäden oben auf der Szenenkarte, Reihenfolge per Ziehen, „Mit Angaben …“ beim Übertragen auf die Spielerkarte, XP vergeben, Schild „Zusammenfassung fehlt“, Zeitleiste wahlweise von Anfang an, Sicherung als JSON, Szenen-Entwurf sichert auch die NPC-Zeilen.
- **Kleinigkeiten:** Ladebalken unter der Kopfzeile, Seitentitel je Bereich.
- **Tests:** Browser 208 Fälle (neu U273 bis U290 ohne U287; U04, U220 und U270 angepasst), Rechte 288 Fälle (neu R340 bis R360, R195 jetzt 68 Policies, R199 jetzt 7 Realtime-Tabellen), Würfelregeln 7 Fälle (`node tests/dice_test.mjs`), `notion-proxy` unverändert 24.

## 1.14.1 – 12.11.2026
- **Farben der Karten:** Sterbliche sind grün (eigener Ton `--mortal`, hell `#2f7d46`, dunkel `#6fcf8e`). Im Stil Rulebook waren sie karmesinrot und von Kindred kaum zu unterscheiden. Damit kein zweites Grün danebensteht, sind Orte blau (`--slate`) und Organisationen violett (`--plum`). Gilt für die Spielerkarte und die Beziehungskarte des Storytellers, samt Filter-Knöpfen. Keine Migration.

## 1.14.0 – 12.11.2026
Ergebnis einer Durchsicht der Seite aus Sicht der Spieler und des Storytellers. Keine Migration, keine Änderung an Rechten.
- **Wischen am Handy:** Ein Wisch nach links oder rechts schaltet zum nächsten oder vorigen Reiter, so als wäre er angetippt worden (`web/js/swipe.js`). Kein Wechsel auf Karten, in Eingabefeldern, in der Reiterleiste, am Bildschirmrand, bei markiertem Text und bei offenem Dialog.
- **Handy-Kopfzeile:** Unter 600 px steht die Kopfzeile in einer Zeile, Theme, Passwort und Abmelden liegen hinter dem Knopf „Menü“. Die feste Kopfzeile ist damit rund 96 px statt 225 px hoch. Die Reiterleiste holt den aktuellen Reiter in die Mitte und zeigt am Rand mit einem Verlauf, dass es weitergeht.
- **Zurück-Taste und Adressen:** Jeder Bereichswechsel steht im Verlauf des Browsers. Bogen, Wiki-Seite, Session, Chronik, private Notiz und Suche haben eine eigene Adresse (`#chars/<id>`, `#wiki/<id>`, `#sessions/<nr>` …), die Neuladen und Anmeldung übersteht. Der Seitentitel nennt den Bereich.
- **Entwürfe:** Ungespeicherter Text aus Session-Notiz, Wiki-Seite, privater Notiz und Szenen-Editor bleibt im Browser liegen und wird beim nächsten Öffnen wiederhergestellt (Hinweis mit „Entwurf verwerfen“, Schild „Entwurf“ an der Session). Vorher ging der Text beim Wechsel der Session oder des Bereichs ohne Warnung verloren.
- **Suche:** Neuer Bereich „Suche“ über Charaktere, Sessions, Notizen, Wiki, Dokumente, Spielerkarte und private Notizen, für den ST zusätzlich Szenenkarten (`web/js/views/search.js`).
- **Verweise in Notizen:** `[[Seitentitel]]` ist in Session-Notizen, Zusammenfassungen und privaten Notizen ein Link ins Wiki (`web/js/wikilinks.js`). „Letzte Änderungen“ zeigt den Text ohne Klammern.
- **Handy-Bedienung:** Knöpfe mindestens 40 px hoch, Punkte und Kästchen des Bogens 28 px statt 16 und 18 px. Nach dem Antippen eines Kartenknotens, einer Wiki-Seite oder einer privaten Notiz scrollt die Seite zum Detailbereich. Sprungziele liegen nicht mehr unter der Kopfzeile.
- **Storyteller-Verwaltung in der Oberfläche:** fremde Session-Notizen bearbeiten und löschen, private Spielernotizen ändern und löschen, Charaktere anlegen, einem Spieler zuordnen und löschen, neuer Reiter „Gruppe“ im Storyteller-Bereich (Anzeigenamen und Rollen ändern, Profil für ein neues Konto anlegen). Konten selbst entstehen weiter im Supabase-Dashboard, Profile lassen sich in der Seite bewusst nicht löschen.
- **Kleinigkeiten:** „Weiteren Abschnitt schreiben“, wenn man in der Session schon einen Abschnitt hat. Hinweise „links auswählen“ heißen „aus der Liste auswählen“. Ein nicht vorhandener Bogen zeigt den Rückweg zur Liste. „Letzte Änderungen“ springt bei Dokumenten zum Dokument.
- **Browser:** `overscroll-behavior-x: none`, damit seitliches Überziehen in Chromium mit Touch nicht zusätzlich „Zurück“ auslöst.
- **Tests:** Browser 191 Fälle (neu U260 bis U272: Handy-Kopfzeile, Wischen und seine Ausnahmen, Verlauf und Adressen, Entwürfe, Verweise, Suche, ST-Verwaltung, Tippflächen und Sichtbarkeit am Handy). U04, U05, U50, U53 und U153 angepasst (Reiter „Suche“, Verweis als Link, Bearbeiten-Knopf des ST, Seitentitel). Rechte unverändert 267, Edge Function 24.

## 1.13.2 – 01.11.2026
- **Ein Knopf für alle Darstellungen:** Der Knopf „Stil“ ist weg. Der Knopf „Theme“ schaltet bei jedem Klick durch alle sechs Darstellungen: Rulebook Auto → Hell → Dunkel → Klassisch Auto → Hell → Dunkel → Rulebook Auto. Auf dem Knopf steht die aktuelle Darstellung („Theme: Rulebook · Dunkel“). Die Kopfzeile hat wieder drei Knöpfe und ist am Handy schmaler.
- **Tests:** U07 neu gefasst (alle sechs Schritte, Anzeige, Speicherung, kein eigener Stil-Knopf), U248 und U248b angepasst, Browser weiter 178 Fälle.

## 1.13.1 – 01.11.2026
- **Rulebook ist jetzt voreingestellt:** Die Seite startet für alle im Look der V5-Regelbücher. Der bisherige Look heißt „Klassisch“ und bleibt mit dem Knopf „Stil: Rulebook/Klassisch“ in der Kopfzeile wählbar (Browser-Speicher `kbn-style` = `classic`). Wer nichts gewählt hat, bekommt Rulebook, auch wenn der Browser den Speicher sperrt.
- **Tests:** U248 bis U252 angepasst (Voreinstellung, Umschalten auf Klassisch, Merken nach dem Neuladen). Der Test-Harness setzt für die übrigen Tests `classic`, damit sie weiter den bisherigen Look prüfen.

## 1.13.0 – 01.11.2026
- **Neuer Stil „Rulebook“:** Zweites Erscheinungsbild im Look der V5-Regelbücher (Vorlage: Camarilla-Band): helles Papier bzw. Fast-Schwarz, Karmesinrot als Akzent, Titel in Bodoni Moda (Didone), Fließtext in EB Garamond, gesperrte Versalien in Montserrat für Knöpfe, Navigation, Beschriftungen und Abzeichen, Haarlinien statt Schatten, rote Reiter an Karten und Artikeln, Zierlinie und Dreiecks-Ornament im Seitenkopf. Umschalten mit dem neuen Knopf „Stil“ in der Kopfzeile (auch auf der Anmeldeseite), die Wahl bleibt im Browser gespeichert. Hell, Dunkel und Auto gelten wie bisher für beide Stile. Standard bleibt der bisherige Stil.
- **Schriften lokal:** Bodoni Moda, EB Garamond und Montserrat liegen als zugeschnittene WOFF2-Dateien in `web/fonts/` (SIL OFL 1.1, zusammen rund 420 KB, werden nur im Rulebook-Stil geladen). Kein Aufruf von Google.
- **Kopfzeile:** Die Knöpfe in der Kopfzeile brechen am Handy um, statt abgeschnitten zu werden.
- **Tests:** Browser 177 Fälle (neu U248 bis U252: Umschalter und Speicherung, Hell/Dunkel unabhängig, Kontrast AA hell und dunkel, Handy ohne seitliches Scrollen, nur eigene Schriften).

## 1.12.1 – 25.10.2026
- **Datenschutzerklärung entfernt:** Der Knopf „Datenschutz“, der Dialog, die Angaben `LEGAL` in `config.js` und das zugehörige CSS sind weg. In der Fußzeile bleibt der Hinweis „Inoffizielles Fan-Projekt“ (`web/js/legal.js`). Schriften und Bibliotheken bleiben lokal. Es gibt weder Impressum noch Datenschutzerklärung (Entscheidung des Betreibers).

## 1.12.0 – 24.10.2026
- **Recht: Datenschutz, Hinweis:** Neue Fußzeile auf jeder Seite (auch vor der Anmeldung) mit dem Knopf „Datenschutz“ (Dialog, `web/js/legal.js`) und dem Hinweis, dass die Seite ein inoffizielles Fan-Projekt ohne Verbindung zu den Rechteinhabern von Vampire: Die Maskerade ist. Name, E-Mail und Supabase-Region stehen in `LEGAL` in `web/js/config.js`. Ein Impressum gibt es bewusst nicht (Entscheidung des Betreibers: geschlossene private Gruppenseite). Die Angaben sind eingetragen. Fehlen sie (Platzhalter in [eckigen Klammern]), zeigt jeder Dialog eine Warnung. Die Texte sind eine Vorlage, keine Rechtsberatung.
- **Schriften lokal:** Alegreya Sans, IBM Plex Mono und Libre Caslon Display liegen in `web/fonts/` (SIL OFL 1.1, Lizenzhinweis in `fonts/LICENSE.md`). Kein Aufruf von Google Fonts mehr (LG München I, 20.01.2022, Az. 3 O 17493/20).
- **Bibliotheken lokal:** Cytoscape 3.33.1 (`web/vendor/cytoscape.min.js`) und supabase-js 2.45.4 (`web/vendor/supabase-js.js`, mit esbuild aus dem npm-Paket zu einer ESM-Datei gebündelt) liegen im Repository. Kein Aufruf von jsDelivr mehr, damit entfallen auch die fehlenden SRI-Hashes.
- **Tests:** U159 prüft jetzt, dass `index.html` und `core.js` keine externen Skripte, ESM-Importe oder Google Fonts mehr laden. Keine Migration.

## 1.11.0 – 24.10.2026
- **Anleitung:** Neuer Tab „Anleitung“ für Spieler und Storyteller. Er zeigt `docs/Benutzerhandbuch.md` live aus dem GitHub-Repository (`raw.githubusercontent.com`, Branch `main`). Wer das Handbuch ändert, ändert damit die Anleitung, ohne dass die Seite neu ausgeliefert werden muss. Gliederung mit Sprung zum Abschnitt (am Handy eingeklappt) und „Neu laden“. Die Anleitung enthält keinen Link auf GitHub (kein Knopf, kein Link in der Fehlermeldung, Verweise des Handbuchs auf andere Dateien im Repository erscheinen als Text). Ist GitHub nicht erreichbar, erscheint die zuletzt geladene Fassung mit Datum, sonst eine Fehlermeldung.
- **Darstellung:** Eigener Markdown-Renderer (`web/js/views/manual.js`) ohne Fremdbibliothek und ohne `innerHTML`. HTML im Handbuch erscheint nur als Text, nur `https://`-Adressen werden Links.
- **Version:** `APP_VERSION` in `config.js` stand noch auf 1.0.0 und ist jetzt 1.11.0.
- **Tests:** Browser: neu U240 bis U247, U04 und U05 um den Tab ergänzt. Rechte und Edge Functions unverändert, keine Migration.

## 1.10.0 – 23.10.2026
- **Wiki: Seiten einzeln verstecken:** Der ST kann jede Wiki-Seite nur für sich sichtbar machen („Nur für ST sichtbar“ oben rechts oder Häkchen im Formular). Versteckte Seiten erscheinen für Spieler nicht, auch nicht über `[[Verweis]]`. Bestehende Seiten bleiben für alle sichtbar. Das Kennzeichen „versteckt“ steht in der Liste und in der Seite.
- **Datenbank:** Neue Migration `20261023130000_wiki_page_visibility_v1_10.sql`: Spalte `wiki_pages.st_only` (Standard `false`), angepasste Policies für Lesen, Anlegen und Ändern, Trigger `wiki_pages_guard_visibility` (nur der ST setzt `st_only`, sonst Fehler 42501). Die Migration muss vor der neuen Seite angewendet sein. Tests: Rechte 267 Fälle (R330 bis R337, `tests/uat/uat_rls.sql`), alle bestanden. Oberfläche im Browser noch nicht geprüft.

## 1.9.2 – 23.10.2026
- **Spielerkarte: Sekte und Form:** Knoten der Spielerkarte haben das Feld „Sekte“ als Auswahl (Camarilla, Anarch, Sabbat, Unabhängig, Second Inquisition, „— keine —“). Die Form des Knotens folgt der Sekte wie auf der Storytellerkarte (Hexagon, Dreieck, Raute, Rechteck, Stern, sonst Kreis). Beim Ändern der Auswahl im Formular wechselt die Form sofort (Vorschau, „Abbrechen“ stellt sie zurück). Die Formen-Legende steht jetzt auch über der Spielerkarte, die Sekte in der Infokarte und im Excel-/CSV-Export (Spalte „Sekte“).
- **Betrieb: Migrationen automatisch einspielen:** Neue Edge Function `db-migrate` und Skript `tools/db-migrate.mjs`. Claude kann damit eine Migration anwenden, ohne dass sie im SQL-Editor eingefügt wird. Schutz: eigenes Secret `MIGRATE_TOKEN` (ohne Secret abgeschaltet), nur benannte Dateien aus `supabase/migrations/`, nur wenn der Commit auf `main` liegt, SHA-256 der Datei muss stimmen, jede Migration läuft in einer Transaktion und wird in `kbn_admin.migrations` vermerkt (nie doppelt). Trockenlauf mit `dry_run`. Test: `node tests/db_migrate_test.mjs` (17 Fälle).
- **Datenbank:** Neue Migration `20261023120000_player_map_sect_v1_9.sql` (`player_map_nodes.sect`, erlaubte Werte per CHECK, Standard leer). Rechte und Policies unverändert. **Die Migration muss vor dem Einspielen der neuen Seite angewendet sein**, sonst scheitert das Speichern von Knoten.
- „Auf Spielerkarte“ von der Storytellerkarte überträgt die Sekte nicht (wie schon den Typ: ST-Wissen).

## 1.9.1 – 23.10.2026
- **Karten:** Auf der Spielerkarte und der Storytellerkarte (gemeinsamer Code `MapView`) steht die Beschriftung einer Verbindung jetzt dauerhaft auf der Linie, sobald man weit genug hineinzoomt (Cytoscape `min-zoomed-font-size`). Bisher erschien sie nur bei markierten Verbindungen.
- **Infokarte:** Bei jedem Knoten zeigt die Liste „Verbindungen“ neben der Beschriftung jetzt auch die Details (Beschreibung) der Verbindung, auf beiden Karten.
- Hinweis: Verbindungen, die der ST per „Auf Spielerkarte“ von der Storytellerkarte überträgt, kommen weiterhin ohne Beschriftung und Beschreibung an (Entscheidung aus der Übergabe, Notion-Texte können ST-Geheimnisse enthalten).

## 1.9.0 – 22.10.2026
- **Szenen gehören zu einer Chronik:** Jede Szenenkarte kann einer Chronik zugeordnet werden (auch im Vorrat ohne Session). Im Szenen-Editor gibt es die Auswahl „Chronik“, auf den Karten steht die Chronik als Schild, im Tab Szenen filtert eine Auswahl nach Chronik („Alle Chroniken“, „Ohne Chronik“, je Chronik). Neue Szenen in einer Session übernehmen deren Chronik, im Tab Szenen den gewählten Filter.
- **Import:** Das Feld `chronik` der Szenendatei (Szenenformat 1.2) ordnet die Szenen zu. In der Vorschau wählst du die Chronik für alle importierten Szenen, sie ist mit dem Titel aus der Datei vorbelegt. Gleiche Titel zählen je Chronik, dieselbe Szene darf also in zwei Chroniken vorkommen.
- **Automatischer Import:** Neue Edge Function `scene-import` und Skript `tools/import-scenes.mjs`. Claude baut aus einer Chronik-Datei (Markdown) Szenen und schreibt sie direkt in die Seite, ohne Hochladen. Die Function legt nur neue Szenen an (ändert und löscht nichts), ist mit dem Secret `IMPORT_TOKEN` gesichert und ohne dieses Secret abgeschaltet. Trockenlauf mit `?dry_run=1`. Das Hochladen in der Seite bleibt unverändert möglich.
- **Karten herunterladen:** Auf der Spielerkarte und der Storytellerkarte gibt es „Herunterladen“: Excel (zwei Blätter Knoten und Verbindungen), Knoten als CSV oder Verbindungen als CSV. Verbindungen enthalten die Namen statt nur IDs. Damit lässt sich die Karte auswerten, zum Beispiel durch Claude. Neues Modul `web/js/export.js` (ohne Bibliothek), Test `node tests/export_test.mjs`.
- **Datenbank:** Neue Migration `20261022120500_scenes_chronicle_v1_8.sql` (`scenes.chronicle_id`, bei gelöschter Chronik bleibt die Szene). Neue Migration `20261022120600_scene_import_grants_v1_9.sql`: `service_role` bekommt für `scene-import` genau die nötigen Rechte (lesen: Chroniken, Session-Infos, Szenen; anlegen: Szenen, NPC-Zeilen; löschen: nur Szenen). Policies unverändert.
- **Tests:** `node tests/scene_import_test.mjs` (21 Fälle, Function mit Datenbank im Speicher). Die Migration läuft im lokalen Postgres-Test fehlerfrei. Der alte Test `tests/rls_test.sql` schlägt in Zeile 92 schon auf `main` fehl (Regel seit 1.1 überholt), unabhängig von dieser Änderung.

## 1.8.0 – 22.10.2026
- **Dokumente und Karten verknüpfen:** Dokumente lassen sich mit Elementen der Spielerkarte und der Storytellerkarte verknüpfen. Der Link gilt in beide Richtungen. Im Detailfeld eines Knotens stehen die verknüpften Dokumente (Klick springt zum Dokument). In der Dokumenten-Liste stehen an jedem Dokument die verknüpften Knoten (Klick springt zum Knoten, „×“ löst die Verknüpfung). Verknüpfen und Lösen geht auf der Spielerkarte nur im Modus Bearbeitung. Verknüpfungen mit Elementen der Storytellerkarte sieht nur der Storyteller.
- **Rechte:** Neue Migration `20261022120400_document_links_v1_7.sql` mit Tabelle `document_links` (nur SELECT, INSERT, DELETE für `authenticated`, `anon` ohne Rechte), drei Policies (jetzt 67). Löscht man einen Spielerkarten-Knoten, entfernt ein Trigger dessen Verknüpfungen. Löscht man ein Dokument, verschwinden seine Verknüpfungen (Cascade).
- **Spielerkarte:** Der Typ eines Knotens ist eine Auswahl (Kindred, Ghoul, Sterblicher, Ort, Organisation, vorhandene Typen, „— ohne Typ —“, „＋ Neuer Typ …“). Das stammt aus Pull Request 1.
- **Tests:** Rechte 259 Fälle (R300 bis R327), Browser 163 Fälle (U112b, U230 bis U232).

## 1.7.0 – 22.10.2026
- **Dokumente:** Titel und Beschreibung lassen sich nach dem Hochladen ändern („Bearbeiten“ auf der Karte). Das darf der Uploader bei eigenen, veröffentlichten Dokumenten und der Storyteller bei allen. Die Datei selbst bleibt unverändert.
- **Rechte:** Neue Migration `20261022120300_documents_edit_v1_6.sql`. UPDATE auf `documents` ist per Spalten-GRANT auf `title`, `description` und `draft` beschränkt (Speicherpfad, Uploader, Dateiname und Größe bleiben gesperrt). Neue Policy `documents_update_own`. Spieler können eigene Dokumente nicht zum Entwurf machen.
- **Tests:** Rechte 237 Fälle, Browser 159 Fälle (U109).

## 1.6.1 – 22.10.2026
- **Kontrast:** Im Dunkelmodus ist der Rotton für Text (`--blood`) heller (`#df7482` statt `#d76675`). Rote Badges („Nur Storyteller“, „versteckt“) erreichen 5,2:1 statt 4,48:1 und erfüllen damit WCAG AA. Der Test U155b ist grün.

## 1.6.0 – 22.10.2026
- **Szenen-Vorrat:** Neuer Tab „Szenen“ (nur Storyteller). Szenenkarten lassen sich sammeln, ohne sie vorab einer Session zuzuordnen. Ansichten Vorrat, Zugeordnet, Alle, dazu eine Suche über Titel, Ort, Stimmung, Ziel, Gegenspieler, Ablauf, Fäden und NPC-Namen.
- **Zuordnen und Verschieben:** Eine Szene aus dem Vorrat ordnest du einer Session zu (auch „Session N (neu)“), verschiebst sie in eine andere oder legst sie in den Vorrat zurück.
- **Import:** `session` im Szenenformat ist optional (Szenenformat 1.1). Im Tab Szenen landet jeder Import im Vorrat, in einer Session-Ansicht in dieser Session.
- **Beziehungskarte:** „Kommt vor in“ zeigt auch Szenen aus dem Vorrat.
- **Datenbank:** Migration `20261022120200_scenes_pool_v1_5.sql` (`scenes.session_number` darf null sein).
- **Tests:** Rechte 230 Fälle (R231, R268 bis R272), Browser 158 Fälle (U220 bis U225).

## 1.5.3 – 22.10.2026
- **Fehler behoben:** In den Szenenkarten und in der Chroniken-Verwaltung erschien an leeren Stellen der Text „null“ (zum Beispiel „nullnull“ unter den Knöpfen). Leere Bausteine werden jetzt überall übersprungen (`lib.js`).
- **Handy:** Die Status-Knöpfe der Szenenkarten (Offen, Gespielt, Übersprungen, Verschoben) sind am Handy ein 2×2-Raster statt abgeschnitten. Verschachtelte Rahmen in aufgeklappten Sessions sind flacher, Innenabstände am Handy kleiner, mehr Platz für den Inhalt.
- **Tests:** U217 (kein „null“) und U163 (Szenenkarten passen auf 390 px Breite), 152 Browser-Fälle.

## 1.5.2 – 22.10.2026
- **Sessions:** Jede Session ist eine aufklappbare Zeile in der Liste. Der Inhalt steht direkt unter der Zeile statt am Seitenende, es ist höchstens eine Session offen und die neueste öffnet beim Start. Das Scrollen bleibt auch bei vielen Sessions kurz.
- **Tests:** U61 und U62 neu, Auswahl in U50, U51 und U55 angepasst, 150 Browser-Fälle.

## 1.5.1 – 22.10.2026
- **Anmeldung:** Bei einem Netzfehler prüft die Seite die Ursache und sagt sie: kein Internet, Server (supabase.co) von diesem Gerät aus nicht erreichbar (dann Hinweis auf Werbeblocker, VPN, privates DNS, Filter im WLAN) oder Server erreichbar (Seite neu laden, sonst melden). Der Hinweis zu Werbeblocker und Co. erscheint nur, wenn der Server tatsächlich nicht erreichbar ist.
- **Tests:** 3 neue Browser-Fälle (U02f, U02g, U02h), 148 gesamt.

## 1.5.0 – 22.10.2026
- **Chroniken:** Neuer Bereich „Chroniken“. Eine Chronik gliedert sich in Kapitel und Sessions und zeigt eine Zeitleiste. Der Storyteller legt Chroniken und Kapitel an, ordnet Sessions zu und sieht Lücken. Entwürfe sieht nur der Storyteller.
- **Sessions:** Zusammenfassung, Chronik, Kapitel und Ingame-Datum je Session (alle lesen, der Storyteller schreibt).
- **Szenenkarten (nur Storyteller):** Karten je Session mit Ort, Stimmung, Ziel, Gegenspieler, NPCs mit Motivation, Ausgängen, Ablauf, Fäden und Details. Status, Reihenfolge, Bearbeiten, Löschen.
- **Import:** Szenen als JSON im Format `kbn-scenes/1` (siehe `docs/Szenenformat_v1.md`) mit Prüfung und Vorschau. Ein zweiter Import ersetzt nichts.
- **NPC-Verknüpfung:** NPCs werden über die Notion-ID mit der ST-Karte verknüpft. Auf der ST-Karte zeigt „Kommt vor in“ die Szenen mit Motivation, ein NPC in der Szene springt zum Knoten.
- **Datenbank:** Migrationen `20261022120000_chronicles_v1_4.sql` und `20261022120100_chronicles_grants_v1_4.sql` (Rechte der neuen Tabellen nachgezogen, weil Supabase neue Tabellen für `anon` freigibt).
- **Tests:** Rechte 224 Fälle (57 neue), Browser 145 Fälle (14 neue). Der Rechte-Test bildet die Default Privileges von Supabase nach.
- **Doku:** Benutzerhandbuch und Technische Doku auf Version 1.5, neu `docs/Szenenformat_v1.md`.

## 1.4.0 – 21.10.2026
- **Karten:** Die Suche zeigt alle Treffer als Liste im Seitenfeld (Spielerkarte und Beziehungskarte). Mehrere Treffer sind zugeklappt, genau ein Treffer ist aufgeklappt. Alle Treffer werden auf der Karte hervorgehoben.
- **Storyteller:** „Auf Spielerkarte“ überträgt den Typ (Kindred, Sterblicher, …) nicht mehr. Die Spieler tragen ihn selbst ein, weil er nicht immer offensichtlich ist. Bereits übertragene Knoten behalten ihren Typ.
- **Tests:** Die UAT-Skripte liegen jetzt im Repo unter `tests/uat` (Rechte, Edge Function, Browser). Neue Browser-Fälle für die Suche.
- **Doku:** Benutzerhandbuch und Technische Doku auf Version 1.4.

## 1.3.1 – 21.10.2026
Dokumentation.

- **Neu:** `docs/Technische_Doku.md` (Architektur, Datenbank, Rechte, Edge Function, Betrieb) und `docs/Benutzerhandbuch.md` (Bedienung für Spieler und Storyteller). Beide sind lebende Dokumente, die Pflegeregel steht in der README.

## 1.3.0 – 21.10.2026
Storyteller als Administrator.

- **Rechte:** Der Storyteller darf alles sehen, ändern und löschen: private Notizen und Session-Notizen aller (auch im Namen anderer anlegen), Profile (Anzeigename, Rolle, anlegen, löschen), Notion-Cache und Dateien in fremden Ordnern. Migration `20261021120000_st_admin_v1_1.sql`.
- **Schutz:** Nur der ST ändert Rollen (Trigger `profiles_guard`). Die eigene Rolle und das eigene Profil sind gesperrt, damit sich der ST nicht aussperrt. Spieler behalten ihre bisherigen Rechte.
- **Oberfläche:** Noch unverändert. Bearbeiten und Löschen fremder Notizen über die App ist nicht eingebaut, die Rechte gelten auf Datenbankebene.

## 1.2.0 – 21.10.2026
Zwei Modi für Charakterbögen und Spielerkarte.

- **Ansicht und Bearbeitung:** Auf jedem Charakterbogen, den man ändern darf, und auf der Spielerkarte schaltet ein Schalter oben zwischen **Ansicht** (Standard, alles gesperrt) und **Bearbeitung** um. In der Ansicht sind Eingaben, Anlegen, Bearbeiten, Löschen, Verschieben und „Neu anordnen“ gesperrt. Suche, Filter und Auswählen bleiben möglich. Wer den Bogen nicht ändern darf, sieht nur die Ansicht und hat keinen Schalter. Beim Zurückschalten wird Ausstehendes gespeichert. Die ST-Karte (schreibgeschützt) hat keinen Schalter.

## 1.1.0 – 21.10.2026
Korrekturen aus dem UAT und Anmeldung mit Benutzername.

- **Login:** Anmeldung mit Benutzername statt E-Mail. Intern wird daraus `name@kbn.invalid`; eine eingetippte Adresse mit @ funktioniert weiter. Setup-Anleitung v1.1.
- **Karten:** Gespeicherte Positionen werden nicht mehr durch ein Standard-Raster überschrieben (Cytoscape `layout: preset`).
- **Notion-Cache:** Migration `20261020120400_notion_cache_service_role_v1_0.sql` gibt `service_role` das Recht auf `notion_cache`.
- **Charakterbogen:** Zahlenfelder (Blood Potency, XP) zeichnen den Bogen nicht mehr neu, Eingabe und Fokus bleiben erhalten.
- **Tests:** Der Smoke-Test nutzt das Feld `#login-user`.

## 1.0.0 – 20.10.2026
Neubau als statische Website (GitHub Pages) mit Supabase. Er ersetzt das claude.ai-Artifact v1.

- **Bereiche:** Übersicht, Charaktere (V5-Bogen), Sessions, Spielerkarte, Wiki, Dokumente, Privat, Storyteller.
- **Login:** Passwort-Konten, die Roland anlegt. Passwortänderung erfolgt in der Kopfleiste.
- **Rechte:** Alle Rechte sind serverseitig per RLS und Storage-Policies umgesetzt. Mitgliedschaft heißt, dass ein Profil existiert. Konten ohne Profil sehen nichts.
- **Notion:**
  - Edge Function `notion-proxy`, nur für den ST, mit Cache in `notion_cache` und dem Knopf „Aus Notion neu laden".
  - Nutzt die Data-Source-API (Notion-Version 2025-09-03) mit Fallback auf die alte Database-API.
- **Pause-Schutz:** GitHub-Actions-Ping montags und donnerstags.
- **Backlog umgesetzt:**
  - A1: schneller Zoom (Standard-Wheel-Sensitivität)
  - A2: Positionen dauerhaft in `map_positions`, inklusive automatischer Erstanordnung. Positionen werden vor dem Zeichnen geladen.
  - A3: „Ghul" wird als „Ghoul" angezeigt.
  - A4: Alle Knoten sind gleich groß.
  - A5: Knotenform je Sekte, nur auf der ST-Karte. Ohne Sekte und auf der Spielerkarte gilt ein Kreis.
  - A7: eigene Farbtöne für Wight, Geist, Werwolf, Organisation und Gegenstand. Der SC-Ring ist doppelt und in Tintenfarbe statt Messing.
- **Nicht umgesetzt** (bleibt im Backlog): A8 Porträts, B3 Orte/Organisationen als Knoten.
- **Tests:** RLS-Tests (Postgres 16), Edge-Function-Test (Deno), Browser-Smoke-Test (Playwright).
