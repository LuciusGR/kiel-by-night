// Bogen als Datei (web/src/sheet_file.js). Aufruf: node tests/sheet_file_test.mjs
import assert from "node:assert/strict";
import { sheetToFile, parseSheetFile, sheetFileName } from "../web/src/sheet_file.js";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const sheet = { attr: { Wits: 3 }, hunger: 2, history: [{ d: "x", by: "u", ch: ["a"] }], portrait: { id: "p", path: "u/p.png" } };
T("Hin und zurück: Werte bleiben, Protokoll und Porträt nicht", () => {
  const txt = sheetToFile({ name: "Lukas", clan: "Tremere" }, sheet, "2026-12-18T06:00:00Z");
  const o = JSON.parse(txt); assert.equal(o.format, "kbn-sheet/1"); assert.equal(o.exported_at, "2026-12-18T06:00:00Z"); assert.ok(!("history" in o.sheet) && !("portrait" in o.sheet));
  assert.deepEqual(parseSheetFile(txt), { name: "Lukas", clan: "Tremere", sheet: { attr: { Wits: 3 }, hunger: 2 } });
  assert.ok(sheet.history && sheet.portrait, "Original bleibt unverändert");
});
T("Falsche Dateien werden mit Meldung abgelehnt", () => {
  assert.throws(() => parseSheetFile("kein json"), /kein gültiges JSON/);
  assert.throws(() => parseSheetFile('{"format":"kbn-backup/1"}'), /keine Bogen-Datei/);
  assert.throws(() => parseSheetFile('{"format":"kbn-sheet/1","sheet":[1]}'), /fehlt der Bogen/);
  assert.equal(parseSheetFile('{"format":"kbn-sheet/1","sheet":{"history":[1]}}').sheet.history, undefined, "Protokoll aus der Datei wird ignoriert");
});
T("Dateiname ohne Sonderzeichen", () => {
  assert.equal(sheetFileName("Dr. Lucas „Lukas“ Feller"), "bogen-dr-lucas-lukas-feller.json"); assert.equal(sheetFileName("Ärger"), "bogen-aerger.json"); assert.equal(sheetFileName(""), "bogen-charakter.json");
});
console.log(n + " Tests bestanden");
