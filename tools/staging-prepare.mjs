// Kiel by Night · Bereitet den Quelltext für die Staging-Fassung vor (nur im CI-Arbeitsverzeichnis, nie ins Repo schreiben).
// Aufruf: node tools/staging-prepare.mjs <web-ordner> <supabase-url> <anon-key>
// - tauscht Adresse und öffentlichen Schlüssel der Datenbank in config.ts und in der Inhaltsrichtlinie (CSP) von index.html
// - setzt Titel "Staging", sperrt Suchmaschinen (schon gesetzt) und blendet ein festes Band "STAGING" ein
// Sperren: bricht ab, wenn die Adresse die Produktionsdatenbank ist, kein https hat, oder der Schlüssel ein secret/service_role-Schlüssel ist.
import fs from "node:fs";
import path from "node:path";

export const PROD_REF = "ueiqslwzpjzfpexiwtbb";

export function checkStaging(url, key) {
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url || "")) throw new Error("Staging-Adresse muss https://<ref>.supabase.co sein");
  if (url.includes(PROD_REF)) throw new Error("Staging darf nie die Produktionsdatenbank sein");
  if (!key || /service_role|sb_secret_/.test(key)) throw new Error("Kein secret- oder service_role-Schlüssel in der Website");
  if (/service_role/.test(Buffer.from((key.split(".")[1] || ""), "base64url").toString("utf8"))) throw new Error("Schlüssel ist ein service_role-JWT");
  if (!/^(sb_publishable_[\w-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+)$/.test(key)) throw new Error("Schlüssel hat kein bekanntes öffentliches Format");
}

export function prepare(web, url, key) {
  checkStaging(url, key);
  const cfgFile = path.join(web, "src/config.ts");
  let cfg = fs.readFileSync(cfgFile, "utf8");
  const n0 = cfg;
  cfg = cfg.replace(/(SUPABASE_URL\s*=\s*)"[^"]*"/, (_, a) => a + JSON.stringify(url)).replace(/(SUPABASE_ANON_KEY\s*=\s*)"[^"]*"/, (_, a) => a + JSON.stringify(key));
  if (cfg === n0 || !cfg.includes(url) || !cfg.includes(key)) throw new Error("config.ts nicht wie erwartet");
  fs.writeFileSync(cfgFile, cfg);
  const htmlFile = path.join(web, "index.html");
  let html = fs.readFileSync(htmlFile, "utf8");
  const host = new URL(url).host;
  const old = new RegExp(PROD_REF + "\\.supabase\\.co", "g");
  if (!old.test(html)) throw new Error("Produktionsadresse in index.html nicht gefunden");
  html = html.replace(old, host);
  if (html.includes(PROD_REF)) throw new Error("Produktionskennung blieb in index.html");
  html = html.replace("<title>Kiel by Night</title>", "<title>STAGING · Kiel by Night</title>");
  const band = '<div id="staging-band" role="note" style="position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#b8860b;color:#111;font:600 12px/1.2 system-ui,sans-serif;text-align:center;padding:3px 6px;pointer-events:none;letter-spacing:.08em">STAGING · Testdaten · nicht die echte Chronik</div>';
  html = html.replace(/(href=")\/(?!\/)/g, "$1"); // Manifest und Symbole aus dem Staging-Ordner, nicht die der Produktion
  html = html.replace("</body>", band + "\n</body>");
  fs.writeFileSync(htmlFile, html);
}

if (import.meta.url === new URL(process.argv[1] ?? "", "file://").href) {
  const [web, url, key] = process.argv.slice(2);
  try { prepare(web, url, key); console.log("Staging vorbereitet: " + new URL(url).host); } catch (e) { console.error("FEHLER: " + e.message); process.exit(1); }
}
