// Szenenkarten: Dateiformat kbn-scenes/1 und NPC-Abgleich (web/src/scenes_logic.ts). Aufruf: node tests/scenes_test.mjs
import assert from "node:assert/strict";
import { matchNpc, parseScenes } from "../web/src/scenes_logic.ts";
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const file = (szenen, more = {}) => JSON.stringify({ format: "kbn-scenes/1", szenen, ...more });

T("Gültige Datei: Felder getrimmt, Reihenfolge nach „reihenfolge“, NPCs als Text oder Objekt", () => {
  const { errors, data } = parseScenes(file([{ titel: " Zweite ", reihenfolge: 2 }, { titel: "Erste", reihenfolge: 1, ort: "Hafen", ausgaenge: ["a", " "], faeden: ["f"], npcs: ["Wache", { name: "Hexe", motivation: "will heim" }] }], { session: 7, chronik: " Kiel " }));
  assert.deepEqual(errors, []); assert.equal(data.session, 7); assert.equal(data.chronicle, "Kiel"); assert.deepEqual(data.scenes.map(s => s.title), ["Erste", "Zweite"]);
  assert.deepEqual(data.scenes[0].npcs, [{ name: "Wache", motivation: "" }, { name: "Hexe", motivation: "will heim" }]); assert.deepEqual(data.scenes[0].outcomes, ["a"]);
});
T("Fehler: kein JSON, falsches Format, leere Liste, fehlender Titel, falsche Typen. Dann kommt nichts zurück", () => {
  assert.match(parseScenes("{").errors[0], /kein gültiges JSON/); assert.match(parseScenes("[]").errors[0], /JSON-Objekt/);
  assert.match(parseScenes(JSON.stringify({ format: "x", szenen: [{ titel: "a" }] })).errors[0], /Unbekanntes Format/); assert.match(parseScenes(file([])).errors[0], /mindestens einer Szene/);
  const bad = parseScenes(file([{ ort: 5, npcs: [{ motivation: "x" }], reihenfolge: 1.5 }])); assert.equal(bad.data, null); assert.equal(bad.errors.length, 4);
  assert.match(parseScenes(file([{ titel: "a" }], { session: 0 })).errors[0], /ganze Zahl ab 1/); assert.match(parseScenes(file(Array.from({ length: 101 }, () => ({ titel: "a" })))).errors[0], /Zu viele Szenen/);
});
T("NPC-Abgleich: Name oder Kurzname exakt, sonst nur ein eindeutiger Teiltreffer", () => {
  const figures = [{ id: "1", name: "Prinz Balthasar", label: "Balthasar" }, { id: "2", name: "Hexe vom Hafen", label: "Hexe" }, { id: "3", name: "Hafenmeister", label: "HM" }];
  assert.deepEqual(matchNpc(" balthasar ", figures), { id: "1", name: "Prinz Balthasar", exact: true }); assert.deepEqual(matchNpc("meister", figures), { id: "3", name: "Hafenmeister", exact: false });
  assert.equal(matchNpc("hafen", figures), null); assert.equal(matchNpc("", figures), null);
});
console.log(`SCENES total=${n}, pass=${n}, fail=0`);
