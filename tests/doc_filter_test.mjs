// Dokumente: Ordner und Tags (parseTags, docMatches). Aufruf: node tests/doc_filter_test.mjs
import assert from "node:assert/strict";
import { parseTags, docMatches, tagSuggestions, applyTag, folderSuggestions, NO_FOLDER } from "../web/src/doc_filter.ts";
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
T("parseTags trimmt, entfernt Doppelte ohne Rücksicht auf Groß-/Kleinschreibung und leere Teile", () => assert.deepEqual(parseTags(" Karte, karte ,, Handout ,  Kiel  Nord "), ["Karte", "Handout", "Kiel Nord"]));
T("parseTags: höchstens 12 Tags zu je 30 Zeichen", () => { const r = parseTags(Array.from({ length: 20 }, (_, i) => "t" + i).join(",")); assert.equal(r.length, 12); assert.equal(parseTags("x".repeat(50))[0].length, 30); });
T("parseTags: leer und undefined", () => { assert.deepEqual(parseTags(""), []); assert.deepEqual(parseTags(undefined), []); });
const d = { folder: "Handouts", tags: ["Karte", "Kiel"] }, e = { folder: "", tags: [] };
T("docMatches: ohne Filter passt alles", () => { assert.ok(docMatches(d, { folder: "", tags: [] })); assert.ok(docMatches(e, { folder: "", tags: [] })); });
T("docMatches: Ordner und „ohne Ordner“", () => { assert.ok(docMatches(d, { folder: "Handouts", tags: [] })); assert.ok(!docMatches(d, { folder: "Bilder", tags: [] })); assert.ok(docMatches(e, { folder: NO_FOLDER, tags: [] })); assert.ok(!docMatches(d, { folder: NO_FOLDER, tags: [] })); });
T("docMatches: mehrere Tags gelten zusammen, Groß-/Kleinschreibung egal", () => { assert.ok(docMatches(d, { folder: "", tags: ["karte", "KIEL"] })); assert.ok(!docMatches(d, { folder: "", tags: ["karte", "Bild"] })); assert.ok(!docMatches(e, { folder: "", tags: ["x"] })); });
T("docMatches: Zeile ohne tags-Feld (alte Daten)", () => assert.ok(!docMatches({ folder: "" }, { folder: "", tags: ["x"] })));
const all = ["Handouts", "Karte", "Kiel Nord", "Brief"];
T("tagSuggestions: Wortanfang zuerst, dann Teiltreffer, ohne Groß-/Kleinschreibung", () => { assert.deepEqual(tagSuggestions("ka", all), ["Karte"]); assert.deepEqual(tagSuggestions("r", all), ["Karte", "Kiel Nord", "Brief"]); assert.deepEqual(tagSuggestions("b", all), ["Brief"]); assert.deepEqual(tagSuggestions("HAND", all), ["Handouts"]); });
T("tagSuggestions: nur das Fragment nach dem letzten Komma zählt, bereits genutzte Tags fallen weg", () => { assert.deepEqual(tagSuggestions("Karte, k", all), ["Kiel Nord"]); assert.deepEqual(tagSuggestions("karte, ", all), ["Handouts", "Kiel Nord", "Brief"]); });
T("tagSuggestions: leeres Feld zeigt alle (begrenzt), genauer Treffer wird nicht erneut angeboten", () => { assert.equal(tagSuggestions("", all).length, 4); assert.equal(tagSuggestions("", all, 2).length, 2); assert.deepEqual(tagSuggestions("Karte", all), []); });
T("applyTag ersetzt das Fragment und hängt Komma an", () => { assert.equal(applyTag("ka", "Karte"), "Karte, "); assert.equal(applyTag("Brief,ka", "Karte"), "Brief, Karte, "); assert.equal(applyTag("Brief, ", "Karte"), "Brief, Karte, "); });
T("folderSuggestions: ganzes Feld, Teiltreffer, genauer Treffer entfällt", () => { const f = ["Briefe", "Handouts", "Karten"]; assert.deepEqual(folderSuggestions("ar", f), ["Karten"]); assert.deepEqual(folderSuggestions("br", f), ["Briefe"]); assert.deepEqual(folderSuggestions("karten", f), []); assert.equal(folderSuggestions("", f).length, 3); });
console.log(`DOCFILTER total=${n}, pass=${n}, fail=0`);
