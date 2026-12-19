// Symbole und Einblendung der Würfelanimation (web/js/dice_anim.js). Aufruf: node tests/dice_anim_test.mjs
import assert from "node:assert/strict";
import { symbolFor, bannerFor, rollAnimation } from "../web/js/dice_anim.js";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };

T("Symbole: normal leer, Ankh, Krit; Hunger: Bestie, Ankh, Messy", () => {
  for (const v of [1, 2, 3, 4, 5]) assert.equal(symbolFor("normal", v), "blank");
  for (const v of [6, 7, 8, 9]) assert.equal(symbolFor("normal", v), "ankh");
  assert.equal(symbolFor("normal", 10), "crit");
  assert.equal(symbolFor("hunger", 1), "beast");
  for (const v of [2, 3, 4, 5]) assert.equal(symbolFor("hunger", v), "blank");
  for (const v of [6, 9]) assert.equal(symbolFor("hunger", v), "ankh");
  assert.equal(symbolFor("hunger", 10), "messy");
});
T("Einblendung folgt dem tatsächlichen Wurf", () => {
  assert.deepEqual(bannerFor({ normal: [7, 2], hunger: [3] }), { text: "Erfolg", tone: "win" });
  assert.deepEqual(bannerFor({ normal: [2, 3], hunger: [4] }), { text: "Totaler Fehlschlag", tone: "fail" });
  assert.deepEqual(bannerFor({ normal: [10], hunger: [2, 10] }), { text: "Messy Critical", tone: "messy" });
  assert.deepEqual(bannerFor({ normal: [10, 10], hunger: [4] }), { text: "Kritischer Erfolg", tone: "crit" });
  assert.deepEqual(bannerFor({ normal: [2], hunger: [1] }), { text: "Bestialischer Fehlschlag", tone: "bestial" });
  assert.deepEqual(bannerFor({ normal: [7], hunger: [] }, 2), { text: "Fehlschlag", tone: "fail" });
  assert.deepEqual(bannerFor({ normal: [], hunger: [6] }, 0, "rouse"), { text: "Rouse bestanden", tone: "win" });
  assert.deepEqual(bannerFor({ normal: [], hunger: [5] }, 0, "rouse"), { text: "Rouse misslungen", tone: "fail" });
});
T("ohne Browser passiert nichts", () => { rollAnimation({ normal: [7], hunger: [] }); });
console.log(`\nDICE-ANIM total=${n} pass=${n} fail=0`);
