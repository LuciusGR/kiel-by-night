// Änderungsprotokoll des Bogens (web/src/sheet_history.ts). Aufruf: node tests/sheet_history_test.mjs
import assert from "node:assert/strict";
import { sheetDiff, addHistory } from "../web/src/sheet_history.ts";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const base = { attr: { Dexterity: 2, Wits: 1 }, skills: { Brawl: { v: 1, spec: "" } }, disc: [{ name: "Auspex", lvl: 1 }], merits: [{ name: "Ressourcen", kind: "Hintergrund", dots: 1 }], humanity: 7, hunger: 1, xpTotal: 10, xpSpent: 0, notes: "a" };
const clone = x => JSON.parse(JSON.stringify(x));
T("Steigerbare Werte erscheinen als Zeilen, Hunger und Texte nicht", () => {
  const b = clone(base); b.attr.Dexterity = 3; b.skills.Brawl = { v: 2, spec: "Kneipe" }; b.disc[0].lvl = 2; b.disc.push({ name: "Dominate", lvl: 1 }); b.merits = []; b.humanity = 6; b.hunger = 4; b.notes = "b"; b.xpSpent = 8;
  assert.deepEqual(sheetDiff(base, b), ["Dexterity 2 → 3", "Brawl 1 → 2", "Brawl: Spezialisierung „Kneipe“", "Auspex 1 → 2", "Dominate neu (1)", "Hintergrund Ressourcen entfernt", "Humanity 7 → 6", "XP ausgegeben 0 → 8"]);
});
T("Gleicher Bogen ergibt nichts, leere Namen zählen nicht", () => {
  assert.deepEqual(sheetDiff(base, clone(base)), []);
  const b = clone(base); b.disc.push({ name: "", lvl: 1 }); assert.deepEqual(sheetDiff(base, b), []);
});
T("Neuer Eintrag, oder Zusammenfassen bei gleicher Person binnen 15 Minuten", () => {
  let h = addHistory([], ["Dexterity 2 → 3"], "u1", "2026-12-18T10:00:00Z");
  h = addHistory(h, ["Dexterity 3 → 4", "Auspex 1 → 2"], "u1", "2026-12-18T10:05:00Z");
  assert.deepEqual(h, [{ d: "2026-12-18T10:05:00Z", by: "u1", ch: ["Dexterity 2 → 4", "Auspex 1 → 2"] }]);
  h = addHistory(h, ["Auspex 2 → 1"], "u1", "2026-12-18T10:06:00Z"); assert.deepEqual(h[0].ch, ["Dexterity 2 → 4"], "zurückgenommen = gestrichen");
  h = addHistory(h, ["Wits 1 → 2"], "st", "2026-12-18T10:07:00Z"); assert.equal(h.length, 2, "andere Person: neuer Eintrag");
  h = addHistory(h, ["Wits 2 → 3"], "st", "2026-12-18T11:00:00Z"); assert.equal(h.length, 3, "später: neuer Eintrag");
});
T("Leere Änderung ändert nichts, ganz zurückgenommen entfernt den Eintrag, Obergrenze", () => {
  assert.deepEqual(addHistory(null, [], "u1"), []);
  let h = addHistory([], ["Wits 1 → 2"], "u1", "2026-12-18T10:00:00Z"); h = addHistory(h, ["Wits 2 → 1"], "u1", "2026-12-18T10:01:00Z"); assert.deepEqual(h, []);
  h = []; for (let i = 0; i < 5; i++) h = addHistory(h, ["x" + i], "u" + i, "2026-12-18T10:00:00Z", 3); assert.deepEqual(h.map(e => e.ch[0]), ["x2", "x3", "x4"]);
});
console.log(n + " Tests bestanden");
