// Fäden der Szenen (web/src/threads_logic.js). Aufruf: node tests/threads_test.mjs
import assert from "node:assert/strict";
import { threadKey, groupThreads, distance, similarPairs, canonicalize, renameInScenes } from "../web/src/threads_logic.js";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const scenes = [
  { id: "a", threads: ["Der Brief", "Die Ratten"] },
  { id: "b", threads: ["der brief.", "Alte Schuld"] },
  { id: "c", threads: ["Der „Brief“", "Die Raten"] },
  { id: "d", threads: ["Der Brief"] },
];
T("Schlüssel: Groß/Klein, Umlaute, Anführungszeichen, Satzzeichen, Leerraum", () => {
  assert.equal(threadKey(" Der  „Brief“. "), "der brief"); assert.equal(threadKey("Großer Ärger"), "grosser aerger"); assert.equal(threadKey(""), ""); assert.equal(threadKey(null), "");
});
T("Gruppen: eine je Schlüssel, Titel ist die häufigste Schreibweise", () => {
  const g = groupThreads(scenes), brief = g.find(x => x.key === "der brief");
  assert.equal(g.length, 4); assert.equal(brief.title, "Der Brief"); assert.deepEqual(brief.variants, ["Der Brief", "der brief.", "Der „Brief“"]); assert.deepEqual(brief.scenes.map(s => s.id), ["a", "b", "c", "d"]);
});
T("Eine Szene zählt je Faden nur einmal", () => {
  const g = groupThreads([{ id: "x", threads: ["A b c", "a B c"] }]); assert.equal(g[0].scenes.length, 1);
});
T("Abstand und ähnliche Fäden: Ziel ist der Faden mit mehr Szenen", () => {
  assert.equal(distance("ratten", "raten"), 1); assert.equal(distance("", "abc"), 3);
  const p = similarPairs(groupThreads(scenes)); assert.equal(p.length, 1); assert.equal(p[0].from.title, "Die Raten"); assert.equal(p[0].to.title, "Die Ratten");
  assert.equal(similarPairs(groupThreads([{ id: "x", threads: ["Rat", "Rad"] }])).length, 0, "zu kurz für einen Vorschlag");
});
T("Eingabe übernimmt vorhandene Schreibweisen und entfernt Doppelte", () => {
  assert.deepEqual(canonicalize(["der BRIEF", "Neu", "neu ", ""], groupThreads(scenes)), ["Der Brief", "Neu"]);
});
T("Umbenennen und Zusammenführen ändert nur betroffene Szenen, ohne Doppelte", () => {
  assert.deepEqual(renameInScenes(scenes, ["die raten"], "Die Ratten"), [{ id: "c", threads: ["Der „Brief“", "Die Ratten"] }]);
  assert.deepEqual(renameInScenes([{ id: "y", threads: ["Die Raten", "Die Ratten"] }], ["die raten"], "Die Ratten"), [{ id: "y", threads: ["Die Ratten"] }]);
  assert.deepEqual(renameInScenes(scenes, ["der brief"], "Der Brief").map(x => x.id), ["b", "c"], "Szenen mit schon richtiger Schreibweise bleiben");
});
console.log(n + " Tests bestanden");
