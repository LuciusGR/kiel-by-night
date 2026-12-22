// Inhaltsrichtlinie (CSP) der Startseite: Meta-Tag vorhanden, Hash des Inline-Skripts stimmt, keine unsicheren Quellen.
// Aufruf: node tests/csp_test.mjs  (läuft im Standardlauf mit allen tests/*_test.mjs)
import assert from "node:assert/strict"; import crypto from "node:crypto"; import fs from "node:fs";
import { WEB, SITE, build } from "./site.mjs";
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
build();
const html = fs.readFileSync(SITE + "/index.html", "utf8");
const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] ?? "";
const dir = Object.fromEntries(csp.split(";").map(s => s.trim()).filter(Boolean).map(s => { const [k, ...v] = s.split(/\s+/); return [k, v]; }));
T("CSP: Meta-Tag steht im ausgelieferten Build", () => assert.ok(csp.length > 50));
T("CSP: Hash passt zum Inline-Skript (sonst blockiert der Browser es)", () => {
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]); assert.equal(inline.length, 1, "genau ein Inline-Skript");
  const h = "'sha256-" + crypto.createHash("sha256").update(inline[0]).digest("base64") + "'";
  assert.ok(dir["script-src"].includes(h), "Hash " + h + " fehlt in script-src");
});
T("CSP: Skripte nur von der Seite selbst, kein unsafe-inline/eval, kein Objekt, keine fremden Basisadressen", () => {
  assert.ok(!dir["script-src"].some(v => /^'unsafe-(inline|eval)'$|^\*$|^https?:/.test(v)), "script-src: " + dir["script-src"]);
  assert.deepEqual(dir["object-src"], ["'none'"]); assert.deepEqual(dir["base-uri"], ["'self'"]); assert.deepEqual(dir["default-src"], ["'self'"]);
});
T("CSP: Verbindungen nur zur Datenbank der Produktion und zum Benutzerhandbuch", () => {
  const url = new URL(/SUPABASE_URL\s*=\s*"([^"]+)"/.exec(fs.readFileSync(WEB + "/src/config.ts", "utf8"))[1]).host;
  assert.deepEqual([...dir["connect-src"]].sort(), ["'self'", "https://" + url, "https://raw.githubusercontent.com", "wss://" + url].sort());
});
console.log(`CSP total=${n}, pass=${n}, fail=0`);
