// Frenzy- und Remorse-Check (web/src/checks_logic.ts). Aufruf: node tests/checks_test.mjs
import assert from "node:assert/strict";
import { applyRemorse, frenzyBonus, frenzyOutcome, frenzyPool, remorseDice, wpCurrent, FRENZY_KINDS } from "../web/src/checks_logic.ts";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
T("Humanity ÷ 3 abgerundet (V5 S. 240)", () => { assert.deepEqual([10, 9, 8, 6, 5, 3, 2, 0].map(frenzyBonus), [3, 3, 2, 2, 1, 1, 0, 0]); });
T("Frenzy-Pool: aktuelle Willenskraft + Bonus, mindestens 1", () => {
  assert.equal(frenzyPool(5, 7), 7); assert.equal(frenzyPool(0, 2), 1); assert.equal(frenzyPool(3, 9), 6);
});
T("Aktuelle Willenskraft zieht oberflächlichen und schweren Schaden ab", () => {
  assert.equal(wpCurrent([2, 1, 0, 0, 0], 5), 3); assert.equal(wpCurrent([], 4), 4); assert.equal(wpCurrent([2, 2, 2], 3), 0);
});
T("Frenzy-Ausgang: Schwierigkeit, Kritisch, Raserei", () => {
  assert.equal(frenzyOutcome(2, false, 2).win, true); assert.equal(frenzyOutcome(1, false, 2).win, false); assert.equal(frenzyOutcome(0, false, 0).win, false);
  assert.match(frenzyOutcome(4, true, 3).text, /ohne eine Runde/); assert.match(frenzyOutcome(3, false, 3).text, /kostet eine Runde/);
});
T("Auslöser: Werte nach V5 S. 220", () => {
  const all = FRENZY_KINDS.flatMap(k => k.triggers); assert.equal(all.length, 14); assert.ok(all.every(t => t.diff >= 2 && t.diff <= 4));
});
T("Remorse: freie Kästchen, mindestens 1 (V5 S. 240)", () => {
  assert.equal(remorseDice(6, 2), 2); assert.equal(remorseDice(7, 0), 3); assert.equal(remorseDice(8, 4), 1); assert.equal(remorseDice(10, 0), 1);
});
T("Remorse-Folgen: Erfolg behält Humanity, sonst −1, Stains immer weg", () => {
  assert.deepEqual(applyRemorse(6, true), { humanity: 6, stains: 0 }); assert.deepEqual(applyRemorse(6, false), { humanity: 5, stains: 0 }); assert.deepEqual(applyRemorse(0, false), { humanity: 0, stains: 0 });
});
console.log(n + " Tests grün");
