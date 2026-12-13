-- Kiel by Night · Wiki: V5-Regelseiten thematisch neu geordnet (v1.29.1)
-- Ersetzt die Seiten aus 20261213120100_wiki_regeln_xp_haven_v1_29 und enthält die Disziplinen-Seiten (die Datei
-- 20261213120000_wiki_disziplinen_v1_29 entfällt, sie wurde nie eingespielt).
-- Thematisch statt nach Buch: Kräfte, Rituale, Zeremonien und Formeln aus allen Büchern stehen bei ihrer Disziplin, die Quelle (Buch, Seite) im Eintrag.
-- Kategorien "Disziplinen" und "Regeln". Es werden nur Seiten ohne Ersteller (aus den Migrationen v1.29) mit diesen Titeln ersetzt;
-- von Spielern angelegte Seiten bleiben unberührt. Erneutes Einspielen setzt die Seiten auf diesen Stand zurück.
-- Quelle: Brain des Storytellers (nur offizielle V5-Bücher), Stand 13.12.2026, Status Entwurf.

insert into public.wiki_categories (name, sort, st_only)
select 'Disziplinen', 5, false where not exists (select 1 from public.wiki_categories where name = 'Disziplinen');
insert into public.wiki_categories (name, sort, st_only)
select 'Regeln', 6, false where not exists (select 1 from public.wiki_categories where name = 'Regeln');

delete from public.wiki_pages
where created_by is null
  and category_id in (select id from public.wiki_categories where name in ('Disziplinen', 'Regeln'))
  and title in (
    $kbn$Animalism$kbn$,
    $kbn$Auspex$kbn$,
    $kbn$Backgrounds (Hintergründe)$kbn$,
    $kbn$Backgrounds, Haven-Merits und Boons (Players Guide)$kbn$,
    $kbn$Blood Sorcery (Blutmagie)$kbn$,
    $kbn$Blood Sorcery: Rituale$kbn$,
    $kbn$Blood-Sorcery-Rituale (Wards, Warding Circles, alle Rituale nach Stufe)$kbn$,
    $kbn$Blood-Stained Love: neue Disziplinkräfte und Ritual$kbn$,
    $kbn$Celerity$kbn$,
    $kbn$Clan Hecata: Regeln aus Cults of the Blood Gods$kbn$,
    $kbn$Disziplinen aller Clans (Hub und Zuordnung)$kbn$,
    $kbn$Disziplinen – Übersicht und Allgemeine Regeln$kbn$,
    $kbn$Disziplinen: Übersicht, Clans und Regeln$kbn$,
    $kbn$Dominate$kbn$,
    $kbn$Erfahrung und Verbesserung (XP)$kbn$,
    $kbn$Fortitude$kbn$,
    $kbn$Gehenna War Kap. 2 – Kräfte, Rituale, Zeremonien, Formeln$kbn$,
    $kbn$Haven: alle Regeln$kbn$,
    $kbn$Haven: alle Regeln (Gesamtüberblick)$kbn$,
    $kbn$Hecata-Regeln und Oblivion-Kräfte (Cults of the Blood Gods, Kap. 6)$kbn$,
    $kbn$Merits und Flaws$kbn$,
    $kbn$Neue Disziplin-Kräfte aus dem Companion$kbn$,
    $kbn$Obfuscate$kbn$,
    $kbn$Oblivion$kbn$,
    $kbn$Oblivion (Disziplin, V5 Players Guide)$kbn$,
    $kbn$Oblivion-Zeremonien (V5 Players Guide)$kbn$,
    $kbn$Oblivion: Zeremonien$kbn$,
    $kbn$Players Guide: neue Blood-Sorcery-Kräfte, Rituale und Thin-Blood-Formeln$kbn$,
    $kbn$Players Guide: neue Disziplinkräfte (ohne Oblivion)$kbn$,
    $kbn$Potence$kbn$,
    $kbn$Presence$kbn$,
    $kbn$Protean$kbn$,
    $kbn$Sabbat: Disziplinkräfte, Rituale, Zeremonien und Thin-Blood-Alchemie$kbn$,
    $kbn$Thin-Blood Alchemy (Dünnblut-Alchemie)$kbn$,
    $kbn$XP-Vergabe, Steigerung und Erwerb neuer Vorteile (Gesamtüberblick)$kbn$,
    $kbn$XP-Vergabe, Steigerung und neue Vorteile$kbn$
  );

insert into public.wiki_pages (category_id, title, tags, body, created_by, updated_by)
select c.id, v.title, v.tags, v.body, null, null
from (values
  ($kbn$Disziplinen$kbn$, $kbn$Disziplinen: Übersicht, Clans und Regeln$kbn$, array['Disziplinen','V5']::text[], $kbn$Disciplines sind die Blut-Gaben der Kindred. Sie werden wie andere Traits in Punkten (Dots) von 1 bis 5 bewertet. Jede Disziplin hat pro Stufe mehrere Mächte (Powers); ein Dot schaltet genau eine Power frei.

## Einzelseiten

- **[[Animalism]]**: Typ: Mental · Masquerade-Gefahr: niedrig bis mittel · Resonanz: Tierblut (am besten wild)
- **[[Auspex]]**: Typ: Mental · Masquerade-Gefahr: niedrig · Resonanz: Phlegmatic
- **[[Celerity]]**: Typ: Physisch · Masquerade-Gefahr: mittel bis hoch · Resonanz: Choleric
- **[[Dominate]]**: Typ: Mental · Masquerade-Gefahr: niedrig · Resonanz: Phlegmatic
- **[[Fortitude]]**: Typ: Physisch · Masquerade-Gefahr: mittel · Resonanz: Melancholic
- **[[Obfuscate]]**: Typ: Mental · Masquerade-Gefahr: niedrig · Resonanz: Melancholic
- **[[Potence]]**: Typ: Physisch · Masquerade-Gefahr: mittel bis hoch · Resonanz: Choleric
- **[[Presence]]**: Typ: Mental · Masquerade-Gefahr: niedrig bis mittel · Resonanz: Sanguine
- **[[Protean]]**: Typ: Physisch · Masquerade-Gefahr: hoch · Resonanz: Tierblut, bes. passend zur Tiergestalt

Weitere Disziplinen des Grundregelwerks: [[Blood Sorcery (Blutmagie)]] (ab S. 271, Rituale: [[Blood Sorcery: Rituale]]) und [[Thin-Blood Alchemy (Dünnblut-Alchemie)]] (ab S. 282); sie werden auf eigenen Seiten behandelt. Oblivion kommt im Textauszug nicht vor (keine Treffer).

## Allgemeine Regeln (S. 243-244)

### Lernen
- Dots in einer Disziplin gibt es bei der Charaktererschaffung oder später für Erfahrungspunkte (XP).
- Für XP-Ausgaben muss der Charakter in der Regel die passende Resonanz (Resonance) getrunken haben (siehe Blutpotenz (Blood Potency) / Resonanz-Regeln im Buch, S. 226).
- Eine komplett neue Disziplin, die nicht zu den Clan-Disziplinen gehört, setzt außerdem voraus, dass der Charakter das Blut einer Person gekostet hat, die diese Disziplin besitzt.
- Charaktererschaffung: zwei der drei Clan-Disziplinen wählen, 2 Dots in der einen, 1 Dot in der anderen. Caitiff wählen zwei beliebige Disziplinen (2 + 1 Dots). Thin-bloods nutzen stattdessen Thin-Blood Alchemy.

### Mächte wählen
- Bei jedem neuen Dot wählt man eine Power aus der neuen Stufe oder einer niedrigeren Stufe.
- Normalerweise gilt: Anzahl der Dots = Anzahl der Powers in einer Disziplin, nicht mehr, nicht weniger.
- Beispiel (Buch): Fortitude 2 Dots = z. B. Resilience + Unswayable Mind, bei Dot 3 dann Toughness oder eine Stufe-3-Power.
- Amalgam-Powers (siehe unten) kann man nur wählen, wenn die Voraussetzung (Dots in der Zweitdisziplin) erfüllt ist.

### Benutzen
- Falls nicht anders angegeben, aktiviert ein Vampir eine Discipline jederzeit; das kostet kaum Zeit und keine auffällige Handlung.
- Powers wirken normalerweise nicht rückwirkend: Sie reagieren auf Handlungen gegen den Nutzer, unterbrechen sie aber nicht.
- Pro Runde kann ein Vampir **eine** Discipline-Power aktivieren; beliebig viele Powers können gleichzeitig aktiv sein.
- **Blood-Potency-Bonus:** Zum Würfelpool, um Disciplines zu nutzen **oder zu widerstehen**, kommen Würfel in Höhe von halber Blood Potency (abgerundet) hinzu (siehe Blutpotenz (Blood Potency)).
- Allgemeine Regeln einer einzelnen Disziplin stehen im jeweiligen Abschnitt "Characteristics".

### Kosten (Rouse Check)
- Die meisten aktiv eingesetzten Powers kosten einen **Rouse Check** (siehe Rouse Check (Blut wecken), Hunger (Hungerwürfel, Messy Critical, Bestial Failure)); passive Effekte und viele Stufe-1-Powers sind kostenlos ("Free").
- Einige Powers kosten zwei Rouse Checks (z. B. Animal Dominion, Possession, Flesh of Marble, Earthshock, Majesty).
- Bei Amalgam-/Erweiterungs-Powers steht oft "wie die verstärkte Power" oder "zusätzlich zu den Kosten der verstärkten Power".
- Würfelpool-Regeln (Pool, Schwierigkeit, Wettstreit/Contest): siehe Grundregeln und Proben (Storyteller System).

### Amalgam-Powers
- Einige seltene Powers brauchen Dots in **zwei** Disziplinen; der Charakter muss die genannten Dots in der anderen Disziplin besitzen.
- Für Typ und sonstige Klassifizierung zählen sie als Teil **beider** Disziplinen.
- Im Buch stehen sie unter einer der beiden Disziplinen (der in der Tabelle genannten); die Voraussetzung steht jeweils dabei ("Amalgam: Disziplin Stufe").

- **Unliving Hive**: In Disziplin (Stufe): [[Animalism]] 3 · Voraussetzung (Zweitdisziplin): Obfuscate 2
- **Possession**: In Disziplin (Stufe): [[Auspex]] 5 · Voraussetzung (Zweitdisziplin): Dominate 3
- **Unerring Aim**: In Disziplin (Stufe): [[Celerity]] 4 · Voraussetzung (Zweitdisziplin): Auspex 2
- **Dementation**: In Disziplin (Stufe): [[Dominate]] 2 · Voraussetzung (Zweitdisziplin): Obfuscate 2
- **Enduring Beasts**: In Disziplin (Stufe): [[Fortitude]] 2 · Voraussetzung (Zweitdisziplin): Animalism 1
- **Conceal**: In Disziplin (Stufe): [[Obfuscate]] 4 · Voraussetzung (Zweitdisziplin): Auspex 3
- **Spark of Rage**: In Disziplin (Stufe): [[Potence]] 3 · Voraussetzung (Zweitdisziplin): Presence 3
- **Irresistible Voice**: In Disziplin (Stufe): [[Presence]] 4 · Voraussetzung (Zweitdisziplin): Dominate 1

Ähnlich, aber keine Amalgame: **Prerequisite**-Powers verlangen eine bestimmte Power derselben Disziplin: Vanish (Cloak of Shadows), Impostor's Guise (Mask of a Thousand Faces), Metamorphosis (Shapechange).

## Allgemeine Regeln bei bestimmten Zuständen
- **Frenzy:** Im Frenzy können nur physische Disciplines genutzt werden (Celerity, Fortitude, Potence); mentale (z. B. Dominate, Presence) werden mit +3 Würfeln im Widerstandspool abgewehrt (S. 220; Detail im Frenzy-Kapitel).
- **Dominate und Generation:** Ein Vampir niedrigerer (stärkerer) Generation kann Dominate höherer Generation durch 1 Willpower komplett negieren (siehe [[Dominate]]).

## Clans und Disziplinen (Charaktererschaffung, S. 152)

Jeder Clan hat drei Clan-Disciplines.

- **Brujah**: Celerity, Potence, Presence
- **Gangrel**: Animalism, Fortitude, Protean
- **Malkavian**: Auspex, Dominate, Obfuscate
- **Nosferatu**: Animalism, Obfuscate, Potence
- **Toreador**: Auspex, Celerity, Presence
- **Tremere**: Auspex, Dominate, Blood Sorcery
- **Ventrue**: Dominate, Fortitude, Presence
- **Caitiff**: keine (freie Wahl bei Erschaffung)
- **Thin-blooded**: Thin-Blood Alchemy statt Disciplines

Im Textauszug der Charakter-Tabelle sind nur diese sieben Clans plus Caitiff/Thin-Blood aufgeführt. Clans wie Banu Haqim, Lasombra usw. werden in den Disziplinentexten erwähnt (z. B. Banu Haqim bei Silence of Death), ihre Clan-Disziplinen stehen aber nicht in der hier gelesenen Tabelle (siehe Clans - Übersicht (V5)).

## Rückwärtstabelle: Disziplin zu Clans (aus der Tabelle oben)

- **Animalism**: Gangrel, Nosferatu
- **Auspex**: Malkavian, Toreador, Tremere
- **Blood Sorcery**: Tremere
- **Celerity**: Brujah, Toreador
- **Dominate**: Malkavian, Tremere, Ventrue
- **Fortitude**: Gangrel, Ventrue
- **Obfuscate**: Malkavian, Nosferatu
- **Potence**: Brujah, Nosferatu
- **Presence**: Brujah, Toreador, Ventrue
- **Protean**: Gangrel

## Resonanz und Disziplinen (S. 226-227)
Jede Resonanz energetisiert bestimmte Disziplinen; passende Resonanz ist u. a. Voraussetzung für XP-Ausgaben (Details: Resonanz-Regeln im Buch, S. 226-231).

- **Choleric**: Celerity, Potence
- **Melancholic**: Fortitude, Obfuscate
- **Phlegmatic**: Auspex, Dominate
- **Sanguine**: Blood Sorcery, Presence
- **Tierblut**: Animalism, Protean

## Verwandte Seiten
- Clans - Übersicht (V5)
- Grundregeln und Proben (Storyteller System)
- Hunger (Hungerwürfel, Messy Critical, Bestial Failure), Rouse Check (Blut wecken), Blutpotenz (Blood Potency), Menschlichkeit (Humanity), Stains, Remorse, Degeneration
- Kindred-Gesellschaft, Die Sechs Traditionen (Maskerade, Masquerade-Gefahr der Disciplines)
- Storytelling und Spielablauf

## Auffälligkeiten
- Der Textauszug hat leicht beschädigte Sonderzeichen; Werte wurden gegengeprüft, wo sie auffällig waren.
- Quellenseiten laut Seitenzahlen im Text; Textlayout vermischt teils Seitenwechsel.

## Clan-Disziplinen (alle Clans)
Je Clan drei Clan-Disziplinen (bei der Erschaffung zwei davon wählen, 2 + 1 Punkte; siehe [[Disziplinen: Übersicht, Clans und Regeln]]).

- **Clan Brujah**: Clan-Disziplinen: Celerity, Potence, Presence · Beleg: V5 Grundregelwerk S. 152
- **Clan Gangrel**: Clan-Disziplinen: Animalism, Fortitude, Protean · Beleg: V5 Grundregelwerk S. 152
- **Clan Malkavian**: Clan-Disziplinen: Auspex, Dominate, Obfuscate · Beleg: V5 Grundregelwerk S. 152
- **Clan Nosferatu**: Clan-Disziplinen: Animalism, Obfuscate, Potence · Beleg: V5 Grundregelwerk S. 152
- **Clan Toreador**: Clan-Disziplinen: Auspex, Celerity, Presence · Beleg: V5 Grundregelwerk S. 152
- **Clan Tremere**: Clan-Disziplinen: Auspex, Blood Sorcery, Dominate · Beleg: V5 Grundregelwerk S. 152 · Besonderheit: Ritual-Magie: [[Blood Sorcery (Blutmagie)]], [[Blood Sorcery: Rituale]]
- **Clan Ventrue**: Clan-Disziplinen: Dominate, Fortitude, Presence · Beleg: V5 Grundregelwerk S. 152
- **Clan Banu Haqim (Richter, Assamiten)**: Clan-Disziplinen: Blood Sorcery, Celerity, Obfuscate · Beleg: V5 Players Guide S. 17
- **Clan Hecata (Nekromanten, Lazarenes)**: Clan-Disziplinen: Auspex, Fortitude, Oblivion · Beleg: V5 Players Guide S. 23 · Besonderheit: Oblivion: [[Oblivion]], [[Clan Hecata: Regeln aus Cults of the Blood Gods]]
- **Clan Lasombra (Magisters, Keepers)**: Clan-Disziplinen: Dominate, Oblivion, Potence · Beleg: V5 Players Guide S. 29 · Besonderheit: Oblivion: [[Oblivion]]
- **Clan Ministry (Followers of Set, Serpents)**: Clan-Disziplinen: Obfuscate, Presence, Protean · Beleg: V5 Players Guide S. 35-36
- **Clan Ravnos (Gaukler, "Raven")**: Clan-Disziplinen: Animalism, Obfuscate, Presence · Beleg: V5 Companion S. 8 · Besonderheit: Chimerstry, Fata Morgana: Companion; Players-Guide-Fassung: Players Guide: Ravnos, Salubri, Tzimisce (Fassung des Players Guide)
- **Clan Salubri (Zyklopen, Soul-Thieves)**: Clan-Disziplinen: Auspex, Dominate, Fortitude · Beleg: V5 Companion S. 14 · Besonderheit: Obeah, Valeren, Unburdening the Bestial Soul: Companion
- **Clan Tzimisce (Drachen, Old Clan)**: Clan-Disziplinen: Animalism, Dominate, Protean · Beleg: V5 Companion S. 18 · Besonderheit: Protean als **Vicissitude** (Companion S. 27-28): Companion
- **Caitiff (die Clanlosen)**: Clan-Disziplinen: keine festen; drei frei gewählte, **nicht** in-clan · Beleg: V5 Grundregelwerk S. 105-107 und S. 152 (Caitiff (die Clanlosen)) · Besonderheit: Steigern kostet Stufe x 6 XP
- **Thin-Bloods (Duskborn, die Dünnblütigen)**: Clan-Disziplinen: keine; Thin-Blood Alchemy und Resonanz-Disziplinen · Beleg: V5 Grundregelwerk S. 282; V5 Players Guide S. 124 · Besonderheit: [[Thin-Blood Alchemy (Dünnblut-Alchemie)]]

### Rückwärtstabelle: Disziplin zu Clans (alle Clans)

- **Animalism**: Gangrel, Nosferatu, Ravnos, Tzimisce
- **Auspex**: Malkavian, Toreador, Tremere, Hecata, Salubri
- **Blood Sorcery**: Tremere, Banu Haqim
- **Celerity**: Brujah, Toreador, Banu Haqim
- **Dominate**: Malkavian, Tremere, Ventrue, Lasombra, Salubri, Tzimisce
- **Fortitude**: Gangrel, Ventrue, Hecata, Salubri
- **Obfuscate**: Malkavian, Nosferatu, Banu Haqim, Ministry, Ravnos
- **Oblivion**: Hecata, Lasombra
- **Potence**: Brujah, Nosferatu, Lasombra
- **Presence**: Brujah, Toreador, Ventrue, Ministry, Ravnos
- **Protean**: Gangrel, Ministry, Tzimisce (als Vicissitude-Variante)

Gegenprobe: 14 Clans x 3 = 42 Einträge; die Tabelle ergibt 4+5+2+3+6+4+5+2+3+5+3 = 42. Stimmt.

## Disziplinen lernen und steigern (Kurzfassung)
- **Kosten:** Clan-Disziplin neue Stufe x 5 XP, andere Disziplin x 7, Caitiff x 6, Ritual und Formel Stufe x 3 ([[XP-Vergabe, Steigerung und neue Vorteile]], dort mit Beleg).
- **Voraussetzung Resonanz:** Für XP in einer Disziplin muss man Blut mit passender Resonanz getrunken haben; der ST darf stärkere Resonanz oder Dyscrasias verlangen (V5 Grundregelwerk S. 231, "Resonance and Experience"; Zusammenhang Resonanz zu Disziplin: Jagd, Humors und Resonanz (You Are What You Eat), Tabelle in [[Disziplinen: Übersicht, Clans und Regeln]]).
- **Neue Nicht-Clan-Disziplin:** zusätzlich einmal das Blut eines Vampirs kosten, der sie besitzt (V5 Grundregelwerk S. 231; Zitat: "Learning a new out-of-clan Discipline also requires you to taste the Blood of one who possesses it", sinngemäß, Rohtext bricht dort ab).
- **Ausnahmen:** Ghule nur Stufe-1-Kräfte der Domitor-Disziplinen für je 10 XP (Sterbliche und Ghule als Spielercharaktere (Companion)); Thin-Bloods lernen Alchemie zum Clan-Disziplin-Satz (Castoffs: Caitiff und Thin-Bloods (Players Guide)); Diablerie und Dyscrasias geben Bonus-XP (Diablerie, Dyscrasias (Beispielliste)).
- **Einsatz:** Eine Kraft pro Runde, Blood-Potency-Bonus halbe BP abgerundet, Rouse-Check-Regeln: Gaben des Blutes (Blush of Life, Blood Surge, Mending, Disziplinen), Blutpotenz (Blood Potency).

## Quellen
- V5 Grundregelwerk S. 243-244 (Allgemeine Regeln)
- V5 Grundregelwerk S. 152-153 (Clan-Disziplinen, Charaktererschaffung)
- V5 Grundregelwerk S. 226-227 (Resonanz und Disziplinen)
- V5 Grundregelwerk S. 244-271 (Einzeldisziplinen)
- V5 Grundregelwerk S. 152 (Clan-Disziplinen der Grundclans), S. 243-244 (Disziplin-Grundregeln), S. 231 (Resonanz und XP)
- V5 Players Guide S. 12-37 (Clanseiten), S. 65 (XP-Kosten), S. 69-91 (neue Kräfte, Oblivion), S. 124 (Thin-Blood-Alchemie)
- V5 Companion S. 8, 14, 18 (Ravnos, Salubri, Tzimisce), S. 25-28 (Zusatzkräfte)

Stand: 2026-12-13 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Animalism$kbn$, array['Disziplinen','V5']::text[], $kbn$Beherrschung der Bestie (Beast) und der Tiere. Spitznamen: Doolittling, Taming, Bestiae Sermo. Allgemeine Regeln: [[Disziplinen: Übersicht, Clans und Regeln]].

## Eckdaten
- **Typ:** Mental
- **Masquerade-Gefahr:** niedrig bis mittel (nur gewalttätige Anwendungen fallen stärker auf)
- **Resonanz:** Tierblut, am besten wild
- **Clans:** Gangrel, Nosferatu (laut Clan-Tabelle, siehe Clans - Übersicht (V5))
- **Grundregel:** Powers an Tieren wirken standardmäßig nur auf **Wirbeltiere**. Bei Pflanzenfressern (Herbivoren) steigt die Schwierigkeit der beteiligten Skill-Würfe um 1.

## Übersicht
- **1**: Power: Bond Famulus · Kosten: 3 Nächte Blut füttern (je 1 Rouse Check) · Pool / Wettstreit: Charisma + Animal Ken (Befehle, Diff. 2) · Dauer: bis zum Tod
- **1**: Power: Sense the Beast · Kosten: frei · Pool / Wettstreit: Resolve + Animalism vs Composure + Subterfuge · Dauer: passiv
- **2**: Power: Feral Whispers · Kosten: 1 Rouse Check pro Tierart/Szene · Pool / Wettstreit: Manipulation + Animalism / Charisma + Animalism · Dauer: 1 Szene
- **3**: Power: Animal Succulence · Kosten: frei · Dauer: passiv
- **3**: Power: Quell the Beast · Kosten: 1 Rouse Check · Pool / Wettstreit: Charisma + Animalism vs Stamina + Resolve · Dauer: 1 Szene / Margin + 1 Runden
- **3**: Power: Unliving Hive (Amalgam Obfuscate 2) · Kosten: keine zusätzlichen · Dauer: passiv
- **4**: Power: Subsume the Spirit · Kosten: 1 Rouse Check (frei bei Famulus) · Pool / Wettstreit: Manipulation + Animalism (Diff. 4) · Dauer: 1 Szene / unbegrenzt
- **5**: Power: Animal Dominion · Kosten: 2 Rouse Checks · Pool / Wettstreit: Charisma + Animalism (Diff. 3-5) · Dauer: Szene / bis Auftrag erfüllt
- **5**: Power: Drawing Out the Beast · Kosten: 1 Rouse Check · Pool / Wettstreit: Wits + Animalism vs Composure + Resolve · Dauer: Frenzy-Dauer

## Stufe 1
### Bond Famulus
- Blutbindet ein Tier und macht es zum **Famulus** (Ghul-Zustand, mentale Verbindung); das erleichtert weitere Animalism-Powers.
- Kein Zwei-Wege-Austausch, aber das Tier folgt einfachen Befehlen ("bleib", "komm") und verteidigt sich und den Herrn; kämpft sonst nicht gegen etwas, das es normal nicht angreifen würde.
- **Kosten:** Dem Tier an drei getrennten Nächten Vampirblut geben, jede Nacht ein Rouse Check. Danach genügt eine vernachlässigbare Menge, um den Ghul-Zustand zu erhalten. Wer das Power bei Erschaffung nimmt, hat dies erledigt und wählt kostenlos einen Famulus.
- **System:** Ohne Feral Whispers: Befehle = Charisma + Animal Ken (Schwierigkeit 2, höher bei komplexen Befehlen).
- Nur ein Famulus gleichzeitig; nach dem Tod ein neuer möglich.
- Feral Whispers (Animalism 2) und Subsume the Spirit (Animalism 4) auf den Famulus sind kostenlos.
- **Dauer:** Bis zum Tod. Mit regelmäßigem Vampirblut altert der Famulus nicht.

### Sense the Beast
- Spürt die Bestie in Sterblichen, Vampiren und anderen Übernatürlichen: Natur, Hunger, Feindseligkeit.
- **Kosten:** frei. **Pool:** Resolve + Animalism vs Composure + Subterfuge.
- Bei Gewinn: Feindseligkeitsgrad des Ziels (bereit/entschlossen zu schaden?) und ob es eine übernatürliche Bestie trägt (Vampir oder Werwolf). Kritischer Gewinn: genauer Wesenstyp sowie Hunger- bzw. Rage-Stufe.
- Aktiv oder passiv nutzbar (warnt vor aggressiver Absicht in der Nähe). **Dauer:** passiv.

## Stufe 2
### Feral Whispers
- Zwei-Wege-Kommunikation mit Tieren; kann zudem eine gewählte Tierart herbeirufen (nur wenn die Tiere anwesend sind). Tiere tun nichts, was ihrer Natur widerspricht oder sie gefährdet; gerufene Tiere zerstreuen sich oder greifen an, wenn sie bedroht werden.
- **Kosten:** 1 Rouse Check pro Tierart und Szene (erlaubt ein Herbeirufen und unbegrenzte Kommunikation). Beim Famulus frei.
- **Pools:**
- Einfache Kommunikation: kein Wurf.
- Dienst erbitten: Manipulation + Animalism, Schwierigkeit nach Aufgabe (Vogel hält Wache = 3; Tier soll bis in den Tod verteidigen = 6).
- Herbeirufen: Charisma + Animalism, Schwierigkeit nach Seltenheit der Tiere. Anzahl nach Margin; kritischer Gewinn ruft die meisten oder alle Tiere der Art im Umkreis.
- **Dauer:** 1 Szene.

## Stufe 3
### Animal Succulence
- Mehr Hunger-Stillung durch Tierblut; Verzehr des Famulus bringt viel Nährwert und einen Attributsschub.
- **Kosten:** frei.
- Tierblut stillt **1 zusätzlichen Hunger**; Blood Potency zählt für die Strafen auf Tierblut-Nahrung als **2 Stufen niedriger** (siehe Blutpotenz (Blood Potency), Hunger (Hungerwürfel, Messy Critical, Bestial Failure)).
- Den Famulus verzehren: stillt **4 Hunger**, egal wie groß das Tier; kann nie den letzten Hunger-Würfel entfernen. Außerdem +2 Dots auf das zum Tier passende Attribut (Storyteller bestimmt; z. B. Katze: Dexterity/Composure, Hund: Charisma/Resolve, Eule: Wahrnehmungspools oder weise Entscheidungen).
- Bonus hält bis zur nächsten Fütterung oder bis Hunger 5. **Dauer:** passiv.

### Quell the Beast
- Blickkontakt beruhigt die Bestie des Ziels.
- **Kosten:** 1 Rouse Check. **Pool:** Charisma + Animalism vs Stamina + Resolve.
- Gewinn vs Sterblichen: für die Szene apathisch/lethargisch, handelt nur zur Selbsterhaltung (nicht gegen den Nutzer oder andere).
- Gewinn vs Vampir: Ziel kann keine **Blood Surge** machen; keine Messy Criticals solange die Bestie ruhig ist. Wirkt eine Runde plus Margin Runden. Kritischer Gewinn beendet zudem einen laufenden Frenzy.
- **Dauer:** eine Szene bzw. Margin + 1 Runden.

### Unliving Hive (Amalgam: Obfuscate 2)
- Dehnt alle Wirbeltier-Powers auf **Insektenschwärme** aus (Schwarm = ein Wesen); typisch Nosferatu. Schwarm kann Famulus werden und im Körper nisten (nur durch Röntgen auffindbar).
- Schwarmwerte: Health 5, 8 Würfel zum Widerstehen. Brawl macht Superficial Damage; Feuer/Insektizid Aggravated.
- Einsätze: Spionage, Ablenkung (-2 Würfel auf einen Wurf einer umschwärmten Person), Einschüchterung (+1 bis +3 auf Intimidation je nach Insekt/Phobie).
- **Kosten:** keine zusätzlichen. **Dauer:** passiv.

## Stufe 4
### Subsume the Spirit
- Der Geist wechselt in ein Tier; Sinne und Körper des Tiers nutzbar, auch tagsüber, falls man wach bleibt. Der eigene Körper liegt starr wie in Torpor.
- **Kosten:** 1 Rouse Check (frei beim Famulus). **Pool:** Manipulation + Animalism, Schwierigkeit 4.
- Gewinn: eine Szene im Tier. Kritischer Gewinn: unbegrenzt.
- Tagsüber: Wachbleiben-Probe (S. 219); Sonnenanblick löst Fear-Frenzy-Test aus, das Tier nimmt aber keinen Sonnenschaden. Schaden am eigenen Körper reißt den Nutzer heraus. Tod des Tiers beendet die Trance und kostet **1 Aggravated Willpower** Schaden.
- **Dauer:** Szene / unbegrenzt.

## Stufe 5
### Animal Dominion
- Befehl über Schwärme und Rudel; Tiere opfern sich zu Dutzenden oder Hunderten.
- **Kosten:** 2 Rouse Checks. **Pool:** Charisma + Animalism, Schwierigkeit nach Tierart/Befehl (Krähenschwarm sucht Person = 3; Hunderudel greift suizidal einen Vampir an = 5).
- Wählt eine Tierart; ruft keine Tiere herbei, sondern zwingt vorhandene. Tiere können zurückbeordert werden, wenn sie es können.
- **Dauer:** eine Szene oder bis der Befehl erfüllt ist (das Kürzere).

### Drawing Out the Beast
- Projiziert die eigene Bestie im Moment eines Terror- oder Fury-Frenzys auf ein nahes Ziel (Sterblicher oder Vampir), das stattdessen im Frenzy ist.
- **Kosten:** 1 Rouse Check. **Pool:** Wits + Animalism vs Composure + Resolve des Ziels; ersetzt den Willpower-Wurf gegen den Frenzy.
- Verlust: Nutzer verfällt wie bei misslungenem Willpower-Wurf in den Frenzy. Gewinn: das Ziel erlebt den Frenzy. Später kann der Nutzer erneut frenzy-en; das Power ist wiederholbar, solange Rouse Checks und Ziele da sind.
- Funktioniert **nicht** bei Hunger-Frenzy.
- **Dauer:** Frenzy-Dauer (S. 220).

## Verknüpfungen
- Amalgam in anderen Disziplinen: Enduring Beasts ([[Fortitude]] 2, setzt Animalism 1 voraus).
- Siehe auch [[Protean]] (Tiergestalten), [[Dominate]], Hunger (Hungerwürfel, Messy Critical, Bestial Failure), Rouse Check (Blut wecken).

## Auffälligkeiten im Textauszug
- Bei Feral Whispers fehlt im Text eine eigene Schwierigkeitstabelle; die genannten Beispiele (3 und 6) stehen im Buch.

## Weitere Kräfte aus anderen Büchern
### Players Guide (V5 Players Guide S. 69-70)
- **2**: Kraft: Animal Messenger · Voraussetzung / Amalgam: Bond Famulus; Auspex 1 · Kosten, Pool, Dauer: 1 RC je Nacht; Famulus würfelt Resolve + Streetwise/Survival, Schwierigkeit 2 bei unbekanntem Ort · Kern: Famulus überbringt kurze Botschaft in der Stimme des Herrn
- **3**: Kraft: Messenger's Command · Voraussetzung / Amalgam: Animal Messenger plus Compel oder Mesmerize; Dominate 1 · Kosten, Pool, Dauer: keine; Dominate-Wert höchstens Animalism-Wert · Kern: Befehl über den Famulus
- **3**: Kraft: Plague of Beasts · Kosten, Pool, Dauer: 1 RC; Manipulation + Animalism gegen Composure + Animal Ken; eine Nacht · Kern: Tiere belästigen das Ziel; Skill-Abzug = Marge, Verfolger-Bonus
- **4**: Kraft: Sway the Flock · Kosten, Pool, Dauer: 1+ RC; Composure + Animalism; eine Nacht · Kern: Stimmung aller Tiere auf etwa Fußballfeldgröße; bis 5 RC für Kleinstadt
- **5**: Kraft: Coax the Bestial Temper · Kosten, Pool, Dauer: 1 RC; Manipulation + Animalism, Schwierigkeit 3 · Kern: Frenzy-Schwierigkeit anderer Vampire in Hörweite rauf oder runter

### Gehenna War (V5 Gehenna War, Seitenzahlen je Kraft)
- **Animalism 5**: Kraft: **Spirit Walk** (S. 46). Voraussetzung: Subsume the Spirit · Kosten: keine (Subsume-Kosten bleiben) · Würfelpool / System: Subsume the Spirit dauert immer unbegrenzt wie bei Critical; aktivierbar auch im Tierkörper, Bewusstsein springt von Tier zu Tier · Dauer: unbegrenzt

### The Black Hand, Sabbat (V5 The Black Hand, Seitenzahlen je Kraft)
- **Animalism 3 (47)**: Kraft: Scent of Prey · Wirkung in Kürze: Spürt Sterbliche, die Zeugen eines „Masquerade-Verstoßes" wurden, an ihrer Furcht; wirkt nicht bei Ghulen, Retainern, Jägern. Eine Szene. · Kosten, Pool: 1 Rouse; Resolve + Animalism

## Quellen
- V5 Grundregelwerk S. 244-248
- V5 Players Guide S. 69-83
- V5 Companion S. 24-28 (Discipline Powers)
- V5 Companion S. 62-63 (Lingering Kiss Errata)
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Auspex$kbn$, array['Disziplinen','V5']::text[], $kbn$Übersinnliche Wahrnehmung, Wahrheitssinn, Gedankenlesen. Spitznamen: Voyeurism, Scrying, Anima Visus. Allgemeine Regeln: [[Disziplinen: Übersicht, Clans und Regeln]].

## Eckdaten
- **Typ:** Mental
- **Masquerade-Gefahr:** niedrig (zeigt sich nie sichtbar oder in nicht erklärbarer Form)
- **Resonanz:** Phlegmatic (Künstler/Fotografen, Visionäre, bestimmte Schizophrene, Drogenkonsumenten, Detektive)
- **Clans:** Malkavian, Toreador, Tremere (siehe Clans - Übersicht (V5))
- **Tipp (Storyteller):** Auspex-Würfe können verdeckt für den Spieler gewürfelt werden, um nach Fehlschlägen glaubhaft falsche oder unvollständige Antworten zu geben.

## Übersicht
- **1**: Power: Heightened Senses · Kosten: frei · Pool / Wettstreit: Wits + Resolve (gegen Überlastung, Diff. 3+) · Dauer: bis deaktiviert
- **1**: Power: Sense the Unseen · Kosten: frei · Pool / Wettstreit: Wits + Auspex oder Resolve + Auspex (verdeckt) · Dauer: passiv
- **2**: Power: Premonition · Kosten: frei oder 1 Rouse Check · Pool / Wettstreit: Resolve + Auspex · Dauer: passiv
- **3**: Power: Scry the Soul · Kosten: 1 Rouse Check · Pool / Wettstreit: Intelligence + Auspex vs Composure + Subterfuge · Dauer: 1 Runde / ST-Ermessen
- **3**: Power: Share the Senses · Kosten: 1 Rouse Check · Pool / Wettstreit: Resolve + Auspex (Diff. 3+) · Dauer: 1 Szene
- **4**: Power: Spirit's Touch · Kosten: 1 Rouse Check · Pool / Wettstreit: Intelligence + Auspex (Diff. 3-6+) · Dauer: 1 Runde
- **5**: Power: Clairvoyance · Kosten: 1 Rouse Check · Pool / Wettstreit: Intelligence + Auspex (Diff. 3-7+) · Dauer: Minuten / bis eine Nacht
- **5**: Power: Possession (Amalgam Dominate 3) · Kosten: 2 Rouse Checks · Pool / Wettstreit: Resolve + Auspex vs Resolve + Intelligence · Dauer: bis beendet
- **5**: Power: Telepathy · Kosten: 1 Rouse Check (+1 Willpower gegen nicht zustimmende Vampire) · Pool / Wettstreit: Resolve + Auspex vs Wits + Subterfuge · Dauer: ca. 1 Minute pro Rouse Check

## Stufe 1
### Heightened Senses
- Schärfere Sinne: sieht in völliger Dunkelheit, hört Ultraschall, riecht Angst.
- **Kosten:** frei (siehe unten). **System:** Auspex-Wert wird auf alle Wahrnehmungswürfe addiert.
- Bei extremen Reizen (Knall, Blitz, starker Geruch) bei aktiver Power: Wits + Resolve (Diff. 3 oder höher), sonst **-3 Würfel** auf alle Wahrnehmungswürfe für den Rest der Szene.
- **Dauer:** bis deaktiviert. Sehr lange Aktivität (über eine Szene) in reizstarken Umgebungen kann nach ST-Ermessen Willpower kosten.

### Sense the Unseen
- Spürt verborgene übernatürliche Präsenzen: Obfuscate-Nutzer, jemand der per Auspex späht, Geister; ruhende Blood-Sorcery-Zauber/Rituale nach ST-Ermessen.
- **Kosten:** frei. **System:** ST würfelt verdeckt Wits + Auspex gegen eine gewählte Schwierigkeit. Gegen aktiv Versteckende: Wettstreit gegen deren relevanten Pool (z. B. Wits + Obfuscate). Aktives Suchen: Resolve + Auspex.
- **Dauer:** passiv.

## Stufe 2
### Premonition
- Geistesblitze, Visionen, Warnungen (Fallen, Hinweise); gibt dem Storyteller Möglichkeit, die Handlung sanft zu beschleunigen. Empfohlenes Limit: eine Premonition pro Szene.
- **Kosten:** frei (ST-gesteuert) oder 1 Rouse Check (aktiv). **Pool:** Resolve + Auspex.
- Aktiv: auf ein Thema konzentrieren, Rouse Check, Wurf; Anzahl der Erfolge bestimmt die Tiefe der Einsicht.
- **Dauer:** passiv.

## Stufe 3
### Scry the Soul
- Liest die Aura (Farben) einer Person: Gefühlslage, Resonanz, übernatürliche Natur etc.
- **Kosten:** 1 Rouse Check. **Pool:** Intelligence + Auspex vs Composure + Subterfuge.
- Gewinn: Storyteller beantwortet wahrheitsgemäß so viele Fragen wie die Margin. Mögliche Auskünfte: emotionaler Zustand, Resonanz im Blut, ob Vampir/Werwolf/Ghul/sonstiges Übernatürliches, ob unter Einfluss von Blood Sorcery/Magie, ob im letzten Jahr **Diablerie** begangen wurde. Kritischer Gewinn: etwas Unerwartetes.
- Menschenmenge scannen (nur Treffer-Hinweis, keine Details): Schwierigkeit nach Gruppengröße/Ablenkung/gesuchter Eigenschaft (Vampir im Wohnzimmer: 3; nervöseste Person auf einem Rave: 6+).
- **Dauer:** 1 Runde oder nach ST.

### Share the Senses
- Zapft die Sinne eines anderen (Sterblicher oder Vampir) an; nutzt eigene Sinne weiter. Bei Fremden nur mit Sichtlinie; bei jemandem mit eigenem Blut im Körper auch über Entfernung.
- **Kosten:** 1 Rouse Check. **Pool:** Resolve + Auspex, Schwierigkeit 3 (steigt mit Ablenkung, Distanz, wenig vorhandenem Nutzerblut).
- Ziel bemerkt es normalerweise nicht; Sense the Unseen kann den "Passagier" entdecken. Rauswurf: Wits + Resolve vs Wits + Resolve; der Rausgeworfene kann bis zur nächsten Nacht nicht erneut versuchen.
- Nutzer entscheidet, welche Sinne angezapft werden. **Dauer:** 1 Szene.

## Stufe 4
### Spirit's Touch
- Liest emotionale Rückstände an Objekten oder Orten: wer sie berührte, was geschah und unter welchen Umständen.
- **Kosten:** 1 Rouse Check. **Pool:** Intelligence + Auspex, Schwierigkeit nach Info (Mordwaffe vor wenigen Tagen: 3; 300 Jahre alter Brief: 6+).
- Jeder Margin-Punkt = ca. ein weiterer früherer Handhaber samt Umständen (rückwärts von der letzten Person).
- **Dauer:** 1 Runde.

## Stufe 5
### Clairvoyance
- Trance; sammelt in wenigen Minuten Information aus etwa einem Stadtblock (mehr bei Land/dünn besiedelt), erhält auch Hinweise auf Ungewöhnliches in der Gegend.
- **Kosten:** 1 Rouse Check. **Pool:** Intelligence + Auspex, Schwierigkeit nach Sicherheit und Aktivität (eigene Villa 3; unbekannter Block im Slum 7+). Auf dem eigenen Haven: + Haven-Wert als Extrawürfel (Basis).
- ST beantwortet Fragen nach Kommen/Gehen, Gehörtem/Gesehenem, Klatsch, Schocks; ca. 1 Frage pro Margin-Punkt (verborgene Info kann mehr kosten). Kritischer Gewinn: etwas Großes wird offenbart.
- Kann laufende Ereignisse überwachen, wenn man im Bereich bleibt.
- **Dauer:** wenige Minuten (Information), bis eine Nacht (Wache).

### Possession (Amalgam: Dominate 3)
- Übernimmt vollständig den Körper eines **Sterblichen**. Ist das Ziel ein Ghul, muss er zuerst an den Nutzer blutgebunden sein.
- **Kosten:** 2 Rouse Checks. **Pool:** Resolve + Auspex vs Resolve + Intelligence (Blickkontakt wie bei Dominate nötig). Totalversagen: Ziel für die Dauer der Story immun gegen weitere Possession.
- Eigener Körper liegt in Torpor-ähnlicher Trance, unbewusst bis auf Aggravated-Schaden (der die Trance beendet). Durch den Wirt nutzbar: Auspex, Presence, Dominate. Tagsüber: Wachbleiben-Wurf (S. 219), Fehlschlag beendet die Power.
- Aggravated Schaden am Wirt kann die Kontrolle brechen: Resolve + Auspex, Schwierigkeit 2 + Schaden. Stirbt der Wirt, erleidet der Nutzer **3 Aggravated Willpower**-Schaden.
- Kein Gedankenlesen, keine Skills des Wirts (eigene Skill-Werte); Nachahmen von Manieren: Manipulation + Performance vs Wits + Insight.
- Verstößt tiefgreifend gegen das Opfer; Storyteller sollte **Stains** erwägen (siehe Menschlichkeit (Humanity), Stains, Remorse, Degeneration).
- **Dauer:** bis freiwillig/unfreiwillig beendet.

### Telepathy
- Gedanken lesen und projizieren.
- **Kosten:** 1 Rouse Check (plus 1 Willpower gegen nicht zustimmende Vampire). **Pool:** Resolve + Auspex vs Wits + Subterfuge.
- Gedanken **senden**: kein Wurf, Sichtlinie nötig. Sterbliche lesen: Sichtlinie, Blick in die Augen; ohne Einwilligung Wettstreit. Gewinn: Oberflächengedanken als Bilderstrom; höhere Margin für tiefere/vergrabene Erinnerungen. Kritischer Gewinn: kohärentes Bild von aktuellen Gedanken und Absichten.
- Nicht zustimmende Vampire: vor dem Wurf 1 Willpower ausgeben.
- **Dauer:** etwa eine Minute pro Rouse Check; bei Einverständnis eine Szene.

## Verknüpfungen
- Gegenmittel: [[Fortitude]] (Fortify the Inner Facade erschwert Scry the Soul und Telepathy).
- [[Obfuscate]] wird mit Sense the Unseen entdeckt; [[Celerity]] Unerring Aim und [[Obfuscate]] Conceal benötigen Auspex-Dots (Amalgame).
- [[Dominate]]: Possession-Voraussetzung.

## Weitere Kräfte aus anderen Büchern
### Players Guide (V5 Players Guide S. 70-71)
- **2**: Kraft: Panacea · Amalgam: Fortitude 1 · Kosten, Pool, Dauer: 1 RC (+Willpower); Composure + Auspex, Schwierigkeit 2 · Kern: Heilt Superficial-Willpower = Marge (je 3 Marge 1 Aggravated); einmal pro Nacht und Ziel
- **2**: Kraft: Reveal Temperament · Kosten, Pool, Dauer: 1 RC; Intelligence + Auspex gegen Composure + Subterfuge; Szene · Kern: Riecht Resonance und Dyscrasia; bei Vampiren die Resonance des letzten Opfers
- **3**: Kraft: Fatal Flaw · Amalgam: Oblivion 1 · Kosten, Pool, Dauer: 1 RC; Intelligence + Auspex gegen Composure oder Stamina + Subterfuge; Szene · Kern: Zeigt niedrigsten Verteidigungspool; +2 Würfel auf Angriffe dagegen
- **5**: Kraft: Unburdening the Bestial Soul · Amalgam: Voraussetzung Panacea; Dominate 3 · Kosten, Pool, Dauer: 2 RC + 1 Stain; Composure + Auspex gegen Humanity; eine Session · Kern: Teilt moralische Ruhe mit reuigem Kindred

### Companion (V5 Companion)
**Obeah (S. 24):** Beruhigt den Geist eines anderen. Probe gegen Schwierigkeit 2; die Marge heilt so viele Superficial-Willpower-Schaden, oder 1 Aggravated je 3 Erfolge Marge. Dauert eine Runde; verbringt der Vampir eine ganze Szene damit, sinkt die Schwierigkeit auf 0. Ziel muss ein anderer sein, höchstens einmal pro Nacht je Ziel. Weitere Ziele in derselben Nacht kosten den Anwender Superficial-Willpower-Schaden in Höhe von **halber Marge**. Bei Sterblichen beruhigt es zusätzlich Aufruhr.

**Unburdening the Bestial Soul (S. 24-25):** Der Vampir verbringt eine Szene zurückgezogen mit einem anderen **Vampir mit niedrigerer Humanity** und würfelt gegen dessen Humanity. Je Erfolg in der Marge entfernt er 1 Stain oder legt einen "Schild" gegen künftige Stains an. Bei kritischem Gewinn darf er stattdessen 1 Humanity zurückgeben, aber nur **einmal im Leben** je Ziel. Preis: Das Ziel ist für die Sitzung betäubt, sein Geist ist mit dem des Anwenders verschmolzen, **Dominate-Kräfte des Anwenders wirken ohne Blickkontakt automatisch**. Nicht verbrauchte Schilde verfallen am Ende. Typisch für Salubri (Clan Salubri (Zyklopen, Soul-Thieves)).

### The Black Hand, Sabbat (V5 The Black Hand, Seitenzahlen je Kraft)
- **Auspex 2 (46)**: Kraft: Unerring Pursuit (Amalgam Dominate 1) · Wirkung in Kürze: Blickkontakt knüpft Bindung; der Anwender sieht Eindrücke des Ziels, wenn dieses sich in Spiegelflächen sieht. Dauer Nacht plus Margin. Obfuscate schützt nicht. · Kosten, Pool: 1 Rouse; Resolve + Auspex (gegen Vampire Schwierigkeit 3)

## Quellen
- V5 Grundregelwerk S. 248-252
- V5 Players Guide S. 69-83
- V5 Companion S. 24-28 (Discipline Powers)
- V5 Companion S. 62-63 (Lingering Kiss Errata)
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Celerity$kbn$, array['Disziplinen','V5']::text[], $kbn$Übernatürliche Schnelligkeit und Reflexe. Spitznamen: Bolting, Slipping, Velocitas. Allgemeine Regeln: [[Disziplinen: Übersicht, Clans und Regeln]].

## Eckdaten
- **Typ:** Physisch
- **Masquerade-Gefahr:** mittel bis hoch (offensichtlich unmenschlich, aber schwer auf Foto/Film zu fassen)
- **Resonanz:** Choleric (Angst/Terror, Läufer, Athleten, Amphetamin-Konsumenten, Shooter-Spieler)
- **Clans:** Brujah, Toreador (siehe Clans - Übersicht (V5))
- **Hinweis zu Geschwindigkeit:** Keine festen Meter/Sekunde-Werte; Storyteller entscheidet nach Wettstreit oder Dramatik. Als grober Anker: 1 Dot Dexterity ca. 9 km/h Spitzentempo (Usain Bolt ca. 45 km/h) – "Kann mein Vampir das rasende Auto einholen?" Nein.

## Übersicht
- **1**: Power: Cat's Grace · Kosten: frei · Pool / Wettstreit: – (automatischer Erfolg bei Balance-Würfen) · Dauer: passiv
- **1**: Power: Rapid Reflexes · Kosten: frei · Dauer: passiv
- **2**: Power: Fleetness · Kosten: 1 Rouse Check · Dauer: 1 Szene
- **3**: Power: Blink · Kosten: 1 Rouse Check · Pool / Wettstreit: Dexterity + Athletics (oder nach Bedarf) · Dauer: 1 Runde
- **3**: Power: Traversal · Kosten: 1 Rouse Check · Pool / Wettstreit: Dexterity + Athletics (Diff. 3-6) · Dauer: 1 Runde
- **4**: Power: Draught of Elegance · Kosten: 1 Rouse Check · Dauer: 1 Nacht / bis nächste Fütterung
- **4**: Power: Unerring Aim (Amalgam Auspex 2) · Kosten: 1 Rouse Check · Pool / Wettstreit: Angriff gegen Diff. 1 · Dauer: 1 Angriff
- **5**: Power: Lightning Strike · Kosten: 1 Rouse Check · Pool / Wettstreit: Angriff gegen Diff. 1 · Dauer: 1 Angriff
- **5**: Power: Split Second · Kosten: 1 Rouse Check · Dauer: ca. 1 Aktion

## Stufe 1
### Cat's Grace
- Balance wie ein Weltklasse-Trapezkünstler (Kanten, Drähte, schmale Stützen).
- **System:** Besteht automatisch jeden Dexterity- oder Athletics-Wurf zum Gleichgewichthalten. Trägt keine Stütze, die das Gewicht nicht aushält. **Dauer:** passiv.

### Rapid Reflexes
- Nimmt Ereignisse sofort wahr; kann Pfeilen und sogar Kugeln auch ohne Deckung ausweichen.
- **System:** Keine Defense-Pool-Strafe wegen fehlender Deckung gegen Firearms. Eine **Minor Action** (siehe S. 298) im Wert von bis zu 2 Würfeln pro Runde gratis (z. B. Waffe ziehen/nachladen). **Dauer:** passiv.

## Stufe 2
### Fleetness
- Bewegt und reagiert mit schwindelerregendem Tempo.
- **Kosten:** 1 Rouse Check. **System:** Celerity-Wert wird zu nicht-kämpferischen Dexterity-Würfen addiert. Einmal pro Runde auch bei Verteidigung mit Dexterity + Athletics. **Dauer:** 1 Szene.

## Stufe 3
### Blink
- Schließt in einer Linie zum Ziel auf (Distanz unter 50 m) und kann noch in derselben Runde handeln (z. B. angreifen). Fast wie Teleportation; nur ein Windstoß verrät es.
- **Kosten:** 1 Rouse Check. **Pool:** Dexterity + Athletics (oder nach Bedarf).
- Bei gefährlichem Gelände: Dexterity + Athletics, um nicht zu stolpern. Der Storyteller kann weitere Wettstreite verlangen (z. B. Wettlauf zu einem Objekt). Der Nutzer gilt bei Rundenbeginn als bereits im Nahkampf mit dem Ziel.
- **Beispiel (Buch):** Seo-Hee vs FBI-Agent mit Glock, 40 m: Dexterity + Athletics gegen Dexterity + Firearms; bei Gewinn greift sie (Brawl/Melee) vor dem Schuss an, sonst schießt er zuerst und sie greift danach an.
- **Dauer:** 1 Runde.

### Traversal
- Läuft/klettert auf beliebigen Flächen (auch senkrecht, über Wasser mit Anlauf). Keine Insekten-Haftung, Wasser nur laufbar (nicht gehen) für begrenzte Strecke mit Anlauf.
- **Kosten:** 1 Rouse Check. **Pool:** Dexterity + Athletics, Schwierigkeit 3 (geneigte Fläche mit Halt) bis 6 (glatte Vertikale, offenes Wasser).
- Margin 0 erreicht ein nahes Ziel, jeder Margin-Punkt ein weiteres. Faustregel Reichweite: über Wasser max. ca. 60 m oder 30 Stockwerke Wandhöhe.
- **Dauer:** 1 Runde.

## Stufe 4
### Draught of Elegance
- Das Blut überträgt temporär Celerity an Trinker (Schritt Richtung Blutbindung).
- **Kosten:** 1 Rouse Check. **System:** Trinken von einem Rouse Check Blut direkt vom Spender: Trinker erhält temporär Celerity = **halbe Celerity-Dots** (abgerundet) des Spenders und dieselben Nicht-Amalgam-Powers bis zu dieser Stufe.
- **Dauer:** 1 Nacht; bei Vampiren bis zur nächsten Fütterung oder Hunger 5.
- Gleiches Muster für [[Fortitude]] (Draught of Endurance) und [[Potence]] (Draught of Might).

### Unerring Aim (Amalgam: Auspex 2)
- Die Welt verlangsamt sich; Fernangriff (Wurf/Schuss) als ob das Ziel stillsteht.
- **Kosten:** 1 Rouse Check, vor einem Fernangriff. **System:** Ziel würfelt weder Ausweichen noch Verteidigung; Angriff gegen **Schwierigkeit 1**. Gegner mit Celerity 5 kann es neutralisieren, indem er einen eigenen Rouse Check macht (gleiche Geschwindigkeit).
- **Dauer:** 1 Angriff.

## Stufe 5
### Lightning Strike
- Schnell wie der Blick: Faust-/Nahkampfschlag ohne Verteidigungsmöglichkeit.
- **Kosten:** 1 Rouse Check, vor einem Brawl-/Melee-Angriff. **System:** Gegner würfelt nicht zum Ausweichen/Verteidigen; Angriff gegen **Schwierigkeit 1**. Celerity-5-Gegner kann mit eigenem Rouse Check neutralisieren.
- **Dauer:** 1 Angriff.

### Split Second
- Wahrnehmung holt die Bewegung ein; Spieler darf die ST-Erzählung "im vernünftigen Rahmen" übertrumpfen (durch die Tür vor dem Schließen, Hinterhalt umgehen, aus der Explosion rollen). Handlung realistisch, nur wenige Sekunden.
- **Kosten:** 1 Rouse Check. **System:** ST entscheidet, welche Skills geprüft werden. **Dauer:** ca. eine Aktion.

## Verknüpfungen
- [[Auspex]] (Voraussetzung für Unerring Aim), [[Potence]], [[Fortitude]], Clans - Übersicht (V5)

## Weitere Kräfte aus anderen Büchern
### Players Guide (V5 Players Guide S. 72-73)
- **2**: Kraft: Rush Job · Kosten, Dauer: 1 RC; Szene · Kern: Zeitraubende Arbeit in Rekordzeit, nicht offensiv nutzbar
- **3**: Kraft: Weaving · Voraussetzung / Amalgam: Rapid Reflexes · Kosten, Dauer: 1 RC; Szene · Kern: Geschosse ausweichen
- **4**: Kraft: Blurred Momentum · Kosten, Dauer: 1 RC je Runde · Kern: Schwer zu treffen, auch gegen unbewusste Angreifer
- **5**: Kraft: Unseen Strike · Voraussetzung / Amalgam: Blink; Obfuscate 4 · Kosten, Dauer: 2 RC; Dexterity + Celerity gegen Wits + Awareness; eine Runde · Kern: Verschwinden und sofort tödlich zuschlagen

### Gehenna War (V5 Gehenna War, Seitenzahlen je Kraft)
- **Celerity 1**: Kraft: **Fluent Swiftness** (S. 46) · Kosten: keine · Würfelpool / System: Bei Blood Surge für Dexterity oder Celerity darf der **Rouse Check neu gewürfelt** werden

## Quellen
- V5 Grundregelwerk S. 252-254
- V5 Players Guide S. 69-83
- V5 Companion S. 24-28 (Discipline Powers)
- V5 Companion S. 62-63 (Lingering Kiss Errata)
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Dominate$kbn$, array['Disziplinen','V5']::text[], $kbn$Gedankenkontrolle durch den Blick: Handlungen steuern, Erinnerungen verändern. Spitznamen: Snake Charming, Mesmerism, Mentis Imperium. Allgemeine Regeln: [[Disziplinen: Übersicht, Clans und Regeln]].

## Eckdaten
- **Typ:** Mental
- **Masquerade-Gefahr:** niedrig
- **Resonanz:** Phlegmatic (Unterwürfige und Dominante, Herren und Sklaven, Konzernchefs, Machtmenschen, Sektenführer und -anhänger)
- **Clans:** Malkavian, Tremere, Ventrue (siehe Clans - Übersicht (V5))
- **Risiko:** Bedroht Menschlichkeit (Humanity), Stains, Remorse, Degeneration, besonders bei Principles zu Freiheit oder Unversehrtheit des Menschen; kann Menschlichkeit (Humanity), Stains, Remorse, Degeneration-Stains verursachen.

## Allgemeine Regeln (Characteristics)
- Die meisten Powers brauchen **Blickkontakt**; er hält den Blick des Opfers, bis Befehle erteilt sind. Wer den Blick aktiv meidet: Wettstreit Resolve + Intimidation (Nutzer) vs Wits + Awareness (Ziel). Bei geschlossenen Augen/Augenbinde nicht möglich.
- Im Kampf oder in hektischen Situationen nur gegen Personen, die den Nutzer direkt angreifen oder mit ihm interagieren.
- Befehle müssen **verbal** gegeben werden (Opfer muss hören und Sprache verstehen), außer der Nutzer hat z. B. Telepathy ([[Auspex]] 5).
- Ohne **Terminal Decree** (Dominate 5) scheitern Befehle mit offensichtlichem Tod oder schweren Verletzungen automatisch. Bei sonstigem sozialem/körperlichem Schaden (z. B. sich in der Öffentlichkeit ausziehen) darf das Opfer widerstehen.
- Kein Informationsgewinn: Das Opfer ist eine willenlose Marionette (z. B. Compel "Sprich" = Wortsalat; "Erzähl, was du über den Attentäter weißt" wird zu "was du über den Attentäter weißt"). Keine Befehle, die das Opfer nicht auf Kommando könnte ("Schlaf!").
- Dominate soll eine von vielen Disziplinen bleiben, nicht die Universallösung.
- **Widerstand gegen Dominate:** Ein Vampir **niedrigerer (stärkerer) Generation** kann Dominate von höherer Generation durch Ausgeben von **1 Willpower** vollständig negieren.
- **Totalversagen** bei einer Dominate-Power: Nutzer kann dieses Ziel für den Rest der Story nicht mehr dominieren.

## Übersicht
- **1**: Power: Cloud Memory · Kosten: frei · Pool / Wettstreit: Charisma + Dominate vs Wits + Resolve (nur wenn widerstehend/Vampir) · Dauer: unbegrenzt
- **1**: Power: Compel · Kosten: frei · Pool / Wettstreit: Charisma + Dominate vs Intelligence + Resolve (nur bei Widerstand, Vampir, zweitem Befehl, Natur-widrig) · Dauer: max. 1 Szene
- **2**: Power: Mesmerize · Kosten: 1 Rouse Check · Pool / Wettstreit: Manipulation + Dominate vs Intelligence + Resolve · Dauer: bis erfüllt / Szenenende
- **2**: Power: Dementation (Amalgam Obfuscate 2) · Kosten: 1 Rouse Check pro Szene (je Opfer) · Pool / Wettstreit: Manipulation + Dominate vs Composure + Intelligence · Dauer: 1 Szene
- **3**: Power: The Forgetful Mind · Kosten: 1 Rouse Check · Pool / Wettstreit: Manipulation + Dominate vs Intelligence + Resolve · Dauer: unbegrenzt
- **3**: Power: Submerged Directive · Kosten: keine zusätzlichen · Pool / Wettstreit: wie Mesmerize · Dauer: passiv
- **4**: Power: Rationalize · Kosten: keine zusätzlichen · Pool / Wettstreit: Wits + Awareness (Diff. 5) für das Opfer · Dauer: unbegrenzt
- **5**: Power: Mass Manipulation · Kosten: 1 Rouse Check zusätzlich zur verstärkten Power · Pool / Wettstreit: gegen den stärksten Gegner der Gruppe · Dauer: wie verstärkte Power
- **5**: Power: Terminal Decree · Kosten: keine zusätzlichen (Humanity-Kosten) · Dauer: passiv

## Stufe 1
### Cloud Memory
- Mit "Forget!" vergisst das Opfer den aktuellen Moment und die letzten Minuten (verdeckt z. B. Aussaugen oder zufällige Begegnung). Keine neuen Erinnerungen; bei Nachfrage bemerkt das Opfer eine Lücke.
- **Kosten:** frei. **Pool:** Charisma + Dominate vs Wits + Resolve – kein Wurf gegen unvorbereiteten Sterblichen; Wurf gegen Widerstehende oder Vampire.
- **Dauer:** unbegrenzt.

### Compel
- Ein Ein-Aktions-Befehl (kurzer Satz), wortgetreu auszuführen, in einer Runde machbar. ST legt zweideutige Befehle ungünstig aus, oder sie verwirren das Opfer.
- **Kosten:** frei. **Pool:** Charisma + Dominate vs Intelligence + Resolve – kein Wurf gegen unvorbereiteten Sterblichen. Wettstreit bei Widerstand, bei bereits in derselben Szene dominiertem Opfer, gegen Vampire und bei Befehlen gegen die Natur des Opfers.
- **Dauer:** höchstens eine Szene.

## Stufe 2
### Mesmerize
- Komplexe Befehle, solange Blickkontakt und relative Ruhe da sind. Sofort und nach bestem Können auszuführen; **keine Bedingungen** ("falls du Henry siehst, gib ihm das Dokument" geht nicht, außer mit Submerged Directive).
- **Kosten:** 1 Rouse Check. **Pool:** Manipulation + Dominate vs Intelligence + Resolve – kein Wurf gegen unvorbereiteten Sterblichen; Wettstreit gegen Widerstehende, Vampire, Natur-widrige Befehle.
- **Dauer:** bis der Befehl erfüllt ist oder die Szene endet.

### Dementation (Amalgam: Obfuscate 2)
- Beiläufiges Gespräch; der Einfluss treibt das Opfer in Agitation, bis die inneren Dämonen übernehmen.
- **Kosten:** 1 Rouse Check pro Szene (je Opfer ein eigener). **Pool:** Manipulation + Dominate vs Composure + Intelligence.
- Nach Gesprächsbeginn aktivieren: In jeder Runde kann der Nutzer ein Individuum angreifen; Schaden = **Superficial Willpower**-Schaden. Sterblicher, der Impaired wird: Nervenzusammenbruch/psychotischer Schub je nach Persönlichkeit. Impaired Vampir: muss sofort einer **Compulsion** nach Wahl des Nutzers nachgeben.
- **Dauer:** 1 Szene.

## Stufe 3
### The Forgetful Mind
- Schreibt große Erinnerungsbereiche um (Nutzer beschreibt verbal die neuen Erinnerungen); braucht Blick und volle Aufmerksamkeit. Kein Einsehen der echten Erinnerungen.
- **Kosten:** 1 Rouse Check. **Pool:** Manipulation + Dominate vs Intelligence + Resolve (Wettstreit).
- Jeder Margin-Punkt: eine Erinnerung hinzufügen oder entfernen. Opfer erinnert sich vage; unter Befragung kann es zerfallen. Kritischer Gewinn: makelloser Abdruck.
- **Dauer:** unbegrenzt.

### Submerged Directive
- Bei Mesmerize ein posthypnotischer Befehl, der bis zu einem Auslöser (Datum, Person, Satz) ruht. Läuft nie ab; nur eine Suggestion pro Opfer.
- **System:** Wie Mesmerize, ST würfelt am besten verdeckt (man weiß erst bei Eintreten des Auslösers, ob es klappt). **Dauer:** passiv.

## Stufe 4
### Rationalize
- Opfer glauben, alles unter Dominate sei ihr freier Wille gewesen und verteidigen es, auch absurd. Langzeitnutzung kann schwere psychische Schäden verursachen.
- **System:** Bei Nachfrage kann das Opfer Wits + Awareness (Schwierigkeit 5) würfeln; Gewinn lässt es seine Aussage (und Sanity) hinterfragen. **Dauer:** unbegrenzt. Keine Zusatzkosten.

## Stufe 5
### Mass Manipulation
- Verstärkt eine andere Power auf eine ganze Gruppe (Befehle oder Erinnerungen), auch Vampire. Alle Opfer müssen die Augen des Nutzers sehen.
- **Kosten:** 1 Rouse Check zusätzlich zu den Kosten der verstärkten Power. **System:** Nötige Würfe gegen den **stärksten** Gegner der Gruppe. **Dauer:** wie verstärkte Power.

### Terminal Decree
- Befehle, die direkt zu Verletzung/Tod führen, scheitern nicht mehr automatisch, sondern müssen **resistiert** werden (Würfe laut Einzelpower). Sterbliche erschießen sich, springen vom Dach, schlucken Gift; Vampire laufen (mit Mühe) in Feuer oder Sonne.
- **Kosten:** kein zusätzlicher Hunger, aber potenziell schwere Menschlichkeit (Humanity), Stains, Remorse, Degeneration-Kosten. **Dauer:** passiv.

## Verknüpfungen
- Possession ([[Auspex]] 5) braucht Dominate 3; Irresistible Voice ([[Presence]] 4) braucht Dominate 1.
- Im Frenzy zählen Dominate-Widerstandspools +3 Würfel (siehe [[Disziplinen: Übersicht, Clans und Regeln]]).

## Weitere Kräfte aus anderen Büchern
### Players Guide (V5 Players Guide S. 73-74)
- **1**: Kraft: Slavish Devotion · Voraussetzung / Amalgam: Fortitude 1 · Kosten, Pool, Dauer: passiv · Kern: Schon Beherrschte sind gegen Dominate Dritter geschützt
- **2**: Kraft: Domitor's Favor · Kosten, Pool, Dauer: 1 RC; ein Monat · Kern: Blood-gebundener Thrall kann schwerer gegen den Herrn handeln
- **4**: Kraft: Ancestral Dominion · Voraussetzung / Amalgam: Mesmerize; Blood Sorcery 2 · Kosten, Pool, Dauer: 1 RC; Manipulation + Dominate gegen Resolve + Occult · Kern: Befehl ohne Blickkontakt und Worte
- **4**: Kraft: Implant Suggestion · Voraussetzung / Amalgam: Presence 1 · Kosten, Pool, Dauer: 1 RC; Manipulation + Dominate gegen Composure + Resolve; Szene · Kern: Ändert Haltung oder Persönlichkeit vorübergehend

### Companion (V5 Companion)
**Domitor's Favor (S. 25):** Ein blutgebundener Vorsklave kann sich nur schwer gegen den Herrn stellen. Defiance-Proben des Bundes laufen mit **-3 Würfeln**, Willenskraft darf nicht ausgegeben werden, und bei totalem Misserfolg **schwächt sich das Blutsband in diesem Monat nicht ab**. Siehe Blutsband (Blood Bond). Unter Tzimisce beliebt (Clan Tzimisce (Drachen, Old Clan)).

### Gehenna War (V5 Gehenna War, Seitenzahlen je Kraft)
- **Dominate 5**: Kraft: **Lethe's Call** (S. 46). Voraussetzung: Cloud Memory oder The Forgetful Mind · Kosten: 1 Rouse Check · Würfelpool / System: Manipulation + Dominate vs. Intelligence + Resolve; unvorbereitete Sterbliche können nicht widerstehen. Je Margin-Erfolg bis zu **eine Woche** Erinnerung löschen, ohne verbalen Befehl wahllos; mit Befehl alles über ein Individuum oder Ereignis der gleichen Zeit (auch über den Nutzer). Lücke leer lassen oder generisches Zeitgefühl (fällt bei Nachfrage auf) · Dauer: unbegrenzt

### The Black Hand, Sabbat (V5 The Black Hand, Seitenzahlen je Kraft)
- **Dominate 4 (47)**: Kraft: Tabula Rasa · Wirkung in Kürze: Wischt Gedächtnis, Name, Convictions, Touchstones, Ambition; Attribute, Fertigkeiten, Disziplinen bleiben. Dauerhaft, Erinnerungsschimmer bei Trauma möglich. Sehr grausam; meist Stains. · Kosten, Pool: 2 Rouse; erweiterter Wettstreit Resolve + Dominate gegen Composure + Resolve, 10 Erfolge

## Quellen
- V5 Grundregelwerk S. 254-257
- V5 Players Guide S. 69-83
- V5 Companion S. 24-28 (Discipline Powers)
- V5 Companion S. 62-63 (Lingering Kiss Errata)
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Fortitude$kbn$, array['Disziplinen','V5']::text[], $kbn$Übernatürliche Zähigkeit gegen körperliche und geistige Angriffe (Feuer, Sonne, Zwang). Spitznamen: Bricking Up, Stone Flesh, Resistentia. Allgemeine Regeln: [[Disziplinen: Übersicht, Clans und Regeln]].

## Eckdaten
- **Typ:** Physisch
- **Masquerade-Gefahr:** mittel (Augenzeugen sehen jemanden nach Kugelhagel aufstehen; Ausreden: Erinnerungsfehler, Spezialeffekt, "war auf Drogen")
- **Resonanz:** Melancholic (Überlebende von Krieg/Missbrauch/Unglück, Ausdauerläufer, Bergsteiger, Soldaten, Menschen mit starkem Immunsystem)
- **Clans:** Gangrel, Ventrue (siehe Clans - Übersicht (V5))

## Übersicht
- **1**: Power: Resilience · Kosten: frei · Dauer: passiv
- **1**: Power: Unswayable Mind · Kosten: frei · Pool / Wettstreit: – (Fortitude als Extrawürfel) · Dauer: passiv
- **2**: Power: Toughness · Kosten: 1 Rouse Check · Dauer: 1 Szene
- **2**: Power: Enduring Beasts (Amalgam Animalism 1) · Kosten: frei (Famulus) / 1 Rouse Check (andere) · Pool / Wettstreit: Stamina + Animalism, Diff. 3 (andere Tiere) · Dauer: 1 Szene
- **3**: Power: Defy Bane · Kosten: 1 Rouse Check · Pool / Wettstreit: Wits + Survival, Diff. 3 (reflexiv aktivieren) · Dauer: 1 Szene / bis verbraucht
- **3**: Power: Fortify the Inner Facade · Kosten: frei · Dauer: 1 Szene
- **4**: Power: Draught of Endurance · Kosten: 1 Rouse Check · Dauer: 1 Nacht / bis nächste Fütterung
- **5**: Power: Flesh of Marble · Kosten: 2 Rouse Checks · Dauer: 1 Szene
- **5**: Power: Prowess from Pain · Kosten: 1 Rouse Check · Dauer: 1 Szene

## Stufe 1
### Resilience
- **Kosten:** frei. **System:** Fortitude-Wert wird zur **Health-Leiste** addiert. **Dauer:** passiv.

### Unswayable Mind
- Resistenz gegen Überredung, Zwang, Einschüchterung, Verführung und jeden Versuch, den Geist gegen den Willen zu beeinflussen; auch gegen Dominate und Presence.
- **Kosten:** frei. **System:** Fortitude-Dots als Extrawürfel auf jeden Widerstandswurf. **Dauer:** passiv.

## Stufe 2
### Toughness
- Ignoriert Schaden, der andere Vampire behindert. Gibt keinen Schutz gegen Banes oder Aggravated Damage.
- **Kosten:** 1 Rouse Check. **System:** Fortitude des Verteidigers von jedem **Superficial**-Schaden abziehen, **vor dem Halbieren**; nie unter 1. **Dauer:** 1 Szene.

### Enduring Beasts (Amalgam: Animalism 1)
- Teilt Teil der Zähigkeit mit Tieren, die durch Animalism beeinflusst sind.
- **Kosten:** frei (für Famulus; automatisch), 1 Rouse Check für andere Tiere. **Pool:** Stamina + Animalism (nur andere Tiere), Schwierigkeit 3.
- Tiere erhalten **zusätzliche Health-Stufen = Fortitude-Dots** des Vampirs. Ein Tier pro Margin-Punkt. Bei Ende des Effekts zuerst unmarkierte Health entfernen (Tier kann sterben).
- **Dauer:** 1 Szene.

## Stufe 3
### Defy Bane
- Temporäre Resistenz gegen Feuer, Sonne und andere Dinge, die Final Death drohen.
- **Kosten:** 1 Rouse Check. **System:** Wandelt eine Anzahl Aggravated Damage gleich dem Fortitude-Wert in Superficial um, wenn sie erlitten werden. Der so umgewandelte Schaden kann für den Rest der Szene nicht geheilt werden. Gilt pro Szene, nicht pro Wunde oder Angriff.
- **Beispiel (Buch):** Fortitude 3: z. B. 2 Aggravated in einer Runde und 1 weiterer in der nächsten umwandeln, bis die Power verbraucht ist.
- Erneuerbar durch einen weiteren Rouse Check. **Reflexiv** aktivierbar beim Erhalten von Aggravated Damage: Wits + Survival, Schwierigkeit 3. Bei Fehlschlag keine Aktivierung; bei Gewinn erst dann Rouse Check zahlen.
- **Dauer:** 1 Szene oder bis verbraucht.

### Fortify the Inner Facade
- Schützt Gedanken und Emotionen vor übernatürlichem Eindringen; Geist wirkt leer, Aura flach.
- **Kosten:** frei. **System:** Erhöht die Schwierigkeit von Scry the Soul ([[Auspex]] 3), Telepathy ([[Auspex]] 5) und Ähnlichem um **die Hälfte des Fortitude-Werts (aufgerundet)**. Darf der Nutzer widerstehen, addiert er stattdessen den Fortitude-Wert zum Pool.
- **Dauer:** 1 Szene.

## Stufe 4
### Draught of Endurance
- Überträgt Fortitude per Blut (Fortitude-Gegenstück zu Draught of Elegance, siehe [[Celerity]]).
- **Kosten:** 1 Rouse Check. **System:** Trinken von einem Rouse Check Blut: temporäres Fortitude = halbe Dots (abgerundet) des Spenders; dieselben Powers bis zu dieser Stufe.
- **Dauer:** 1 Nacht; bei Vampiren bis zur nächsten Fütterung oder Hunger 5.

## Stufe 5
### Flesh of Marble
- Haut wird marmorhart, geschmeidig; fängt fast jeden Schlag ab.
- **Kosten:** 2 Rouse Checks. **System:** Ignoriert die **erste Schadensquelle jeder Runde**, auch Feuer, aber **nicht Sonnenlicht**. Bei Unklarheit entscheidet der ST nach Erzählung oder es wird die größte Einzelquelle der Runde ignoriert. Ein kritischer Gewinn bei einem Angriffswurf umgeht die Power.
- **Dauer:** 1 Szene.

### Prowess from Pain
- Verletzungen stärken den Vampir.
- **Kosten:** 1 Rouse Check. **System:** Keine Würfelabzüge mehr durch Health-Schaden (z. B. Impairment). Zusätzlich **+1 Dot auf ein Physisches Attribut pro Health-Stufe Schaden** (aggravated oder superficial); abgeleitete Werte bleiben unverändert. Attribute dürfen dadurch **Blood Surge + 6** nicht überschreiten.
- **Beispiel (Buch):** Blood Potency 3 = Blood Surge 2, also max. 8 (siehe Blutpotenz (Blood Potency)).
- **Dauer:** 1 Szene.

## Verknüpfungen
- [[Animalism]] (Enduring Beasts), [[Auspex]] (abgewehrte Powers), [[Dominate]] und [[Presence]] (Widerstand durch Unswayable Mind).

## Forbidden Religions (Ergänzung 2026-12-12)
- **Seal the Beast's Maw** (Level 3): 2 Rouse Checks; steigt der Hunger nicht, Hungerwirkungen für die Szene ignorieren; alle Pools minus halber (aufgerundet) aktueller Hunger, weitere Hungersteigerung = zusätzlich 1 Würfel Abzug; Pool 0 = Fury-Frenzy-Wurf. (V5 Forbidden Religions S. 44), siehe Forbidden Religions – Dreams of Golconda (Children of Salvation, Butterflies, Eremites, Hunters of the Golden Cicada).

## Weitere Kräfte aus anderen Büchern
### Players Guide (V5 Players Guide S. 74-75)
- **2**: Kraft: Earth's Perseverance · Kosten, Pool: 1 RC; Szene · Kern: Praktisch unbewegbar
- **2**: Kraft: Invigorating Vitae · Amalgam: Auspex 1 · Kosten, Pool: passiv · Kern: Eigenes Blut heilt Sterbliche schneller
- **3**: Kraft: Valeren · Amalgam: Auspex 1 · Kosten, Pool: 1 RC + Health; Intelligence + Fortitude · Kern: Heilt anderen Vampir
- **4**: Kraft: Gorgon's Scales · Kosten, Pool: 1 RC; bis Szenenende oder Resonance weg · Kern: Schutz je nach Resonance des getrunkenen Bluts

### Companion (V5 Companion)
**Valeren (S. 25):** Heilt einen anderen Vampir mit dem eigenen Blut. Die Marge heilt Superficial-Health-Schaden, oder 1 Aggravated je 3 Erfolge Marge. Eine Runde (oder eine Szene mit Schwierigkeit 0), nur auf andere, nur auf Vampire, einmal pro Nacht je Ziel. Weitere Ziele kosten Superficial-Health-Schaden in Höhe der **halben Marge**.

### Gehenna War (V5 Gehenna War, Seitenzahlen je Kraft)
- **Fortitude 1**: Kraft: **Fluent Endurance** (S. 46) · Kosten: keine · Würfelpool / System: wie oben für Stamina oder Fortitude

## Quellen
- V5 Grundregelwerk S. 258-260
- V5 Players Guide S. 69-83
- V5 Companion S. 24-28 (Discipline Powers)
- V5 Companion S. 62-63 (Lingering Kiss Errata)
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Obfuscate$kbn$, array['Disziplinen','V5']::text[], $kbn$Unsichtbar-Bleiben, Tarnung, Verkleidung durch niedrigschwellige Suggestion. Spitznamen: Stealth Mode, Cloaking, Veiling, Occulto. Allgemeine Regeln: [[Disziplinen: Übersicht, Clans und Regeln]].

## Eckdaten
- **Typ:** Mental
- **Masquerade-Gefahr:** niedrig (Verbergen ist der Sinn der Disziplin)
- **Resonanz:** Melancholic (Ignorierte, Obdachlose, Depressive, Spione, Taschendiebe, Diener, Roadies)
- **Clans:** Malkavian, Nosferatu (siehe Clans - Übersicht (V5))

## Allgemeine Regeln
- Obfuscate wirkt durch niedrigstufige Mesmerisierung: Beobachter sehen den Vampir, ihr Verstand blendet ihn aus. Weichen unbewusst aus, rationalisieren bei Nachfrage. Wirkt auf **alle fünf Sinne**, sofern nichts anderes steht.
- **Grenzen:** Die Illusion scheitert, wenn der Beobachter den Nutzer nicht ignorieren kann oder in die Enge getrieben wird (versperrte Tür). Gewalt, erhobene Stimme, misslungene Taschendiebstähle und erhobene Waffen gefährden die Fassade; Flüstern geht.
- **Keine Wirkung gegen Maschinen** (Kameras, Detektoren), außer Ghost in the Machine.
- **Entdeckung:**
- Sense the Unseen ([[Auspex]] 1): Wits oder Resolve + Auspex vs Wits + Obfuscate.
- Wer auf sich aufmerksam macht, wird per Wettstreit Wits + Awareness (aktiv Suchende: Resolve + Awareness) vs Wits + Stealth erkannt.
- Gilt auch für Überraschungsangriffe: Das Opfer hat stets eine Chance, die Gefahr einen Moment vorher zu spüren.

## Übersicht
- **1**: Power: Cloak of Shadows · Kosten: frei · Dauer: 1 Szene
- **1**: Power: Silence of Death · Kosten: frei · Dauer: 1 Szene
- **2**: Power: Unseen Passage · Kosten: 1 Rouse Check · Pool / Wettstreit: – (Entdeckung nur bei Aufmerksamkeit) · Dauer: 1 Szene / bis Entdeckung
- **3**: Power: Ghost in the Machine · Kosten: keine zusätzlichen · Pool / Wettstreit: – (+3 Diff. für Identifikation, +3 Würfel gegen Überwachung) · Dauer: wie genutzte Power
- **3**: Power: Mask of a Thousand Faces · Kosten: 1 Rouse Check · Dauer: 1 Szene
- **4**: Power: Conceal (Amalgam Auspex 3) · Kosten: 1 Rouse Check · Pool / Wettstreit: Intelligence + Obfuscate (Diff. 2-6) · Dauer: 1 Nacht + 1 pro Margin
- **4**: Power: Vanish (Voraussetzung: Cloak of Shadows) · Kosten: wie verstärkte Power · Pool / Wettstreit: Wits + Obfuscate vs Wits + Awareness · Dauer: wie verstärkte Power
- **5**: Power: Cloak the Gathering · Kosten: 1 Rouse Check zusätzlich · Dauer: wie verstärkte Power
- **5**: Power: Impostor's Guise (Voraussetzung: Mask of a Thousand Faces) · Kosten: 1 Rouse Check · Pool / Wettstreit: Wits + Obfuscate (Diff. 4), Manipulation + Performance · Dauer: 1 Szene

## Stufe 1
### Cloak of Shadows
- Stillstehend verschmilzt der Nutzer mit der Umgebung. Braucht Deckung, kein Geräusch, keine Bewegung; nur mechanische oder übernatürliche Mittel entdecken ihn.
- **Kosten:** frei. **System:** allgemeine Obfuscate-Regeln. Endet bei Bewegung oder Entdeckung. **Dauer:** 1 Szene.

### Silence of Death
- Beliebt bei den Banu Haqim; vollständige Stille der Person (Schritte, Kleidung, kleine Zusammenstöße). Wirkt nur auf das Gehör, aber robuster als normales Obfuscate; nicht gegen Mikrofone.
- **Kosten:** frei. Macht den Nutzer undetektierbar, wenn ein Beobachter ihn nur per Geräusch wahrnehmen könnte. Geräusche außerhalb des persönlichen Bereichs (Werfen, Türen knallen) bleiben. Sonst entdeckt nur Sense the Unseen. **Dauer:** 1 Szene.

## Stufe 2
### Unseen Passage
- Bewegt sich versteckt und funktional unsichtbar.
- **Kosten:** 1 Rouse Check. **System:** Wirkt automatisch, solange keine starken Gerüche und nichts lauter als ein Flüstern. Nur bei gelenkter Aufmerksamkeit darf der Beobachter einen Entdeckungswurf machen. Funktioniert **nicht**, während der Nutzer aktiv beobachtet wird (scheitert automatisch). **Dauer:** 1 Szene oder bis zur Entdeckung.

## Stufe 3
### Ghost in the Machine
- Obfuscate wirkt über Bildschirme: live unsichtbar/maskiert; in Aufnahmen leicht verwischt; automatische Überwachung glitcht.
- **Kosten:** keine zusätzlichen. **System:** Live-Feed wie persönliche Anwesenheit. In Foto/Film während aktivem Obfuscate: Beobachter erhält **+3 Schwierigkeit** beim Identifizieren. Nutzer erhält **+3 Würfel**, um automatisierte Überwachung zu umgehen. **Dauer:** wie die genutzte Power.

### Mask of a Thousand Faces
- Erscheint als unauffälliger Fremder, der hierhergehört; interaktionsfähig. Funktioniert nur bei plausibler Anwesenheit (nicht bei Feindseligen/Niemanderwartenden). Kein Identitätsnachweis.
- **Kosten:** 1 Rouse Check. **System:** kein Wurf. Sichtbares Gesicht der gleichen Geschlecht/Größe/Statur, Kleidung der Umgebung angepasst (Nachtwächter im Büro, Overall im Werk). Sense the Unseen durchschaut es.
- **Dauer:** 1 Szene.

## Stufe 4
### Conceal (Amalgam: Auspex 3)
- Verbirgt ein unbewegliches Objekt (Tür, Auto, kleines Haus) durch hypnotischen Effekt; Leute ignorieren es. Verbirgt auch Inhalt (Personen im Auto), solange der Betrachter draußen bleibt. Nicht größer als ein zweistöckiges Haus, nicht selbstbewegende Objekte.
- **Kosten:** 1 Rouse Check. **Pool:** Intelligence + Obfuscate, Schwierigkeit 2 (Ring in Schublade) bis 6 (Haus auf offenem Platz). Berührung nötig.
- Dauer eine Nacht, +1 Nacht pro Margin-Punkt. Entdeckung per Sense the Unseen: Wits + Auspex vs Intelligence + Obfuscate des Nutzers.

### Vanish (Voraussetzung: Cloak of Shadows)
- Aktiviert Cloak of Shadows und Unseen Passage auch **unter direkter Beobachtung**; der Vampir "verschwindet", die Erinnerung wird neblig.
- **Kosten:** wie die verstärkte Power. **Pool:** Wits + Obfuscate vs Wits + Awareness (gegen Sterbliche).
- Gewinn: Beobachter zweifelt, ob der Vampir je da war. Kritischer Gewinn: völlig aus der Erinnerung gelöscht. Wirkt nicht auf Erinnerungen von Vampiren, aber jeder Gewinn verbirgt wie bei unbeobachteter Aktivierung. Nur **einmal pro Szene**.
- **Dauer:** wie die verstärkte Power.

## Stufe 5
### Cloak the Gathering
- Obfuscate für Begleiter.
- **Kosten:** 1 Rouse Check zusätzlich zu den Kosten der erweiterten Power. **System:** Beliebige bekannte Obfuscate-Power wirkt auf **Wits** weitere willige Personen, plus eine pro weiterem Rouse Check. Jedes Mitglied zählt als hätte es die Power auf sich selbst genutzt, mit dem Obfuscate-Wert des Nutzers. Mitglieder sehen einander. Wird ein anderer enttarnt, bleibt der Rest verborgen; wird der Nutzer enttarnt, alle.
- **Dauer:** wie die erweiterte Power.

### Impostor's Guise (Voraussetzung: Mask of a Thousand Faces)
- Nachahmen eines konkreten Individuums beliebiger Statur und Geschlechts (nur menschlich, keine Tierform).
- **Kosten:** 1 Rouse Check. **Pool:** Wits + Obfuscate (verdeckt, Schwierigkeit 4) sowie Manipulation + Performance (Sprache/Manieren).
- Vorbereitung: mind. 5 Minuten Gesicht aus mehreren Winkeln; weitere 10 Minuten für Stimme und Manieren. Misslingen: Nahestehende bemerken sofort etwas. Gewinn: überzeugende Illusion, dann Manipulation + Performance. Kritischer Gewinn: perfekt, kein weiterer Wurf. Sense the Unseen durchschaut sie.
- **Dauer:** 1 Szene.

## Verknüpfungen
- [[Auspex]] (Sense the Unseen, Conceal-Voraussetzung), [[Dominate]] (Dementation braucht Obfuscate 2), [[Animalism]] (Unliving Hive braucht Obfuscate 2).

## Forbidden Religions (Ergänzung 2026-12-12)
- **Ghost's Passing** (Level 2, Amalgam Animalism 1): Tiere unter dem Einfluss des Anwenders hinterlassen keine mundane Spur; Sense the Unseen (Auspex 1) erkennt sie weiter. Kosten 1 Rouse Check, Dauer eine Session. (V5 Forbidden Religions S. 18-19), siehe Forbidden Religions – Pathways to Power (Shattered Spear, Withered Ones, Shepherds of Ur-Shulgi, Praesidium).

## Weitere Kräfte aus anderen Büchern
### Players Guide (V5 Players Guide S. 76-78)
- **2**: Kraft: Chimerstry · Amalgam: Presence 1 · Kosten, Pool, Dauer: 1 RC; Manipulation + Obfuscate gegen Composure + Wits; eine Runde · Kern: Kurze Halluzination eines Sinns
- **3**: Kraft: Fata Morgana · Amalgam: Presence 2 · Kosten, Pool, Dauer: 1 RC; Manipulation + Obfuscate; Szene · Kern: Ausgearbeitete Halluzination für alle in der Nähe
- **3**: Kraft: Mental Maze · Amalgam: Dominate 1 · Kosten, Pool, Dauer: 1 oder 3 RC; Charisma + Obfuscate gegen Wits + Resolve; eine Nacht · Kern: Opfer verliert Orientierung in der Umgebung
- **3**: Kraft: Mind Masque · Amalgam: Dominate 2 · Kosten, Pool, Dauer: 1 RC; Intelligence + Obfuscate; Szene · Kern: Falsche Persona gegen Gedanken- und Aura-Lesen

### Companion (V5 Companion)
**Chimerstry (S. 25-26):** Kurze Halluzination für einen einzelnen Sinn, nicht mehr als etwas im Augenwinkel oder eine ferne Stimme (kein gefälschter Ausweis). Unvorbereitete Ziele in Sichtlinie verlieren **2 Würfel** auf ihre nächste Handlung; wer Composure + Wits verfehlt, verliert die nächste aktive Handlung (verteidigen geht mit -2). Nicht aufnehm- oder übertragbar. Die Kraft ist nicht offensichtlich, auch aufgedeckt verrät sie den Urheber nicht.

**Fata Morgana (S. 26):** Aufwendige Halluzinationen für beliebig viele Zeugen, die den Anwender sehen können (oder umgekehrt); er muss danach nicht anwesend bleiben. Schwierigkeit = **1 + Zahl der angesprochenen Sinne** (audiovisuell 3, alle fünf Sinne 6); +1 für raumgroße, +2 für hausgroße Illusionen usw. Grenzen: Visuelle Effekte sind eigene Objekte, sie maskieren nichts, blockieren nie ganz die Sicht, haben keinen realen Effekt (kein Schaden, keine Blendung) und werden nicht gefilmt. Aufdeckung: Intelligence + Awareness gegen Manipulation + Presence des Anwenders; Interaktion mit der Illusion beendet sie für alle. Als Amalgam gilt Presence 2.

### Gehenna War (V5 Gehenna War, Seitenzahlen je Kraft)
- **Obfuscate 1**: Kraft: **Ensconce** (S. 46-47) · Kosten: keine · Würfelpool / System: Versteckt kleine Gegenstände in Händen/am Körper, Anzahl = Obfuscate-Wertung; Sterbliche übersehen gefährliche oder deplatzierte Objekte; Sense the Unseen u. ä. dürfen wahrnehmen; keine offen sichtbaren Objekte, keine Lebewesen · Dauer: eine Szene
- **Obfuscate 2**: Kraft: **Cache** (S. 47). Voraussetzung: Ensconce · Kosten: 1 Rouse Check · Würfelpool / System: Ensconce wirkt auf Objekte durch bloße Berührung ohne dauernden Kontakt; Szene, mit zweitem Rouse Check bis Morgengrauen · Dauer: Szene oder bis Dämmerung
- **Obfuscate 5**: Kraft: **Bloodform** (S. 47). Amalgam: Blood Sorcery 2 · Kosten: 1 Rouse Check · Würfelpool / System: Amorphe Blutmasse (oder Teilverwandlung); konventionelle Waffen inkl. Pflöcke wirkungslos, Sonne/Feuer wirken normal; durch Ritzen, Wände/Decken; feine Bedienung von Elektronik/Flüssigkeiten Difficulty +2; Disziplinen ohne Augenkontakt/Sprechen nutzbar, Rouse Check für Augen, Stimmapparat, Gliedmaßen. Bewusstsein folgt dem größten Teil; **+1 Hunger je verlorener Gliedmaße**; verzehrtes Blut bindet normal, ist aber nicht kontrollierbar · Dauer: Szene oder bis beendet

### The Black Hand, Sabbat (V5 The Black Hand, Seitenzahlen je Kraft)
- **Obfuscate 3 (48)**: Kraft: Mask of Isolation (Amalgam Dominate 1; Voraussetzung Mask of a Thousand Faces) · Wirkung in Kürze: Zwingt dem ahnungslosen Opfer den Mask-Effekt auf; niemand erkennt es mehr. Endet, sobald das Opfer es erfährt. Meist Stains. · Kosten, Pool: 1 Rouse; Manipulation + Obfuscate gegen Charisma + Insight

### Blood-Stained Love (V5 Blood-Stained Love)
**Obfuscate 2: Doubletalk** (S. 152, Amalgam Auspex 1)
Der Anwender legt in seine Worte eine geheime Botschaft von höchstens einem Satz, die nur ein bestimmter Zuhörer versteht. Bystander bemerken sie nur, wenn ihr **Wits + Auspex** den **Composure + Obfuscate** des Anwenders schlägt. Dauer: eine Äußerung. Buchbeispiel: vor den Augen der Prinzessin mit ihrem Freund flirten.

## Quellen
- V5 Grundregelwerk S. 260-263
- V5 Players Guide S. 69-83
- V5 Companion S. 24-28 (Discipline Powers)
- V5 Companion S. 62-63 (Lingering Kiss Errata)
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Potence$kbn$, array['Disziplinen','V5']::text[], $kbn$Blutgetragene Kraft jenseits aller Sterblichen. Spitznamen: Hulking, Blood's Might, Percutio. Allgemeine Regeln: [[Disziplinen: Übersicht, Clans und Regeln]].

## Eckdaten
- **Typ:** Physisch
- **Masquerade-Gefahr:** mittel bis hoch ("Hysterische Stärke" erklärt kleinere Anwendungen; bei geborstenem Pflaster nicht mehr)
- **Resonanz:** Choleric (Starke, Athleten, Fitnessstudio-Fans, Ringer, Bauarbeiter, Holzfäller, Hafenarbeiter)
- **Clans:** Brujah, Nosferatu (siehe Clans - Übersicht (V5))

## Übersicht
- **1**: Power: Lethal Body · Kosten: frei · Dauer: passiv
- **1**: Power: Soaring Leap · Kosten: frei · Dauer: passiv
- **2**: Power: Prowess · Kosten: 1 Rouse Check · Dauer: 1 Szene
- **3**: Power: Brutal Feed · Kosten: frei · Pool / Wettstreit: (Brawl-Angriff mit Fangzähnen) · Dauer: 1 Fütterung
- **3**: Power: Spark of Rage (Amalgam Presence 3) · Kosten: 1 Rouse Check · Pool / Wettstreit: Manipulation + Potence (vs Composure + Intelligence) · Dauer: 1 Szene
- **3**: Power: Uncanny Grip · Kosten: 1 Rouse Check · Pool / Wettstreit: – (Skill-Tests zum Klettern automatisch) · Dauer: 1 Szene
- **4**: Power: Draught of Might · Kosten: 1 Rouse Check · Dauer: 1 Nacht / bis nächste Fütterung
- **5**: Power: Earthshock · Kosten: 2 Rouse Checks · Pool / Wettstreit: Dexterity + Athletics (Diff. 3, Gegner) · Dauer: 1 Nutzung
- **5**: Power: Fist of Caine · Kosten: 1 Rouse Check · Dauer: 1 Szene

## Stufe 1
### Lethal Body
- Unbewaffnete Angriffe können gegen Sterbliche **Aggravated Health Damage** verursachen (wahlweise). Ignorieren **1 Rüstungsstufe pro Potence-Stufe**.
- **Kosten:** frei. **Dauer:** passiv.

### Soaring Leap
- Sprung **3 m × Potence vertikal** und **5 m × Potence horizontal**, ohne Anlauf.
- **Kosten:** frei. **Dauer:** passiv.

## Stufe 2
### Prowess
- Potence-Wert wird zum **unbewaffneten Schadenswert** und zu **Strength-Würfen/Kraftakten** addiert.
- **Kosten:** 1 Rouse Check. **Dauer:** 1 Szene.

## Stufe 3
### Brutal Feed ("Savage Kiss")
- Entleert einen Menschen in Sekunden (meist eine Runde); zerfetzt dabei innerlich.
- **Kosten:** frei. **System:** Jeder gestillte Hunger-Punkt verursacht 1 **Aggravated Health Damage** am Opfer. Gegen Vampire nur Superficial (tote, träge Organe). Im Kampf unmittelbar nach erfolgreichem Brawl-Angriff mit Fangzähnen: erst Bissschaden, dann dieser Schaden. **Rüstung schützt nicht.**
- Storyteller kann **Stains** vergeben (Menschlichkeit (Humanity), Stains, Remorse, Degeneration, S. 239).
- **Dauer:** 1 Fütterung.

### Spark of Rage (Amalgam: Presence 3)
- Entfacht Wut/Frenzy bei Zuschauern. Vorsicht, dass die Menge sich nicht gegen den Nutzer wendet.
- **Kosten:** 1 Rouse Check. **Pool:** Manipulation + Potence.
- Addiert Potence zu Versuchen, eine Person/Menge zu Gewalt aufzustacheln. Außerdem: Wettstreit Manipulation + Potence vs Composure + Intelligence eines anderen Vampirs; bei Gewinn muss dieser einen **Fury-Frenzy-Test mit Schwierigkeit 3** machen.
- **Dauer:** 1 Szene.

### Uncanny Grip
- Krallt Finger/Zehen in fast jede Oberfläche; klettern und an Wänden/Decken hängen. Hinterlässt sichtbare Spuren/Schäden (Brute Force, kein Haften).
- **Kosten:** 1 Rouse Check. **System:** Bei nicht-metallischen Oberflächen automatischer Erfolg auf Skill-Tests zum Klettern. Weiche Metalle (Kupfer/Bronze) nach ST-Ermessen. Dünne Glasflächen (nicht moderne Glasfassaden) können zerbrechen. Hängen bis zu 1 Szene; an den Füßen nur Barfüßige.
- Spuren auffindbar mit Intelligence + Investigation, Schwierigkeit 2 (auf Glas ohne Wurf).
- **Dauer:** 1 Szene.

## Stufe 4
### Draught of Might
- Überträgt Potence per Blut (analog Draught of Elegance, siehe [[Celerity]]).
- **Kosten:** 1 Rouse Check. **System:** Trinken von einem Rouse Check Blut: temporäres Potence = halbe Dots (abgerundet) des Spenders; dieselben Powers bis zu dieser Stufe.
- **Dauer:** 1 Nacht; bei Vampiren bis zur nächsten Fütterung oder Hunger 5.

## Stufe 5
### Earthshock
- Faust/Fuß in den Boden; Schockwelle wirft Gegner um. Kann das Haus zum Einsturz bringen.
- **Kosten:** 2 Rouse Checks. **System:** Ohne Treffer-Wurf. Alle im **5-m-Radius** würfeln Dexterity + Athletics (Schwierigkeit 3); Vorbereitete (z. B. Begleiter) verschieben das Ergebnis um eine Stufe nach oben.
- Kritischer Gewinn: kein Effekt.
- Gewinn: aus dem Gleichgewicht, verliert aktuelle Aktion.
- Fehlschlag: fällt zu Boden, verliert aktuelle Aktion und muss eine Runde zum Aufstehen aufwenden.
- Erhebliche Kollateralschäden (Boden reißt, Möbel/Spiegel brechen, Zwischendecken können einbrechen). Nur **einmal pro Szene**.
- **Dauer:** 1 Nutzung.

### Fist of Caine
- Bloße Hände verursachen **Aggravated Health Damage** gegen Sterbliche und Übernatürliche (Brawl); reißt Körper auseinander, Herzen heraus, köpft.
- **Kosten:** 1 Rouse Check. **Dauer:** 1 Szene.

## Verknüpfungen
- [[Presence]] (Spark of Rage), [[Celerity]], [[Fortitude]], Menschlichkeit (Humanity), Stains, Remorse, Degeneration (Stains).

## Weitere Kräfte aus anderen Büchern
### Players Guide (V5 Players Guide S. 79)
Relentless Grasp (2, 1 RC, Szene: kaum lösbarer Griff), Wrecker (3, Voraussetzung Prowess, kostenlos: Gegenstände zertrümmern), Crash Down (4, Voraussetzung Soaring Leap, 1 RC, Strength + Potence: Landung verursacht Schaden), Subtle Hammer (5, kostenlos, passiv: Potence-Kraft auch in kleinen Gesten).

### Gehenna War (V5 Gehenna War, Seitenzahlen je Kraft)
- **Potence 1**: Kraft: **Fluent Strength** (S. 47) · Kosten: keine · Würfelpool / System: wie oben für Strength oder Potence

## Quellen
- V5 Grundregelwerk S. 263-266
- V5 Players Guide S. 69-83
- V5 Companion S. 24-28 (Discipline Powers)
- V5 Companion S. 62-63 (Lingering Kiss Errata)
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Presence$kbn$, array['Disziplinen','V5']::text[], $kbn$Beeinflusst die **Emotionen** (nicht den Verstand): Anziehung, Ehrfurcht, Furcht, Hingabe. Spitznamen: Superstardom, Enthrallment, Sublimitas. Allgemeine Regeln: [[Disziplinen: Übersicht, Clans und Regeln]].

## Eckdaten
- **Typ:** Mental
- **Masquerade-Gefahr:** niedrig bis mittel (Betroffene bemerken oft nicht, dass sie beeinflusst wurden)
- **Resonanz:** Sanguine (Schöne und Lüsterne, Verliebte, Models/Schauspieler, mitreißende Redner, Influencer)
- **Clans:** Brujah, Toreador, Ventrue (siehe Clans - Übersicht (V5))

## Allgemeine Regeln
- Opfer bleiben bei Bewusstsein (anders als bei [[Dominate]]), stehen aber nicht unter direkter Kontrolle und sind unberechenbar.
- Das Ziel muss in **physischer Gegenwart** oder zumindest in Hörweite sein. Keine elektronische Übertragung außer mit **Star Magnetism** (Presence 5).
- Entdeckung der Nutzung sehr schwer, höchstens mit Sense the Unseen ([[Auspex]] 1) und gezielter Suche.
- Presence-Effekte **stapeln nicht**: Awe und Entrancement gleichzeitig addieren den Presence-Wert nur einmal zu Persuasion-Pools.
- **Im Kampf** wirken nur **Dread Gaze** und **Majesty**; Charme hilft nichts, wenn jemand deine Verletzung will.

## Übersicht
- **1**: Power: Awe · Kosten: frei · Pool / Wettstreit: Manipulation + Presence vs Composure + Intelligence (Widerstand) · Dauer: 1 Szene / bis beendet
- **1**: Power: Daunt · Kosten: frei · Pool / Wettstreit: – (Angreifer: Resolve + Composure, Diff. 2) · Dauer: 1 Szene / bis beendet
- **2**: Power: Lingering Kiss · Kosten: frei · Pool / Wettstreit: – (Opfer: Willpower, Diff. = Presence) · Dauer: bis erfolgreich widerstanden
- **3**: Power: Dread Gaze · Kosten: 1 Rouse Check · Pool / Wettstreit: Charisma + Presence vs Composure + Resolve · Dauer: 1 Runde
- **3**: Power: Entrancement · Kosten: 1 Rouse Check · Pool / Wettstreit: Charisma + Presence vs Composure + Wits · Dauer: 1 Stunde + 1 pro Margin
- **4**: Power: Irresistible Voice (Amalgam Dominate 1) · Kosten: keine zusätzlichen · Dauer: passiv
- **4**: Power: Summon · Kosten: 1 Rouse Check · Pool / Wettstreit: Manipulation + Presence vs Composure + Intelligence · Dauer: 1 Nacht
- **5**: Power: Majesty · Kosten: 2 Rouse Checks · Pool / Wettstreit: Charisma + Presence vs Composure + Resolve · Dauer: 1 Szene
- **5**: Power: Star Magnetism · Kosten: 1 zusätzlicher Rouse Check · Dauer: wie genutzte Power

## Stufe 1
### Awe
- Aufmerksamkeit wird unwillkürlich angezogen; Zuhörer stimmen eher zu. Keine Verliebtheit, aber überzeugend.
- **Kosten:** frei. **System:** Presence-Wert zu Persuasion-/Performance-Pools und anderen Charisma-Würfen (ST-Ermessen). Wer bemerkt, dass er beeinflusst wird, kann widerstehen: Composure + Intelligence vs Manipulation + Presence des Nutzers. Gewinn: Widerstand für eine Szene; kritischer Gewinn: immun für die ganze Nacht. Nach Ende kehren Meinungen zurück.
- **Dauer:** 1 Szene oder bis absichtlich beendet.

### Daunt
- Bedrohliche Aura; Sterbliche meiden die Aufmerksamkeit, Vampire überlegen es sich.
- **Kosten:** frei. **System:** Presence-Wert zu Intimidation. Wer den Nutzer angreifen will, braucht einen **Resolve + Composure**-Wurf, Schwierigkeit 2.
- Awe und Daunt gleichzeitig nicht möglich. **Dauer:** 1 Szene oder bis beendet.

## Stufe 2
### Lingering Kiss
- Der Kuss macht Sterbliche süchtig: Besessenheit, Wiederkehr zum Vampir; mögliche Anämie, Selbstverletzung, Tod. Nützlich für den Aufbau einer Herde.
- **Kosten:** frei; pro Fütterung wählbar. **System:** Addiert Presence-Würfel zu Charisma-gestützten Pools gegen das gebissene Opfer. Das Opfer darf **wöchentlich** einen Willpower-Test (Schwierigkeit = Presence des Nutzers) machen. Drei aufeinanderfolgende Gewinne oder ein kritischer Gewinn brechen den Effekt.
- **Dauer:** bis erfolgreich widerstanden.

## Stufe 3
### Dread Gaze
- Kurzes Enthüllen der vampirischen Natur: Fangzähne, Raubtier-Grimasse. Verängstigt ein einzelnes Ziel.
- **Kosten:** 1 Rouse Check. **Pool:** Charisma + Presence vs Composure + Resolve.
- **Fehlschlag:** Sterbliche handeln nur zur Selbstverteidigung, weichen eine Runde zurück; Vampire unbeeinflusst.
- **Gewinn:** Sterbliche fliehen. Vampire können eine Runde nur zur Selbstverteidigung handeln, außer sie geben **Willpower = Gewinnmargin** (mind. 1) aus.
- **Kritischer Gewinn:** Sterbliche erstarren/krümmen sich. Vampire müssen einen **Terror-Frenzy-Test** (Schwierigkeit 3) machen; bei Gewinn trotzdem wie oben betroffen.
- **Dauer:** 1 Runde.

### Entrancement
- Rapide Faszination/Verliebtheit in einer Person (wie Idol-Treffen). Das Opfer bemüht sich um Wohlwollen, schadet sich oder Geliebten aber nicht.
- **Kosten:** 1 Rouse Check. **Pool:** Charisma + Presence vs Composure + Wits.
- Aufmerksamkeit des Ziels nötig. Wirkt etwa **1 Stunde + 1 pro Margin-Punkt**. Kann unbegrenzt erneuert werden; ein Fehlschlag beendet es und macht das Ziel für die Nacht immun.
- Nach Erfolg: Presence-Würfel zu allen Social-Pools gegen das Ziel. Bitten, die offensichtlich schaden oder den **Tenets** des Opfers widersprechen, scheitern und erfordern sofort einen erneuten Kraftwurf (sonst fällt Entrancement).
- **Dauer:** 1 Stunde + 1 pro Margin-Punkt.

## Stufe 4
### Irresistible Voice (Amalgam: Dominate 1)
- Die Stimme allein genügt, um [[Dominate]]-Powers einzusetzen (keine Blickkontakt-Pflicht mehr). Nicht über elektronische Medien (Telefon, TV, Türsprechanlage).
- **Kosten:** keine zusätzlichen. **Dauer:** passiv.

### Summon
- Ruft eine Person (Sterblicher/Vampir) herbei, auf die Awe, Entrancement oder Majesty gewirkt hat oder die mindestens einmal Blut des Nutzers gekostet hat. Das Ziel kennt den Rufer und seinen Standort. Wirkt eine Nacht; erneuerbar.
- Gerufene spüren den Zug und versuchen, hinzukommen, ohne sich körperlich/finanziell zu gefährden (Haus verkaufen oder Wichtiges verpassen tun sie nicht, normale Pflichten schon).
- **Kosten:** 1 Rouse Check. **Pool:** Manipulation + Presence vs Composure + Intelligence. 5 Minuten Konzentration. Gewinn: Ziel hört den Ruf, kann folgen oder nicht. Kritischer Gewinn: Ziel kommt so schnell wie möglich (außer bei unmittelbarem Risiko).
- **Dauer:** 1 Nacht.

## Stufe 5
### Majesty
- Menschliche Majestät, Schrecken oder absoluter Befehl; alle Betrachter können nur starren oder fliehen.
- **Kosten:** 2 Rouse Checks. **Pool:** Charisma + Presence vs Composure + Resolve.
- Jeder, der gegen den Nutzer handeln will (außer zur Selbsterhaltung), muss einen Wettstreit Composure + Resolve vs Charisma + Presence gewinnen. Gewinn: **1 Runde Freiheit + 1 pro Margin**. Nur ein **kritischer Gewinn** widersteht der ganzen Szene.
- **Dauer:** 1 Szene.

### Star Magnetism
- Awe, Daunt und Entrancement wirken auch über **Live-Feeds und Telefone**. Aufzeichnungen nicht. Bei Entrancement muss der Name des Opfers klar genannt werden (nur eine Person); andere Zuschauer finden den Nutzer nur charmant.
- **Kosten:** 1 zusätzlicher Rouse Check. **Dauer:** wie die genutzte Power.

## Verknüpfungen
- [[Dominate]] (Irresistible Voice), [[Potence]] (Spark of Rage braucht Presence 3), [[Auspex]], [[Fortitude]] (Unswayable Mind).

## Weitere Kräfte aus anderen Büchern
### Players Guide (V5 Players Guide S. 80)
Eyes of the Serpent (1, Amalgam Protean 1, kostenlos, Charisma + Presence gegen Wits + Composure: lähmt Blick, auch Vampire kurz), Melpominee (2, kostenlos: Sirenenstimme, nicht über Aufnahmen), Thrown Voice (3, Amalgam Auspex 1, 1 RC, Szene: Stimme kommt aus beliebigem Punkt in Sicht), Suffuse the Edifice (4: Awe, Daunt und Majesty wirken durch ein ganzes Gebäude).

### Companion (V5 Companion)
Ersetzt die Fassung im Grundregelwerk (Companion nennt auch das aktuelle Errata-Dokument). Kostenlos, einsetzbar bei jeder Fütterung, die mindestens 1 Hunger stillt. Das Opfer erhält einen **Bonus von halbem Presence (aufgerundet)** auf ein Social Attribute seiner Wahl für eine Nacht. Danach folgt Entzug: Alle Handlungen, die nicht der nächsten "Dosis" dienen, erleiden den gleichen Malus. Willenskraft hebt den Malus für eine Szene auf; er endet nach **Presence-Wert Nächten**. Gegen andere Vampire: Verlangende Vampire können den Anwender ans Blutsband bringen; wer gebunden ist, kann die Kraft nur noch auf Sterbliche nutzen. Vampire mit dem Merit **Unbondable** erhalten die Kraft nicht. Siehe [[Presence]].

### Blood-Stained Love (V5 Blood-Stained Love)
**Presence 4: Wingman** (S. 152)
Als volle Aktion plus zusätzlichem Rouse Check gibt der Anwender den Effekt **einer seiner Presence-Kräfte** an einen **willigen Vampir**. Verwendet werden Presence-Wert und Blood-Potency-Bonus des Wingmans. Hat das Ziel selbst Presence, gilt der höhere Bonus, nicht beide. Das Ziel kann dieselbe Kraft nicht doppelt erhalten, der Anwender kann die Kraft nicht gleichzeitig auf sich selbst nutzen. Anwender oder Ziel müssen für die Betroffenen sichtbar sein. Dauer wie die Ausgangskraft.

## Quellen
- V5 Grundregelwerk S. 266-269
- V5 Players Guide S. 69-83
- V5 Companion S. 24-28 (Discipline Powers)
- V5 Companion S. 62-63 (Lingering Kiss Errata)
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Protean$kbn$, array['Disziplinen','V5']::text[], $kbn$Gestaltwandel: Tierformen, Klauen, Verschmelzen mit der Erde, Nebel. Spitznamen: Morphing, Shapeshifting, Mutatio. Allgemeine Regeln: [[Disziplinen: Übersicht, Clans und Regeln]].

## Eckdaten
- **Typ:** Physisch
- **Masquerade-Gefahr:** hoch (fast jede Power kann die Maskerade allein brechen)
- **Resonanz:** Tierblut, besonders passend zu den Tiergestalten; Blut von Werwölfen, Wechselbälgern und anderen Mensch-Tier-Chimären
- **Clans:** Gangrel (siehe Clans - Übersicht (V5))
- **Allgemeine Regel:** Gestaltverändernde Powers betreffen auch Kleidung, verschluckte Gegenstände und andere kleine Wearables (unter einigen Gramm). **Größere Gegenstände** (Rucksäcke, Taschen) nicht; Protean-Nutzer reisen daher leicht.

## Übersicht
- **1**: Power: Eyes of the Beast · Kosten: frei · Dauer: beliebig
- **1**: Power: Weight of the Feather · Kosten: frei · Pool / Wettstreit: Wits + Survival (Diff. 3, nur als Reaktion) · Dauer: beliebig
- **2**: Power: Feral Weapons · Kosten: 1 Rouse Check · Dauer: 1 Szene
- **3**: Power: Earth Meld · Kosten: 1 Rouse Check · Dauer: 1 Tag oder mehr / bis gestört
- **3**: Power: Shapechange · Kosten: 1 Rouse Check · Dauer: 1 Szene / freiwillig früher
- **4**: Power: Metamorphosis (Voraussetzung: Shapechange) · Kosten: 1 Rouse Check · Dauer: 1 Szene / freiwillig früher
- **5**: Power: Mist Form · Kosten: 1 bis 3 Rouse Checks · Dauer: 1 Szene / freiwillig früher
- **5**: Power: The Unfettered Heart · Kosten: frei · Pool / Wettstreit: Strength + Resolve (Diff. 5, nach Pfählung) · Dauer: passiv

## Stufe 1
### Eyes of the Beast
- Rot glimmende Augen; Sicht auch bei völliger Dunkelheit.
- **Kosten:** frei; kein Wurf. **System:** Ignoriert Sichtstrafen durch Dunkelheit (auch übernatürliche). **+2 Würfel** auf Intimidation gegen Sterbliche.
- **Dauer:** beliebig lange.

### Weight of the Feather
- Reduziert Masse und Dichte; fast schwerelos. Vermeidet Auslösen von Drucksensoren und Schaden durch Stürze/Kollisionen/Wurf. Keine weiteren Sprünge, weil die Kraft proportional sinkt.
- **Kosten:** frei. **Pool:** Wits + Survival. Mit Vorbereitung kein Wurf. Als Reaktion (z. B. Sturz): Wurf, Schwierigkeit 3.
- Solange aktiv: immun gegen Schaden aus Stürzen, Kollisionen und Geworfenwerden; Druckschalter nach ST-Ermessen nicht ausgelöst.
- **Dauer:** beliebig lange.

## Stufe 2
### Feral Weapons
- Natürliche Waffen werden monströs: Krallen, aber auch Reißzähne wie bei einer Riesenschlange.
- **Kosten:** 1 Rouse Check; kein Skill-Wurf. **System:** +2 auf Brawl-Schaden; verursacht **Aggravated Health Damage gegen Sterbliche**. Superficial-Schaden durch Feral Weapons wird **nicht halbiert**.
- **Dauer:** 1 Szene.

## Stufe 3
### Earth Meld
- Einsinken in die Erde; steigt in der nächsten Nacht wieder auf, außer im Torpor.
- **Kosten:** 1 Rouse Check; kein Wurf. **System:** Nur auf natürlichem Boden (Fels, Erde, Gras), **nicht** auf Beton/Asphalt/Künstlichem. Eine Runde zum Einsinken; mitgeführte Objekte bleiben oben. In der Erde bleibt der Vampir seiner Umgebung bewusst, außer im Tagesschlaf; Störungen (Graben, Lärm) wecken wie sonst (S. 219).
- **Dauer:** 1 Tag oder länger, bis gestört.

### Shapechange
- Nimmt die Gestalt eines Tieres etwa gleicher Masse an. Nur **eine** Tierart (meist Wolf, manchmal große Katze oder Riesenschlange), meist passend zum Clan oder zur bevorzugten Beute. Das Tier ist ein prächtiges Exemplar, aber für Normale nicht übernatürlich erkennbar.
- **Kosten:** 1 Rouse Check; kein Wurf. **System:** Verwandlung dauert eine Runde ohne weitere Aktionen. Der Vampir erhält Physische Attribute, Sinne und native Skills des Tiers (Werte S. 373), aber auch dessen natürliche Grenzen bei Kommunikation und Manipulation (Tiere tragen meist nur einen Gegenstand im Maul). Andere Disziplinen nach ST-Ermessen: meist nutzbar sind Auspex, Animalism, Celerity, Fortitude, Potence, Protean; viele Dominate-, Obfuscate- und Presence-Powers problematisch; Blood Sorcery nicht möglich.
- **Dauer:** 1 Szene, außer freiwillig früher beendet.

## Stufe 4
### Metamorphosis (Voraussetzung: Shapechange)
- Zusätzliche Tiergestalt, jetzt auch mit **anderer Größe**: meist Fledermaus, Ratte, ungewöhnlich große Insekten oder Schlangen (Werte S. 373).
- **Kosten:** 1 Rouse Check. **System:** Wie Shapechange. **Dauer:** 1 Szene oder freiwillig früher.

## Stufe 5
### Mist Form
- Wird zu Nebel: sichtbar, aber nur durch Feuer, Sonne und übernatürliche Angriffe antastbar. Passt durch Rohre, Spalten, Ritzen; Wind schiebt, zerstreut aber nicht.
- **Kosten:** 1 bis 3 Rouse Checks; kein Wurf. **System:** Verwandlung dauert **drei Runden**; beschleunigbar durch zusätzliche Rouse Checks 1:1. In Nebelform: Gehgeschwindigkeit; Wahrnehmung mystisch wie normal; kein Blickkontakt, kein Sprechen. Nur Disciplines ohne Körperbedarf (ST-Ermessen). Schaden nur durch Sonne, Feuer und immaterielle übernatürliche Angriffe (z. B. manche Rituale).
- **Dauer:** 1 Szene oder freiwillig früher.

### The Unfettered Heart
- Das Innere wird formbar; das Herz löst sich und bewegt sich träge in der Brust. Pfählen wird schwer; man kann sich sogar aus der Lähmung befreien.
- **Kosten:** frei. **System:** Erhöht die Schwierigkeit nicht-kämpferischer Tests zum Pfählen um **+3**. Im Nahkampf dringt der Pfahl nur bei **kritischem Gewinn** des Pfählers ins Herz. Bei erfolgter Pfählung: einmal pro Stunde Rouse Check + Strength + Resolve (Schwierigkeit 5); Gewinn befreit sich aus der Lähmung (Pfahl wird herausgedrückt). Bei **Hunger 5** nicht möglich.
- **Dauer:** passiv.

## Verknüpfungen
- [[Animalism]] (Tiere, Famulus), [[Fortitude]], [[Celerity]], [[Potence]]; Hunger-Regeln: Hunger (Hungerwürfel, Messy Critical, Bestial Failure), Rouse Check (Blut wecken).

## Weitere Kräfte aus anderen Büchern
### Players Guide (V5 Players Guide S. 81-83)
- **2**: Kraft: Vicissitude · Voraussetzung / Amalgam: Dominate 2 · Kosten, Pool, Dauer: 1 RC; Resolve + Protean; dauerhaft · Kern: Eigenes Fleisch umformen
- **3**: Kraft: Fleshcrafting · Voraussetzung / Amalgam: Vicissitude; Dominate 2 · Kosten, Pool, Dauer: 1 RC; Resolve + Protean gegen Stamina + Resolve; dauerhaft · Kern: Fremde Körper umformen
- **4**: Kraft: Horrid Form · Voraussetzung / Amalgam: Vicissitude; Dominate 2 · Kosten, Pool, Dauer: 1 RC; Szene · Kern: Monströse Kampfform
- **5**: Kraft: One With the Land · Voraussetzung / Amalgam: Earth Meld; Animalism 2 · Kosten, Pool, Dauer: 2 RC; ein Tag oder länger · Kern: Verschmelzen mit dem Domänenboden; Auftauchen: Resolve + Protean, Schwierigkeit 4, bis zu 1 Stunde

### Companion (V5 Companion)
**Vicissitude (S. 27):** Der Vampir formt den eigenen Körper. Jeder Erfolg erlaubt eine Änderung, insgesamt höchstens so viele wie der **Protean-Wert**; jede Änderung kostet **1 Punkt eines Physical Attributes** (Minimum 1), eine Anwendung dauert eine Runde.
- *Redistribution:* +1 Punkt auf ein Physical Attribute (maximal 5); sichtbar, aber nicht maskeradegefährdend.
- *Weapons* (einmal je Subjekt): Knochenspitzen o. Ä. mit **+2 Schaden** (mundan, nicht wie Feral Weapons).
- *Armor:* 1 Attributspunkt wird zu 2 Rüstungspunkten, höchstens 6.
- *Appearance:* Eine Szene, Dexterity + Craft; Schwierigkeit 3 (Identität verbergen), 4 (Looks erhöhen, je Merit-Stufe eine Änderung), 5 (bestimmte Person nachahmen). Totalversagen senkt den Looks-Merit um eine Stufe. Nosferatu können es nur zum Verbergen nutzen.
- Heilung: Änderungen heilen wie Aggravated-Schaden, je Änderung eine Stufe.

**Fleshcrafting (S. 27-28):** Wie Vicissitude, aber an anderen. Das Ziel muss willig oder gefesselt sein, der Anwender muss ungestört arbeiten können. Unwillige widerstehen mit Stamina + Resolve, die Marge zählt als Vicissitude-Erfolge. Eine Anwendung dauert eine ganze Szene; höchstens Protean-Wert Änderungen; bei mehreren Anwendern zählt nur der höchste Protean-Wert. Sterbliche brauchen zur Heilung Operationen.

**Horrid Form (S. 28):** Eine ganze Runde Aktivierung (nur Verteidigung mit alten Pools); dann gratis Vicissitude-Änderungen in Höhe des Protean-Werts (Redistribution, Weapons, Armor; ST darf mehr erlauben), ohne Attributsverlust. Preis: Kritische Erfolge sind **Messy Criticals**, Frenzy-Proben laufen mit **+2 Schwierigkeit**, die Gestalt ist unverkennbar unmenschlich, sprechen ist unmöglich. Dauer: eine Szene.

**One with the Land (S. 28):** Wie Earth Meld (Corebook S. 270), aber ohne Beschränkung durch die Bodenbeschaffenheit; der Vampir kann in Wänden, Dielen oder flachem Wasser aufgehen. Im Umkreis von **einer Meile** erlebt er über anwesende Tiere die Sinneseindrücke vor Ort (versteckte Ereignisse: Wits + Animalism gegen den Gegenpool). Aufstehen vor der nächsten Nacht verlangt Resolve + Protean (Schwierigkeit 4) und dauert bis zu eine Stunde; kritischer Gewinn: sofort.

### Gehenna War (V5 Gehenna War, Seitenzahlen je Kraft)
- **Protean 1**: Kraft: **Master of Forms** (S. 48). Voraussetzung: Shapechange · Kosten: keine · Würfelpool / System: Statt einer Tierform jedes Tier im Rahmen von Shapechange/Metamorphosis, jedes Mal wählbar; dieselbe Spezies erscheint als dasselbe wiedererkennbare Individuum (z. B. immer derselbe Schwan) · Dauer: wie Shapechange/Metamorphosis

### The Black Hand, Sabbat (V5 The Black Hand, Seitenzahlen je Kraft)
- **Protean 3 (49)**: Kraft: Visceral Absorption (Amalgam Blood Sorcery 2) · Wirkung in Kürze: Saugt Blut und Gewebe in der Umgebung auf, tilgt Leichen und sättigt Hunger (nicht unter 1, höchstens Blood-Sorcery-Wert je Einsatz). Auffällig. · Kosten, Pool: 1 Rouse; Strength + Protean

### Blood-Stained Love (V5 Blood-Stained Love)
**Protean 2: Serpent's Kiss** (S. 153)
Fangzähne werden länger und hohl; beim Beißen oder Küssen (auch im Kampf) kann der Vampir per **Rouse Check** eigenes Vitae einspritzen. Das Opfer gilt für Blood Bond, Erlernen einer Disciplin-Kraft, Ghul-Werdung und andere Blut-Effekte als hätte es das Blut **geschmeckt**. Nachteilige Eigenschaften des Bluts (auch zeitweise) gehen mit über. Blood Sorcerer können Kräfte wie Scorpion's Touch oder Baal's Caress über den Biss einsetzen. Dauer: eine Szene. Hinweis im Buch: Der alternative Banu-Haqim-Bane *Noxious Blood* (Players Guide S. 56) kann dadurch beim gebissenen Sterblichen auslösen; Spieler sollen das mit dem ST klären, "Banes sollen nie einen Vorteil bringen". Siehe Players Guide: Ravnos, Salubri, Tzimisce (Fassung des Players Guide) und Clan-Bane-Varianten (optional).

**Protean 2: The False Sip** (S. 153, Amalgam Fortitude 1)
Schluckt der Vampir Blut (auch Kindred-Blut), nimmt sein Körper es nicht auf: kein Hunger-Abbau, **kein Gift, keine Blood Bonds**. Die Kraft muss **sofort** beim Trinken aktiviert werden, er schmeckt das Blut aber. Kein weiteres Blut in dieser Zeit. Er hat **eine Szene**, das Blut wieder hochzuwürgen, sonst gelangt es ins System. Verlängerung um eine weitere Szene durch zweiten Rouse Check. Verwandt: Blutsband (Blood Bond).

## Quellen
- V5 Grundregelwerk S. 269-271
- V5 Players Guide S. 69-83
- V5 Companion S. 24-28 (Discipline Powers)
- V5 Companion S. 62-63 (Lingering Kiss Errata)
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Blood Sorcery (Blutmagie)$kbn$, array['Disziplinen','V5']::text[], $kbn$Sonderdisziplin (Typ: **Sorcery**): Sie verleiht normale Kräfte **und** schaltet **Rituale** bis zur eigenen Stufe frei. Die Kräfte wirken schwach, die Rituale gleichen das durch Vielseitigkeit aus. Alle Rituale: [[Blood Sorcery: Rituale]]. Das Thin-Blood-Gegenstück: [[Thin-Blood Alchemy (Dünnblut-Alchemie)]]. Überblick über alle Disziplinen: [[Disziplinen: Übersicht, Clans und Regeln]].

- **Spitznamen:** A Kind of Magic, Thaumaturgy (Tremere), Quietus (Banu Haqim). Wer die Disziplin zuerst hatte, ist zwischen den Clans strittig; andere Clans erheben ähnliche Ansprüche (siehe Clans - Übersicht (V5)).
- **Masquerade Threat:** Niedrig bis Hoch (je nach Kraft/Ritual).
- **Blood Resonance:** Sanguine. Blut von menschlichen Okkultisten, Magiern, Kultführern sowie Hämophilen und Bibliophilen spricht besonders gut an.
- **Lehrer nötig:** Anders als die meisten Disziplinen lässt sich Blood Sorcery nicht organisch durch Beute entwickeln; man braucht Lehrer. Tremere nutzten dafür früher die Pyramide, Banu Haqim betonen die Sire-Childe-Beziehung. Mit zerbrochener Pyramide suchen Tremere-Neonaten verzweifelt nach Lehrmaterial. Echte Meister entwickeln eigene Rituale und hüten sie oft.
- Kein Sterblicher kann so zaubern; die Disziplin erinnert den Anwender daran, wie weit er vom Menschsein entfernt ist.

## Rituale lernen
- **Charaktererschaffung**: Mit mindestens 1 Punkt Blood Sorcery darf man **ein Ritual der Stufe 1** wählen
- **XP-Kosten**: **Ritualstufe x 3** XP
- **Lernzeit im Spiel**: XP **und** Zeit; Richtwert: mindestens **Quadrat der Stufe in Wochen**
- **Grenze**: Man kann nur Rituale bis zur eigenen Blood-Sorcery-Stufe wirken

## Kräfte nach Stufe
- **1**: Kraft: Corrosive Vitae · Kosten: 1 oder mehr Rouse Checks · Würfelpool / Kurzwirkung: Kein Wurf. Blut aus (meist selbst zugefügter) Wunde ätzt nichtlebende Objekte; pro Rouse Check ca. 35 cm Material in alle Richtungen, dauert ca. 5 Min. · Dauer: n. a.
- **1**: Kraft: A Taste for Blood · Kosten: Kostenlos · Würfelpool / Kurzwirkung: Resolve + Blood Sorcery, Schwierigkeit 3 · Dauer: n. a.
- **2**: Kraft: Extinguish Vitae · Kosten: 1 Rouse Check · Würfelpool / Kurzwirkung: Intelligence + Blood Sorcery vs. Stamina + Composure · Dauer: n. a.
- **3**: Kraft: Blood of Potency · Kosten: 1 Rouse Check · Würfelpool / Kurzwirkung: Resolve + Blood Sorcery, Schwierigkeit 2 + eigene Blood Potency · Dauer: Eine Szene oder eine Nacht
- **3**: Kraft: Scorpion's Touch · Kosten: 1 oder mehr Rouse Checks · Würfelpool / Kurzwirkung: Strength + Blood Sorcery vs. Stamina + Occult (oder Fortitude) · Dauer: Gift eine Szene wirksam
- **4**: Kraft: Theft of Vitae · Kosten: 1 Rouse Check · Würfelpool / Kurzwirkung: Wits + Blood Sorcery vs. Wits + Occult · Dauer: Ein Fütterungsvorgang
- **5**: Kraft: Baal's Caress · Kosten: 1 oder mehr Rouse Checks · Würfelpool / Kurzwirkung: Strength + Blood Sorcery vs. Stamina + Occult (oder Fortitude) · Dauer: Gift eine Szene wirksam
- **5**: Kraft: Cauldron of Blood · Kosten: 1 Rouse Check + 1 (oder mehr) Stain · Würfelpool / Kurzwirkung: Resolve + Blood Sorcery vs. Composure + Occult (oder Fortitude) · Dauer: Ein Zug

### Stufe 1

**Corrosive Vitae**
- Der Anwender konzentriert sich einen Zug lang und presst Blut durch eine offene Wunde, dann spritzt er es auf ein **nichtlebendes** Objekt (nicht auf "untotes Fleisch" wie das der Kindred).
- Pro Rouse Check ca. **35 cm** Material in alle Richtungen vom Spritzer, Dauer ca. **5 Minuten** (bei weichen Metallen wie Kupfer oder Gusseisen länger).
- Harte Metalle (Legierungen, Stahl) werden nur angeraut/genarbt; ob sie wirklich schwächer werden, entscheidet der Storyteller. Handschellenketten sind mit genug Vitae und Zeit denkbar.

**A Taste for Blood**
- Ein Tropfen Blut auf der Zunge; Wurf **Resolve + Blood Sorcery (Schwierigkeit 3)**.
- **Erfolg:** Resonanz und Intensität (bei Menschenblut); Art des Spenders (Sterblicher, Ghul, Vampir, anderes Übernatürliches; ein nicht-Kindred-Wesen wird nicht unbedingt genauer erkannt); relative **Blood Potency** und damit wahrscheinliche Generationsstufe (siehe Blutpotenz (Blood Potency)).
- **Kritischer Erfolg:** zusätzlich, ob der Spender je Diablerie begangen hat, und die Generation (auf eine Stufe genau). Kennt der Anwender die Art des übernatürlichen Wesens, kann er es bei kritischem Erfolg konkret benennen.

### Stufe 2

**Extinguish Vitae**
- Zielt auf einen Vampir in Sichtlinie; der Anwender konzentriert sich einen Zug und gestikuliert dezent.
- Wettstreit **Intelligence + Blood Sorcery** vs. **Stamina + Composure**.
- **Erfolg:** Hunger des Ziels +1; **kritischer Erfolg:** +2.
- Das Opfer erkennt den Verursacher, wenn es ihn sieht und Intelligence + Occult gegen Wits + Subterfuge gewinnt.

### Stufe 3

**Blood of Potency**
- Resolve + Blood Sorcery gegen Schwierigkeit **2 + eigene Blood Potency**.
- **Erfolg:** Blood Potency +1 für die Szene; **kritischer Erfolg:** +2.
- Darf die Blood-Potency-Obergrenze der Generation überschreiten (siehe Blutpotenz (Blood Potency)).

**Scorpion's Touch** (lähmendes Gift)
- Konzentration einen Zug lang, Blut durch eine (meist selbst beigebrachte) Wunde pressen. **Jeder Rouse Check** erzeugt Gift für **eine** Klingenwaffe im Nahkampf **oder** einen Mundvoll zum Spucken.
- Spucken: Dexterity + Athletics als Angriff (ausweichbar wie Fernangriff). Auch Übertragung per Kuss möglich. Gegen Diablerie-Versuche ideal: Blut direkt aus der Vene zu trinken trifft garantiert.
- Es ist ein **Kontaktgift**: löst sich in Flüssigkeiten auf, ist zu zäh für Spritzen; Getränke kann man nicht vergiften, ebenso wenig per eigenem Biss injizieren. Pfeile/Kugeln tragen zu wenig Blut; Hohlspitzgeschosse sind nicht möglich.
- Bei Treffer: Wettstreit **Strength + Blood Sorcery** vs. **Stamina + Occult** (Vampire mit Fortitude: **Stamina + Fortitude**).
- **Anwender gewinnt:** Schaden in Höhe der Marge, bei Sterblichen **Aggravated** (Health), bei Vampiren **nicht halbierter Superficial**-Schaden. Ein Sterblicher mit mindestens 1 Schaden **bricht bewusstlos** zusammen.

### Stufe 4

**Theft of Vitae**
- Ziel: Sterblicher in Sichtlinie. Herbeiwinkende Geste, Wettstreit **Wits + Blood Sorcery** vs. **Wits + Occult**.
- **Erfolg:** Arterie öffnet sich, das Blut schießt in den Mund des Anwenders (Fütterung aus der Distanz). Opfer ist wie beim Kuss (Kiss) ruhiggestellt, die Wunde schließt sich nach Ende von selbst, spurlos. Ganzkörperschutz (z. B. Schutzanzug) verhindert es: das Opfer blutet dann in den Anzug.
- Anwender kann beim Trinken nichts anderes tun, trinkt aber mit **doppelter Geschwindigkeit** (**dreifach** bei kritischem Erfolg).
- Sehr auffällig: möglicher Masquerade-Bruch während der Wirkung.

### Stufe 5

**Baal's Caress** (tödliches Gift)
- Gleiche Regeln und Einschränkungen wie Scorpion's Touch, mehr Schaden.
- Wettstreit **Strength + Blood Sorcery** vs. **Stamina + Occult** (Fortitude-Vampire: Fortitude statt Occult).
- **Anwender gewinnt:** Marge als **Aggravated**-Schaden an Sterblichen **und** Vampiren. Ein Sterblicher mit mindestens 1 Schaden **stirbt sofort**.
- Erleidet ein Vampir Aggravated-Schaden, wird der Wettstreit erneut gewürfelt; bei Sieg des Anwenders fällt der Vampir beim nächsten Schlafen in **Torpor**.

**Cauldron of Blood**
- Kosten: 1 Rouse Check **und** mindestens 1 Stain (Menschlichkeit, siehe Menschlichkeit (Humanity), Stains, Remorse, Degeneration).
- Berührung (im Kampf Dexterity + Athletics), dann Wettstreit **Resolve + Blood Sorcery** vs. **Composure + Occult** (Fortitude: Composure + Fortitude).
- **Sieg:** je Punkt Marge 1 Aggravated-Schaden. Sterbliche mit mindestens 1 Schaden sterben schreiend. Vampire erhalten pro Schadenspunkt **+1 Hunger** (bis Hunger 5).
- Dauer: ein Zug.

## Allgemeine Rituale-Regeln (Kurzfassung)
Details und die vollständige Liste: [[Blood Sorcery: Rituale]].

- Soweit nicht anders angegeben: **ein Rouse Check**, **5 Minuten pro Stufe** Wirkzeit und ein gewonnener Wurf **Intelligence + Blood Sorcery** (Schwierigkeit = **Ritualstufe + 1**). Siehe Grundregeln und Proben (Storyteller System), Rouse Check (Blut wecken).
- Meist zusätzliche **Zutaten** (Sympathiemagie/Alchemie, oft mit Blut vermischt) oder nur ungestörte Konzentration.
- Wohltätige Rituale wirkt der Anwender, wenn nicht anders vermerkt, **nur auf sich selbst**.

## Querverweise
- Zugehörige Clans: Tremere und Banu Haqim, siehe Clans - Übersicht (V5).
- Gesellschaftliche Einordnung der Blutmagier: Kindred-Gesellschaft; Camarilla-Haltung zu Technik und Ritualen: Camarilla.
- Gegenstück für Thinbloods: [[Thin-Blood Alchemy (Dünnblut-Alchemie)]] (kann nur Blood-Sorcery-Kräfte nachahmen, die das eigene Blut betreffen, keine Rituale).

## Auffälligkeiten im Textauszug
- Die Dice-Pool-Angabe bei A Taste for Blood ist im Textauszug durch das Seitenlayout zerschnitten ("Resolve + Blood / Sorcery"); gemeint ist Resolve + Blood Sorcery.

## Weitere Kräfte aus anderen Büchern
### Players Guide (V5 Players Guide S. 98)
- **Scour Secrets** (Stufe 2): 1 RC; Blut sucht nach Information über ein Thema; eine Nacht oder bis gefunden. Auch als Sofortvampir-Kraft der Tremere [V5 Players Guide S. 68].
- **Blood Aegis** (Stufe 4): 1+ RC; Vitae formt eine Schutzbarriere gegen Geschosse; Szene oder bis die Schadenspunkte aufgebraucht sind.

### Gehenna War (V5 Gehenna War)
- **Blood Sorcery 2**: Kraft: **Blood's Curse** (S. 48) · Kosten: 1 Rouse Check · Würfelpool / System: Intelligence + Blood Sorcery vs. Stamina + Occult oder Fortitude; Ziel Vampir oder Ghul. Bei Sieg Blood Potency **+2** (kritisch **+4**) nur für Bane-Stärke und Fütterungsstrafe; bei Ghul/Caitiff/Thin-Blood erhält das Ziel einen Bane nach letztem Clan-Fütterungsopfer oder Abstammung · Dauer: bis Dämmerung

### The Black Hand, Sabbat (V5 The Black Hand)
- **Blood Sorcery 3 (49)**: Kraft: Transitive Bond · Wirkung in Kürze: Blutbindung bleibt im gelagerten Blut oder in einem Ghul erhalten; drei Rouse-Checks Blut je Einsatz. · Kosten, Pool: 1 Rouse
- **Blood Sorcery 5 (50)**: Kraft: Reclamation of Vitae · Wirkung in Kürze: Holt vergebenes Blut aus Ghulen zurück: Anwender sättigt 2 Hunger je Ghul, der Ghul erleidet 5 Aggravated. Stains zählen laut Buch bei Sabbat nicht (S. 46). · Kosten, Pool: 1 oder mehr Stains

### Blood-Stained Love (V5 Blood-Stained Love)
**Blood Sorcery 3: Ripples of the Heart (S. 153)**
Der Vampir wählt sein eigenes Blut oder das einer Person, von der er trinkt (Sterbliche oder Kindred), und legt **eine beliebige Compulsion** (auch eine Clan-Compulsion) hinein. Der **nächste Kindred, der das Blut trinkt**, ist davon betroffen. Beim Sterblichen bleibt das Blut **einen Monat** verändert, beim Vampir bis **Hunger 5** oder einen Monat. Der Anwender selbst leidet nicht darunter.
Alternativ ändert er die **Resonanz**: absenken acute zu intense, intense zu fleeting, fleeting zu none; **anheben nur fleeting zu intense** (Kindred). Wirkt sofort, aber nicht dauerhaft: bei Sterblichen nach wenigen Tagen, höchstens einer Woche wieder verschoben. Siehe Jagd, Humors und Resonanz (You Are What You Eat), Compulsions (Zwänge), [[Blood Sorcery (Blutmagie)]].

## Quellen
- V5 Grundregelwerk S. 271-275 (Disziplin und Kräfte), S. 274-281 (Rituale)
- V5 Players Guide S. 98-106
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Blood Sorcery: Rituale$kbn$, array['Disziplinen','V5']::text[], $kbn$Rituale gehören zu [[Blood Sorcery (Blutmagie)]]. Man kann Rituale bis einschließlich der eigenen Blood-Sorcery-Stufe wirken. Lernen: Start 1 Ritual Stufe 1 gratis; später **Stufe x 3 XP** plus Lernzeit (mind. Stufe² Wochen). Thinbloods können Rituale **nicht** per Alchemie nachahmen ([[Thin-Blood Alchemy (Dünnblut-Alchemie)]]).

## Allgemeine Regeln

- **Kosten**: 1 Rouse Check (Rouse Check (Blut wecken))
- **Wirkzeit**: 5 Minuten pro Ritualstufe
- **Probe**: Intelligence + Blood Sorcery, **Schwierigkeit = Ritualstufe + 1**, es muss ein Erfolg (Win) sein
- **Zutaten**: Meist nötig; oft Blut gemischt mit Stoffen nach den Prinzipien der Sympathiemagie/Alchemie. Manche brauchen nur Konzentration
- **Ziel**: Wohltätige Rituale wirkt der Anwender nur auf **sich selbst**, sofern nicht anders angegeben
- **Ausnahmen**: Manche Rituale legen die Probe erst später (z. B. bei Auslösung) fest; siehe jeweilige Beschreibung

Siehe auch Grundregeln und Proben (Storyteller System).

## Wards (Schutzzeichen)

- Ein Ward ist ein Glyph oder eine Schriftzeile, die auf **eine Art Übernatürliches** abgestimmt ist ("der Trespasser"). Tremere nutzen hermetische Sigille, Banu Haqim eher gematrische/abjadische Schrift; die Methode ist gleich.
- Berührung löst eine Art elektrischen Schock für Geist und Körper aus: Verbrennungen und plötzlicher Schrecken. Erzwungener Kontakt zählt nicht (ein gewarded Schwert löst nicht aus, wenn man damit zuschlägt, wohl aber, wenn der Trespasser es aufheben will).
- Größe: etwa **1 Meter** (man kann das Lenkrad eines Autos warden, nicht das ganze Auto).
- Wirken: Der Anwender gießt Blut auf das Objekt und zeichnet den Glyph mit dem bloßen Finger; nach dem Abwischen ist er **unsichtbar**. Hält, bis das Objekt zerstört oder zerbrochen wird (der Trespasser kann das nicht selbst tun).
- **Probe erst beim ersten Auslösen** (nicht beim Anlegen). Handschuhe oder Kleidung schützen nicht.
- Gewinnt der Anwender die Ritualprobe: Opfer erleidet **1 Aggravated-Schaden**; bei kritischem Erfolg **3 Aggravated**.
- Nur der erste Trespasser löst die Probe aus.
- Wer das Objekt erneut berühren will, muss **1 Willpower** ausgeben und **Stamina + Resolve** schaffen (Schwierigkeit **4**, bei kritisch erfolgreichem Ward **7**).
- Entdeckung: **Sense the Unseen** (Auspex 1) erkennt einen Ward im Wettstreit **Intelligence + Auspex** vs. **Intelligence + Blood Sorcery** des Anwenders (siehe [[Disziplinen: Übersicht, Clans und Regeln]]).

## Warding Circles (Schutzkreise)

- Wie ein Ward, aber auf Boden/Fußboden gemalt; **dreifache** Zutatenmenge. Wissen über einen Ward gibt kein Wissen über den zugehörigen Circle (und umgekehrt).
- Trespasser, die den Kreis überschreiten wollen, erleiden die Wirkung. Der Kreis hindert nur am **Betreten**; am Verlassen nur, wenn er von Anfang an "nach innen zeigend" um den Trespasser gezogen wurde.
- Kosten: **3 Rouse Checks** Blut für Kreis und Pentakel; Radius bis **3 m**.
- Dauer/Wirkzeit: eine ganze Nacht. Wer will, dass der Kreis **ein Jahr und einen Tag** hält, würfelt die Ritualprobe zum Zeitpunkt des Wirkens mit **+2 Schwierigkeit**; sonst löst er sich bei Morgengrauen auf.
- Versucht ein Trespasser den Kreis zu überschreiten: Wettstreit **Intelligence + Blood Sorcery** (des Anwenders) vs. **Willpower** des Trespassers. (Bei einem Jahreskreis kann das gespeicherte Ergebnis der ursprünglichen Probe verwendet werden, wenn es notiert wurde.)
- **Anwender gewinnt:** Trespasser erleidet **3 Superficial-Schaden** (bei kritischem Erfolg **3 Aggravated**) und kann nicht eintreten. Neuer Versuch erfordert **1 Willpower**.
- **Trespasser gewinnt:** Kreis scheitert, er kann eintreten. Betritt und verlässt er ihn, muss er seine Hälfte des Wettstreits für jeden Wiedereintritt wiederholen (das Ergebnis des Anwenders bleibt).

## Rituale nach Stufe

Ritualtabelle: Dauer und Kosten sind der Standard (5 Min. x Stufe, 1 Rouse Check), sofern keine Abweichung genannt ist.

### Stufe 1

- **Blood Walk**: Zutaten: Silberbecher mit Blut des Ziels (Wert 1 Rouse Check) · Dauer/Kosten: Ca. 1 Stunde Beschwörung · Wirkung: Baut auf A Taste for Blood auf (nur bei Vampiren). Erfolg: Generation, Name und Sire des Ziels. Kritisch: auch aktive Blutsbande des Ziels (als Regnant oder Thrall)
- **Clinging of the Insect**: Zutaten: Lebende Spinne · Dauer/Kosten: Standard; Spinne wird im Blut zerrieben und getrunken (gibt kein Hunger zurück) · Wirkung: Nur auf sich selbst. An Wänden und Decken klammern, eine Szene (kritisch: ganze Nacht). Mit Händen und Füßen klammern, Tempo etwa halb
- **Craft Bloodstone**: Zutaten: Eisenerzkiesel oder kleiner Magnet; 1 Liter Blut (beliebig) in Silberschale · Dauer/Kosten: Ca. 1 Stunde Gesang, an **drei Nächten** wiederholt; Probe am Ende der dritten Nacht · Wirkung: Bloodstone: Anwender spürt unfehlbar Richtung und grobe Entfernung zum Stein. Hält bis der Stein zerstört wird oder **eine Woche** vergangen ist. Anzahl Steine = bis zu **Resolve**
- **Wake with Evening's Freshness**: Zutaten: Verbrannte Knochen und Federn eines Hahns · Dauer/Kosten: Standard; Asche mit Blut zum Kreis um den Schlafplatz · Wirkung: **Keine Probe**, bis echte Gefahr auftaucht; dann Probe, bei Erfolg wacht der Anwender auf, ignoriert für die Szene die Tag-Abzüge fürs Wachsein (kritisch: bis zum nächsten Morgengrauen)
- **Ward against Ghouls**: Zutaten: Nur Blut des Anwenders · Dauer/Kosten: Standard Ward · Wirkung: Ward gegen Ghule

### Stufe 2

- **Communicate with Kindred Sire**: Zutaten: Gegenstand des Sires; Silberschale mit klarem Wasser · Dauer/Kosten: Bis 30 Min. Konzentration, Probe nach 15 Min. · Wirkung: Telepathische Verbindung zum Sire. Erfolg: nach weiteren 15 Min. zehn Minuten stille Zwei-Wege-Kommunikation. Kritisch: sofort. Starke Störung bricht die Verbindung
- **Eyes of Babel**: Zutaten: Frisches Auge und Zunge einer Person · Dauer/Kosten: Rouse Check löst die Zutaten auf; Zutaten kauen und schlucken (vermutlich 1 Stain, siehe Menschlichkeit (Humanity), Stains, Remorse, Degeneration) · Wirkung: Erfolg: Sprachen des Opfers lesen und sprechen (gleiche Fertigkeit) für **eine Woche**; kritisch **ein Monat**
- **Illuminate the Trail of Prey**: Zutaten: Weißes Satinband mit eigenem Blut durchtränkt, angezündet · Dauer/Kosten: Standard · Wirkung: Band brennt wie eine Zündschnur trotz Nässe. Danach sieht der Anwender den Weg der Zielperson (muss vom Gesicht bekannt sein) der letzten **24 Stunden** als schwach leuchtende Spur. Folgen: Intelligence + Survival gegen Schwierigkeit **6 minus Marge** der Ritualprobe. Sichtbar die ganze Nacht (kritisch: zwei Nächte)
- **Truth of Blood**: Zutaten: 1 Pint Blut des Subjekts, gemischt mit eigenem in einem Gefäß, in das ein Finger passt · Dauer/Kosten: Statt der normalen Probe: pro Aussage Wettstreit **Resolve + Blood Sorcery** vs. **Composure + Occult** · Wirkung: Erster verlorener Wettstreit beendet das Ritual. Sieg: Anwender erfährt, ob die Aussage (soweit der Sprecher weiß) wahr ist. Kritisch: Subjekt gibt unwillkürlich mehr Details preis. Die Mischung wird am Szenenende zu Asche. Kann **Cloud Memory, Forgetful Mind** und andere Gedächtnislöschungen nicht durchdringen. Bis vor Kurzem nur Banu-Haqim-Viziere bekannt
- **Ward against Spirits**: Zutaten: Handvoll Salz (teils Ziegelstaub) mit Blut · Dauer/Kosten: Standard Ward · Wirkung: Ward gegen körperlose Wesen (Wraiths, Geister, Elementare)
- **Warding Circle against Ghouls**: Zutaten: Kreis mit menschlichem Knochen, in Blut getaucht · Dauer/Kosten: Standard Warding Circle · Wirkung: Kreis gegen Ghule

### Stufe 3

- **Dagon's Call**: Zutaten: Zeremonialdolch mit Goldintarsien · Dauer/Kosten: Opfer muss vorher dem Blut des Anwenders ausgesetzt sein (trinken, offene Wunde oder Tropfen auf der Haut). Nach **einer Stunde, aber vor einer Woche**: Anwender sticht sich mit dem Dolch, das Blut auf den Boden löst das Ritual aus · Wirkung: Wettstreit **Resolve + Blood Sorcery** vs. **Stamina + Resolve**. Je Punkt Marge 1 Schaden (bei Sterblichen Aggravated, bei Vampiren nur Superficial). Bis zu **zweimal** wiederholbar, je mit zusätzlichem Rouse Check. Banu-Haqim-Attentäter-Technik
- **Deflection of Wooden Doom**: Zutaten: Holzsplitter oder -späne · Dauer/Kosten: Splitter mit Blut mischen, Kreis um sich ziehen, eine Stunde meditieren, einen Splitter unter die Zunge legen · Wirkung: Keine Probe bis zum Pfählen. Erfolg: erster Pfahl zerbricht an der Haut (kritisch: blendet den Angreifer 2 Züge lang durch Splitter). Nur echte Pfählungsversuche. Dauer: bis Ende der Nacht oder bis der Splitter entfernt wird
- **Essence of Air**: Zutaten: Blätter und Beeren der Tollkirsche (Belladonna) · Dauer/Kosten: Blut aufkochen und einreduzieren; Probe beim Einreduzieren (kritisch: zwei Dosen) · Wirkung: Schwarzer Trank, hält eine Nacht. Nur der Anwender: fliegen/schweben mit etwa Lauftempo für eine Szene; Menschenmasse tragbar bei Gehtempo. Unwilliges Opfer tragen oder den Flieger herunterziehen: Wettstreit Strength + Blood Sorcery vs. Strength + Athletics. Camarilla missbilligt wegen Masquerade-Risiko
- **Firewalker**: Zutaten: Fingerkuppe des Anwenders · Dauer/Kosten: Fingerkuppe abschneiden (Stamina + Resolve, Schwierigkeit 3) und mit Blut in goldenem Kelch/Schale verbrennen · Wirkung: Erfolg: bläuliche Flamme. Für den Rest der Nacht erleidet der Anwender **halben** Feuerschaden. Auch auf andere wirkbar, aber alle Fingerkuppen müssen vom Anwender sein. Verlust zählt nicht als Schaden, wächst im Tagesschlaf nach
- **Ward against Lupines**: Zutaten: Handvoll Silberstaub mit Blut · Dauer/Kosten: Standard Ward · Wirkung: Ward gegen Werwölfe in jeder Form
- **Warding Circle against Spirits**: Zutaten: Kreis mit eisernem Messer in Salz und Blut · Dauer/Kosten: Standard Warding Circle · Wirkung: Kreis gegen Geister. Ein menschlicher Okkultist kann eine funktionierende Version mit Intelligence + Occult (Schwierigkeit 6) rekonstruieren, aber nicht ohne Vitae oder Übernatürliches wirken

### Stufe 4

- **Defense of the Sacred Haven**: Zutaten: Nur Blut des Anwenders · Dauer/Kosten: Mindestens **1 Stunde** Sigille anbringen (Fenster, Türen besonders); Fläche max. Kreis mit **6 m** Radius. Probe bei Sonnenaufgang · Wirkung: Sonnenlicht wird ausgesperrt, Schatten füllt den Raum und verhindert Sonnenschaden. Kritisch: Blick nach draußen schwach möglich. Hält einen ganzen Tag; scheitert automatisch, wenn der Anwender nach dem Warden den Bereich verlässt. Graue/liminale Bereiche (Ruinen) nach Ermessen des Storytellers
- **Eyes of the Nighthawk**: Zutaten: Augen des Vogels (am Ritualende entnommen) · Dauer/Kosten: Anwender füttert den Vogel mit Blut und tritt in Trance · Wirkung: Besessen wird ein Fleischfresser (Rabe, Greifvogel; keine Papageien/Beos). Erfolg: Kontrolle und Sicht. Kritisch: einfache Handlungen (Objekte greifen, Schlüssel). Nicht-körperliche Disziplinen nutzbar, auch Dominate bei Telepathie (S. 252) oder anderer nonverbaler Kommunikation. Unbegrenzte Reichweite. Werden die Augen nicht bis zum Nachtende entnommen, ist der Anwender **drei Nächte blind**
- **Incorporeal Passage**: Zutaten: Spiegel · Dauer/Kosten: Blut auf Spiegel, Gesang, dann zerbrechen · Wirkung: Körperlos, solange man eine Scherbe hält; immun gegen alles außer Feuer, Sonnenlicht und arkane Waffen/Rituale gegen Geister. Man sieht und hört sich, kann aber nichts physisch berühren; kein Rouse möglich. Wände nur in gerader Linie; Rückkehr im Festkörper kann alles von Zerstörung bis Einmauerung bedeuten (Storyteller). Dauer: eine Szene oder bis die Scherbe fällt. Zugang zu Geisterwelten besteht nicht
- **Ward against Cainites**: Zutaten: Heiße Asche eines noch brennenden Feuers · Dauer/Kosten: Standard Ward; Terror-Frenzy-Risiko beim Anlegen (bei Frenzy kann der Anwender in dieser Nacht den Ward nicht anlegen) · Wirkung: Ward gegen alle Vampire außer dem Anwender. Vampire mit Auspex können im Wettstreit Intelligence + Auspex vs. Intelligence + Blood Sorcery den Namen des Anwenders lesen
- **Warding Circle against Lupines**: Zutaten: Silbermesser in Wolfsbann und Blut · Dauer/Kosten: Standard Warding Circle · Wirkung: Kreis gegen Werwölfe

### Stufe 5

- **Escape to True Sanctuary**: Zutaten: Zwei eingebrannte Kreise von ca. 1 m Durchmesser (auf Boden/Gebäudeboden, nicht Fahrzeug) · Dauer/Kosten: Weihe: 2 Stunden Gesang pro Nacht und 2 Rouse Checks, **drei Nächte** hintereinander; insgesamt **12 Rouse Checks** Blut · Wirkung: Einweg-Teleport vom Abfahrts- zum Ankunftskreis. Jede Nutzung: Schritt in den Kreis, einen Zug konzentrieren, Probe (nur ein Versuch pro Szene). Keine Entfernungsgrenze. Eine Person oder Objekte mit etwa Menschenmasse mitnehmbar. Beschädigung eines Kreises macht beide unwirksam. Nur ein Kreispaar pro Vampir
- **Heart of Stone**: Zutaten: Steinplatte; Wachskerze mit Blut des Anwenders getränkt · Dauer/Kosten: Anwender liegt eine Nacht auf der Platte, die Kerze auf der Brust brennt herunter. Reichen die Flammen zur Brust: **1 Aggravated-Schaden** und Terror-Frenzy-Probe (Schwierigkeit 3); schlägt sie fehl, endet das Ritual. Sonst Ritualprobe; kritisch heilt den Kerzenschaden · Wirkung: Herz wird zu Stein: immun gegen Pfählen (Pfahl bricht). Völlig emotional abgestumpft: **-3 Würfel** auf Remorse-Proben und auf aktive Soziale Proben (außer Intimidation und Dominate). Presence nicht nutzbar, aber **+3 Würfel** zum Widerstand dagegen. Wirkt unbefristet; Umkehr nur durch Wiederholung des Rituals
- **Shaft of Belated Dissolution**: Zutaten: Pflock aus Eberesche (Rowan) mit Unheilsrunen · Dauer/Kosten: 2 Rouse Checks Blut; über Eichenfeuer geschwärzt, Beschwörungen, **5 Stunden** · Wirkung: Pflock gibt **+3 Würfel** auf jeden Pfählungsversuch (Hammer, Nahkampf, Armbrust); Anwender muss ihn nicht selbst führen. Marge ab **5**: Vampir zerfällt in einem Zug zu Staub. Marge unter 5 aber Treffer: Pflock bricht ab, die Spitze wandert Stunden bis Nächte zum Herzen, Endgültiger Tod gesichert, außer sie wird entfernt: chirurgisch (Dexterity + Medicine, Schwierigkeit 6, bis 4 Stunden, durch eine andere Person) oder durch Amputation des Gliedes (nicht, wenn die Spitze den Torso erreicht hat)
- **Warding Circle against Cainites**: Zutaten: Kreis mit Eberesche-Stab in Mischung aus Asche vom brennenden Feuer und Blut · Dauer/Kosten: Standard Warding Circle · Wirkung: Kreis gegen Vampire

## Querverweise

- [[Blood Sorcery (Blutmagie)]]: Kräfte der Disziplin.
- [[Thin-Blood Alchemy (Dünnblut-Alchemie)]]: Alchemie ahmt Rituale ausdrücklich nicht nach.
- Menschlichkeit (Humanity), Stains, Remorse, Degeneration, Rouse Check (Blut wecken), Grundregeln und Proben (Storyteller System), [[Disziplinen: Übersicht, Clans und Regeln]].

## Auffälligkeiten im Textauszug

- Beim Ritual **Blood Walk** verweist die Quelle auf "General Systems" für die Ritualprobe; gemeint sind vermutlich die oben genannten allgemeinen Ritualregeln.
- Bei **Wake with Evening's Freshness** ist die Wirkdauer bei einfachem Erfolg "für die Szene"; bei kritischem bis zum nächsten Morgengrauen.
- Einige Ritualzutaten (z. B. Defense of the Sacred Haven) nennen nur "Blut des Anwenders"; Mengen stehen nicht im Textauszug.
- Verweise der Quelle auf Seiten ("p. 275") beziehen sich auf die Ward-Regeln dieser Seite.

## Forbidden Religions (Ergänzung 2026-12-12)
- Neue Rituale aus Forbidden Religions: **The Shroud of Silence** (Level 2, S. 23), **Bloodless Feast** (Level 3, S. 66), **Enrich the Blood** (Level 1, S. 76), **Enhance Dyscrasia** (Level 2, S. 77). Details: Forbidden Religions – Pathways to Power (Shattered Spear, Withered Ones, Shepherds of Ur-Shulgi, Praesidium), Forbidden Religions – Ruinous Beliefs (Bloodless Pilgrims, Children of the Devourer, Penny Dining Club, Soldiers of the Adversary).

## Ergänzung: Blood Sigils (2026-12-12)
Neue Rituale Stufe 1-5 (u. a. Astromancy, Blood Sigil, Nepenthe, Riding the Earth's Veins, Fisher King), Koldunic Sorcery, Chained Rituals, Furcus-Würfelbonus und Selbstbau-Regeln: Blood Sigils: Neue Blood-Sorcery-Rituale (Stufe 1-5, Chained Rituals), Blood Sigils: Furcus, Orte und Handel der Szene, Blood Sigils: Eigene Rituale und Formeln erfinden, Labor-Unfälle (V5 Blood Sigils S. 59-72, 81-84). Lernzeit: Stufe² Wochen, gute Lehrer/Grimoires kürzen bis um zwei Drittel (S. 59).

## Weitere Rituale aus anderen Büchern
### Players Guide (V5 Players Guide S. 99-103)
- **1**: Ritual: Douse the Fear · Kern: Dämpft kurz die Feuerfurcht; Zutat: heiliges Symbol, in Flamme gehalten · Seite: 99
- **1**: Ritual: Seal the Brand · Kern: Macht Tattoos, Narben, Brandmale dauerhaft (verfallen sonst am Tagesschlaf); Zutat: geschmolzenes Silber · Seite: 99
- **2**: Ritual: As Fog on Water · Kern: Lautloses Gehen über Wasser; Zutat: Schiffsholz, Wasser · Seite: 100
- **2**: Ritual: Calix Secretus · Kern: Gegenstand als Blutspeicher · Seite: 100
- **2**: Ritual: Soporific Touch · Kern: Berührung enthemmt und macht für Presence, Dominate und Manipulation verwundbar · Seite: 100
- **3**: Ritual: Fire in the Blood · Kern: Feuerqual im Blut des Opfers (anders als Cauldron of Blood im Grundregelwerk) · Seite: 100
- **3**: Ritual: One With the Blade · Kern: Lieblingswaffe rostet und stumpft nie, solange sie dem Vampir gehört · Seite: 101
- **3**: Ritual: Invisible Chains of Binding · Kern: Unsichtbare Ketten fesseln ein Ziel an einen Ort; Zutat: Kettenglied · Seite: 102
- **4**: Ritual: Feast of Ashes · Kern: Blut im Mund des Rivalen wird zu Asche · Seite: 101
- **4**: Ritual: Guided Memory · Kern: Erinnerungen eines willigen Kindred nacherleben, auch vor der eigenen Geburt · Seite: 101
- **5**: Ritual: Antebrachia Ignium · Kern: Flammen aus Armen: bis 2 Aggravated je Berührung (Dexterity + Brawl); Terror-Frenzy-Test (Schwierigkeit 2) für Vampire in der Nähe · Seite: 102
- **5**: Ritual: Dominion · Kern: Sperrt im Gebäude Animalism, Auspex, Dominate und Presence für alle außer dem Zauberer; 3 Stunden Zeremonie, Eisensiegel über jeder Tür · Seite: 103

Stufenzuordnung nach Seitenlayout; Probe, Kosten und Dauer je Ritual bitte im Buch nachsehen.

### Gehenna War (V5 Gehenna War)
- **Blood to Water** (Stufe 1, S. 48): Zutaten reines Wasser; eigenes Blut an den Händen, Wasser durch die Finger. Verwandelt jedes verschüttete Blut im Raum (ca. Wohnzimmer) in Wasser, spurlos; größere Flächen mehrfach.
- **Revealing the Crimson Trail** (Stufe 1, S. 48): Nadel mit Öhr; Ritualist sticht sich damit ins Auge und blickt durch das Öhr. Sieht jedes verschüttete Blut, auch altes/getrocknetes; sehr alte/winzige Spuren Resolve + Awareness oder Investigation; Rest der Szene.
- **Innocence's Veil** (Stufe 4, S. 48-49): silbernes Messer, weiße Kerze, sterbliches Opfer. Hunger bis Frenzy-Rand (Hunger 5), dann Opfer völlig aussaugen. Diablerie-Spuren verschwinden (Scry the Soul, A Taste for Blood finden nichts), bis der Hunger wieder gestillt wird. Je nach Tenets Stains möglich.
- **Reawakened Vigor** (Stufe 4 [?], S. 49): Tremere/Inconnu-Geheimnis; ≥5 Rouse Checks Vitae, feines Keramikgefäß, geschmolzenes Blei. Ritual bis auf 1 Stunde Unterbrechung; Ergebnis: rostfarbene Kugel. Verzehrt (bei gelungenem Test) stellt **1 durch Torpor verlorenen Blood-Potency-Punkt** wieder her, +1 je Margin-Erfolg. Andere als der Ritualist: Stamina + Blood Sorcery oder Fortitude, Difficulty 6; je Margin-Fehlschlag **1 aggravierter Schaden**. Nur ein aktives Exemplar, Potenz sinkt nach Ausgraben bei Dämmerung.
- **Atrocity's Release** (Stufe 5, S. 49): dünn geschnittene menschliche Fortpflanzungsorgane, Moos/Meeresschwamm, Bezoar-Abrieb; Breiumschläge (mindestens eine Nacht Vorbereitung) auf tiefe Schnitte des Ziels, danach verbrannt und die Asche der Sonne ausgesetzt. Widerstand: Resolve + Blood Potency, Schwierigkeit = größerer Wert aus Erfolgen des Ziels oder Standard. Erfolg macht die **letzte Diablerie** rückgängig (Blood Potency, Disziplinen, Persönlichkeit, nicht Humanity); der Geist des Opfers bleibt zerstört. Totalversagen: die Essenz des Ziels wird zerstört, es wird vom letzten Diablerie-Opfer "besessen".

### The Black Hand, Sabbat (V5 The Black Hand S. 50-51)
- **Beelzebeatit** (1): vertreibt Tiere und Ungeziefer aus ~100 m²; Essig oder Alkohol; eine Szene oder Nacht.
- **Communal Vigor** (3): Rudelpriester teilt seine Blood Potency mit dem Rudel (bei Vaulderie), +3 Würfel auf Dominate/Presence gegen Rudelmitglieder; eine Nacht.
- **Galvanic Ruination** (3): zerstört elektrische Anlagen eines Gebäudes; Kupfermünze; Nebenwirkung Brände.
- **Simulacrum Gate** (5): Tor zu einer Nachbildung eines Zielorts; braucht Wochen der Vorbereitung, Opfer (je Reisendem ein Sterblicher, zur Aktivierung ein Vampir); nur ein bekanntes Exemplar.
Allgemein: [[Blood Sorcery: Rituale]], [[Blood Sorcery (Blutmagie)]], Players Guide (Players Guide, zum Abgleich).

### Blood-Stained Love (V5 Blood-Stained Love)
**Blood Sorcery Ritual 2: Le Sang de l'Amour (S. 154)**
Zuvor in **Blood Sigils** veröffentlicht (dort S. 63-64, siehe Blood Sigils: Neue Blood-Sorcery-Rituale (Stufe 1-5, Chained Rituals)), hier wegen Thema wiederabgedruckt. Zutaten: Blut von Caster und Geliebtem (je ca. ein Teelöffel, gleichzeitig entnommen, getrennt), zwei Glasfläschchen an Ketten oder Lederbändern. **Beide müssen sich beim Wirken begehren.** Der Caster singt ein Lied zum Lob des Geliebten an Aphrodite, Ishtar oder eine andere Liebes- oder Lustgottheit; die Liebenden tauschen die Fläschchen.
System: Bei gewonnenem Ritual-Wurf kann jeder **Resolve + Awareness** würfeln und weiß ungefähr, wo der andere ist (Entfernung grob: gleiche Stadt, Staat, anderer Ozean). Mehr Erfolge: Details des Zustands des anderen (Schiffsdeck schaukelt, steiles Gelände, Lärm). Critical Win: ein automatischer Erfolg auf die Wahrnehmung. Andere Erfolge: kurze Blicke und Gesprächsfetzen. **Totalfehlschlag:** das Blut mischt sich, beide sind verwirrt, **Composure −1** bis Ende der nächsten Szene (auch wenn beide Fläschchen zerbrechen). Wirkt nur, solange beide das Fläschchen des anderen tragen und es heil ist. Begehrt einer den anderen nicht (privat dem ST sagen), trocknet sein Fläschchen beim ersten Gebrauch und gerinnt; keine weiteren Nachteile.

## Quellen
- V5 Grundregelwerk S. 274-282 (Rituale)
- V5 Players Guide S. 98-106
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Oblivion$kbn$, array['Disziplinen','V5']::text[], $kbn$Disziplin der Schatten und der Toten. Im Grundregelwerk nicht enthalten, eingeführt im V5 Players Guide (Vampire: The Masquerade Players Guide) (S. 84-91). Clans: Clan Lasombra (Magisters, Keepers) und Clan Hecata (Nekromanten, Lazarenes) [V5 Players Guide S. 63, 84]. Zeremonien (Oblivions Gegenstück zu Ritualen): [[Oblivion: Zeremonien]].

## Allgemeines [V5 Players Guide S. 84]
- Spitznamen: Obtenebration, Necromancy, Shadowboxing, Abyssal Mastery, Mortis, Black Magic u. a. Quelle der Macht: "the Abyss" oder "the Labyrinth".
- Erscheint als **zweidimensionale Schatten** auf Oberflächen; Schläge treffen nur die Oberfläche, nicht den Schatten.
- Projektionen und Geister nehmen Feuer- und Sonnenschaden wie Vampire mit **Blood Potency 1**, dazu **1 Aggravated pro Runde** durch helles direktes Licht; gesegnete Waffen können schaden.
- **Wirkt nicht in hell beleuchteten Räumen** (Tageslicht, schattenlose Räume). Mäßig beleuchtet: **-1 Würfel**. UV- und Infrarotlicht stören nicht.
- Viele Kräfte verursachen **Stains**; Nutzer riskieren Humanity.
- Typ: mental; Masquerade-Bedrohung "Medium-High".

## Kräfte
- **1**: Kraft: Ashes to Ashes · Kosten, Pool, Dauer: 1 RC; Stamina + Oblivion gegen Stamina + Medicine oder Fortitude · Kern: Vernichtet Leichen mit eigenem Blut (nicht Vampire) · Seite: 85
- **1**: Kraft: The Binding Fetter · Kosten, Pool, Dauer: frei; Wits + Oblivion; Szene · Kern: Erkennt Fetters, an die Geister gebunden sind · Seite: 85
- **1**: Kraft: Oblivion's Sight · Kosten, Pool, Dauer: frei; Szene · Kern: Schwarze Augen, sieht im Dunkeln und unverborgene Geister · Seite: 85
- **1**: Kraft: Shadow Cloak · Kosten, Pool, Dauer: frei; passiv · Kern: +2 Würfel auf Stealth bzw. bedrohliche Wirkung · Seite: 85
- **2**: Kraft: Arms of Ahriman · Amalgam: Potence 2 · Kosten, Pool, Dauer: 1 RC; Wits + Oblivion; Szene · Kern: Schattententakel aus unbeleuchteten Stellen · Seite: 86
- **2**: Kraft: Fatal Prediction · Amalgam: Auspex 2 · Kosten, Pool, Dauer: 1 RC; Resolve + Oblivion gegen Wits + Occult; 24 Stunden · Kern: Fluchähnliches Pech für Sterbliche · Seite: 87
- **2**: Kraft: Shadow Cast · Kosten, Pool, Dauer: 1 RC; Szene · Kern: Projiziert eigenen Schatten als Quelle für Oblivion-Kräfte · Seite: 87
- **2**: Kraft: Where the Veil Thins · Kosten, Pool, Dauer: 1 RC; Intelligence + Oblivion; eine Runde · Kern: Spürt, wo der Schleier zur Totenwelt dünn ist · Seite: 87
- **3**: Kraft: Aura of Decay · Kosten, Pool, Dauer: 1 RC; Stamina + Oblivion gegen Stamina + Medicine oder Fortitude; Szene · Kern: Verderben der Umgebung, Nahrung verdirbt, Pflanzen welken · Seite: 88
- **3**: Kraft: Passion Feast · Amalgam: Fortitude 2 · Kosten, Pool, Dauer: frei; Resolve + Oblivion gegen Resolve + Composure; passiv · Kern: Ernährung von den Leidenschaften von Wraiths statt Blut · Seite: 88
- **3**: Kraft: Shadow Perspective · Kosten, Pool, Dauer: 1 RC; bis Szenenende · Kern: Sinne in einen Schatten in Sicht projizieren · Seite: 89
- **3**: Kraft: Shadow Servant · Amalgam: Auspex 1 · Kosten, Pool, Dauer: 1 RC; keine Probe; Szene · Kern: Selbstständiger Schattendiener, Spion · Seite: 89
- **3**: Kraft: Touch of Oblivion · Kosten, Pool, Dauer: 1 RC; eine Runde · Kern: Berührung lässt Körperteil katastrophal altern · Seite: 89
- **4**: Kraft: Necrotic Plague · Kosten, Pool, Dauer: 1 RC; Intelligence + Oblivion gegen Stamina + Stamina oder Fortitude · Kern: Krankheit für Sterbliche, auch ansteckend · Seite: 89
- **4**: Kraft: Stygian Shroud · Kosten, Pool, Dauer: 1 RC; Szene · Kern: Dunkelheit und gedämpfter Schall in der Umgebung · Seite: 90
- **5**: Kraft: Shadow Step · Kosten, Pool, Dauer: 1 RC; eine Runde · Kern: Schatten-zu-Schatten-Teleport · Seite: 90
- **5**: Kraft: Skuld Fulfilled · Kosten, Pool, Dauer: 2 RC; Stamina + Oblivion gegen Stamina + Stamina oder Fortitude · Kern: Alte Krankheiten oder Knochenbrüche wiederbringen, Ghul-Immunität gegen Alterung aufheben · Seite: 91
- **5**: Kraft: Tenebrous Avatar · Kosten, Pool, Dauer: 2 RC; Szene · Kern: Körper wird zweidimensionaler Schatten · Seite: 91

"Density of the Veil" (S. 88) ist eine Tabelle zur Schleierdichte, siehe Buch (im Textauszug zerlegt).

## Weitere Kräfte aus anderen Büchern
### Cults of the Blood Gods (V5 Cults of the Blood Gods S. 203-204)
- Nicknames: Obtenebration, Necromancy, Shadowboxing, Abyssal Mastery, Tenebrae Imperium, Mortis, Dark Arts, Black Magic, Entropy. Nur Lasombra und Hecata nutzen sie häufiger; Lasombra erweitern Kräfte, Hecata Zeremonien.
- Oblivion-Projektionen und Geister: Schaden durch Feuer und Sonne (wie Blood Potency 1), 1 Aggravated pro Runde durch helles direktes Licht, Schaden durch gesegnete Waffen. Hell erleuchtete Orte (Tageslicht, schattenlose Räume): Kräfte wirkungslos; mäßig hell: 1 Würfel Abzug. UV/Infrarot ohne Einschränkung.
- Typ Mental; Masquerade-Bedrohung Medium-High; Resonanz: Psychopathen und Gefühlskalte, leeres Blut ohne Resonanz.
- Regel: Bei jedem Rouse Check für eine Oblivion-Kraft oder Zeremonie bringt eine 1 oder 10 einen Stain zusätzlich zu Hunger; mit Re-Roll darf man das bessere Ergebnis wählen.

- **1**: Kraft (Amalgam): Ashes to Ashes · Kosten: Rouse · Pool: Stamina+Oblivion vs Stamina+Medicine/Fortitude · Kern: Leiche löst sich in 3 Runden auf; animierte Leiche 5 Runden minus Margin (min. 1); Krit: sofort; Totalpatzer: immun
- **1**: Kraft (Amalgam): The Binding Fetter · Kosten: frei · Pool: Wits+Oblivion · Kern: Fetter sehen/riechen; −2 auf Dexterity- und Wits-Würfe, solange aktiv
- **2**: Kraft (Amalgam): Fatal Precognition (Auspex 2) · Kosten: Rouse · Pool: Resolve+Oblivion (Diff 3+) · Kern: Vision vom Tod eines Nicht-Vampirs; 1 Runde gelähmt; je Margin ein Hinweis; Totalpatzer: blind für Szene; Eingriff in das Schicksal: +1 auf alle Difficulties für Gegner des Schicksals
- **2**: Kraft (Amalgam): Where the Shroud Thins · Kosten: Rouse · Pool: Wits+Oblivion (Diff 3) · Kern: Schleier-Dichte im Gebäude lesen, 1 Runde; Totalpatzer: falsche Anzeige
- **3**: Kraft (Amalgam): Aura of Decay · Kosten: Rouse · Pool: Stamina+Oblivion (Diff 3) vs Stamina+Medicine/Fortitude · Kern: 5 Yards: Pflanzen welken, Essen verdirbt; Lebende: je Margin 1 unhalved Superficial; Giftessen 2 Superficial pro Szene bis Behandlung (Int+Medicine Diff 3); Verwesungsgeruch: −2 auf Soziales; Szene
- **3**: Kraft (Amalgam): Passion Feast (Fortitude 2) · Kosten: frei · Pool: Resolve+Oblivion vs Resolve+Composure · Kern: Wraith in 3 Yards: 1 Aggravated Willpower beim Wraith, Hunger −1 bis zur nächsten Nacht; Stain möglich
- **4**: Kraft (Amalgam): Necrotic Plague · Kosten: Rouse, 2 Stains · Pool: Int+Oblivion vs Stamina+Medicine/Fortitude · Kern: Berührung; Schwache sofort infiziert; 1 Aggravated pro Szene für Oblivion-Rating Szenen; nur durch Vampirblut heilbar; Krit: ansteckend (jeweils 1 Runde weniger); Totalpatzer: 3 Aggravated + Rouse
- **5**: Kraft (Amalgam): Skuld Fulfilled · Kosten: 2 Rouse · Pool: Stamina+Oblivion vs Stamina+Medicine/Fortitude · Kern: Alte Krankheit/Verletzung kehrt zurück; Ghule verlieren Alterungsimmunität und Vitae; Krit: Herzstillstand möglich
- **5**: Kraft (Amalgam): Withering Spirit · Kosten: 2 Rouse, Stains variabel · Pool: Resolve+Oblivion vs Resolve+Occult/Fortitude · Kern: 2 Aggravated Willpower je Margin; Impaired = kehrt nicht als Wraith zurück

Schleierdichte-Tabelle (S. 205): Impenetrable (kein Tod, geweihter Boden: nichts passiert durch), Thick (kein Effekt), Thin (−1 Difficulty auf Oblivion), Frayed (−2, Zeremonien-Ort), Absent (−2; Wraiths passieren frei, Sterbliche 2 Superficial, unheilbar bis Verlassen).

Nomenklatur (S. 207): Skinlands = Welt der Lebenden; Shadowlands = tiefste Ebene, die Vampire mit Zeremonien betreten; Underworld = Reich der Wraiths mit Necropoli, für Vampire nur mit sehr fortgeschrittenen Zeremonien und Wraith-Sponsor (Augustus Giovanni verschwand dort); Oblivion/Abyss = Leere darunter.

### The Black Hand, Sabbat (V5 The Black Hand, Seitenzahl je Kraft)
- **Oblivion 4 (49)**: Kraft: Umbrous Clutch · Wirkung in Kürze: Reißt das Opfer durch den eigenen Schatten zum Anwender; Vampire testen auf Furcht- oder Furor-Frenzy. · Kosten, Pool: 1 Rouse, 1 Stain; Wits + Oblivion gegen Dexterity + Wits

Zeremonien aus allen Büchern: [[Oblivion: Zeremonien]].

## Quellen
- V5 Players Guide S. 84-91

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Oblivion: Zeremonien$kbn$, array['Disziplinen','V5']::text[], $kbn$Zeremonien sind das Oblivion-Gegenstück zu den Blood-Sorcery-Ritualen. Jede verlangt eine **Voraussetzungskraft** aus [[Oblivion]]. Quelle: V5 Players Guide (Vampire: The Masquerade Players Guide), S. 91-97. XP-Kosten: Ritual-Stufe x 3 wie bei Ritualen laut Charakterbogen-Tabelle [V5 Players Guide S. 65].

- **1**: Zeremonie: The Gift of False Life · Voraussetzung: Ashes to Ashes · Kern: Leichen erledigen einfache Aufgaben (ein Befehl, nichts Bedingtes); Werte "Mindless Corpse" · Seite: 92
- **1**: Zeremonie: Summon Spirit · Voraussetzung: The Binding Fetter · Kern: Ruft Wraith aus der Unterwelt; Zutaten: Fetter, Bild/Unterschrift, Vitae · Seite: 92
- **2**: Zeremonie: Awaken the Homuncular Servant · Voraussetzung: Where the Veil Thins · Kern: Körperteil oder kleines Tier (höchstens kleiner Hund, kein Flieger) wird loyaler Diener · Seite: 93
- **2**: Zeremonie: Compel Spirit · Voraussetzung: Where the Veil Thins · Kern: Zwingt einen Wraith; Fetter und Vitae nötig · Seite: 94
- **3**: Zeremonie: Host Spirit · Voraussetzung: Aura of Decay · Kern: Körper für Wraith öffnen; Tribut, Parasit und zwei gezogene Zähne · Seite: 94
- **3**: Zeremonie: Shambling Hordes · Voraussetzung: Aura of Decay · Kern: Aggressive Untote; frische Leiche plus Menschenopfer; Werte "Aggressive Corpse" · Seite: 95
- **4**: Zeremonie: Bind the Spirit · Voraussetzung: Necrotic Plague · Kern: Wraiths an Orte oder Personen fesseln; Opfer eines Unschuldigen · Seite: 96
- **4**: Zeremonie: Split the Veil · Voraussetzung: Necrotic Plague · Kern: Reißt den Schleier auf; Wraiths dringen in die Welt; Menschenopfer · Seite: 96
- **5**: Zeremonie: Lazarene Blessing · Voraussetzung: Skuld Fulfilled · Kern: Frisch Verstorbene zurückholen, nicht wie Angehörige sie kannten; Menschenopfer · Seite: 97

## Kreaturenwerte (Auszug)
- **Mindless Corpse:** Physical 2, Social 0, Mental 0; Health 4, Willpower 0; Intimidation 4. Heilt nicht, verwest (mindestens 1 Superficial pro Tag), immun gegen Sonnenlicht und Dominate [V5 Players Guide S. 92, 243].
- **Homuncular Servant:** Physical 1, Social 0, Mental 1; Health 3, Willpower 1; Athletics 4, Stealth 6, Intimidation 4 [V5 Players Guide S. 93].
- **Aggressive Corpse:** Physical 4, Social 0, Mental 0; Health 6, Willpower 0; Brawl 6, Intimidation 5 [V5 Players Guide S. 96, 243].

## Zeremonien aus anderen Büchern
### Cults of the Blood Gods (V5 Cults of the Blood Gods S. 208)
Rouse Check, 5 Minuten je Stufe, Resolve+Oblivion gewinnen (Difficulty = Stufe + 1). Zutaten nötig. Wohltätige Zeremonien nur auf sich selbst. Ghule/Thin-Bloods bekommen keine Zeremonien. Voraussetzungskraft nötig; Charaktererschaffung: eine Stufe-1-Zeremonie mit passender Kraft. XP = Stufe x 3; Lernen: Lehrer und mindestens Stufe² Wochen.

- **1**: Zeremonie: The Gift of False Life · Voraussetzung: Ashes to Ashes · Wirkung: Leichen = Oblivion-Rating (oder vorbereitete Körper), einfache Befehle; Krit doppelt. Mindless Corpse: Physical 2, Social 0, Mental 0, Health 4, WP 0, Intimidation 4; faulen 1 Superficial/Tag; General Difficulties
- **2**: Zeremonie: Summon Spirit · Voraussetzung: Binding Fetter · Wirkung: Wraith per Fetter rufen; erscheint als Schatten; Reise u. U. Nächte; nur am Zeremonienort, endet mit Szene; Diff 2/1
- **2**: Zeremonie: Awaken the Homuncular Servant · Voraussetzung: Where the Shroud Thins · Wirkung: Körperteil oder kleines Tier (max. Hund, nicht fliegend); Spion, folgt, 100 Yards Reichweite; aktiv Erfolge-Nächte, Krit ewig. Homunculus: Physical 1, Mental 1, Health 3, WP 1, Athletics 4, Stealth 6, Intimidation 4; 3/1
- **2**: Zeremonie: Compel Spirit · Voraussetzung: Where the Shroud Thins · Wirkung: Oblivion-Ceremony vs Wraith Resolve+Composure; Aufgaben = Erfolge (mittel), je 2 Erfolge eine schwere; Krit: beliebig; endet mit Chronik/Auftrag, dann ewige Feindschaft; Gewinn Wraith: Margin Superficial; Fetter beschädigen: 1-3 Aggravated WP
- **3**: Zeremonie: Host Spirit · Voraussetzung: Aura of Decay · Wirkung: Wraith übernimmt Körper: +2 Würfel Physical, +2 Health, Stimme im Kopf; Dauer Erfolge-Szenen; Willpower-Schaden heilt nach Abgang; Besitzergreifung: Resolve+Composure-Wettstreit
- **3**: Zeremonie: Shambling Hordes · Voraussetzung: Aura of Decay · Wirkung: Opfer + Leichen; Hunger-Frenzy-Test Diff 2; Oblivion-Rating Leichen, Krit doppelt, kein Verfall; Aggressive Corpse: Physical 4, Health 6, Brawl 6, Intimidation 5, Biss +2 Aggravated; 3/2
- **4**: Zeremonie: Bind the Spirit · Voraussetzung: Necrotic Plague · Wirkung: Wraith dauerhaft an Ort/Person binden (Salzkreis, Opfer eines Unschuldigen); Emotion des Wraiths: −2 Würfel beim Widerstehen für Betroffene
- **4**: Zeremonie: Split the Shroud · Voraussetzung: Necrotic Plague · Wirkung: Seidentuch, Opfer, Skalpell; Frenzy-Test Diff 2; je Erfolg Schleier −1 Stufe bis Absent (nach dem Kapitel zurück auf Frayed)
- **5**: Zeremonie: Ex Nihilo · Voraussetzung: Withering Spirit · Wirkung: Nur nach Split the Shroud am selben Ort; Masken, Vitae an den Füßen, je eine Münze pro Hand; 3 Rouse + 1 WP; Erfolge = Begleiter; Shadowlands-Regeln siehe unten
- **5**: Zeremonie: Lazarene Blessing · Voraussetzung: Skuld Fulfilled · Wirkung: Wraith besetzt frische Leiche (Opfer, Weihrauch, Säugetierherz, Silberpulver); Körper behält Physical und Disziplinen, Social/Mental wie der Wraith; heilt 1 Health

Shadowlands-Regeln (Ex Nihilo, S. 214): Wraiths greifen auch Willpower an (Resolve+Composure vs Strength+Brawl, bis 3 Yards, Aggravated); Rouse alle 24 Stunden; keine sinnvolle Interaktion mit Lebenden (Wahrnehmung Diff 4+), Ende kostet 1 WP + Rouse; Disziplinen funktionieren; Füttern nur von Mitreisenden (Wraiths nur mit Passion Feast); zerstörte Vampire hinterlassen keinen Wraith.

### Gehenna War (V5 Gehenna War)
- **The Shallow Slumber** (Stufe 3, S. 50): Voraussetzung Passion Feast oder Touch of Oblivion. Holzkohle, 1 Rouse Check Vitae, Sigillen auf Haut (Flüche auf Götter/Heilige der Gesundheit). Je Margin-Erfolg zählt Blood Potency für **Torpor-Dauer und vorzeitiges Erwachen** um 1 niedriger, Humanity (nur dafür) um 1 höher. Totalversagen verlängert die Torpor (Potenz +1, Humanity -1). Ein Versuch pro Subjekt und Torpor; auch auf andere, auch vor der Torpor. Sigillen halten, bis abgewaschen/beschädigt, meist höchstens eine Woche.

### The Black Hand, Sabbat (V5 The Black Hand S. 52)
- **Blinding the Alloy Eye** (2, Voraussetzung Shadow Cast): Kameras zeigen den Anwender verzerrt; Aluminiumgeflecht; eine Szene.
- **Harrowhaunt** (3, Voraussetzung Aura of Decay): Ort bekommt dauerhaften Schrecken durch gequälte Sterbliche; Sterbliche testen Composure + Resolve, Vampire Furcht-Frenzy je Szene.
- **Befoul Vessel** (4, Voraussetzung Necrotic Touch): Sterblicher wird zu Gift: Trinkende gewinnen statt zu sättigen 1:1 Hunger; das Opfer stirbt in der folgenden Nacht.
Allgemein: [[Oblivion]], [[Oblivion: Zeremonien]].

### Blood-Stained Love (V5 Blood-Stained Love S. 152)
**Oblivion Ceremony 2: Maw of Ahriman (S. 152)**
Zutaten: ein völlig dunkler, stiller Raum. Prozess: Der Vampir versenkt sich in Dunkelheit und Stille, dann schreit er so laut wie möglich, um Platz für die Dunkelheit des Abyss zu machen. System: **Ceremony-Wurf**. Mund (oder anderes Körperloch) wird zum **schwarzen Nichts**, das **leblose Gegenstände binnen Sekunden vernichtet**. Beschrieben als Überraschung für Sexpartner mit bösen Absichten. Für die Dauer kann der Charakter nicht sprechen (bei Mund), ein **Biss verursacht 1 aggravierten Willpower-Schaden** zusätzlich, und er kann **keinen Hunger stillen**, da geschlucktes Blut vernichtet wird. Dauer bis Sonnenaufgang oder Abbruch. **Abbruch** kostet Fleisch: ein Stück Körper in eine Körperöffnung stecken, **1 Superficial-Schaden**, der nicht reduzierbar ist (Abyss frisst Fleisch); heilt normal. Siehe [[Oblivion: Zeremonien]].

## Quellen
- V5 Players Guide S. 91-97
- V5 Gehenna War S. 46-51
- V5 Sabbat: The Black Hand S. 46-54
- V5 Blood-Stained Love S. 151-154 (Rules of Desire: Disciplines)

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Disziplinen$kbn$, $kbn$Thin-Blood Alchemy (Dünnblut-Alchemie)$kbn$, array['Disziplinen','V5']::text[], $kbn$Disziplin der **Thin-Bloods** (Vampire der jüngsten Generationen mit sehr dünnem Blut; siehe Clans - Übersicht (V5) und Blutpotenz (Blood Potency)). Das dünne Blut hat kaum eigene Macht, dient aber als **Katalysator**: Gemischt mit Menschenblut starker Resonanz (und teils anderen Substanzen) werden Wirkungen anderer Disziplinen nachgeahmt (**Formeln**, Formulae) sowie einige eigene.

- **Spitznamen:** Cooking, Home Brew, the Craft, Mashup.
- **Stimmung:** Ein Produkt von Drogenszene und Cocktailkultur; Gerüchte über Elixiere für Sonnenlicht, Kommunion mit Antediluvianern, Golconda. Viele Älteste halten Alchemie für "verwässerte Diablerie"; Alchemisten bleiben besser aus dem Blickfeld des Hofes (siehe Kindred-Gesellschaft).
- **Masquerade Threat:** Variiert mit Kraft und Methode.
- **Blood Resonance:** Pro Formel nötig und je Formel unterschiedlich (Resonanz: Buch S. 226; zu Hunger und Fütterung siehe Hunger (Hungerwürfel, Messy Critical, Bestial Failure)).

## Was Alchemie kann und nicht kann

- Kann **einige Blood-Sorcery-Kräfte** nachbilden (die, die das Blut des Anwenders betreffen), aber **keine Rituale** ([[Blood Sorcery: Rituale]], [[Blood Sorcery (Blutmagie)]]).
- Der Storyteller darf jede andere Kraft aus Balancegründen oder wegen Plausibilität für Alchemie sperren (und später revidieren) oder einzigartige Rezepte andeuten (z. B. aus der Schweiz oder einer Bibliothek in Kairo).
- Die Disziplin ist jung; viele Mixturen sind unerforscht.

## Grundregeln

- **Zutaten (immer)**: Eigenes Blut des Alchemisten **plus** Menschenblut der passenden **Resonanz** (Blutbeutel oder Coffee-to-go-Becher genügt; Menge je nach Resonanzstärke und Storyteller)
- **"Power level"**: Bezeichnet immer die **Alchemiestufe** der Formel, nicht die Stufe der nachgeahmten Kraft
- **Destillationskosten**: **1 Rouse Check** (das eigene Vitae)
- **Aktivierungskosten**: Wie bei der normalen Kraft: kostenlos oder weitere Rouse Checks
- **Destillationsprobe**: Nach der Aktivierung; Pool je nach Methode. Erfolge bestimmen die Wirkungsgüte
- **Alchemiestufe als Ersatz**: Wo eine Kraft eigene Proben verlangt, wird die **Alchemiestufe** statt der Disziplinstufe eingesetzt
- **Formeln lernen**: Je **Punkt in Alchemy 1 Formel gratis**; weitere durch XP und Experimentieren; Forschungszeit nötig. Notieren, welche Formeln bekannt sind und welche Spezialzutaten sie brauchen

### Wirkung nach Erfolgen der Destillationsprobe

- **2**: Kraft schwach, "fluky" oder verspätet
- **4**: Kraft wirkt wie vorgesehen
- **6**: Kraft verstärkt

### Zutaten und Würfelmodifikatoren

Die gelisteten Zutaten sind Vorschläge; jeder Alchemist entwickelt eigene (oft codierte) Rezepte. Kaltes oder geronnenes Blut kann reichen, wenn man genug hat. Zutaten dürfen auch immateriell sein (eine Erfahrung oder Emotion im Blut). Der Storyteller modifiziert den Pool um **ein bis zwei Würfel**:

- **+1**: Sehr seltene/teure Zutat (mindestens eine Geschichte zur Beschaffung oder Resources-Punkte über der Formelstufe)
- **-1**: Billiger Ersatz aus dem Baumarkt (nur wenn eine bessere gelistete Zutat ersetzt wird)
- **+1**: Sehr potent oder magisch (Einhornhorn, rotes Quecksilber, Menschenblut mit Dyscrasia, Werwolfblut, Vitae mit Blood Potency zwei über der Formelstufe)
- **-1**: Medizinisches Blutbeutelblut, eingeschmolzene Kerzen aus dem New-Age-Laden oder andere Fake-Magie
- **+1**: Kreativität des Spielers bei den Zutaten, v. a. wenn Beschaffung Ärger macht oder die Story voranbringt

## Destillationsmethoden

Beim **ersten Punkt** in Alchemy wählt der Alchemist **eine Methode**. Eine andere Methode zu lernen heißt, bei null zu beginnen (zählt wie eine eigene Disziplin); Formeln gelten nur für die Methode, für die sie gelernt wurden.

- ****Athanor Corporis****: Prinzip: Eigener Körper ist der Ofen (Biofeedback, Initiationselixier oder Intuition). Zutaten sind meist Mixe verschiedener Resonanzen, daher Blut mehrerer Opfer nötig · Pool: **Stamina + Alchemy** + Rouse Check · Besonderheiten: Alchemist trinkt die Blutsorten, Destillation in den Adern. **Nur eine Kraft gleichzeitig aktiv**; neue Kraft muss erst destilliert werden (mind. **3 Züge** Konzentration, nichts anderes möglich)
- ****Calcinatio****: Prinzip: Der Körper eines **Menschen** ist der Ofen; Anpassung durch emotionalen Druck und Beschwörungen (manche nutzen Drogen). Alchemist füttert den Menschen mit seinem Blut (Destillationskosten) · Pool: **Manipulation + Alchemy** · Besonderheiten: Zum Aktivieren trinkt der Alchemist das Blut des Menschen (benötigter gestillter Hunger = **Power level minus 1**). Nur **eine Kraft pro Opfer**; sie bleibt im Opfer, solange es im gleichen emotionalen Zustand gehalten wird. Aktivierung dauert so lange wie das Aussaugen der Menge (siehe Fütterungsregeln, S. 212)
- ****Fixatio****: Prinzip: Konventioneller Athanor (Brennofen, Metallofen, Meth-Kocher, Propantank). Eigenes Blut plus meist seltene, inerte Zutaten · Pool: **Intelligence + Alchemy** · Besonderheiten: Formeln sind **fixiert**: als Fläschchen tragbar und zum Aktivieren trinkbar; **Probe erst beim Trinken**. Ohne Labor keine neuen; höchstens "One-Pot" für Stufe 3 oder niedriger mit Druckkocher (**-2 Würfel**). Tragen: Anzahl Formeln = **Wits oder Dexterity**. Lagern: **2 x (Alchemy + Haven-Punkte)** (Kühlschrank fast Pflicht). **Eine Kraft pro Zug** aktivierbar

## Stufen der Alchemie

- **1**: Nachahmbar: Eigene Stufe-1-Formeln (siehe unten); keine Fremddisziplin · Forschung: nicht genannt · Destillation: nicht genannt
- **2**: Nachahmbar: Stufe-**1**-Kräfte anderer Disziplinen · Forschung: mind. **eine Woche** je Formel · Destillation: nicht genannt
- **3**: Nachahmbar: Stufe-**2**-Kräfte · Forschung: mind. **ein Monat** · Destillation: mind. **eine Nacht**
- **4**: Nachahmbar: Stufe-**3**-Kräfte; zusätzlich ein **Tropfen Vitae** eines Vampirs des passenden Clans oder mit der nachgeahmten Disziplin · Forschung: mind. **drei Monate** · Destillation: mind. **drei Nächte**
- **5**: Nachahmbar: Stufe-**4**-Kräfte · Forschung: mind. **drei Jahre** · Destillation: **ein Monat**

Hinweis zum Tropfen Vitae (Stufe 4): Der Spender muss die Kraft nicht beherrschen (für Shapechange reicht Blut eines Gangrel oder eines Vampirs mit Protean); die Macht liegt im Blut. Der Tropfen kostet den Spender keine Health und stiftet **kein Blutsband**. Solche Spenden gibt es meist nur für einen großen Gefallen (Boon) oder weil der Spender eine gefährliche Mission hat, die er über die Coterie des Alchemisten erledigen lassen will.

## Formeln im Grundregelwerk

Aktivierung kostet meist 1 Rouse Check; Zutaten sind Vorschläge.

### Stufe 1

- ****Far Reach****: Zutaten: Eigenes Blut, cholerisches Menschenblut, geschmolzene Nylonfasern oder zerriebener Kühlschrankmagnet oder Nootropika aus dem Internet · Aktivierung: 1 Rouse Check; Pool Resolve + Alchemy vs. Strength + Athletics · Wirkung: Telekinese: Objekte/Personen **unter 100 kg** in Sicht und **näher als 10 m** heben, schieben, ziehen. Zu schwach für Verletzungen durch den Schlag (zerbrechliche Dinge können brechen). Ausnahme: Messer/kleine Metallwerkzeuge mit Resolve + Alchemy bei **-2 Würfeln**, +1 Schaden. Aktiv widerstehende Person: Wettstreit; Sieg erlaubt ziehen bis in Griffweite oder werfen **1 m pro Margenpunkt** mit gleich viel Superficial-Schaden, Ziel liegt am Boden. Schweben halten: Resolve + Alchemy (Schwierigkeit 3) **jeden Zug**. Feinmotorik (z. B. Granatenstift): Wits + Alchemy, Schwierigkeit nach Storyteller · Dauer: Ein Zug, sofern gehalten
- ****Haze****: Zutaten: Eigenes Blut, phlegmatisches Menschenblut, Trockeneis oder Zigarrenrauch oder Autoabgase · Aktivierung: 1 Rouse Check · Wirkung: Nebel umgibt den Alchemisten; Identifizierung und Fernangriffe auf ihn mit **-2 Würfeln**. Mit weiterem Rouse Check bis zu **5 Personen** · Dauer: Eine Szene oder bis freiwillig beendet
- ****Profane Hieros Gamos****: Zutaten: Eigenes Blut, Blut von fünf Gefäßen, die sich voll mit dem gewünschten Geschlecht identifizieren · Aktivierung: n. a. (kein Wurf/Aktivierung genannt) · Wirkung: Nach dem Brauen selbst durchgeführte Kastration und/oder Mastektomie, dann Tagesschlaf; beim Erwachen ist der Körper "perfekt" im gewünschten Geschlecht, als wäre er so geboren (auch Geburt selbstgemachter Duskborn-Frauen wird erwähnt). Durch angepasstes Verfahren auch andere Konfigurationen oder agender · Dauer: Dauerhaft bis erneut ausgeführt

### Stufe 2 (Nachahmung von Stufe-1-Kräften)

- ****Envelop****: Zutaten: Eigenes Blut, melancholisches und phlegmatisches Menschenblut, Kaliumchlorat, Smog oder Halongas · Aktivierung: 1 Rouse Check; Wits + Alchemy vs. Stamina + Survival · Wirkung: Nebel umhüllt ein Ziel in Sicht: **-3 Würfel** auf sichtbasierte Wahrnehmung und Fernangriffe. Bei Sterblichen zusätzlich Erstickung: Wettstreit Wits + Alchemy vs. Stamina + Survival; Sieg: nur Husten/Würgen, kritischer Sieg: Bewusstlosigkeit. Nur ein einzelnes Ziel zur gleichen Zeit · Dauer: Bis Szenenende oder freiwillig beendet

### Stufe 3 (Nachahmung von Stufe-2-Kräften)

- ****Defractionate****: Zutaten: Eigenes Blut, sanguines und melancholisches Menschenblut, **einige ml** O-negatives Blut, schimmeliger Spinat, heißer schwarzer Kaffee, Natriumoctanoat · Wirkung: Homöopathisches Elixier, das **fraktioniertes** Blutbeutelblut wieder "frisch" macht, sodass Vampire **ohne Iron Gullet** Nahrung daraus ziehen. Pro Erfolg der Destillationsprobe genug für **einen Blutbeutel** (stillt 1 Hunger). Jeder Vampir kann es dann trinken. **Athanor Corporis:** eigene Vene einmal pro Nacht anzapfen bis zur nächsten Fütterung oder Hunger 5, ohne neue Destillationskosten. **Calcinatio:** Gefäß nach einer Woche wieder anzapfbar, ohne neue Kosten, aber das Gefäß zahlt jedes Mal **3 Aggravated** Health-Schaden. Fixatio: im Fläschchen

### Stufe 4 (Nachahmung von Stufe-3-Kräften, mit Vitae-Tropfen)

- ****Airborne Momentum****: Zutaten: Eigenes Blut, cholerisches und sanguines Menschenblut, Champagner, Vogelblut, Helium, Scopolamin oder Belladonna-Extrakt · Aktivierung: 1 Rouse Check; Strength + Alchemy vs. Strength + Athletics (falls bestritten) · Wirkung: Nur Anwender: fliegen/schweben in alle Richtungen mit etwa Lauftempo; Menschenmasse tragbar bei Gehtempo. Unwilliges Opfer tragen oder den Flieger herunterziehen: Wettstreit Strength + Alchemy vs. Strength + Athletics · Dauer: Eine Szene

### Stufe 5 (Nachahmung von Stufe-4-Kräften)

- ****Awaken the Sleeper****: Zutaten: Eigenes Blut, cholerisches oder sanguines Menschenblut, Adrenalin, Ammoniumcarbonat, Hirschhornsalz, Koffein oder Benzedrin, Melatonin · Wirkung: Elixier, in Menschenblut gemischt, **weckt einen Vampir aus dem Torpor**. Pro Erfolg der Destillationsprobe **über 2** kann es einen Vampir dieser Blood Potency wecken (Beispiel: 5 Erfolge = Blood Potency 3 oder niedriger, 5 - 3 = 2). **Athanor Corporis:** eigene Vene einmal pro Nacht, ohne neue Kosten. **Calcinatio:** Gefäß nach einer Woche wieder anzapfbar, Gefäß zahlt **5 Aggravated** Health-Schaden. Der Alchemist kann das Blut des Gefäßes auch direkt dem Schläfer geben (Satz im Textauszug abgebrochen, unklar)

## Querverweise

- [[Blood Sorcery (Blutmagie)]], [[Blood Sorcery: Rituale]], [[Disziplinen: Übersicht, Clans und Regeln]], Clans - Übersicht (V5), Blutpotenz (Blood Potency), Hunger (Hungerwürfel, Messy Critical, Bestial Failure), Rouse Check (Blut wecken), Grundregeln und Proben (Storyteller System).

## Auffälligkeiten im Textauszug

- Das Grundregelwerk listet nur wenige Beispielformeln (je eine bis drei pro Stufe); eine vollständige Formelliste fehlt im Textauszug.
- Die Beschreibung von **Alchemiestufe 1** nennt im Text keine eigenen Kostenwerte für Forschungs-/Destillationszeit.
- Bei **Profane Hieros Gamos** nennt die Quelle weder Aktivierungskosten noch Würfelpool.
- Der Text von **Awaken the Sleeper** bricht am Seitenende ab ("direkt..."); die Fortsetzung fehlt im Auszug (unklar).
- In der Tabelle der Destillationserfolge stehen Zahlen und Texte getrennt (2/4/6); die Zuordnung ist durch das Layout wahrscheinlich, aber nicht zeilengenau belegt.

## Ergänzung: Sabbat (Pfad der Sonne)
Zwei zusätzliche Formeln (Portable Shade, On-Demand Sunburn) stehen in *Sabbat: The Black Hand* S. 53-54, siehe The Black Hand. Der Pfad der Sonne nutzt Alchemie häufig (Pfade der Erleuchtung (Sabbat, The Black Hand)).

## Ergänzung: Blood Sigils (2026-12-12)
Neue Formeln (Elevate/El, Copycat, Saturn's Flux u. a.) in Blood Sigils: Neue Thin-Blood-Alchemy-Formeln (Stufe 1-5); Selbstbau, Fälschen von Disziplinen und Labor-Unfälle in Blood Sigils: Eigene Rituale und Formeln erfinden, Labor-Unfälle; Formeln für echte Vampire plus Wheel of Misfortune (V5 Blood Sigils S. 80-81); Szene und Kettle Battles in Blood Sigils: Furcus, Orte und Handel der Szene (S. 46-47).

## Weitere Formeln aus anderen Büchern
### Players Guide (V5 Players Guide S. 103-106)
- **1**: Formel: Mercurian Tongue · Kern: Spricht Muttersprache des Sterblichen, dessen Blut verwendet wurde; 1 RC; eine Nacht · Seite: 103
- **1**: Formel: Plug-In · Kern: Schwacher Strom aus dem Körper für Lichter oder Geräte; 1 RC; Resolve + Alchemy · Seite: 103
- **2**: Formel: Friends List · Kern: Silberne Fäden zeigen Verbindungen zwischen Sterblichen und Kindred; 1 RC; Intelligence + Alchemy; Szene · Seite: 104
- **3**: Formel: Mandagloire ("The Funk") · Kern: Gas lähmt Sterbliche und Übernatürliche; 1 RC; Stamina + Alchemy gegen Stamina + Resolve · Seite: 104
- **4**: Formel: Short Circuit · Kern: Überlädt Elektrik per Berührung; 1 RC · Seite: 105
- **4**: Formel: Toxic Personality · Kern: Ätzende Galle, +2 Schaden auf Brawl; 1-2 RC; Strength oder Dexterity + Alchemy gegen Dexterity + Athletics · Seite: 105
- **5**: Formel: Flowering Amaranth · Kern: Gemeinsame Diablerie durch bis zu drei Thin-Bloods an einem Vollblut-Kindred; Beteiligte erhalten 1 Punkt einer Clan-Disziplin des Opfers (zufällig), verlieren 1 Humanity · Seite: 106
- **5**: Formel: Moment of Clarity · Kern: +4 Würfel auf Mental- und Disziplin-Pools, immun gegen Messy Criticals und Frenzy; 1 RC; Szene · Seite: 106

### Gehenna War (V5 Gehenna War S. 50-51)
Formeln aus der Ich-Perspektive einer Duskborn-Alchemistin ("Auntie AJ").
- **Whiff-Its** (Stufe 2, S. 50-51): Zutaten Vitae, phlegmatisches/sanguinisches Menschenblut, Parfüm, frischer Kompost, Ammoniak, zerstoßene Tierfingernägel. 1 Rouse Check. Bis Dämmerung riecht der Alchemist das Kindred mit höchster Blood Potency in der Nähe; bei Gleichstand Resolve + Awareness Difficulty 3 zur Unterscheidung/Spurverfolgung; eingesperrte Kindred ST-Schwierigkeit.
- **Beast Mode** (Stufe 4 [?], S. 51): Vitae, cholerisches/sanguinisches Blut, **Vitae Blood Potency 4+**, PCP, Adrenalin-Injektor, saure Milch, Natron. 1 Rouse Check. Gibt Zugriff auf **eine Stufe-5-Kraft** aus Celerity, Fortitude oder Potence (Disziplin zählt als 5); beim Einnehmen Willpower-Test Difficulty 2 gegen Frenzy; die Vitae-Spenderin muss die Disziplin auf Stufe 5 besitzen, sonst Fehlschlag. Eine Szene.
- **Juice Box** (Stufe 5 [?], S. 51): Zutaten der Zielformel plus **Methusalem-Vitae**, leere Saftpackung. 1 Rouse Check. Nach 24 Stunden Ruhe nutzbar für **jeden Duskborn oder Kindred**, alle Kosten/Pools/Dauer der Original-Formel. Das Risiko liegt beim Alchemisten (Methusalem-Blut); eine Variante mit Risiko beim Einnehmenden steht in Blood Sigils S. 80 (V5 Blood Sigils (Quellenbuch)).

## Quellen
- V5 Grundregelwerk S. 282-287
- V5 Players Guide S. 98-106
- V5 Gehenna War S. 46-51

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Regeln$kbn$, $kbn$Clan Hecata: Regeln aus Cults of the Blood Gods$kbn$, array['Regeln','V5']::text[], $kbn$Ergänzende Regeln für Hecata aus V5 Cults of the Blood Gods (Seitenzahlen je Abschnitt). Oblivion-Kräfte und Zeremonien stehen bei [[Oblivion]] und [[Oblivion: Zeremonien]].

## Embrace, Archetypen (S. 200-202)
Hecata Embracen ritualisiert (beobachten, anwerben, abstimmen), spontane Embraces sind verpönt. Beliebt: Kingpins, Selbststarter, Mediziner, Okkultisten, Akademiker. Archetypen: Champion Bullshitter (Diplomat/Trickser für Camarilla- und Anarch-Höfe), Forensic Specialist (Krankenschwester, Chirurg, Polizei: manipuliert Beweise), Natural Necromancer (Sterblicher mit Todesmagie-Talent, sonst Retainer), Prodigal Child (unfähiger Nachfahre mit Namen, oder aufsteigender Stern), Unscrupulous Banker (Bank der Kindred, "Switzerland").

## Shifts in the Blood (S. 202)
Nach ST-Wahl: Giovanni tauschen Auspex gegen Dominate, Samedi Auspex gegen Obfuscate, Lamiae Auspex gegen Potence, Nagaraja Fortitude gegen Dominate. Dann können Amalgame entfallen; Standard bleibt Auspex, Fortitude, Oblivion. Alternative: exklusive 4-Punkte-Merit für die Ersatz-Disziplin als vierte Clan-Disziplin.

## Compulsion Morbidity (S. 202-203)
Der Vampir studiert Umstehende auf Krankheit und nahen Tod. Bis er einen Tod ohne übernatürliche Mittel vorhergesagt oder die Ursache eines örtlichen Todes geklärt hat: 3 Würfel Abzug auf andere Würfe bis Szenenende. Schlüsse müssen nur möglich sein.

## Bane (S. 203)
Hecata-Biss ist schmerzhaft, nur schädliche Drinks (Blutverlust, Corebook S. 212). Nicht gefesselte Sterbliche wehren sich. Auch Gezwungene oder Willige: Stamina + Resolve gegen Difficulty 2 + Bane Severity, sonst Zurückzucken. Vampir-Opfer: Frenzy-Test Difficulty 3 (Terror-Frenzy). Auswege: Blutbeutel, frische Leichen, Nadel/Aderlass; Lieferungen stummer oder komatöser Gefäße durch das Netz "Circulatory System".

## Life in the Underworld: Wraith-SPCs (S. 215-217)
Regeln wie Spectre (Corebook S. 377), außer wo genannt. Schattenlande: ewige Dämmerung, Orte verzerrt durch Emotionen; Vampire sind dort nicht Spitzenprädator, Spectres und wütende Geister saugen Willenskraft.
- **Ghost in the Machine**: Pools: Physical 3, Social 3, Mental 5; Craft 6, Drive 7, Stealth 7, Intimidation 5, Science 6, Technology 7 · Health/WP: 5/4 · Besonderheit: Besetzt Maschinen statt Menschen (Pool 7: Technology oder Drive); sendet Botschaften, lässt Geräte überhitzen oder fahren; Maschine zerstört = Geist ausgeworfen · Diff: 3/2
- **Poltergeist**: Pools: Physical 5, Social 3, Mental 2; Athletics 6, Brawl 7, Larceny 6, Stealth 7, Intimidation 6 · Health/WP: 7/4 · Besonderheit: Kann keine Menschen besetzen; physische Einflüsse pro Szene = Willpower (sinkt mit Aggravated WP-Schaden); Klauen Pool 7, Superficial ungehalbiert, Schaden-Mod +2; geworfene Gegenstände Pool 6 · Diff: 4/2
- **Puppeteer**: Pools: Physical 4, Social 4, Mental 5; Brawl 6, Drive 7, Stealth 6, Insight 7, Intimidation 6, Performance 7, Persuasion 6, Subterfuge 7, Awareness 6 · Health/WP: 6/6 · Besonderheit: Besessenheit; imitiert Persönlichkeit · Diff: 3/2
- **Screamer**: Pools: Physical 3, Social 5, Mental 4; Stealth 5, Intimidation 8, Performance 7, Persuasion 6, Subterfuge 6 · Health/WP: 5/5 · Besonderheit: Keine Besessenheit; Schrei Pool 8 gegen Composure+Resolve, wirkt wie Dread Gaze (Corebook S. 267) ohne Sichtkontakt · Diff: 4/2
(Im Buch sind Zuordnung der Werte und Beschreibungen auf S. 216-217 in der Extraktion vermischt; Zuordnung nach Reihenfolge, Abweichungen möglich.)

## Quellen


Stand: 2026-12-12 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Regeln$kbn$, $kbn$XP-Vergabe, Steigerung und neue Vorteile$kbn$, array['Regeln','V5']::text[], $kbn$Sammelseite. Die Basistabelle steht in [[XP-Vergabe, Steigerung und neue Vorteile]] und wird hier nicht ersetzt, sondern um alle Sonderfälle ergänzt: Wie bekommt man XP, wofür gibt man sie aus, welche Bedingungen gelten bei Disziplinen, Merits, Backgrounds, Contacts und Loresheets.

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
- **Kraftwahl:** pro Punkt eine Kraft der neuen oder niedrigerer Stufe; Amalgame brauchen Punkte in der Zweitdisziplin ([[Disziplinen: Übersicht, Clans und Regeln]]).
- **Caitiff:** jede Disziplin Stufe x 6, keine In-Clan-Disziplinen (Caitiff (die Clanlosen)).
- **Thin-Bloods:** Alchemie zum Clan-Disziplin-Satz (x 5), auch ohne den Merit (V5 Players Guide S. 124; Castoffs: Caitiff und Thin-Bloods (Players Guide)). Merit **Discipline Affinity**: Weiterlernen wie Out-of-Clan (Thin-Bloods (Duskborn, die Dünnblütigen)). Blood Potency steigt nur durch Diablerie bis zur 13. Generation (V5 Grundregelwerk S. 215).
- **Ghule:** nur Stufe-1-Kräfte der Disziplinen des Domitors, je **10 XP**; zählen immer als Wert 1 (Sterbliche und Ghule als Spielercharaktere (Companion), Ghule und Sterbliche spielen (Players Guide)).
- **Clan-Bane-Variante Hecata (Decay):** Erwerb von Retainer-, Haven- und Resources-Vorteilen kostet XP **plus Bane Severity** (V5 Players Guide S. 57, optional; Clan-Bane-Varianten (optional)).
- **Rituale, Zeremonien, Formeln:** XP **und** Zeit, Richtwert mindestens Stufe zum Quadrat in Wochen ([[Blood Sorcery (Blutmagie)]], [[Blood Sorcery: Rituale]], [[Oblivion: Zeremonien]], [[Thin-Blood Alchemy (Dünnblut-Alchemie)]]).

## 4. Blood Potency

- Normalfall: ein Punkt je etwa **100 Jahre** aktives Unleben; Torpor senkt um einen Punkt je 50 Jahre; nie unter dem Minimum und nie über dem Maximum der Generation (V5 Grundregelwerk S. 215; Blutpotenz (Blood Potency), Generation).
- Per XP: neue Stufe x 10. Wie die Buchregel Alterung und XP-Kauf abstimmt, benennt der Text nicht; Kauf braucht deshalb eine Begründung im Spiel (ST-Entscheid). [unbelegt]
- Weitere Wege: Diablerie (Diablerie), Embrace durch mächtigen Sire (Blutpotenz (Blood Potency)).

## 5. Neue Vorteile erwerben

**Allgemein.** Merits, Backgrounds und Loresheet-Punkte kosten **3 XP je Punkt**. Alle Vorteile sind optional und am besten bei der Erschaffung; Kauf im Spiel nach Absprache mit dem ST, mit Rollenspiel oder Downtime (V5 Forbidden Religions S. 85; V5 Grundregelwerk S. 130; [[Merits und Flaws]], [[Backgrounds (Hintergründe)]]).

**Flaws.**
- Wer nach der Erschaffung Flaw-Punkte nimmt, erhält gleich viele Advantage-Punkte (V5 Forbidden Religions S. 85).
- Standalone-Flaws darf man ohne Merit-Punkte im selben Background nehmen und später per XP in Merits umwandeln (V5 Players Guide S. 109; [[Backgrounds (Hintergründe)]]).

**Contacts, Allies, Haven und andere Backgrounds.**
- Backgrounds sind diskret, nicht progressiv: dieselbe Background lässt sich in mehreren Käufen steigern; jede Stufe bringt eine eigene Beziehung bzw. Wirkung ([[Backgrounds (Hintergründe)]]).
- **Contacts:** 1 Punkt = ein Contact für Billiges (Resources 1), 2 = nützliche Leistung, 3 = teure Leistung (Resources 4). Neue Contacts definiert man beim Kauf oder im Spiel und trägt sie in die Relationship Map ein (V5 Grundregelwerk S. 184-196, Backgrounds; [[Backgrounds (Hintergründe)]]).
- **Haven:** Basis-Haven und Haven-Merits kauft man je Punkt; Details: [[Haven: alle Regeln]].
- **Boons und Debts:** nicht per XP kaufbar; Minor Boons kosten halb so viele Punkte wie die gleichwertige Merit-Stufe (aufgerundet), Life Boons nur mit ST-Zustimmung (V5 Players Guide S. 115-116).
- **Koterie-Backgrounds:** geteilt gekaufte Backgrounds teilen auch das Schicksal; Verlust trifft alle (Koterie-Erschaffung (Coterie Creation)).
- **Domain-Werte (Chasse, Lien, Portillon):** per XP steigerbar; in der Chronik-Vorlage "The Well" gelten die Höchstwerte Chasse 2, Lien 3, Portillon 4 (The Crimson Gutter S. 102; Crimson Gutter Kap. 3 · IV. Staking a Claim (Domain The Well)). Domain-Grundregeln: Domänen entwerfen, Chasse, Überjagen und soziale Jagdgründe, Domänentypen, Domain Merits und Clan-Koterie-Merits (Players Guide).
- **Loresheets:** je Punkt wie jede Advantage (3 XP); der ST entscheidet, welche Loresheets verfügbar sind (Lore Sheets (Loresheets) - Übersicht; V5 Grundregelwerk "Choose a Loresheet", Charaktererschaffung).
- **Thin-Blood-Merits und -Flaws** haben keinen Punktwert und zählen nicht gegen das Maximum an Advantage-Punkten (V5 Grundregelwerk, Thin-Blood-Merits; [[Merits und Flaws]]).

**Gewinnen und Verlieren.** Was mit XP oder Erschaffungspunkten bezahlt wurde, soll wiederbeschaffbar sein; was ohne Einsatz gewonnen wurde, ist temporär (V5 Grundregelwerk S. 179-184, "Gaining and Losing Advantages"; [[XP-Vergabe, Steigerung und neue Vorteile]]).

## 6. Sonstige XP-Bezüge

- **Projekte:** Das Projektsystem liefert nur die Spielhandlung; XP für erreichte Punkte darf der ST zusätzlich verlangen, mit Rabatten für gutes Planen (Projects (Appendix II) - Langfristige Vorhaben).
- **Lore-Sheet-Rabatte:** Beispiele: Real Talent (Craft, Etiquette oder Performance halber XP-Preis), Trade Among Equals (Low-Clan-Disziplin als In-Clan kaufen), A Taunk Formula (Formel ohne XP) (Lore Sheets (Loresheets) - Übersicht, Blood Sigils: Loresheets).
- **Hunter-Spiel** hat ein eigenes XP-System: H5 Erfahrungspunkte (XP) (nicht mit V5-Vampire mischen).

## Grundregeln Erfahrung und Verbesserung
Überlebende Charaktere verbessern sich durch Erfahrungspunkte (Experience Points, XP).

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
- V5 Grundregelwerk S. 130 (Experience and Improvement), S. 136-137 und S. 151 (Trait Costs), S. 231 (Resonance and Experience), S. 215 (Blood Potency)
- V5 Players Guide S. 65 (XP-Kosten), S. 109 (Flaws und Merits), S. 115-116 (Boons und Debts), S. 124 (Thin-Blood-Alchemie)
- V5 Forbidden Religions S. 85; V5 Gehenna War S. 41; V5 In Memoriam S. 24; V5 Reins of Power S. 17; V5 Players Guide Clan-Bane-Varianten S. 56-59

Stand: 2026-12-13 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Regeln$kbn$, $kbn$Haven: alle Regeln$kbn$, array['Regeln','V5']::text[], $kbn$Sammelseite. Die ausführliche Merit-Tabelle steht in [[Backgrounds (Hintergründe)]], die Players-Guide-Zusätze in [[Backgrounds (Hintergründe)]]. Hier steht alles an einem Ort, mit Querverweisen auf Sonnenlicht, Domain, Rituale und Chronikbücher.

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
- Erwerb später per XP: 3 je Punkt ([[XP-Vergabe, Steigerung und neue Vorteile]]).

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
- **Ritual Defense of the Sacred Haven** (Blood Sorcery 4, V5 Grundregelwerk S. 274-282): mindestens 1 Stunde Sigillen (Radius max. 6 m), Probe bei Sonnenaufgang, sperrt das Sonnenlicht für einen Tag aus; fällt aus, wenn der Anwender den Bereich verlässt ([[Blood Sorcery: Rituale]]).
- **Sonderfälle:** Holy Ground und Shrine siehe Abschnitt 3.

## 7. Verlust und Neuaufbau

- Haven, Allies und Retainers können im Spiel verloren gehen (Brand, Überfall); bezahlte Punkte soll der Spieler zurückholen oder ersetzen dürfen, ohne XP-Einsatz Gewonnenes bleibt temporär (V5 Grundregelwerk S. 179-184; [[XP-Vergabe, Steigerung und neue Vorteile]]).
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
  ($kbn$Regeln$kbn$, $kbn$Backgrounds (Hintergründe)$kbn$, array['Regeln','V5']::text[], $kbn$Äußere Advantages: Beziehungen, Besitz, Umstände. Backgrounds sind **diskret, nicht progressiv** (dieselbe Background kann mehrfach gekauft werden: z. B. Allies 1 = Nachbar, Allies 3 = Staranwalt). Spieler müssen erklären können, wie sie dazu kamen. Viele können als Coterie Backgrounds geteilt werden (Koterie-Erschaffung (Coterie Creation)). Neue Figuren werden in die Relationship Map eingetragen (Charaktererschaffung (Schritt für Schritt)). Kosten: Erschaffung 7 Advantage-Punkte (inkl. [[Merits und Flaws]]); XP 3 pro Punkt ([[XP-Vergabe, Steigerung und neue Vorteile]]).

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

## Ergänzungen aus dem Players Guide
Erweiterte Hinweise zu [[Backgrounds (Hintergründe)]] aus V5 Players Guide (Vampire: The Masquerade Players Guide), S. 109-118. Standalone-Flaws dürfen **ohne Merit-Punkte** im selben Background genommen werden und sind später per XP in Merits umwandelbar [V5 Players Guide S. 109].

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

Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$),
  ($kbn$Regeln$kbn$, $kbn$Merits und Flaws$kbn$, array['Regeln','V5']::text[], $kbn$Advantages sind Merits, [[Backgrounds (Hintergründe)]] und Loresheets (S. 382, nicht Teil dieser Seite); die Gegenstücke sind **Flaws**. Merits beschreiben **innere** Gaben und bleiben im Spielverlauf relativ konstant. Punkte: meist 1-5. Kein Malus für 0 Punkte. Selten gewürfelt (z. B. Intelligence + Linguistics für Papyrus, Subterfuge + Contacts für Gerüchte).

Erschaffung: **7 Punkte Advantages** und **mindestens 2 Punkte Flaws** (zusätzlich zu Predator-Type-Flaws; siehe Charaktererschaffung (Schritt für Schritt), Predator Types (Jagdstile)). Advantages sollen zum Vampirdasein passen (ein Pfarrer als Ally muss das Vampirsein nicht kennen, aber du zahlst dafür). ST kann Advantages einschränken oder bestimmte Backgrounds verpflichtend machen. Steigerung: 3 XP pro Punkt ([[XP-Vergabe, Steigerung und neue Vorteile]]).

Notation: **(n)** = Punktwert; **Flaw** = bringt Punkte ein. Die Punktsymbole im Textauszug sind teils beschädigt; Werte wurden aus Reihenfolge und Kontext abgeleitet (unsichere Werte markiert).

## Gewinnen und Verlieren

Advantages können im Spiel verlorengehen oder entstehen. Grundregel: Was mit XP oder bei der Erschaffung bezahlt wurde, soll wiederbeschaffbar sein; was ohne XP-Einsatz gewonnen wurde, ist höchstens temporär. Details in [[XP-Vergabe, Steigerung und neue Vorteile]].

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

Nur für Thin-Bloods. **Kein Punktwert**: jeder Flaw gleicht einen Merit aus (bei der Erschaffung 1-3 Merits und ebenso viele Flaws); zählen nicht auf die Obergrenze von Advantages/Flaws. Hinweis: Thin-Blood-Alchemie ([[Disziplinen: Übersicht, Clans und Regeln]]).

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


Stand: 2026-12-11 · Status: Entwurf, aus dem Brain übernommen, noch nicht am Buch gegengeprüft.$kbn$)
) as v(cat_name, title, tags, body)
join public.wiki_categories c on c.name = v.cat_name
where not exists (select 1 from public.wiki_pages p where p.category_id = c.id and p.title = v.title);
