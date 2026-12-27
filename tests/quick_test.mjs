// Schnellleiste am Bogen (web/src/quick_logic.ts). Aufruf: node tests/quick_test.mjs
import assert from "node:assert/strict";
import { canDamage, damage, heal, healAgg, canHeal, rouse, clampHunger, snapshot, restore, summary, counts, resilienceBonus, surgeBonus, SURGE_NACH_BLOOD_POTENCY } from "../web/src/quick_logic.ts";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };

T("Health: Resilience addiert die Fortitude-Punkte (V5), ohne die Kraft nicht", () => {
  assert.equal(resilienceBonus({ disc: [{ name: "Fortitude", lvl: 3, powers: "Resilience, Toughness" }] }), 3);
  assert.equal(resilienceBonus({ disc: [{ name: "Fortitude", lvl: 2, powers: "Unswayable Mind" }] }), 0);
  assert.equal(resilienceBonus({ disc: [{ name: "Potence", lvl: 2, powers: "Resilience" }] }), 0);
  assert.equal(resilienceBonus({ disc: [{ name: "Fortitude ", lvl: 1, powers: "Resilience" }] }), 1, "Leerzeichen und Schreibweise egal");
  assert.equal(resilienceBonus({ disc: [{ name: " fortitude", lvl: 2, powers: "RESILIENCE" }] }), 2);
  assert.equal(resilienceBonus({}), 0);
});
T("Oberflächlicher Schaden füllt das nächste leere Kästchen", () => {
  assert.deepEqual(damage([], 5, "sup").track, [1, 0, 0, 0, 0]);
  assert.deepEqual(damage([1, 0, 0], 3, "sup").track, [1, 1, 0]);
});
T("Schwerer Schaden steht links, Reihenfolge wie auf dem Papierbogen", () => {
  assert.deepEqual(damage([1, 1, 0, 0], 4, "agg").track, [2, 1, 1, 0]);
  assert.deepEqual(damage([0, 1, 0, 2], 4, "sup").track, [2, 1, 1, 0], "freie Klickfolge wird geordnet");
});
T("Voller Tracker: oberflächlich wird schwer (V5 S. 123 bis 130)", () => {
  assert.deepEqual(damage([1, 1, 1], 3, "sup").track, [2, 1, 1]);
  assert.deepEqual(damage([2, 1, 1], 3, "agg").track, [2, 2, 1]);
  const r = damage([2, 2, 1], 3, "sup"); assert.deepEqual(r.track, [2, 2, 2]); assert.equal(r.full, true);
  assert.deepEqual(damage([2, 2, 2], 3, "agg").track, [2, 2, 2], "mehr als voll geht nicht");
});
T("Heilen nimmt nur oberflächlichen Schaden", () => {
  assert.deepEqual(heal([2, 1, 1, 0], 4), [2, 1, 0, 0]);
  assert.deepEqual(heal([2, 2, 0], 3), [2, 2, 0]);
});
T("Länge folgt dem Maximum (Stamina oder Composure gesenkt)", () => {
  assert.deepEqual(counts([1, 1, 1, 1, 1], 3), { agg: 0, sup: 3, len: 3 });
  assert.equal(damage([0, 0], 0, "sup").full, true);
});
T("Rouse: 6+ hält Hunger, sonst +1", () => {
  assert.deepEqual(rouse(2, 6), { blocked: false, ok: true, hunger: 2 });
  assert.deepEqual(rouse(2, 5), { blocked: false, ok: false, hunger: 3 });
  assert.deepEqual(rouse(4, 1), { blocked: false, ok: false, hunger: 5 });
});
T("Rouse bei Hunger 5 gesperrt (V5 S. 211)", () => {
  assert.equal(rouse(5, 10).blocked, true); assert.equal(rouse(5, 10).hunger, 5);
  assert.equal(clampHunger(7), 5); assert.equal(clampHunger(-1), 0); assert.equal(clampHunger("x"), 0);
});
T("Rückgängig stellt Hunger, Health und Willpower wieder her, ohne geteilte Listen", () => {
  const s = { hunger: 1, health: [1, 0], wp: [0, 0, 0], notes: "x" };
  const snap = snapshot(s); s.hunger = 3; s.health[0] = 2; s.wp = [1, 1, 0];
  restore(s, snap); assert.deepEqual(s, { hunger: 1, health: [1, 0], wp: [0, 0, 0], notes: "x" });
  s.health[1] = 1; assert.deepEqual(snap.health, [1, 0]);
});
T("Kurztext zählt freie Kästchen", () => {
  assert.equal(summary({ hunger: 2, health: [2, 1], wp: [1] }, 7, 5), "Hunger 2 · Willpower 4/5 · Health 5/7");
});
T("Schaden ist gesperrt, sobald alle Kästchen schwer sind", () => {
  assert.equal(canDamage([2, 2, 1], 3), true); assert.equal(canDamage([2, 2, 2], 3), false); assert.equal(canDamage([], 0), false);
  assert.deepEqual(damage([2, 2, 2], 3, "sup").track, [2, 2, 2]);
});
T("Schweres Kästchen heilen: wird frei, oberflächliche bleiben; canHeal prüft beide Arten", () => {
  assert.deepEqual(healAgg([2, 2, 1, 0], 4), [2, 1, 0, 0]); assert.deepEqual(healAgg([1, 0], 2), [1, 0]);
  assert.equal(canHeal([2, 0], 2, "agg"), true); assert.equal(canHeal([2, 0], 2, "sup"), false); assert.equal(canHeal([1, 0], 2, "sup"), true); assert.equal(canHeal([], 3, "agg"), false);
});
T("Blood Surge: Bonus an einer Stelle (aktuell pauschal +1; Regelwert je BP nur mit Schalter)", () => {
  assert.equal(SURGE_NACH_BLOOD_POTENCY, false); assert.equal(surgeBonus(1), 1); assert.equal(surgeBonus(5), 1); assert.equal(surgeBonus(0), 1);
});
console.log(n + " Tests bestanden");
