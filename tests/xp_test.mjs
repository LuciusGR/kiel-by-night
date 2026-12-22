// XP-Abbuchung am Bogen (web/src/xp_logic.js). Aufruf: node tests/xp_test.mjs
import assert from "node:assert/strict";
import { baseOf, pending, canBook, book, revert, blockReason, discMult, xpFree } from "../web/src/xp_logic.js";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const sheet = () => { const s = { attr: { Strength: 2, Resolve: 2 }, skills: { Brawl: { v: 1, spec: "" } }, disc: [{ name: "Potence", lvl: 1, powers: "" }], merits: [{ name: "Ressourcen", kind: "Vorteil", dots: 1 }, { name: "Verfolgt", kind: "Nachteil", dots: 2 }], bp: 1, xpTotal: 30, xpSpent: 0, xplog: [] }; s.xpBase = baseOf(s); return s; };

T("Attribut: neue Stufe x 5, Stufen nacheinander (V5 S. 151)", () => {
  const s = sheet(); s.attr.Resolve = 4; assert.equal(pending(s, "Brujah").total, 15 + 20);
});
T("Skill x 3, Specialty 3, Merit 3 je Punkt, Blood Potency x 10", () => {
  const s = sheet(); s.skills.Brawl.v = 2; s.skills.Brawl.spec = "Ringen"; s.merits[0].dots = 3; s.bp = 2;
  const p = pending(s, "Brujah"); assert.equal(p.total, 6 + 3 + 6 + 20); assert.equal(p.items.length, 4);
});
T("Disziplin: Clan x 5, andere x 7, Caitiff x 6, Thin-Blood-Alchemie x 5", () => {
  assert.equal(discMult("Brujah", "Celerity"), 5); assert.equal(discMult("Brujah", "Auspex"), 7);
  assert.equal(discMult("Caitiff", "Auspex"), 6); assert.equal(discMult("Thin-Blood", "Thin-Blood Alchemy"), 5);
  const s = sheet(); s.disc[0].lvl = 3; assert.equal(pending(s, "Brujah").total, 2 * 5 + 3 * 5);
  s.disc.push({ name: "Auspex", lvl: 1 }); assert.equal(pending(s, "Brujah").total, 25 + 7);
});
T("Nachteile kosten nichts und erstatten nichts", () => {
  const s = sheet(); s.merits[1].dots = 4; s.merits.push({ name: "Neuer Makel", kind: "Nachteil", dots: 2 }); assert.equal(pending(s, "Brujah").total, 0);
});
T("Unter die Bezugslinie senken ist ein Problem, keine Gutschrift", () => {
  const s = sheet(); s.attr.Strength = 1; s.disc = []; const p = pending(s, "Brujah");
  assert.equal(p.total, 0); assert.equal(p.problems.length, 2); assert.equal(canBook(s, p), false);
  assert.match(blockReason(s, "Brujah"), /Senken/);
});
T("Nie ins Negative: Summe über XP frei ist gesperrt", () => {
  const s = sheet(); s.xpTotal = 10; s.attr.Strength = 3; const p = pending(s, "Brujah");
  assert.equal(p.total, 15); assert.equal(canBook(s, p), false); assert.match(blockReason(s, "Brujah"), /Nicht genug XP/);
  s.xpTotal = 15; assert.equal(canBook(s, pending(s, "Brujah")), true);
});
T("Übernehmen bucht ab, schreibt den Verlauf und setzt die Linie neu", () => {
  const s = sheet(); s.attr.Strength = 3; s.merits[0].dots = 2;
  assert.equal(book(s, pending(s, "Brujah"), "2026-12-21"), true);
  assert.equal(s.xpSpent, 18); assert.equal(xpFree(s), 12);
  assert.deepEqual(s.xplog[0].n, -18); assert.match(s.xplog[0].t, /Strength 2 → 3/);
  assert.equal(pending(s, "Brujah").total, 0);
});
T("Verwerfen stellt den gebuchten Stand wieder her", () => {
  const s = sheet(); s.attr.Strength = 4; s.skills.Brawl.spec = "x"; s.disc.push({ name: "Auspex", lvl: 2 }); s.merits.push({ name: "Allies", kind: "Hintergrund", dots: 2 }); s.merits[0].dots = 3; s.bp = 3;
  revert(s); const p = pending(s, "Brujah");
  assert.equal(p.total, 0); assert.equal(s.attr.Strength, 2); assert.equal(s.disc.length, 1); assert.equal(s.merits.length, 2); assert.equal(s.merits[0].dots, 1); assert.equal(s.bp, 1);
});
console.log(n + " Tests bestanden");
