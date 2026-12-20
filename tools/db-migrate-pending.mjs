// Kiel by Night · offene Migrationen einspielen (für den Workflow migrate.yml)
// Fragt per Edge Function db-migrate den Stand ab und wendet alle Dateien aus supabase/migrations/ an, die noch nicht
// in kbn_admin.migrations stehen, in Namensreihenfolge. Jede Migration läuft vorher als Trockenlauf (dry_run).
// Aufruf: node tools/db-migrate-pending.mjs [--dry-run] [--sha <commit>]
// Umgebung: MIGRATE_TOKEN (Pflicht, gleicher Wert wie das Secret MIGRATE_TOKEN der Function)
//           SUPABASE_URL  (Pflicht, https://<ref>.supabase.co)
//           GITHUB_SHA    (Standard für --sha; der Commit muss auf main liegen, das prüft die Function)
import fs from "node:fs";
import crypto from "node:crypto";

const TOKEN = process.env.MIGRATE_TOKEN || "", BASE = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const args = process.argv.slice(2);
const dryOnly = args.includes("--dry-run");
const sha = (args.includes("--sha") ? args[args.indexOf("--sha") + 1] : process.env.GITHUB_SHA) || "";
if (!TOKEN || !BASE || !/^[0-9a-f]{40}$/.test(sha)) { console.error("MIGRATE_TOKEN, SUPABASE_URL und ein 40-stelliger Commit (GITHUB_SHA oder --sha) sind Pflicht."); process.exit(2); }

const call = async body => {
  const res = await fetch(BASE + "/functions/v1/db-migrate", { method: "POST", headers: { "x-migrate-token": TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, out };
};

const st = await call({ action: "status" });
if (!st.ok) { console.error("status fehlgeschlagen: " + st.status + " " + JSON.stringify(st.out)); process.exit(1); }
const applied = new Set(st.out.applied.map(m => m.name));
const dir = "supabase/migrations";
const pending = fs.readdirSync(dir).filter(f => /^\d{14}_[a-z0-9_]+\.sql$/.test(f)).map(f => f.slice(0, -4)).sort().filter(n => !applied.has(n));
console.log(applied.size + " Migrationen vermerkt, " + pending.length + " offen" + (pending.length ? ": " + pending.join(", ") : "."));

for (const name of pending) {
  const hash = crypto.createHash("sha256").update(fs.readFileSync(`${dir}/${name}.sql`)).digest("hex");
  const body = { action: "apply", name, sha, sql_sha256: hash };
  const dry = await call({ ...body, dry_run: true });
  if (!dry.ok) { console.error("Trockenlauf " + name + " fehlgeschlagen: " + dry.status + " " + JSON.stringify(dry.out)); process.exit(1); }
  console.log("Trockenlauf ok: " + name);
  if (dryOnly) continue;
  const real = await call(body);
  if (!real.ok) { console.error("Einspielen " + name + " fehlgeschlagen: " + real.status + " " + JSON.stringify(real.out)); process.exit(1); }
  console.log("eingespielt: " + name + " " + JSON.stringify(real.out));
}
