// Kiel by Night · Übernimmt die Dateien der gerade veröffentlichten Fassung (assets/ mit Hash im Namen) in den neuen Build.
// GitHub Pages ersetzt beim Veröffentlichen die ganze Seite. Ein Browser, der noch die alte index.html im Zwischenspeicher hat
// (bis zu 10 Minuten), fände ihre Skripte sonst nicht und zeigte eine leere Seite. Es bleibt genau eine Vorfassung erhalten.
// Aufruf (pages.yml): node tools/keep-live-assets.mjs https://luciusgr.github.io/kiel-by-night/ web/dist
// Fehler (Seite nicht erreichbar, erste Veröffentlichung) brechen die Veröffentlichung nicht ab.
import fs from "node:fs";
import path from "node:path";

const [base, out] = process.argv.slice(2);
const seen = new Set();
let kept = 0;
async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { "cache-control": "no-cache" } });
  if (!r.ok) throw new Error(r.status + " " + url);
  return Buffer.from(await r.arrayBuffer());
}
// Verweise auf assets/<name>-<hash>.<endung> in HTML, Skripten und Stylesheets
const refs = text => [...text.matchAll(/(?:assets\/|\.\/|url\(["']?)([\w.-]+-[\w-]{8}\.(?:js|css|woff2|ttf))/g)].map(m => m[1]);
async function keep(name) {
  if (seen.has(name)) return;
  seen.add(name);
  const file = path.join(out, "assets", name);
  let body;
  if (fs.existsSync(file)) body = fs.readFileSync(file);
  else { body = await get(new URL("assets/" + name, base)); fs.writeFileSync(file, body); kept++; }
  if (/\.(js|css)$/.test(name)) for (const r of refs(body.toString("utf8"))) await keep(r).catch(e => console.log("übersprungen: " + e.message));
}
try {
  for (const r of refs((await get(base)).toString("utf8"))) await keep(r);
  console.log(`${kept} Dateien der veröffentlichten Fassung übernommen`);
} catch (e) { console.log("Vorfassung nicht übernommen: " + e.message); }
