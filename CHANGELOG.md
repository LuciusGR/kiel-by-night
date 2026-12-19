# Changelog · Kiel by Night Website

Versionierung: `MAJOR.MINOR.PATCH`. MAJOR steht für Architekturwechsel, MINOR für neue Funktionen oder Schemaänderungen, PATCH für Korrekturen.
Dokumente in `docs/` und Migrationen tragen ihre Version im Dateinamen (`_vX_Y`) und werden nie überschrieben. Ausnahme: `Technische_Doku.md` und `Benutzerhandbuch.md` sind lebende Dokumente (Version im Kopf, Änderungsliste am Ende) und werden bei jeder Änderung an Funktionen, Rechten, Datenbank oder Betrieb mitgepflegt. Änderungen am Schema kommen immer als **neue** Migration.

## 1.39.0 – 19.12.2026
- **Würfelanimation in echtem 3D mit Physik.** Die D10 sind jetzt Körper (fünfseitiges Trapezoeder, zehn Drachenflächen, Software-Rendering auf Canvas, Geometrie und Drehungen in `web/js/dice_geo.js`). Die Symbole sitzen auf den Flächen, verzerren sich mit der Lage und rollen mit, Licht und Schatten geben Tiefe. Physik: deutlich höherer Anfangsschwung vom Rand, Rollreibung (die Drehung folgt der Bewegung), Abprall an allen vier Bildschirmrändern mit Drehimpuls und kleinem Hüpfer, Stöße zwischen den Würfeln. Am Ende dreht sich jeder Würfel so aus, dass die Fläche des tatsächlichen Wurfs mit der Spitze nach oben zeigt (das Ergebnis steht vorher fest). Das Overlay bleibt weiter bis zum nächsten Klick stehen. Tests: `dice_anim_test.mjs` (6 Fälle, Geometrie und Endlage), U341.
- **Würfel in Bogen und Protokoll:** normale Würfel mit Erfolg (ab 6) grün umrandet, Hunger-Würfel immer rot umrandet und bei Erfolg rot gefüllt. Browser-Test U344.
- **Regel-Links im Würfelprotokoll.** Unter jedem Urteil steht ein Link zur passenden Regelseite im Wiki: Messy Critical und Kritischer Erfolg zu „Regel: Erfolg, Critical und Messy Critical“, Bestialischer Fehlschlag, Totaler Fehlschlag und Fehlschlag zu „Regel: Fehlschlag, Totaler Fehlschlag und Bestial Failure“, Erfolg zu „Regel: Würfelergebnisse und Konsequenzen“, Rouse Check zu „Regel: Rouse Check“. Dasselbe Ergebnis im Würfelfeld des Bogens. Die Seiten werden über ihren Titel gefunden (`loadRuleLinks()` in `dicelog.js`); fehlt eine Seite, erscheint kein Link. Browser-Test U345. Keine Datenbankänderung.

## 1.38.0 – 19.12.2026
- **Änderungen der ST-Karte gehen automatisch ins Brain.** Unter der Karte gibt es den Knopf **„Ins Brain übernehmen“**. Er startet über die neue Edge Function `brain-apply` den Workflow „Brain-Übernahme“ im Brain-Repo (Schema 1.5.0). Der Workflow holt die offenen Vormerkungen über die neue Edge Function `brain-changes`, setzt sie mit `tools/apply-batch.mjs` in `wiki/figuren` und `wiki/beziehungen` um (neue und geänderte Figuren, Notizen zeilenweise, Kanten anlegen, ändern, löschen, Figuren archivieren), committet auf `main`, schickt den Cache an die Website und meldet je Schritt `ok`, `konflikt` oder `fehler` zurück. Übernommenes gilt als erledigt; bei Konflikt (der Brain-Stand weicht vom Vormerk-Stand ab) bleibt die Änderung offen und zeigt den Hinweis aus dem Brain. Die Karte lädt danach neu. Das Kopieren des Stapels in den Chat bleibt als Notlösung.
- **Neu:** Edge Functions `brain-changes` (Token `EXPORT_TOKEN`: GET offene Vormerkungen, POST Ergebnisse) und `brain-apply` (nur ST; startet den Workflow über die GitHub-API, Secret `BRAIN_DISPATCH_TOKEN`). Migration `20261219150000_brain_changes_v1_38` (nur Tabellenrechte für `service_role` auf `st_map_changes`, keine neue Policy). Doku `docs/Brain_Batch_v3.md`. Tests: `fn_uat.mjs` F70 bis F79 (50 Fälle), Browser U343.
- **Inbetriebnahme (einmalig, von Hand):** Migration einspielen und beide Functions deployen. In Supabase das Secret `BRAIN_DISPATCH_TOKEN` setzen: ein GitHub-Token (fein abgestuft, nur Repo `LuciusGR/vtm-brain`, Recht „Actions: Read and write“). Brain-PR (Workflow `brain-apply.yml`) vorher mergen. Ohne das Token antwortet der Knopf mit einem Hinweis; der Workflow lässt sich dann in GitHub unter Actions von Hand starten.

## 1.37.0 – 19.12.2026
- **Würfeln steht oben am Charakterbogen.** Der Abschnitt Würfeln liegt jetzt direkt unter der Sprungleiste, vor Schnellleiste und Bogen (vorher ganz unten); in der Sprungleiste steht „Würfeln“ an erster Stelle.
- **Zwei Wurfarten für den Storyteller** (Bereich Würfel, unter „Nur Storyteller“): „Einfacher Wurf“ mit Name, Pool, Hunger und Schwierigkeit (bisher „NPC-Wurf“) und neu „Wurf mit Attribut, Fertigkeit und Disziplin“: NPC mit Werten von Hand oder ein Charakter, dessen Werte und Hunger aus dem Bogen kommen (änderbar), dazu Modifikator und Schwierigkeit. Pool = Attribut + Fertigkeit + Disziplin + Modifikator. Der Wurf steht im Protokoll und löst die Animation aus. Browser-Test U342.
- **Würfelanimation:** Die Würfel sind jetzt echte D10 (Draufsicht aufs Trapezoeder: fünf helle Drachenflächen, fünf dunklere Dreiecke, Zehneck als Umriss, leichtes Kippen beim Rollen) und liegen aufrecht mit dem Symbol des Ergebnisses. Das Overlay bleibt stehen, bis erneut geklickt, getippt oder eine Taste gedrückt wird (kein Timer mehr); der Klick wird nicht abgefangen. U341 angepasst. Keine Datenbankänderung.

## 1.36.0 – 19.12.2026
- **Notion-Reste entfernt.** Migration `20261219140000_drop_notion_cache_v1_36`: löscht `notion_cache` (leer, 4 Policies), die Sicherung `notion_cache_bak_20261216` und die Importzwischenablage `brain_stage`. Die Function `notion-proxy` ist in Supabase durch eine Stummfassung ersetzt (antwortet 410) und kann im Dashboard gelöscht werden. Der Rechte-Test prüft die Cache-Fälle jetzt an `brain_cache` (ST liest, niemand außer `service_role` schreibt); R195 zählt 76 Policies. Browser-Test-Stub: `brain_cache` statt `notion_cache`.
- **Inbetriebnahme:** Migration einspielen (`node tools/db-migrate.mjs apply 20261219140000_drop_notion_cache_v1_36`). Ohne sie läuft alles weiter, die leeren Tabellen bleiben nur liegen.

## 1.35.0 – 19.12.2026
- **Würfelanimation.** Jeder Wurf (Bogen, Rouse Check, Willenskraft-Neuwurf, NPC-Wurf des Storytellers) zeigt als Vollbild-Overlay Würfel, die mit einfacher Physik rollen (Wurf, Reibung, Wandabprall, Stöße) und mit dem tatsächlichen Ergebnis liegen bleiben. Das Ergebnis steht vorher fest und wird nur gezeigt. Keine Zahlen: schwarze normale Würfel (Fehlschlag leer, Erfolg Ankh, Zehn Ankh im goldenen Ring), rote Hunger-Würfel (Eins Bestie, Erfolg Ankh, Zehn Ankh im Ring mit Zacken). Danach erscheint nur das Urteil (Erfolg, Fehlschlag, Kritischer Erfolg, Messy Critical, Bestialischer Fehlschlag, bei Rouse bestanden oder misslungen). Seit 1.37.0 bleibt das Overlay bis zum nächsten Klick stehen. Bei „Bewegung reduzieren“ im System entfällt es. Der Bogen zeigt das Ergebnis weiter sofort. Neu: `web/js/dice_anim.js` (Canvas), Haken in `postRoll()`; Tests `tests/dice_anim_test.mjs` (3 Fälle) und Browser U341. Keine Datenbankänderung.

## 1.34.2 – 19.12.2026
- **Migration der Brain-Cache-Tabelle nachgetragen.** `brain_cache` (Quelle der ST-Karte seit 1.33.0) wurde am 16.12. über den Supabase-Connector angelegt und hatte keine Datei im Repo; eine frische Datenbank (oder der Rechte-Test) hätte die Tabelle nicht gekannt. Neue Datei `20261216200000_brain_cache_v1_30.sql`, idempotent, bildet die Produktion nach (RLS, Policy `brain_cache_select_st`, Rechte). Keine Änderung an der Produktion. Die Sicherung `notion_cache_bak_20261216` und die Zwischentabelle `brain_stage` gehören nicht dazu (einmalig, nicht im Repo).

## 1.34.1 – 19.12.2026
- **Würfeln: Disziplin als dritter Bestandteil des Pools.** Im Abschnitt Würfeln gibt es jetzt getrennte Auswahlen für Fertigkeit und Disziplin (beide optional). Pool = Attribut + Fertigkeit + Disziplin + Modifikator, also auch Attribut + Disziplin ohne Fertigkeit und alle drei zusammen. Vorher war nur eines von beiden wählbar. „Zweites Attribut“ steht weiter in der Fertigkeitsauswahl. Hinweistext zur Regel: Meist würfeln Disziplin-Kräfte Attribut + Disziplin; alle drei Bestandteile gelten, wo eine Kraft ihren Wert auf einen Wurf addiert (Celerity Fleetness S. 253, Potence Prowess S. 264). Browser-Test U340. Keine Datenbankänderung.

## 1.34.0 – 19.12.2026
- **Spielerkarte: Vollabzug und Wiederherstellung aus dem Brain.** `spielerkarte-export` liefert jetzt Format `kbn-spielerkarte/2` (alle Spalten von Knoten und Kanten, dazu die Positionen der Spielerkarte aus `map_positions`). Neue Edge Function **`spielerkarte-restore`** (Token `EXPORT_TOKEN`) stellt die Karte aus der Kopie im Brain (`wiki/beziehungen/spielerkarte-daten.json`) wieder her: ohne `apply` nur Trockenlauf mit Zusammenfassung, mit `apply` anlegen oder überschreiben, mit `replace` zusätzlich löschen, was nicht in der Datei steht. Prüft die Datei vollständig vor dem ersten Schreiben (Format, Ids, doppelte Namen, Kantenenden, Richtung). Konten und Charaktere, die es nicht mehr gibt, werden auf null gesetzt. Die Website bleibt die Datenbasis, das Brain schreibt nie von selbst zurück.
- **Datenbank:** Migration `20261219120000_spielerkarte_restore_v1_34` (nur Tabellenrechte für `service_role`: `map_positions` lesen, die drei Kartentabellen schreiben). Keine neue Tabelle, keine neue Policy. Zusätzlich Migration `20261219130000_spielerkarte_dokumente_v1_34` (Tabellenrechte für `service_role` auf `documents` und `document_links`).
- **Verknüpfte Dokumente gehören zur Kopie.** `spielerkarte-export` v1.2 liefert die Verknüpfungen der Spielerkarte (`document_links`, scope `player`), die zugehörigen Dokumentzeilen und die Dateien als Base64 (höchstens 3 MB je Datei, 12 MB gesamt, sonst `file_skipped`). `spielerkarte-restore` v1.1 lädt die Dateien in den Bucket `documents`, schreibt Dokumente und Verknüpfungen und löscht mit `replace` nur Verknüpfungen der Spielerkarte, nie Dokumente; fehlt das Konto aus `uploader_id`/`created_by`, springt ein ST-Konto ein. Eine Kopie ohne Dokumentfelder (älterer Stand) lässt Dokumente und Verknüpfungen unberührt. Nicht enthalten bleiben Verknüpfungen der ST-Karte (scope `st`) und Dokumente ohne Verknüpfung zur Spielerkarte.
- **Tests:** `fn_uat.mjs` 40 Fälle (neu F40 bis F44 Export, F50 bis F61 Wiederherstellung inkl. Dokumente).

## 1.33.0 – 19.12.2026
- **Notion-Ablösung: Das Brain liefert die ST-Karte.** NPCs und Beziehungen kommen aus dem Brain-Repo `LuciusGR/vtm-brain` (`wiki/figuren`, Kantentabellen in `wiki/beziehungen`). Neue Edge Function **`brain-proxy`** (nur ST, liest `brain_cache`, gleiche Antwort wie früher `notion-proxy` mit `source: "brain"`), **`brain-import`** (nimmt den Cache vom Brain entgegen, Token `EXPORT_TOKEN` wie bei `spielerkarte-export`, prüft Form und Größe, lehnt leere Figurenliste ab). `notion-proxy` und sein Test entfallen, `scene-import` liest `brain_cache` statt `notion_cache`. Im Brain erzeugen `tools/brain-to-cache.mjs` und `tools/brain-push.mjs` die Nutzlast (102 Figuren, 268 Kanten, Schlüssel `notion_id` unverändert, daher bleiben Kartenpositionen, Szenen-NPCs und Verknüpfungen erhalten); der Workflow „Brain-Cache“ läuft bei jedem Push auf `main`, der Figuren oder Beziehungen ändert.
- **Texte:** „Aus dem Brain neu laden“, „Änderungen fürs Brain“, Fehlermeldung nennt `brain-proxy`. Der Änderungsstapel behält die Kennung `kbn-notion-batch/1`, wird aber im Brain umgesetzt (`docs/Brain_Batch_v2.md`). Die Tabelle `notion_cache` bleibt unangetastet (leer, Sicherung `notion_cache_bak_20261216`).
- **Datenbank:** keine neue Migration (`brain_cache` besteht seit 1.30). Inbetriebnahme: Functions `brain-proxy` und `brain-import` deployen (JWT-Prüfung aus, siehe `supabase/config.toml`), Brain-PR mergen, Workflow „Brain-Cache“ einmal von Hand starten.
- **Tests:** `fn_uat.mjs` neu für beide Functions (23 Fälle, vorher 24 für `notion-proxy`), Browser U134 bis U136 und U310/U314 an die neuen Texte angepasst. Rechte 406/406, Function 23/23, Fälle zur Karte und Szenen grün, Vollauf vor dem Merge.

## 1.32.0 – 18.12.2026
- **Schnellleiste am Charakterbogen.** Über dem Bogen steht für alle, die ihn ändern dürfen (Besitzer und ST), eine Leiste mit Hunger −1/+1, **Rouse** (würfelt, schreibt den Wurf ins Würfelprotokoll und trägt bei Fehlschlag Hunger +1 ein), Willpower ausgeben, schwer oder zurück, Health oberflächlich, schwer oder heilen, dazu der Zustand als Kurztext („Hunger 2 · Willpower 4/5 · Health 6/7“). Die Leiste wirkt auch im Modus Ansicht, ein Tipp ist ein Kästchen. Bei vollem Tracker wird ein oberflächliches Kästchen schwer, bei Hunger 5 gibt es keinen freiwilligen Rouse, sondern den Hinweis auf den Hunger-Frenzy-Test (V5 Grundregelwerk S. 211). **Rückgängig** nimmt die letzte Aktion zurück (bis zu 20 Schritte, ein Rouse-Wurf bleibt im Protokoll stehen).
- **Würfeln trägt ein:** „Rouse Check“ und „Willenskraft“-Neuwurf im Abschnitt Würfeln schreiben Hunger und Willpower jetzt in den Bogen (vorher: selbst eintragen). Wer den Bogen nicht ändern darf, würfelt wie bisher ohne Eintrag.
- Reine Logik in `web/js/quick_logic.js`. Keine Datenbankänderung für die Schnellleiste (die einzige Migration dieser Version gehört zu Zu- und Absagen, siehe unten).
- **Speichern beim Schließen oder Wechseln des Tabs.** Bisher konnte eine Änderung fehlen, wenn man den Tab in den 800 ms nach der letzten Eingabe schloss (bekannte Einschränkung). Charakterbogen, Creator und die verschobenen Knoten der Karten schreiben jetzt sofort, sobald die Seite verborgen wird (Tab zu oder gewechselt, App gewechselt, Handy gesperrt; `visibilitychange` und `pagehide`, neue Hilfsfunktion `onHide()` in `lib.js`). Solche Anfragen schickt supabase-js mit `keepalive`, damit der Browser sie auch nach dem Schließen zu Ende führt (bis 60 KB je Anfrage, größere gehen wie bisher). Browser-Test U325.
- **Wiki: „Verlinkt von“ und Inhalt.** Unter jeder Seite stehen alle Seiten, die mit `[[Titel]]` auf sie verweisen (nur Seiten, die man lesen darf; versteckte nur beim ST). Ohne Verweise erklärt ein Hinweis, wie man einen setzt. Ab drei Zwischenüberschriften steht über dem Text eine Gliederung, ein Klick springt zur Überschrift. Logik in `web/js/wiki_logic.js`, Test `tests/wiki_test.mjs` (3 Fälle), Browser U326.
- **Fäden zusammenführen.** Bisher waren zwei Schreibweisen desselben Fadens zwei Fäden (bekannte Einschränkung). Jetzt zählen Groß/Klein, Umlaute (ä = ae), Anführungszeichen und Satzzeichen am Ende nicht mehr. In der Fäden-Übersicht steht bei mehreren Schreibweisen „Auch geschrieben: …“ mit „Überall … schreiben“; ähnliche Fäden (vermutlich Tippfehler, Editierabstand 1 oder 2) erscheinen oben mit „Zusammenführen“ (nach Rückfrage, Ziel ist der Faden mit mehr Szenen); jeder Faden lässt sich **umbenennen**, das ändert alle seine Szenen. Im Szenenformular stehen unter „Fäden“ die vorhandenen Fäden zum Anklicken, und beim Speichern übernimmt die Szene deren Schreibweise. Logik in `web/js/threads_logic.js`, Test `tests/threads_test.mjs` (6 Fälle), Browser U327.
- **Übersicht: „Zur Erinnerung“.** Unter dem nächsten Termin steht die letzte gespielte Session (Titel, Datum, Link) mit den ersten fünf Zeilen der Zusammenfassung, für Spieler die Zahl der eigenen Notizen dazu, außerdem Ambition, Desire und die ersten drei Touchstones der eigenen Charaktere. Spoilerfrei: nur, was die Person ohnehin lesen darf, keine Szenen und keine ST-Daten. Die Übersicht liest `session_info` jetzt auch für Spieler (Policy `session_info_select` erlaubt das allen Mitgliedern). Browser U328.
- **Formatierung: Rückstrich hebt die Wirkung auf.** `\*so\*` bleibt mit Sternchen, `\#` am Zeilenanfang bleibt eine Raute, `\-` macht keinen Aufzählungspunkt, `\[[` keinen Verweis, `\\` zeigt einen Rückstrich. Andere Rückstriche (z. B. `C:\Kiel`) bleiben, wie sie sind. Gilt überall, wo formatiert wird (Notizen, Zusammenfassungen, Wiki); „Verlinkt von“ zählt `\[[ ]]` nicht. Hinweis unter den Eingabefeldern ergänzt. Browser U329.
- **Änderungen am Bogen.** Unter dem XP-Verlauf steht aufklappbar „Änderungen am Bogen“: wer wann Attribute, Fertigkeiten (auch Spezialisierungen), Disziplinen, Vorteile, Hintergründe, Nachteile, Humanity, Stains, Blood Potency oder XP geändert hat, z. B. „Dexterity 2 → 3“, „Dominate neu (1)“. Änderungen derselben Person binnen 15 Minuten stehen in einem Eintrag, Zurückgenommenes verschwindet wieder. Hunger, Health, Willpower und Texte stehen nicht drin. XP-Vergabe durch den ST erscheint ebenfalls. Das Protokoll liegt im Bogen (`sheet.history`, höchstens 200 Einträge), keine neue Tabelle; es beginnt mit dieser Version. Logik in `web/js/sheet_history.js`, Test `tests/sheet_history_test.mjs` (4 Fälle), Browser U330.
- **Zu- und Absagen zum nächsten Termin, Kalenderdatei.** Unter „Nächste Session“ in der Übersicht: „Zusage“, „Vielleicht“, „Absage“ mit Anmerkung, Zählung („2 zugesagt · 1 vielleicht · 0 abgesagt · 1 offen“) und Liste aller Antworten samt den Offenen. „In den Kalender“ lädt eine `.ics`-Datei (ganztägig, feste UID je Session, damit ein erneuter Import den Termin ersetzt). Kalenderdatei in `web/js/ics.js`, Test `tests/ics_test.mjs` (4 Fälle).
- **Datenbank:** Migration `20261218060000_session_rsvp_v1_32` mit Tabelle `session_rsvps` und 4 Policies (insgesamt 79): alle Mitglieder lesen, jeder schreibt, ändert und löscht nur die eigene Antwort, der ST löscht auch fremde. `anon` ohne Rechte. Rechte-Tests R499 bis R513, R195 erwartet 79 Policies. Browser U331; die Attrappe `fake-supabase.js` kennt `session_rsvps`.
- **Inbetriebnahme:** Migration mit `node tools/db-migrate.mjs apply 20261218060000_session_rsvp_v1_32 --dry-run`, dann ohne `--dry-run` (oder im SQL-Editor). Ohne Migration zeigt die Übersicht „Zu- und Absagen sind noch nicht eingerichtet“, alles andere läuft.
- **Szenen duplizieren.** Knopf „Duplizieren“ auf jeder Szenenkarte: Kopie mit allen Feldern, Fäden und NPCs samt Motivation, Titel „… (Kopie)“, Status offen, hinten im selben Bereich (Session oder Vorrat). Browser U332.
- **XP-Übersicht für den ST** im Reiter Gruppe: je Charakter XP gesamt, ausgegeben, frei, die letzten drei XP-Einträge und die Zahl der Änderungen am Bogen in den letzten 14 Tagen. Browser U333. Die Sicherung enthält jetzt auch `session_rsvps`.
- **Schriftgröße umschaltbar.** Neben „Theme“ ein Auswahlfeld „Schrift“: Normal, Groß (112,5 %), Sehr groß (125 %). Gilt je Browser (`kbn-fs`), wird vor dem ersten Rendern gesetzt, steht am Handy im Menü und auf der Anmeldeseite. `body` nutzt jetzt `1rem` statt `16px`. Browser U334.
- **Bogen als Datei.** Oben am Bogen „Als Datei“ (für alle, die ihn sehen): JSON im Format `kbn-sheet/1`, ohne Änderungsprotokoll und Porträt. „Aus Datei laden“ (Besitzer und ST): ersetzt alle Werte nach Rückfrage, Name, Porträt und Protokoll bleiben, der Clan kommt aus der Datei, wenn der Bogen keinen hat; die Änderung steht im Protokoll. So lässt sich ein Bogen sichern oder als Vorlage für einen anderen nutzen. Logik in `web/js/sheet_file.js`, Test `tests/sheet_file_test.mjs` (3 Fälle), Browser U335.
- **Ziele am Bogen.** Neuer Abschnitt „Ziele und Vorhaben“ vor dem XP-Verlauf: Desire, Ambition oder eigenes Ziel mit Text, Erledigt-Haken (mit Datum, erledigte stehen unten und durchgestrichen) und ✕. Offene Ziele der eigenen Charaktere stehen in der Übersicht unter „Zur Erinnerung“. Im Bogen-JSON als `goals`, keine Datenbankänderung. Browser U336.
- **Spielabend: Nachtuhr.** Rechts über der Coterie: Uhrzeit im Spiel (groß), Knöpfe −10 min, +10 min, +30 min, +1 h (auch über Mitternacht), Uhrzeit und Sonnenaufgang frei einstellbar (Vorgabe 21:00 und 08:30), „noch … bis Sonnenaufgang“, rot hervorgehoben unter zwei Stunden, mit Ausrufezeichen unter einer. Je Session im Browser des ST gespeichert (`kbn-clock:<Session>`). Logik in `web/js/night_clock.js`, Test `tests/night_clock_test.mjs` (3 Fälle), Browser U337.
- **Spielabend: Gegner im Kampf.** Unter der Coterie: NPCs mit Name und Health (1 bis 20), Knöpfe oberflächlich, schwer, heilen (Regeln wie die Schnellleiste: voller Tracker wandelt oberflächlich in schwer), Anzeige „ausgeschaltet“ bei vollem schweren Schaden, „Alle entfernen“. Je Session im Browser des ST (`kbn-foes:<Session>`), keine Datenbank. Browser U338.
- **Dokumente: Bild vor dem Hochladen drehen.** Bei JPEG, PNG und WEBP erscheint nach der Dateiwahl eine Vorschau mit „Drehen ↻“ (je Klick 90 Grad im Uhrzeigersinn). Hochgeladen wird das gedrehte Bild (Canvas, gleicher Name und Typ). GIF und andere Formate bleiben unverändert. Testgerüst: der Upload-Spion in `ui_uat.mjs` merkt sich zusätzlich die Datei. Browser U339.
- **Bestehende Tests angepasst:** U275 erwartet jetzt, dass der Willenskraft-Neuwurf 1 Willpower einträgt (gewollte Änderung der Schnellleiste), U276 sucht den Knopf „Eintragen“ exakt (sonst trifft er „Rouse Check würfeln und Hunger eintragen“). Keine Datenbankänderung (nur die Spalte `scenes.threads` wird geschrieben, wie bisher beim Bearbeiten).
- **Tests:** `tests/quick_test.mjs` (9 Fälle), Browser U324 und U325. Neue Fälle der ganzen Version: Rechte R499 bis R513, Browser U324 bis U339, Node-Tests `quick`, `wiki`, `threads`, `sheet_history`, `sheet_file`, `ics`, `night_clock`. Vollauf `npm test` am 18.12.2026 nach dem letzten Punkt: Rechte 406/406, Function 24/24, Browser 257/257 grün, dazu alle Node-Tests (`quick`, `wiki`, `threads`, `sheet_history`, `sheet_file`, `ics`, `night_clock`, `dice`, `creator`, `mapchanges`) grün.

## 1.31.0 – 17.12.2026
- **Spielerkarte-Export für das Brain.** Neue Edge Function `spielerkarte-export`: liefert Knoten und Kanten der Spielerkarte als JSON, nur lesend, nur diese zwei Tabellen, Aufruf mit Lesetoken (Header `x-export-token`, Secret `EXPORT_TOKEN`, mindestens 32 Zeichen). Ein geplanter Lauf im privaten Repo `vtm-brain` ruft sie alle 6 Stunden ab und schreibt `wiki/beziehungen/spielerkarte.md`.
- **Datenbank:** Migration `20261217200000_spielerkarte_export_grants_v1_31` gibt `service_role` SELECT auf `player_map_nodes` und `player_map_edges` (sonst nichts). Im Projekt bereits angewendet (dort unter dem Namen `spielerkarte_export_grants_v1_30`). Keine Policy, keine Tabelle neu.
- **Inbetriebnahme:** Secret `EXPORT_TOKEN` setzen (`openssl rand -hex 32`), denselben Wert als GitHub-Secret `SPIELERKARTE_EXPORT_TOKEN` im Repo `vtm-brain`. Bei Verdacht: Secret ändern oder löschen, dann ist der Weg zu.
- Nicht automatisch getestet (kein Rechte- oder Browser-Test berührt): der Vollauf `npm test` lief für diese Änderung nicht.

## 1.30.0 – 17.12.2026
- **Gemeinsames Würfelprotokoll.** Bisher sah nur die würfelnde Person ihr Ergebnis. Jetzt landet jeder Wurf aus dem Charakterbogen (Pool, Willenskraft-Neuwurf, Rouse Check) im neuen Bereich **Würfel**, den alle Mitglieder live sehen (Realtime): wer, Beschriftung, Pool, Hunger, alle Würfel (Hunger-Würfel rot), Urteil (Erfolg, Kritischer Erfolg, Messy Critical, Fehlschlag, Bestialischer Fehlschlag), Erfolge und Schwierigkeit, mit Uhrzeit. Die jüngsten 100 Würfe stehen da.
- **ST fordert Würfe an.** Im Bereich Würfel legt der ST eine Anforderung an (für alle oder einen Charakter, mit Text und optionaler Schwierigkeit). Am Charakterbogen erscheint sie als Auswahl „Angefordert vom Storyteller“ und übernimmt die Schwierigkeit; der Wurf damit erfüllt sie (bei „alle“ je Person). Der ST kann Anforderungen zurücknehmen, für NPCs würfeln (Name, Pool, Hunger, Schwierigkeit) und das Protokoll leeren (mit Rückfrage).
- **Datenbank:** Migration `20261217120000_dice_log_v1_30` mit den Tabellen `dice_rolls` und `dice_requests`, 6 neuen Policies (insgesamt 75), Realtime für beide Tabellen (insgesamt 9). Alle Mitglieder lesen, jeder schreibt nur eigene Würfe (für Charaktere nur die eigenen, der ST für alle), ändern ist ausgeschlossen, löschen nur der ST. Ein Trigger prüft Wertebereich und Würfelzahl und **berechnet Erfolge, Kritisch, Messy und Bestial aus den Würfeln neu**, ein gefälschtes Ergebnis wird überschrieben. Die Würfel selbst würfelt weiter der Browser (kein Schutz gegen manipulierte Würfel, nur gegen falsche Ergebnisse).
- **Tests:** Rechte R470 bis R498, Browser U321 bis U323; R195 (Policies 75) und R199 (Realtime 9) angepasst. Die Attrappe `fake-supabase.js` kennt `not()` und `gte()`.
- **Inbetriebnahme:** Migration mit `node tools/db-migrate.mjs apply 20261217120000_dice_log_v1_30` (zuerst `--dry-run`) oder im SQL-Editor einspielen, danach Stand nach `main`. Ohne Migration zeigt der Bereich Würfel eine Fehlermeldung, der Bogen würfelt weiter, meldet aber, dass der Wurf nicht im Protokoll steht.

## 1.29.1 – 13.12.2026
- **Wiki-Regelseiten thematisch geordnet.** Statt nach Buch stehen die Inhalte jetzt nach Thema: Jede Disziplin (Animalism, Auspex, Celerity, Dominate, Fortitude, Obfuscate, Potence, Presence, Protean, Blood Sorcery, Oblivion) enthält ihre Kräfte aus Grundregelwerk, Players Guide, Companion, Gehenna War, The Black Hand und Blood-Stained Love; Buch und Seite stehen im Eintrag. Eigene Seiten für Übersicht mit Clans, Blood-Sorcery-Rituale, Oblivion-Zeremonien und Thin-Blood-Alchemie. Kategorie **Disziplinen** hat damit 15 Seiten, **Regeln** 5 (XP und neue Vorteile, Haven, Backgrounds, Merits und Flaws, Clan Hecata). Doppelte Seiten (zwei XP-, zwei Backgrounds-Seiten) sind zusammengelegt.
- **Datenbank:** Migration `20261213130000_wiki_themen_v1_29_1` ersetzt die Seiten ohne Ersteller aus v1.29 und legt die neuen an (nur Daten, idempotent). `20261213120000_wiki_disziplinen_v1_29` entfällt, sie wurde nie eingespielt.

## 1.29.0 – 13.12.2026
- **Wiki mit V5-Regeln befüllt.** Neue Kategorie **Disziplinen** (23 Seiten): Disziplinen aller 14 Clans plus Caitiff und Thin-Bloods mit Zuordnung Clan zu Disziplin und zurück, Lernen und Steigern, die elf Disziplinen einzeln (Animalism bis Protean, Oblivion, Blood Sorcery), Rituale, Oblivion-Zeremonien, Thin-Blood-Alchemie und die zusätzlichen Kräfte aus Players Guide, Companion, Gehenna War, The Black Hand, Blood-Stained Love und Cults of the Blood Gods.
- Neue Kategorie **Regeln** (6 Seiten): XP-Vergabe, Kostentabelle und Erwerb neuer Vorteile (Merits, Backgrounds, Contacts, Loresheets, Disziplinen, Blood Potency), alle Haven-Regeln (Basis-Haven, Haven-Merits und -Flaws, geteilte Havens, Sonne und Schlaf, Verlust), Backgrounds, Merits und Flaws, Erfahrung und Verbesserung.
- Jede Seite nennt am Ende Buch und Seitenzahl; Status Entwurf. Nur offizielle V5-Bücher, kein Fan-Material.
- **Datenbank:** zwei reine Datenmigrationen (`20261213120000_wiki_disziplinen_v1_29`, `20261213120100_wiki_regeln_xp_haven_v1_29`), idempotent, kein Schema, keine Rechte. Tabellen der Quelle sind als Aufzählung umgesetzt (die Wiki-Formatierung kennt keine Tabellen).
- **Inbetriebnahme:** Stand nach `main`, dann `node tools/db-migrate.mjs apply 20261213120000_wiki_disziplinen_v1_29 --dry-run`, danach ohne `--dry-run`, ebenso die zweite Datei (oder beide Dateien im SQL-Editor ausführen). Die Seiten haben keinen Ersteller, löschen darf nur der ST.

## 1.28.0 – 06.12.2026
- **Charakter-Entwürfe löschen.** Eigene Entwürfe lassen sich jetzt direkt in der Liste („Meine Charaktere in Arbeit“) mit **„Entwurf löschen“** entfernen, ohne den Creator zu öffnen. Im Creator steht der Knopf in der Kopfzeile und damit in **jedem** Schritt (vorher nur im letzten, als „Entwurf löschen“ neben „Zur Prüfung einreichen“). Beide Wege fragen vorher nach und löschen endgültig. Eingereichte Charaktere haben keinen Löschknopf (sie zuerst zurückziehen). Gemeinsame Funktion `deleteDraft()` in `creator.js`; sie meldet auch, wenn die Datenbank nichts gelöscht hat.
- **Keine Datenbankänderung.** Die Policy `characters_delete` (Besitzer nur im Status Entwurf) gab es seit 1.24.0.
- **Tests:** Browser U320.

## 1.27.0 – 06.12.2026
- **Charakter-Creator: alle V5-Regelbücher berücksichtigt.** Die erste Fassung (1.24.0) kannte nur das Grundregelwerk. Jetzt sind auch Players Guide, The Black Hand (Sabbat), Blood Sigils sowie die Loresheets aus Grundregelwerk, Anarch, Camarilla und Black Hand eingearbeitet. Camarilla, Anarch, Companion, Hecata, Forbidden Religions und Chicago by Night enthalten keine neuen Erschaffungsregeln (Companion: nur Sterbliche und Ghule). „Los Angeles by Night“ ist ein eingescanntes Bild-PDF aus dem klassischen Regelwerk (V20-Ära) und für V5 nicht verwendbar.
- **Clans:** die sieben Clans des Players Guide sind wählbar (Banu Haqim, Hecata, Lasombra, Ministry, Ravnos, Salubri, Tzimisce) mit Disziplinen, Bane, Compulsion und Kurzbeschreibung. Dazu die **Bane-Varianten** aller 14 Clans (Players Guide S. 56 bis 59) als Haken im Clan-Schritt, mit Zustimmung des Storytellers. Der Nachteil **Twice-Cursed** trägt beide Banes.
- **Disziplinen:** neue Disziplin **Oblivion** mit Kräften der Stufen 1 bis 3, dazu die neuen Kräfte und **Amalgam-Kräfte** des Players Guide in den bestehenden Disziplinen. Amalgam-Kräfte zeigen ihre Bedingung im Menü (`Amalgam: Auspex 1`, `setzt … voraus`) und werden geprüft (zweite Disziplin mit der nötigen Stufe, Voraussetzungskräfte). **Oblivion-Zeremonie** der Stufe 1 gratis (mit passender Kraft), zusätzliche Rituale der Stufe 1 (Players Guide, Blood Sigils), Alchemie-Formeln der Stufe 1 (Grundregelwerk, Players Guide, Blood Sigils).
- **Jäger-Typen:** 6 neue aus dem Players Guide (Extortionist, Graverobber, Grim Reaper, Montero, Pursuer, Trapdoor) und 8 **nur für Sabbat** aus The Black Hand (Scavenger, Reclaimer, Hedonist, Domina, Masochist, Ripper, Executioner, Absolver) mit festem Disziplin-Punkt zusätzlich zur Wahl, Humanity- und Blood-Potency-Änderungen und Nachteilen. Banu Haqim dürfen mit Bagger und Osiris Blood Sorcery wählen.
- **Sabbat:** Auswahl des **Path of Enlightenment** (5 Pfade) im Schritt Überzeugungen, Haken „Pfad-Conviction“, Prüfung (mindestens eine Pfad-Conviction). Hintergrund **Ritae** nur für Sabbat.
- **Vorteile:** Master List des Players Guide (rund 35 neue Vorteile, Hintergründe und Nachteile mit Voraussetzungen, z. B. Tempered Will, Zeroed, Cobbler, Nuit Mode, Twice-Cursed), **Caitiff-Vorteile und -Nachteile** (nur für Caitiff), **58 Loresheets** als eigene Auswahl (höchstens eine pro Charakter), Dot-Rahmen nach Master List korrigiert (Mask 1 bis 2, Retainers 1 bis 3, Dark Secret und Enemy bis 4). Angebot und Prüfung richten sich nach Clan und Sekte.
- **Thin-Bloods:** acht neue Vorteile (z. B. Abhorrent Blood, Faith-Proof, Swift Feeder) und acht neue Nachteile (z. B. Heliophobia, Sun-Faded, Unending Hunger). **Thin-blood Alchemist** wählt eine Formel, **Discipline Affinity** eine Disziplin samt Kraft (erscheint als Disziplin im Bogen).
- **Nicht eingebaut:** Blutlinien (Eintrag per „Anderer Clan“ und eigenem Eintrag), Loresheets aus Büchern ohne zugängliche Titelliste, Clan-Coterie-Merits und Gruppenvorteile (Companion), Ghul- und Sterblichen-Erschaffung, das inoffizielle Fan-Heft „Players Guide extras“ (Storytellers Vault).
- **Keine Datenbankänderung.** Die Regeldaten liegen im Browser (`web/js/rules_v5.js`), gespeicherte Entwürfe bleiben gültig (neue Felder werden aufgefüllt).
- **Tests:** `tests/creator_test.mjs` jetzt 31 Fälle (11 neue), Browser U316 bis U319.

## 1.26.0 – 06.12.2026
- **Beziehungskarte bearbeiten, über eine Puffertabelle.** Der Storyteller kann auf der Beziehungskarte (ST-Karte) NPCs und Beziehungen ändern, anlegen und zum Löschen vormerken, ohne direkt in Notion zu schreiben. Im Modus „Bearbeitung“ gehen die Änderungen in die neue Tabelle `st_map_changes`. Die Karte legt sie über den Notion-Stand (`＋` neu, `✎` geändert, `✕` zum Löschen, gestrichelte Kanten, Hinweis im Detailfeld). Bearbeitbar sind Name, Wesen, Sekte, Tags, Notizen, Status, Kategorie, Clan, Generation/Rang, Fraktion und Map-Label der NPCs sowie Endpunkte, Beschriftung, Richtung und Beschreibung der Beziehungen. Es wird nur der Unterschied zum Notion-Stand gespeichert (mit dem Stand davor, zur Konfliktprüfung); wer eine Änderung zurücksetzt, entfernt die Vormerkung. Wesen und Auswahlfelder bieten nur die vorhandenen Notion-Werte an.
- **Feld „Änderungen für Notion“ unter der Karte:** Liste der offenen Vormerkungen, „Verwerfen“ je Eintrag und für alle, **„Stapel kopieren“** (Text mit JSON im Format `kbn-notion-batch/1`, zum Einfügen im Chat), „Als Datei laden“, **„Als übernommen markieren“** (setzt den Status und liest Notion frisch) und „zuletzt übernommen“ mit „wieder öffnen“. Claude übernimmt den Stapel mit den Notion-Werkzeugen; die Website schreibt weiterhin nie nach Notion. Format und Regeln: `docs/Notion_Batch_v1.md`.
- **Kleinere Änderungen:** Knoten der ST-Karte bleiben auch in der Ansicht verschiebbar (`freeLayout`), „Neu anordnen“ ebenso. `map.js` bekommt Haken für Typen, Zusatzfelder, Vormerk-Markierung und Löschbeschriftung der Quelle. Die Karte fragt Notion beim Vormerken nicht neu ab.
- **Datenbank:** neue Migration `20261206150000_st_map_changes_v1_26` (Tabelle `st_map_changes`, nur ST über RLS, `anon` ohne Rechte). Policies 68 → 69.
- **Inbetriebnahme:** Stand nach `main` bringen, Migration einspielen (`node tools/db-migrate.mjs apply 20261206150000_st_map_changes_v1_26 --dry-run`, dann ohne `--dry-run`). Ohne Migration zeigt die Karte den Hinweis „Änderungspuffer nicht verfügbar“ und bleibt lesbar.
- **Tests:** Rechte R451 bis R465 (R195 erwartet 69 Policies), `tests/mapchanges_test.mjs` (10 Fälle für Überlagerung, Unterschied und Stapel), Browser U310 bis U315 (U133 umbenannt).

## 1.25.0 – 06.12.2026
- **Zusammengeführt:** Charakterbogen mit Kacheln für Vorteile, Hintergründe und Nachteile samt aufklappbarem Freitext (siehe 1.21.0 unten) und Entfernen von `ping()` (siehe unten). Die Version wurde beim Merge von 1.24.3 auf 1.25.0 erhöht.
- **Betrieb: `ping()` entfernt.** Die Funktion war seit 1.20.0 ungenutzt, gab jedem mit dem Anon-Key die Anzahl der Profile preis und löste im Security Advisor zwei Warnungen aus. Neue Migration `20261206140000_drop_ping_v1_25` (`drop function if exists public.ping();`, ursprünglich 1.20.1 mit Zeitstempel 20261206130000, beim Merge umbenannt, weil dieser Zeitstempel schon der Charakter-Creator-Migration gehört).
- **Tests:** R05 und R137 erwarten jetzt einen Fehler (Funktion gibt es nicht), R193 erwartet 5 Funktionsrechte, `tests/rls_test.sql` ruft `ping_write()`.
- **Inbetriebnahme:** Migration einspielen (`node tools/db-migrate.mjs apply 20261206140000_drop_ping_v1_25 --dry-run`, dann ohne `--dry-run`). Ohne Einspielen bleibt `ping()` bestehen, nichts bricht.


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
