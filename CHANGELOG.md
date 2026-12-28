# Changelog · Kiel by Night Website

Versionierung: `MAJOR.MINOR.PATCH`. MAJOR steht für Architekturwechsel, MINOR für neue Funktionen oder Schemaänderungen, PATCH für Korrekturen.
Dokumente in `docs/` und Migrationen tragen ihre Version im Dateinamen (`_vX_Y`) und werden nie überschrieben. Ausnahme: `Technische_Doku.md` und `Benutzerhandbuch.md` sind lebende Dokumente (Version im Kopf, Änderungsliste am Ende) und werden bei jeder Änderung an Funktionen, Rechten, Datenbank oder Betrieb mitgepflegt. Änderungen am Schema kommen immer als **neue** Migration.

## 1.125.1 – 28.12.2026
- **Schwebende Würfel: Felder gleich hoch.** Modifikator und Schwierigkeit waren höher als die Auswahlfelder, die Beschriftungen standen versetzt. Jetzt zwei gleich breite Spalten, alle Felder 44 px hoch. „Schließen“ ist ein ✕.
- **Schwebende Würfel: Abstände im Kopf.** Titel, Charakterauswahl (ST) und „Schließen“ haben jetzt Abstand, die Auswahl nimmt den freien Platz.
- Keine Migration.

## 1.125.0 – 28.12.2026
- **Private ST-Zusammenfassung je Session.** Unter der Zusammenfassung für alle hat der Storyteller einen eigenen Abschnitt „Meine Zusammenfassung“ (Kennzeichen „Nur Storyteller“) mit Textfeld und Knopf „Zusammenfassung sichern“. Spieler sehen weder den Abschnitt noch den Text, auch nicht über die Schnittstelle: Der Schutz liegt in der Datenbank. Die Sicherung enthält die Tabelle, „Session löschen“ löscht sie mit.
- **Migration** `20261228100000_session_st_notiz_v1_125`: Tabelle `session_st_notes` (Policy nur ST, `anon` ohne Rechte, nicht in Realtime), `restore_backup` um die Tabelle erweitert. **Tests:** U474, R860 bis R869.

## 1.124.2 – 28.12.2026
- **Lange Namen auf der Karte umbrechen.** Beschriftungen der Figuren werden bei etwa 110 px umgebrochen statt mit „…“ abgeschnitten (ST- und Spielerkarte).
- Keine Migration. **Tests:** keine neuen.

## 1.124.1 – 28.12.2026
- **Notizzeilen niedriger.** Die aufklappbaren Notizkacheln (Sessions, Charaktere) waren unnötig hoch, weil der Pfeil in eine eigene Zeile rutschte. Jetzt stehen Titel, Autor/Datum und Pfeil in einer Zeile, die Vorschau darunter.
- Keine Migration. **Tests:** keine neuen.

## 1.124.0 – 27.12.2026
- **Schwebende Würfel auch für den ST.** Der Knopf erscheint auf jeder Seite; im Feld wählt der ST den Charakter, für den er würfelt. Auf einem geöffneten Charakterbogen fehlt der Knopf weiter.
- Keine Migration. **Tests:** `ui_uat.mjs` U473 angepasst.

## 1.123.0 – 27.12.2026
- **Schwebende Würfel.** Spieler mit eigenem Charakter sehen auf jeder Seite unten rechts einen runden Würfelknopf. Er öffnet das Würfelfeld (Attribut, Fertigkeit, Disziplin, Modifikator, Schwierigkeit, Rouse Check, Willenskraft-Neuwurf) als Popover über dem Inhalt: Man würfelt z. B. in der geöffneten Session, ohne die Seite zu verlassen. Das Feld bleibt beim Seitenwechsel offen, Esc oder „Schließen“ schließt es. Rouse und Willenskraft-Neuwurf tragen wie im Bogen Hunger und Willpower ein.
  - Kein Knopf am eigenen Charakterbogen (dort gibt es den Würfelbereich schon) und für den ST (hat den Reiter „Würfel“).
- Keine Migration. **Tests:** `ui_uat.mjs` U473.

## 1.122.0 – 27.12.2026
- **Session für die Übersicht auswählbar.** Der Storyteller setzt im Kopf einer Session (Titel und Datum ändern) das Häkchen „Auf der Übersicht anzeigen“. Gewählte Sessions stehen für alle Konten unter „Nächste Session(s)“, nach Datum sortiert, auch ohne Datum („Datum offen“); vergangene fallen heraus. Ohne Auswahl gilt wie bisher der früheste Termin ab heute.
- **Kalender mit Monatswechsel.** In der Übersicht blättern ‹ und › durch die Monate, „Zum heutigen Monat“ springt zurück. Gespielte und geplante Sessions erscheinen im jeweiligen Monat. Test U472.
- **Migration** `20261227220000_session_uebersicht_v1_122`: Spalte `sessions.on_overview` (Standard falsch) und Trigger, der die Auswahl für Nicht-Storyteller verwirft. **Tests:** U471, R622 bis R626.

## 1.121.2 – 27.12.2026
- **Push für Spieler repariert.** Befund: In der Datenbank hatte kein Spieler ein Gerät angemeldet. Zwei Ursachen: (1) Der Knopf „Benachrichtigungen“ lag nur im Konto-Menü, Spieler fanden ihn nicht. Jetzt steht oben auf der Übersicht ein Hinweis mit Knopf „Benachrichtigungen einschalten“ (iPhone: Anleitung zum Hinzufügen zum Home-Bildschirm, bei im Browser blockierten Meldungen: Anleitung zum Freigeben). (2) „Abmelden“ löschte das Gerät, danach kamen keine Meldungen mehr. Das Gerät bleibt jetzt angemeldet; nach jeder Anmeldung ordnet `syncPush` es dem angemeldeten Konto zu und erneuert ein vom Browser verworfenes Abo, sofern die Erlaubnis noch gilt.
- Keine Migration, Function unverändert.

## 1.121.1 – 27.12.2026
- **Blood Surge nach Blood Potency** (Grundregelwerk S. 216, Roland): Der Bonus nach dem Rouse Check richtet sich nach der Blood Potency im Bogen (BP 1-2 +1, 3-4 +2, 5-6 +3, 7-8 +4, 9-10 +5), bei BP 0 gibt es keinen. Statt pauschal +1. Keine Migration. **Tests:** `tests/quick_test.mjs` angepasst.

## 1.121.0 – 27.12.2026
- **Blood Surge nach Rouse Check.** Nach einem Rouse Check (Würfelbereich oder Schnellleiste) steigt der Pool im Würfelbereich automatisch um **+1** und zeigt „inkl. +1 Blood Surge“. Der Bonus gilt nur für den nächsten Wurf und verfällt danach. „Bonus weglassen“ nimmt ihn zurück (Rouse für Heilen, Aufwachen oder Kräfte), „Rückgängig“ der Schnellleiste ebenso. Die Höhe steht nur in `surgeBonus` (`quick_logic.ts`); der Schalter `SURGE_NACH_BLOOD_POTENCY` schaltet auf den Regelwert je Blood Potency (V5 Corebook S. 216: BP 1-2 +1 … BP 9-10 +5).
- Keine Migration. **Tests:** `tests/quick_test.mjs` +1.

## 1.120.0 – 27.12.2026
- **Charakterbogen: Frenzy- und Remorse-Check.** Neues Feld „Frenzy und Remorse“ unter dem Würfelbereich, auch in der „Ansicht“ (für die Person selbst und den ST).
  - **Frenzy widerstehen:** Art (Wut, Hunger, Angst) und Auslöser wählen, die Schwierigkeit kommt aus der Liste (V5 S. 220) oder wird selbst gesetzt. Pool = aktuelle Willenskraft aus dem Bogen + Humanity ÷ 3 (abgerundet), ohne Hunger-Würfel. Ergebnis: widerstanden (kostet eine Runde), kritisch (ohne Rundenverlust) oder Raserei.
  - **Remorse:** Pool = freie Humanity-Kästchen (10 − Humanity − Stains, mindestens 1), ohne Hunger-Würfel und Neuwurf. Erst „Folgen eintragen“ ändert den Bogen (Stains weg, bei Fehlschlag Humanity −1); „Rückgängig“ im Feld und in der Schnellleiste stellt beides wieder her.
  - Beide Würfe stehen im Würfelprotokoll (Art `pool`, Beschriftung „Frenzy-Widerstand: …“ bzw. „Remorse“).
- Keine Migration. **Tests:** `tests/checks_test.mjs` neu (7 Fälle), U469 neu (Bogen, Protokoll, Folgen, Rückgängig).

## 1.119.0 – 27.12.2026
- **Charakterbogen: Stains auch in der „Ansicht“ antippbar, Knöpfe „Stain +“ und „Stain −“ entfernt.** Ein Tipp auf ein leeres Humanity-Kästchen setzt die Stains bis dorthin, nochmal tippen nimmt einen zurück. Das geht für alle, die den Bogen ändern dürfen, ohne in „Bearbeitung“ zu wechseln (Stains ändern sich im Spiel laufend, kosten keine XP). Humanity und Hunger bleiben in der „Ansicht“ gesperrt.
- Keine Migration. Test U36 angepasst und um die Ansicht erweitert.

## 1.118.4 – 27.12.2026
- **Health mit Resilience: Disziplinname tolerant.** Steht bei Fortitude ein Leerzeichen am Ende oder eine andere Schreibweise, wurde der Bonus nicht erkannt (`resilienceBonus` in `quick_logic.ts`). Der Vergleich ignoriert jetzt Leerzeichen und Groß-/Kleinschreibung. Weitere exakte Namensvergleiche: nur im Schöpfer (Namen aus festen Listen), dort unkritisch.
- Keine Migration. Test: `quick_test.mjs` um zwei Fälle erweitert.

## 1.118.3 – 27.12.2026
- **Browserfehler behoben (Karte):** Beim Verlassen der Karte, während eine Anordnung oder Zoom-Animation lief, meldete Cytoscape „emit … undefined“. Beim Abbau werden nun laufende Anordnung und Animationen angehalten, danach greifen verspätete Aufrufe (Anordnung fertig, Neu-Einpassen) nicht mehr in die zerstörte Karte (`map_graph.ts`).
- **Würfelfeld am Handy:** Selects und Zahlenfelder sind gleich hoch und oben ausgerichtet, sodass „Disziplin“ und „Modifikator“ auf einer Linie stehen. Hinweise (Toasts) fangen keine Tipps mehr ab und verdecken so keine Knöpfe darunter; Hinweise mit Aktionsknopf bleiben bedienbar.
- Keine Migration.

## 1.118.2 – 27.12.2026
- **Charakterbogen: Stains eintragbar, Punkte nicht mehr oval.** Ein Tipp auf ein leeres Humanity-Kästchen setzt die Stains bis dorthin (von rechts), nochmal tippen nimmt eins zurück; „Stain +“ und die Humanity-Änderung begrenzen Stains auf die leeren Kästchen (Humanity + Stains ≤ 10). Die Punkte und Kästchen schrumpfen in engen Zeilen nicht mehr (`flex:none`, quadratisch), dadurch keine Ovale mehr.
- Keine Migration.

## 1.118.1 – 27.12.2026
- **Health nach V5: Stamina + 3 + Fortitude mit Resilience.** Hat der Bogen die Disziplin Fortitude und steht „Resilience“ bei deren Kräften, addiert sich der Fortitude-Wert zu den Health-Kästchen (Bogen, Statusleiste, Schnellleiste, Spielabend-Karte; Logik `resilienceBonus` in `quick_logic.ts`, Quelle Brain `wiki/disziplinen/fortitude.md`). Bereits eingetragener Schaden bleibt, die Reihe wird nur länger oder kürzer. Hilfetexte angepasst.
- Keine Migration. Test: `quick_test.mjs` um einen Fall erweitert.

## 1.118.0 – 27.12.2026
- **Dokumente: Vorschläge beim Tippen für Tags und Ordner.** In „Neues Dokument“ und beim Bearbeiten erscheinen unter dem Feld die vorhandenen Tags, die zum Wort nach dem letzten Komma passen (Wortanfang zuerst, bereits eingetragene nicht). Ein Tipp oder Pfeiltasten und Enter übernehmen den Tag samt Komma, sodass gleich der nächste folgt. Beim Feld „Ordner“ gilt dasselbe für die vorhandenen Ordner (ersetzt die Browser-Liste, die am Handy fehlte). Logik in `doc_filter.ts` (`tagSuggestions`, `applyTag`, `folderSuggestions`), Komponente `TagInput` in `views/docs.tsx`.
- Keine Migration. **Tests:** U467 neu (Handy, Tipp und Tastatur), `doc_filter_test.mjs` um 5 Fälle erweitert.

## 1.117.1 – 26.12.2026
- **Knotenbild der Karte: Spitzen oben und unten nicht mehr abgeschnitten.** Ursache: Das SVG der Knoten (`web/src/glyphs.ts`) war genau 40×40 groß, aber die spitzen Ecken der Umrisse „Würfel“ und „Sigil“ ragen mit der Miter-Spitze des Rands (und beim Auswahl- und Spielerrahmen mit Faktor 1,1) darüber hinaus. Jetzt hat die Fläche 3 Einheiten Rand (`viewBox="-3 -3 46 46"`); das Symbol wird dadurch rund 8 % kleiner dargestellt.
- Keine Migration. Tests: keine Browser-Fälle angepasst, Darstellung vorher/nachher im Browser verglichen.

## 1.117.0 – 25.12.2026
- **Sessions als Karussell** (neu: `web/src/carousel.tsx`): Statt der Liste und des Umschalters „Liste / Blättern“ gibt es eine Karte je Session; die mittlere ist groß, die Nachbarn schauen am Rand hervor. Wischen dreht mit Schwung (sanft eine Karte, kräftig mehrere), ein Tipp hält an. Zum weiten Springen: Pfeile, Zeitleiste, „Neueste“, „Mit Entwurf“, „Ohne Zusammenfassung“ (ST), „Springe zu“. Ein Tipp auf die mittlere Karte öffnet die Session in voller Höhe (mit „Zurück“ und Pfeilen zur Nachbarsession); Adressen `#sessions/<Nr>` öffnen sie weiter direkt. Keine Hinweistexte in der Oberfläche.
- Die eigene Wischphysik ersetzt das Browser-Scrolling mit Einrasten, dessen Auslauf je Gerät verschieden ist. „Liste / Blättern“ samt Streifen und Wahl in `localStorage` (`kbn-sessions-pager`) entfällt.
- Keine Migration. **Tests:** U61, U62, U393, U447 neu; U464 (Tipp hält an), U465 (PC: Maus, Pfeiltasten); echte Touch-Wische über das Chrome-Protokoll; ältere Sessions-Tests öffnen die Session mit dem Hilfsaufruf `sesOpen`.

## 1.116.1 – 24.12.2026
- **Wiki: Kachel oben nicht mehr abgeschnitten (alle Themes).** Ursache: Die feste Suche hatte einen deckend schwarzen Grund, der im Rave-Theme als Kasten vor den Röhren stand und mit seiner Unterkante Rahmen und Rundung der Kategorie-Kachel verdeckte (die Kopfzeile lag unter der Suchleiste). Jetzt ist der Grund der Suche fast deckend aus der Themenfarbe mit runden Ecken, die Kopfzeile der Kategorie sitzt direkt darunter und trägt ihre obere Linie innen, sodass Rundung und Linie immer zu sehen sind. Die Suche liegt über der Kopfzeile, damit das „⋯“-Menü nicht unter ihr verschwindet.
- Keine Migration. **Tests:** U449 läuft in Hell, Dunkel und Rave, am Handy und am PC, und prüft zusätzlich, dass das „⋯“-Menü über der festen Kopfzeile aufgeht (U87 war in einem ersten Entwurf rot, weil die Kopfzeile das Menü verdeckte).

## 1.116.0 – 24.12.2026
- **Neues Theme „Rave“:** Im Konto-Menü bei „Theme“ gibt es neben Auto, Hell und Dunkel die Wahl **Rave**: dunkle Halle mit roten Leuchtröhren und Nebel hinter der Seite (leichtes Flackern, aus bei „reduzierte Bewegung“), Titel in Archivo (Versalien), Text in Inter, Kacheln als dunkles Glas mit roter Leuchtkante oben, rote Knöpfe mit Leuchten. Das jetzige Aussehen bleibt Standard; „Auto“ stellt zurück. Gespeichert wird je Browser in `kbn-theme` („rave“).
- Neue Dateien `web/css/rave.css`, `web/css/rave-tubes.svg` (selbst gezeichnet), Schriften `Archivo-800-latin.woff2` und `Inter-var-latin.woff2` (OFL, lokal). Das Inline-Skript im `<head>` kennt „rave“, deshalb neuer CSP-Hash in `index.html`. Keine Migration.
- **Tests:** U463 neu, U07 und U384 um die Auswahl „Rave“ ergänzt (Auswahl, Farben, Schriften, Hintergrundebene, Neuladen, Zurückstellen); U250c prüft den Textkontrast (4,5:1) im Rave-Theme. Primäre Knöpfe tragen dort dunkle Schrift auf Rot.

## 1.115.0 – 24.12.2026
- **„⋯“-Menüs als Popover:** Das Menü hinter „⋯“ (Karten, Charaktere, Chronik, Wiki) ist am Handy und am PC gleich ein schwebendes, stark gerundetes Popover direkt am Knopf, wie das „+“-Menü der Claude-App: Zeilen mit Symbol links, Trennlinie vor „Herunterladen“, Inhalt dahinter bleibt sichtbar. Das Bottom Sheet am Handy samt Griff und Überschrift entfällt. Öffnen und Schließen bleiben animiert (Skalieren und Einblenden vom Knopf aus).
- Neue Bausteine `MoreItem`, `MoreSep`, `MoreIcon` in `ui.tsx`; Regel in `DESIGN.md` und Handbuch angepasst. Keine Migration. **Tests:** U460 neu geschrieben (Popover am Knopf, kein Dimmen, Rundung, Symbole, Esc und Tipp daneben).

## 1.114.1 – 24.12.2026
- **Wiki: die festsitzende Kopfzeile der offenen Kategorie behält die runde Form und den Rahmen.** Beim Scrollen hatte sie gerade Ecken und keine Linie oben, und am oberen Rand schien ein Eintrag durch. Jetzt trägt die Kopfzeile selbst die obere Rundung, die Linie oben und an den Seiten und überlappt die feste Suche um 1 px, sodass nichts durchscheint.
- Keine Migration. **Tests:** U449 prüft Rundung, Linie und mit `elementFromPoint`, dass am oberen Rand und in den Ecken nur Kopfzeile und Suche liegen (vorher rot).

## 1.114.0 – 24.12.2026
- **Wiki-Verlauf:** Jeder frühere Stand merkt sich, ob er beim Speichern nur für den ST bestimmt war. Spieler sehen nur Stände, die auch damals für sie sichtbar waren; der ST sieht alle, solche Stände tragen das Schild „nur für dich“. Vorhandene Stände, die nicht von einem Spieler stammen, sieht vorsichtshalber nur der ST. Es wird nichts gelöscht.
- **Wiki, kanonisch:** Ändert ein Spieler Titel oder Text einer bestätigten Seite, gilt sie wieder als „nicht kanonisch“, bis der ST sie erneut bestätigt.
- **Spielerkarte:** Das Kennzeichen Spielercharakter setzt auch beim Anlegen nur der ST. Die Function `spielerkarte-restore` (1.2) nimmt alle drei Richtungen der Website an (gerichtet, wechselseitig, ungerichtet).
- **Browserfehler:** Den Zeitpunkt setzt die Datenbank. **Push:** Angemeldet werden nur Geräte bekannter Push-Dienste (Google, Microsoft, Mozilla, Apple).
- Migration `20261224050000_rechte_v1_114.sql`. **Tests:** R881 bis R902, F99 neu.

## 1.113.1 – 24.12.2026
- **Wiki: Abstand zwischen fester Suche und Kopfzeile der Kategorie.** Beim Scrollen blieb nur etwa 8 px, der Fokusrahmen der Suche klebte an der Kopfzeile. Die Suchleiste hat jetzt rundum Polster (Platz für den Fokusrahmen), und der Abstand zur Kopfzeile beim Scrollen entspricht dem Abstand zum Knopf „Neue Seite“ in Ruhe (12 px).
- Keine Migration. **Tests:** U449 misst beide Abstände (vorher 8 gegen 12 px: rot).

## 1.113.0 – 24.12.2026
- **Karten: „Verbindung von hier“ im Detailblatt eines Eintrags** (ST-Karte und Spielerkarte, auch in der Ansicht). Ein Tipp schaltet bei Bedarf auf Bearbeitung, nimmt den geöffneten Eintrag als Ausgangsknoten, schließt das Blatt (die Karte ist frei) und startet „Verbindung per Antippen“: Die Statuszeile zeigt „Von: …“, ein Tipp auf das Ziel öffnet das Formular mit Von und Nach, danach läuft der Modus für die nächste Verbindung weiter. Steht im Formular schon Text, fragt die Karte vorher nach.
- Keine Migration. **Tests:** U462 neu (beide Karten, Verbindung angelegt, Modus läuft weiter).

## 1.112.0 – 23.12.2026
- **Nebenaktionen hinter „⋯“ oben rechts** (Regel in `DESIGN.md`, Baustein `MoreMenu` seit 1.111.0), jetzt auch an diesen Stellen: **Charaktere** (ST: „XP vergeben“, „Leeren Charakter anlegen“; „Charakter erstellen“ bleibt sichtbar), **Chronik** (ST: „Chronik bearbeiten“, „Kapitel verwalten“), **Wiki** (neben der Suche: „Kategorie hinzufügen“ für alle, „Kategorie verwalten“ für den ST; die Schublade „Kategorien verwalten“ entfällt, die Formulare erscheinen unter der Liste und „Kategorie verwalten“ hat einen Schließen-Knopf).
- Bewusst nicht umgestellt: Navigation und Hauptaktionen der Köpfe, der einzelne Knopf der Anleitung, Aufklapper mit eigenen Formularen im Inhalt, die Legende mit Filter (Liste in `DESIGN.md`).
- Keine Migration. **Tests:** U461 neu; betroffene Wiki-, Charakter- und Chronik-Tests öffnen das „⋯“-Menü.

## 1.111.0 – 23.12.2026
- **Neuer Baustein „⋯“-Menü (`MoreMenu` in `ui.tsx`)** und neue Gestaltungsregel in `DESIGN.md` („Neben- und Verwaltungsaktionen“): Selten gebrauchte Aktionen liegen hinter „⋯“ oben rechts. Am Handy (bis 900 px) öffnet es ein Blatt von unten wie das Detailblatt der Karte (Griff, Titel, abgedunkelter Hintergrund; zu per Wischen nach unten am Griff, Tipp daneben, Esc oder Wahl einer Aktion), am PC ein kleines Menü am Knopf. Mit Beschriftung für Screenreader, Fokus ins Menü und zurück, Pfeiltasten; Auswahlfelder lassen es offen.
- **Karten:** „Werkzeuge“ (Neu anordnen, feste Anordnungen, Symbolstil, Herunterladen) liegen hinter „⋯“ oben rechts; die Schublade „Werkzeuge“ und das Herunterladen-Aufklappmenü entfallen.
- **Verbindung per Antippen läuft weiter:** Sobald das vorausgefüllte Formular offen ist, ruht der Modus (Statuszeile sagt es); nach Speichern oder Abbrechen wartet er auf den nächsten Ausgangsknoten, bis der Knopf erneut getippt oder zur Ansicht gewechselt wird. (Korrigiert 1.110.2, wo er endete.)
- Keine Migration. **Tests:** U459 und U460 neu; Karten-Tests öffnen das „⋯“-Menü, wo sie Werkzeuge brauchen.

## 1.110.2 – 23.12.2026
- **Karten (Bearbeitung): Formular und Verbindungsmodus schließen sich aus.** Öffnet man ein Formular, endet der Verbindungsmodus; startet man ihn, schließt sich das Formular. Ein zweiter Tipp auf „Person/Ort hinzufügen“ oder „Verbindung per Formular“ schließt das Formular wieder. Steht schon Text im Formular, fragt die Karte vorher („Eingabe verwerfen?“ mit „Verwerfen“ oder „Weiter bearbeiten“). Nach dem Anlegen einer Verbindung per Antippen läuft der Modus nicht mehr weiter, er muss neu gestartet werden.
- **Neue Namen:** „Verbindung hinzufügen“ heißt „Verbindung per Formular“, „Verbinden“ heißt „Verbindung per Antippen“ (mit Tooltip, Statuszeile und Handbuch angepasst).
- Keine Migration. **Tests:** U471 neu; die vorhandenen Karten-Tests mit den neuen Namen.

## 1.110.1 – 23.12.2026
- **Korrektur: Aufklapper (`details`) blieb nach schnellem Auf und Zu mit `overflow:hidden` stehen.** Die Bewegung beendete eine noch laufende Bewegung über `finish()`, dessen Ereignis erst später kommt; der nächste Lauf merkte sich dadurch `overflow:hidden` als „Ausgangszustand“ und stellte es nach dem Ende wieder her. Folge: abgeschnittene Schatten und Fokusringe, am Handy bei Sessions, Chroniken und Dokumenten. `motion.ts` beendet die laufende Bewegung jetzt sofort und räumt auf.
- **Seitenleiste am PC und iPad quer:** Die Storyteller-Einträge (Beziehungskarte, Szenen, Spielabend, Notizen, Gruppe) hatten 9,3 px Schrift, jetzt 11 px wie die übrige Seitenleiste. Kurzbeschriftungen „Karte“ und „Notizen“, damit alles in die Leiste passt (Tooltip und Name bleiben „Beziehungskarte“ und „Private Spielernotizen“).
- **Gruppe (Storyteller):** Das Kontrollkästchen „Für Spieler unsichtbar“ hatte keinen zugänglichen Namen.
- Impeccable: Der Ladebalken (`loadbar`, 3 px, nur beim Laden) gilt nicht mehr als Laufband (Ausnahme in `.impeccable/config.json`). Weiter bewusst offen: Akzentstreifen oben an Charakterkarten (`side-tab`, siehe DESIGN.md), Statusschild „Nur Storyteller“ über einer Überschrift, verschachtelte Karten in Sessions und Wiki.
- Keine Migration. **Tests:** neu U453 (Seitenleiste lesbar und passt, 1000 bis 1440 px), U454 (jedes Bedienelement hat einen Namen, alle Ansichten, beide Rollen), U455 (alle `details` und Kacheln: mehrfaches schnelles Auf und Zu, Inhalt sichtbar, kein Rest von `overflow` oder Animation; Handy und PC, beide Rollen), U456 (kein seitliches Scrollen an iPad und PC, hell und dunkel, alle Ansichten), U457. Doppelte Kennungen behoben: U353, U436 und U437 gab es je zweimal, die jüngeren heißen jetzt U353b, U436b und U437b. Safari/WebKit ist in dieser Umgebung nicht installierbar und bleibt ungeprüft.

## 1.110.0 – 23.12.2026
- **Wiki: Suche bleibt oben stehen, Tags sind aufklappbar.** Die Suche steht beim Scrollen direkt unter der Kopfleiste, die Kopfzeile der offenen Kategorie darunter (Höhe der Suche wird gemessen und als `--wiki-sh` an die Kopfzeile und den Sprung weitergegeben, sie überdecken sich nicht). Die Tags einer offenen Kategorie liegen in einem Aufklapper „Tags“, anfangs zu; ein gewählter Tag steht auch bei geschlossenem Aufklapper in der Überschrift („Tags · #camarilla“) mit „Alle zeigen“. Offen sind die Tags kleiner und dichter, wie in „Legende und Filter“.
- Keine Migration. **Tests:** U449 misst jetzt auch die feste Suche und die Lage der Kopfzeile darunter, U84 prüft den Tag-Aufklapper.

## 1.109.2 – 23.12.2026
- **Wiki: feste Kategorie-Kopfzeile jetzt gemessen geprüft.** Keine Codeänderung am Verhalten (`overflow: clip` am Akkordeon-Kasten, nicht `hidden`, sonst wirkt `position: sticky` nicht). Neuer Test U449 hängt 60 Einträge an die offene Kategorie, scrollt am Handy und am PC und misst, dass die Kopfzeile unter der Kopfleiste stehen bleibt, beim Weiterscrollen nicht wandert und nach dem Zuklappen im Bild ist. Gegenprobe mit `overflow: hidden`: der Test wird rot.
- Keine Migration. **Tests:** U449.

## 1.109.1 – 23.12.2026
- **security-guidance wieder aus:** `.claude/settings.json` entfernt (Roland: automatische Prüfung aus). Vorher einmal alle Dateien beider Repos durch die Muster des Plugins geschickt: 4 Treffer, alle harmlos (Test-Hilfen mit `eval`/`new Function` und festen Texten in `ui_uat.mjs`; P-256-Schlüssel in `vapid-keys.mjs`, vom Web-Push-Standard so verlangt). vtm-brain: 0 Treffer. Der Cloudflare-Skill und der Secret-Scan bleiben.
## 1.109.0 – 23.12.2026
- **Wiki neu geordnet (Akkordeon):** Jede Kategorie ist eine Zeile; Antippen klappt ihre Einträge direkt darunter auf und die zuvor offene zu (am PC ist anfangs die erste offen, am Handy alle zu). Am Handy springt die Kategorie nach oben ins Bild. Die Kopfzeile der offenen Kategorie bleibt beim Scrollen durch lange Listen unter der Kopfleiste stehen; ein Tipp darauf klappt zu und zeigt die Kategorie wieder. Leere Kategorien sind kleiner und gedämpft. Suche (jetzt über das ganze Wiki, zeigt nur Kategorien mit Treffern), „Neue Seite“ stehen über der Liste, „Kategorien verwalten“ (Hinzufügen, Umbenennen, Löschen) ist ein Menü unter der Liste. Zwei Spalten statt drei: Liste links, Artikel rechts. Löst den Sprung aus 1.106.1 ab.
- Keine Migration. **Tests:** U446 neu (ersetzt die Kachel-Fassung), U85, U87, U88, U89 öffnen zuerst „Kategorien verwalten“, U389 und U439 an die neue Struktur angepasst (Akkordeon statt Kacheln, zwei Spalten).

## 1.108.1 – 23.12.2026
- **Legende und Filter kompakter:** Einträge kleiner (24 px hoch statt 30 px, kleinere Schrift und Abstände), einzeilig (lange Namen kürzen mit „…“, der volle Name steht als Tooltip) und dicht gepackt. Die Trefferfläche ist um 3 px je Seite größer als der sichtbare Eintrag. Gemessen am Handy (390 px, Testdaten, offen): ST-Karte mit 11 Einträgen 278 px → 220 px, Spielerkarte mit 3 Einträgen 142 px → 132 px. Bei sehr vielen Einträgen (eigene Typen der Spieler) wächst die Kachel nur bis 42 % der Bildschirmhöhe und scrollt dann innen.
- Keine Migration. **Tests:** U448 neu (Höhe, einzeilig, Trefferfläche); U272 nimmt die Legenden-Einträge aus der 40-px-Regel aus (die Regel galt bisher auch für Einträge in zugeklappten Aufklappern).

## 1.108.0 – 23.12.2026
- **Sicherheitswerkzeuge:** Neuer Workflow `secret-scan.yml` („Secret-Scan“, TruffleHog 3.101.0, Prüfsumme geprüft, ohne Prüfung beim Anbieter): sucht bei jedem PR, jedem Push auf `main` und wöchentlich nach Schlüsseln im Git-Verlauf. Das Protokoll nennt nur Art, Datei, Zeile und Commit, nie den Wert. Erster Lauf über den ganzen Verlauf (509 Commits): 0 Funde. Neuer Projekt-Skill `.claude/skills/security-audit` (Cloudflare, MIT, Commit ff8913c, siehe `HERKUNFT.md`) für Sicherheitsprüfung einzelner Änderungen oder des Codes. Plugin `security-guidance` (Anthropic) in `.claude/settings.json` eingeschaltet, Modell auf Sonnet gesetzt. Nicht eingebaut: Strix (braucht kostenpflichtigen LLM-Schlüssel), SkillSpector (nur als einmalige Prüfung genutzt).
- Keine Migration, kein Code der Website. Nur `APP_VERSION` mitgezogen.

## 1.107.0 – 23.12.2026
- **Sessions blättern:** Neuer Umschalter „Darstellung: Liste / Blättern“ (Wahl wird im Browser gemerkt, Liste bleibt Standard). Beim Blättern steht eine Session je Ansicht, darüber ein Streifen mit „‹“ (ältere), Auswahlfeld, „›“ (neuere) und Position. Wischen auf dem Streifen wechselt ebenfalls (nach links = neuere); im Inhalt der Session wischt man weiter nur zum Scrollen, der Reiterwechsel gilt dort nicht für den Streifen. Die Session gleitet je nach Richtung ein (nicht bei „weniger Bewegung“).
- **Legende und Filter** sind auf jedem Gerät anfangs zugeklappt (vorher am PC offen).
- **Karten: eigenes Symbol für „Ohne NPC-Eintrag“** (Knoten, die nur als Endpunkt in Beziehungen vorkommen: Seite mit Eselsohr). Vorher teilte er das gepunktete Kreis-Symbol mit „ohne Typ“ (leerer Typ), obwohl beides Verschiedenes bedeutet.
- Keine Migration. **Tests:** U447 neu; U110d, U115, U141, U445 öffnen die Legende zuerst.

## 1.106.1 – 23.12.2026
- **Wiki, Handy:** Wer eine Kategorie antippt, landet direkt bei den Einträgen: Die Kachel „Einträge“ klappt auf, falls sie zu ist, und die Seite springt dorthin (vorher lag die Liste unter der Kategorienkachel außerhalb des Bildes).
- Keine Migration. **Tests:** U446.

## 1.106.0 – 23.12.2026
- **Karten (ST-Karte und Spielerkarte): Legende und Filter sind eine Kachel „Legende und Filter“.** Jeder Eintrag erklärt Symbol oder Farbe und blendet beim Antippen die Knoten dieser Art aus oder ein. Zeilen: Art, Sekte (neu als Filter), Kategorie. Die Einträge entstehen aus den Knoten der Karte, nicht aus einer festen Liste: Ein neuer Typ, den jemand über ein Element anlegt, erscheint sofort ohne Neuladen; Sekten und Kategorien zeigt die Kachel nur, wenn Knoten sie tragen (ein Spieler sieht also nichts, was auf seiner Karte nicht steht). Fällt ein Eintrag weg oder wird umbenannt, während danach gefiltert wird, entfällt der Filter mit.
- Die Kachel ist am Handy anfangs zu; ist etwas ausgeblendet, steht das auch bei zugeklappter Kachel in der Kopfzeile („2 ausgeblendet“), „Alle zeigen“ setzt zurück. Am PC bleibt sie anfangs offen. Die separate Knopfreihe unter dem Suchfeld entfällt.
- Keine Migration. **Tests:** U445 neu; U110d und U115 greifen die Knöpfe in der Kachel an.

## 1.105.0 – 23.12.2026
- **Staging-Umgebung:** Eine zweite, vom Betrieb getrennte Fassung der Website unter `<Adresse>/staging/` mit eigener Supabase-Datenbank und nur erfundenen Testdaten. Gebaut wird sie von `pages.yml` aus dem Zweig `staging` (oder von Hand aus jedem Zweig: Actions → Run workflow → `staging_ref`, dann laufen die Tests nicht erneut). `tools/staging-prepare.mjs` tauscht im CI-Arbeitsverzeichnis Adresse und öffentlichen Schlüssel (Konfiguration und Inhaltsrichtlinie), setzt den Titel „STAGING“ und blendet ein festes Band ein; es bricht ab bei der Produktionsadresse, bei http, fremden Adressen und bei secret-/service_role-Schlüsseln. Die Produktion wird immer aus `main` gebaut. Ohne die Repo-Secrets `STAGING_SUPABASE_URL` und `STAGING_SUPABASE_ANON_KEY` entfällt Staging ohne Fehler.
- **Staging-Datenbank:** Workflow `staging-db.yml` (nur von Hand, nur aus `main`) spielt die Migrationen per `supabase db push` in das Staging-Projekt ein und legt mit `tests/uat/staging-seed.mjs` drei erfundene Konten an (Storyteller, zwei Spieler). Bricht ab, wenn eine Adresse die Produktionskennung enthält. Produktions-Migrationen laufen weiter nur über `migrate.yml`.
- Die Testumgebung („Echte Datenbank“, lokale Supabase im Actions-Lauf, seit 1.84.0) bleibt unverändert die Umgebung für automatische Prüfungen. Keine Migration. **Tests:** `tests/staging_test.mjs` (4 Fälle).

## 1.104.3 – 23.12.2026
- **Korrektur: Legende (und andere Aufklapper) zeigten nach Zu- und Wiederaufklappen einen leeren Kasten.** Die Zuklapp-Animation ließ den Inhalt auf Deckkraft 0 stehen (`fill: forwards`), die Öffnen-Animation fiel danach darauf zurück. Die Animation wird jetzt nach dem Zuklappen entfernt (`motion.ts`). Betrifft alle `details`-Aufklapper (Legende, Werkzeuge, Menüs, Sessions).
- Keine Migration. **Tests:** U437 öffnet, schließt und öffnet erneut und prüft die Deckkraft des Inhalts (war vorher rot).

## 1.104.2 – 23.12.2026
- **ST-Karte, Detailblatt am Handy:** Die ganze Kopfzeile des Blatts ist zum Hoch- und Runterwischen da (bisher nur der schmale Griff): Griff und die freie Fläche links neben „Schließen“. „Schließen“ bleibt ein normaler Knopf und steht auch im minimierten Blatt in der Kopfzeile.
- Keine Migration. **Tests:** U388 wischt jetzt in der freien Fläche der Kopfzeile und prüft, dass „Schließen“ rechts darin sitzt.

## 1.104.1 – 23.12.2026
- **ST-Karte, Detailblatt:** Auch das Schließen ist animiert: Am Handy und iPad hochkant fährt das Blatt nach unten weg (eine Kopie bleibt kurz stehen, ein Wechsel der Auswahl löst es nicht aus). Am PC und iPad quer, wo das Feld neben der Karte steht, blendet der Inhalt bei Öffnen, Auswahlwechsel und Schließen sanft ein statt zu springen. Bei „weniger Bewegung“ weiter keine Animation.
- Keine Migration. **Tests:** U388 läuft jetzt mit Bewegung und prüft das Wegfahren und das Aufräumen der Kopie.

## 1.104.0 – 23.12.2026
- **ST-Karte, Detailblatt am Handy:** Das Blatt fährt beim Öffnen von unten ein, und Minimieren oder Wiederöffnen am Griff fährt die Höhe weich statt zu springen (Inhalt blendet ein). Bei „weniger Bewegung“ bleibt alles wie vorher.
- **Skeleton:** Sessions, Dokumente, Wiki-Kategorien und Charakterliste zeigen beim Laden graue Platzhalter in der Form des Inhalts (`Skeleton` in `ui.tsx`, Schimmer nur ohne „weniger Bewegung“) statt einer leeren Fläche.
- Keine Migration. **Tests:** U388 wartet die Animation ab und prüft, dass kein `overflow:hidden` stehen bleibt.

## 1.103.0 – 22.12.2026
- **Dokumente: Upload-Formular anfangs zugeklappt** („Neues Dokument“, wie die Kacheln, der Zustand wird gemerkt). Entwürfe und Dokumente stehen damit direkt unter der Seitenüberschrift. Gezählt am Handy: „Freigeben“ ohne Scrollen im Bild (vorher 367 px, nach 1.102.0 noch 267 px). Hochladen braucht einmal einen Tipp mehr (Formular öffnen), danach bleibt es offen.
- Keine Migration. **Tests:** U444 neu; die übrigen Fälle starten mit offenem Formular (`openApp`, Option `upload` lässt den Standard stehen).

## 1.102.0 – 22.12.2026
- **Bedienung, Abläufe gezählt** (Test-Browser mit erfundenen Daten, Handy 390 px, iPad 820 px, PC 1440 px; Taps bis zum Ziel, dazu ob gescrollt werden muss).
- **Session-Notiz:** Das Formular springt ins Bild und das Textfeld ist sofort aktiv (Handy vorher: 230 px scrollen, dann antippen). Speichern und Abbrechen bleiben beim Schreiben im Bild.
- **Szene anlegen:** Speichern und Abbrechen bleiben im Bild (Handy vorher: 892 px scrollen bis „Speichern“, PC 626 px).
- **Wurf anfordern im Spielabend:** neuer, eingeklappter Kasten „Wurf anfordern“ mit demselben Formular wie im Würfelprotokoll. Der ST muss den Spielabend dafür nicht mehr verlassen (vorher Handy: Mehr, Würfel, Anfordern, dann zurück zum Spielabend).
- **Dokumente:** ST-Entwürfe stehen vor den freigegebenen Dokumenten; „Freigeben“ liegt höher (Handy vorher 367 px scrollen).
- **Session-Ansicht:** „Session 1“ steht nur noch einmal als sichtbare Überschrift (Zeile der Liste); die Überschrift im Inhalt bleibt für Screenreader.
- Kurz genug, nichts geändert: Termin zusagen (1 Tap an Handy, iPad und PC ohne Scrollen).
- Keine Migration. **Tests:** U443 neu.

## 1.101.0 – 22.12.2026
- **Bedienung, Abläufe am Handy.** Spielabend (ST): Die Coterie (Hunger, Schaden, Willenskraft) steht jetzt ganz oben, dann Nachtuhr, Szenen, Initiative, Regelkarte, Gegner, Notizen. Vorher standen Initiative und Regelkarte vor der Coterie, für Hunger oder Schaden musste man erst über zwei lange Kacheln scrollen.
- **Würfelfeld im Bogen:** Attribut, Fertigkeit, Disziplin und Modifikator stehen am Handy je zu zweit nebeneinander (vorher fünf Felder untereinander, rund 250 px weniger Höhe bis zum Knopf „Würfeln“).
- **Übersicht am Handy:** erst Coterie, Erinnerung und offene Punkte, danach der Kalender (vorher lag der Kalender mit rund 290 px vor der Coterie).
- Keine Migration. **Tests:** U442 neu.

## 1.100.1 – 22.12.2026
- **Bedienung: lesbare Navigation.** Beschriftungen der Seitenleiste am PC wachsen von 9,6 auf 11,2 px, am Handy von 9,6 auf 10,7 px (bis 380 px Breite 10,2 px; Leiste 6 px vom Rand, kein Abstand zwischen den Reitern, damit „Spielerkarte“ bei 360 px nicht abgeschnitten wird).
- **Übersicht ohne Termin** ist kompakt: „Nächste Session“ wird eine schmale Leiste, Kalender und Coterie rücken nach oben, „Zur Erinnerung“ nutzt die volle Breite (vorher große leere Kachel neben dem Kalender).
- **Wiki ohne gewählte Seite** zeigt am PC nur zwei Spalten (Kategorien, Einträge); der Hinweis „Seite aus der Liste auswählen“ steht unter dem Suchfeld. Mit Seite oder Editor wieder drei Spalten.
- Keine Migration. **Tests:** U439 neu.

## 1.100.0 – 22.12.2026
- **Browserfehler werden erfasst.** Nicht abgefangene Fehler im Browser (`window.onerror`, nicht behandelte Zusagen, Skripte und Stylesheets, die nicht laden, Ansichten, die nicht laden oder abstürzen) gehen als Meldung in die neue Tabelle `client_errors` der eigenen Datenbank. Kein fremder Dienst, keine Kosten.
- **Anzeige für den Storyteller:** Gruppe, Kachel „Browserfehler“. Gleiche Fehler sind zusammengefasst (Zahl, Zeitpunkt, wer, Version, Ansicht, Browser, Stapel), „Erledigt“ löscht eine Gruppe, „Alle löschen“ alles. Beim Start zeigt die Seite dem Storyteller einen Hinweis, wenn in den letzten 24 Stunden Fehler gemeldet wurden.
- **Schutz:** Nur angemeldete Konten dürfen melden, und nur unter eigener Kennung; lesen und löschen darf nur der Storyteller. Je Seitenaufruf höchstens 10 Meldungen, gleiche Fehler nur einmal; in der Datenbank höchstens 60 je Person und Stunde, 2000 Zeilen insgesamt, nichts über 30 Tage. Netzfehler, abgebrochene Anfragen, ResizeObserver-Rauschen und Erweiterungen werden nicht gemeldet. Fehler vor der Anmeldung warten im Speicher und gehen danach hinaus. Die Meldung enthält keine Eingaben, nur Text, Stapel, Version, Ansicht (Adresse nach `#`) und Browserkennung.
- **Migration:** `20261222210000_client_errors_v1_99.sql` (nicht Teil der Sicherung). **Tests:** R872 bis R880 (Rechte), U440 und U441 (Browser), neue Datei `tests/errlog_test.mjs`.

## 1.99.0 – 22.12.2026
- **Automatische Vollsicherung der Datenbank.** Die Function `backup-export` (nur lesend, Token wie bei den anderen Exporten) liefert alle Tabellen von `public`, `auth`, `storage`, `kbn_admin`, dazu Schema, Policies, Funktionen und die Dateien. Passwort-Hashes, Konto-Token und geheime Auth-Tabellen gibt sie nie aus. Der Workflow `Datensicherung` im privaten Repo `vtm-brain` holt alles täglich, prüft Zeilenzahlen und Prüfsummen und legt Änderungen als Commit auf dem Zweig `datensicherung` ab. Bricht ein Lauf ab, mailt GitHub; bricht eine Tabelle auf unter die Hälfte ein, wird nichts überschrieben. Kostenlos (GitHub-Freikontingent), keine Inhalte in Logs.
- Keine Migration. **Tests:** F110 bis F113 (Function).

## 1.98.2 – 22.12.2026
- **Anmeldeseite überarbeitet** (die UI-Prüfung 1.96.2 hatte abgemeldete Ansichten nicht erfasst). Am PC stand eine leere Seitenleiste mit abgeschnittenen Feldern „Theme“ und „Schrift“ neben der Kachel, das Passwortfeld hatte den Standardstil des Browsers und war niedriger als der Benutzername, die Kachel ließ sich einklappen, und der Name der Website war nirgends zu sehen.
- Jetzt steht „Kiel by Night“ über der Kachel, Theme und Schrift sind in der Kachel, die leere Kopfleiste bleibt auf der Anmeldeseite verborgen, alle Feldarten (`password`, `email`, `url`, `tel`) bekommen den Feldstil, der Fehlerhinweis meldet sich als `role="alert"`.
- Geprüft bei 390, 820 und 1440 px, hell und dunkel, im Normalzustand, nach falschem Passwort und beim Laden.
- Keine Migration. **Tests:** U436 (abgemeldete Ansicht: Name, gleich hohe Felder, nichts abgeschnitten, kein Überlauf, Fehlerzustand) und U437 (Meldung ohne Profil) neu.

## 1.98.1 – 22.12.2026
- **Aufklapper bewegen sich in jedem Browser.** Die Bewegung der `details`-Aufklapper (Sessions, Szenen, Bogen-Abschnitte, Karte) läuft jetzt über `web/src/motion.ts` statt über CSS, das nur Chrome kennt: Safari am iPad und Firefox öffnen und schließen ebenfalls weich. Export-Menü und „Werkzeuge“ der Karte blenden ein und aus.
- **Beim Schließen** blenden auch das „Mehr“-Menü am Handy und alle Dialoge aus (Ergebnis des Dialogs steht sofort fest, nur das Bild blendet noch 150 ms aus).
- Mit „Bewegung reduzieren“ entfällt alles. Safari und Firefox ließen sich in der Testumgebung nicht installieren (Download gesperrt); geprüft ist nur Chromium. Der Baustein nutzt nur Web Animations und `details.open`, keine browserspezifischen Eigenschaften.
- Keine Migration. **Tests:** U437 neu.

## 1.98.0 – 22.12.2026
- **Bewegung in der Oberfläche.** Einklappbare Kacheln und Panels (`Fold`) fahren beim Öffnen und Schließen weich auf und zu (Höhe samt Innenabstand, Inhalt blendet ein; beim Zuklappen steht kurz ein Abbild der Inhalte im Kasten). Aufklapper (`details`) bewegen den Inhalt, wo der Browser `::details-content` und `interpolate-size` kann; sonst bleibt nur der Pfeil animiert. Pfeile drehen sich.
- **Knöpfe:** Farben, Rahmen und Schatten laufen weich; Drücken senkt Knöpfe, Chips, Umschalter und Pillen leicht ein. Mehr-Menü am Handy, Export-Menü und Dialoge (samt Hintergrund) blenden ein.
- Alles nur ohne „Bewegung reduzieren“ am Gerät; der Zustand ändert sich immer sofort, nur die Darstellung läuft weich. Die Tests laufen mit reduzierter Bewegung, ein eigener Fall prüft die Bewegung.
- Keine Migration. **Tests:** U436 neu.

## 1.97.0 – 22.12.2026
- **Sicherheitsprüfung, erste Härtungen.** Geprüft wurden Tabellenrechte und Richtlinien in der Produktion (nur lesend), Edge Functions, Workflows und Frontend. Rollen-, Besitz- und Sichtbarkeitsregeln hielten stand.
- **Tabellenrechte:** `anon` und `authenticated` verlieren die nicht benötigten Rechte TRUNCATE, REFERENCES und TRIGGER auf allen Tabellen in `public` (auch als Voreinstellung für neue Tabellen); die Triggerfunktion `wiki_pages_guard_visibility` ist nicht mehr über die Daten-API aufrufbar.
- **Inhaltsrichtlinie (CSP)** in `web/index.html`: Skripte nur von der Seite selbst (das eine Inline-Skript per Hash), Verbindungen nur zur Datenbank und zum Benutzerhandbuch, keine Objekte, kein Referrer. Die Tests laufen mit der echten Richtlinie (nur Datenbankadresse und Bildquelle sind für die Attrappe offen); jede Verletzung färbt einen Browser-Fall rot.
- **Edge Functions:** Ohne gesetztes Secret `ALLOWED_ORIGIN` erlauben `account-admin`, `brain-apply` und `push` nur noch `https://luciusgr.github.io` statt jeder Herkunft (neu deployen, siehe Technische Doku).
- **Migration:** `20261222200000_haertung_v1_97.sql`. **Tests:** R870 und R871 (Rechte), neue Datei `tests/csp_test.mjs`, Attrappe der signierten Adressen liefert `data:`-Bilder.

## 1.96.2 – 22.12.2026
- **Gesamte Oberfläche mit langen Texten geprüft** (Handy 360 und 390 px, iPad, Desktop, hell und dunkel, Storyteller und Spieler; je ein langer Satz und ein Wort ohne Leerzeichen in allen Titeln, Beschreibungen und Szenenfeldern) und der Impeccable-Detektor auf Quelltext und gerenderten Seiten ausgewertet.
- **Behoben:** Sessions (Notizzeile), Szenen, Spielabend (Szenenreiter und Szenenkopf), Dokumente, Chroniken, Startseite, Storyteller-Gruppe und Privat-Notizen wurden durch lange Texte breiter als der Bildschirm. Schilder und Chips brechen um, Aufklapp-Pfeile bleiben ganz, Umschalter (Vorrat, Zugeordnet, Alle, Fäden) laufen am Handy in zwei Reihen statt aus dem Rahmen. Die Beschriftungen der Handy-Navigation werden bei 360 und 390 px nicht mehr abgeschnitten („Spielerkarte“).
- **Impeccable:** Seitenstreifen an Artikel (Wiki) und Hinweis entfernt, der Akzentstreifen oben an Kacheln folgt jetzt den runden Ecken (kein dicker Rand mehr), „Zusammenfassung“ in der Session ist eine Überschrift der dritten Ebene (keine übersprungene Ebene).
- Bewusst unverändert (Begründung in `DESIGN.md`): Beschriftungen der Handy-Navigation unter 11 px, Versalien-Beschriftungen, Ladebalken.
- Keine Migration. **Tests:** U435 neu (lange Texte, ein Wort ohne Leerzeichen, 360 und 390 px, Storyteller und Spieler).

## 1.96.1 – 22.12.2026
- **Quelldatei der Anordnung entfernt.** Die Anordnung steht seit 1.95.0 in der Datenbank und ist dort vollständig nachgewiesen (117 von 117 Einträgen). `web/src/views/stlayout.ts` ist gelöscht und steckt damit auch nicht mehr im ausgelieferten Build.
- Testdaten, Beispiele in `docs/` und ein Platzhalter im Würfelformular tragen keine Namen von ST-Figuren mehr (erfundene Namen statt dessen). Ältere Stände bleiben im Verlauf von `main` sichtbar.
- Keine Migration. Keine Änderung der Funktionen.

## 1.96.0 – 22.12.2026
- **Letzter Schritt des Umbaus auf TypeScript und Komponenten:** Der alte Code und die Übergangslösungen sind entfernt. Aussehen, Funktionen und Adressen bleiben gleich.
- Keine Migration. **Tests:** U434 neu (jede Kachel mit Überschrift lässt sich einklappen), U158 lässt keine Ausnahme mehr zu, `version_test.mjs` prüft, dass in `web/src` kein ungeprüftes JavaScript liegt.

## 1.95.0 – 22.12.2026
- **Anordnung der Storytellerkarte liegt jetzt in der Datenbank statt im Code.** Die „Cluster-Anordnung“ stand als Datei im öffentlichen Repo und damit im ausgelieferten Build; ihre Schlüssel waren Namen von ST-Figuren. Neue Tabelle `st_layouts` (nur der Storyteller kann lesen und ändern, kein Löschen, Teil der Sicherung). Die Karte lädt die Anordnungen beim Öffnen; der Knopf „Cluster-Anordnung“ funktioniert wie bisher. Die Migration legt nur Struktur und Rechte an, die Daten werden nicht über das Repo eingespielt.
- Die Quelldatei bleibt in dieser Version noch liegen, damit nichts verloren geht, bevor die Daten in Produktion nachgewiesen sind. Sie wird nicht mehr benutzt und folgt im nächsten Schritt (1.95.1).
- **Migration:** `20261222190000_st_layouts_v1_95.sql`. **Tests:** Rechte R850 bis R859, U307 liest aus der Attrappe der Datenbank.

## 1.93.0 – 22.12.2026
- **Fünfter Schritt des Umbaus auf TypeScript und Komponenten:** Spielerkarte, Beziehungskarte, private Spielernotizen, Gruppe und Sicherung. Damit bestehen alle Bereiche aus typgeprüften Komponenten. Aussehen, Funktionen und Adressen bleiben gleich.
- **Behoben:** Namen auf den Karten standen beim ersten Öffnen manchmal in einer zu breiten Ersatzschrift.
- **Behoben:** Die Farbpunkte der Kartenlegende blieben beim Wechsel zwischen hell und dunkel auf den alten Farben stehen.
- Wer beim Ausfüllen eines Kartenformulars nebenbei sucht, behält seine Eingaben. In der Gruppe bleiben Eingaben in anderen Zeilen stehen, wenn eine Zeile gespeichert wird.
- Keine Migration. **Tests:** U433 neu.

## 1.92.1 – 22.12.2026
- **Korrektur:** Zugeklappte Szenenkarten am Handy: Der Ort bricht jetzt in eine eigene Zeile um, statt rechts aus der Karte zu ragen und die ganze Seite zu verbreitern. Ursache: Der Umbruch stand nur in einer Handy-Abfrage (`max-width:600px`); greift sie nicht (etwa wenn die Seite durch Überlauf herausgezoomt wird), galt für jeden grauen Text im Kopf `nowrap`. Der Umbruch gilt jetzt immer (Klasse `scene-sum`). Test U163b prüft mit 700 px Breite.
- Keine Migration.

## 1.92.0 – 22.12.2026
- **Vierter Schritt des Umbaus auf TypeScript und Komponenten:** Charakterliste, Charakterbogen, Creator und Würfelprotokoll. Aussehen, Funktionen und Adressen bleiben gleich.
- **Behoben:** Zugeklappte Abschnitte des Bogens und eingeklappte Kacheln haben sich gegenseitig vergessen, weil beide denselben Speicherplatz im Browser benutzten.
- **Behoben:** Scheitert das Speichern des Bogens (z. B. ohne Netz), bleibt die Änderung vorgemerkt und wird beim nächsten Anlass erneut geschrieben. Bisher ging sie ohne weitere Eingabe verloren.
- **Behoben:** Wurde ein Bogen geändert, während noch gespeichert wurde, fehlten diese Änderungen im Änderungsprotokoll.
- Der Würfelbereich am Bogen zählt die Hunger-Würfel sofort neu, wenn sich der Hunger ändert. Auswahl und Ergebnis bleiben stehen, wenn du nebenbei den Bogen änderst.
- Keine Migration. **Tests:** U372 prüft den neuen Speicherplatz, U432 neu (Speichern scheitert, wird nachgeholt).

## 1.91.0 – 22.12.2026
- **Dritter Schritt des Umbaus auf TypeScript und Komponenten:** Sessions, Chroniken, Szenen (Vorrat, Fäden, Import) und Spielabend. Aussehen, Funktionen und Adressen bleiben gleich.
- Im Spielabend bleiben halb ausgefüllte Eingaben für Gegner und Initiative stehen, wenn du nebenbei etwas anderes anklickst. Bisher waren sie danach leer.
- Dateiformat `kbn-scenes/1` und NPC-Abgleich liegen als reine Logik in `web/src/scenes_logic.ts`.
- Keine Migration. **Tests:** `scenes_test.mjs` neu.

## 1.90.0 – 22.12.2026
- **Zweiter Schritt des Umbaus auf TypeScript und Komponenten.** Kopfzeile, Bereichsleiste, Anmeldung, Übersicht, Wiki, Dokumente, Suche, private Notizen, Anleitung und Regelkarte bestehen jetzt aus typgeprüften Komponenten mit gemeinsamen Bausteinen (`web/src/ui.tsx`). Aussehen, Funktionen und Adressen bleiben gleich.
- **Reine Logik in TypeScript:** Würfel, XP, Regeldaten, Creator, Karten, Szenen, Export, Kalender. Typen für Bogen, Karten und Tabellenzeilen stehen in `web/src/types.ts`.
- Sessions, Chroniken, Szenen, Spielabend, Charakterbogen, Creator, Karten und Storyteller-Bereich folgen.
- Keine Migration. **Tests:** unverändert, nur die Pfade der Logik-Dateien angepasst.

## 1.89.0 – 22.12.2026
- **Die Website wird jetzt gebaut (Vite) und auf Typen geprüft (TypeScript).** An Aussehen, Funktionen und Adressen ändert sich nichts. Das ist der erste Schritt des Umbaus auf TypeScript und Komponenten (Preact), die Bereiche folgen einzeln.
- **Datenbanktypen aus den Migrationen:** `tools/db-types.mjs` erzeugt `web/src/db.types.ts`; passen Datei und Migrationen nicht zusammen, ist `npm test` rot.
- **Updates kommen über Dateinamen mit Inhalts-Hash an** statt über `?v=`. Beim Veröffentlichen bleiben die Dateien der Vorfassung erhalten, damit niemand kurz nach einem Update eine leere Seite sieht. `tools/stamp-version.mjs` entfällt.
- Bibliotheken (supabase-js, Cytoscape, pdf.js) kommen in denselben Versionen aus npm statt aus `web/vendor`. `web/js` heißt `web/src`.
- **Tests** laufen gegen den fertigen Build (`tests/site.mjs`). Typprüfung und Datenbanktypen sind Teil der Pflichtprüfung „Tests“. Die Prüfung „Echte Datenbank“ wiederholt Downloads, die an Limits von GitHub oder Docker scheitern.

## 1.88.0 – 22.12.2026
- **Die Suche findet Figuren der ST-Karte.** Neue Trefferart „ST-Karte“ (Name, Kurzname, Wesen, Clan, Sekte, Status, Rang, Fraktion, Tags, Notizen; Archivierte nie). Nur der Storyteller sieht sie, für Spieler und Anonyme bleibt die Gruppe leer (RLS plus `is_st()`). Ein Klick springt zur Figur auf der ST-Karte. Ursache des Fehlers: `search_all` kannte `st_figures` nicht.
- **Umlaute:** „Mueller“ findet „Müller“ und umgekehrt (ae/oe/ue/ss).
- **Kartensuche (Spieler- und ST-Karte): kein Rein- und Rauszoomen mehr beim Tippen.** Jeder Tastendruck startete eine eigene Zoom-Animation, und bei genau einem Treffer zoomte zusätzlich das aufklappende Detailfeld noch einmal. Jetzt wird die Eingabe 300 ms entprellt (Enter sucht sofort), laufende Animationen werden vor einer neuen beendet, und es gibt höchstens eine Animation je Suche. Test U431.
- Die Spielerkarte war schon Teil der Suche und bleibt es für alle Mitglieder (neu abgesichert).
- Migration `20261222180000_search_st_karte_v1_88` (ersetzt `search_all`, gleiche Rechte). **Tests:** R614 bis R621, I11 erweitert, U430, U431.

## 1.87.0 – 22.12.2026
- **Die ST-Karte speichert direkt.** Figuren und Beziehungen liegen in der Website-Datenbank (`st_figures`, `st_relations`) und werden auf der Karte sofort geändert, ohne Vormerken und ohne Stapel. „Archivieren“ ersetzt Löschen, das Archiv unter der Karte holt Einträge samt Beziehungen zurück.
- **Abgleich mit dem Brain in beide Richtungen.** Er läuft von selbst nach einer Änderung auf der Karte oder im Brain, dazu per Knopf „Jetzt abgleichen“. Wurde dasselbe Feld auf beiden Seiten geändert, gilt die neuere Änderung, der überschriebene Wert steht unter der Karte.
- **Weggefallen:** Puffer `st_map_changes` (Tabelle bleibt als Rückweg stehen), Stapel zum Kopieren, „Neu laden“, Functions `brain-proxy` und `brain-changes`. `brain-import` nimmt nur noch die Regelseiten an, die Regelkarte liest sie direkt. Szenen und `scene-import` verknüpfen NPCs über `st_figures`.
- Behoben: Scheitert das Speichern auf einer Karte, bleibt das Formular mit der Eingabe offen, ohne einen Skriptfehler zu werfen.
- Keine Migration. **Tests:** U130 bis U140, U310 bis U315 und `stmap_test.mjs` neu, Functions 60, „Echte Datenbank“ prüft `brain-apply` statt `brain-proxy`.

## 1.86.0 – 22.12.2026
- **Vorbereitung: Figuren und Beziehungen der ST-Karte bekommen eigene Tabellen in der Website-Datenbank.** Neu: `st_figures`, `st_relations` (nur der Storyteller liest und schreibt, per RLS erzwungen; Löschen gibt es nicht, nur Archivieren), `st_sync_state` und `st_sync_log` (letzter Abgleich, überschriebene Werte). Die Schlüssel der Figuren bleiben, damit Kartenpositionen, Szenen-NPCs und verknüpfte Dokumente weiter passen. Die Sicherung der Seite kann die beiden Tabellen wiederherstellen.
- **Neue Edge Function `st-karte-sync`** (Token statt Anmeldung): Schnittstelle für den Abgleich mit dem Brain in beide Richtungen, der im Brain-Repo läuft. Geschrieben wird in einer Transaktion und nur, wenn sich seit dem Lesen nichts geändert hat.
- An der Oberfläche ändert sich noch nichts, die ST-Karte liest weiter den bisherigen Abzug. Migration `20261222160000_st_karte_v1_86` (nur Schema, keine Daten).
- **Tests:** 41 neue Rechtefälle, 7 Function-Fälle, 4 Durchläufe gegen die echte Datenbank (Spieler, Konto ohne Profil und Anonyme lesen und schreiben nichts, keine Live-Meldungen).

## 1.85.0 – 22.12.2026
- **Altansichten „Klassisch“ und „Legacy“ entfernt.** Es gibt nur noch die Standardansicht (Board im Stil „Rulebook“). Das Theme-Feld wählt nur noch Auto, Hell oder Dunkel; der Menüpunkt „Legacy-Ansicht“ und alle Sonderfälle im Code (Übersicht, Wiki, Einklappen, Kopf-Skript) sind weg. Wer eine Altansicht gespeichert hatte, landet ohne Fehler auf der Standardansicht, die Reste in `localStorage` werden beim Start gelöscht.
- **CSS aufgeräumt.** `theme-v5.css` ist in `theme.css` aufgegangen (eine Quelle für Farben, Schrift und Bausteine, keine Überschreibung mehr per Attributschalter), `board.css` enthält nur noch das Layout. Sichtbar ändert sich für die Standardansicht nichts: Vorher/Nachher-Vergleich von 160 Ansichten (Spieler und Storyteller, Handy, iPad hoch und quer, Desktop, hell und dunkel) Element für Element auf berechnete Stile, nur das Konto-Menü und die Anmeldeseite (kleineres Theme-Feld) unterscheiden sich.
- **Zwei Layoutfehler der Standardansicht behoben, die die alten Tests nie sahen:** Szenenkarten am Handy verbreiterten die Seite (Zusammenfassung bricht jetzt um), und ein Wiki-Sprung am Handy landete unter der Kopfleiste (Zielhöhe wird nach dem Einklappen der Kacheln und mit der Höhe der oberen Leiste berechnet).
- **Tests:** Browser-Tests laufen auf der Standardansicht statt in Klassisch und Legacy; Prüfungen blieben erhalten, die Tests zu Altansichten (U07, U248, U248b, U252, U384, U386, U389, U392) prüfen jetzt den neuen Zustand, darunter das Aufräumen gespeicherter Altansichten.

## 1.84.0 – 22.12.2026
- **Testumgebung mit echter Datenbank.** `tests.yml` hat einen zweiten Job „Echte Datenbank“: Er startet im Actions-Lauf eine lokale Supabase (CLI, Docker, nur für die Dauer des Laufs, kostenlos), spielt alle Migrationen und Startdaten ein, stellt die Edge Functions per `supabase functions serve` bereit und führt `tests/uat/integration.mjs` aus. Neun Durchläufe: Migrationen und Startdaten, anonym und Konto ohne Profil sehen nichts, Spielerin gegen ST (Charakter anlegen, eigenen Bogen ändern, fremden nicht, Löschen nur ST), Session anlegen und löschen, Storage (nur eigener Ordner, Fremde lesen nichts), Function `brain-proxy` (ST ja, Spieler und anonym nein) und Anmeldung in der echten Oberfläche im Browser (Spielerin, ST, falsches Passwort). Alle Konten, Namen und Dateien sind erfunden. Die schnellen Attrappen-Tests (PGlite, `fake-supabase.js`) bleiben unverändert. **Sperre gegen Produktion:** Der Job bekommt keine Secrets, das Skript bricht ab, wenn die URL nicht auf 127.0.0.1 oder localhost zeigt oder irgendein Wert „supabase.co“ oder die Projektkennung der Produktion enthält, und der Browser darf nur den eigenen Testserver und die lokale Supabase erreichen (`config.js` wird dort aus der Umgebung erzeugt, nie aus dem Repo). Lokal: Docker, `supabase start`, `supabase status -o env`, dann `npm run integration` in `tests/uat`. Keine Änderung an Funktionen, Oberfläche oder Datenbank.

## 1.83.0 – 22.12.2026
- **Tests sind jetzt eine Sperre in GitHub, nicht nur eine Arbeitsregel.** Neuer Workflow `tests.yml` („Tests“): `npm test` (Rechte, Edge Functions, Browser in 8 Shards, alle Einzeltests) läuft bei jedem Pull Request gegen `main` und wird von `pages.yml` vor jeder Veröffentlichung aufgerufen (`needs: tests`). Rote Tests: kein Merge (Ruleset „main schützen“, Prüfung „Tests“ ist Pflicht, keine Pflicht-Freigabe durch eine zweite Person) und keine Veröffentlichung. Keine Kosten (öffentliches Repo, Standard-Runner, keine Zugangsdaten). `CLAUDE.md`, `Technische_Doku.md` und `tests/uat/README.md` an den Ablauf angepasst. - **Kontrastfehler gefunden und behoben** (der erste Lauf in GitHub hat ihn gezeigt, lokal nicht): Die Hinweise „Benachrichtigungen sind im Browser blockiert.“ und „Push am iPhone …“ in der dunklen Kopfzeile nutzten die Textfarbe `.muted` des hellen Modus (2,7 bis 3,1:1). Sie tragen jetzt `.band-hint` mit `--band-muted`. Der Kontrasttest nennt bei Fehlern Vorder- und Hintergrundfarbe. Keine Änderung an Funktionen oder Datenbank.

## 1.82.9 – 22.12.2026
- **Seitenleiste (Desktop, iPad quer) breiter mit größerer Schrift.** Breite 112 auf 128 px, Reiterschrift 0.54 auf 0.6 rem, Storyteller-Untermenü 0.52 auf 0.58 rem. Gemessen bei 1024, 1180, 1280 und 1440 px: nichts läuft über, Beschriftung mindestens 6 px vom Rand der Kachel, Seitenleiste bei 1024×768 vollständig sichtbar, der Inhalt verliert 16 px Breite. Ergänzt 1.82.8. Keine Datenbankänderung.

## 1.82.8 – 22.12.2026
- **Audit der angemeldeten Ansichten (Impeccable), erste Korrekturen.** Mausbedienung: kleine Knöpfe, Umschalter und Chips sind mindestens 30 bis 32 px hoch, Textknöpfe haben mehr Luft (Fingerbedienung war schon groß genug). Reiterschrift größer in der Kopfleiste (iPad Hochformat, 0.68 rem) und am Handy (0.66 rem); die Seitenleiste bleibt bei ihrer Schrift, weil dort mehr Platz die Beschriftung an den Rand drückt. Checkboxen bei Fingerbedienung 28 px. Der Hinweiskasten `.notice` hat keinen Seitenstreifen mehr, sondern Vollrahmen mit Tönung. Geprüft: kein Überlaufen bei 390, 768, 820, 1024, 1180 und 1440 px. Keine Datenbankänderung.

## 1.82.7 – 22.12.2026
- **Impeccable-Skill-Befehle im Repo.** `.claude/skills/impeccable` (Version 4.13.16) und `.claude/agents` (fünf Hilfs-Agenten) sind eingecheckt, damit künftige Cloud-Threads `/impeccable audit`, `critique`, `polish`, `document` usw. haben. Der Design-Hook ist nicht installiert. Keine Änderung an Oberfläche, Funktionen oder Datenbank.

## 1.82.6 – 22.12.2026
- **Design-Prüfer Impeccable eingebaut (nur Bericht).** Neu: `DESIGN.md` (Ist-Stil „Rulebook“ und Board: Farben, Schrift, Formen, bewusste Stilmittel), `.impeccable/config.json` (Ausnahmen: Schrift Montserrat, Papierton) und Workflow `impeccable.yml` (Detektor mit 63 festen Regeln bei Pull Requests auf `web/`, Bericht in der Zusammenfassung, bricht nie ab). Keine Änderung an Oberfläche, Funktionen oder Datenbank.

## 1.82.5 – 21.12.2026
- **Merge-Tor prüft alle Einzeltests.** `npm test` führt jetzt jede Datei `tests/*_test.mjs` aus (bisher nur `version` und `gate`); ein roter Einzeltest macht den Lauf rot. Testangaben in `CLAUDE.md`, `Technische_Doku.md` und `tests/uat/README.md` berichtigt. Keine Änderung an Funktionen oder Datenbank.

## 1.82.4 – 21.12.2026
- **Wiki auf dem iPad (Safari, quer): Schilder „versteckt“ und „nicht kanonisch“ waren in der Einträge-Liste zu hohen Ovalen gestreckt** und quetschten die Titel. In Listen (`.list button`) sind Schilder jetzt oben ausgerichtet und rutschen bei Platzmangel unter den Titel; die Einträge-Spalte ist etwas breiter (mindestens 290 statt 260 px). Keine Datenbankänderung.

## 1.82.3 – 21.12.2026
- **iPad-Prüfung der Board-Ansicht.** Alle Bereiche in Hoch und Quer (768×1024, 820×1180, 1024×768, 1180×820, 1366×1024), Spieler und Storyteller: kein seitliches Überlaufen, keine Konsolenfehler. Gefunden und behoben: Die Seitenleiste war im Querformat mit den Storyteller-Einträgen zu hoch, „Würfel“ und „Gruppe“ wurden abgeschnitten. Auf niedrigen Bildschirmen (bis 900 px Höhe) rückt die Leiste enger zusammen und das Ornament entfällt. Bei Fingerbedienung sind Kästchen (32 px) und Textknöpfe größer. Keine Datenbankänderung.

## 1.82.2 – 21.12.2026
- **„Verknüpfung lösen“ fragt per Popup nach.** Das ✕ an Dokumenten und Bildern (Karteneinträge, Dokumentliste) löste die Verknüpfung bisher sofort; ein versehentlicher Klick ließ ein Bild am Eintrag verschwinden. Jetzt kommt wie bei jedem Löschen ein Bestätigungs-Popup. Keine Datenbankänderung.

## 1.82.1 – 21.12.2026
- **Löschen immer mit Bestätigungs-Popup.** Der Knopf `confirmBtn` (Löschen, Verwerfen, Sperren, Zum Löschen vormerken u. a.) ersetzte sich bisher selbst durch „Wirklich?“ in der Zeile. Jetzt öffnet er für alle Stellen denselben Dialog wie die übrigen Rückfragen (`ask`), mit „Abbrechen“ und „Ja, …“. Keine Datenbankänderung, Rechte unverändert.

## 1.82.0 – 21.12.2026
- **Board-Ansicht ist die Standardansicht.** Der Test-Schalter entfällt. Alle sehen ohne eigene Einstellung die Board-Ansicht (Kacheln, Seitenleiste am Computer, Leiste mit Symbolen am Handy, einklappbare Kästen).
- **Alte Ansicht heißt jetzt Legacy-Ansicht.** Im Konto-Menü schaltet „Legacy-Ansicht: aus/an“ den bisherigen Aufbau ohne Board zu oder ab, je Browser (`kbn-legacy`). Die frühere Einstellung `kbn-board` wird nicht mehr gelesen. Keine Datenbankänderung. Test U384 angepasst; die älteren Browser-Tests laufen in der Legacy-Ansicht, Board-Tests mit `board: true`.


## 1.81.0 – 21.12.2026
- **Sofortprüfung der Punkteverteilung im Charakter-Creator.** Attribute: ein zweites Attribut mit 4 Punkten oder ein viertes mit 3 oder ein fünftes mit 2 wird sofort blockiert (V5 Grundregelwerk S. 59: ein Attribut 4, drei mit 3, vier mit 2, eines mit 1). Fertigkeiten: je nach gewählter Verteilung (Allrounder, Ausgewogen, Spezialist; Grundregelwerk S. 60) sind nur die dort vorgesehene Anzahl und Stufen möglich. Vorteile, Hintergründe und Nachteile: das Budget von 7 und 2 Punkten (Grundregelwerk S. 58) kann beim Hinzufügen nicht überschritten werden; bei Thin-Bloods höchstens 3 Vorteile und 3 Nachteile. Die beiden Clan-Disziplinen müssen verschieden sein. Bei Verstoß bleibt der alte Wert stehen, ein roter Hinweis nennt den Grund und wo der Punkt schon vergeben ist. Die Prüfung am Ende („Prüfen“) bleibt unverändert. Neu in `creator_logic.js`: `checkAttrChange`, `checkSkillChange`, `checkAdvAdd`. Tests: `creator_test.mjs`, UAT U402.
- **Path of Enlightenment nur für den Storyteller.** Die Pfad-Auswahl im Schritt „Überzeugungen“ und der Haken „Pfad-Conviction“ erscheinen nur noch für ST (Sabbat-Charaktere werden derzeit nicht gebaut). Wieder für Spieler freigeben: `PATH_FOR_PLAYERS = true` in `creator_logic.js`. Keine Migration, Rechte unverändert. UAT U317 angepasst, U401 neu.


## 1.80.0 – 21.12.2026
- **Würfeln nur für eigene Charaktere.** Der Würfelbereich im Charakterbogen erscheint nur am eigenen Bogen (der ST würfelt weiter für jeden). Die Datenbank verlangt für Spielerwürfe zusätzlich einen eigenen Charakter: Würfe ohne Charakter schreibt nur noch der ST ins Protokoll. Ändern fremder Bögen war schon gesperrt (Besitzer oder ST).
- **Testspieler unsichtbar.** Neue Spalte `profiles.hidden` („Für Spieler unsichtbar“, im Bereich Gruppe vom ST setzbar, sonst gesperrt). Ein verborgenes Konto und alles, was es angelegt hat, sehen andere Spieler nicht: Profil, Charaktere, Würfe, Session-Notizen, Zu- und Absagen, Teilnehmerlisten, Dokumente samt Verknüpfungen, Wiki-Seiten und ihr Verlauf, Knoten und Kanten der Spielerkarte. Push-Meldungen des Kontos gehen nur an Storyteller. Der ST und das Konto selbst sehen alles. Umgesetzt mit restriktiven SELECT-Policies (`hide_*`) und der Funktion `shown_to_me()`. Das Konto `testspieler` wird von der Migration verborgen. Grenze: Sessions selbst tragen keinen Ersteller und bleiben sichtbar. Migration `20261221200000_wuerfeln_testkonto_v1_80`, Rechtetests R700 bis R719.


## 1.79.0 – 21.12.2026
- **Neuer Symbolstil „Würfel“ für die Karten.** Vierter Eintrag in der Auswahl „Symbolstil“ (neben Holzschnitt, Sigil und Spritzer): Knoten im Umriss eines Zehnerwürfels von oben mit feinen Facettenlinien. Kindred zeigt das Ankh der Würfel, Wight den Schädel mit Fangzähnen (Pfade aus `dice_anim.js`). Die übrigen Arten nutzen Zeichen aus dem Wappen-Baukasten der Regeln (Cults of the Blood Gods S. 189–190): Kelch (Ghoul), Feder (Sterblicher), Schlüssel (Ort), Auge (Organisation), Flamme (Geist), Mond (Werwolf), Sanduhr (Gegenstand), Stern (sonst). Der Standard bleibt Spritzer. Keine Migration, Rechte unverändert.

## 1.78.1 – 21.12.2026
- **Zustand als eine Karte.** Im Charakterbogen stehen Health/Willpower, Humanity/Stains/Hunger und Blood Potency/Resonanz nicht mehr in drei Karten, sondern in einer einzigen Karte „Zustand“ (am Handy untereinander mit feiner Trennlinie). „XP gesamt“, „XP ausgegeben“ und „XP frei“ stehen im Bereich „XP“. Keine Datenbankänderung. Test U400.

## 1.78.0 – 21.12.2026
- **XP-Abbuchung am Charakterbogen.** Steigerungen kosten XP nach der V5-Tabelle (Grundregelwerk S. 130 und 151, Players Guide S. 65): Attribut neue Stufe × 5, Fertigkeit × 3, Specialty 3, Clan-Disziplin × 5, andere Disziplin × 7, Caitiff-Disziplin × 6, Thin-Blood-Alchemie × 5, Vorteil oder Hintergrund 3 je Punkt, Blood Potency × 10. Stufen werden der Reihe nach bezahlt. Oben am Bogen steht die offene Buchung mit Einzelposten und Summe; „Übernehmen“ zieht sie von „XP frei“ ab (XP ausgegeben steigt, Eintrag im XP-Verlauf). Es wird nie ins Negative gebucht, Senken unter den gebuchten Stand ist nicht möglich (keine Erstattung). Nachteile, Humanity, Hunger und Texte kosten nichts. Verlässt man den Bogen mit offener Buchung, fragt ein Dialog: Übernehmen, Verwerfen oder Hier bleiben. XP-Summen und XP-Verlauf stellen bei aktiver Abbuchung nur ST ein. Der ST schaltet je Bogen „Freie Bearbeitung ohne XP“ ein oder aus. Bezugslinie `xpBase` und Schalter `xpFree` liegen im Bogen (keine Migration). Neu: `web/js/xp_logic.js`, `tests/xp_test.mjs`, UAT U399. Grenze: Rituale, Zeremonien und Kräfte stehen als Freitext und kosten nicht einzeln; die Sperre gilt in der Oberfläche, nicht in der Datenbank.

## 1.77.7 – 21.12.2026
- **Keine Zahlen im Zustand.** Die Überschriften im Bereich „Zustand“ des Bogens heißen jetzt „Health“, „Willpower“ und „Humanity · Stains“ ohne Zahlen. Die Kartenkacheln (Übersicht, Charakterliste) zeigen „Health“ und „Willpower“ ohne „4/4“, im Spielabend steht Humanity als Kästchen statt als Zahl. Die Werte stehen als Hinweistext (Maus, Screenreader) an der Überschrift. Keine Datenbankänderung. Test U398.

## 1.77.6 – 21.12.2026
- **Bildvorschau am Karteneintrag in echter Größe.** Bilder im Detailfeld der Spielerkarte und der Storytellerkarte erscheinen im eigenen Seitenverhältnis (bis Feldbreite, höchstens 420 px hoch) statt als zugeschnittenes Quadrat. Keine Datenbankänderung. Test U390 (erweitert).

## 1.77.5 – 21.12.2026
- **Schnellleiste und Statusleiste im Charakterbogen.** Ist die Schnellleiste offen, entfällt die Statusleiste (Hunger, Willpower, Health) darunter. Beide zeigen nur noch Kästchen (leer, oberflächlich, schwer, Hunger) ohne Zahlenangabe wie „Willpower 5/5“; Hunger hat jetzt auch Kästchen in der Schnellleiste. Der Zustandstext bleibt nur für Screenreader. Keine Datenbankänderung. Test U397.


## 1.77.4 – 21.12.2026
- **Charakterbogen am Handy (Board-Ansicht).** Alle Kacheln des Bogens haben denselben Abstand (Würfeln, Würfelprotokoll, Schnellleiste und die Abschnitte). Eingeklappte Kacheln sind kompakt. Die Statusleiste (Hunger, Willpower, Health) ist eine runde Kachel mit Abstand zum Kopf. Die Knöpfe der Schnellleiste („Ausgeben“, „Schwer“, „Schwer heilen“) stehen in zwei Spalten und laufen nicht mehr über ihre Pillen. Die Reiterleiste oben blendet am Rand aus. Der Pfeil zeigt wie üblich nach unten, wenn eingeklappt, und nach oben, wenn aufgeklappt. Mehr Abstand unter der unteren Leiste, Fußzeile enger gesetzt. Keine Datenbankänderung. Test U396.

## 1.77.3 – 21.12.2026
- **Board-Ansicht: weitere Funde.** Reiterleisten im Storyteller-Bereich am Handy zeigen den aktiven Reiter und blenden an den Rändern aus, wenn weitere Reiter folgen. Konto-Menü (Kasten, Einträge, Auswahlfelder) und die Felder in Dialogen sind rund wie der Rest. Die Aufklapper-Titel innerhalb einer Session sind kleiner. Keine Datenbankänderung. Test U395.

## 1.77.2 – 21.12.2026
- **Sessions-Liste mit festen Spalten.** Titel, Datum, Status und Notizenzahl stehen in jeder Zeile an derselben Stelle (Grid), auch wenn Datum oder Status fehlen; am Handy umbrechen sie in zwei Zeilen. Die Kopfzeile mit den Knöpfen kann nicht mehr breiter als das Fenster werden. Weitere Funde aus einem Durchgang durch alle Bereiche (Handy und Desktop): Sessions am Handy mit Titel und Notizenzahl in einer Zeile und Pfeil rechts, Aufklapper-Köpfe ohne mittig hängende Angaben, Legende der Beziehungskarte im Kasten, leerer Hinweis-Kasten neben der Karte entfällt, Ziffern in der Übersicht nicht mehr in Monospace, Dateiwahl als Pille, Formularbeschriftungen brechen nicht mehr mitten im Wort, das Ornament der Hero-Kachel läuft nicht mehr durch den Text. Keine Datenbankänderung. Tests U393, U394.

## 1.77.1 – 21.12.2026
- **Seitenleiste der Board-Ansicht breiter, kein Querbalken mehr.** Die Leiste ist 112 px breit (Variable `--b-side` in `board.css`, vorher 92 px), Einträge passen sich an. Lange Namen wie „Beziehungskarte“ laufen nicht mehr über, die Leiste scrollt nur noch senkrecht. Test U392 prüft, dass nichts überläuft.

## 1.77.0 – 21.12.2026
- **Board-Ansicht: einheitliche Maße.** Neue Maße (`--b-*` in `board.css`) für Rundungen, Innenabstand, Abstände und Pfeilknopf. Alle Aufklapper (Charakterbogen: XP, Notizen, Änderungen am Bogen, außerdem Wiki, Sessions und weitere) sehen jetzt aus und arbeiten wie die Kacheln: Kasten, Überschrift links, Pfeilknopf rechts, Inhalt innerhalb des Kastens. Der Pfeilknopf schneidet den Rand nicht mehr, der Knopf „Kategorie hinzufügen“ liegt nicht mehr auf der Liste. Schilder („Nicht kanonisch“) und Pillen bleiben einzeilig. Die Navigationsbeschriftung („Spielerkarte“) hat Abstand zum runden Rand. Ohne Board unverändert. Keine Datenbankänderung. Test U391.

## 1.76.0 – 21.12.2026
- **Board-Ansicht am PC: Storyteller-Bereiche direkt in der Seitenleiste.** Für den Storyteller stehen unter „Storyteller“ die Einträge Beziehungskarte, Szenen, Spielabend, Spielernotizen und Gruppe mit Symbol, der aktive ist markiert. Die Reiterzeile oben im Storyteller-Bereich entfällt dort. Nur im Board und ab 1000 px Breite; am Handy und ohne Board bleibt alles wie bisher. Neu: `stSubnav()` in `views/sttabs.js`, Element `#st-subnav` in `index.html`. Keine Datenbankänderung. Test U391.

## 1.75.1 – 21.12.2026
- **Rouse Check kann nicht misslingen:** Die Texte lauten jetzt „Hunger bleibt“ und „Hunger steigt“ (Einblendung, Protokoll, Charakterbogen, Schnellleiste). Außerdem behoben: Die Einblendung las den Würfel am falschen Platz und zeigte bei einem Erfolg „misslungen“. - **Kachel im Charakterbogen heißt „Würfeln“** (stand „Würfeln und Protokoll“, enthielt aber kein Protokoll). Die Poolzeile („Pool 1 · davon 1 Hunger-Würfel“) steht nicht mehr in Monospace, sondern in der Schrift der übrigen Hinweise.

## 1.75.0 – 21.12.2026
- **Bilder direkt am Karteneintrag hinzufügen.** Im Detailfeld der Spielerkarte (Modus Bearbeitung) und der Storytellerkarte steht neben „Verknüpfen“ der Knopf „Bild hinzufügen“. Das Bild (PNG, JPG, WebP, GIF, bis 20 MB) wird als Dokument im Ordner „Karten-Bilder“ gespeichert, mit dem Eintrag verknüpft und erscheint sofort als Vorschau. Auf der Storytellerkarte ist das Dokument ein ST-Entwurf, Spieler sehen es nicht. Weil es ein normales Dokument mit Verknüpfung ist, gehört ein Bild der Spielerkarte automatisch zur 1:1-Kopie im Brain (Sicherung und Wiederherstellung). „×“ löst die Verknüpfung, das Dokument bleibt im Bereich Dokumente. Keine Datenbankänderung. Test U390.

## 1.74.0 – 21.12.2026
- **Wiki am Handy als Kacheln (Board-Ansicht).** Kategorien, Tags und die Eintragsliste sind einklappbare Kacheln (Überschrift antippen). Am schmalen Bildschirm sind sie zunächst eingeklappt, bis man sie selbst öffnet; der Zustand bleibt im Browser. Ohne Board unverändert. Keine Datenbankänderung. Test U389.


## 1.73.0 – 21.12.2026
- **Detailblatt der Karte am Handy minimieren.** Am Griff oben im Blatt (Karte, Spielerkarte und Storytellerkarte, auch im Vollbild) nach unten wischen oder tippen klappt es auf einen schmalen Streifen, nach oben wischen oder tippen holt es zurück. Auswahl, Suche und Hervorhebung auf der Karte bleiben erhalten, eine neue Auswahl öffnet das Blatt wieder ganz. Keine Datenbankänderung. Test U388.

## 1.72.2 – 21.12.2026
- **Vollbildkarte: Scrollen nach einer Suche.** Das Detailfeld (Trefferliste, Details) war im Vollbild nicht auf die Fensterhöhe begrenzt und ließ sich nicht scrollen. Es scrollt jetzt in sich (am Handy als Blatt mit höchstens 58 % Höhe). U308 und neu U387 (Handy) prüfen das.

## 1.72.1 – 21.12.2026
- **Kartenvollbild nutzbar:** Die Legende belegt im Vollbild keinen Platz mehr, sie liegt eingeklappt als kleines Feld „Legende“ unten links über der Karte und klappt bei Bedarf auf. Die Filter-Pillen stehen einzeilig und scrollen seitlich. Die Karte nutzt damit fast die ganze Fensterhöhe. U308 angepasst.

## 1.72.0 – 21.12.2026
- **Board-Ansicht (Test) auf der ganzen Seite.** Mit eingeschaltetem Board tragen alle Bereiche den Board-Stil: runde Kacheln und Panels, Pillen-Knöpfe, -Felder und -Schilder, abgerundete Dialoge und Hinweise.
- **Einklappen per Überschrift:** Jede Kachel der Übersicht und jedes Panel mit Überschrift in allen Bereichen klappt per Klick oder Tipp auf die Überschrift (oder den Pfeil rechts) ein und aus. Der Zustand bleibt je Bereich und Überschrift in diesem Browser (`kbn-fold`). Neu: `web/js/board_fold.js`.
- **Kurze Texte:** Im Board entfallen die Untertitel unter den Seitentiteln, die Formatierungshinweise unter den Editoren und 17 reine Erklärtexte (Klasse `expl`). Leere Listen, Fehler und Hinweise mit Information bleiben.
- Ohne Board ändert sich nichts; Rückweg wie bei 1.71.0: Schalter im Menü aus. Keine Datenbankänderung. Test U386.

## 1.71.0 – 21.12.2026
- **Board-Ansicht (Test), nur auf Wunsch.** Im Konto-Menü schaltet „Board-Ansicht (Test): aus/an“ eine neue Startseite ein: Die Übersicht wird ein Kachel-Raster (nächste Session mit Zu- und Absagen, Monatskalender mit Spieltagen, Coterie, Zur Erinnerung, für den ST Offene Punkte, Letzte Änderungen). Am Desktop wird die Kopfzeile zur Seitenleiste links mit Symbolen, am Handy die Reiterleiste zur schwebenden Leiste mit Symbolen. Vorlage: Mockups „Board-Startseite v1.0.0“.
- **Zurück zum bisherigen Stand:** Schalter wieder auf „aus“. Die Einstellung liegt nur im Browser (`kbn-board`), Standard ist aus; der bisherige Aufbau der Übersicht ist unverändert. Alle Regeln stehen in `web/css/board.css` und greifen nur mit `html[data-board="1"]`. Code-Stand vorher: Commit `e37d4d4` (1.70.0); notfalls den Merge-Commit von 1.71.0 per Revert zurücknehmen. Keine Datenbankänderung. Tests U384, U385.
- **Sicherheitstest U158 wieder grün:** Die Würfelsymbole im Protokoll werden als SVG-Dokument geparst (`DOMParser`) statt per `innerHTML` eingefügt (`die()` in `views/dicelog.js`). Darstellung unverändert.

## 1.70.0 – 21.12.2026
- **Würfelfarben im Protokoll einheitlich.** Alle Würfel haben denselben einen hellgrauen Rand. Normale Würfel sind dunkel mit rotem Symbol, Hunger-Würfel rot mit schwarzem Symbol, wie die 3D-Würfel; das Ergebnis steht nur im Symbol (grüner Erfolgsrand, Invertierung der Zehn und gestrichelter Rand der Hunger-Eins entfallen). Leere Hunger-Würfel sind abgedunkelt. Test U344 angepasst.
- **Neuer Totenschädel für die Hunger-Eins (Bestie):** zornige Augen und Vampirzähne, im Protokoll (SVG) und auf dem 3D-Würfel (`SKULL` in `dice_anim.js`, ein Pfad für beides). Keine Datenbankänderung.

## 1.69.5 – 21.12.2026
- **Würfelsymbole sitzen mittig.** Die Symbole im Würfelprotokoll saßen etwa 4 px zu tief im Würfelfeld; sie werden jetzt absolut zentriert (`.die svg` in `theme.css`). Nur Oberfläche.

## 1.69.4 – 20.12.2026
- **Würfelprotokoll zeigt Symbole statt Zahlen.** Im Protokoll, im Charakterbogen und beim Rouse Check steht auf jedem Würfel das gewürfelte Symbol wie auf dem 3D-Würfel (leer = Fehlschlag, Ankh = Erfolg, Ankh mit Sternen = Zehn, Totenschädel = Hunger-Eins). Die Beschriftung (Tooltip und Screenreader) nennt es in Worten, z. B. „Hunger-Würfel: Bestie (Totenschädel)“. Zeichnung und Text kommen aus `dice_anim.js` (`symbolSvg`, `dieCaption`).
- **Würfel-Reiter, ST-Formulare:** Beschriftungen „Modifikator“, „Hunger“, „Schwierigkeit“ überlappen nicht mehr, „Probe werfen“ wird nicht mehr abgeschnitten (Felder wachsen und umbrechen). Keine Datenbankänderung.

## 1.69.3 – 20.12.2026
- **Würfel-Reiter: Aktionen wieder oben.** Die Würfelaktionen und Formulare des Storytellers stehen auch am Handy oberhalb des Protokolls, die Schublade „Würfe auslösen“ entfällt (nimmt UX-Review D1 zurück). Keine Datenbankänderung.

## 1.69.2 – 20.12.2026
- **Knopf „App installieren“ tat nichts.** Der Hilfeknopf warf einen Skriptfehler (`isIOS` war in `app.js` nicht importiert), deshalb kam weder Dialog noch Hinweis. Behoben. Der Knopf meldet jetzt in jedem Fall etwas: „App wird installiert“, „Installation abgebrochen“ oder „Der Browser hat den Dialog nicht geöffnet“, jeweils mit dem Weg über das Browser-Menü (⋮, „App installieren“ oder „Zum Startbildschirm hinzufügen“). Test U374 klickt beide Knöpfe und prüft auf Skriptfehler. Nur Oberfläche.

## 1.69.1 – 20.12.2026
- **App-Installation auf Android repariert, „Probe senden“ entfällt.** Der Service Worker hat jetzt einen (leeren) fetch-Handler; Chrome auf Android bietet die Installation sonst nicht an. Fehlt der Installationsdialog des Browsers trotzdem (abgelehnt, schon installiert), zeigt „App installieren“ im Menü den Weg über das Browser-Menü. Der Knopf „Probe senden“ ist aus dem Menü entfernt (die Function-Aktion `test` bleibt). Test U374 angepasst.

## 1.69.0 – 20.12.2026
- **Chroniken gehören zu den Sessions, Anleitung im Menü (UX-Review S1, V4).** „Chroniken“ ist kein eigener Reiter mehr: In den Sessions führt der Knopf „Chroniken“ zur Liste, dort bringt „Zu den Sessions“ zurück; der Reiter „Sessions“ bleibt dabei markiert. Die Adresse `#chronicles` und alles darin (Kapitel, Zeitleiste, Anlegen) bleiben unverändert. „Anleitung“ steht im Konto-Menü („Menü“) statt in der Reiterleiste; `#manual` funktioniert weiter. Am Handy hat „Mehr“ dadurch zwei Einträge weniger. Keine Datenbankänderung.

## 1.68.1 – 20.12.2026
- **Push: „Probe senden“ scheitert nicht mehr an einer E-Mail-Adresse als Absender.** Stand `VAPID_SUBJECT` als bloße Adresse (ohne `mailto:`) im Secret, warf `web-push` einen Fehler und die Function antwortete ohne CORS-Kopf, der Browser meldete nur „Failed to send a request to the Edge Function“. Die Function setzt `mailto:` jetzt selbst davor, fällt bei Unbrauchbarem auf den Standard zurück und gibt Fehler beim Einrichten als JSON `vapid_invalid` zurück. Keine Datenbankänderung.

## 1.68.0 – 20.12.2026
- **App installieren und Push-Benachrichtigungen.** Die Website ist als App installierbar (Manifest `manifest.webmanifest`, Symbole unter `web/icons/`, Service Worker `sw.js`); im Menü erscheint „App installieren“, wo der Browser es anbietet (auf dem iPhone: „Zum Home-Bildschirm“, dort geht Push erst nach der Installation). Im Menü schaltet „Benachrichtigungen“ Push je Gerät ein oder aus, „Probe senden“ prüft es. Setzt der ST bei einer Session ein neues oder geändertes Spieldatum, informiert er mit dem Häkchen „Spieler per Push informieren“ (Standard an) alle, die die Session sehen dürfen (Basic-Spieler, eingetragene optionale Spieler, ST; nicht den Absender). Die Meldung enthält nur Titel und Datum und führt beim Antippen zu den Sessions. Abmelden meldet das Gerät ab; abgelaufene Geräte räumt der Versand selbst auf. Der Service Worker hat bewusst keinen Zwischenspeicher. Migration `20261220170000_push_v1_68` (Tabelle `push_subscriptions`, Funktionen `push_subscribe` und `push_recipients`), neue Edge Function `push`, `tools/vapid-keys.mjs`. **Einmalig nötig:** Function `push` deployen, Secrets `VAPID_PUBLIC_KEY` und `VAPID_PRIVATE_KEY` setzen (optional `VAPID_SUBJECT`). Tests R542 bis R557 (Rechte 463), F90 bis F98 (Function 61), U382, `tests/push_sw_test.mjs`.

## 1.67.1 – 20.12.2026
- **Testkorrektur nach den gesammelten Merges.** R193 zählt die Funktionsrechte jetzt mit `restore_backup` (8 statt 7); der Fall war nach PR 59 und PR 60 zusammen rot. Zusätzlich sind die Test-IDs der parallel entstandenen Fälle neu vergeben (U374 Leiste, U377 Initiative, U378 Dokumente, U379 Konten, U380 Sicherung, U381 Regelkarte), die Versionen 1.61.0 bis 1.67.0 laufen fortlaufend. Keine Änderung an der Website, keine Datenbankänderung.

## 1.67.0 – 20.12.2026
- **Regelkarte im Spielabend.** Im Spielabend (nur ST) steht unter der Coterie eine Karte „Regelkarte“: Suchfeld, sechs Stichwort-Knöpfe (Hunger, Rouse Check, Frenzy, Willenskraft, Kampf, Disziplin), Trefferliste mit Ausschnitt und Quelle, darunter die Seite mit Tabellen, Verweisen und dem Zurück-Knopf. Jede Seite zeigt Buch und Seite aus dem Brain („Quelle: V5 Grundregelwerk S. 205“) und kennzeichnet Entwürfe. Die Suche findet alle Wörter (UND) in Titel, Überschriften, Kategorie, Quelle und Text, ohne Rücksicht auf Groß- und Kleinschreibung und Umlaute. Die rund 160 Regelseiten (rund 1,3 MB) werden erst beim ersten Suchen geladen. `web/js/views/rulescard.js`, `web/js/rules_logic.js`.
- **Daten aus dem Brain, keine Migration.** Der Brain-Cache (`brain_cache`, Zeile 1) trägt neben `npcs` und `rels` jetzt `rules` (Brain-Schema 1.7.0, `tools/brain-to-cache.mjs` 1.1.0; nie Seiten mit `sichtbarkeit: st-only`). `brain-import` v1.1 nimmt `rules` entgegen (höchstens 600 Seiten, Nutzlast bis 4 MB; fehlt `rules`, bleiben die gespeicherten Seiten stehen). `brain-proxy` v1.1 liefert die Regelseiten nur mit Body `{ part: "rules" }` (404 `rules_empty`, solange das Brain sie nicht geliefert hat); die Standardantwort für die ST-Karte bleibt unverändert klein. Vor der Nutzung: Brain-PR (Schema 1.7.0) mergen, beide Functions deployen, Workflow „Brain-Cache“ einmal starten. Tests: `tests/rules_test.mjs` (10), F12 bis F15 und F32 bis F34, Browser U381; F29 prüft jetzt 4,1 MB.

## 1.66.0 – 20.12.2026
- **Suche läuft auf dem Server.** Statt alle lesbaren Tabellen in den Browser zu laden, ruft die Suchseite die Datenbankfunktion `public.search_all(q, per_group)` auf (Migration `20261220120000_search_all_v1_61.sql`). Sie sucht per Volltext mit deutschen Wortstämmen (Haus findet Häuser), Wortanfängen und Teilstrings, alle Wörter müssen vorkommen, Treffer sind nach Gewicht sortiert (Titel vor Untertitel vor Text), je Gruppe höchstens 40 mit Gesamtzahl. Die Funktion läuft mit den Rechten des Aufrufers (`security invoker`): Zeilenrechte (RLS) bleiben unverändert, Spieler finden weder fremde private Notizen noch ST-Wiki-Seiten noch Szenen; anonym ist sie gesperrt. Das Öffnen der Suchseite lädt nichts mehr vorab und wird mit wachsenden Daten nicht langsamer. Die Migration läuft beim Merge über `migrate.yml`. Tests R601 bis R613 (Rechte), U267 angepasst (Attrappe bildet `search_all` nach); R193 zählt die neue Funktion mit.

## 1.65.0 – 20.12.2026
- **Sicherung wiederherstellen (nur ST).** Im Reiter „Gruppe“ gibt es unter „Sicherung“ den Block „Sicherung wiederherstellen“: Datei im Format `kbn-backup/1` wählen (die Datei von „Sicherung herunterladen“). Danach läuft sofort ein **Trockenlauf**, der nichts ändert, und zeigt je Tabelle, wie viele Einträge neu wären, überschrieben würden oder schon gleich sind, mit bis zu 10 Beispielen. Erst „Jetzt einspielen“ (mit Rückfrage) schreibt. Der Trockenlauf führt alles wirklich aus (Fremdschlüssel, Eindeutigkeit, Trigger) und rollt am Ende zurück, die Vorschau zeigt also nur, was auch gelingt. Ein Fehler beim Einspielen rollt alles zurück. Es wird nur eingefügt oder überschrieben, nie gelöscht; Konten und Rollen (`profiles`) und hochgeladene Dateien sind nie dabei. Neu: Datenbankfunktion `restore_backup(p_data, p_apply)` (Migration `20261220160000_restore_backup_v1_61`, nur `authenticated`, prüft `is_st()`), `backupPreview()` und `restoreBox()` in `storyteller.js`. Rechte R542 bis R553, Browser U380.

## 1.64.0 – 20.12.2026
- **Kontoverwaltung für den Storyteller.** Im Storyteller-Bereich unter „Gruppe“ legst du Konten jetzt selbst an (Benutzername, Anzeigename, Startpasswort, Rolle, Spielerart; Konto und Profil in einem Schritt), setzt Passwörter zurück und sperrst oder entsperrst Konten. Gesperrte Konten können sich nicht mehr anmelden, ihre Inhalte bleiben; das eigene Konto lässt sich nicht sperren. Löschen gibt es weiter nicht. Neue Edge Function `account-admin` (nur ST, JWT plus `is_st()`, Service-Schlüssel bleibt auf dem Server), Migration `20261220150000_account_admin_v1_61` (service_role darf Profile lesen und anlegen). Ist die Function nicht deployt, zeigt die Seite einen Hinweis und den alten Weg (Konto im Dashboard, Profil per UID). Tests F80 bis F89, R542, U379. **Vor Nutzung:** Function `account-admin` deployen (JWT-Prüfung aus, wie `brain-proxy`).

## 1.63.0 – 20.12.2026
- **Dokumente in Ordner einsortieren und mit Tags versehen.** Beim Hochladen und beim Bearbeiten gibt es die Felder „Ordner“ (ein Name, Vorschlagsliste aus den vorhandenen Ordnern) und „Tags“ (mit Komma getrennt, höchstens 12 zu je 30 Zeichen). Über der Dokumentliste steht eine Filterleiste: Ordner (Alle, je Ordner, „Ohne Ordner“, jeweils mit Anzahl) und Tags; mehrere Tags gelten zusammen, mit dem Ordner ebenfalls. Ein Klick auf Ordner oder Tag an einer Karte setzt den Filter, „Filter zurücksetzen“ löscht ihn. Gilt auch für die ST-Entwürfe. Neue Datei `doc_filter.js` (`parseTags()`, `docMatches()`). Die Sicherung der Spielerkarte (`spielerkarte-export`, `spielerkarte-restore`) nimmt Ordner und Tags mit. Migration `20261220140000_documents_folders_tags_v1_61` (Spalten `folder`, `tags`, GIN-Index, Spalten-GRANT für UPDATE; keine neuen Policies). Tests R530 bis R534, U378, `doc_filter_test.mjs`.

## 1.62.0 – 20.12.2026
- **Spielabend: Initiative-Reihenfolge für Konflikte.** Neuer Block „Initiative“ unter der Coterie (nur ST). Nach der alternativen Initiative des V5 Grundregelwerks (S. 300): Wert = Composure + Awareness, kein Wurf, höchster Wert zuerst; bei Gleichstand Spielercharakter vor SPC, Vampir vor Sterblichem, höhere Composure, dann ein beim Anlegen gewürfelter Wert. „Fertig“ markiert, wer gehandelt hat, „am Zug“ zeigt den Nächsten, „Passen“ rückt ans Ende der Runde (spätere Passer vor früheren), „Nächste Runde“ setzt zurück. „Coterie übernehmen“ trägt alle Charaktere mit Composure und Awareness vom Bogen ein, andere Teilnehmer trägst du mit Name und Werten ein. Je Session im Browser des ST gespeichert (`kbn-init:<Session>`). Logik `web/js/initiative_logic.js`, Test `tests/initiative_test.mjs` (6 Fälle), Browser U377. Keine Datenbankänderung. Die Seitenangabe stammt aus dem Brain (Seite „erweiterter-konflikt-koerperlich“, Status Entwurf), nicht gegen das PDF geprüft.

## 1.61.0 – 20.12.2026
- **Untere Leiste am Handy mit vier Hauptzielen plus „Mehr“ (UX-Review v2, N1).** Spieler: Übersicht, Charaktere, Sessions, Spielerkarte. Storyteller: Übersicht, Charaktere, Sessions, Storyteller. Alle anderen Bereiche (Chroniken, Wiki, Dokumente, Würfel, Anleitung, Privat, beim ST auch Spielerkarte) liegen im „Mehr“-Blatt, das mit Esc oder Tipp außerhalb schließt. Am Desktop bleiben alle Reiter wie bisher, das Wischen zwischen Bereichen geht weiter durch alle Bereiche. Chroniken und Anleitung sind noch eigene Bereiche (kein Zusammenlegen in diesem Schritt).
- **Übersicht am Handy (Ü1):** Der eigene Charakter steht direkt unter dem nächsten Termin.
- **Bogen (C2, C3):** Feste Statusleiste mit Hunger, Willpower und Health beim Scrollen; die Schnellleiste ordnet ihre Knöpfe am Handy in ein festes Raster.
- **Würfelprotokoll am Handy (D1):** Protokoll zuerst, die Formulare des ST hinter „Würfe auslösen“.
- **Karte am Handy (K2):** Layout, Symbolstil, Brain-Neuladen und Herunterladen hinter einem Knopf „Werkzeuge“.
- **Reiter „Würfel“ nur noch für den ST (V2).** Spieler würfeln im Bogen und sehen dort den Block „Würfelprotokoll der Gruppe“ (letzte 8 Würfe live, „Ganzes Protokoll“ öffnet den Bereich, der unter `#dice` für alle erreichbar bleibt). Test U375.
- **Wischen mit Animation:** Beim Wischen folgt der Inhalt dem Finger (mit Widerstand), blendet bei Loslassen in Wischrichtung aus und rastet von der Gegenseite ein; ein zu kurzer Zug springt zurück. Mit „Bewegung reduzieren“ wird nur der Bereich gewechselt. Test U376.
- Nur Oberfläche, keine Datenbankänderung. Hilfsfunktion `nav()` in den Tests öffnet bei Bedarf „Mehr“, neu U374.

## 1.60.1 – 20.12.2026
- **Merge-Tor repariert.** `npm test` (`run_parallel.mjs`) bewertete bisher nur die Browser-Fälle; Exit-Codes und Ergebnisse von Versionstest, Rechte-Lauf und Function-Lauf wurden verworfen, deshalb endete der Lauf bei PR 50 mit Exit 0 trotz rotem Versionstest. Neu bewertet `tests/uat/gate.mjs` jeden Teillauf (Exit-Code, fehlende Zusammenfassung, `fail > 0`, `ERR`-Zeilen der Migrationen, abgestürzte Browser-Shards) und gibt die Gründe unter „ROT:“ aus. `run_rls.mjs` endet jetzt bei roten Fällen mit Exit 1. Neuer Test `tests/gate_test.mjs` läuft im Standardlauf mit. Keine Änderung an der Website, keine Datenbankänderung.

## 1.60.0 – 20.12.2026
- **Zugänglichkeit nach UX-Review v2.0.0 (N2 bis N6, T1).** Sprunglink „Zum Inhalt“ als erstes Element (WCAG 2.4.1, ohne die Adresse zu ändern). Am Handy bleibt der Fokus über der festen Reiterleiste (`scroll-padding-bottom`, WCAG 2.4.11), die Reiter sind 48 px hoch. Kästchen, Chips, Legendenzeile und Auswahlkästchen sind mindestens 24 px groß (WCAG 2.5.8), das Menü am Desktop 32 px hoch. Beschriftungen, Marken, Reiter und Knöpfe im Rulebook-Stil sind nicht mehr kleiner als 11,5 px. Die Unterreiter des Storyteller-Bereichs stehen am Handy in einer Zeile und lassen sich seitlich schieben. Nur Oberfläche, keine Datenbankänderung. Test U373.

## 1.59.0 – 20.12.2026
- **UI-Feinschliff aus dem Review (UX-Review v1.0.0, Punkte G1, G7, T3, Ü4, C4, C7).** Theme- und Schrift-Auswahl in der Kopfzeile sind am Desktop wieder lesbar (die Feldfarbe des Rulebook-Stils machte sie weiß auf weiß). Die Lupe hat eine Tippfläche von 40 px. Im Spielabend stehen auf schmalen Bildschirmen Coterie und Nachtuhr vor den Szenen. Charakterkarten zeigen Health und Willpower mit Zahl (frei/gesamt). Das Kleingedruckte der Schnellleiste steht hinter „? Erklärung“. Die Pool-Vorschau im Würfelblock steht über den Knöpfen. - **Bogen am Handy (C1):** Beim ersten Öffnen sind nur Würfeln, Schnellleiste und Zustand offen, alle anderen Blöcke zu; die Wahl bleibt je Gerät (`kbn-fold`). Am Desktop bleibt alles offen.
- **Karte am Handy (K1):** Die Legende ist eingeklappt („Legende“), die Karte beginnt früher.
- **Reiterleiste am Handy unten (G4):** Die Leiste mit allen Bereichen liegt fest am unteren Rand (Daumenzone), die Kopfzeile bleibt bei Titel, Suche und Menü.
- **Konto-Menü auf allen Breiten (G2):** Rolle, Name, Version, Theme, Schrift, Passwort und Abmelden stehen auch am Desktop hinter „Menü“. Tests U06, U07, U13 bis U15, U248, U260, U334 und U308 angepasst, neu U372. Nur Oberfläche, keine Datenbankänderung.

## 1.58.1 – 20.12.2026
- **Suche als ausklappbare Lupe.** Statt des festen Feldes steht in der Kopfzeile ein Lupen-Symbol. Antippen klappt das Suchfeld aus und setzt den Cursor hinein, Enter öffnet die Suche, Esc oder Verlassen mit leerem Feld klappt es wieder ein. Auf der Suchseite bleibt es mit dem Begriff offen. Am Handy nimmt das ausgeklappte Feld den Platz neben dem Titel. Nur Oberfläche, keine Datenbankänderung. Browser-Test U267 angepasst.

## 1.58.0 – 20.12.2026
- **PDF-Vorschau im Bereich Dokumente.** Statt der grauen Marke „PDF“ zeigt die Karte die erste Seite der Datei. Gerendert wird im Browser mit pdf.js 4.10.38 (lokal unter `web/vendor/pdfjs/`, Apache-2.0), erst wenn die Karte in den sichtbaren Bereich kommt. Ist die Datei nicht lesbar, bleibt die Marke „PDF“. Test U371. Keine Datenbankänderung.

## 1.57.0 – 20.12.2026
- **Migrationen werden beim Merge automatisch eingespielt.** Der Workflow `migrate.yml` startet bei jedem Push auf `main`, der `supabase/migrations/` ändert (oder von Hand), und spielt alle noch nicht vermerkten Migrationen über die Edge Function `db-migrate` ein (`tools/db-migrate-pending.mjs`: Trockenlauf, dann echt; Vermerk in `kbn_admin.migrations` wie bisher). Einmalig nötig: Repo-Secrets `SUPABASE_URL` und `MIGRATE_TOKEN`. Keine Datenbankänderung, keine Rückfrage des Supabase-Connectors mehr.

## 1.56.0 – 19.12.2026
- **Schnellleiste: schweren Schaden heilen.** Neu „schwer heilen“ bei Health und Willpower: nimmt ein schweres Kästchen weg (Health: Vampire heilen ein Level Aggravated je Nacht nach 3 Rouse Checks, V5 Grundregelwerk S. 218; Willpower: 1 Punkt für das Verfolgen der Ambition am Sitzungsende). „Heilen“ nimmt wie bisher nur oberflächlichen Schaden weg; es tat bei rein schwerem Schaden nichts und hängte trotzdem einen Schritt ans Rückgängig. Beide Knöpfe sind gesperrt, wenn es nichts zu heilen gibt. Die Rouse Checks würfelst du selbst. Neu `healAgg()` und `canHeal()` in `quick_logic.js`, Tests `quick_test.mjs` (11), U370. Keine Datenbankänderung.


## 1.55.1 – 19.12.2026
- **Korrektur zum angepinnten Suchfeld.** Im Rulebook-Stil überschrieb die allgemeine Feldfarbe das Suchfeld der Kopfzeile (helle Schrift auf hellem Grund, Kontrast 1,21:1); die Regel ist jetzt spezifischer. Das Feld ist 28 px hoch, damit die Kopfzeile nicht wächst (U246), und die Koordinaten neben dem Titel entfallen bis 1400 px Breite, damit die Zeile nicht umbricht. Nur CSS. Browser-Tests U155a, U250a und U246 wieder grün.

## 1.55.0 – 19.12.2026
- **Spieler in Basic und Optional einteilen.** In der Gruppe (Storyteller) hat jedes Mitglied die Spielerart „Basic“ (Standard, sieht alle Sessions) oder „Optional“. Optionale Spieler sehen eine geplante Session (Spieldatum nach heute oder ohne Datum) samt Zusammenfassung, Notizen und Zu- und Absagen nur, wenn der ST sie dort unter „Optionale Spieler in dieser Session“ hinzufügt; sie legen keine Sessions an. Beim nächsten Termin zählen sie nur bei Hinzufügen unter „offen“. Die Sichtbarkeit erzwingt die Datenbank. Migration `20261219230000_player_kind_v1_55` (Spalte `profiles.player_kind`, Tabelle `session_attendees`, Funktion `session_visible`), Rechtetests R520 bis R541 (437 Fälle); vergangene Sessions sieht jeder, Browser-Test U354.

## 1.54.0 – 19.12.2026
- **Dokumente direkt an Wiki-Seiten verknüpfen und anzeigen.** Jede Wiki-Seite hat unter dem Text den Block „Dokumente“: Bilder erscheinen groß (z. B. ein Porträt bei einer Personenseite), andere Dokumente als Link in den Bereich Dokumente. Mitglieder verknüpfen und lösen die Verknüpfung mit Auswahlfeld und „×“ wie auf der Spielerkarte. Im Bereich Dokumente erscheint die Seite als Marke „Wiki: Titel“ (Klick öffnet die Seite). Versteckte Seiten und Entwürfe bleiben für Spieler unsichtbar (RLS), beim Löschen der Seite verschwinden ihre Verknüpfungen. Migration `20261219220000_wiki_dokumente_v1_54` (Scope `wiki` in `document_links`, drei Policies neu, Trigger `wiki_pages_links_cleanup`). Der Spielerkarte-Export und die Wiederherstellung bleiben bei Scope `player`.

## 1.53.0 – 19.12.2026
- **Suche fest oben angepinnt.** Das Suchfeld sitzt jetzt in der Kopfzeile, außerhalb der Reiterleiste, und ist auf jeder Seite sofort anwählbar (Handy: füllt den Platz neben dem Namen). Eingabe plus Enter öffnet die Suche mit dem Begriff. Der Reiter „Suche“ entfällt. Nur Oberfläche, keine Datenbankänderung. Browser-Tests U04, U05, U267 angepasst.

## 1.52.0 – 19.12.2026
- **Verbindungsmodus für Spielerkarte und ST-Karte.** In der Bearbeitung gibt es den Schalter „Verbinden“. Ist er an, wählt der erste Tipp auf einen Knoten den Ausgangspunkt (hervorgehoben), der zweite Tipp auf einen anderen Knoten öffnet das Formular „Neue Verbindung“ mit Von und Nach vorbelegt, dort Beschriftung, Richtung und Details ergänzen und speichern. Derselbe Knoten nochmal antippen bricht ab; der Modus bleibt an, bis er ausgeschaltet oder zur Ansicht gewechselt wird. Gilt für beide Karten (gemeinsamer Kartencode), auf der ST-Karte wird die Verbindung wie bisher vorgemerkt. Browser-Test U353. Keine Datenbankänderung.

## 1.51.0 – 19.12.2026
- **Wiki der Website wird ins Brain gespiegelt (eigener Bereich „Website-Wiki“, nicht kanonisch).** Bisher gingen Wiki-Einträge nur vom Brain in die Website (einmalige Befüllung), nie zurück. Neue Edge Function `wiki-export` (nur lesend, Lesetoken `EXPORT_TOKEN`, Format `kbn-wiki/1`) liefert Kategorien und alle Seiten, auch versteckte. Das Brain legt sie unter `wiki/website-wiki/` ab und kennzeichnet jede Seite mit `kanonisch: false`. Migration `20261219210000_wiki_export_grants_v1_51` (nur SELECT für `service_role` auf `wiki_categories` und `wiki_pages`, Policies unverändert). Edge-Function-Tests F45, F46 (52 Fälle).
- **Kennzeichen „nicht kanonisch“ im Wiki, nur für den ST sichtbar.** Neue Spalte `wiki_pages.kanonisch` (Standard `false`; bestehende Seiten ohne Ersteller, also die aus dem Brain befüllten Regelseiten, werden `true`). In Liste und Seitenkopf zeigt der ST das Kennzeichen „nicht kanonisch“; der Knopf „Als kanonisch bestätigen“ bzw. „Als nicht kanonisch markieren“ schaltet um. Spieler sehen nichts davon in der Oberfläche. Setzen darf nur der ST (Trigger `wiki_pages_guard_visibility` erweitert). Der Export liefert das Feld, das Brain übernimmt es als `kanonisch`. Rechtetests R516 bis R519 (415 Fälle), Browser-Test U353.

## 1.50.1 – 19.12.2026
- **Wiki am PC breiter.** Die Eintragsliste wächst mit dem Fenster (260 bis 520 px statt fest 260), die Kategorienspalte ebenfalls (200 bis 300 px), und der Text des Eintrags füllt die restliche Breite statt bei 68 Zeichen zu enden (ab 1001 px). Schmale Ansicht unverändert. Nur CSS, keine Datenbankänderung.

## 1.50.0 – 19.12.2026
- **Desires je Session bei der Anmeldung.** Unter dem nächsten Termin steht neben Zusage, Vielleicht und Absage eine Zeile „Deine Desires“ (bis 300 Zeichen). Sie wird mit der Antwort gespeichert (bei bestehender Antwort beim Verlassen des Feldes) und erscheint für alle Mitglieder in der Antwortliste unter dem Namen. Neue Spalte `desires` in `session_rsvps`, Migration `20261219200000_session_desires_v1_50` (Rechte unverändert). Der Storyteller sieht die Zeile nicht (er spielt keinen Charakter), sieht aber die Desires der Spieler. Rechtetests R514 und R515, Browser-Test U331 erweitert.

## 1.49.0 – 19.12.2026
- **Charaktere dem Spieler zuordnen: in Storyteller, Gruppe.** Neuer Abschnitt „Charaktere zuordnen“: jede Zeile ein Charakter (freigegeben oder eingereicht) mit Auswahlfeld für die Person, auch „Ohne Spieler“, und „Zuordnung speichern“. Das Feld im Bogen unter „Verwaltung“ bleibt. Die Liste „Charaktere ohne Spieler“ in der Gruppe entfällt, sie steckt im neuen Abschnitt. Browser-Test U352. Keine Datenbankänderung (Besitzer ändern darf nur der Storyteller, wie bisher).

## 1.48.0 – 19.12.2026
- **Charaktere ohne zugeordnete Person sind nur für den Storyteller lesbar (Datenbank).** Die Leserichtlinie `characters_select` verlangt für freigegebene, sichtbare Charaktere jetzt eine zugeordnete Person (`owner_id is not null`). Ein Spieler kann einen Bogen ohne Besitzer auch mit bekannter Adresse nicht mehr abrufen; der Storyteller sieht ihn weiter, der Besitzer seinen eigenen immer. Schreibrechte unverändert. Ein Spieler kann sich nicht selbst aussperren: Beim Erstellen verlangt die Einfüge-Richtlinie `owner_id = auth.uid()`, und nur der Storyteller darf den Besitzer ändern (Trigger). Migration `20261219180000_characters_ohne_spieler_v1_48`, Rechtetests R30 und R442 angepasst, neu R442a bis R442c (409 Fälle).

## 1.47.1 – 19.12.2026
- **Verweise springen zum Anfang des Ziels.** Ein Klick auf einen Wiki-Verweis, „Verlinkt von“ oder einen privaten Eintrag ließ auf breiten Bildschirmen die Scrollposition stehen, sodass man mitten im neuen Artikel landete. `revealOnNarrow()` in `lib.js` scrollt jetzt sofort (nicht weich, sonst endet der Lauf beim Austausch des Inhalts mitten drin) zum Anfang, auch breit, sobald der Anfang oberhalb der sichtbaren Fläche liegt; die feste Kopfzeile bleibt über `scroll-margin`. Zwischenüberschriften im Wiki (`.fmt-h`) haben jetzt ebenfalls `scroll-margin-top`, damit die Gliederung nicht unter der Kopfzeile landet. Der Sprung von der Karte zu einem Dokument zeigt dessen Anfang statt der Mitte. Browser-Test U351. Keine Datenbankänderung.

## 1.47.0 – 19.12.2026
- **Sichtbarkeit in Storyteller, Gruppe.** Der Schalter „In der Liste sichtbar“ steht nicht mehr unter jeder Charakterkarte, sondern bei Storyteller, Gruppe, in der Zeile der Person neben dem zugeordneten Charakter. Auf den Karten bleibt die Marke „ausgeblendet“.
- **Ohne Zuordnung keine Liste.** Ein Charakter ohne zugeordnete Person erscheint in der Charakterliste nicht mehr (auch nicht für den Storyteller). Der Storyteller findet ihn in der Gruppe unter „Charaktere ohne Spieler“ und öffnet ihn von dort. Das ist eine Anzeigeregel der Oberfläche, die Datenbankrechte bleiben unverändert. Browser-Test U303 angepasst. Keine Datenbankänderung.

## 1.46.0 – 19.12.2026
- **Alle Blöcke des Charakterbogens sind aufklappbar.** Schnellleiste, Kopf, Attribute, Fertigkeiten, Zustand, Disziplinen, Vorteile, Ziele, XP und Notizen haben wie Würfeln und Änderungen eine Überschrift zum Ein- und Ausklappen (Standard: offen). Der Zustand jedes Blocks bleibt beim Neuzeichnen des Bogens erhalten; die Sprungleiste öffnet den Block, zu dem sie springt, und hat neu den Eintrag „Schnellleiste“. Neu `fold()` in `characters.js`, Browser-Test U350. Keine Datenbankänderung.

## 1.45.0 – 19.12.2026
- **Versionsanzeige und Cache-Busting.** Das Menü (Kopfzeile, „Menü“) nennt die Versionsnummer; damit ist am Gerät erkennbar, welcher Stand läuft. `APP_VERSION` in `config.js` stand noch auf 1.28.0 und folgt jetzt dem obersten CHANGELOG-Eintrag (Test `tests/version_test.mjs`, läuft in `npm test`). Der Pages-Workflow stempelt beim Veröffentlichen `?v=<Version>` in alle Modul-Importe, Stylesheets und das Hauptskript (`tools/stamp-version.mjs`, nur die Kopie `_site`, die Quelldateien bleiben unverändert); dadurch lädt der Browser nach einem Update die neuen Dateien statt des 10-Minuten-Caches von GitHub Pages. Nur `index.html` selbst kann noch bis zu 10 Minuten alt sein. - **Würfel-Overlay: langes Urteil bricht um.** „Bestialischer Fehlschlag“ und „Messy Critical“ waren auf schmalen Bildschirmen zu breit. Passt das Urteil nicht in 80 Prozent der Breite, steht jedes Wort in einer eigenen Zeile (bei Bedarf zusätzlich verkleinert); die Zusatzzeile rückt nach. Geprüft bei 320 und 360 px Breite. Keine Datenbankänderung.
- **Würfelbereich im Bogen: zwei Texte entfernt.** Der Hilfstext unter der Schwierigkeit („Fertigkeit und Disziplin sind je optional …“), der Hinweis „Jeder Wurf steht im Würfelprotokoll …“ und der allgemeine Regel-Link „Würfelergebnisse und Konsequenzen“ unter einem normalen Erfolg entfallen, sie füllten den Bildschirm. Die Regel-Links für Kritisch, Messy Critical, Fehlschlag und Bestial Failure bleiben; im Würfelprotokoll bleibt auch der allgemeine Link.

## 1.44.2 – 19.12.2026
- **Schnellleiste: Schaden bei vollem Tracker gesperrt.** Sind alle Kästchen von Willpower oder Health schwer, sind die Schadensknöpfe gesperrt und ein Hinweis steht darunter (V5 Grundregelwerk S. 123-130, 223). Bisher legte jeder weitere Klick einen Eintrag im Rückgängig-Verlauf an, ohne dass sich etwas änderte, sodass man oft zurückgehen musste, bevor sich die Kästchen bewegten. Auch der Willenskraft-Neuwurf trägt dann keinen Punkt mehr ein. Oberflächlicher Schaden bei vollem Tracker wandelt weiter ein oberflächliches Kästchen in ein schweres. Neu `canDamage()` in `quick_logic.js`, Tests `quick_test.mjs`, U349. Keine Datenbankänderung. Der Willpower-Knopf „Zurück“ heißt jetzt „Heilen“ (wie bei Health).

## 1.44.1 – 19.12.2026
- **Hotfix: Würfel-Overlay lässt sich auf dem Handy wieder schließen.** In 1.44.0 unterdrückte `preventDefault` auf Touch-Ereignissen den Klick, sodass das Overlay auf Android nicht mehr schloss. Jetzt schließt das Loslassen (`pointerup`/`touchend`), der folgende Klick wird von der noch sichtbaren Fläche geschluckt. Browser-Test U348 (Touch-Emulation). Keine Datenbankänderung.

## 1.44.0 – 19.12.2026
- **Würfel-Overlay schluckt den Klick zum Schließen.** Der Klick oder Tipp, der die Würfelanimation schließt, löst auf der Maske darunter nichts mehr aus (vorher ging er durch und konnte z. B. „Würfeln“ oder ein Kästchen im Bogen auslösen). Das Overlay fängt die ganze Geste ab (Drücken, Loslassen, Touch, Klick), bleibt beim Ausblenden noch 0,25 s stehen, damit kein später Klick durchfällt, und sperrt das Scrollen darunter, solange es steht. Schließen per Klick, Tipp oder Escape; nach dem Schließen würfelt ein weiterer Klick auf „Würfeln“ normal. Browser-Test U341 erweitert (Klick genau auf den Würfeln-Knopf unter dem Overlay würfelt nicht neu). Keine Datenbankänderung.

## 1.43.0 – 19.12.2026
- **Schnellleiste mit Kästchen.** Willpower und Health stehen in der Schnellleiste als Kästchen wie in der Übersicht. Oberflächlicher Schaden = Querstrich, schwerer Schaden = gefülltes Kästchen mit Kreuz (V5 Grundregelwerk S. 123-130, Brain: `wiki/regeln/wettstreit-und-konflikt.md`, Abschnitt „Schaden verbuchen“: Superficial = „/“, Aggravated = „X“). Dieselbe Darstellung gilt überall (Bogen, Coterie-Übersicht, Gegner), weil schwer bisher nur ein Kreuz ohne Füllung war. Die Kästchen sind für Screenreader beschriftet („Health: 1 schwer, 1 oberflächlich, 2 frei“).
- **Würfelbereich im Bogen einklappbar.** Der Abschnitt „Würfeln und Protokoll“ ist jetzt ein Aufklappbereich (Standard: offen); der Zustand bleibt beim Neuzeichnen des Bogens erhalten. Browser-Test U347. Keine Datenbankänderung.

## 1.42.0 – 19.12.2026
- **Würfelanimation: Zahlenverteilung wie auf einem echten D10.** Bisher trug Fläche i den Wert i + 1, sodass an einem Pol alle fünf Flächen niedrig und am anderen alle hoch lagen. Jetzt gilt wie am echten Würfel: um den einen Pol die ungeraden Werte (1, 3, 5, 7, 9), um den anderen die geraden (2, 10, 8, 6, 4), gegenüberliegende Flächen ergeben als Ziffern zusammen 9 (beschriftet 0 bis 9, die 0 zählt als 10) (Fläche k oben liegt gegenüber der unteren Fläche (k + 2) mod 5). Dadurch zeigen die sichtbaren Flächen eines rollenden Würfels eine Mischung aus leer, Ankh, Totenschädel und Zehn. Die Fläche des tatsächlichen Wurfs liegt weiter oben. Neu `FACE_VALUE` und `faceIndex()` in `dice_geo.js`, Test in `dice_anim_test.mjs` (8 Fälle).
- **Ohne Schwierigkeit kein „Erfolg“.** Ist keine Schwierigkeit eingetragen, melden Animation, Würfelfeld im Bogen und Protokoll nur die Zahl der Erfolge („2 Erfolge“, „1 Erfolg“, „Keine Erfolge“) statt „Erfolg“, „Fehlschlag“ oder „Totaler Fehlschlag“. Kritischer Erfolg, Messy Critical und Bestialischer Fehlschlag bleiben, sie hängen an den Würfeln selbst. Neu `isOpenResult()` in `dice.js`, `verdictText(r, d)` bekommt die Schwierigkeit; die Zusatzzeile der Animation und die Wiederholung der Erfolge im Protokoll entfallen dann. Tests `dice_test.mjs` (8 Fälle), `dice_anim_test.mjs`, U322. Keine Datenbankänderung.

## 1.41.0 – 19.12.2026
- **Würfelanimation: Hunger-Zehn wie die normale Zehn.** Der rote Hunger-Würfel zeigt bei der Zehn jetzt dasselbe Symbol wie der schwarze (Ankh mit Sternen, im Würfelfarbton); der Dolch entfällt, nur die Farbe des Würfels unterscheidet sie. Das Urteil nennt weiter „Messy Critical“.
- **Würfelanimation: Ergebnis mit Maß.** Unter dem Urteil steht eine zweite Zeile wie im Protokoll, ohne die einzelnen Würfel: Erfolge und, wenn eine Schwierigkeit gesetzt ist, die Differenz („7 Erfolge gegen Schwierigkeit 3 (Differenz +4)“, „1 Erfolg gegen Schwierigkeit 3 (Differenz -2)“). Rouse Check bleibt ohne Zusatzzeile. Neu `detailFor()` in `dice_anim.js`, Test in `dice_anim_test.mjs` (7 Fälle). Keine Datenbankänderung.

## 1.40.0 – 19.12.2026
- **Wurf anfordern mit Teilpools.** Statt des freien Textfelds wählt der Storyteller Attribut und Fertigkeit (oder „Zweites Attribut“) aus Auswahllisten wie am Charakterbogen und trägt je Teil den Wert von Hand ein; bei einem Charakter kommen die Werte aus dem Bogen (änderbar). Dazu ein Modifikator (−10 bis +10). Die Anforderung heißt dann z. B. „Wits (3) + Awareness (2) +1“, der Pool steht daneben. Der freie Text bleibt als optionaler Zusatz („Wits (3) · Wahrnehmung“). Browser-Test U346, U323 unverändert. Keine Datenbankänderung.

## 1.39.0 – 19.12.2026
- **Würfelanimation in echtem 3D mit Physik.** Die D10 sind jetzt Körper (fünfseitiges Trapezoeder, zehn Drachenflächen, Software-Rendering auf Canvas, Geometrie und Drehungen in `web/js/dice_geo.js`). Die Symbole sitzen auf den Flächen, verzerren sich mit der Lage und rollen mit, Licht und Schatten geben Tiefe. Physik: deutlich höherer Anfangsschwung vom Rand, Rollreibung (die Drehung folgt der Bewegung), Abprall an allen vier Bildschirmrändern mit Drehimpuls und kleinem Hüpfer, Stöße zwischen den Würfeln. Am Ende dreht sich jeder Würfel so aus, dass die Fläche des tatsächlichen Wurfs mit der Spitze nach oben zeigt (das Ergebnis steht vorher fest). Das Overlay bleibt weiter bis zum nächsten Klick stehen. Aussehen nach den echten V5-Würfeln: matt und deckend, abgerundete Kanten, weicher Schatten, normale Würfel schwarz mit roten, Hunger-Würfel rot mit schwarzen eingravierten Symbolen (eigene Zeichnung: Ankh = Erfolg, Ankh mit Sternen = Kritisch, Ankh mit Dolch = Hunger-Zehn, Totenschädel = Hunger-Eins). Tests: `dice_anim_test.mjs` (6 Fälle, Geometrie und Endlage), U341.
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
