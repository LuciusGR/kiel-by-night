// Kiel by Night · alle Suiten parallel (Rechte, Edge Function, Browser in N Shards, alle tests/*_test.mjs)
// Aufruf: node run_parallel.mjs [Shards]   (Standard: 8, oder Umgebungsvariable SHARDS)
// Voraussetzung wie bei den Einzelläufen: CHROME gesetzt, npm install in tests/uat.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gateProblems } from "./gate.mjs";
import { build, WEB } from "../site.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = HERE + "/out";
fs.mkdirSync(OUT, { recursive: true });
const N = Math.max(1, Number(process.argv[2] || process.env.SHARDS || 8));
const t0 = Date.now();

function run(name, script, env = {}, args = []) {
  return new Promise(resolve => {
    let buf = "";
    const p = spawn(process.execPath, [script, ...args], { cwd: HERE, env: { ...process.env, ...env } });
    p.stdout.on("data", d => buf += d); p.stderr.on("data", d => buf += d);
    p.on("close", code => { console.log(`[${name}] fertig nach ${((Date.now() - t0) / 1000).toFixed(0)} s (Exit ${code})`); resolve({ name, code, out: buf }); });
  });
}

for (const f of fs.readdirSync(OUT)) if (/^ui_results\.\d+\.json$/.test(f)) fs.rmSync(OUT + "/" + f);

// Jede Datei tests/*_test.mjs läuft mit, neue Dateien ohne Eintrag hier. version und gate laufen unten schon einzeln.
const UNITS = fs.readdirSync(HERE + "/..").filter(f => f.endsWith("_test.mjs") && !["version_test.mjs", "gate_test.mjs"].includes(f)).sort();

// Website einmal bauen, dann prüfen alle Shards denselben Stand. Scheitert der Build oder die Typprüfung, ist der Lauf rot.
build(); process.env.KBN_BUILT = "1";

const jobs = [
  run("typen", WEB + "/node_modules/typescript/bin/tsc", {}, ["-p", WEB]),
  run("dbtypen", "../../tools/db-types.mjs", {}, ["--check"]),
  run("version", "../version_test.mjs"),
  run("gate", "../gate_test.mjs"),
  run("rls", "run_rls.mjs"),
  run("function", "fn_uat.mjs"),
  ...UNITS.map(f => run(`unit ${f}`, "../" + f)),
  ...Array.from({ length: N }, (_, i) => run(`ui ${i + 1}/${N}`, "ui_uat.mjs", { SHARD: `${i}/${N}` })),
];
const all = await Promise.all(jobs);

// Ausgaben der Einzelläufe sichern (Berichtsskript liest rls_out.txt, fn_out.txt, ui_results.json)
const byName = n => all.find(r => r.name === n);
fs.writeFileSync(OUT + "/rls_out.txt", byName("rls").out);
fs.writeFileSync(OUT + "/fn_out.txt", byName("function").out);
const ui = all.filter(r => r.name.startsWith("ui "));
fs.writeFileSync(OUT + "/ui_run.txt", ui.map(r => r.out).join("\n"));

// UI-Ergebnisse zusammenführen, Reihenfolge der Fälle wie im Skript
const parts = Array.from({ length: N }, (_, i) => { try { return JSON.parse(fs.readFileSync(`${OUT}/ui_results.${i}.json`, "utf8")); } catch { return null; } });
let uiTotal = 0, uiPass = 0, uiFail = 0, uiMissing = 0;
if (parts.every(Boolean)) {
  const merged = parts[0].results.map((r, idx) => parts.map(p => p.results[idx]).find(x => x.status !== "SKIP") || r);
  const live = parts.flatMap(p => p.live);
  fs.writeFileSync(OUT + "/ui_results.json", JSON.stringify({ results: merged, live }, null, 1));
  uiTotal = merged.length; uiPass = merged.filter(r => r.status === "PASS").length; uiFail = merged.filter(r => r.status === "FAIL").length;
  uiMissing = merged.filter(r => r.status !== "PASS" && r.status !== "FAIL").length;
  for (const r of merged.filter(r => r.status === "FAIL")) console.log(`FAIL ${r.id} ${r.name} → ${r.detail}`);
} else {
  uiMissing = -1; console.log("Mindestens ein UI-Shard hat keine Ergebnisdatei geschrieben (Absturz?). Ausgabe siehe out/ui_run.txt");
}

const rls = (byName("rls").out.match(/UAT total=\d+ pass=\d+ fail=\d+/) || ["RLS: keine Zusammenfassung gefunden"])[0];
const fn = (byName("function").out.match(/SUMMARY total=\d+ pass=\d+ fail=\d+/) || ["Function: keine Zusammenfassung gefunden"])[0];
console.log(`\nRechte:   ${rls}\nFunction: ${fn}\nUI:       total=${uiTotal} pass=${uiPass} fail=${uiFail}${uiMissing ? " nicht ausgeführt=" + uiMissing : ""}`);
const units = all.filter(r => r.name.startsWith("unit "));
for (const r of units.filter(r => r.code !== 0)) console.log(`FAIL ${r.name}\n${r.out}`);
for (const n of ["typen", "dbtypen", "version", "gate"]) if (byName(n).code !== 0) console.log(`FAIL ${n}\n${byName(n).out}`);
console.log(`Einzeltests: ${units.filter(r => r.code === 0).length} von ${units.length} Dateien grün`);
console.log(`Gesamtdauer: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
const problems = gateProblems({ version: byName("version"), gate: byName("gate"), types: byName("typen"), dbTypes: byName("dbtypen"), rls: byName("rls"), fn: byName("function"), units, ui, uiFail, uiMissing });
if (problems.length) console.log("\nROT:\n - " + problems.join("\n - "));
process.exit(problems.length ? 1 : 0);
