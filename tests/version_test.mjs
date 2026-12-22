// Version: APP_VERSION stimmt mit dem obersten CHANGELOG-Eintrag überein, und der Build ist so verpackt, dass ein Update ohne alten
// Zwischenspeicher ankommt (Dateinamen mit Inhalts-Hash). Aufruf: node tests/version_test.mjs
import assert from "node:assert/strict"; import fs from "node:fs"; import path from "node:path";
import { REPO, WEB, SITE, build, isConfig, isSupabase, walk } from "./site.mjs";
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const appVer = /APP_VERSION\s*=\s*"([^"]+)"/.exec(fs.readFileSync(WEB + "/src/config.ts", "utf8"))[1];
T("APP_VERSION entspricht dem obersten CHANGELOG-Eintrag", () => {
  const top = /^## (\d+\.\d+\.\d+) /m.exec(fs.readFileSync(path.join(REPO, "CHANGELOG.md"), "utf8"))[1];
  assert.equal(appVer, top);
});
T("Quelltext: nur typgeprüfte Dateien, kein .js in web/src", () => assert.deepEqual(walk(WEB + "/src").filter(f => /\.(js|jsx|mjs)$/.test(f)), []));
build();
const files = walk(SITE).map(f => f.slice(SITE.length));
const html = fs.readFileSync(SITE + "/index.html", "utf8");
T("Build: alle Skripte und Stylesheets der Startseite tragen einen Hash und sind vorhanden", () => {
  const refs = [...html.matchAll(/(?:href|src)="\.(\/assets\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(refs.some(r => r.endsWith(".js")) && refs.some(r => r.endsWith(".css")), "Skript und Stylesheet eingebunden");
  for (const r of refs) { assert.match(r, /-[\w-]{8}\.(js|css|woff2)$/); assert.ok(files.includes(r), r); }
  for (const f of files.filter(f => f.startsWith("/assets/"))) assert.match(f, /-[\w-]{8}\.\w+$/, f);
});
T("Build: config und supabase sind eigene Dateien mit ungekürzten Namen, sonst prüfen die Tests nicht den Build", () => {
  const cfg = files.filter(isConfig), sb = files.filter(isSupabase); assert.equal(cfg.length, 1); assert.equal(sb.length, 1);
  assert.match(fs.readFileSync(SITE + cfg[0], "utf8"), /as APP_VERSION.*as SUPABASE_ANON_KEY.*as SUPABASE_URL/); assert.match(fs.readFileSync(SITE + sb[0], "utf8"), /as createClient\s*\}/);
  const url = /SUPABASE_URL\s*=\s*"([^"]+)"/.exec(fs.readFileSync(WEB + "/src/config.ts", "utf8"))[1];
  const inlined = files.filter(f => /\.js$/.test(f) && !isConfig(f) && fs.readFileSync(SITE + f, "utf8").includes(url)); assert.deepEqual(inlined, [], "Adresse der Datenbank steht nur in config");
});
T("Build: Service Worker, Manifest, Symbole und pdf.js behalten feste Namen", () => {
  for (const f of ["/sw.js", "/manifest.webmanifest", "/icons/icon-192.png", "/vendor/pdfjs/pdf.min.mjs", "/vendor/pdfjs/pdf.worker.min.mjs"]) assert.ok(files.includes(f), f);
});
console.log(`VERSION total=${n}, pass=${n}, fail=0`);
