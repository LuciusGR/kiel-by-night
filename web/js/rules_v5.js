// Kiel by Night · Regeldaten für den Charakter-Creator (Vampire: The Masquerade, 5. Edition, Grundregelwerk, Kapitel "Character Creation")
// Reine Daten, keine Oberfläche. Seitenangaben beziehen sich auf das englische Grundregelwerk.
// Was hier fehlt (Ergänzungsbände, Loresheets, weitere Clans), trägt der Creator als freier Eintrag ein, der Storyteller prüft es.

// ---------- Alter und Generation (S. 59 f.) ----------
// gens: wählbare Generationen mit Blood Potency. xp/adv/flaw/hum: Zuschläge der Altersstufe.
export const ERAS = [
  { id: "childe", label: "Childe (Fledgling)", text: "In den letzten 15 Jahren Embraced. 14. bis 16. Generation sind Thin-Bloods (Blood Potency 0), 12. oder 13. Generation haben Blood Potency 1.",
    gens: [["12", 1], ["13", 1], ["14", 0], ["15", 0], ["16", 0]], xp: 0, adv: 0, flaw: 0, hum: 0 },
  { id: "neonate", label: "Neonat", text: "Zwischen 1940 und vor rund zehn Jahren Embraced. 12. oder 13. Generation, Blood Potency 1, 15 Erfahrungspunkte.",
    gens: [["12", 1], ["13", 1]], xp: 15, adv: 0, flaw: 0, hum: 0 },
  { id: "ancilla", label: "Ancilla", text: "Zwischen 1780 und 1940 Embraced. 10. oder 11. Generation, Blood Potency 2, 2 Punkte mehr Vorteile, 2 Punkte mehr Nachteile, 1 Humanity weniger, 35 Erfahrungspunkte.",
    gens: [["10", 2], ["11", 2]], xp: 35, adv: 2, flaw: 2, hum: -1 },
];
export const SECTS = ["Camarilla", "Anarch", "Unabhängig", "Sabbat", "Noch ohne Sekte"];

// ---------- Attribute und Fertigkeiten ----------
export const ATTR_DIST = [[4, 1], [3, 3], [2, 4], [1, 1]]; // [Punkte, Anzahl]
export const SKILL_DISTS = [
  { id: "jack", label: "Allrounder (Jack of all Trades)", text: "Eine Fertigkeit auf 3, acht auf 2, zehn auf 1.", dist: [[3, 1], [2, 8], [1, 10]] },
  { id: "balanced", label: "Ausgewogen (Balanced)", text: "Drei Fertigkeiten auf 3, fünf auf 2, sieben auf 1.", dist: [[3, 3], [2, 5], [1, 7]] },
  { id: "specialist", label: "Spezialist (Specialist)", text: "Eine Fertigkeit auf 4, drei auf 3, drei auf 2, drei auf 1.", dist: [[4, 1], [3, 3], [2, 3], [1, 3]] },
];
// Diese vier Fertigkeiten bekommen mit dem ersten Punkt eine kostenlose Spezialisierung, dazu kommt eine freie
export const FREE_SPEC_SKILLS = ["Academics", "Craft", "Performance", "Science"];

// ---------- Disziplinen ----------
// Kräfte bis Stufe 3 (mehr gibt es bei der Erschaffung nicht: höchstens 2 Punkte plus 1 aus dem Jäger-Typ)
export const DISCIPLINES = {
  "Animalism": [["Bond Famulus", "Sense the Beast"], ["Feral Whispers"], ["Animal Succulence", "Quell the Beast", "Unliving Hive"]],
  "Auspex": [["Heightened Senses", "Sense the Unseen"], ["Premonition"], ["Scry the Soul", "Share the Senses"]],
  "Blood Sorcery": [["Corrosive Vitae", "A Taste for Blood"], ["Extinguish Vitae"], ["Blood of Potency", "Scorpion's Touch"]],
  "Celerity": [["Cat's Grace", "Rapid Reflexes"], ["Fleetness"], ["Blink", "Traversal"]],
  "Dominate": [["Cloud Memory", "Compel"], ["Dementation", "Mesmerize"], ["The Forgetful Mind", "Submerged Directive"]],
  "Fortitude": [["Resilience", "Unswayable Mind"], ["Toughness", "Enduring Beasts"], ["Defy Bane", "Fortify the Inner Facade"]],
  "Obfuscate": [["Cloak of Shadows", "Silence of Death"], ["Unseen Passage", "Ventriloquism"], ["Ghost in the Machine", "Mask of a Thousand Faces"]],
  "Potence": [["Lethal Body", "Soaring Leap"], ["Prowess"], ["Brutal Feed", "Spark of Rage", "Uncanny Landing"]],
  "Presence": [["Awe", "Daunt"], ["Lingering Kiss", "Dread Gaze"], ["Entrancement", "Irresistible Voice"]],
  "Protean": [["Eyes of the Beast", "Weight of the Feather"], ["Feral Weapons"], ["Earth Meld", "Shapechange"]],
};
export const DISCIPLINE_NAMES = Object.keys(DISCIPLINES);
// Ein Ritual der Stufe 1 gibt es bei mindestens einem Punkt Blood Sorcery gratis (S. 271)
export const RITUALS_L1 = ["Blood Walk", "Clinging of the Insect", "Craft Bloodstone", "Wake with Evening's Freshness"];

// ---------- Clans (S. 63 bis 113) ----------
// discs: die drei Clan-Disziplinen. bane und compulsion kurz zusammengefasst, Einzelheiten im Regelwerk.
export const CLANS = {
  "Brujah": { discs: ["Celerity", "Potence", "Presence"], bane: "Violent Temper: Auf Würfe gegen Fury-Frenzy gibt es Abzug in Höhe der Bane Severity.", compulsion: "Rebellion: Du stellst dich gegen Erwartungen und Befehle, bis du jemanden umgestimmt oder das Gegenteil getan hast (−2 Würfel).", blurb: "Rebellen und Kämpfer, Idealisten, Aktivisten." },
  "Gangrel": { discs: ["Animalism", "Fortitude", "Protean"], bane: "Bestial Features: Im Frenzy zeigen sich so viele Tiermerkmale wie die Bane Severity, jedes mit Attributsabzug.", compulsion: "Feral Impulses: Eine Szene lang −3 Würfel auf Manipulation und Intelligence, nur Ein-Wort-Sätze.", blurb: "Einzelgänger, Wanderer, enge Verwandte der Bestie." },
  "Malkavian": { discs: ["Auspex", "Dominate", "Obfuscate"], bane: "Fractured Perspective: Bei Bestial Failure oder Compulsion Abzug in Höhe der Bane Severity auf eine Poolkategorie (körperlich, sozial oder geistig) für die Szene.", compulsion: "Delusion: Verschobene Wahrnehmung, −2 Würfel auf Dexterity, Manipulation, Composure und Wits für eine Szene.", blurb: "Seher und Narren, gezeichnet von Wahnsinn und Einsicht." },
  "Nosferatu": { discs: ["Animalism", "Obfuscate", "Potence"], bane: "Repulsiveness: Zählt als Repulsive (−2), Looks ist nie steigerbar. Sich als Mensch auszugeben kostet Würfel in Höhe der Bane Severity.", compulsion: "Cryptophilia: Du jagst Geheimnissen nach, alle anderen Handlungen −2 Würfel.", blurb: "Informationshändler und Entstellte, Herren der Kanalisation." },
  "Toreador": { discs: ["Auspex", "Celerity", "Presence"], bane: "Aesthetic Fixation: In unschöner Umgebung Abzug in Höhe der Bane Severity auf Disziplin-Pools.", compulsion: "Obsession: Du bist von einer einzigen schönen Sache gefesselt, alles andere −2 Würfel.", blurb: "Künstler und Ästheten, Kenner der Schönheit." },
  "Tremere": { discs: ["Auspex", "Blood Sorcery", "Dominate"], bane: "Deficient Blood: Dein Blut kann keine anderen Kindred blutbinden. Sterbliche und Ghule brauchen zusätzliche Schlucke in Höhe der Bane Severity.", compulsion: "Perfectionism: Alles unter Spitzenleistung ist Versagen, −2 Würfel bis zu einem kritischen Erfolg.", blurb: "Blutmagier und Gelehrte, streng hierarchisch." },
  "Ventrue": { discs: ["Dominate", "Fortitude", "Presence"], bane: "Rarefied Tastes: Beute außerhalb deiner Vorliebe kostet Willenskraft in Höhe der Bane Severity, sonst erbrichst du das Blut.", compulsion: "Arrogance: Du musst Befehle erteilen, alles andere −2 Würfel, bis jemand gehorcht.", blurb: "Anführer und Herrscher, geborene Befehlshaber." },
};
// Die zwei Sonderfälle ohne Clan
export const CAITIFF = "Caitiff", THIN = "Thin-Blood", OTHER_CLAN = "Anderer Clan";
export const CLAN_CHOICES = [...Object.keys(CLANS), CAITIFF, THIN, OTHER_CLAN];
export const CLAN_NOTES = {
  [CAITIFF]: "Kein Clan, keine Clan-Disziplinen: Du wählst zwei beliebige Disziplinen (zwei Punkte in der einen, einer in der anderen). Keine Clan-Bane, aber auch kein Rückhalt.",
  [THIN]: "Dünnes Blut, 14. bis 16. Generation. Keine Disziplinen, keine Clan-Bane. Statt Predator-Typ und Disziplinen wählst du Thin-Blood-Vorteile und ebenso viele Thin-Blood-Nachteile (1 bis 3).",
  [OTHER_CLAN]: "Ein Clan aus einem Ergänzungsband (z. B. Banu Haqim, Hecata, Lasombra, Ministry, Ravnos, Salubri, Tzimisce). Trage Clan und Disziplinen selbst ein, der Storyteller prüft sie.",
};

// ---------- Predator-Typen (S. 175 bis 178) ----------
// specs: [Fertigkeit, Spezialisierung]. discs: wähle eine. hum/bp: Änderung. grants: feste Einträge.
// alts: eine Gruppe von Alternativen, genau eine wird gewählt. splits: Punkte auf zwei Einträge verteilen.
// noClan: für diese Clans gesperrt. only: Disziplin nur für diesen Clan wählbar.
const V = "Vorteil", H = "Hintergrund", N = "Nachteil";
export const PREDATORS = [
  { id: "alleycat", name: "Alleycat", text: "Kampfbetonter Überfall-Jäger: Du verfolgst, überwältigst und trinkst von wem und wann du kannst.",
    specs: [["Intimidation", "Stickups"], ["Brawl", "Grappling"]], discs: ["Celerity", "Potence"], hum: -1, bp: 0,
    grants: [{ kind: H, name: "Contacts (Kriminelle)", dots: 3 }] },
  { id: "bagger", name: "Bagger", text: "Du stiehlst oder kaufst Kaltblut, statt zu jagen. Ventrue können diesen Typ nicht wählen.",
    specs: [["Larceny", "Lockpicking"], ["Streetwise", "Black Market"]], discs: ["Obfuscate", "Blood Sorcery"], only: { "Blood Sorcery": "Tremere" }, noClan: ["Ventrue"], hum: 0, bp: 0,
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
    specs: [["Occult", "bestimmte Tradition"], ["Performance", "bestimmtes Fachgebiet"]], discs: ["Presence", "Blood Sorcery"], only: { "Blood Sorcery": "Tremere" }, hum: 0, bp: 0,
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
];

// ---------- Vorteile, Hintergründe, Nachteile (S. 179 bis 190) ----------
// dots: [von, bis]. note: Kurzhinweis für die Beschreibung. Was fehlt, trägt man als eigenen Eintrag ein.
export const ADVANTAGES = [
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
  { kind: H, name: "Mask", dots: [1, 5], note: "Gefälschte Identität." },
  { kind: H, name: "Mawla", dots: [1, 5], note: "Ein Kindred-Mentor oder Gönner. Nicht für Thin-Bloods." },
  { kind: H, name: "Resources", dots: [1, 5], note: "Vermögen und Einkommen." },
  { kind: H, name: "Retainers", dots: [1, 5], note: "Diener, Ghule oder Gefolgsleute. Nicht für Thin-Bloods." },
  { kind: H, name: "Status", dots: [1, 5], note: "Rang in einer Sekte. Nicht für Thin-Bloods." },
  // Flaws
  { kind: N, name: "Enemy", dots: [1, 3], note: "Wer ist es und warum? Rating = Gefährlichkeit minus 2." },
  { kind: N, name: "Dark Secret", dots: [1, 2], note: "Ein Geheimnis, dessen Bekanntwerden dich ruiniert." },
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
];
// Thin-Blood-Vorteile und -Nachteile: ohne Punktwert, jeder Nachteil gleicht einen Vorteil aus (1 bis 3 von jedem)
export const THIN_MERITS = ["Anarch Comrades", "Camarilla Contact", "Catenating Blood", "Day Drinker", "Discipline Affinity", "Lifelike", "Thin-blood Alchemist", "Vampiric Resilience"];
export const THIN_FLAWS = ["Baby Teeth", "Bestial Temper", "Branded by the Camarilla", "Clan Curse", "Dead Flesh", "Mortal Frailty", "Shunned by the Anarchs", "Vitae Dependency"];

// Grundbudgets der Erschaffung (S. 58)
export const BUDGET = { advantages: 7, flaws: 2 };
