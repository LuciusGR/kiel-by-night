// Regelkarte: Suche, Ausschnitt, Verweise und Tabellen der Brain-Regelseiten. Aufruf: node tests/rules_test.mjs
import assert from "node:assert/strict";
import { norm, tokens, searchRules, snippet, plain, blocks, parseLink, sourceLine } from "../web/src/rules_logic.ts";
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const P = [
  { slug: "hunger", titel: "Hunger", kategorie: "vampire", quellen: ["V5 Grundregelwerk S. 205"], text: "## Hunger steigt\nBei jedem **Rouse Check** kann der Hunger steigen. Siehe [[blutpotenz|Blood Potency]].\n\n| Hunger | Wirkung |\n|---|---|\n| 1 | ruhig |\n| 5 | Frenzy droht |" },
  { slug: "willenskraft", titel: "Willenskraft", kategorie: "regeln", quellen: ["V5 Grundregelwerk S. 123"], text: "Willenskraft wird für Neuwürfe ausgegeben. Hunger spielt keine Rolle." },
  { slug: "frenzy", titel: "Frenzy und Furor", kategorie: "vampire", quellen: [], text: "Wer bei Hunger 5 provoziert wird, verfällt dem Frenzy." },
];
T("norm: klein, ohne Akzente, ß wird ss", () => { assert.equal(norm("Größe Ärger Éclat"), "grosse arger eclat"); });
T("tokens: Wörter ab 2 Zeichen, Satzzeichen trennen", () => { assert.deepEqual(tokens("Hunger, 5 und  W"), ["hunger", "und"]); assert.deepEqual(tokens(""), []); });
T("Suche: Titeltreffer vor Texttreffer", () => { const r = searchRules(P, "hunger"); assert.equal(r[0].page.slug, "hunger"); assert.deepEqual(r.map(x => x.page.slug).sort(), ["frenzy", "hunger", "willenskraft"]); });
T("Suche: alle Wörter müssen vorkommen (UND)", () => { assert.deepEqual(searchRules(P, "hunger frenzy").map(x => x.page.slug).sort(), ["frenzy", "hunger"]); });
T("Suche: unbekanntes Wort, leere Eingabe und Limit", () => { assert.deepEqual(searchRules(P, "zzzz"), []); assert.deepEqual(searchRules(P, "  "), []); assert.equal(searchRules(P, "hunger", 1).length, 1); });
T("Suche: ohne Umlaute und Großschreibung gefunden, auch über Quelle und Kategorie", () => { assert.equal(searchRules(P, "WILLENSKRAFT")[0].page.slug, "willenskraft"); assert.equal(searchRules(P, "S. 123")[0].page.slug, "willenskraft"); assert.ok(searchRules(P, "vampire").length >= 2); });
T("Ausschnitt: Markdown wird entfernt, Fundstelle liegt im Ausschnitt", () => {
  const s = snippet(P[0].text, ["rouse"]); assert.ok(/Rouse Check/.test(s) && !s.includes("**") && !s.includes("[["), s);
  assert.equal(plain("[[a|Text]] und [[b]]"), "Text und b");
  assert.ok(snippet("x".repeat(400), ["zz"]).endsWith("…"));
});
T("Verweis: [[slug|Text]] und [[slug]] mit Titel der Zielseite", () => {
  const by = new Map(P.map(p => [p.slug, p]));
  assert.deepEqual(parseLink("blutpotenz|Blood Potency", by), { slug: "blutpotenz", label: "Blood Potency" });
  assert.deepEqual(parseLink("hunger", by), { slug: "hunger", label: "Hunger" }); assert.deepEqual(parseLink("unbekannt", by), { slug: "unbekannt", label: "unbekannt" });
});
T("Blöcke: Tabelle mit Kopf, Text davor und danach", () => {
  const b = blocks("Vorher\n\n| A | B |\n|---|---|\n| 1 | x\\|y |\n\nDanach"); assert.deepEqual(b.map(x => x.t), ["text", "table", "text"]);
  assert.deepEqual(b[1].head, ["A", "B"]); assert.deepEqual(b[1].rows, [["1", "x|y"]]);
  assert.equal(blocks("|a|b|\n|c|d|")[0].head, null);
});
T("Quellenzeile: Buch und Seite, sonst Hinweis", () => { assert.equal(sourceLine(P[0]), "V5 Grundregelwerk S. 205"); assert.equal(sourceLine(P[2]), "Quelle nicht angegeben"); });
console.log(n + " Tests bestanden");
