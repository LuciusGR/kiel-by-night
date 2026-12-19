// UAT der Edge Functions brain-proxy (ST liest die Karte) und brain-import (Brain schiebt den Cache nach) gegen gespielte Supabase-Antworten (Node, Deno-Shim)
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = HERE + "/out"; fs.mkdirSync(OUT, { recursive: true });
const load = name => { const f = OUT + "/" + name + ".ts"; fs.writeFileSync(f, fs.readFileSync(path.resolve(HERE, "../../supabase/functions/" + name + "/index.ts"), "utf8").replace("npm:@supabase/supabase-js@2.45.4", "@supabase/supabase-js")); return f; };
const FILES = { "brain-proxy": load("brain-proxy"), "brain-import": load("brain-import") };
const URL_ = "https://proj.supabase.co", TOKEN = "t".repeat(40);
const results = [];
let seq = 0;

async function scenario(id, fn, name, opts, run) {
  const calls = [], writes = [];
  const o = Object.assign({ env: {}, cache: null, isStError: false, upsertFail: false }, opts);
  const env = Object.assign({ SUPABASE_URL: URL_, SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "svc", ALLOWED_ORIGIN: "https://luciusgr.github.io", EXPORT_TOKEN: TOKEN }, o.env);
  for (const k of Object.keys(env)) if (env[k] === null) delete env[k];
  let handler;
  globalThis.Deno = { env: { get: k => env[k] }, serve: h => { handler = h; } };
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    const method = (init.method || (typeof input !== "string" && input.method) || "GET").toUpperCase();
    const hdr = new Headers(init.headers || (typeof input !== "string" ? input.headers : {}));
    calls.push(method + " " + url.replace(URL_, ""));
    const J = (s, b) => new Response(b === undefined ? null : JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
    const tok = (hdr.get("authorization") || "").replace("Bearer ", "");
    if (url.startsWith(URL_ + "/auth/v1/user")) {
      if (tok === "good-st") return J(200, { id: "11111111-1111-1111-1111-111111111111", aud: "authenticated", email: "r@x" });
      if (tok === "good-player") return J(200, { id: "22222222-2222-2222-2222-222222222222", aud: "authenticated", email: "p@x" });
      return J(401, { msg: "invalid JWT", code: 401 });
    }
    if (url.startsWith(URL_ + "/rest/v1/rpc/is_st")) return o.isStError ? J(500, { message: "boom" }) : J(200, tok === "good-st");
    if (url.startsWith(URL_ + "/rest/v1/brain_cache")) {
      if (method === "GET") return J(200, o.cache ? [o.cache] : []);
      writes.push(JSON.parse(init.body));
      return o.upsertFail ? J(500, { message: "write failed", code: "42501" }) : new Response(null, { status: 201 });
    }
    throw new Error("unerwarteter Aufruf: " + method + " " + url);
  };
  await import(pathToFileURL(FILES[fn]).href + "?n=" + (++seq));
  const call = (init, p = "") => handler(new Request("https://f.test/" + p, init));
  let status = "PASS", detail = "";
  try { await run({ call, calls, writes }); } catch (e) { status = "FAIL"; detail = e.message.split("\n")[0]; }
  results.push({ id, name, status, detail });
}
const post = (tok, body) => ({ method: "POST", headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body === undefined ? undefined : (typeof body === "string" ? body : JSON.stringify(body)) });
const imp = (tok, body) => ({ method: "POST", headers: { "Content-Type": "application/json", ...(tok ? { "x-export-token": tok } : {}) }, body: typeof body === "string" ? body : JSON.stringify(body) });
const js = r => r.json();
const CACHE = { payload: { npcs: [{ id: "a1", name: "Aniq" }], rels: [] }, fetched_at: "2026-12-19T10:00:00Z" };
const GOOD = { npcs: [{ id: "a1", name: "Aniq" }], rels: [{ id: "e1", vonIds: ["a1"], nachIds: [] }] };

// ---- brain-proxy ----
await scenario("F01", "brain-proxy", "OPTIONS: 200, CORS-Header nur für die erlaubte Herkunft", {}, async ({ call }) => {
  const r = await call({ method: "OPTIONS" }); assert.equal(r.status, 200);
  assert.equal(r.headers.get("access-control-allow-origin"), "https://luciusgr.github.io"); assert.equal(r.headers.get("vary"), "Origin");
});
await scenario("F02", "brain-proxy", "GET: 405", {}, async ({ call }) => { assert.equal((await call({ method: "GET" })).status, 405); });
await scenario("F03", "brain-proxy", "Ohne Authorization: 401, keine Aufrufe", {}, async ({ call, calls }) => { assert.equal((await call(post(null, {}))).status, 401); assert.equal(calls.length, 0); });
await scenario("F04", "brain-proxy", "Ungültiges JWT: 401, Cache wird nicht gelesen", {}, async ({ call, calls }) => { assert.equal((await call(post("muell", {}))).status, 401); assert.ok(!calls.some(c => c.includes("brain_cache"))); });
await scenario("F05", "brain-proxy", "Spieler (kein ST): 403, Cache wird nicht gelesen", {}, async ({ call, calls }) => { assert.equal((await call(post("good-player", {}))).status, 403); assert.ok(!calls.some(c => c.includes("brain_cache"))); });
await scenario("F06", "brain-proxy", "ST: liefert npcs/rels, fetched_at, source=brain", { cache: CACHE }, async ({ call }) => {
  const r = await call(post("good-st", { refresh: false })); const j = await js(r);
  assert.equal(r.status, 200); assert.equal(j.source, "brain"); assert.equal(j.fetched_at, CACHE.fetched_at); assert.equal(j.npcs[0].id, "a1"); assert.deepEqual(j.rels, []);
});
await scenario("F07", "brain-proxy", "refresh=true liest nur und schreibt nichts", { cache: CACHE }, async ({ call, writes }) => { assert.equal((await call(post("good-st", { refresh: true }))).status, 200); assert.equal(writes.length, 0); });
await scenario("F08", "brain-proxy", "Leerer Cache: 404 brain_empty mit Hinweis", {}, async ({ call }) => { const r = await call(post("good-st", {})); assert.equal(r.status, 404); assert.equal((await js(r)).error, "brain_empty"); });
await scenario("F09", "brain-proxy", "Rollenprüfung schlägt technisch fehl: 500, kein Cache-Zugriff", { isStError: true, cache: CACHE }, async ({ call, calls }) => { const r = await call(post("good-st", {})); assert.equal(r.status, 500); assert.equal((await js(r)).error, "role_check_failed"); assert.ok(!calls.some(c => c.includes("brain_cache"))); });
await scenario("F10", "brain-proxy", "Fehlende Umgebung: 500 config_missing", { env: { SUPABASE_SERVICE_ROLE_KEY: null } }, async ({ call }) => { const r = await call(post("good-st", {})); assert.equal(r.status, 500); assert.equal((await js(r)).error, "config_missing"); });
await scenario("F11", "brain-proxy", "Kaputtes JSON im Body schadet nicht", { cache: CACHE }, async ({ call }) => { assert.equal((await call(post("good-st", "{kaputt"))).status, 200); });

// ---- brain-import ----
await scenario("F20", "brain-import", "GET: 405", {}, async ({ call }) => { assert.equal((await call({ method: "GET" })).status, 405); });
await scenario("F21", "brain-import", "Ohne Token: 401, nichts geschrieben", {}, async ({ call, writes }) => { assert.equal((await call(imp(null, GOOD))).status, 401); assert.equal(writes.length, 0); });
await scenario("F22", "brain-import", "Falsches Token: 401", {}, async ({ call, writes }) => { assert.equal((await call(imp("x".repeat(40), GOOD))).status, 401); assert.equal(writes.length, 0); });
await scenario("F23", "brain-import", "Secret fehlt oder zu kurz: 503", { env: { EXPORT_TOKEN: "kurz" } }, async ({ call }) => { assert.equal((await call(imp("kurz", GOOD))).status, 503); });
await scenario("F24", "brain-import", "Gültige Nutzlast: 200, Upsert id=1 mit npcs und rels", {}, async ({ call, writes }) => {
  const r = await call(imp(TOKEN, GOOD)); const j = await js(r); assert.equal(r.status, 200); assert.equal(j.npcs, 1); assert.equal(j.rels, 1);
  assert.equal(writes.length, 1); assert.equal(writes[0].id, 1); assert.equal(writes[0].payload.npcs[0].name, "Aniq"); assert.ok(writes[0].fetched_at);
});
await scenario("F25", "brain-import", "Kein JSON: 400", {}, async ({ call, writes }) => { assert.equal((await call(imp(TOKEN, "{kaputt"))).status, 400); assert.equal(writes.length, 0); });
await scenario("F26", "brain-import", "Leere Figurenliste wird abgelehnt (schützt den Cache vor Leerlauf)", {}, async ({ call, writes }) => { assert.equal((await call(imp(TOKEN, { npcs: [], rels: [] }))).status, 400); assert.equal(writes.length, 0); });
await scenario("F27", "brain-import", "Figur ohne id: 400", {}, async ({ call, writes }) => { assert.equal((await call(imp(TOKEN, { npcs: [{ name: "x" }], rels: [] }))).status, 400); assert.equal(writes.length, 0); });
await scenario("F28", "brain-import", "Kante ohne vonIds: 400", {}, async ({ call, writes }) => { assert.equal((await call(imp(TOKEN, { npcs: GOOD.npcs, rels: [{ id: "e" }] }))).status, 400); assert.equal(writes.length, 0); });
await scenario("F29", "brain-import", "Zu große Nutzlast: 413", {}, async ({ call, writes }) => { assert.equal((await call(imp(TOKEN, { npcs: GOOD.npcs, rels: [], pad: "x".repeat(2_100_000) }))).status, 413); assert.equal(writes.length, 0); });
await scenario("F30", "brain-import", "Schreibfehler der Datenbank: 500", { upsertFail: true }, async ({ call }) => { assert.equal((await call(imp(TOKEN, GOOD))).status, 500); });
await scenario("F31", "brain-import", "Das Token taucht in keiner Antwort auf", {}, async ({ call }) => { for (const t of [TOKEN, "x".repeat(40)]) assert.ok(!(await (await call(imp(t, GOOD))).text()).includes(TOKEN)); });

for (const r of results) console.log(`${r.id}\t${r.status}\t${r.name}${r.detail ? "\t" + r.detail : ""}`);
console.log(`\nSUMMARY total=${results.length} pass=${results.filter(r => r.status === "PASS").length} fail=${results.filter(r => r.status === "FAIL").length}`);
process.exit(results.some(r => r.status === "FAIL") ? 1 : 0);
