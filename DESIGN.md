# DESIGN.md · Kiel by Night Website

Stand: 22.12.2026 · Version 1.1.0 · gilt für Website 1.85.x (seit 1.85.0 gibt es nur noch diesen einen Stil, die Altansichten „Klassisch“ und „Legacy“ sind entfernt). Quelle der Werte: `web/css/theme.css` (Farben, Schrift, Bausteine) und `web/css/board.css` (Raster, Seitenleiste). Bei Abweichung gewinnt der Code; diese Datei beschreibt den Ist-Zustand und wird bei Stiländerungen mitgepflegt.

## Charakter
Die Website soll sich wie ein V5-Regelbuch anfühlen: dunkles Papier, Karmesinrot, Messing, Didone-Titel, gesperrte Versalien als Beschriftung, dünne Linien statt schwerer Kästen. Der Stil ist Absicht, kein Zufall. Ein Design-Prüfer soll ihn nicht „glätten“.

## Farben (Dunkel ist Standard bei `prefers-color-scheme: dark`, Hell ist Papier)
| Rolle | Dunkel | Hell | Variable |
|---|---|---|---|
| Hintergrund | #08080a | #ebe7df (Papier) | `--paper` |
| Fläche | #111114 | #faf8f3 | `--surface` |
| Erhöht | #18181c | #ffffff | `--raised` |
| Text | #ece6da | #17161a | `--ink` |
| Gedämpft | #a29b8e | #5c5852 | `--muted` |
| Linie | #2a2a30 | #d8d1c4 | `--line` |
| Akzent Blut | #e0586d | #9c1a2e | `--sea` |
| Messing | #d2ab5e | #8a6a22 | `--brass` |
| OK / Warnung / Fehler | #6fbf8a / #d9a441 / #ec7080 | #2f6b45 / #9a6a12 / #a8202f | `--ok` `--warn` `--bad` |

Weitere Kennfarben (Moos, Pflaume, Petrol, Rost, Schiefer, Oliv, Grau) kennzeichnen Gruppen und Kartentypen; siehe `theme.css`.

## Schrift
- Titel: Bodoni Moda (`--f-display`), Gewicht 500, Überschrift 2 = 2.5 rem, Überschrift 3 = 1.55 rem, Marke kursiv.
- Fließtext: EB Garamond (`--f-body`), 1.1 rem, Zeilenhöhe 1.5, Ziffern als Versalziffern.
- Beschriftung: Montserrat (`--f-label`), Gewicht 600, 0.56 bis 0.74 rem, Sperrung 0.06 bis 0.24 em, meist Versalien. Montserrat ist bewusst gewählt (Ausnahme `overused-font`).
- Alle Schriften liegen lokal in `web/fonts/` (OFL).

## Form
- Basisradius `--r: 2px` (Tabellen, Felder), in der Board-Ansicht: Kacheln 18 px, Panels 14 px, Knöpfe Pillen (999 px), Seitenleiste 112 px breit (`--b-side`) mit runden Enden.
- Linien 1 px (`--line`), Kopfband 2 px Karmesin. Keine Schlagschatten als Hauptmittel; Hover hebt Kacheln leicht (`translateY`), mit `prefers-reduced-motion` aus.
- Ornament: Dreieck-Linienmotiv (`--orn`) im Kopf.

## Bewusste Stilmittel (nicht als Fehler beheben)
- Versalien mit Sperrung für Beschriftungen und Reiter.
- Papierfarbener Hellmodus (#ebe7df): Regelbuch-Look (Regel `cream-palette` ausgenommen).
- Ladebalken `.loadbar` mit Endlosanimation (Regel `marquee` meldet sie; ist ein Ladeindikator, kein Laufband).
- Akzentstreifen oben an Karten und Wiki-Artikeln, wo die Kartenart farblich markiert wird (seit 1.96.2 als innerer Schatten, der den runden Ecken folgt, nicht als Rand).
- Beschriftungen der Handy-Navigation (10,7 px): Icon plus kurzes Wort in fünf Spalten, größer passt „Spielerkarte“ bei 360 px nicht; Regel `undersized-ui-text` meldet sie bewusst. Seitenleiste am PC 11,2 px (seit 1.100.1), die Storyteller-Einträge darin 11 px mit Kurzbeschriftung „Karte“ und „Notizen“ (seit 1.109.1, vorher 9,3 px).

## Bedienung
Zielgerät iPad (Safari, Hoch und Quer) und Handy; Fingerziele bei `pointer: coarse` mindestens 32 px. Mindestschrift im Fließtext 1.1 rem; Beschriftungen dürfen klein sein, brauchen aber Kontrast ≥ 4.5 : 1.

## Prüfung
Detektor: `npx impeccable detect web/` (Quelltext) und `npx impeccable detect http://localhost:PORT` (gerenderte Seite). Ausnahmen in `.impeccable/config.json`. Ablauf und Workflow: `docs/Technische_Doku.md`, Abschnitt „Design-Prüfung mit Impeccable“.
