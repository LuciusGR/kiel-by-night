// Kiel by Night · Gebaute Website für die Browser-Tests (seit 1.89.0). Die Tests laufen gegen genau das, was ausgeliefert wird
// (web/dist); ausgetauscht werden nur zwei Dateien: die Verbindung (config) und supabase-js (Attrappe).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const WEB = REPO + "/web";         // Quelltext
export const SRC = WEB + "/src";
export const SITE = WEB + "/dist";        // Ergebnis des Builds

// Baut die Website (unter einer Sekunde). run_parallel.mjs baut einmal vorab und setzt KBN_BUILT.
export function build() {
  if (process.env.KBN_BUILT) return;
  if (!fs.existsSync(WEB + "/node_modules/vite")) throw new Error("Abhängigkeiten fehlen: einmalig `npm ci` in web/ ausführen.");
  execFileSync(process.execPath, [WEB + "/node_modules/vite/bin/vite.js", "build", "--logLevel", "error"], { cwd: WEB, stdio: "inherit" });
}

export const isConfig = p => /^\/assets\/config-[\w-]+\.js$/.test(p);
export const isSupabase = p => /^\/assets\/supabase-[\w-]+\.js$/.test(p);
export const configJs = (url, key, version) => `export const SUPABASE_URL=${JSON.stringify(url)};export const SUPABASE_ANON_KEY=${JSON.stringify(key)};export const APP_VERSION=${JSON.stringify(version)};`;
export const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ttf": "font/ttf", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
// Datei der gebauten Website zu einem Pfad, sonst null
export function siteFile(p) {
  const f = path.join(SITE, p === "/" ? "/index.html" : p);
  if (!(f.startsWith(SITE) && fs.existsSync(f) && fs.statSync(f).isFile())) return null;
  let body = fs.readFileSync(f);
  // Die Tests sprechen eine Attrappe oder die lokale Datenbank an, nicht die Produktion: Nur in connect-src und img-src wird die
  // Adresse der Produktion durch * ersetzt. Alle übrigen Regeln der Inhaltsrichtlinie (script-src, style-src ...) gelten wie ausgeliefert.
  if (path.extname(f) === ".html") body = Buffer.from(body.toString("utf8").replace(/(connect-src|img-src)([^;"]*)/g, (m, d, v) => d + v.replace(/(?:https|wss):\/\/[a-z0-9]+\.supabase\.co/g, "").trimEnd() + " *"));
  return { type: TYPES[path.extname(f)] || "application/octet-stream", body };
}
export const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
