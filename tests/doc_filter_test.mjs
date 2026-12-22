// Dokumente: Ordner und Tags (parseTags, docMatches). Aufruf: node tests/doc_filter_test.mjs
import assert from "node:assert/strict";
import { parseTags, docMatches, NO_FOLDER } from "../web/src/doc_filter.js";
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
T("parseTags trimmt, entfernt Doppelte ohne Rücksicht auf Groß-/Kleinschreibung und leere Teile", () => assert.deepEqual(parseTags(" Karte, karte ,, Handout ,  Kiel  Nord "), ["Karte", "Handout", "Kiel Nord"]));
T("parseTags: höchstens 12 Tags zu je 30 Zeichen", () => { const r = parseTags(Array.from({ length: 20 }, (_, i) => "t" + i).join(",")); assert.equal(r.length, 12); assert.equal(parseTags("x".repeat(50))[0].length, 30); });
T("parseTags: leer und undefined", () => { assert.deepEqual(parseTags(""), []); assert.deepEqual(parseTags(undefined), []); });
const d = { folder: "Handouts", tags: ["Karte", "Kiel"] }, e = { folder: "", tags: [] };
T("docMatches: ohne Filter passt alles", () => { assert.ok(docMatches(d, { folder: "", tags: [] })); assert.ok(docMatches(e, { folder: "", tags: [] })); });
T("docMatches: Ordner und „ohne Ordner“", () => { assert.ok(docMatches(d, { folder: "Handouts", tags: [] })); assert.ok(!docMatches(d, { folder: "Bilder", tags: [] })); assert.ok(docMatches(e, { folder: NO_FOLDER, tags: [] })); assert.ok(!docMatches(d, { folder: NO_FOLDER, tags: [] })); });
T("docMatches: mehrere Tags gelten zusammen, Groß-/Kleinschreibung egal", () => { assert.ok(docMatches(d, { folder: "", tags: ["karte", "KIEL"] })); assert.ok(!docMatches(d, { folder: "", tags: ["karte", "Bild"] })); assert.ok(!docMatches(e, { folder: "", tags: ["x"] })); });
T("docMatches: Zeile ohne tags-Feld (alte Daten)", () => assert.ok(!docMatches({ folder: "" }, { folder: "", tags: ["x"] })));
console.log(`DOCFILTER total=${n}, pass=${n}, fail=0`);
