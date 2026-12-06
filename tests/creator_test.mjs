// Charakter-Creator: Regelprüfung und Bogenableitung nach V5 (web/js/creator_logic.js). Aufruf: node tests/creator_test.mjs
import assert from "node:assert/strict";
import { defaultCreation, buildSheet, validate, normCreation, finalDisciplines, gensFor, predatorMerits, ATTRS, SKILL_LIST } from "../web/js/creator_logic.js";
import { CLANS, PREDATORS, ADVANTAGES, DISCIPLINES } from "../web/js/rules_v5.js";

const THIN = () => "Thin-Blood";
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const errs = (c, step) => validate(c).problems.filter(p => p.level === "err" && (step == null || p.step === step)).map(p => p.text);

// Ein vollständiger, regelkonformer Neonat (Tremere, Alleycat)
function good() {
  const c = defaultCreation();
  Object.assign(c, { name: "Test Tremere", concept: "Gerichtsmedizinerin", clan: "Tremere", sire: "Prinz Aniq", sect: "Camarilla", era: "neonate", gen: "12", ambition: "Hausvorstand werden", desire: "Das Archiv öffnen" });
  const att = [4, 3, 3, 3, 2, 2, 2, 2, 1]; ATTRS.forEach((a, i) => { c.attr[a] = att[i]; });
  c.skillDist = "balanced";
  const set = { Medicine: 3, Science: 3, Occult: 3, Academics: 2, Insight: 2, Investigation: 2, Awareness: 2, Stealth: 2, Persuasion: 1, Streetwise: 1, Brawl: 1, Finance: 1, Larceny: 1, Politics: 1, Technology: 1 };
  for (const [k, v] of Object.entries(set)) c.skills[k].v = v;
  c.skills.Science.spec = "Forensics"; c.skills.Academics.spec = "History"; c.skills.Medicine.spec = "Pathology";
  c.discNames = ["Blood Sorcery", "Auspex"];
  c.powers = { "Blood Sorcery": ["Corrosive Vitae", "Extinguish Vitae", "Scorpion's Touch"], "Auspex": ["Heightened Senses"] };
  c.ritual = "Blood Walk";
  c.predator = { id: "alleycat", spec: 1, disc: "Celerity", alt: 0, split: [] }; c.powers.Celerity = ["Cat's Grace"];
  c.convictions = [{ text: "Töte nie Unschuldige", touchstone: "Schwester Marie", note: "Krankenschwester" }];
  c.adv = [{ kind: "Hintergrund", name: "Resources", dots: 3 }, { kind: "Hintergrund", name: "Haven", dots: 2 }, { kind: "Vorteil", name: "Linguistics", dots: 2 },
    { kind: "Nachteil", name: "Enemy", dots: 2 }];
  return c;
}

T("Leerer Entwurf: Fehler in den Schritten, aber keine Ausnahme", () => {
  const v = validate(defaultCreation()); assert.equal(v.ok, false); assert.ok(v.problems.length > 5); assert.equal(v.steps.length, 9);
});
T("Ein regelkonformer Charakter besteht die Prüfung ohne Fehler", () => {
  const v = validate(good()); assert.deepEqual(errs(good()), [], JSON.stringify(v.problems)); assert.equal(v.ok, true);
});
T("Attribute: genau 1×4, 3×3, 4×2, 1×1", () => {
  const c = good(); c.attr.Wits = 3; assert.match(errs(c, 2).join("|"), /Attribute/);
  const d = good(); d.attr.Strength = 5; assert.match(errs(d, 2).join("|"), /zwischen 1 und 4/);
});
T("Fertigkeiten: Verteilung muss stimmen, Gratis-Spezialisierungen sind Pflicht", () => {
  const c = good(); c.skills.Brawl.v = 0; assert.match(errs(c, 3).join("|"), /Fertigkeiten/);
  const d = good(); d.skills.Science.spec = ""; assert.match(errs(d, 3).join("|"), /Science/);
  const e = good(); e.skills.Medicine.spec = ""; assert.match(errs(e, 3).join("|"), /weitere freie Spezialisierung/);
  const f = good(); f.skills.Craft.v = 0; f.skills.Technology.v = 1; assert.deepEqual(errs(f, 3), [], "Craft ohne Punkt braucht keine Spezialisierung");
});
T("Disziplinen: nur Clan-Disziplinen, zwei verschiedene, je Punkt eine Kraft", () => {
  const c = good(); c.discNames = ["Celerity", "Auspex"]; assert.match(errs(c, 4).join("|"), /Celerity gehört nicht/);
  const d = good(); d.discNames = ["Auspex", "Auspex"]; assert.match(errs(d, 4).join("|"), /verschieden/);
  const e = good(); e.powers["Blood Sorcery"][1] = ""; assert.match(errs(e, 4).join("|"), /Stufe 2 fehlt/);
  const f = good(); f.powers["Blood Sorcery"][1] = "Cat's Grace"; assert.match(errs(f, 4).join("|"), /keine Kraft der Stufe 2/);
  const g = good(); g.ritual = ""; assert.match(errs(g, 4).join("|"), /Ritual/);
});
T("Caitiff darf jede Disziplin wählen, Thin-Bloods keine", () => {
  const c = good(); c.clan = "Caitiff"; c.discNames = ["Potence", "Obfuscate"]; c.ritual = ""; c.powers = { Potence: ["Lethal Body", "Prowess"], Obfuscate: ["Cloak of Shadows"], Celerity: ["Cat's Grace"] };
  assert.deepEqual(errs(c, 4), []);
  const t = good(); t.clan = THIN(); t.era = "childe"; t.gen = "14";
  assert.deepEqual(finalDisciplines(t), [], "Thin-Bloods haben keine Disziplinen");
});
T("Generation folgt der Altersstufe, Thin-Bloods nur 14 bis 16", () => {
  const c = good(); c.era = "ancilla"; c.gen = "12"; assert.match(errs(c, 1).join("|"), /Generation/);
  c.gen = "10"; assert.deepEqual(errs(c, 1), []);
  const t = defaultCreation(); t.clan = THIN(); t.era = "childe"; assert.deepEqual(gensFor(t).map(g => g[0]), ["14", "15", "16"]);
  const n = defaultCreation(); n.era = "childe"; assert.deepEqual(gensFor(n).map(g => g[0]), ["12", "13"]);
});
T("Jäger-Typ: Clan-Sperren, gewählte Disziplin und Spezialisierung", () => {
  const c = good(); c.clan = "Ventrue"; c.discNames = ["Dominate", "Fortitude"]; c.powers = { Dominate: ["Compel", "Mesmerize"], Fortitude: ["Resilience"], Celerity: ["Cat's Grace"] }; c.ritual = "";
  c.predator = { id: "bagger", spec: 0, disc: "Obfuscate", alt: 0, split: [] }; c.powers.Obfuscate = ["Cloak of Shadows"];
  assert.match(errs(c, 5).join("|"), /gesperrt/);
  const d = good(); d.predator.disc = "Dominate"; assert.match(errs(d, 5).join("|"), /zusätzlichen Punkt/);
  const e = good(); e.predator = { id: "bagger", spec: 0, disc: "Blood Sorcery", alt: 0, split: [] }; assert.deepEqual(errs(e, 5), [], "Tremere darf Blood Sorcery wählen");
  const f = good(); f.clan = "Brujah"; f.discNames = ["Potence", "Presence"]; f.ritual = ""; f.powers = { Potence: ["Lethal Body", "Prowess"], Presence: ["Awe"] };
  f.predator = { id: "bagger", spec: 0, disc: "Blood Sorcery", alt: 0, split: [] }; assert.match(errs(f, 5).join("|"), /nur Tremere/);
});
T("Jäger-Punkt hebt eine bestehende Disziplin an und verlangt die Kraft der neuen Stufe", () => {
  const c = good(); c.predator = { id: "sandman", spec: 0, disc: "Auspex", alt: 0, split: [] };
  assert.deepEqual(finalDisciplines(c).map(d => d.name + d.lvl), ["Blood Sorcery2", "Auspex2"]);
  assert.match(errs(c, 5).join("|"), /Auspex: Kraft für Stufe 2/);
  c.powers.Auspex[1] = "Premonition"; assert.deepEqual(errs(c, 5), []);
});
T("Jäger-Typ ergänzt Spezialisierung, Punkte, Humanity, Blood Potency und Einträge im Bogen", () => {
  const c = good(); c.predator = { id: "bloodleech", spec: 0, disc: "Celerity", alt: 1, split: [] };
  const b = buildSheet(c).sheet; assert.equal(b.humanity, 6); assert.equal(b.bp, 2); assert.match(b.skills.Brawl.spec, /Kindred/);
  assert.ok(b.merits.some(m => m.name === "Shunned" && m.dots === 2 && m.kind === "Nachteil")); assert.ok(!b.merits.some(m => /Diablerist/.test(m.name)));
  // Fertigkeit ohne Punkt bekommt einen
  const d = good(); d.skills.Brawl.v = 0; d.skills.Finance.v = 1; d.predator = { id: "alleycat", spec: 1, disc: "Celerity", alt: 0, split: [] };
  const s = buildSheet(d).sheet; assert.equal(s.skills.Brawl.v, 1); assert.equal(s.skills.Brawl.spec, "Grappling");
});
T("Osiris: Punkte verteilen sich auf zwei Einträge", () => {
  const c = good(); c.predator = { id: "osiris", spec: 0, disc: "Presence", alt: 0, split: [2, 1] };
  const m = predatorMerits(c); assert.deepEqual(m.map(x => x.name + x.dots), ["Fame2", "Herd1", "Enemy1", "Mythic Flaw1"]);
});
T("Überzeugungen: Touchstone je Conviction, Ambition Pflicht", () => {
  const c = good(); c.convictions = [{ text: "A", touchstone: "", note: "" }]; assert.match(errs(c, 6).join("|"), /Touchstone/);
  const d = good(); d.ambition = ""; assert.match(errs(d, 6).join("|"), /Ambition/);
  const e = good(); e.convictions = []; assert.match(errs(e, 6).join("|"), /Mindestens eine/);
});
T("Vorteile: Budget 7 plus Alter, Nachteile 2, Ancilla +2/+2, Humanity −1, 35 XP", () => {
  const c = good(); c.adv.push({ kind: "Hintergrund", name: "Allies", dots: 1 }); assert.match(errs(c, 7).join("|"), /8 Punkte ausgegeben/);
  const d = good(); d.era = "ancilla"; d.gen = "10"; assert.deepEqual(errs(d, 7), []); assert.equal(validate(d).budget.adv, 9); assert.equal(validate(d).budget.flaw, 4);
  const s = buildSheet(d).sheet; assert.equal(s.humanity, 5, "7 − 1 (Ancilla) − 1 (Alleycat)"); assert.equal(s.xpTotal, 35); assert.equal(s.bp, 2);
  const e = good(); e.adv.push({ kind: "Nachteil", name: "Archaic", dots: 2 }); assert.match(errs(e, 7).join("|"), /Archaic ist nur für Ancillae|Nachteile: 4/);
});
T("Punkte eines Eintrags müssen in den Rahmen der Regel passen", () => {
  const c = good(); c.adv[1] = { kind: "Hintergrund", name: "Haven", dots: 4 }; assert.match(errs(c, 7).join("|"), /Haven: 1 bis 3/);
  const d = good(); d.era = "neonate"; d.adv.push({ kind: "Vorteil", name: "Looks: Beautiful", dots: 1 }); assert.match(errs(d, 7).join("|"), /Looks: Beautiful: 2 Punkte/);
});
T("Thin-Blood: gleich viele Vorteile und Nachteile (1 bis 3), keine Mawla/Retainers/Status", () => {
  const c = defaultCreation(); Object.assign(c, { name: "Dünn", concept: "x", clan: THIN(), era: "childe", gen: "14" });
  c.adv = [{ kind: "Vorteil", name: "Lifelike", dots: 0, tb: true }]; assert.match(errs(c, 7).join("|"), /gehört ein Thin-Blood-Nachteil/);
  c.adv.push({ kind: "Nachteil", name: "Baby Teeth", dots: 0, tb: true }); assert.deepEqual(errs(c, 7), []);
  c.adv.push({ kind: "Hintergrund", name: "Mawla", dots: 1 }); assert.match(errs(c, 7).join("|"), /Mawla/);
  c.predator.id = "alleycat"; assert.match(errs(c, 5).join("|"), /Thin-Bloods wählen keinen/);
  const d = good(); d.adv.push({ kind: "Vorteil", name: "Lifelike", dots: 0, tb: true }); assert.match(errs(d, 7).join("|"), /nur für Thin-Bloods/);
});
T("Ventrue können Iron Gullet nicht wählen", () => {
  const c = good(); c.clan = "Ventrue"; c.discNames = ["Dominate", "Fortitude"]; c.powers = { Dominate: ["Compel", "Mesmerize"], Fortitude: ["Resilience"], Celerity: ["Cat's Grace"] }; c.ritual = "";
  c.adv.push({ kind: "Vorteil", name: "Iron Gullet (Feeding)", dots: 3 }); assert.match(errs(c, 7).join("|"), /Iron Gullet/);
});
T("Bogen: Werte, Fertigkeiten, Kräfte, Notizen und Clan werden abgeleitet", () => {
  const b = buildSheet(good()); assert.equal(b.name, "Test Tremere"); assert.equal(b.clan, "Tremere");
  const s = b.sheet; assert.equal(s.attr.Strength, 4); assert.equal(s.skills.Medicine.v, 3); assert.equal(s.skills.Medicine.spec, "Pathology");
  assert.equal(s.humanity, 6, "Alleycat: −1 Humanity"); assert.equal(s.bp, 1); assert.equal(s.hunger, 1); assert.equal(s.xpTotal, 15);
  assert.equal(s.skills.Intimidation.v, 0); assert.match(s.skills.Brawl.spec, /Grappling/);
  const bs = s.disc.find(d => d.name === "Blood Sorcery"); assert.equal(bs.lvl, 2); assert.match(bs.powers, /Corrosive Vitae, Extinguish Vitae/); assert.match(bs.powers, /Ritual: Blood Walk/);
  assert.equal(s.disc.find(d => d.name === "Celerity").lvl, 1);
  assert.ok(s.merits.some(m => m.name === "Contacts (Kriminelle)" && m.dots === 3)); assert.equal(s.generation, "12. Generation");
  assert.match(s.touchstones, /Schwester Marie/); assert.match(s.notes, /Sekte: Camarilla/);
  assert.ok(Math.abs(Object.keys(s.skills).length - SKILL_LIST.length) === 0);
});
T("Anderer Clan: freie Disziplin- und Kraftnamen", () => {
  const c = good(); c.clan = "Anderer Clan"; c.otherClan = "Lasombra"; c.discNames = ["Oblivion", "Dominate"]; c.powersText = { Oblivion: "Shadow Cast, Binding Fetter", Dominate: "Compel", Celerity: "Cat's Grace" }; c.ritual = "";
  assert.deepEqual(errs(c, 4), []); assert.equal(buildSheet(c).clan, "Lasombra"); assert.match(buildSheet(c).sheet.disc[0].powers, /Shadow Cast/);
  c.otherClan = ""; assert.match(errs(c, 1).join("|"), /Namen des Clans/);
});
T("normCreation füllt ältere oder beschädigte Stände auf", () => {
  const c = normCreation({ name: "X", attr: { Strength: 3 } }); assert.equal(c.attr.Wits, 1); assert.equal(c.attr.Strength, 3); assert.equal(c.convictions.length, 1);
  assert.doesNotThrow(() => validate(null)); assert.doesNotThrow(() => buildSheet("kaputt"));
});
T("Regeldaten: jeder Clan hat drei Disziplinen mit Kräften, jeder Jäger-Typ gültige Verweise", () => {
  for (const [k, v] of Object.entries(CLANS)) { assert.equal(v.discs.length, 3, k); for (const d of v.discs) assert.ok(DISCIPLINES[d], k + " " + d); }
  for (const p of PREDATORS) { for (const d of p.discs) assert.ok(DISCIPLINES[d], p.name + " " + d); for (const [sk] of p.specs) assert.ok(SKILL_LIST.includes(sk), p.name + " " + sk); }
  for (const d of Object.values(DISCIPLINES)) assert.equal(d.length, 3);
  for (const a of ADVANTAGES) assert.ok(a.dots[0] >= 1 && a.dots[1] <= 5 && a.dots[0] <= a.dots[1], a.name);
});
console.log("\n" + n + " Fälle bestanden");
