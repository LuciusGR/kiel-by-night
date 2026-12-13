-- Kiel by Night · Wiki-Seiten: XP-Vergabe und neue Vorteile, Haven, Backgrounds, Merits und Flaws (V5) (v1.29)
-- Legt die Kategorie "Regeln" an (falls es sie noch nicht gibt) und füllt sie mit 6 Seiten.
-- Idempotent: eine Seite wird nur angelegt, wenn es in der Kategorie noch keine mit gleichem Titel gibt. Bestehende Seiten bleiben unverändert.
-- Quelle: Brain des Storytellers (nur offizielle V5-Bücher), Stand 13.12.2026, Status Entwurf. Ersteller: keiner (nur der ST kann löschen).

insert into public.wiki_categories (name, sort, st_only)
select 'Regeln', 6, false
where not exists (select 1 from public.wiki_categories where name = 'Regeln');

with cat as (select id from public.wiki_categories where name = 'Regeln' order by created_at limit 1)
insert into public.wiki_pages (category_id, title, tags, body, created_by, updated_by)
select cat.id, v.title, v.tags, v.body, null, null
from cat, (values
  ($kbn$XP-Vergabe, Steigerung und Erwerb neuer Vorteile (Gesamtüberblick)$kbn$, array['Regeln','V5']::text[], $kbn$Sammelseite. Die Basistabelle steht in [[Erfahrung und Verbesserung (XP)]] und wird hier nicht ersetzt, sondern um alle Sonderfälle ergänzt: Wie bekommt man XP, wofür gibt man sie aus, welche Bedingungen gelten bei Disziplinen, Merits, Backgrounds, Contacts und Loresheets.

## 1. XP bekommen

- **Standard**: Betrag: **1 XP je gespielter Session** plus **1 XP am Ende jeder Story** · Beleg: V5 Grundregelwerk S. 130
- **Kurze oder schnell wachsende Chroniken**: Betrag: ST darf **2 XP je Session** geben · Beleg: V5 Grundregelwerk S. 130
- **Start-XP Neonat**: Betrag: 15 XP · Beleg: V5 Grundregelwerk (Kapitel Charaktererschaffung, S. 133-154; genaue Seite [unbelegt]); V5 Players Guide S. 66
- **Start-XP Ancilla**: Betrag: 35 XP (plus 2 Advantage-Punkte, 2 Flaw-Punkte, -1 Humanity, Blood Potency 2) · Beleg: V5 Grundregelwerk (Kapitel Charaktererschaffung, genaue Seite [unbelegt]); Charaktererschaffung (Schritt für Schritt)
- **Mehr-XP für stärkere Startcharaktere**: Betrag: Touch-Up 10, Established Kindred 30, Major Player 50, Potential Legend 70 · Beleg: V5 Gehenna War S. 41, Tabelle 2 (Gehenna War Kap. 2 – Archetypen, Spezialisierungen, Vorteile)
- **Epochen-Methode (Ancilla-Alternative)**: Betrag: XP je gewählter Epoche, u. a. 6 bis 15 XP · Beleg: V5 In Memoriam S. 24 (Oceans of Time (Ancilla-Zeitreise-Tabelle))
- **Diablerie**: Betrag: **5 XP je Erfolg**, sofort für Blood Potency (bis BP des Opfers) oder Disziplinen des Opfers · Beleg: V5 Grundregelwerk (Diablerie-Abschnitt, Seite [unbelegt]), Diablerie
- **Dyscrasia verbraucht**: Betrag: 1 freier XP für eine bestimmte Disziplin (je Dyscrasia, siehe Tabelle) · Beleg: Dyscrasias (Beispielliste)
- **Abenteuer-Belohnung**: Betrag: Beispiel Reins of Power: bis **3 XP** zusätzlich · Beleg: V5 Reins of Power S. 17 (Reins of Power (V5-Silvesterstory 2025, Anarchen))
- **Pack Diablerie (Merit)**: Betrag: 5 XP für Blood Potency, wenn man beim gemeinsamen Verzehr hilft · Beleg: V5 Forbidden Religions S. 87 (Forbidden Religions – Optionale Merits, Flaws und Loresheets)

Zur Verteilung: Der ST darf verlangen, dass Verbesserungen durch Handlungen im Spiel plausibel werden, nicht nur bei Merits (V5 Grundregelwerk S. 130, "Storytellers may insist that players have their characters take action ... to make any improvements, not just Merits, plausible").

## 2. Kostentabelle (Grundregelwerk S. 151, Players Guide S. 65)

- **Attribut**: neue Stufe x 5
- **Skill**: neue Stufe x 3
- **Specialty**: 3
- **Clan-Disziplin**: neue Stufe x 5
- **Andere Disziplin**: neue Stufe x 7
- **Caitiff-Disziplin**: neue Stufe x 6
- **Blood-Sorcery-Ritual**: Ritualstufe x 3
- **Oblivion-Zeremonie**: Stufe x 3 (laut Players Guide S. 65 wie Ritual)
- **Thin-Blood-Formel**: Formelstufe x 3
- **Advantage (Merit, Background, Loresheet-Punkt)**: 3 je Punkt
- **Blood Potency**: neue Stufe x 10
- **Humanity**: nicht kaufbar; Ausnahme nach ST-Ermessen 10 x neuer Wert (Grundregelwerk, Humanity-Kapitel S. 236-241; siehe Menschlichkeit (Humanity), Stains, Remorse, Degeneration)
- **Willpower**: nicht kaufbar; steigt über Composure und Resolve (Willenskraft (Willpower))

Grundregeln: Stufen werden der Reihe nach gekauft, kein Überspringen. Beispiel im Buch: Resolve 2 auf 3 = 15 XP (V5 Grundregelwerk S. 130).

## 3. Disziplinen: Bedingungen für XP

- **Resonanz:** XP in Disziplinen sind nur gerechtfertigt, wenn man Blut mit passender Resonanz getrunken hat. Menge und Zahl der Opfer wachsen mit der gewünschten Stufe; der ST darf stärkere Resonanz oder Dyscrasias verlangen. Selbst flüchtige (fleeting) Resonanz genügt für den XP-Kauf (V5 Grundregelwerk S. 231; Jagd, Humors und Resonanz (You Are What You Eat)).
- **Neue Nicht-Clan-Disziplin:** zusätzlich Blut eines Vampirs kosten, der sie besitzt (V5 Grundregelwerk S. 231).
- **Kraftwahl:** pro Punkt eine Kraft der neuen oder niedrigerer Stufe; Amalgame brauchen Punkte in der Zweitdisziplin ([[Disziplinen – Übersicht und Allgemeine Regeln]]).
- **Caitiff:** jede Disziplin Stufe x 6, keine In-Clan-Disziplinen (Caitiff (die Clanlosen)).
- **Thin-Bloods:** Alchemie zum Clan-Disziplin-Satz (x 5), auch ohne den Merit (V5 Players Guide S. 124; Castoffs: Caitiff und Thin-Bloods (Players Guide)). Merit **Discipline Affinity**: Weiterlernen wie Out-of-Clan (Thin-Bloods (Duskborn, die Dünnblütigen)). Blood Potency steigt nur durch Diablerie bis zur 13. Generation (V5 Grundregelwerk S. 215).
- **Ghule:** nur Stufe-1-Kräfte der Disziplinen des Domitors, je **10 XP**; zählen immer als Wert 1 (Sterbliche und Ghule als Spielercharaktere (Companion), Ghule und Sterbliche spielen (Players Guide)).
- **Clan-Bane-Variante Hecata (Decay):** Erwerb von Retainer-, Haven- und Resources-Vorteilen kostet XP **plus Bane Severity** (V5 Players Guide S. 57, optional; Clan-Bane-Varianten (optional)).
- **Rituale, Zeremonien, Formeln:** XP **und** Zeit, Richtwert mindestens Stufe zum Quadrat in Wochen ([[Blood Sorcery (Blutmagie)]], [[Blood-Sorcery-Rituale (Wards, Warding Circles, alle Rituale nach Stufe)]], [[Oblivion-Zeremonien (V5 Players Guide)]], [[Thin-Blood Alchemy (Dünnblut-Alchemie)]]).

## 4. Blood Potency

- Normalfall: ein Punkt je etwa **100 Jahre** aktives Unleben; Torpor senkt um einen Punkt je 50 Jahre; nie unter dem Minimum und nie über dem Maximum der Generation (V5 Grundregelwerk S. 215; Blutpotenz (Blood Potency), Generation).
- Per XP: neue Stufe x 10. Wie die Buchregel Alterung und XP-Kauf abstimmt, benennt der Text nicht; Kauf braucht deshalb eine Begründung im Spiel (ST-Entscheid). [unbelegt]
- Weitere Wege: Diablerie (Diablerie), Embrace durch mächtigen Sire (Blutpotenz (Blood Potency)).

## 5. Neue Vorteile erwerben

**Allgemein.** Merits, Backgrounds und Loresheet-Punkte kosten **3 XP je Punkt**. Alle Vorteile sind optional und am besten bei der Erschaffung; Kauf im Spiel nach Absprache mit dem ST, mit Rollenspiel oder Downtime (V5 Forbidden Religions S. 85; V5 Grundregelwerk S. 130; [[Merits und Flaws]], [[Backgrounds (Hintergründe)]]).

**Flaws.**
- Wer nach der Erschaffung Flaw-Punkte nimmt, erhält gleich viele Advantage-Punkte (V5 Forbidden Religions S. 85).
- Standalone-Flaws darf man ohne Merit-Punkte im selben Background nehmen und später per XP in Merits umwandeln (V5 Players Guide S. 109; [[Backgrounds, Haven-Merits und Boons (Players Guide)]]).

**Contacts, Allies, Haven und andere Backgrounds.**
- Backgrounds sind diskret, nicht progressiv: dieselbe Background lässt sich in mehreren Käufen steigern; jede Stufe bringt eine eigene Beziehung bzw. Wirkung ([[Backgrounds (Hintergründe)]]).
- **Contacts:** 1 Punkt = ein Contact für Billiges (Resources 1), 2 = nützliche Leistung, 3 = teure Leistung (Resources 4). Neue Contacts definiert man beim Kauf oder im Spiel und trägt sie in die Relationship Map ein (V5 Grundregelwerk S. 184-196, Backgrounds; [[Backgrounds (Hintergründe)]]).
- **Haven:** Basis-Haven und Haven-Merits kauft man je Punkt; Details: [[Haven: alle Regeln (Gesamtüberblick)]].
- **Boons und Debts:** nicht per XP kaufbar; Minor Boons kosten halb so viele Punkte wie die gleichwertige Merit-Stufe (aufgerundet), Life Boons nur mit ST-Zustimmung (V5 Players Guide S. 115-116).
- **Koterie-Backgrounds:** geteilt gekaufte Backgrounds teilen auch das Schicksal; Verlust trifft alle (Koterie-Erschaffung (Coterie Creation)).
- **Domain-Werte (Chasse, Lien, Portillon):** per XP steigerbar; in der Chronik-Vorlage "The Well" gelten die Höchstwerte Chasse 2, Lien 3, Portillon 4 (The Crimson Gutter S. 102; Crimson Gutter Kap. 3 · IV. Staking a Claim (Domain The Well)). Domain-Grundregeln: Domänen entwerfen, Chasse, Überjagen und soziale Jagdgründe, Domänentypen, Domain Merits und Clan-Koterie-Merits (Players Guide).
- **Loresheets:** je Punkt wie jede Advantage (3 XP); der ST entscheidet, welche Loresheets verfügbar sind (Lore Sheets (Loresheets) - Übersicht; V5 Grundregelwerk "Choose a Loresheet", Charaktererschaffung).
- **Thin-Blood-Merits und -Flaws** haben keinen Punktwert und zählen nicht gegen das Maximum an Advantage-Punkten (V5 Grundregelwerk, Thin-Blood-Merits; [[Merits und Flaws]]).

**Gewinnen und Verlieren.** Was mit XP oder Erschaffungspunkten bezahlt wurde, soll wiederbeschaffbar sein; was ohne Einsatz gewonnen wurde, ist temporär (V5 Grundregelwerk S. 179-184, "Gaining and Losing Advantages"; [[Erfahrung und Verbesserung (XP)]]).

## 6. Sonstige XP-Bezüge

- **Projekte:** Das Projektsystem liefert nur die Spielhandlung; XP für erreichte Punkte darf der ST zusätzlich verlangen, mit Rabatten für gutes Planen (Projects (Appendix II) - Langfristige Vorhaben).
- **Lore-Sheet-Rabatte:** Beispiele: Real Talent (Craft, Etiquette oder Performance halber XP-Preis), Trade Among Equals (Low-Clan-Disziplin als In-Clan kaufen), A Taunk Formula (Formel ohne XP) (Lore Sheets (Loresheets) - Übersicht, Blood Sigils: Loresheets).
- **Hunter-Spiel** hat ein eigenes XP-System: H5 Erfahrungspunkte (XP) (nicht mit V5-Vampire mischen).

## Quellen
- V5 Grundregelwerk S. 130 (Experience and Improvement), S. 136-137 und S. 151 (Trait Costs), S. 231 (Resonance and Experience), S. 215 (Blood Potency)
- V5 Players Guide S. 65 (XP-Kosten), S. 109 (Flaws und Merits), S. 115-116 (Boons und Debts), S. 124 (Thin-Blood-Alchemie)
- V5 Forbidden Religions S. 85; V5 Gehenna War S. 41; V5 In Memoriam S. 24; V5 Reins of Power S. 17; V5 Players Guide Clan-Bane-Varianten S. 56-59

Stand: 2026-12-13 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Haven: alle Regeln (Gesamtüberblick)$kbn$, array['Regeln','V5']::text[], $kbn$Sammelseite. Die ausführliche Merit-Tabelle steht in [[Backgrounds (Hintergründe)]], die Players-Guide-Zusätze in [[Backgrounds, Haven-Merits und Boons (Players Guide)]]. Hier steht alles an einem Ort, mit Querverweisen auf Sonnenlicht, Domain, Rituale und Chronikbücher.

## 1. Basis-Haven (V5 Grundregelwerk S. 188)

- **Optional.** Ohne Punkte hat jeder Vampir trotzdem ein kleines, unsicheres Versteck (Selbstmördergrab, Motelzimmer, gemietetes Büro, abgeklebte Fenster). Der ST darf ein besseres Haven aus Resources, Status oder Influence zugestehen; es verschwindet mit diesen Backgrounds.
- **Wirkung je Punkt Basis-Haven:** +1 Schwierigkeit bzw. +1 Würfel zum **Widerstehen** gegen Aufspüren, Eindringen und Überwachung (Größe, Sicherheit, Privatsphäre sind darin abstrahiert).
- **Gefahrenwahrnehmung:** +1 Würfel je Punkt auf Proben, Gefahr im eigenen Haven zu bemerken, auch auf die **Aufwach-Probe** (S. 219).
- **Stufen:**

- **Flaw 1: **No Haven****: täglich mindestens eine Probe, um einen neuen Ruheort zu finden
- **1**: kleines, sichereres Haven: Kellerwohnung, Gruft, Lagerraum
- **2**: gute Größe, Sicherheit, Privatsphäre: Einfamilienhaus, Reihenhaus, Abwasserstollen
- **3**: sehr groß, sicher, privat: Gelände außerhalb der Stadt, Bankgebäude, stillgelegter U-Bahnhof

- Wer nur Haven-Flaws nimmt, hat trotzdem ein Haven; nur **No Haven** lässt es weg (V5 Players Guide S. 111-112).
- Erwerb später per XP: 3 je Punkt ([[XP-Vergabe, Steigerung und Erwerb neuer Vorteile (Gesamtüberblick)]]).

## 2. Haven-Merits und -Flaws (Grundregelwerk S. 188-189)

Sie **stapeln** mit der Basis zur Gesamtpunktzahl des Backgrounds (für Projekte und andere Zwecke). Mehrstufig, jeder Punkt wiederholt die Wirkung; Obergrenzen nur wo genannt.

- **Compromised**: Typ: Flaw •• · Wirkung: früher überfallen; Eindringlinge oder Spione +2 Würfel
- **Creepy**: Typ: Flaw • · Wirkung: wie Serienkillerhöhle; -2 Würfel auf Social-Proben, Gäste zu beruhigen oder zu verführen
- **Haunted**: Typ: Flaw • · Wirkung: übernatürliche Erscheinung; mindestens -1 Würfel je Flaw-Punkt in betroffenen Pools; kann Sicherheit aufheben
- **Hidden Armory**: Typ: Merit · Wirkung: je Punkt eine Pistole plus Langwaffe mit Munition, so sicher wie der Ruheort
- **Cell**: Typ: Merit · Wirkung: Platz für 2 Gefangene, Fluchtschwierigkeit 5; je weiterer Punkt doppelte Kapazität (max. 32) oder +1 Schwierigkeit; nicht in kleinen Havens
- **Watchmen**: Typ: Merit · Wirkung: je Punkt vier Average-Wachen und ein Gifted-Boss; auffällig, daher vorsichtig kaufen
- **Laboratory**: Typ: Merit · Wirkung: je Punkt +1 Würfel auf eine Science- oder Technology-Specialty bzw. Alchemy; nicht in kleinen Havens
- **Library**: Typ: Merit · Wirkung: je Punkt +1 Würfel auf Recherche zu einer Academics-, Investigation- oder Occult-Specialty; in kleinen Havens max. 1 Punkt
- **Location**: Typ: Merit · Wirkung: Prime-Lage; +2 Würfel (oder +2 Schwierigkeit für Gegner) auf Chasse- oder Haven-Boni, eines wählen
- **Luxury**: Typ: Merit · Wirkung: +2 Würfel auf Social-Proben mit sterblichen Gästen; ohne Resources 3 ist die Ausstattung illegal erworben
- **Postern**: Typ: Merit · Wirkung: Hinterausgang oder Tunnel; je Punkt +1 Würfel, Überwachung in der Nähe zu entgehen
- **Security System**: Typ: Merit · Wirkung: je Punkt +1 Würfel gegen unerlaubtes Eindringen bzw. zur Warnung
- **Surgery**: Typ: Merit · Wirkung: Feldchirurgie; +2 Würfel auf passende Proben (meist Medicine); nicht in kleinen Havens
- **Warding**: Typ: Merit · Wirkung: magischer Schutz; je Punkt +1 Würfel gegen übernatürliches Scrying; ST kann Occult 3 oder Blood Sorcery verlangen

Seitenbild-geprüfte Punktwerte siehe [[Backgrounds (Hintergründe)]] (Abschnitt Haven).

## 3. Neue Haven-Merits und -Flaws (V5 Players Guide S. 112-113)

- **Business Establishment** (•• oder •••): Haven vermietet an ein Geschäft; Einkommen wie Resources; -1 auf Privatsphäre und Sicherheit; +2 Würfel auf Geschäfts- und Preparedness-Pools; fällt mit dem Haven weg; stapelt nicht mit Resources.
- **Furcus** (• bis •••): Haven über Erdader oder Schleierriss; je Punkt +1 Würfel auf Rituale oder Zeremonien (bei Erwerb wählen).
- **Machine Shop** (•+): je Punkt +1 Würfel auf Craft sowie Bau- und Reparaturproben; 3 Punkte erlauben Verbrennungsofen, in großen Havens Autopresse.
- **Shared** (Flaw, • oder ••): andere Kindred haben Zugang (• Mitbewohner oder Zwischenquartier, •• Landlord mit Eintrittsrecht).
- **Weitere Haven-Merits aus Kultbüchern:** Holy Ground (•, einmal pro Story Kultisten zur Verteidigung rufen) und Shrine (• bis •••, Ritual-Räume bis Stufe 4; mit Security System +1 Würfel gegen Eindringen), V5 Cults of the Blood Gods S. 99-100 (Children of the Blood: Merits, Flaws, Domain-Vorteile und Blutlinien).
- **Clan-Merit Old-World Hospitality** (Tzimisce, ••): Wer im Haven des Tzimisce übernachtete, heilt zu Sessionbeginn eine zusätzliche Stufe Superficial Willpower-Schaden (V5 Companion; Clan-Koterie-Merits (Companion)).

## 4. Geteilte Havens (Koterie)

- Haven ist ein **Koterie-Background**: gemeinsam finanzierbar, "beste Möglichkeit für Ausbau" (V5 Grundregelwerk S. 188, 197-199; Koterie-Erschaffung (Coterie Creation)).
- **Verletzlichkeit:** Brennt ein Koterie-Haven nieder, ist er für alle weg (V5 Grundregelwerk, Koterie-Backgrounds; Koterie-Erschaffung (Coterie Creation)).
- Koterie-Typen enthalten oft Haven-Vorgaben (Cerberus Haven 2, Questari Haven mit Library, Fang Gang Clubhaus, Prince's Court Burg, Primogen Council gemeinsames Haven 3); Koterie-Erschaffung (Coterie Creation), Ancilla-Charaktererschaffung (In Memoriam, Kap. 1), Koterie-Typen im Detail (Players Guide).
- **Regency:** bis zu 10 Punkte geteilt auf Haven, Herd, Influence, Resources, Retainers und Status (Koterie-Typen im Detail (Players Guide)).

## 5. Haven und Domain

- **Portillon gilt nicht für Havens**, weder in noch außerhalb der Domain (V5 Grundregelwerk, Domain-Abschnitt zu Portillon; Koterie-Erschaffung (Coterie Creation)). Für den Schutz des Havens zählen nur Basis-Haven, Haven-Merits und Schutzrituale.
- **Domain-Merits mit Haven-Bezug** (V5 Players Guide S. 174-191; Domänentypen, Domain Merits und Clan-Koterie-Merits (Players Guide)): Members Only (Haven +1 Luxury oder Watchmen), Abandoned Building (+1 Cell und Postern, aber Creepy; Abrissrisiko), Firehouse (Brandanschläge scheitern), Police Station (Eindringlinge leichter aufzuspüren; bei Polizeiangriff Portillon und Haven -2), Transit (Haven +2 Postern, Nosferatu umgehen die Portillon-Punkte), Campus (entspricht Haven-Merit Library 2).
- **Territoriale Grenzen:** In The Dying Fields gibt es gratis 1 Punkt Haven außerhalb des Limits; weitere Havens insgesamt höchstens 2 x aktive Kindred (The Dying Fields S. 76; The Dying Fields Anhänge: Kleinstadt-Regeln, Antagonisten, Blood-Sorcery-Rituale).

## 6. Haven, Sonne und Schlaf

- **Sonnenlicht:** direkt = Aggravated Health-Schaden je Runde in Höhe der Bane Severity; verdeckt oder mit Schutzkleidung seltener (V5 Grundregelwerk S. 217-218; Preis des Bluts und Gefahren (Aufwachen, Sonne, Feuer, Pfahl, Torpor, Finaler Tod)).
- **Aufwachen:** Jede Nacht 1 Rouse Check; tagsüber nur per Menschlichkeits-Wurf (Schwierigkeit 3 bis 5+); die Haven-Punkte geben +1 Würfel je Punkt auf Gefahrenwahrnehmung beim Aufwachen (V5 Grundregelwerk S. 219; Preis des Bluts und Gefahren (Aufwachen, Sonne, Feuer, Pfahl, Torpor, Finaler Tod)).
- **Unterschlupf finden vor Sonnenaufgang:** Wits + Survival, Schwierigkeit 4; je fehlendem Erfolg 1 Aggravated Health-Schaden (Grundregeln und Proben (Storyteller System)).
- **Ritual Defense of the Sacred Haven** (Blood Sorcery 4, V5 Grundregelwerk S. 274-282): mindestens 1 Stunde Sigillen (Radius max. 6 m), Probe bei Sonnenaufgang, sperrt das Sonnenlicht für einen Tag aus; fällt aus, wenn der Anwender den Bereich verlässt ([[Blood-Sorcery-Rituale (Wards, Warding Circles, alle Rituale nach Stufe)]]).
- **Sonderfälle:** Holy Ground und Shrine siehe Abschnitt 3.

## 7. Verlust und Neuaufbau

- Haven, Allies und Retainers können im Spiel verloren gehen (Brand, Überfall); bezahlte Punkte soll der Spieler zurückholen oder ersetzen dürfen, ohne XP-Einsatz Gewonnenes bleibt temporär (V5 Grundregelwerk S. 179-184; [[Erfahrung und Verbesserung (XP)]]).
- **Clan-Bane-Variante Hecata (Decay, optional):** Flaw-Punkte in Haven, Retainer und Resources kommen zusätzlich = Bane Severity; Freikauf kostet doppelt (V5 Players Guide S. 57; Clan-Bane-Varianten (optional)).
- **Zweite Inquisition:** Dealer deckt Herde und Havens auf, wirkt nach 3 Wochen plus 1 je Portillon-Punkt (V5 Second Inquisition S. 19; SI-Antagonisten: Fixer, Faces und Techies (sozial, mental)). Compromised-Havens stehen oft auf Beobachtungslisten (Grundregelwerk S. 188).
- Haven-Wahl in Einsteigerchroniken und Beispiele für Schutzmaßnahmen: Crimson Gutter K2-VII: But for the Grace… (Finale gegen den Wight), Power Prey: Hintergrund, Charakterhinweise, Prolog (Touchstone-Szenen).

## 8. Loresheets mit Haven-Punkten (Auswahl)

Viele Loresheets vergeben Haven-Punkte oder verteilbare Punkte: Neillson Library (Haven 2 plus Library 2), Know the World (3-Punkte-Library-Haven), Chicago Folio "Safe Haven" (Khalid al-Rashid, 2 Punkte Postern oder Security System, V5 Chicago Folio S. 163), Regent der Tremere (3 Haven-Punkte), Ancestor Cult's Favor (6 frei verteilbare Punkte), Asylum Operator, Blood Sommelier u. a. Vollständige Listen: Lore Sheets (Loresheets) - Übersicht, Camarilla-Loresheets (Fatima, Savona, Pure Ventrue, Mithras, Pyramid, Ash), Gehenna War – Loresheets Beckett, Eternal Arena, Tegyrius, Chicago Folio: Loresheets und Rituale.

## Quellen
- V5 Grundregelwerk S. 188-189 (Haven, Merits und Flaws), S. 179-184 (Gewinnen und Verlieren), S. 197-199 (Koterie-Backgrounds), Domain-Abschnitt (Portillon gilt nicht für Havens), S. 218-219 (Sonnenlicht, Aufwachen), S. 274-282 (Rituale)
- V5 Players Guide S. 109-113 (Haven-Hinweise und neue Haven-Merits), S. 174-191 (Domänentypen und Domain-Merits)
- V5 Companion S. 40 (Old-World Hospitality); V5 Cults of the Blood Gods S. 99-100; V5 Forbidden Religions (Expert Security); V5 Chicago Folio S. 163; The Dying Fields S. 76

Stand: 2026-12-13 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Erfahrung und Verbesserung (XP)$kbn$, array['Regeln','V5']::text[], $kbn$Überlebende Charaktere verbessern sich durch Erfahrungspunkte (Experience Points, XP).

## XP-Vergabe

- **1 XP pro gespielter Session** plus **1 XP am Ende jeder Story**.
- In kurzen oder schnell wachsenden Chroniken kann der Storyteller stattdessen **2 XP pro Session** geben.
- Der ST darf verlangen, dass Verbesserungen durch Handlungen im Spiel plausibel werden (besonders bei Merits/Advantages).

## Kostentabelle (Trait Costs)

"Neue Stufe" = die Stufe, die man kaufen will.

- **Attribut erhöhen**: neue Stufe x 5
- **Skill erhöhen**: neue Stufe x 3
- **Neue Specialty**: 3
- **Clan-Discipline**: neue Stufe x 5
- **Andere Discipline (außerhalb des Clans)**: neue Stufe x 7
- **Caitiff-Discipline**: neue Stufe x 6
- **Blood-Sorcery-Ritual**: Ritualstufe x 3
- **Thin-Blood-Formel (Alchemy)**: Formelstufe x 3
- **Advantage (Merit/Background)**: 3 pro Punkt
- **Blood Potency**: neue Stufe x 10

Regeln:
- Stufen müssen der Reihe nach gekauft werden (kein Überspringen). Beispiel: Composure 2 auf 3 kostet 15 XP (3 x 5); danach Stufe 4 für 20 XP.
- Beispiel aus dem Regelteil: Resolve von 2 auf 3 = 15 XP (5 x 3).
- Willpower kann nicht direkt gekauft werden; es steigt über Composure/Resolve (Willenskraft (Willpower)).
- Specialties (3 XP je): bei den meisten Skills höchstens so viele wie Punkte im Skill; Craft darf mehr haben (Attribute und Fähigkeiten (Attributes and Skills)).
- Humanity steht nicht in der Kostentabelle; nur als seltene Ausnahme nach ST-Ermessen für außergewöhnlich menschliche Taten **10 x neuer Humanity-Wert** (V5 Grundregelwerk S. 235, siehe Menschlichkeit (Humanity), Stains, Remorse, Degeneration); Blood Potency siehe Blutpotenz (Blood Potency).

## Start-XP durch Alter ("Sea of Time")

Siehe Charaktererschaffung (Schritt für Schritt): Neonaten starten mit 15 XP, Ancillae mit 35 XP (plus Blood Potency 2, +2 Advantage-Punkte, +2 Flaw-Punkte, -1 Humanity); Childer/Fledglings ohne XP.

## Advantages gewinnen und verlieren

- Advantages und Flaws (vor allem Backgrounds) verändern sich im Spiel: Haven brennt, Ally wird verraten, Retainer erschossen.
- Grundregel: Was mit XP oder bei der Erschaffung bezahlt wurde, soll sich zurückholen oder ersetzen lassen. Was ohne XP-Einsatz gewonnen wird (z. B. ein paar gefügige Sterbliche als "Allies"), ist höchstens temporär (meist nur für die laufende Story), solange man es nicht mit XP festigt.
- Ein Bestial Failure kann einen Advantage-Punkt kosten (siehe Grundregeln und Proben (Storyteller System)).

## Offene Widersprüche / Auffälligkeiten

- Kostentabelle erscheint zweimal (S. 137 und S. 151) mit gleichen Werten; bei der PDF-Extraktion ist die Zuordnung der Zeilen auf S. 151 teils vermischt, aber S. 137 liefert die vollständige Tabelle.

## Quellen


Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Backgrounds (Hintergründe)$kbn$, array['Regeln','V5']::text[], $kbn$Äußere Advantages: Beziehungen, Besitz, Umstände. Backgrounds sind **diskret, nicht progressiv** (dieselbe Background kann mehrfach gekauft werden: z. B. Allies 1 = Nachbar, Allies 3 = Staranwalt). Spieler müssen erklären können, wie sie dazu kamen. Viele können als Coterie Backgrounds geteilt werden (Koterie-Erschaffung (Coterie Creation)). Neue Figuren werden in die Relationship Map eingetragen (Charaktererschaffung (Schritt für Schritt)). Kosten: Erschaffung 7 Advantage-Punkte (inkl. [[Merits und Flaws]]); XP 3 pro Punkt ([[Erfahrung und Verbesserung (XP)]]).

Thin-Bloods dürfen bei der Erschaffung **kein Bonding, Mawla, Retainers oder Status** kaufen (nur als geteiltes Koterie-Background).

## Mortal Templates (Vorlagen für Sterbliche)

- **Weak**: Attribute: zwei auf 2, Rest 1 · Skills: drei auf 2, fünf auf 1 · Advantages: keine
- **Average**: Attribute: zwei auf 3, drei auf 2, Rest 1 · Skills: drei auf 3, vier auf 2, fünf auf 1 · Advantages: bis 3 Punkte (max. 2 Punkte Flaws)
- **Gifted**: Attribute: einer auf 4, zwei auf 3, zwei auf 2, Rest 1 · Skills: zwei auf 4 (eine mit Specialty), vier auf 3, vier auf 2, vier auf 1 · Advantages: bis 10 Punkte (max. 4 Punkte Flaws)
- **Deadly**: Attribute: zwei auf 5, zwei auf 4, zwei auf 3, Rest 2 · Skills: einer auf 5, drei auf 4, fünf auf 3, sechs auf 2; drei Specialties · Advantages: bis 15 Punkte (keine Flaws)

## Allies / Enemies

Sterbliche, die dir helfen (Familie, Freunde, Organisation). Meist freiwillig, aber nicht immer verfügbar; ca. einmal pro Story im Spiel. Allies kennen i. d. R. dein Vampirsein nicht; Gefälligkeiten kosten Gegenleistung. **Enemies** sind das Flaw-Gegenstück. Bau mit **Mortal Templates**; **maximal 6 Punkte** pro Ally; Ally-/Enemy-Gruppen treten in Anzahl der Spielercharaktere auf.

- **Effectiveness (1-4):** 1 = Weak mortal; 2 = Average mortal oder Gruppe Weak (Nachbarschaftskinder, Kirchengruppe, NGO); 3 = Gifted mortal oder gefährliche Gruppe Average (Straßengang, Promi-Entourage, Gewerkschaft); 4 = Deadly mortal, Gifted mit Magie, oder bewaffnete Gruppe Gifted (Sicherheitsfirma, Anwaltsteam, Bratva).
- **Reliability (1-3):** 1 = erscheint in der Hälfte der Fälle; 2 = erscheint in 1-10 Stunden (W10); 3 = so schnell wie möglich.
- **Enemies** haben **2 Punkte weniger** als ihre Effectiveness (ein Gifted-Ally kostet 3, bringt als Enemy-Flaw 1 Punkt), alle gleiche Reliability: wann immer der ST es passend findet, mindestens einmal pro Story.

## Contacts

Menschliche Informanten mit Expertise (Dispatcher, Reporter, Gossip-Journalisten, Fixer). Bei Kauf oder im Spiel definieren; Relationship Map. Für andere Hilfe: Influence, Allies, Mawla.

- **1**: ein Contact, der etwas Billiges/Gängiges besorgen kann (Resources 1): Dealer, Autoverkäufer
- **2**: ein Contact mit nützlicher Leistung (Resources 2): Kleinwaffenhändler, Tierarzt
- **3**: ein Contact mit teurer/schwieriger Leistung (Resources 4): Sicherheitsexperte, Polizeileutnant

## Fame

Sterbliche kennen dich. Wirkung: **-1 Schwierigkeit pro Punkt** bei Social-Proben gegen Fans und bei vielen Jagdproben (je nach Predator Type); gelegentlich Fame statt eines Traits im Pool (Zugang zu exklusiven Orten). Nachteile: Beschattung schwer, Fans am Haven. Specialty Disguise empfohlen. Standard gilt Fame unter Sterblichen; für gleiche Kosten auch **unter Kindred** (z. B. Dracula, Elizabeth Bathory).

- **1**: Subkultur kennt und bewundert dich
- **2**: lokale Berühmtheit, von einer Mehrheit der Stadt erkannt
- **3**: meist landesweit bekannter Name
- **4**: jeder, der sich für Trends/dein Feld interessiert
- **5**: Massenpublikum national/global (Filmstar, Stadionband, Ex-Präsident)

- **Infamy** (Flaw): berüchtigt für etwas Schlimmes; mindestens steigt die Schwierigkeit der meisten Reaktionsproben um den Flaw-Wert; im schlimmsten Fall jagen Behörden dich.
- **Dark Secret** (Flaw): mildere Form; **einen Punkt weniger** als Infamy gleicher Stufe (die 1-Punkt-Infamy gibt 1 Punkt als Dark Secret). Beispiele: 2 Punkte = Cleaver oder serieller Masquerade-Brecher, aus einer anderen Stadt per Blood Hunt vertrieben, oder die Herrscher dieser Domain schwer beleidigt; 1 Punkt = große Schulden bei üblen Leuten oder allgemein unbeliebt, bzw. Partner/Familie mit Infamy 2.

## Influence

Einfluss in der Sterblichen-Welt (Reichtum, Amt, Erpressung, übernatürliche Manipulation); vor allem Polizei und Stadtverwaltung. Wirkt am stärksten in **einer Gruppe oder Region** (Organisiertes Verbrechen, Medien, Religion, Polizei, Stadtverwaltung, Stadtteil wie Brooklyn); **in der ganzen Stadt 1 Punkt weniger**; in einer anderen Stadt der Region weitere -1. Beispiel: Hollywood Powerful (4), ganz Los Angeles Entrenched (3), San Diego Influential (2), Chicago Well-Connected (1). ST kann Influence statt eines Traits einsetzen (besonders Social-Proben gegen kleine Bürokraten). Für Globalspiele kann man die Skala national/global umdefinieren.

- **1**: Name: Well-connected · Wirkung: respektvolles Gehör garantiert
- **2**: Name: Influential · Wirkung: Leute tun dir Gefallen
- **3**: Name: Entrenched · Wirkung: Machthaber zögern, dir zu widersprechen
- **4**: Name: Powerful · Wirkung: Funktionäre/Fußvolk gehorchen ohne Gegengrund
- **5**: Name: Dominant · Wirkung: Geringere erraten deine Wünsche und kommen zuvor

Flaws: **Despised** (2): eine Gruppe/Region will dich vereiteln; -2 Würfel, um neutrale Akteure zur Unterstützung zu überzeugen. **Disliked** (1): -1 Würfel auf Social-Pools mit jeder Gruppe der Stadt außer Contacts/Allies/loyalen Unterstützern.

## Haven

Optional. Ohne Punkte hat man ein kleines unsicheres Versteck (Selbstmördergrab, Motelzimmer, gemietetes Büro, zugeklebte Fenster); der ST kann besseres aus Resources/Status/Influence zugestehen (verschwindet mit diesen). **Basis-Haven** abstrahiert Größe, Sicherheit, Privatsphäre. Pro Punkt **+1 Schwierigkeit** bzw. **+1 Würfel** zum Widerstehen gegen Aufspüren/Eindringen/Überwachung; und **+1 Würfel pro Punkt** auf Wahrnehmung von Gefahr im Haven (inkl. Awakening-Würfe, S. 219).

- **Flaw 1**: **No Haven**: täglich Aufwand (mindestens eine Probe), neuen Ruheort zu finden
- **1**: kleines, aber sichereres/privateres Haven: Kellerwohnung, Gruft, Lagerraum
- **2**: gute Größe/Sicherheit/Privatsphäre: Einfamilienhaus, Reihenhaus, Wolfsgehege im Zoo, Abwasserstollen
- **3**: sehr groß/sicher/privat: Gelände außerhalb der Stadt, Bankgebäude, stillgelegter U-Bahnhof

**Haven Merits/Flaws** stackeln mit der Basis; als Koterie-Background teilbar (beste Möglichkeit für Ausbau). Am Seitenbild geprüft (V5 Grundregelwerk S. 188-189, 2026-12-12): Alle Haven-Merits sind mehrstufig und werden pro Punkt (•) gekauft, jeder Punkt wiederholt die Wirkung; die Flaws kosten Compromised ••, Creepy •, Haunted • (je Punkt). Wirkung "pro Punkt":

- **Compromised**: Typ: Flaw (2) · Wirkung: Haven wurde schon einmal überfallen; Eindringlinge/Spione +2 Würfel
- **Creepy**: Typ: Flaw (1) · Wirkung: wie Serienkillerhöhle; -2 Würfel auf Social-Proben, Gäste zu beruhigen/verführen
- **Haunted**: Typ: Flaw (1) · Wirkung: übernatürliche Erscheinung (Geist, Portal, Meteorit ...); mindestens -1 Würfel pro Flaw-Punkt in betroffenen Pools; kann Sicherheit aufheben
- **Hidden Armory**: Typ: Merit · Wirkung: pro Punkt eine Waffengruppe: Pistole + Langwaffe mit Munition, so sicher wie dein Ruheort
- **Cell**: Typ: Merit · Wirkung: verschlossener Platz für 2 Gefangene, Fluchtschwierigkeit 5; jeder weitere Punkt: doppelte Kapazität (max. 32, nur sehr große Havens) oder +1 Fluchtschwierigkeit; nicht in kleinen Havens
- **Watchmen**: Typ: Merit · Wirkung: pro Punkt vier Average-Wachen und ein Gifted-Boss
- **Laboratory**: Typ: Merit · Wirkung: pro Punkt +1 Würfel auf Wurf zu einer Science-/Technology-Specialty oder Alchemy (Fixatio); nicht in kleinen Havens
- **Library**: Typ: Merit · Wirkung: pro Punkt +1 Würfel auf Recherche zu einer Academics-/Investigation-/Occult-Specialty; kleine Havens max. 1 Punkt
- **Location**: Typ: Merit · Wirkung: exklusive Lage; +2 Würfel (oder +2 Schwierigkeit für Gegner) auf Chasse- oder Haven-Boni (eins wählen)
- **Luxury**: Typ: Merit · Wirkung: +2 Würfel auf Social-Proben mit sterblichen Gästen; ohne Resources 3 ist die Ausstattung illegal erworben
- **Postern**: Typ: Merit · Wirkung: Hinterausgang/Tunnel; pro Punkt +1 Würfel, Überwachung nahe dem Haven zu entgehen
- **Security System**: Typ: Merit · Wirkung: pro Punkt +1 Würfel gegen/zur Warnung bei unerlaubtem Eindringen
- **Surgery**: Typ: Merit · Wirkung: Feldchirurgie-Raum; +2 Würfel auf passende Proben im Haven (meist Medicine); nicht in kleinen Havens
- **Warding**: Typ: Merit · Wirkung: magischer Schutz; pro Punkt +1 Würfel gegen übernatürliches Scrying u. a.; ST kann Occult 3+ oder Blood Sorcery verlangen

## Herd

Gruppe von Vessels zum risikolosen Trinken (weniger loyal als Retainers). Bau aus Weak/Average Mortals. Man kann **die Herd-Stufe an Hunger pro Woche ohne Wurf stillen** (teilbar unter Vampiren); Überfütterung gefährdet die Herde (Stufe sinkt).

- **1**: 1-3 Vessels, zufällige Resonanz ohne Dyscrasia; einmal pro Monat Resonanz eines Opfers mit Manipulation + Insight (Schwierigkeit 4) ändern (Studenten, Musikschüler, Cleaver-Familie)
- **2**: 4-7 Vessels, die Hälfte teilt eine gewählte Resonanz
- **3**: 7-15 Vessels, zwei wöchentlich wählbare Resonanzen (Rugbyteam, Swingerszene, Nachtschicht)
- **4**: 16-30 Vessels, zwei Resonanzen pro Woche; Pflege/Vertuschung/Rekrutierung spielt eine Rolle (Kult, Bordell)
- **5**: 31-60 Vessels, drei Resonanzen pro Woche; Masquerade-Gefahr

Flaw **Obvious Predator** (2): Raubtier-Aura; -2 Würfel auf jagdbezogene Pools (außer rein körperlichem Stalken/Töten), -1 Würfel auf Social-Proben, Menschen zu beruhigen; keine Herd erlaubt.

## Loresheet

Kauf eines Advantages aus einer Loresheet bindet den Charakter in die Metaplot-Lore ein. Manche ("Descendant of ...") verlangen einen bestimmten Clan. Jede Stufe ist **eigenständig** zu kaufen (nicht kumulativ). Je Spieler eine Loresheet. Der ST entscheidet, welche zugelassen sind. Siehe Buch S. 382 (nicht Teil dieser Seite).

## Mask

Falsche Identität. **0 Punkte:** Frischer Vampir braucht keine Mask, oder eine einzelne Mask mit Ausweis, die Verkehrskontrolle besteht (nicht Background-Check). Flaws und Punkte:

- **Flaw 2**: **Known Blankbody**: Biometrie, Namen, Bekannte in mehreren Geheimdienstdatenbanken, als Terrorist markiert; Inquisitoren erkennen den Vampir
- **Flaw 1**: **Known Corpse**: Leute wissen, dass du kürzlich gestorben bist; Schock, auch bei Datenbankabfragen
- **1**: gute Fake-Identität (Kreditkarte, Konto, Geburtsurkunde ...), besteht Background-Check auf Landes-/Provinzebene
- **2**: besteht Background-Check der nationalen Polizei (FBI, Scotland Yard); falls früher Militär/Geheimdienst: klassifiziert

Bei Mask 2 jeweils für 1 Punkt: **Zeroed** (hochrangiger Jemand hat die echten Akten gelöscht; offiziell existiert man nicht) und **Cobbler** (kann Masks herstellen: 3 Tage pro Punkt, evtl. online sichtbar; beschaffen: 1 Tag pro Punkt gegen Gegenleistung).

## Mawla / Adversary

Ein oder mehrere Kindred, die dich beraten, informieren oder unterstützen (Mentor, Patron, Verbündeter); Plural "Mawali"; häufig der Sire (falls er dich nicht als Besitz behandelt). Mawla ist keine Kampftruppe: gibt Rat, spricht beim Prinzen/Baron für dich, warnt, bietet politische Rückendeckung; erwartet Gegenleistung; muss ein Mawla für dich eigene Ressourcen einsetzen, verliert man vermutlich einen oder mehr Punkte der Background. **Gruppen-Mawla** kosten einen Punkt mehr als ein einzelner Kindred der Stufe (Elder-Ältestenzirkel = 3-Punkte-Gruppe). Beim Kauf auf die Relationship Map. **Minor Boons** (Buch S. 315) können nur bei der Erschaffung zu halben Kosten (aufgerundet) erworben werden.

**Adversary** (Flaw-Gegenstück): Kindred, die dir (oder deinem Sire/Mentor) schaden wollen. ST nutzt Status oder ein konkretes Trait des Gegners (nicht die Punkte) für Pools.

- **1**: Neonate
- **2**: Ancilla
- **3**: Elder
- **4**: Primogen oder Anarchen-Revolutionary-Council-Mitglied
- **5**: Prinz oder Baron

## Resources

Vermögen und Einkommen (nicht zwangsläufig liquid; Verkauf dauert Wochen/Monate). Quelle muss genannt werden; sie kann versiegen oder gestohlen werden. Nach den Sperrungen von Kindred-Konten durch die Zweite Inquisition horten Vampire häufiger Bargeld, Gold, Kunst, Drogen, Waffen, Sklaven.

- **Flaw 1**: **Destitute**: kein Geld, kein Zuhause
- **1**: Portfolio Proletariat: von Lohn zu Lohn; Wohnung, Auto, Campingausrüstung
- **2**: Middle Class: nette Wohnung/kleines Haus, mehrere Autos, hochwertige Ausrüstung
- **3**: Rich: tolle Wohnung/Haus, Luxusgüter, Ausrüstung für mehrere
- **4**: Wealthy: Villa, Helikopter/Privatjet, spezialisierte High-End-Ausrüstung
- **5**: Ultra Rich: viele Villen, "alles, was Geld kaufen kann"

## Retainers

Loyale Diener/Assistenten (Ghule, Dominierte, von Presence Überwältigte). Muss kontrolliert werden (Gehalt, Vitae, Mesmerismus); können dich verraten, wenn die Belohnung das Risiko aufwiegt oder du sie schlecht behandelst. Retainers sind Figuren, keine Marionetten. Ghule: Buch S. 234.

- **Flaw 1**: **Stalkers**: du ziehst zu verliebte Personen an (z. B. ein früherer Retainer mit Erinnerung); wird einer beseitigt, kommt ein neuer
- **1**: Underwhelming retainer (Kind, Krimineller, Horror-Nerd), ohne Blood Bond; Weak mortal
- **2**: Ghul, Hausdiener, menschlicher Liebhaber, dominierter Thrall; Average mortal oder Ghul ohne Advantages
- **3**: kompetent, handelt eigenständig; Ghul mit Gifted-Werten plus übernatürlichen Fähigkeiten

## Status

Ruf und Stand in einer **lokalen Kindred-Gemeinschaft** (Camarilla oder Anarchen). Camarilla-Status stammt oft vom Sire und der Blutlinie; Anarchen-Status von Beiträgen, praktisch oft von Nähe zu Baron/Herrscher. **Status einer Sekte zählt nicht in der anderen**; in einer anderen Stadt **-1 Punkt** (Influential in Cartagena = Respected in Buenos Aires). ST kann Status zu einem Social-Trait addieren oder ihn ersetzen (andere Vampire bemerken, wenn man nur mit Status "auftritt" statt Etiquette zu nutzen). **Caitiff** beginnen mit dem Flaw Suspect und dürfen bei der Erschaffung keinen positiven Status kaufen.

- **Flaw 2**: **Shunned**: von der Sekte verhasst, aktiv bekämpft
- **Flaw 1**: **Suspect**: nicht gut angesehen; -2 Würfel auf alle Social-Proben mit der betroffenen Fraktion bis zur Wiedergutmachung
- **1**: Known: eingeführter, willkommener Neonate
- **2**: Respected: Verantwortung, durchschnittlicher Ancilla
- **3**: Influential: Autorität über einen Teil der Gruppe, durchschnittlicher Elder
- **4**: Powerful: Amt wie Sheriff, Harpy, Scourge
- **5**: Luminary: am Tisch der Macht, Primogen

Hinweise zu Gruppen: Camarilla, Anarchen, Kindred-Gesellschaft.

## Offene Widersprüche / Auffälligkeiten

- **Haven-Merit-Punktwerte:** geklärt am Seitenbild (2026-12-12): jeder Punkt wiederholt die Wirkung; Obergrenzen nur wo im Eintrag genannt (Cell max. 32 Gefangene, Library in kleinen Havens max. 1).
- **Mawla-Verlust:** Der Text sagt nur, dass ein Mawla, der sich für dich einsetzen muss, "wahrscheinlich einen oder mehr Punkte" der Background verliert (Zorn des Mawla); Zahl nicht festgelegt.
- Beim **Dark Secret** gibt der Auszug zwei Flaw-Stufen (2 und 1 Punkt) mit unterbrochenem Satzaufbau; Zuordnung aus Kontext.

## Quellen


Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Merits und Flaws$kbn$, array['Regeln','V5']::text[], $kbn$Advantages sind Merits, [[Backgrounds (Hintergründe)]] und Loresheets (S. 382, nicht Teil dieser Seite); die Gegenstücke sind **Flaws**. Merits beschreiben **innere** Gaben und bleiben im Spielverlauf relativ konstant. Punkte: meist 1-5. Kein Malus für 0 Punkte. Selten gewürfelt (z. B. Intelligence + Linguistics für Papyrus, Subterfuge + Contacts für Gerüchte).

Erschaffung: **7 Punkte Advantages** und **mindestens 2 Punkte Flaws** (zusätzlich zu Predator-Type-Flaws; siehe Charaktererschaffung (Schritt für Schritt), Predator Types (Jagdstile)). Advantages sollen zum Vampirdasein passen (ein Pfarrer als Ally muss das Vampirsein nicht kennen, aber du zahlst dafür). ST kann Advantages einschränken oder bestimmte Backgrounds verpflichtend machen. Steigerung: 3 XP pro Punkt ([[Erfahrung und Verbesserung (XP)]]).

Notation: **(n)** = Punktwert; **Flaw** = bringt Punkte ein. Die Punktsymbole im Textauszug sind teils beschädigt; Werte wurden aus Reihenfolge und Kontext abgeleitet (unsichere Werte markiert).

## Gewinnen und Verlieren

Advantages können im Spiel verlorengehen oder entstehen. Grundregel: Was mit XP oder bei der Erschaffung bezahlt wurde, soll wiederbeschaffbar sein; was ohne XP-Einsatz gewonnen wurde, ist höchstens temporär. Details in [[Erfahrung und Verbesserung (XP)]].

## Merits und Flaws (Mensch/Vampir)

### Linguistics

Jeder Charakter spricht seine Muttersprache und die dominante Sprache der Chronik flüssig. **Jeder Punkt Linguistics** = eine zusätzliche Sprache (Sprechen, Schreiben, Lesen). Sprachwandel über Jahrhunderte wird ignoriert (Anglo-Saxon = Englisch); sehr alte Dokumente oder Dialekte können Academics/Occult erschweren.
- Flaw **Illiterate** (2): kann nicht lesen/schreiben; Academics und Science max. 1, keine Specialty mit modernem Wissen.

### Looks

Wirkt nur bei Sichtbarkeit; der ST bestimmt je Konflikt/Pool, ob es zählt.

- **Flaw 2**: Name: Repulsive · Wirkung: -2 Würfel auf relevante Social-Pools
- **Flaw 1**: Name: Ugly · Wirkung: -1 Würfel auf relevante Social-Pools
- **2**: Name: Beautiful · Wirkung: +1 Würfel auf passende Social-Pools
- **4**: Name: Stunning · Wirkung: +2 Würfel auf passende Social-Pools

Nosferatu zählen automatisch als Repulsive und können Looks nie steigern (siehe Clans - Übersicht (V5)).

### Substance Use (Sucht)

Sucht nach einer Substanz außer Blut; Betroffene suchen Blut mit dieser Substanz (trinken von Konsumenten). Sucht nach einer bestimmten Blutsorte oder Verweigerung bestimmter Blutsorte zählt als Prey Exclusion. Substanz angeben; Effekte konsumierten Blutes: Buch S. 310.
- Flaw **Hopeless Addiction** (2): -2 Würfel auf alle Pools, wenn der letzte Wirt nicht auf deiner Droge war (außer für Handlungen, die sofort Stoff beschaffen).
- Flaw **Addiction** (1): -1 Würfel unter gleichen Bedingungen.
- Merit **High-Functioning Addict** (1): +1 Würfel auf eine Pool-Kategorie (bei Wahl der Substanz festlegen), wenn der letzte Wirt auf deiner Droge war.

### Archaic (nur Ancillae oder älter)

- Flaw **Archaic** (2): keine Computer/Handys; Technology dauerhaft 0; ggf. -1 auf sehr moderne Technik.
- Flaw **Living in the Past** (1): veraltete Überzeugungen (z. B. "Das Wort des Papstes ist Gesetz"); -1 Würfel auf Social-Pools zu solchen Themen außer bei Gleichalten und Älteren. Diese Moral hält Humanity, wirkt aber oft abstoßend.

### Bonding (Blood Bond, siehe Buch S. 233)

Kombinierbar (z. B. Bond Junkie mit Short Bond).

- **Bondslave**: Typ: Flaw · Wert: 2 · Wirkung: Bindung schon nach einem Schluck (nicht drei); beginnt als Thrall des Sires (oder ST begründet Bruch, z. B. Sire gepfählt/seit 6 Monaten in anderer Stadt)
- **Bond Junkie**: Typ: Flaw · Wert: 1 · Wirkung: -1 Würfel auf Pools, gegen ein Blood Bond zu handeln
- **Long Bond**: Typ: Flaw · Wert: 1 · Wirkung: Bond-Stärke sinkt langsamer: -1 pro drei Monate ohne Auffrischung
- **Bond Resistance**: Typ: Merit · Wert: 1 pro Stufe (max. 3) · Wirkung: +1 Würfel pro Stufe zum Widerstehen eines Blood Bonds
- **Short Bond**: Typ: Merit · Wert: 2 · Wirkung: Bond-Stärke sinkt schneller: -2 pro Monat (Voll- und Neumond) ohne Auffrischung
- **Unbondable**: Typ: Merit · Wert: 5 · Wirkung: Kann nicht Blood-Bound werden (Vitae verkaufbar an Alchemisten)

### Feeding (Fütterung)

Mehrere Merits und Flaws; man kann einzelne haben, ohne die anderen.

- **Vegan**: Typ: Flaw · Wert: 2 · Wirkung: nur Tierblut; menschliches Blut nur gegen 2 Willpower; **Ventrue dürfen nicht**
- **Organovore**: Typ: Flaw · Wert: 2 · Wirkung: Hunger nur durch menschliches Fleisch/Organe zu stillen (Herz liefert allein Resonance, falls überhaupt)
- **Methuselah's Thirst**: Typ: Flaw · Wert: 1 · Wirkung: Hunger nur durch übernatürliches Blut vollständig stillbar; sonst Hunger mindestens 1 (höher je nach Blood Potency, S. 215); (Thin-Blood-Alchemisten können helfen)
- **Prey Exclusion**: Typ: Flaw · Wert: 1 · Wirkung: verweigerte Beuteklasse (Drogenkonsumenten, Frauen, Kinder, Polizisten, Unschuldige, Minderheit ...); Verstoß = Stains wie bei Tenet-Bruch; Zeuge anderer Kindred, die sie jagen, ohne einzugreifen, kann nach ST-Ermessen Stains geben; Ventrue mit diesem Flaw haben zusätzliche Einschränkung ("sehr schmale Auswahl")
- **Bloodhound**: Typ: Merit · Wert: 1 · Wirkung: Resonanz eines Menschen riechen ohne zu schmecken; Resolve + Awareness, Schwierigkeit 3 (höher bei Parfüm/Distanz, niedriger bei Nähe)
- **Iron Gullet**: Typ: Merit · Wert: 3 · Wirkung: kann kaltes, ranziges Blut und Plasma trinken (ohne Resonanz); **Ventrue dürfen nicht**

### Mythic Merits and Flaws

Besonderheiten bestimmter Blutlinien oder psychosomatische Störungen.

- **Stake Bait**: Typ: Flaw · Wert: 2 · Wirkung: Pflock ins Herz bedeutet Final Death statt Torpor
- **Folkloric Bane**: Typ: Flaw · Wert: 1 · Wirkung: Aggravated Damage durch ein Folklore-Bane: UV-Licht (wie Sonne), Silber (Waffenschaden; Berührung einer Silbermünze = 1 Aggravated), Weihwasser (wie Feuer)
- **Folkloric Block**: Typ: Flaw · Wert: 1 je Block · Wirkung: Abschreckung: wegschrumpfen oder 1 Willpower zum Durchbrechen: Heilige Symbole (auch ohne True Faith), fließendes Wasser überqueren, uneingeladene Schwelle, weißes Tier, Knoblauch, wilde Rosen, verschüttete ungezählte Samen
- **Stigmata**: Typ: Flaw · Wert: 1 · Wirkung: Blutungen an Händen/Füßen/Stirn ab Hunger 4; Aufsehen, Spuren, mögliche Malus
- **Eat Food**: Typ: Merit · Wert: 2 · Wirkung: kann Nahrung ohne Mühe essen, evtl. genießen; kein Nährwert; muss vor dem Tagesschlaf wieder ausgeschieden werden

## Thin-Blood Merits und Flaws

Nur für Thin-Bloods. **Kein Punktwert**: jeder Flaw gleicht einen Merit aus (bei der Erschaffung 1-3 Merits und ebenso viele Flaws); zählen nicht auf die Obergrenze von Advantages/Flaws. Hinweis: Thin-Blood-Alchemie ([[Disziplinen – Übersicht und Allgemeine Regeln]]).

### Thin-Blood Flaws

- **Baby Teeth**: keine nutzbaren Fangzähne: Opfer aufschneiden oder Spritze
- **Bestial Temper**: Bestie wie ein Vollvampir; Frenzy-Proben nach normalen Regeln
- **Branded by the Camarilla**: Brandmal zur Kennzeichnung (in manchen Städten werden Thin-Bloods sonst gejagt); kann mit Camarilla Contact kombiniert werden
- **Clan Curse**: Rest des Sire-Fluchs: ein Clan-Bane mit Bane Severity 1; Brujah-/Gangrel-Bane nur mit Bestial Temper; Tremere-Bane nur mit Catenating Blood
- **Dead Flesh**: ständige Verwesung (grünlich, Geruch); Mediziner erkennen dich als tot; -1 Würfel bei persönlichen Social-Proben mit Sterblichen; nicht kombinierbar mit Lifelike
- **Mortal Frailty**: kann sich nicht per Rouse Check heilen, nur wie Sterblicher; nicht kombinierbar mit Vampiric Resilience
- **Shunned by the Anarchs**: Anarchen kennen und meiden dich; kein Anarch Comrades
- **Vitae Dependency**: ohne wöchentlich genug Vampirblut zum Stillen von 1 Hunger verliert man Disciplines (inkl. Alchemie), bis man wieder Vampirblut getrunken hat

### Thin-Blood Merits

- **Anarch Comrades**: befreundete Anarch-Koterie wirkt wie 1-Punkt-Anarch-Mawla, solange du der Linie folgst
- **Camarilla Contact**: Rekrutierer verspricht Aufnahme gegen Spitzeldienste; wie ein schlecht behandelndes 1-Punkt-Camarilla-Mawla
- **Catenating Blood**: kann Blood Bonds erzeugen und Embrace durchführen; Geschaffene sind Thin-Bloods
- **Day Drinker**: Sonnenlicht halbiert den Health-Tracker (aufgerundet) und entfernt Disciplines/Health-Vorteile; kein sonstiger Schaden; Hunger und Schlafbedarf bleiben
- **Discipline Affinity**: ein Punkt in einer gewählten Discipline; weiter steigerbar wie außerhalb des Clans; Resonanz-Disciplin-Bonus gilt nicht für sie
- **Lifelike**: Herzschlag, Essen, Sex wie Sterblicher; nur fortgeschrittene Untersuchung erkennt etwas (bei Nacht)
- **Thin-Blood Alchemist**: 1 Punkt und 1 Formel in Thin-Blood Alchemy (Formeln S. 282); mehr per XP
- **Vampiric Resilience**: erleidet Schaden wie normaler Vampir (Stich/Schnitt = Superficial)

## Siehe auch

[[Backgrounds (Hintergründe)]] (Allies, Contacts, Fame, Haven, Herd, Mask, Mawla, Resources, Retainers, Status und deren Flaws), Koterie-Erschaffung (Coterie Creation).

## Offene Widersprüche / Auffälligkeiten

- Punktwerte im Auszug beschädigt (Symbol "�"): abgeleitet aus der Anzahl der Zeichen und Kontext. Insbesondere **Unbondable (5)** und **Stunning (4)** sind aus der Zeichenanzahl rekonstruiert.
- Eat Food ist unter "Mythic Merits and Flaws" gelistet, steht aber nach Stigmata mit Wert 2 (zwei Punktzeichen).
- Methuselah's Thirst verweist auf S. 215 (Blood Potency); dort liegt die Hunger-Untergrenze nach Blood Potency (nicht in dieser Seite behandelt, siehe Blutpotenz (Blood Potency)).

## Forbidden Religions (Ergänzung 2026-12-12)
- Optionale Merits/Flaws aus Forbidden Religions (Semblance of the Methuselah, Penitence, Unholy Will, Zealotry, Disease Vector, Plaguebringer, Cold Dead Hunger, Pack Diablerie): Forbidden Religions – Optionale Merits, Flaws und Loresheets.

## Quellen


Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Backgrounds, Haven-Merits und Boons (Players Guide)$kbn$, array['Regeln','V5']::text[], $kbn$Erweiterte Hinweise zu [[Backgrounds (Hintergründe)]] aus V5 Players Guide (Vampire: The Masquerade Players Guide), S. 109-118. Standalone-Flaws dürfen **ohne Merit-Punkte** im selben Background genommen werden und sind später per XP in Merits umwandelbar [V5 Players Guide S. 109].

## Hinweise je Background
- **Allies/Enemies:** Allies sind nie Vampire; Enemies sind Sterbliche oder Ghule [V5 Players Guide S. 110].
- **Fame/Infamy:** Fame sterblich (Inquisition, Erpressung) oder unter Kindred; schützt auch (Paparazzi) [V5 Players Guide S. 110].
- **Haven:** Wer nur Haven-Flaws nimmt, hat trotzdem einen Unterschlupf; nur **No Haven** lässt ihn weg [V5 Players Guide S. 111-112].
- **Herd:** kann je Jagdtyp unnütz sein (Blood Leech); in Kriegsgebieten oder bei Nomaden eingeschränkt [V5 Players Guide S. 113].
- **Influence:** Clans haben Affinitäten; Despised und Disliked verschärfen Domänen-Konflikte [V5 Players Guide S. 113-114].
- **Loresheets/Bloodline:** **Bloodline** ist ein eigener Background: eine Blutlinien-Loresheet zusätzlich zu einer normalen Loresheet; nur eine Bloodline; die meisten Hecata haben eine [V5 Players Guide S. 114].
- **Mask:** u. a. Zeroed und Cobbler (Masken für andere gegen Bezahlung), Flaws Known Blankbody und Known Corpse [V5 Players Guide S. 114-115].
- **Mawla, Adversary, Boons und Debts:** Minor Boons kosten halb (aufgerundet) so viel wie die entsprechende Merit-Stufe; Life Boons nur mit ST-Zustimmung (+3 Punkte); Debts geben als Flaw weniger Punkte; Boons und Debts nicht per XP kaufbar [V5 Players Guide S. 115-116].
- **Resources:** Stufe 4+ mit Vorsicht vergeben [V5 Players Guide S. 116]. **Retainers:** benannte Einzelpersonen [V5 Players Guide S. 116-117]. **Stalkers:** gemeinsam gestalten, Veils and Lines klären [V5 Players Guide S. 117].
- **Status:** meist nicht sektenübergreifend; kann auf Tempel oder Chantry beschränkt sein [V5 Players Guide S. 117].
- **City Secrets** (•, höchstens dreimal, je anderes Geheimnis): Wissen über die Machtstruktur der Stadt; Schutz durch Mitwisserschaft [V5 Players Guide S. 118].

## Neue Haven-Merits [V5 Players Guide S. 112-113]
- **Business Establishment** (•• oder •••): Haven vermietet an Geschäft; Einkommen wie Resources; -1 auf Privatsphäre und Sicherheit des Havens; +2 Würfel auf Pools zu Geschäft und Preparedness; geht der Haven verloren, fällt die Einkommensquelle weg; stapelt nicht mit Resources.
- **Furcus** (• bis •••): Haven über Erdader oder Schleierriss; pro Punkt +1 Würfel auf Rituale oder Zeremonien (bei Erwerb wählen).
- **Machine Shop** (•+): pro Punkt +1 Würfel auf Craft und Bau- oder Reparaturproben; 3 Punkte erlauben Verbrennungsofen, in großen Havens Autopresse.
- **Haven-Flaw Shared** (• oder ••): andere Kindred haben Zugang (• Mitbewohner oder Zwischenquartier, •• Landlord mit Eintrittsrecht).

## Siehe auch
Neue Merits und Flaws (Players Guide), Koterie-Erschaffung (Coterie Creation)

## Quellen
- V5 Players Guide S. 109-118

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$)
) as v(title, tags, body)
where not exists (select 1 from public.wiki_pages p where p.category_id = cat.id and p.title = v.title);
