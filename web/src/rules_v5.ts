// Kiel by Night · Regeldaten für den Charakter-Creator (Vampire: The Masquerade, 5. Edition)
// Quellen: Grundregelwerk (Kapitel "Character Creation"), Players Guide (neue Clans, Oblivion, Amalgam-Kräfte, Predator-Typen,
// Advantages Master List, Caitiff und Thin-Bloods), The Black Hand (Sabbat-Predator-Typen, Paths of Enlightenment, Ritae),
// Blood Sigils (Rituale, Formeln), Loresheets aus Grundregelwerk, Anarch, Camarilla und Black Hand.
// Reine Daten, keine Oberfläche. Seitenangaben beziehen sich auf die englischen Bücher.
// Was hier fehlt (Blutlinien, weitere Loresheets), trägt der Creator als freier Eintrag ein, der Storyteller prüft es.
import type { MeritKind } from "./types.ts";

export type Count = [points: number, count: number];                        // [Punkte, Anzahl]
export interface Era { id: string; label: string; text: string; gens: [string, number][]; xp: number; adv: number; flaw: number; hum: number } // gens: [Generation, Blood Potency]
export interface Clan { discs: string[]; bane: string; compulsion: string; blurb: string; src?: string }
export interface Grant { kind: MeritKind; name: string; dots: number }
export interface Predator {
  id: string; name: string; text: string; src?: string; specs: [string, string][]; discs: string[]; hum: number; bp: number;
  grants?: Grant[]; alts?: Grant[][]; alts2?: Grant[][]; splits?: { kind: MeritKind; total: number; parts: [string, string] }[];
  noClan?: string[]; only?: Record<string, string[]>; fixed?: string; sabbat?: boolean; maxBp?: number;
}
export interface CatalogEntry { kind: MeritKind; name: string; dots: [number, number]; note?: string; group?: string; only?: string; sabbat?: boolean }
export interface Amalgam { amalgam?: [string, number]; pre?: string[]; preAny?: [string, string[]] }


// ---------- Alter und Generation (S. 59 f.) ----------
// gens: wählbare Generationen mit Blood Potency. xp/adv/flaw/hum: Zuschläge der Altersstufe.
export const ERAS: Era[] = [
  { id: "childe", label: "Childe (Fledgling)", text: "In den letzten 15 Jahren Embraced. 14. bis 16. Generation sind Thin-Bloods (Blood Potency 0), 12. oder 13. Generation haben Blood Potency 1.",
    gens: [["12", 1], ["13", 1], ["14", 0], ["15", 0], ["16", 0]], xp: 0, adv: 0, flaw: 0, hum: 0 },
  { id: "neonate", label: "Neonat", text: "Zwischen 1940 und vor rund zehn Jahren Embraced. 12. oder 13. Generation, Blood Potency 1, 15 Erfahrungspunkte.",
    gens: [["12", 1], ["13", 1]], xp: 15, adv: 0, flaw: 0, hum: 0 },
  { id: "ancilla", label: "Ancilla", text: "Zwischen 1780 und 1940 Embraced. 10. oder 11. Generation, Blood Potency 2, 2 Punkte mehr Vorteile, 2 Punkte mehr Nachteile, 1 Humanity weniger, 35 Erfahrungspunkte.",
    gens: [["10", 2], ["11", 2]], xp: 35, adv: 2, flaw: 2, hum: -1 },
];
export const SECTS = ["Camarilla", "Anarch", "Unabhängig", "Sabbat", "Noch ohne Sekte"];

// ---------- Attribute und Fertigkeiten ----------
export const ATTR_DIST: Count[] = [[4, 1], [3, 3], [2, 4], [1, 1]]; // [Punkte, Anzahl]
export const SKILL_DISTS: { id: string; label: string; text: string; dist: Count[] }[] = [
  { id: "jack", label: "Allrounder (Jack of all Trades)", text: "Eine Fertigkeit auf 3, acht auf 2, zehn auf 1.", dist: [[3, 1], [2, 8], [1, 10]] },
  { id: "balanced", label: "Ausgewogen (Balanced)", text: "Drei Fertigkeiten auf 3, fünf auf 2, sieben auf 1.", dist: [[3, 3], [2, 5], [1, 7]] },
  { id: "specialist", label: "Spezialist (Specialist)", text: "Eine Fertigkeit auf 4, drei auf 3, drei auf 2, drei auf 1.", dist: [[4, 1], [3, 3], [2, 3], [1, 3]] },
];
// Diese vier Fertigkeiten bekommen mit dem ersten Punkt eine kostenlose Spezialisierung, dazu kommt eine freie
export const FREE_SPEC_SKILLS = ["Academics", "Craft", "Performance", "Science"];

// ---------- Disziplinen ----------
// Kräfte bis Stufe 3 (mehr gibt es bei der Erschaffung nicht: höchstens 2 Punkte plus bis zu 2 aus dem Jäger-Typ)
// Grundregelwerk plus Players Guide (neue Kräfte und Amalgam-Kräfte, Oblivion). Voraussetzungen stehen unten in AMALGAM.
export const DISCIPLINES: Record<string, string[][]> = {
  "Animalism": [["Bond Famulus", "Sense the Beast"], ["Feral Whispers", "Animal Messenger", "Plague of Beasts"], ["Animal Succulence", "Quell the Beast", "Unliving Hive", "Messenger's Command"]],
  "Auspex": [["Heightened Senses", "Sense the Unseen"], ["Premonition", "Panacea", "Reveal Temperament"], ["Scry the Soul", "Share the Senses", "Fatal Flaw"]],
  "Blood Sorcery": [["Corrosive Vitae", "A Taste for Blood"], ["Extinguish Vitae"], ["Blood of Potency", "Scorpion's Touch"]],
  "Celerity": [["Cat's Grace", "Rapid Reflexes"], ["Fleetness", "Rush Job"], ["Blink", "Traversal", "Weaving"]],
  "Dominate": [["Cloud Memory", "Compel", "Slavish Devotion"], ["Dementation", "Mesmerize", "Domitor's Favor"], ["The Forgetful Mind", "Submerged Directive"]],
  "Fortitude": [["Resilience", "Unswayable Mind"], ["Toughness", "Enduring Beasts", "Earth's Perseverance", "Invigorating Vitae"], ["Defy Bane", "Fortify the Inner Facade", "Valeren"]],
  "Obfuscate": [["Cloak of Shadows", "Silence of Death"], ["Unseen Passage", "Ventriloquism", "Chimerstry"], ["Ghost in the Machine", "Mask of a Thousand Faces", "Fata Morgana", "Mental Maze", "Mind Masque"]],
  "Oblivion": [["Ashes to Ashes", "The Binding Fetter", "Oblivion's Sight", "Shadow Cloak"], ["Arms of Ahriman", "Fatal Prediction", "Shadow Cast", "Where the Veil Thins", "Density of the Veil"], ["Aura of Decay", "Passion Feast", "Shadow Perspective", "Shadow Servant", "Touch of Oblivion"]],
  "Potence": [["Lethal Body", "Soaring Leap"], ["Prowess", "Relentless Grasp"], ["Brutal Feed", "Spark of Rage", "Uncanny Landing", "Wrecker"]],
  "Presence": [["Awe", "Daunt", "Eyes of the Serpent"], ["Lingering Kiss", "Dread Gaze", "Melpominee"], ["Entrancement", "Irresistible Voice", "Thrown Voice"]],
  "Protean": [["Eyes of the Beast", "Weight of the Feather"], ["Feral Weapons", "Vicissitude"], ["Earth Meld", "Shapechange", "Fleshcrafting"]],
};
export const DISCIPLINE_NAMES = Object.keys(DISCIPLINES);
// Amalgam-Kräfte: gehören zu einer Disziplin, brauchen aber Punkte in einer zweiten (amalgam: [Disziplin, Stufe]).
// pre: Kräfte derselben Disziplin, die du ebenfalls haben musst. preAny: eine aus der Liste (Disziplin, Kräfte).
export const AMALGAM: Record<string, Amalgam> = {
  "Animalism|Animal Messenger": { amalgam: ["Auspex", 1], pre: ["Bond Famulus"] },
  "Animalism|Messenger's Command": { amalgam: ["Dominate", 1], pre: ["Animal Messenger"], preAny: ["Dominate", ["Compel", "Mesmerize"]] },
  "Auspex|Panacea": { amalgam: ["Fortitude", 1] },
  "Auspex|Fatal Flaw": { amalgam: ["Oblivion", 1] },
  "Celerity|Weaving": { pre: ["Rapid Reflexes"] },
  "Dominate|Slavish Devotion": { amalgam: ["Fortitude", 1] },
  "Fortitude|Invigorating Vitae": { amalgam: ["Auspex", 1] },
  "Fortitude|Valeren": { amalgam: ["Auspex", 1] },
  "Obfuscate|Chimerstry": { amalgam: ["Presence", 1] },
  "Obfuscate|Fata Morgana": { amalgam: ["Presence", 2] },
  "Obfuscate|Mental Maze": { amalgam: ["Dominate", 1] },
  "Obfuscate|Mind Masque": { amalgam: ["Dominate", 2] },
  "Oblivion|Arms of Ahriman": { amalgam: ["Potence", 2] },
  "Oblivion|Fatal Prediction": { amalgam: ["Auspex", 2] },
  "Oblivion|Passion Feast": { amalgam: ["Fortitude", 2] },
  "Oblivion|Shadow Servant": { amalgam: ["Auspex", 1] },
  "Potence|Wrecker": { pre: ["Prowess"] },
  "Presence|Eyes of the Serpent": { amalgam: ["Protean", 1] },
  "Presence|Thrown Voice": { amalgam: ["Auspex", 1] },
  "Protean|Vicissitude": { amalgam: ["Dominate", 2] },
  "Protean|Fleshcrafting": { amalgam: ["Dominate", 2], pre: ["Vicissitude"] },
};
// Ein Ritual der Stufe 1 gibt es bei mindestens einem Punkt Blood Sorcery gratis (S. 271; Players Guide S. 99; Blood Sigils S. 59)
export const RITUALS_L1 = ["Blood Walk", "Clinging of the Insect", "Craft Bloodstone", "Wake with Evening's Freshness", "Douse the Fear", "Seal the Brand", "Astromancy", "Bind the Accusing Tongue"];
// Oblivion: eine Zeremonie der Stufe 1 gratis, wenn du die zugehörige Kraft hast (Players Guide S. 91)
export const CEREMONIES_L1 = [{ name: "The Gift of False Life", pre: "Ashes to Ashes" }, { name: "Summon Spirit", pre: "The Binding Fetter" }];
// Thin-Blood Alchemy: eine Formel der Stufe 1 mit dem Vorteil Thin-blood Alchemist (Grundregelwerk S. 284, Players Guide, Blood Sigils S. 73)
export const FORMULAE_L1 = ["Far Reach", "Haze", "Profane Hieros Gamos", "Mercurian Tongue", "Plug-In", "Body Paint", "Checkout Time", "Elevate", "Food Stain", "Speak From the Heart"];

// ---------- Clans (S. 63 bis 113) ----------
// discs: die drei Clan-Disziplinen. bane und compulsion kurz zusammengefasst, Einzelheiten im Regelwerk.
export const CLANS: Record<string, Clan> = {
  "Brujah": { discs: ["Celerity", "Potence", "Presence"], bane: "Violent Temper: Auf Würfe gegen Fury-Frenzy gibt es Abzug in Höhe der Bane Severity.", compulsion: "Rebellion: Du stellst dich gegen Erwartungen und Befehle, bis du jemanden umgestimmt oder das Gegenteil getan hast (−2 Würfel).", blurb: "Rebellen und Kämpfer, Idealisten, Aktivisten." },
  "Gangrel": { discs: ["Animalism", "Fortitude", "Protean"], bane: "Bestial Features: Im Frenzy zeigen sich so viele Tiermerkmale wie die Bane Severity, jedes mit Attributsabzug.", compulsion: "Feral Impulses: Eine Szene lang −3 Würfel auf Manipulation und Intelligence, nur Ein-Wort-Sätze.", blurb: "Einzelgänger, Wanderer, enge Verwandte der Bestie." },
  "Malkavian": { discs: ["Auspex", "Dominate", "Obfuscate"], bane: "Fractured Perspective: Bei Bestial Failure oder Compulsion Abzug in Höhe der Bane Severity auf eine Poolkategorie (körperlich, sozial oder geistig) für die Szene.", compulsion: "Delusion: Verschobene Wahrnehmung, −2 Würfel auf Dexterity, Manipulation, Composure und Wits für eine Szene.", blurb: "Seher und Narren, gezeichnet von Wahnsinn und Einsicht." },
  "Nosferatu": { discs: ["Animalism", "Obfuscate", "Potence"], bane: "Repulsiveness: Zählt als Repulsive (−2), Looks ist nie steigerbar. Sich als Mensch auszugeben kostet Würfel in Höhe der Bane Severity.", compulsion: "Cryptophilia: Du jagst Geheimnissen nach, alle anderen Handlungen −2 Würfel.", blurb: "Informationshändler und Entstellte, Herren der Kanalisation." },
  "Toreador": { discs: ["Auspex", "Celerity", "Presence"], bane: "Aesthetic Fixation: In unschöner Umgebung Abzug in Höhe der Bane Severity auf Disziplin-Pools.", compulsion: "Obsession: Du bist von einer einzigen schönen Sache gefesselt, alles andere −2 Würfel.", blurb: "Künstler und Ästheten, Kenner der Schönheit." },
  "Tremere": { discs: ["Auspex", "Blood Sorcery", "Dominate"], bane: "Deficient Blood: Dein Blut kann keine anderen Kindred blutbinden. Sterbliche und Ghule brauchen zusätzliche Schlucke in Höhe der Bane Severity.", compulsion: "Perfectionism: Alles unter Spitzenleistung ist Versagen, −2 Würfel bis zu einem kritischen Erfolg.", blurb: "Blutmagier und Gelehrte, streng hierarchisch." },
  "Ventrue": { discs: ["Dominate", "Fortitude", "Presence"], bane: "Rarefied Tastes: Beute außerhalb deiner Vorliebe kostet Willenskraft in Höhe der Bane Severity, sonst erbrichst du das Blut.", compulsion: "Arrogance: Du musst Befehle erteilen, alles andere −2 Würfel, bis jemand gehorcht.", blurb: "Anführer und Herrscher, geborene Befehlshaber." },
  // Players Guide, Kapitel "Clans" (S. 11 bis 56)
  "Banu Haqim": { src: "Players Guide", discs: ["Blood Sorcery", "Celerity", "Obfuscate"], bane: "Blood Addiction: Wer mindestens einen Hunger-Punkt mit Kindred-Blut stillt, muss einen Hunger-Frenzy-Test (Schwierigkeit 2 + Bane Severity) bestehen, sonst trinkt er weiter, notfalls bis zur Diablerie.", compulsion: "Judgment: Du musst an jedem, der gegen eine deiner Convictions handelt, mindestens einen Hunger stillen, sonst −3 Würfel auf alles, bis es erledigt ist oder die Szene endet.", blurb: "Richter und Auftragsmörder („Judges“), getrieben von Strafe und Ordnung." },
  "Hecata": { src: "Players Guide", discs: ["Auspex", "Fortitude", "Oblivion"], bane: "Painful Kiss: Wer direkt trinkt, kann nur schädlich beißen (Blutverlust). Unwillige Sterbliche wehren sich, selbst Willige brauchen Stamina + Resolve gegen Schwierigkeit 2 + Bane Severity.", compulsion: "Morbidity: Du musst etwas vom Leben in den Tod bringen oder umgekehrt. Jede andere Handlung −2 Würfel, bis es gelungen ist.", blurb: "Nekromanten und Geisterrufer („Necromancers“), die Familie der Toten." },
  "Lasombra": { src: "Players Guide", discs: ["Dominate", "Oblivion", "Potence"], bane: "Distorted Image: Spiegelbilder und Aufnahmen zeigen dich verzerrt. Technik (auch ein Anruf) braucht Technology-Würfe gegen Schwierigkeit 2 + Bane Severity, gegen elektronische Erkennung Abzug in Höhe der Bane Severity.", compulsion: "Ruthlessness: Nach dem nächsten Fehlschlag −2 Würfel auf alle Würfe, bis derselbe Versuch gelingt oder die Szene endet.", blurb: "Aristokratische Manipulatoren („Magister“), Meister von Schatten und Willen." },
  "Ministry": { src: "Players Guide", discs: ["Obfuscate", "Presence", "Protean"], bane: "Abhors the Light: Bei direktem hellem Licht Abzug in Höhe der Bane Severity auf alle Pools, dazu so viel mehr Sonnenschaden (aggravated).", compulsion: "Transgression: −2 Würfel auf alles außer dem Versuch, jemanden (auch dich selbst) zum Bruch eines Tenets oder einer Conviction zu verleiten (mindestens ein Stain), dann endet die Compulsion.", blurb: "Verführer und Schlangenpriester („Tempters“), Anhänger des Set." },
  "Ravnos": { src: "Players Guide", discs: ["Animalism", "Obfuscate", "Presence"], bane: "Doomed: Schläfst du innerhalb von sieben Nächten ein zweites Mal am selben Ort (weniger als etwa eine Meile entfernt), würfelst du Bane-Severity-Würfel, jede 10 ist ein Punkt aggravated Schaden. Der Nachteil No Haven ist bei der Erschaffung gesperrt.", compulsion: "Tempting Fate: Beim nächsten Problem gibt es −2 Würfel für jede Lösung, die nicht gewagt oder gefährlich ist.", blurb: "Nomaden, Betrüger und Illusionisten („Tricksters“)." },
  "Salubri": { src: "Players Guide", discs: ["Auspex", "Dominate", "Fortitude"], bane: "Hunted: Dein Blut macht andere Kindred gierig (Hunger-Frenzy-Test 2 + Bane Severity, Banu Haqim 3 + Bane Severity). Das dritte Auge weint Vitae, wenn du Disziplinen nutzt, und löst bei Kindred mit Hunger 4+ Frenzy-Tests aus.", compulsion: "Affective Empathy: Du fühlst die Not einer Person in der Szene und musst helfen. Jede andere Handlung −2 Würfel.", blurb: "Heiler und Flüchtlinge („Fugitives“), verfolgt und selten." },
  "Tzimisce": { src: "Players Guide", discs: ["Animalism", "Dominate", "Protean"], bane: "Grounded: Du wählst eine Bindung (Land, Personengruppe, Organisation) und musst umgeben davon schlafen, sonst nimmst du aggravated Willenskraft-Schaden in Höhe der Bane Severity.", compulsion: "Covetousness: Du musst etwas in der Szene besitzen wollen. Jede andere Handlung −2 Würfel, bis du es hast oder es unerreichbar ist.", blurb: "Herren über Land und Fleisch („Dragons“), Gestaltmeister." },
};
// Optionale Bane-Varianten (Players Guide S. 56 bis 59), mit Zustimmung des Storytellers statt der Standard-Bane (oder zusätzlich mit dem Nachteil Twice-Cursed)
export const CLAN_VARIANTS: Record<string, string> = {
  "Banu Haqim": "Noxious Blood: Dein Blut ist für Sterbliche Gift (aggravated Schaden in Höhe der Bane Severity je Rouse-Check an getrunkenem Blut) und gefährdet Ghule und Blutbande.",
  "Brujah": "Violence: Bei einem Messy Critical außerhalb des Kampfes richtest du am Gegenüber Schaden in Höhe der Bane Severity an.",
  "Gangrel": "Survival Instincts: Auf Würfe gegen Terror-Frenzy Abzug in Höhe der Bane Severity.",
  "Hecata": "Decay: Deine Umgebung verfällt, Havens rotten, Pflanzen welken, Sterbliche in der Nähe wirken krank.",
  "Lasombra": "Callousness: Bei Remorse-Würfen verlierst du Würfel in Höhe der Bane Severity.",
  "Malkavian": "Unnatural Manifestations: Wenn du eine Disziplin nutzt, spüren Sterbliche in der Nähe Unbehagen und Kindred erkennen dich als Untoten.",
  "Ministry": "Cold-Blooded: Blush of Life geht nur, wenn du kürzlich von einem Lebenden getrunken hast.",
  "Nosferatu": "Infestation: Schädlinge folgen dir und vertreiben jeden anderen Bewohner aus deinem Haven.",
  "Ravnos": "Unbirth Name: Wer deinen Geburtsnamen vor dir ausspricht, erhält einen Bonus in Höhe der Bane Severity beim Widerstehen deiner Disziplinen.",
  "Salubri": "Asceticism: Bei Hunger unter 3 Abzug in Höhe der Bane Severity auf deine Disziplinen. Nur Hunger bewahrt die volle Macht.",
  "Toreador": "Agonizing Empathy: Fügst du beim Trinken einem Sterblichen Schaden zu, erleidest du ähnlichen (meist aggravated) Schaden.",
  "Tremere": "Stolen Blood: Ein Blood Surge kostet dich zusätzliche Rouse-Checks.",
  "Tzimisce": "Cursed Courtesy: Fremde Wohnungen und Havens ungebeten zu betreten kostet Willenskraft in Höhe der Bane Severity und Würfelabzug.",
  "Ventrue": "Hierarchy: Gegen ältere Kindred Abzug in Höhe der Bane Severity auf deine Disziplin-Pools, ihnen gegenüber gibst du leicht nach.",
};
// Die Sonderfälle ohne Clan
export const CAITIFF = "Caitiff", THIN = "Thin-Blood", OTHER_CLAN = "Anderer Clan";
export const CLAN_CHOICES = [...Object.keys(CLANS), CAITIFF, THIN, OTHER_CLAN];
export const CLAN_NOTES: Record<string, string> = {
  [CAITIFF]: "Kein Clan, keine Clan-Disziplinen: Du wählst zwei beliebige Disziplinen (zwei Punkte in der einen, einer in der anderen). Keine Clan-Bane, aber auch kein Rückhalt. Dazu gibt es Caitiff-Vorteile und -Nachteile (Schritt 8).",
  [THIN]: "Dünnes Blut, 14. bis 16. Generation. Keine Disziplinen, keine Clan-Bane. Statt Predator-Typ und Disziplinen wählst du Thin-Blood-Vorteile und ebenso viele Thin-Blood-Nachteile (1 bis 3).",
  [OTHER_CLAN]: "Ein Clan oder eine Blutlinie, die nicht in der Liste steht (z. B. aus einem Chronikband). Trage Clan und Disziplinen selbst ein, der Storyteller prüft sie.",
};

// ---------- Predator-Typen (S. 175 bis 178) ----------
// specs: [Fertigkeit, Spezialisierung]. discs: wähle eine. hum/bp: Änderung. grants: feste Einträge.
// alts: eine Gruppe von Alternativen, genau eine wird gewählt. splits: Punkte auf zwei Einträge verteilen.
// noClan: für diese Clans gesperrt. only: Disziplin nur für diese Clans wählbar. fixed: zusätzlich ein fester Disziplin-Punkt (Sabbat).
// alts / alts2: je eine Gruppe von Alternativen. sabbat: nur für Sabbat-Charaktere (The Black Hand).
const V = "Vorteil", H = "Hintergrund", N = "Nachteil";
export const PREDATORS: Predator[] = [
  { id: "alleycat", name: "Alleycat", text: "Kampfbetonter Überfall-Jäger: Du verfolgst, überwältigst und trinkst von wem und wann du kannst.",
    specs: [["Intimidation", "Stickups"], ["Brawl", "Grappling"]], discs: ["Celerity", "Potence"], hum: -1, bp: 0,
    grants: [{ kind: H, name: "Contacts (Kriminelle)", dots: 3 }] },
  { id: "bagger", name: "Bagger", text: "Du stiehlst oder kaufst Kaltblut, statt zu jagen. Ventrue können diesen Typ nicht wählen.",
    specs: [["Larceny", "Lockpicking"], ["Streetwise", "Black Market"]], discs: ["Obfuscate", "Blood Sorcery"], only: { "Blood Sorcery": ["Tremere", "Banu Haqim"] }, noClan: ["Ventrue"], hum: 0, bp: 0,
    grants: [{ kind: V, name: "Iron Gullet (Feeding)", dots: 3 }, { kind: N, name: "Enemy (jemand glaubt, du schuldest ihm etwas)", dots: 2 }] },
  { id: "bloodleech", name: "Blood Leech", text: "Du trinkst von anderen Vampiren. Unter den Kindred meist verboten, riskant oder nur mit Machtstellung möglich.",
    specs: [["Brawl", "Kindred"], ["Stealth", "against Kindred"]], discs: ["Celerity", "Protean"], hum: -1, bp: 1,
    grants: [{ kind: N, name: "Feeding Flaw: Prey Exclusion (Sterbliche)", dots: 2 }],
    alts: [[{ kind: N, name: "Dark Secret: Diablerist", dots: 2 }], [{ kind: N, name: "Shunned", dots: 2 }]] },
  { id: "cleaver", name: "Cleaver", text: "Du nährst dich verdeckt von deiner (oder einer fremden) sterblichen Familie und Freunden.",
    specs: [["Persuasion", "Gaslighting"], ["Subterfuge", "Coverups"]], discs: ["Dominate", "Animalism"], hum: 0, bp: 0,
    grants: [{ kind: N, name: "Dark Secret: Cleaver", dots: 1 }, { kind: H, name: "Herd", dots: 2 }] },
  { id: "consensualist", name: "Consensualist", text: "Du trinkst nie gegen den freien Willen deines Opfers, als Blutspende-Helfer, in der Kink-Szene oder mit offener Einwilligung.",
    specs: [["Medicine", "Phlebotomy"], ["Persuasion", "Victims"]], discs: ["Auspex", "Fortitude"], hum: 1, bp: 0,
    grants: [{ kind: N, name: "Dark Secret: Masquerade Breacher", dots: 1 }, { kind: N, name: "Feeding Flaw: Prey Exclusion (nicht Einwilligende)", dots: 1 }] },
  { id: "farmer", name: "Farmer", text: "Du trinkst nur Tierblut. Ventrue können diesen Typ nicht wählen, ebenso niemand ab Blood Potency 3.",
    specs: [["Animal Ken", "bestimmte Tierart"], ["Survival", "Hunting"]], discs: ["Animalism", "Protean"], noClan: ["Ventrue"], maxBp: 2, hum: 1, bp: 0,
    grants: [{ kind: N, name: "Feeding Flaw: Farmer (Vegan)", dots: 2 }] },
  { id: "osiris", name: "Osiris", text: "Du bist Berühmtheit oder Kultführer und nährst dich von Fans oder Anhängern, die dich wie einen Gott behandeln.",
    specs: [["Occult", "bestimmte Tradition"], ["Performance", "bestimmtes Fachgebiet"]], discs: ["Presence", "Blood Sorcery"], only: { "Blood Sorcery": ["Tremere", "Banu Haqim"] }, hum: 0, bp: 0,
    splits: [{ kind: H, total: 3, parts: ["Fame", "Herd"] }, { kind: N, total: 2, parts: ["Enemy", "Mythic Flaw"] }] },
  { id: "sandman", name: "Sandman", text: "Du trinkst von Schlafenden und nutzt Heimlichkeit oder Disziplinen, damit sie nie aufwachen.",
    specs: [["Medicine", "Anesthetics"], ["Stealth", "Break-in"]], discs: ["Auspex", "Obfuscate"], hum: 0, bp: 0,
    grants: [{ kind: H, name: "Resources", dots: 1 }] },
  { id: "scenequeen", name: "Scene Queen", text: "Du speist dich aus einer abgeschlossenen Szene, die dich für einen der Ihren hält.",
    specs: [["Etiquette", "bestimmte Szene"], ["Leadership", "bestimmte Szene"], ["Streetwise", "bestimmte Szene"]], discs: ["Dominate", "Potence"], hum: 0, bp: 0,
    grants: [{ kind: H, name: "Fame", dots: 1 }, { kind: H, name: "Contacts", dots: 1 }],
    alts: [[{ kind: N, name: "Influence Flaw: Disliked (außerhalb deiner Szene)", dots: 1 }], [{ kind: N, name: "Feeding Flaw: Prey Exclusion (andere Szene)", dots: 1 }]] },
  { id: "siren", name: "Siren", text: "Du nährst dich während oder unter dem Vorwand von Sex und verlässt dich auf Verführung und fremde Gier.",
    specs: [["Persuasion", "Seduction"], ["Subterfuge", "Seduction"]], discs: ["Fortitude", "Presence"], hum: 0, bp: 0,
    grants: [{ kind: V, name: "Looks: Beautiful", dots: 2 }, { kind: N, name: "Enemy (verschmähte Liebe oder eifersüchtiger Partner)", dots: 1 }] },
  // ----- Players Guide (S. 106 bis 109) -----
  { id: "extortionist", name: "Extortionist", src: "Players Guide", text: "Du lässt Sterbliche mit Blut für Schutz oder Dienste zahlen, oft einer erfundenen Gefahr.",
    specs: [["Intimidation", "Coercion"], ["Larceny", "Security"]], discs: ["Dominate", "Potence"], hum: 0, bp: 0,
    splits: [{ kind: H, total: 3, parts: ["Contacts", "Resources"] }],
    grants: [{ kind: N, name: "Enemy (Polizei oder ein entkommenes Opfer)", dots: 2 }] },
  { id: "graverobber", name: "Graverobber", src: "Players Guide", text: "Du nährst dich an frischen Leichen, Trauernden und Patienten, bevorzugt melancholisches Blut.",
    specs: [["Occult", "Grave Rituals"], ["Medicine", "Cadavers"]], discs: ["Fortitude", "Oblivion"], hum: 0, bp: 0,
    grants: [{ kind: V, name: "Iron Gullet (Feeding)", dots: 3 }, { kind: H, name: "Haven", dots: 1 }, { kind: N, name: "Obvious Predator (Herd Flaw)", dots: 2 }] },
  { id: "grimreaper", name: "Grim Reaper", src: "Players Guide", text: "Du trinkst nur von Sterbenden, in Hospizen, Pflegeheimen und Notunterkünften, und ziehst ständig weiter.",
    specs: [["Awareness", "Death"], ["Larceny", "Forgery"]], discs: ["Auspex", "Oblivion"], hum: 1, bp: 0,
    alts: [[{ kind: H, name: "Allies (Medizin)", dots: 1 }], [{ kind: H, name: "Influence (Medizin)", dots: 1 }]],
    grants: [{ kind: N, name: "Feeding Flaw: Prey Exclusion (gesunde Sterbliche)", dots: 1 }] },
  { id: "montero", name: "Montero", src: "Players Guide", text: "Deine Gefolgsleute treiben das Wild zu dir, wie bei der spanischen Treibjagd.",
    specs: [["Leadership", "Hunting Pack"], ["Stealth", "Stakeout"]], discs: ["Dominate", "Obfuscate"], hum: -1, bp: 0,
    grants: [{ kind: H, name: "Retainers", dots: 2 }] },
  { id: "pursuer", name: "Pursuer", src: "Players Guide", text: "Du studierst, verfolgst und erlegst Opfer, die niemand vermisst.",
    specs: [["Investigation", "Profiling"], ["Stealth", "Shadowing"]], discs: ["Animalism", "Auspex"], hum: -1, bp: 0,
    grants: [{ kind: V, name: "Bloodhound (Feeding)", dots: 1 }, { kind: H, name: "Contacts (Nachtleute deines Jagdreviers)", dots: 1 }] },
  { id: "trapdoor", name: "Trapdoor", src: "Players Guide", text: "Du baust ein Nest und lockst die Beute hinein, etwa in einen Club, ein Spukhaus oder ein Bad.",
    specs: [["Persuasion", "Marketing"], ["Stealth", "Ambushes or Traps"]], discs: ["Protean", "Obfuscate"], hum: 0, bp: 0,
    grants: [{ kind: H, name: "Haven", dots: 1 }],
    alts: [[{ kind: H, name: "Retainers", dots: 1 }], [{ kind: H, name: "Herd", dots: 1 }], [{ kind: H, name: "Haven (zweiter Punkt)", dots: 1 }]],
    alts2: [[{ kind: N, name: "Haven Flaw: Creepy", dots: 1 }], [{ kind: N, name: "Haven Flaw: Haunted", dots: 1 }]] },
  // ----- The Black Hand (S. 24 bis 26), nur Sabbat -----
  { id: "scavenger", name: "Scavenger (Sabbat)", sabbat: true, src: "The Black Hand", text: "Du durchstöberst Friedhöfe, Massengräber und Leichenhallen nach Totem Blut und Geisterresten.",
    specs: [["Occult", "Ghosts"], ["Athletics", "Digging"]], fixed: "Oblivion", discs: ["Fortitude", "Potence"], hum: -1, bp: 0,
    grants: [{ kind: V, name: "Iron Gullet (Feeding)", dots: 3 }, { kind: N, name: "Bad Taste (nur frisch Exhumiertes setzt Hunger auf null)", dots: 1 }] },
  { id: "reclaimer", name: "Reclaimer (Sabbat)", sabbat: true, src: "The Black Hand", text: "Allein jagst du nach Diablerie, denn nur Kindred-Blut sättigt dich.",
    specs: [["Brawl", "Vampires"], ["Occult", "Vampires"]], fixed: "Blood Sorcery", discs: ["Potence", "Protean"], hum: -2, bp: 1,
    alts: [[{ kind: N, name: "Feeding Flaw: Methuselah's Thirst", dots: 1 }], [{ kind: N, name: "Mythic Flaw: Stigmata", dots: 1 }]],
    grants: [{ kind: N, name: "Sweet Tooth (nur Diablerie setzt Hunger auf null)", dots: 2 }] },
  { id: "hedonist", name: "Hedonist (Sabbat)", sabbat: true, src: "The Black Hand", text: "Die Party hört nie auf: Du trinkst von Berauschten und feierst, wenn du nicht kämpfst.",
    specs: [["Athletics", "Partying"], ["Subterfuge", "Seduction"]], fixed: "Presence", discs: ["Auspex", "Potence"], hum: -1, bp: 0,
    alts: [[{ kind: V, name: "Looks: Beautiful", dots: 2 }], [{ kind: V, name: "Mythic Merit: Eat Food", dots: 2 }]],
    grants: [{ kind: N, name: "High Life (nur Berauschte setzen Hunger auf null)", dots: 1 }] },
  { id: "domina", name: "Domina (Sabbat)", sabbat: true, src: "The Black Hand", text: "Du nährst dich von Sterblichen, die geführt werden wollen, und zahlst mit strenger Anleitung.",
    specs: [["Insight", "Empathy"], ["Intimidation", "Bullying"]], fixed: "Potence", discs: ["Animalism", "Dominate"], hum: -1, bp: 0,
    alts: [[{ kind: N, name: "Retainer Flaw: Stalkers", dots: 1 }], [{ kind: N, name: "Mask Flaw: Known Corpse", dots: 1 }]],
    grants: [{ kind: H, name: "Resources", dots: 3 }, { kind: N, name: "Death Wish (nur Willige setzen Hunger auf null)", dots: 2 }] },
  { id: "masochist", name: "Masochist (Sabbat)", sabbat: true, src: "The Black Hand", text: "Du spielst das Opfer, um grausame Sterbliche in die Falle zu locken.",
    specs: [["Insight", "Empathy"], ["Subterfuge", "Playing the Victim"]], fixed: "Fortitude", discs: ["Auspex", "Blood Sorcery"], hum: -1, bp: 0,
    alts: [[{ kind: H, name: "Herd", dots: 2 }], [{ kind: H, name: "Retainers", dots: 2 }]],
    grants: [{ kind: H, name: "Mask", dots: 2 }, { kind: N, name: "Dark Secret: Mortal Ties", dots: 2 }, { kind: N, name: "Death Wish (nur Willige setzen Hunger auf null)", dots: 2 }] },
  { id: "ripper", name: "Ripper (Sabbat)", sabbat: true, src: "The Black Hand", text: "Du verfolgst deine Beute unerbittlich und zerlegst sie, ohne Spuren zu hinterlassen.",
    specs: [["Animal Ken", "Predator"], ["Survival", "Tracking"]], fixed: "Protean", discs: ["Animalism", "Obfuscate"], hum: -2, bp: 1,
    grants: [{ kind: N, name: "Feeding Flaw: Organovore", dots: 2 }, { kind: N, name: "Bestial Hunger (nur das Herz des Opfers setzt Hunger auf null)", dots: 1 }] },
  { id: "executioner", name: "Executioner (Sabbat)", sabbat: true, src: "The Black Hand", text: "Du jagst sterbliche Verbrecher als Wächter der Kinder des Seth und fällst das Urteil.",
    specs: [["Intimidation", "Threats"], ["Streetwise", "Bad Neighborhoods"]], fixed: "Potence", discs: ["Auspex", "Obfuscate"], hum: -1, bp: 0,
    grants: [{ kind: H, name: "Contacts (Polizei oder Kriminelle)", dots: 3 }, { kind: N, name: "Dark Secret: Mortal Ties", dots: 2 }, { kind: N, name: "Death Sentence (nur ein Mörder setzt Hunger auf null)", dots: 1 }] },
  { id: "absolver", name: "Absolver (Sabbat)", sabbat: true, src: "The Black Hand", text: "Du sprichst Opfer von ihren Sünden frei und lässt sie dir ihr Blut geben.",
    specs: [["Persuasion", "Gaslighting"], ["Academics", "Psychology"]], fixed: "Dominate", discs: ["Celerity", "Presence"], hum: -1, bp: 0,
    grants: [{ kind: H, name: "Herd", dots: 2 }, { kind: H, name: "Haven", dots: 1 }, { kind: N, name: "Dark Secret: Mortal Ties", dots: 2 }, { kind: N, name: "Death Wish (nur Willige setzen Hunger auf null)", dots: 1 }] },
];

// ---------- Vorteile, Hintergründe, Nachteile (S. 179 bis 190) ----------
// dots: [von, bis]. note: Kurzhinweis für die Beschreibung. Was fehlt, trägt man als eigenen Eintrag ein.
export const ADVANTAGES: CatalogEntry[] = [
  // Merits
  { kind: V, name: "Linguistics", dots: [1, 5], note: "Je Punkt eine weitere fließend gesprochene und gelesene Sprache. Gib die Sprachen an." },
  { kind: V, name: "Looks: Beautiful", dots: [2, 2], note: "+1 Würfel auf passende soziale Pools." },
  { kind: V, name: "Looks: Stunning", dots: [4, 4], note: "+2 Würfel auf passende soziale Pools." },
  { kind: V, name: "High-Functioning Addict", dots: [1, 1], note: "Gib den Stoff an. +1 Würfel auf eine Poolart, wenn dein letztes Opfer darauf war." },
  { kind: V, name: "Bond Resistance", dots: [1, 3], note: "+1 Würfel je Punkt gegen ein Blutband." },
  { kind: V, name: "Short Bond", dots: [2, 2], note: "Blutbande verblassen doppelt so schnell." },
  { kind: V, name: "Unbondable", dots: [5, 5], note: "Du kannst nicht blutgebunden werden." },
  { kind: V, name: "Bloodhound (Feeding)", dots: [1, 1], note: "Du riechst die Resonanz eines Menschen, ohne zu trinken." },
  { kind: V, name: "Iron Gullet (Feeding)", dots: [3, 3], note: "Du kannst Kaltblut und Plasma trinken. Nicht für Ventrue." },
  { kind: V, name: "Eat Food (Feeding)", dots: [2, 2], note: "Du kannst essen, ohne Nährwert." },
  // Backgrounds
  { kind: H, name: "Allies", dots: [1, 5], note: "Sterbliche, die dir helfen. Beschreibe Person oder Gruppe und wie zuverlässig sie sind." },
  { kind: H, name: "Contacts", dots: [1, 3], note: "Gib an, wer es ist und was er beschaffen kann." },
  { kind: H, name: "Fame", dots: [1, 5], note: "Wer kennt dich?" },
  { kind: H, name: "Influence", dots: [1, 5], note: "Politischer oder gesellschaftlicher Einfluss unter Sterblichen." },
  { kind: H, name: "Haven", dots: [1, 3], note: "Größe, Ort, Sicherheit. Zusätzliche Haven-Merits kosten einzeln einen Punkt." },
  { kind: H, name: "Haven: Hidden Armory", dots: [1, 3] }, { kind: H, name: "Haven: Cell", dots: [1, 3] }, { kind: H, name: "Haven: Watchmen", dots: [1, 3] },
  { kind: H, name: "Haven: Laboratory", dots: [1, 3] }, { kind: H, name: "Haven: Library", dots: [1, 3] }, { kind: H, name: "Haven: Location", dots: [1, 3] },
  { kind: H, name: "Haven: Luxury", dots: [1, 3] }, { kind: H, name: "Haven: Postern", dots: [1, 3] }, { kind: H, name: "Haven: Security System", dots: [1, 3] },
  { kind: H, name: "Haven: Surgery", dots: [1, 3] }, { kind: H, name: "Haven: Warding", dots: [1, 3] },
  { kind: H, name: "Herd", dots: [1, 5], note: "Menschen, von denen du regelmäßig trinkst." },
  { kind: H, name: "Mask", dots: [1, 2], note: "Gefälschte Identität. Du kannst mehrere Masken kaufen." },
  { kind: H, name: "Mawla", dots: [1, 5], note: "Ein Kindred-Mentor oder Gönner. Nicht für Thin-Bloods." },
  { kind: H, name: "Resources", dots: [1, 5], note: "Vermögen und Einkommen." },
  { kind: H, name: "Retainers", dots: [1, 3], note: "Diener, Ghule oder Gefolgsleute. Nicht für Thin-Bloods." },
  { kind: H, name: "Status", dots: [1, 5], note: "Rang in einer Sekte. Nicht für Thin-Bloods." },
  // Flaws
  { kind: N, name: "Enemy", dots: [1, 4], note: "Wer ist es und warum? Rating = Gefährlichkeit minus 2." },
  { kind: N, name: "Dark Secret", dots: [1, 4], note: "Ein Geheimnis, dessen Bekanntwerden dich ruiniert (bei Sabbat oft: Mortal Ties)." },
  { kind: N, name: "Shunned", dots: [2, 2], note: "Eine Sekte verachtet dich." },
  { kind: N, name: "Suspect", dots: [1, 1], note: "Eine Sekte misstraut dir." },
  { kind: N, name: "Illiterate", dots: [2, 2], note: "Du kannst nicht lesen oder schreiben." },
  { kind: N, name: "Looks: Repulsive", dots: [2, 2], note: "−2 Würfel auf soziale Pools." },
  { kind: N, name: "Looks: Ugly", dots: [1, 1], note: "−1 Würfel auf soziale Pools." },
  { kind: N, name: "Addiction", dots: [1, 1], note: "Gib den Stoff an." },
  { kind: N, name: "Hopeless Addiction", dots: [2, 2], note: "Gib den Stoff an." },
  { kind: N, name: "Archaic", dots: [2, 2], note: "Nur Ancillae. Keine Computer oder Handys." },
  { kind: N, name: "Living in the Past", dots: [1, 1], note: "Nur Ancillae. Überholte Überzeugungen." },
  { kind: N, name: "Bondslave", dots: [2, 2], note: "Ein Schluck genügt für ein Blutband." },
  { kind: N, name: "Bond Junkie", dots: [1, 1] }, { kind: N, name: "Long Bond", dots: [1, 1] },
  { kind: N, name: "Feeding Flaw: Prey Exclusion", dots: [1, 1], note: "Welche Beute meidest du?" },
  { kind: N, name: "Feeding Flaw: Vegan", dots: [2, 2] }, { kind: N, name: "Feeding Flaw: Organovore", dots: [2, 2] },
  { kind: N, name: "Feeding Flaw: Methuselah's Thirst", dots: [1, 1] },
  { kind: N, name: "Stake Bait", dots: [2, 2], note: "Pfählung bedeutet den Endgültigen Tod." },
  { kind: N, name: "Folkloric Bane", dots: [1, 1], note: "Welcher? UV-Licht, Silber oder Weihwasser." },
  { kind: N, name: "Folkloric Block", dots: [1, 1], note: "Welcher? Heiliges Symbol, fließendes Wasser, Schwelle usw." },
  { kind: N, name: "Stigmata", dots: [1, 1] },
  { kind: N, name: "Destitute", dots: [1, 1], note: "Kein Geld, kein Heim." },
  { kind: N, name: "Haven Flaw: Compromised", dots: [2, 2] }, { kind: N, name: "Haven Flaw: Creepy", dots: [1, 1] }, { kind: N, name: "Haven Flaw: Haunted", dots: [1, 1] },
  { kind: N, name: "Despised", dots: [2, 2], note: "Eine Gruppe der Stadt arbeitet gegen dich." },
  { kind: N, name: "Disliked", dots: [1, 1], note: "−1 Würfel auf soziale Pools gegenüber einer Gruppe." },
  { kind: N, name: "Obvious Predator", dots: [2, 2], note: "Menschen misstrauen dir instinktiv." },
  { kind: N, name: "Known Blankbody", dots: [2, 2] }, { kind: N, name: "Known Corpse", dots: [1, 1] },
  { kind: N, name: "Stalkers", dots: [1, 1] },
  // ----- Players Guide, Advantages Master List (S. 232 bis 237) -----
  { kind: H, name: "Bloodline", dots: [1, 5], note: "Deine Blutlinie gibt dir besondere Eigenschaften (Players Guide S. 112). Gib sie an." },
  { kind: V, name: "Check the Trunk", dots: [1, 1], note: "+2 Würfel auf Preparedness-Pools." },
  { kind: V, name: "City Secrets", dots: [1, 1], note: "Du kennst ein belastendes Geheimnis über die Machtstruktur der Kindred der Stadt." },
  { kind: V, name: "Cobbler", dots: [1, 1], note: "Du kannst Masken herstellen. Setzt Mask 2 voraus." },
  { kind: V, name: "Famous Face", dots: [1, 1], note: "Du siehst einer sehr bekannten Person ähnlich." },
  { kind: V, name: "Ingénue", dots: [1, 1], note: "+2 Würfel, um keinen Verdacht zu erregen." },
  { kind: V, name: "Luck of the Devil", dots: [4, 4], note: "Andere nehmen den Fall für deine Fehler." },
  { kind: V, name: "Nuit Mode", dots: [2, 2], note: "Dein Körper behält Tattoos, Haarschnitt usw. Nur bis Blood Potency 1." },
  { kind: V, name: "Remarkable Feature", dots: [1, 1], note: "+2 Würfel bei Fremden, −1 Würfel auf Verkleidungen." },
  { kind: V, name: "Side Hustler", dots: [2, 2], note: "Einmal pro Session bekommst du etwas wie mit zwei Punkten Resources, Contacts oder Influence." },
  { kind: V, name: "Tempered Will", dots: [3, 3], note: "+1 Würfel gegen Dominate und Presence. Du darfst in keiner der beiden Disziplinen Punkte haben." },
  { kind: V, name: "Untouchable", dots: [5, 5], note: "Du entgehst einmal pro Geschichte einer amtlichen Strafe." },
  { kind: V, name: "Vessel Recognition", dots: [1, 1], note: "Du riechst, ob ein Sterblicher schon von einem Kindred getrunken wurde." },
  { kind: V, name: "Zeroed", dots: [1, 1], note: "Du existierst offiziell nicht. Setzt Mask 2 voraus." },
  { kind: H, name: "Haven: Business Establishment", dots: [2, 3], note: "Du vermietest oder betreibst ein Geschäft aus deinem Haven, auf Kosten der Privatsphäre." },
  { kind: H, name: "Haven: Furcus", dots: [1, 3], note: "Zusätzliche Würfel für Rituale oder Ceremonies (eine Art wählen)." },
  { kind: H, name: "Haven: Machine Shop", dots: [1, 3], note: "Zusätzliche Würfel auf Craft, Reparatur usw." },
  { kind: N, name: "Adversary", dots: [1, 3], note: "Ein Kindred stellt sich dir in den Weg. Wer ist es?" },
  { kind: N, name: "Infamy", dots: [1, 5], note: "Du bist bei Sterblichen (oder Kindred) berüchtigt." },
  { kind: N, name: "Knowledge Hungry", dots: [1, 1], note: "Willenskraft-Wurf, um dem Studium deiner Obsession zu widerstehen. Gib sie an." },
  { kind: N, name: "No Haven", dots: [1, 1], note: "Kein sicherer Schlafplatz. Für Ravnos bei der Erschaffung gesperrt." },
  { kind: N, name: "Prestation Debts", dots: [1, 1], note: "Du schuldest zwei Minor Boons." },
  { kind: N, name: "Risk-Taker", dots: [1, 1], note: "Zwanghaft. −2 Würfel, um riskantem Verhalten zu widerstehen." },
  { kind: N, name: "Starving Decay", dots: [2, 2], note: "Ab Hunger 3 verfällt dein Körper: −2 Würfel auf körperliche Pools und soziale Pools mit Sterblichen." },
  { kind: N, name: "Stench", dots: [1, 1], note: "−1 Würfel auf passende soziale Pools, −2 auf passende Stealth-Pools." },
  { kind: N, name: "Transparent", dots: [1, 1], note: "−1 Würfel auf Subterfuge. Keine Punkte in Subterfuge steigerbar." },
  { kind: N, name: "Twice-Cursed", dots: [2, 2], note: "Du trägst zusätzlich die Bane-Variante deines Clans (siehe Schritt 2)." },
  { kind: N, name: "Vein Tapper", dots: [1, 1], note: "Du kannst nicht von Sterblichen trinken, während du beobachtet wirst." },
  { kind: N, name: "Weak-Willed", dots: [2, 2], note: "−1 Würfel im sozialen Kampf gegen Höherstehende, kein aktiver Widerstand gegen Dominate und Presence." },
  { kind: N, name: "Haven Flaw: Shared", dots: [1, 2], note: "Andere Kindred nutzen und verändern dein Haven ohne zu fragen." },
  // Caitiff (Players Guide S. 126 f.)
  { kind: V, name: "Favored Blood", dots: [4, 4], only: "Caitiff", note: "Du kannst Kräfte aus jeder Disziplin kaufen." },
  { kind: V, name: "Mark of Caine", dots: [2, 2], only: "Caitiff", note: "Zwei Phantom-Punkte Status, um andere Kindred einzuschüchtern." },
  { kind: V, name: "Mockingbird", dots: [3, 3], only: "Caitiff", note: "Du kannst Disziplin-Kräfte aus dem Blut anderer Vampire trinken." },
  { kind: V, name: "Sun-Scarred", dots: [5, 5], only: "Caitiff", note: "Du leidest weniger unter Sonnenlicht." },
  { kind: V, name: "Uncle Fangs", dots: [3, 3], only: "Caitiff", note: "Eine Gruppe verbündeter Thin-Bloods." },
  { kind: N, name: "Befouling Vitae", dots: [2, 2], only: "Caitiff", note: "Dein Embrace erschafft Monster." },
  { kind: N, name: "Clan Curse", dots: [2, 2], only: "Caitiff", note: "Du trägst die Bane des Clans deines Sires mit halber Stärke." },
  { kind: N, name: "Debt Peon", dots: [2, 2], only: "Caitiff", note: "Erdrückende Schulden bei einem hochrangigen Vampir." },
  { kind: N, name: "Liquidator", dots: [1, 1], only: "Caitiff", note: "Thin-Bloods sehen dich als Feind: −2 Würfel auf soziale Pools mit ihnen." },
  { kind: N, name: "Muddled Blood", dots: [1, 1], only: "Caitiff", note: "Für Punkte in einer Disziplin musst du das Blut von jemandem mit dieser Disziplin getrunken haben." },
  { kind: N, name: "Walking Omen", dots: [2, 2], only: "Caitiff", note: "Weissagungen und Vorzeichen machen dich für Unglück verantwortlich." },
  { kind: N, name: "Word-Scarred", dots: [1, 1], only: "Caitiff", note: "Deine Haut trägt Vampir-Lehrtexte und macht dich zum Ziel für Okkultisten." },
  // Sabbat (The Black Hand S. 93)
  { kind: H, name: "Ritae", dots: [1, 3], sabbat: true, note: "Du beherrschst die Ritae. 1 Punkt: Initiated (alle Auctoritas Ritae). Weitere Punkte: Innovator (+2 Würfel, eigene Ignoblis Ritae) und Anointed (eine Numinous Ritae)." },
  // Loresheets: pro Charakter nur eine. Der Name kommt aus LORESHEETS, die Punkte kaufen die Stufen der Loresheet.
];

// ---------- Loresheets ----------
// Bücher: Grundregelwerk (S. 382 bis 406), Anarch, Camarilla, The Black Hand. Weitere trägst du als eigenen Eintrag ein.
export const LORESHEETS: [string, string][] = [
  ["The Bahari", "Core"], ["Theo Bell", "Core"], ["Cainite Heresy", "Core"], ["Carna", "Core"], ["The Circulatory System", "Core"], ["Convention of Thorns", "Core"],
  ["The First Inquisition", "Core"], ["Golconda", "Core"], ["Descendant of Hardestadt", "Core"], ["Descendant of Helena", "Core"], ["Sect War Veteran", "Core"],
  ["The Trinity", "Core"], ["Jeanette/Therese Voerman", "Core"], ["The Week of Nightmares", "Core"], ["Rudi", "Core"], ["Descendant of Tyler", "Core"],
  ["Descendant of Zelios", "Core"], ["Descendant of Vasantasena", "Core"], ["High Clan", "Core"], ["Low Clan", "Core"], ["Ambrus Maropis", "Core"],
  ["Carmelita Neillson", "Core"], ["Fiorenza Savona", "Core"], ["Descendant of Karl Schrekt", "Core"], ["Descendant of Xaviar", "Core"],
  ["Salvador Garcia", "Anarch"], ["Agata Starek", "Anarch"], ["Hesha Ruhadze", "Anarch"], ["The Church of Set", "Anarch"], ["Ruins of Carthage", "Anarch"],
  ["Blood Plagued", "Anarch"], ["Anarch Revolt", "Anarch"],
  ["Fatima al-Faqadi", "Camarilla"], ["Pure Ventrue Lineage", "Camarilla"], ["The Cult of Mithras", "Camarilla"], ["The Pyramid", "Camarilla"], ["Victoria Ash", "Camarilla"],
  ["Dirty Secrets of the Black Hand", "Black Hand"], ["House Goratrix", "Black Hand"], ["Sascha Vykos", "Black Hand"], ["Lilith the Dark Mother", "Black Hand"],
  ["Adonia", "Black Hand"], ["Amira Alnabigh", "Black Hand"], ["Jeong-bae Moon", "Black Hand"], ["Paris elJaguar", "Black Hand"], ["Jack Dolores", "Black Hand"],
  ["Genevra", "Black Hand"], ["Nawal bint Hawa", "Black Hand"], ["Oscar Abada", "Black Hand"], ["The Ouroboros Synod", "Black Hand"], ["Claudia Byrd", "Black Hand"],
  ["The Bratovitch", "Black Hand"], ["The Throne of Caine", "Black Hand"], ["The Zantosa", "Black Hand"], ["The Oaxaca Diaries", "Black Hand"],
  ["Chrysalis of Flesh", "Black Hand"], ["Valerius Maior", "Black Hand"],
  ["The One True Way", "Children of the Blood"],
];
for (const [n, b] of LORESHEETS) ADVANTAGES.push({ kind: V, group: "Loresheet", name: "Loresheet: " + n, dots: [1, 5], note: "Quelle: " + b + ". Pro Charakter nur eine Loresheet; je Punkt eine Stufe (mit Zustimmung des Storytellers)." });

// ---------- Paths of Enlightenment (Sabbat, The Black Hand S. 14 bis 23) ----------
export const PATHS = ["Path of Caine", "Path of Cathari", "Path of Death and the Soul", "Path of Power and the Inner Voice", "Path of Lilith"];
// Thin-Blood-Vorteile und -Nachteile: ohne Punktwert, jeder Nachteil gleicht einen Vorteil aus (1 bis 3 von jedem)
export const THIN_MERITS = ["Abhorrent Blood", "Anarch Comrades", "Camarilla Contact", "Catenating Blood", "Day Drinker", "Discipline Affinity", "Faith-Proof", "Lifelike", "Low Appetite", "Lucid Dreamer", "Mortality's Mien", "Swift Feeder", "Thin-blood Alchemist", "Vampiric Resilience"];
export const THIN_FLAWS = ["Baby Teeth", "Bestial Temper", "Branded by the Camarilla", "Clan Curse", "Dead Flesh", "Heliophobia", "Mortal Frailty", "Night Terrors", "Plague Bearer", "Shunned by the Anarchs", "Sloppy Drinker", "Sun-Faded", "Supernatural Tell", "Twilight Presence", "Unending Hunger", "Vitae Dependency"];

// Grundbudgets der Erschaffung (S. 58)
export const BUDGET = { advantages: 7, flaws: 2 };
