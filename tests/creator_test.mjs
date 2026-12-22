// Charakter-Creator: Regelprüfung und Bogenableitung nach V5 (web/src/creator_logic.ts). Aufruf: node tests/creator_test.mjs
import assert from "node:assert/strict";
import { checkAttrChange, checkSkillChange, checkAdvAdd, pathVisible, defaultCreation, buildSheet, validate, normCreation, finalDisciplines, gensFor, predatorMerits, ATTRS, SKILL_LIST } from "../web/src/creator_logic.ts";
import { CLANS, CLAN_VARIANTS, PREDATORS, ADVANTAGES, LORESHEETS, DISCIPLINES, AMALGAM, CEREMONIES_L1, FORMULAE_L1, RITUALS_L1, PATHS, THIN_MERITS, THIN_FLAWS } from "../web/src/rules_v5.ts";

const THIN = () => "Thin-Blood";
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const errs = (c, step) => validate(c).problems.filter(p => p.level === "err" && (step == null || p.step === step)).map(p => p.text);

// Ein vollständiger, regelkonformer Neonat (Tremere, Alleycat)
function good() {
  const c = defaultCreation();
  Object.assign(c, { name: "Test Tremere", concept: "Gerichtsmedizinerin", clan: "Tremere", sire: "Prinz Balthasar", sect: "Camarilla", era: "neonate", gen: "12", ambition: "Hausvorstand werden", desire: "Das Archiv öffnen" });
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
// ---------- Ergänzungsbände (Players Guide, The Black Hand, Blood Sigils) ----------
// Trägt für jede Disziplin die erste Kraft ohne Amalgam-Bedingung ein
function fillPowers(c) {
  c.powers = {};
  for (const d of finalDisciplines(c)) { if (d.alch) continue; c.powers[d.name] = []; for (let i = 1; i <= d.lvl; i++) c.powers[d.name].push(DISCIPLINES[d.name][i - 1].find(p => !AMALGAM[d.name + "|" + p] || !(AMALGAM[d.name + "|" + p].pre || AMALGAM[d.name + "|" + p].preAny) && !AMALGAM[d.name + "|" + p].amalgam)); }
  c.ritual = finalDisciplines(c).some(d => d.name === "Blood Sorcery") ? "Blood Walk" : "";
}
const clanChar = (clan, d1, d2, pred = { id: "alleycat", spec: 1, disc: "Celerity", alt: 0, split: [] }) => { const c = good(); c.clan = clan; c.discNames = [d1, d2]; c.predator = pred; fillPowers(c); return c; };

T("Neue Clans (Players Guide): alle sieben sind vollständig wählbar, mit Clan-Disziplinen und Kräften", () => {
  const neu = ["Banu Haqim", "Hecata", "Lasombra", "Ministry", "Ravnos", "Salubri", "Tzimisce"];
  for (const k of neu) {
    assert.ok(CLANS[k], k); assert.equal(CLANS[k].src, "Players Guide"); assert.ok(CLANS[k].bane && CLANS[k].compulsion && CLANS[k].blurb, k);
    const [a, b] = CLANS[k].discs; const c = clanChar(k, a, b);
    assert.deepEqual(errs(c, 4), [], k + " Disziplinen"); assert.deepEqual(errs(c, 5), [], k + " Jäger"); assert.deepEqual(errs(c, 1), [], k + " Clan");
    assert.equal(buildSheet(c).clan, k);
    const fremd = Object.keys(DISCIPLINES).find(x => !CLANS[k].discs.includes(x) && x !== "Celerity"); const bad = clanChar(k, a, fremd); assert.match(errs(bad, 4).join("|"), new RegExp(fremd + " gehört nicht"));
  }
  assert.deepEqual(CLANS["Hecata"].discs, ["Auspex", "Fortitude", "Oblivion"]); assert.deepEqual(CLANS["Lasombra"].discs, ["Dominate", "Oblivion", "Potence"]);
});
T("Bane-Varianten gibt es für alle 14 Clans, die gewählte steht in den Notizen", () => {
  for (const k of Object.keys(CLANS)) assert.ok(CLAN_VARIANTS[k], k); assert.equal(Object.keys(CLAN_VARIANTS).length, 14);
  const c = good(); c.baneVariant = true; assert.match(buildSheet(c).sheet.notes, /Bane-Variante.*Stolen Blood/);
  const d = good(); assert.doesNotMatch(buildSheet(d).sheet.notes, /Bane-Variante/);
});
T("Oblivion: Kräfte, Zeremonie der Stufe 1 braucht die passende Kraft", () => {
  const c = clanChar("Hecata", "Oblivion", "Auspex"); c.powers.Oblivion = ["Ashes to Ashes", "Shadow Cast"]; c.ceremony = "The Gift of False Life";
  assert.deepEqual(errs(c, 4), []); assert.match(buildSheet(c).sheet.disc.find(d => d.name === "Oblivion").powers, /Ceremony: The Gift of False Life/);
  c.ceremony = "Summon Spirit"; assert.match(errs(c, 4).join("|"), /Summon Spirit setzt.*The Binding Fetter/);
  c.ceremony = "Erfunden"; assert.match(errs(c, 4).join("|"), /keine Zeremonie/);
  c.ceremony = ""; c.powers.Oblivion = ["The Binding Fetter", "Shadow Cast"]; assert.ok(validate(c).problems.some(p => p.level === "warn" && /Zeremonie/.test(p.text)));
});
T("Amalgam-Kräfte brauchen die zweite Disziplin und ihre Voraussetzungen", () => {
  // Tzimisce: Vicissitude (Protean 2) braucht Dominate 2
  const ok = clanChar("Tzimisce", "Dominate", "Protean", { id: "trapdoor", spec: 0, disc: "Protean", alt: 0, alt2: 0, split: [] }); ok.powers.Protean = ["Eyes of the Beast", "Vicissitude"]; ok.powers.Obfuscate = undefined;
  assert.deepEqual(errs(ok, 4).concat(errs(ok, 5)), [], "Dominate 2 und Protean 2");
  const bad = clanChar("Tzimisce", "Protean", "Dominate", { id: "trapdoor", spec: 0, disc: "Protean", alt: 0, alt2: 0, split: [] }); bad.powers.Protean = ["Eyes of the Beast", "Vicissitude", "Shapechange"];
  assert.match(errs(bad, 4).concat(errs(bad, 5)).join("|"), /Vicissitude ist eine Amalgam-Kraft und braucht Dominate 2/);
  // Fleshcrafting braucht Vicissitude
  const fl = clanChar("Tzimisce", "Protean", "Dominate", { id: "trapdoor", spec: 0, disc: "Protean", alt: 0, alt2: 0, split: [] }); fl.powers.Protean = ["Eyes of the Beast", "Feral Weapons", "Fleshcrafting"];
  assert.match(errs(fl, 4).concat(errs(fl, 5)).join("|"), /Fleshcrafting.*Dominate 2|Vicissitude/);
  // Lasombra: Arms of Ahriman (Oblivion 2) braucht Potence 2
  const la = clanChar("Lasombra", "Oblivion", "Potence"); la.powers.Oblivion = ["Ashes to Ashes", "Arms of Ahriman"];
  assert.match(errs(la, 4).concat(errs(la, 5)).join("|"), /Arms of Ahriman ist eine Amalgam-Kraft und braucht Potence 2/);
  la.predator = { id: "alleycat", spec: 1, disc: "Potence", alt: 0, split: [] }; la.powers.Potence = ["Lethal Body", "Prowess"];
  assert.deepEqual(errs(la, 4).concat(errs(la, 5)), [], "Potence 2 durch Jäger-Punkt");
  // Messenger's Command: Animal Messenger plus Compel oder Mesmerize
  const an = clanChar("Gangrel", "Animalism", "Fortitude", { id: "farmer", spec: 0, disc: "Animalism", alt: 0, split: [] }); an.powers.Animalism = ["Bond Famulus", "Animal Messenger", "Messenger's Command"];
  assert.match(errs(an, 4).concat(errs(an, 5)).join("|"), /Animal Messenger ist eine Amalgam-Kraft und braucht Auspex 1|Messenger's Command ist eine Amalgam/);
});
T("Sabbat-Jäger-Typen: nur Sabbat, fester Disziplin-Punkt, Humanity, Blood Potency und Nachteile", () => {
  const c = good(); c.predator = { id: "reclaimer", spec: 0, disc: "Potence", alt: 0, alt2: 0, split: [] }; fillPowers(c);
  assert.match(errs(c, 5).join("|"), /nur für Sabbat/); c.sect = "Sabbat";
  assert.deepEqual(errs(c, 5).concat(errs(c, 4)), []);
  assert.deepEqual(finalDisciplines(c).map(d => d.name + d.lvl), ["Blood Sorcery3", "Auspex1", "Potence1"], "Reclaimer: fest Blood Sorcery, dazu Potence");
  const s = buildSheet(c).sheet; assert.equal(s.humanity, 5); assert.equal(s.bp, 2);
  const m = predatorMerits(c).map(x => x.name + x.dots); assert.ok(m.includes("Feeding Flaw: Methuselah's Thirst1")); assert.ok(m.some(x => /^Sweet Tooth.*2$/.test(x)));
  c.predator.alt = 1; assert.ok(predatorMerits(c).some(x => /Stigmata/.test(x.name)));
  const sab = PREDATORS.filter(p => p.sabbat); assert.equal(sab.length, 8);
  for (const p of sab) { assert.ok(p.fixed && DISCIPLINES[p.fixed], p.name); assert.equal(p.discs.length, 2, p.name); assert.ok(p.discs.every(d => d !== p.fixed), p.name); }
});
T("Predator-Typen des Players Guide: Trapdoor hat zwei Wahlgruppen, Grim Reaper Allies oder Influence", () => {
  assert.equal(PREDATORS.length, 24);
  const c = clanChar("Nosferatu", "Obfuscate", "Potence", { id: "trapdoor", spec: 0, disc: "Protean", alt: 1, alt2: 1, split: [] });
  assert.deepEqual(predatorMerits(c).map(x => x.name + x.dots), ["Haven1", "Herd1", "Haven Flaw: Haunted1"]);
  const g = clanChar("Hecata", "Oblivion", "Auspex", { id: "grimreaper", spec: 0, disc: "Oblivion", alt: 1, split: [] }); assert.equal(buildSheet(g).sheet.humanity, 8);
  assert.ok(predatorMerits(g).some(x => x.name === "Influence (Medizin)")); g.predator.alt = 0; assert.ok(predatorMerits(g).some(x => x.name === "Allies (Medizin)"));
  const e = clanChar("Brujah", "Potence", "Presence", { id: "extortionist", spec: 0, disc: "Potence", alt: 0, split: [2, 1] }); e.predator.split = [2]; assert.deepEqual(predatorMerits(e).map(x => x.name + x.dots).slice(1, 3), ["Contacts2", "Resources1"]);
  const m = clanChar("Ventrue", "Dominate", "Presence", { id: "montero", spec: 0, disc: "Dominate", alt: 0, split: [] }); assert.equal(buildSheet(m).sheet.humanity, 6);
  const bq = good(); bq.clan = "Banu Haqim"; bq.discNames = ["Celerity", "Obfuscate"]; bq.predator = { id: "bagger", spec: 0, disc: "Blood Sorcery", alt: 0, split: [] }; fillPowers(bq); assert.deepEqual(errs(bq, 5), [], "Banu Haqim darf mit Bagger Blood Sorcery wählen");
});
T("Paths of Enlightenment (Sabbat): Pfad braucht eine Pfad-Conviction und die Sabbat", () => {
  const c = good(); c.path = "Path of Caine"; assert.match(errs(c, 6).join("|"), /nur in der Sabbat/);
  c.sect = "Sabbat"; assert.match(errs(c, 6).join("|"), /mindestens eine Conviction zum Pfad/);
  c.convictions[0].path = true; assert.deepEqual(errs(c, 6), []); assert.match(buildSheet(c).sheet.touchstones, /Path Conviction/); assert.match(buildSheet(c).sheet.notes, /Path of Caine/);
  c.path = ""; assert.match(errs(c, 6).join("|"), /braucht einen gewählten Path/); assert.equal(PATHS.length, 5);
});
T("Vorteile aus Players Guide: Caitiff-Vorteile nur für Caitiff, Ritae nur Sabbat, Ravnos ohne No Haven", () => {
  const c = good(); c.adv = [{ kind: "Vorteil", name: "Favored Blood", dots: 4 }]; assert.match(errs(c, 7).join("|"), /Favored Blood: nur Caitiff/);
  const k = good(); k.clan = "Caitiff"; k.discNames = ["Potence", "Obfuscate"]; k.adv = [{ kind: "Vorteil", name: "Mark of Caine", dots: 2 }, { kind: "Nachteil", name: "Debt Peon", dots: 2 }, { kind: "Hintergrund", name: "Resources", dots: 5 }]; assert.deepEqual(errs(k, 7), []);
  const r = good(); r.adv = [{ kind: "Hintergrund", name: "Ritae", dots: 1 }]; assert.match(errs(r, 7).join("|"), /Ritae: nur Sabbat/); r.sect = "Sabbat"; assert.deepEqual(errs(r, 7), []);
  const v = clanChar("Ravnos", "Animalism", "Presence"); v.adv = [{ kind: "Nachteil", name: "No Haven", dots: 1 }]; assert.match(errs(v, 7).join("|"), /Ravnos können No Haven/);
  const t = good(); t.adv = [{ kind: "Vorteil", name: "Tempered Will", dots: 3 }]; t.discNames = ["Blood Sorcery", "Dominate"]; assert.match(errs(t, 7).join("|"), /Tempered Will: keine Punkte in Dominate/);
  const z = good(); z.adv = [{ kind: "Vorteil", name: "Zeroed", dots: 1 }]; assert.match(errs(z, 7).join("|"), /Zeroed setzt Mask 2/); z.adv.push({ kind: "Hintergrund", name: "Mask", dots: 2 }); assert.deepEqual(errs(z, 7).filter(x => /Zeroed/.test(x)), []);
  const m = good(); m.adv = [{ kind: "Hintergrund", name: "Mask", dots: 3 }]; assert.match(errs(m, 7).join("|"), /Mask: 1 bis 2 Punkte/);
  const n = good(); n.era = "ancilla"; n.gen = "10"; n.adv = [{ kind: "Vorteil", name: "Nuit Mode", dots: 2 }]; assert.match(errs(n, 7).join("|"), /Nuit Mode gibt es nur bis Blood Potency 1/);
  const tc = good(); tc.adv = [{ kind: "Nachteil", name: "Twice-Cursed", dots: 2 }]; assert.deepEqual(errs(tc, 7), []); tc.clan = "Caitiff"; tc.discNames = ["Potence", "Obfuscate"]; assert.match(errs(tc, 7).join("|"), /Twice-Cursed braucht/);
});
T("Loresheets: Auswahl aus dem Katalog, höchstens eine pro Charakter", () => {
  assert.equal(new Set(LORESHEETS.map(x => x[0])).size, LORESHEETS.length, "Namen eindeutig");
  const ls = ADVANTAGES.filter(a => a.group === "Loresheet"); assert.equal(ls.length, LORESHEETS.length);
  const c = good(); c.adv = [{ kind: "Vorteil", name: "Loresheet: The Bahari", dots: 2 }]; assert.deepEqual(errs(c, 7), []);
  c.adv.push({ kind: "Vorteil", name: "Loresheet: Golconda", dots: 1 }); assert.match(errs(c, 7).join("|"), /nur eine Loresheet/);
});
T("Thin-Blood: Alchemist braucht eine Formel, Discipline Affinity eine Disziplin und Kraft; neue Vorteile und Nachteile", () => {
  const t = defaultCreation(); Object.assign(t, { name: "Dünn", concept: "x", clan: THIN(), era: "childe", gen: "14" });
  t.adv = [{ kind: "Vorteil", name: "Thin-blood Alchemist", dots: 0, tb: true }, { kind: "Nachteil", name: "Sun-Faded", dots: 0, tb: true }];
  assert.match(errs(t, 7).join("|"), /Formel der Stufe 1/); t.formula = "Haze"; assert.deepEqual(errs(t, 7), []);
  assert.deepEqual(finalDisciplines(t).map(d => d.name + d.lvl), ["Thin-Blood Alchemy1"]); assert.match(buildSheet(t).sheet.disc[0].powers, /Formula: Haze/);
  t.adv = [{ kind: "Vorteil", name: "Discipline Affinity", dots: 0, tb: true }, { kind: "Nachteil", name: "Mortal Frailty", dots: 0, tb: true }];
  assert.match(errs(t, 7).join("|"), /Discipline Affinity bringt einen Punkt/); t.thinDisc = "Celerity"; assert.match(errs(t, 7).join("|"), /Celerity: Kraft für Stufe 1 fehlt/);
  t.powers = { Celerity: ["Rapid Reflexes"] }; assert.deepEqual(errs(t, 7), []); assert.equal(buildSheet(t).sheet.disc[0].name, "Celerity");
  for (const n of ["Abhorrent Blood", "Faith-Proof", "Low Appetite", "Lucid Dreamer", "Mortality's Mien", "Swift Feeder"]) assert.ok(THIN_MERITS.includes(n), n);
  for (const n of ["Heliophobia", "Night Terrors", "Plague Bearer", "Sloppy Drinker", "Sun-Faded", "Supernatural Tell", "Twilight Presence", "Unending Hunger"]) assert.ok(THIN_FLAWS.includes(n), n);
});
T("Regeldaten (Ergänzungsbände): Amalgam-, Zeremonie- und Formel-Verweise sind gültig", () => {
  for (const [k, a] of Object.entries(AMALGAM)) {
    const [d, p] = k.split("|"); const lvl = DISCIPLINES[d].findIndex(l => l.includes(p)) + 1; assert.ok(lvl >= 1, k);
    if (a.amalgam) { assert.ok(DISCIPLINES[a.amalgam[0]] && a.amalgam[0] !== d, k); assert.ok(a.amalgam[1] >= 1 && a.amalgam[1] <= 3, k); }
    for (const pre of a.pre || []) assert.ok(DISCIPLINES[d].flat().includes(pre), k + " pre " + pre);
    if (a.preAny) for (const q of a.preAny[1]) assert.ok(DISCIPLINES[a.preAny[0]].flat().includes(q), k + " preAny " + q);
  }
  for (const x of CEREMONIES_L1) assert.ok(DISCIPLINES.Oblivion[0].includes(x.pre), x.name);
  assert.equal(FORMULAE_L1.length, 10); assert.equal(RITUALS_L1.length, 8); assert.deepEqual(DISCIPLINES.Oblivion.map(l => l.length), [4, 5, 5]);
  for (const p of PREDATORS) { for (const d of p.discs) assert.ok(DISCIPLINES[d], p.name); for (const [sk] of p.specs) assert.ok(SKILL_LIST.includes(sk), p.name + " " + sk); if (p.only) for (const v of Object.values(p.only)) assert.ok(Array.isArray(v), p.name); }
  for (const a of ADVANTAGES) assert.ok(a.dots[0] >= 1 && a.dots[1] <= 5 && a.dots[0] <= a.dots[1], a.name);
});

T("Sofortprüfung Attribute: zweites 4 und viertes 3 werden blockiert, 1 ist immer frei", () => {
  const c = good();
  assert.match(checkAttrChange(c.attr, "Dexterity", 4), /Nur ein Attribut darf 4 Punkte haben.*Strength/);
  assert.equal(checkAttrChange(c.attr, "Strength", 4), "", "eigener Wert zählt nicht");
  assert.match(checkAttrChange(c.attr, "Manipulation", 3), /Höchstens 3 Attribute dürfen 3 Punkte/);
  assert.equal(checkAttrChange(c.attr, "Manipulation", 1), ""); assert.match(checkAttrChange(c.attr, "Manipulation", 5), /zwischen 1 und 4/);
  assert.equal(checkAttrChange(defaultCreation().attr, "Strength", 4), "");
});
T("Sofortprüfung Fertigkeiten: Verteilung begrenzt Anzahl und Stufen", () => {
  const c = good(); c.skillDist = "jack";
  assert.match(checkSkillChange(c, "Stealth", 4), /keine Fertigkeit mit 4 Punkten/);
  assert.match(checkSkillChange(c, "Stealth", 3), /nur eine Fertigkeit 3 Punkte/);
  assert.equal(checkSkillChange(c, "Stealth", 0), "");
  c.skillDist = "balanced"; assert.equal(checkSkillChange(c, "Medicine", 3), ""); assert.match(checkSkillChange(c, "Stealth", 3), /höchstens 3 Fertigkeiten/);
});
T("Sofortprüfung Vorteile: Budget 7 und 2 wird beim Hinzufügen blockiert", () => {
  const c = good();
  assert.match(checkAdvAdd(c, { kind: "Hintergrund", name: "Haven", dots: 3 }), /höchstens 7 Punkte, mit „Haven“ wären es 10/);
  c.adv = []; assert.equal(checkAdvAdd(c, { kind: "Hintergrund", name: "Haven", dots: 2 }), "");
  assert.match(checkAdvAdd(c, { kind: "Nachteil", name: "Enemy", dots: 3 }), /höchstens 2 Punkte/);
});
T("Path of Enlightenment: nur ST sieht ihn, solange PATH_FOR_PLAYERS aus ist", () => { assert.equal(pathVisible(true), true); assert.equal(pathVisible(false), false); });

console.log("\n" + n + " Fälle bestanden");
