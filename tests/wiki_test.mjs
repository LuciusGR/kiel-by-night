// Wiki-Verweise und Gliederung (web/src/wiki_logic.js). Aufruf: node tests/wiki_test.mjs
import assert from "node:assert/strict";
import { linkTitles, backlinksOf, headingsOf } from "../web/src/wiki_logic.js";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const pages = [
  { id: "a", title: "Prinz", body: "Siehe [[Elysium]] und [[ elysium ]]." },
  { id: "b", title: "Elysium", body: "Der [[Prinz]] residiert hier. [[Elysium]]" },
  { id: "c", title: "Hafen", body: "Kein Verweis, nur Elysium im Text." },
  { id: "d", title: "Alte Werft", body: "Gerücht: [[ELYSIUM]]" },
];
T("Verweise ohne Groß/Klein und Leerzeichen, ohne Doppelte", () => {
  assert.deepEqual([...linkTitles(pages[0].body)], ["elysium"]);
  assert.equal(linkTitles("kein \\[[Prinz]] Verweis").size, 0, "Rückstrich hebt den Verweis auf");
  assert.equal(linkTitles("").size, 0); assert.equal(linkTitles(null).size, 0);
});
T("Backlinks: nur echte Verweise, ohne die Seite selbst, nach Titel sortiert", () => {
  assert.deepEqual(backlinksOf(pages, pages[1]).map(p => p.id), ["d", "a"]);
  assert.deepEqual(backlinksOf(pages, pages[2]), []);
  assert.deepEqual(backlinksOf(pages, null), []);
});
T("Gliederung aus Zwischenüberschriften, Formatierung entfernt", () => {
  assert.deepEqual(headingsOf("# Eins\nText\n## Zwei mit [[Prinz]]\n#### zu tief\n### **Drei**\n#kein"), [{ level: 1, text: "Eins" }, { level: 2, text: "Zwei mit Prinz" }, { level: 3, text: "Drei" }]);
  assert.deepEqual(headingsOf(""), []);
});
console.log(n + " Tests bestanden");
