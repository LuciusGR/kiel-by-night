// Staging: tools/staging-prepare.mjs tauscht nur Adresse und Schlüssel, sperrt Produktion und Geheimschlüssel. Aufruf: node tests/staging_test.mjs
import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { fileURLToPath } from "node:url";
import { prepare, checkStaging, PROD_REF } from "../tools/staging-prepare.mjs";
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const OK_URL = "https://abcdefghijklmnopqrst.supabase.co", OK_KEY = "sb_publishable_TestSchluesselErfunden";
const copy = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "stg-")); fs.mkdirSync(d + "/src"); fs.copyFileSync(REPO + "/web/src/config.ts", d + "/src/config.ts"); fs.copyFileSync(REPO + "/web/index.html", d + "/index.html"); return d; };
T("tauscht Adresse, Schlüssel, CSP, Titel und blendet das Band ein; Produktion verschwindet", () => {
  const d = copy(); prepare(d, OK_URL, OK_KEY);
  const cfg = fs.readFileSync(d + "/src/config.ts", "utf8"), html = fs.readFileSync(d + "/index.html", "utf8");
  assert.ok(cfg.includes(OK_URL) && cfg.includes(OK_KEY) && cfg.includes("APP_VERSION"));
  assert.ok(!cfg.includes(PROD_REF) && !html.includes(PROD_REF));
  assert.ok(html.includes("connect-src 'self' " + OK_URL + " wss://abcdefghijklmnopqrst.supabase.co"));
  assert.match(html, /<title>STAGING · Kiel by Night<\/title>/); assert.match(html, /id="staging-band"/);
  assert.match(html, /noindex/); assert.ok(!/href="\//.test(html), "keine absoluten href");
});
T("Produktionsadresse wird abgelehnt", () => assert.throws(() => checkStaging("https://" + PROD_REF + ".supabase.co", OK_KEY), /Produktion/));
T("Fremde Adresse und http werden abgelehnt", () => { for (const u of ["http://abcdefghijklmnopqrst.supabase.co", "https://example.com", "", undefined]) assert.throws(() => checkStaging(u, OK_KEY)); });
T("secret- und service_role-Schlüssel werden abgelehnt", () => {
  assert.throws(() => checkStaging(OK_URL, "sb_secret_abc"), /secret/);
  const jwt = h => h + "." + Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url") + ".sig";
  assert.throws(() => checkStaging(OK_URL, jwt("eyJhbGciOiJIUzI1NiJ9")), /service_role/);
  assert.throws(() => checkStaging(OK_URL, ""));
});
console.log(`STAGING total=${n}, pass=${n}, fail=0`);
