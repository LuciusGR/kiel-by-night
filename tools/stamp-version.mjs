// Trägt die Versionsnummer (APP_VERSION aus web/js/config.js) als Query in alle Modul-Importe, Stylesheets und Skripte ein,
// damit Browser nach einem Update nicht den alten Cache (GitHub Pages: 10 Minuten) verwenden. Aufruf: node tools/stamp-version.mjs web _site
// Die Quelldateien bleiben unverändert; nur die Kopie im Zielordner wird umgeschrieben (Pages-Workflow).
import fs from "node:fs"; import path from "node:path";
const [src = "web", out = "_site"] = process.argv.slice(2);
const ver = /APP_VERSION\s*=\s*"([^"]+)"/.exec(fs.readFileSync(path.join(src, "js/config.js"), "utf8"))?.[1];
if (!ver) { console.error("APP_VERSION nicht gefunden"); process.exit(1); }
fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(src, out, { recursive: true });
const q = u => u + (u.includes("?") ? "&" : "?") + "v=" + ver;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
let n = 0;
for (const f of walk(path.join(out, "js"))) {
  const s = fs.readFileSync(f, "utf8");
  const t = s.replace(/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])(\.{1,2}\/[^"']+\.m?js)\2/g, (m, a, qt, u) => { n++; return a + qt + q(u) + qt; });
  if (t !== s) fs.writeFileSync(f, t);
}
const idx = path.join(out, "index.html"); let h = fs.readFileSync(idx, "utf8");
h = h.replace(/((?:href|src)=")((?:css|js)\/[^"]+)(")/g, (m, a, u, b) => { n++; return a + q(u) + b; });
fs.writeFileSync(idx, h);
console.log(`Version ${ver}: ${n} Verweise gestempelt`);
