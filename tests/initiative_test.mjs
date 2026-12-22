// Initiative-Reihenfolge (web/src/initiative_logic.ts). Aufruf: node tests/initiative_test.mjs
import assert from "node:assert/strict";
import { initValue, order, active, finish, pass, nextRound, add } from "../web/src/initiative_logic.ts";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const E = (id, o) => ({ id, name: id, sc: false, vamp: false, comp: 2, aw: 2, tie: 0, acted: false, pass: 0, ...o });
const ids = l => order(l).map(x => x.id);
T("Wert = Composure + Awareness, höchster zuerst", () => {
  assert.equal(initValue({ comp: 3, aw: 2 }), 5);
  assert.deepEqual(ids([E("a", { comp: 1, aw: 1 }), E("b", { comp: 3, aw: 3 }), E("c", { comp: 2, aw: 2 })]), ["b", "c", "a"]);
});
T("Gleichstand: SC vor SPC, Vampir vor Sterblichem, höhere Composure, dann Würfel", () => {
  assert.deepEqual(ids([E("spc", {}), E("sc", { sc: true })]), ["sc", "spc"]);
  assert.deepEqual(ids([E("mensch", {}), E("vamp", { vamp: true })]), ["vamp", "mensch"]);
  assert.deepEqual(ids([E("lowc", { comp: 1, aw: 3 }), E("highc", { comp: 3, aw: 1 })]), ["highc", "lowc"]);
  assert.deepEqual(ids([E("x", { tie: 0.2 }), E("y", { tie: 0.9 })]), ["y", "x"]);
  assert.deepEqual(ids([E("v-spc", { vamp: true }), E("m-sc", { sc: true })]), ["m-sc", "v-spc"], "SC-Stellung geht vor Vampir");
});
T("Wer dran ist, Fertig, Rundenende", () => {
  const l = [E("a", { comp: 3, aw: 3 }), E("b", {})];
  assert.equal(active(l), "a"); finish(l, "a"); assert.equal(active(l), "b"); finish(l, "b"); assert.equal(active(l), null);
});
T("Passen rückt ans Ende, spätere Passer vor früheren, Gehandelte können nicht passen", () => {
  const l = [E("a", { comp: 3, aw: 3 }), E("b", { comp: 2, aw: 3 }), E("c", { comp: 1, aw: 1 })];
  pass(l, "a"); assert.deepEqual(ids(l), ["b", "c", "a"]); assert.equal(active(l), "b");
  pass(l, "b"); assert.deepEqual(ids(l), ["c", "b", "a"], "b passte später und steht vor a");
  finish(l, "c"); pass(l, "c"); assert.equal(l.find(x => x.id === "c").pass, 0, "c hat schon gehandelt");
});
T("Neue Runde setzt Gehandelt und Passen zurück", () => {
  const l = [E("a", {}), E("b", { comp: 3 })]; pass(l, "a"); finish(l, "b"); nextRound(l);
  assert.deepEqual(l.map(x => [x.acted, x.pass]), [[false, 0], [false, 0]]);
});
T("Hinzufügen prüft Name, Wertebereich und Doppelte", () => {
  const l = []; assert.match(add(l, { name: " ", comp: 2, aw: 2 }).error, /Namen/); assert.match(add(l, { name: "A", comp: 11, aw: 2 }).error, /0 bis 10/);
  assert.ok(add(l, { name: "Ghul", comp: 2, aw: 1 }).list); assert.match(add(l, { name: "ghul", comp: 2, aw: 1 }).error, /schon/); assert.equal(l.length, 1);
});
console.log(n + " Tests bestanden");
