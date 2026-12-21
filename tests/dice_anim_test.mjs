// Symbole und Einblendung der Würfelanimation (web/js/dice_anim.js). Aufruf: node tests/dice_anim_test.mjs
import assert from "node:assert/strict";
import { symbolFor, symbolSvg, dieCaption, bannerFor, detailFor, rollAnimation } from "../web/js/dice_anim.js";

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
T("Protokoll: Symbol-Zeichnung und Beschriftung je Würfel", () => {
  assert.equal(symbolSvg("blank"), "");
  for (const k of ["ankh", "crit", "messy", "beast"]) assert.match(symbolSvg(k), /^<svg .*<\/svg>$/);
  assert.notEqual(symbolSvg("ankh"), symbolSvg("crit"), "Kritisch hat Sterne");
  assert.equal(dieCaption("normal", 3), "Normaler Würfel: Fehlschlag (leer)");
  assert.equal(dieCaption("normal", 7), "Normaler Würfel: Erfolg (Ankh)");
  assert.match(dieCaption("normal", 10), /^Normaler Würfel: Kritischer Erfolg/);
  assert.match(dieCaption("hunger", 1), /Totenschädel/); assert.match(symbolSvg("beast"), /M12 1\.5C6\.5/, "Totenschädel mit Vampirzähnen"); assert.match(symbolSvg("beast"), /M6\.9 17h1\.8l-\.9 5\.9Z/, "Reißzähne");
  assert.match(dieCaption("hunger", 10), /^Hunger-Würfel: Kritischer Erfolg/);
});
T("Einblendung folgt dem tatsächlichen Wurf", () => {
  assert.deepEqual(bannerFor({ normal: [7, 2], hunger: [3] }), { text: "1 Erfolg", tone: "win" }, "ohne Schwierigkeit nur die Zahl der Erfolge");
  assert.deepEqual(bannerFor({ normal: [7, 8], hunger: [3] }, 1), { text: "Erfolg", tone: "win" });
  assert.deepEqual(bannerFor({ normal: [2, 3], hunger: [4] }), { text: "Keine Erfolge", tone: "fail" });
  assert.deepEqual(bannerFor({ normal: [2, 3], hunger: [4] }, 2), { text: "Totaler Fehlschlag", tone: "fail" });
  assert.deepEqual(bannerFor({ normal: [10], hunger: [2, 10] }), { text: "Messy Critical", tone: "messy" });
  assert.deepEqual(bannerFor({ normal: [10, 10], hunger: [4] }), { text: "Kritischer Erfolg", tone: "crit" });
  assert.deepEqual(bannerFor({ normal: [2], hunger: [1] }), { text: "Bestialischer Fehlschlag", tone: "bestial" });
  assert.deepEqual(bannerFor({ normal: [7], hunger: [] }, 2), { text: "Fehlschlag", tone: "fail" });
  assert.deepEqual(bannerFor({ normal: [], hunger: [6] }, 0, "rouse"), { text: "Rouse bestanden", tone: "win" });
  assert.deepEqual(bannerFor({ normal: [], hunger: [5] }, 0, "rouse"), { text: "Rouse misslungen", tone: "fail" });
});
T("Zusatzzeile: Erfolge, Schwierigkeit und Differenz wie im Protokoll", () => {
  assert.equal(detailFor({ normal: [7, 8, 2], hunger: [6] }, 2), "3 Erfolge gegen Schwierigkeit 2 (Differenz +1)");
  assert.equal(detailFor({ normal: [7, 2], hunger: [3] }, 3), "1 Erfolg gegen Schwierigkeit 3 (Differenz -2)");
  assert.equal(detailFor({ normal: [7, 2], hunger: [3] }), "", "ohne Schwierigkeit steht die Zahl schon im Urteil");
  assert.equal(detailFor({ normal: [2], hunger: [1] }), "0 Erfolge", "Bestial nennt die Erfolge nicht selbst");
  assert.equal(detailFor({ normal: [], hunger: [9] }, 0, "rouse"), "");
});
T("ohne Browser passiert nichts", () => { rollAnimation({ normal: [7], hunger: [] }); });
import { FACES, FACE_VALUE, faceIndex, faceUpQuat, qmat, mvec, qrand, qstep, slerp, qnorm, dot, sub } from "../web/js/dice_geo.js";
T("D10-Geometrie: zehn ebene Flächen, Normalen zeigen nach außen", () => {
  assert.equal(FACES.length, 10);
  for (const f of FACES) { assert.ok(dot(f.n, f.c) > 0); for (const p of f.verts) assert.ok(Math.abs(dot(sub(p, f.c), f.n)) < 1e-9, "eben"); }
});
T("Zahlen wie auf einem echten D10: gegenüber Ziffernsumme 9 (0 = 10), ein Pol ungerade, der andere gerade, jeder Wert einmal", () => {
  assert.deepEqual([...FACE_VALUE].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(FACE_VALUE.slice(0, 5).every(v => v % 2 === 1) && FACE_VALUE.slice(5).every(v => v % 2 === 0));
  for (let i = 0; i < 10; i++) { const o = FACES.findIndex((g, j) => j !== i && dot(g.n, FACES[i].n) < -0.7 && dot(g.c, FACES[i].c) < 0 && Math.abs(g.c[2] + FACES[i].c[2]) < 1e-9 && Math.hypot(g.c[0] + FACES[i].c[0], g.c[1] + FACES[i].c[1]) < 1e-9); assert.ok(o >= 0, "Gegenfläche " + i); assert.equal((FACE_VALUE[i] % 10) + (FACE_VALUE[o] % 10), 9); }
});
T("Endlage: Fläche des Wurfwerts zeigt zum Betrachter, Spitze oben", () => {
  for (let v = 1; v <= 10; v++) { const m = qmat(faceUpQuat(v)), n = mvec(m, FACES[faceIndex(v)].n), u = mvec(m, FACES[faceIndex(v)].u);
    assert.ok(Math.abs(n[2] - 1) < 1e-9 && Math.abs(u[1] + 1) < 1e-9, "Wert " + v); }
});
T("Drehung: Quaternionen bleiben normiert, Überblendung trifft das Ziel", () => {
  let q = qrand(); for (let i = 0; i < 500; i++) q = qstep(q, [3, -2, 5], 0.016);
  assert.ok(Math.abs(Math.hypot(...q) - 1) < 1e-9);
  const a = qrand(), b = faceUpQuat(7), e = slerp(a, b, 1); assert.ok(Math.abs(Math.abs(a.reduce((s, x, i) => s + x * b[i], 0)) - Math.abs(e.reduce((s, x, i) => s + x * b[i], 0))) < 1 && Math.abs(Math.abs(e.reduce((s, x, i) => s + x * b[i], 0)) - 1) < 1e-9);
});
console.log(`\nDICE-ANIM total=${n} pass=${n} fail=0`);
