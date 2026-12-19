// Version: APP_VERSION stimmt mit dem obersten CHANGELOG-Eintrag überein, und das Stempeln schreibt konsistente Importe. Aufruf: node tests/version_test.mjs
import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const appVer = /APP_VERSION\s*=\s*"([^"]+)"/.exec(fs.readFileSync(path.join(root, "web/js/config.js"), "utf8"))[1];
T("APP_VERSION entspricht dem obersten CHANGELOG-Eintrag", () => {
  const top = /^## (\d+\.\d+\.\d+) /m.exec(fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8"))[1];
  assert.equal(appVer, top);
});
T("Stempeln: alle relativen Importe, Stylesheets und Skripte tragen ?v=Version, Quelle bleibt unverändert", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "kbn-stamp-")) + "/site";
  const before = fs.readFileSync(path.join(root, "web/js/app.js"), "utf8");
  execFileSync(process.execPath, [path.join(root, "tools/stamp-version.mjs"), path.join(root, "web"), out]);
  assert.equal(fs.readFileSync(path.join(root, "web/js/app.js"), "utf8"), before);
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  let seen = 0;
  for (const f of walk(path.join(out, "js"))) {
    const s = fs.readFileSync(f, "utf8");
    for (const m of s.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"']+)["']/g)) { seen++; assert.ok(m[1].endsWith("?v=" + appVer), f + ": " + m[1]); }
  }
  assert.ok(seen > 50, "Importe gefunden: " + seen);
  const h = fs.readFileSync(path.join(out, "index.html"), "utf8");
  for (const u of ["css/theme.css", "css/theme-v5.css", "js/app.js"]) assert.ok(h.includes(u + "?v=" + appVer), u);
  assert.ok(h.includes('src="vendor/cytoscape.min.js"'), "Fremdbibliothek bleibt unverändert");
});
console.log(`VERSION total=${n}, pass=${n}, fail=0`);
