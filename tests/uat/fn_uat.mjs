// UAT der Edge Functions brain-proxy (ST liest die Karte) und brain-import (Brain schiebt den Cache nach) gegen gespielte Supabase-Antworten (Node, Deno-Shim)
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = HERE + "/out"; fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(OUT + "/web-push-stub.mjs", 'export default { setVapidDetails(s, pub, prv) { globalThis.__push.vapid = { s, pub, prv }; }, async sendNotification(sub, msg, opt) { globalThis.__push.sent.push({ sub, msg, opt }); const f = globalThis.__push.fail && globalThis.__push.fail[sub.endpoint]; if (f) { const e = new Error("push"); e.statusCode = f; throw e; } return { statusCode: 201 }; } };');
const load = name => { const f = OUT + "/" + name + ".ts"; fs.writeFileSync(f, fs.readFileSync(path.resolve(HERE, "../../supabase/functions/" + name + "/index.ts"), "utf8").replace("npm:@supabase/supabase-js@2.45.4", "@supabase/supabase-js").replace("npm:web-push@3.6.7", "./web-push-stub.mjs")); return f; };
const FILES = { "brain-proxy": load("brain-proxy"), "brain-import": load("brain-import"), "spielerkarte-export": load("spielerkarte-export"), "wiki-export": load("wiki-export"), "spielerkarte-restore": load("spielerkarte-restore"), "brain-changes": load("brain-changes"), "brain-apply": load("brain-apply"), "st-karte-sync": load("st-karte-sync"), "account-admin": load("account-admin"), "push": load("push") };
const URL_ = "https://proj.supabase.co", TOKEN = "t".repeat(40);
const results = [];
let seq = 0;

async function scenario(id, fn, name, opts, run) {
  const calls = [], writes = [];
  const o = Object.assign({ env: {}, cache: null, isStError: false, upsertFail: false, tables: {}, failTable: null, storageMissing: false, gh: 204 }, opts);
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
    if (url.startsWith(URL_ + "/rest/v1/rpc/st_sync_export")) return J(200, o.sync);
    if (url.startsWith(URL_ + "/rest/v1/rpc/st_sync_apply")) { writes.push({ table: "rpc:st_sync_apply", body: JSON.parse(init.body) }); return o.syncError ? J(o.syncError === "40001" ? 500 : 400, { message: "Eintrag wurde inzwischen geändert.", code: o.syncError }) : J(200, { ok: true, written: 1, logged: 0 }); }
    if (url.startsWith(URL_ + "/rest/v1/rpc/is_member")) return J(200, tok === "good-st" || tok === "good-player");
    if (url.startsWith(URL_ + "/rest/v1/rpc/push_recipients")) { writes.push({ table: "rpc:push_recipients", body: JSON.parse(init.body) }); return J(200, o.targets || []); }
    if (url.startsWith(URL_ + "/rest/v1/rpc/is_st")) return o.isStError ? J(500, { message: "boom" }) : J(200, tok === "good-st");
    if (url.startsWith(URL_ + "/rest/v1/brain_cache")) {
      if (method === "GET") return J(200, o.cache ? [o.cache] : []);
      writes.push(JSON.parse(init.body));
      return o.upsertFail ? J(500, { message: "write failed", code: "42501" }) : new Response(null, { status: 201 });
    }
    if (url.startsWith("https://api.github.com/")) { writes.push({ method, table: "github", url, headers: Object.fromEntries(hdr), body: init.body ? JSON.parse(init.body) : null }); return o.gh === 204 ? new Response(null, { status: 204 }) : J(o.gh, { message: "Bad credentials" }); }
    const sm = url.match(/\/storage\/v1\/object\/(?:authenticated\/)?documents\/(.+)$/);
    if (sm) {
      if (method === "GET") return o.storageMissing ? J(404, { message: "not found" }) : new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "Content-Type": "image/jpeg" } });
      writes.push({ method, table: "storage", url, body: decodeURIComponent(sm[1]) });
      return J(200, { Key: "documents/" + sm[1] });
    }
    if (url.startsWith(URL_ + "/auth/v1/admin/users")) {
      const idm = url.match(/admin\/users\/([0-9a-f-]{36})/), body = init.body ? JSON.parse(init.body) : null;
      if (method === "GET") return J(200, { users: o.authUsers || [], aud: "authenticated" });
      writes.push({ method, table: "auth", url, body });
      if (method === "POST") return o.createError ? J(422, { msg: o.createError, code: "email_exists" }) : J(200, { id: "99999999-9999-4999-8999-999999999999", email: body.email });
      if (method === "PUT") return o.updateError ? J(404, { msg: "User not found" }) : J(200, { id: idm[1] });
      if (method === "DELETE") return J(200, {});
    }
    const tm = url.match(/\/rest\/v1\/(player_map_nodes|player_map_edges|map_positions|profiles|characters|document_links|documents|st_map_changes|wiki_categories|wiki_pages|sessions|push_subscriptions)/);
    if (tm) {
      const tb = tm[1];
      if (method === "GET") return J(200, o.tables[tb] || []);
      writes.push({ method, table: tb, url, body: init.body ? JSON.parse(init.body) : null });
      return o.failTable === tb ? J(500, { message: "write failed", code: "42501" }) : new Response(null, { status: 201 });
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
const RULES = [{ slug: "grundregeln-proben", titel: "Grundregeln: Proben", kategorie: "regeln", quellen: ["V5 Grundregelwerk S. 120"], text: "Würfelpool aus Attribut und Fertigkeit." }];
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
const CACHE_R = { payload: { ...CACHE.payload, rules: RULES }, fetched_at: CACHE.fetched_at };
await scenario("F12", "brain-proxy", "Standardantwort enthält keine Regelseiten (ST-Karte bleibt klein)", { cache: CACHE_R }, async ({ call }) => { const j = await js(await call(post("good-st", {}))); assert.equal(j.rules, undefined); assert.equal(j.npcs.length, 1); });
await scenario("F13", "brain-proxy", "part=rules: ST bekommt nur rules, fetched_at, source", { cache: CACHE_R }, async ({ call }) => { const r = await call(post("good-st", { part: "rules" })); const j = await js(r); assert.equal(r.status, 200); assert.equal(j.rules[0].slug, "grundregeln-proben"); assert.equal(j.npcs, undefined); assert.equal(j.source, "brain"); });
await scenario("F14", "brain-proxy", "part=rules ohne Regelseiten im Cache: 404 rules_empty", { cache: CACHE }, async ({ call }) => { const r = await call(post("good-st", { part: "rules" })); assert.equal(r.status, 404); assert.equal((await js(r)).error, "rules_empty"); });
await scenario("F15", "brain-proxy", "part=rules als Spieler: 403, Cache wird nicht gelesen", { cache: CACHE_R }, async ({ call, calls }) => { assert.equal((await call(post("good-player", { part: "rules" }))).status, 403); assert.ok(!calls.some(c => c.includes("brain_cache"))); });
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
await scenario("F29", "brain-import", "Zu große Nutzlast: 413", {}, async ({ call, writes }) => { assert.equal((await call(imp(TOKEN, { npcs: GOOD.npcs, rels: [], pad: "x".repeat(4_100_000) }))).status, 413); assert.equal(writes.length, 0); });
await scenario("F32", "brain-import", "Mit rules: 200, rules im Upsert und in der Antwort gezählt", {}, async ({ call, writes }) => {
  const r = await call(imp(TOKEN, { ...GOOD, rules: RULES })); const j = await js(r); assert.equal(r.status, 200); assert.equal(j.rules, 1);
  assert.equal(writes[0].payload.rules[0].slug, "grundregeln-proben");
});
await scenario("F33", "brain-import", "Ohne rules bleiben die gespeicherten Regelseiten erhalten", { cache: { payload: { npcs: [], rels: [], rules: RULES }, fetched_at: "2026-12-19T10:00:00Z" } }, async ({ call, writes }) => {
  assert.equal((await call(imp(TOKEN, GOOD))).status, 200); assert.equal(writes[0].payload.rules.length, 1);
});
await scenario("F34", "brain-import", "Regelseite ohne text oder quellen, rules keine Liste: 400, nichts geschrieben", {}, async ({ call, writes }) => {
  assert.equal((await call(imp(TOKEN, { ...GOOD, rules: [{ slug: "x", titel: "x", quellen: [] }] }))).status, 400);
  assert.equal((await call(imp(TOKEN, { ...GOOD, rules: "x" }))).status, 400); assert.equal(writes.length, 0);
});
await scenario("F30", "brain-import", "Schreibfehler der Datenbank: 500", { upsertFail: true }, async ({ call }) => { assert.equal((await call(imp(TOKEN, GOOD))).status, 500); });
await scenario("F31", "brain-import", "Das Token taucht in keiner Antwort auf", {}, async ({ call }) => { for (const t of [TOKEN, "x".repeat(40)]) assert.ok(!(await (await call(imp(t, GOOD))).text()).includes(TOKEN)); });

const L1 = "66666666-6666-4666-8666-666666666666", D1 = "77777777-7777-4777-8777-777777777777", D2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const N1 = "11111111-1111-4111-8111-111111111111", N2 = "22222222-2222-4222-8222-222222222222", E1 = "33333333-3333-4333-8333-333333333333", U1 = "44444444-4444-4444-8444-444444444444";
// ---- spielerkarte-export (Vollabzug) ----
const exp = tok => ({ method: "GET", headers: tok ? { "x-export-token": tok } : {} });
await scenario("F40", "spielerkarte-export", "Ohne Token: 401", {}, async ({ call }) => { assert.equal((await call(exp(null))).status, 401); });
await scenario("F41", "spielerkarte-export", "Vollabzug: Format /2, Knoten, Kanten und Positionen (nur scope player)", { tables: { player_map_nodes: [{ id: N1, label: "Aniq" }], player_map_edges: [], map_positions: [{ node_key: N1, x: 1, y: 2 }] } }, async ({ call, calls, writes }) => {
  const r = await call(exp(TOKEN)); const j = await js(r); assert.equal(r.status, 200); assert.equal(j.format, "kbn-spielerkarte/2");
  assert.equal(j.nodes.length, 1); assert.equal(j.positions[0].x, 1); assert.equal(writes.length, 0);
  assert.ok(calls.some(c => c.includes("map_positions") && c.includes("scope=eq.player")), calls.join(","));
  assert.ok(calls.find(c => c.includes("player_map_nodes")).includes("character_id") && calls.find(c => c.includes("player_map_nodes")).includes("created_at"));
});
await scenario("F43", "spielerkarte-export", "Verknüpfte Dokumente: Verknüpfungen (nur scope player), Dokumentzeile und Datei als Base64", { tables: { player_map_nodes: [], player_map_edges: [], map_positions: [], document_links: [{ id: L1, document_id: D1, node_key: N1, label: "Aniq" }], documents: [{ id: D1, title: "Bild", storage_path: "u/bild.jpg", size_bytes: 3, file_name: "bild.jpg", content_type: "image/jpeg", draft: false }] } }, async ({ call, calls }) => {
  const j = await js(await call(exp(TOKEN))); assert.equal(j.document_links.length, 1); assert.equal(j.documents[0].file_b64, "AQID"); assert.ok(!j.documents[0].file_skipped);
  assert.ok(calls.some(c => c.includes("document_links") && c.includes("scope=eq.player")), calls.join(","));
});
await scenario("F44", "spielerkarte-export", "Zu große oder fehlende Datei: Eintrag bleibt, ohne Inhalt, mit file_skipped", { storageMissing: true, tables: { player_map_nodes: [], player_map_edges: [], map_positions: [], document_links: [{ id: L1, document_id: D1, node_key: N1, label: "x" }], documents: [{ id: D1, title: "Bild", storage_path: "u/bild.jpg", size_bytes: 3, file_name: "b", content_type: "image/jpeg", draft: false }, { id: D2, title: "Groß", storage_path: "u/gross.pdf", size_bytes: 9_000_000, file_name: "g", content_type: "application/pdf", draft: false }] } }, async ({ call }) => {
  const j = await js(await call(exp(TOKEN))); assert.equal(j.documents.length, 2); assert.ok(j.documents.every(x => x.file_b64 === null && x.file_skipped));
});
await scenario("F42", "spielerkarte-export", "Der Abzug schreibt nichts und lehnt POST ab", {}, async ({ call }) => { assert.equal((await call({ method: "POST", headers: { "x-export-token": TOKEN } })).status, 405); });

// ---- wiki-export ----
await scenario("F45", "wiki-export", "Ohne Token: 401, falsches Token: 401, POST: 405", {}, async ({ call }) => { assert.equal((await call(exp(null))).status, 401); assert.equal((await call(exp("x".repeat(40)))).status, 401); assert.equal((await call({ method: "POST", headers: { "x-export-token": TOKEN } })).status, 405); });
await scenario("F46", "wiki-export", "Abzug: Format kbn-wiki/1 mit Kategorien und Seiten (auch st_only), schreibt nichts", { tables: { wiki_categories: [{ id: N1, name: "Regeln", sort: 1, st_only: false }], wiki_pages: [{ id: N2, category_id: N1, title: "Hunger", tags: [], body: "Text", st_only: true }] } }, async ({ call, writes }) => {
  const r = await call(exp(TOKEN)); const j = await js(r); assert.equal(r.status, 200); assert.equal(j.format, "kbn-wiki/1");
  assert.equal(j.categories.length, 1); assert.equal(j.pages[0].st_only, true); assert.equal(writes.length, 0);
});

// ---- spielerkarte-restore ----
const FILE = { format: "kbn-spielerkarte/2", nodes: [
  { id: N1, label: "Aniq", type: "Ghoul", sect: "", is_pc: false, tags: ["a"], description: "Text", character_id: null, created_by: U1, created_at: "2026-12-01T10:00:00Z", updated_at: "x" },
  { id: N2, label: "Lena", type: "", sect: "Camarilla", is_pc: true, tags: [], description: "", character_id: null, created_by: null, created_at: "2026-12-01T10:00:00Z", updated_at: "x" } ],
  edges: [{ id: E1, from_node: N1, to_node: N2, label: "kennt", direction: "mutual", description: "d", created_by: U1, created_at: "2026-12-01T10:00:00Z" }],
  positions: [{ node_key: N1, x: 10, y: 20, updated_at: "x" }] };
const rst = (tok, over = {}) => ({ method: "POST", headers: { "Content-Type": "application/json", ...(tok ? { "x-export-token": tok } : {}) }, body: JSON.stringify({ data: FILE, ...over }) });
await scenario("F50", "spielerkarte-restore", "Ohne Token: 401, nichts gelesen oder geschrieben", {}, async ({ call, calls, writes }) => { assert.equal((await call(rst(null, { apply: true }))).status, 401); assert.equal(calls.length, 0); assert.equal(writes.length, 0); });
await scenario("F51", "spielerkarte-restore", "Trockenlauf (ohne apply): Zusammenfassung, nichts geschrieben", { tables: { player_map_nodes: [{ id: N1, label: "Aniq" }, { id: "99999999-9999-4999-8999-999999999999", label: "Neu" }] } }, async ({ call, writes }) => {
  const r = await call(rst(TOKEN, { replace: true })); const j = await js(r); assert.equal(r.status, 200); assert.equal(j.applied, false);
  assert.equal(j.nodes.new, 1); assert.equal(j.nodes.overwritten, 1); assert.deepEqual(j.nodes.deleted, ["Neu"]); assert.equal(writes.length, 0);
});
await scenario("F52", "spielerkarte-restore", "apply ohne replace: schreibt alles, löscht nichts, unbekannte Konten werden null", {}, async ({ call, writes }) => {
  const r = await call(rst(TOKEN, { apply: true })); const j = await js(r); assert.equal(r.status, 200); assert.equal(j.applied, true);
  assert.ok(writes.every(w => w.method !== "DELETE")); const nodes = writes.find(w => w.table === "player_map_nodes").body;
  assert.equal(nodes.length, 2); assert.equal(nodes[0].created_by, null); assert.equal(nodes[0].description, "Text");
  assert.equal(writes.find(w => w.table === "player_map_edges").body[0].direction, "mutual");
  assert.deepEqual(writes.find(w => w.table === "map_positions").body, [{ scope: "player", node_key: N1, x: 10, y: 20 }]);
});
await scenario("F53", "spielerkarte-restore", "Bekanntes Konto bleibt als created_by erhalten", { tables: { profiles: [{ id: U1 }] } }, async ({ call, writes }) => { await call(rst(TOKEN, { apply: true })); assert.equal(writes.find(w => w.table === "player_map_nodes").body[0].created_by, U1); });
await scenario("F54", "spielerkarte-restore", "replace+apply: löscht Kanten und Knoten, die nicht in der Datei stehen, samt Positionen", { tables: { player_map_nodes: [{ id: N1, label: "Aniq" }, { id: "99999999-9999-4999-8999-999999999999", label: "Neu" }], player_map_edges: [{ id: "88888888-8888-4888-8888-888888888888" }] } }, async ({ call, writes }) => {
  const j = await js(await call(rst(TOKEN, { apply: true, replace: true }))); assert.equal(j.applied, true);
  const dels = writes.filter(w => w.method === "DELETE").map(w => w.table); assert.deepEqual(dels, ["player_map_edges", "player_map_nodes", "map_positions"]);
  assert.ok(writes.find(w => w.method === "DELETE" && w.table === "player_map_nodes").url.includes("99999999"));
});
await scenario("F55", "spielerkarte-restore", "Falsches Format, doppelte Namen, Kante mit unbekanntem Ende: 400, nichts geschrieben", {}, async ({ call, writes }) => {
  const bads = [{ ...FILE, format: "kbn-spielerkarte/1" }, { ...FILE, nodes: [FILE.nodes[0], { ...FILE.nodes[1], label: "ANIQ" }] }, { ...FILE, edges: [{ ...FILE.edges[0], to_node: "55555555-5555-4555-8555-555555555555" }] }, { ...FILE, edges: [{ ...FILE.edges[0], direction: "quer" }] }];
  for (const data of bads) { const r = await call({ method: "POST", headers: { "x-export-token": TOKEN }, body: JSON.stringify({ data, apply: true }) }); assert.equal(r.status, 400); }
  assert.equal(writes.length, 0);
});
await scenario("F56", "spielerkarte-restore", "Schreibfehler: 500 mit Schritt, Antwort ohne Token", { failTable: "player_map_edges" }, async ({ call }) => { const r = await call(rst(TOKEN, { apply: true })); const tx = await r.text(); assert.equal(r.status, 500); assert.match(tx, /Kanten schreiben/); assert.ok(!tx.includes(TOKEN)); });

const DOCS = { documents: [{ id: D1, title: "Bild", description: "", storage_path: "u/bild.jpg", file_name: "bild.jpg", content_type: "image/jpeg", size_bytes: 3, draft: false, uploader_id: U1, created_at: "2026-12-01T10:00:00Z", file_b64: "AQID" }], document_links: [{ id: L1, document_id: D1, node_key: N1, label: "Aniq", created_by: U1, created_at: "2026-12-01T10:00:00Z" }] };
const rstD = (over = {}, data = {}) => rst(TOKEN, { data: { ...FILE, ...DOCS, ...data }, ...over });
await scenario("F57", "spielerkarte-restore", "Mit Dokumenten: Datei hochgeladen, Dokumentzeile und Verknüpfung geschrieben; fehlendes Konto -> ST-Konto als Ersatz", { tables: { profiles: [{ id: "99999999-9999-4999-8999-999999999999", role: "st" }] } }, async ({ call, writes }) => {
  const j = await js(await call(rstD({ apply: true }))); assert.equal(j.applied, true); assert.equal(j.documents.in_file, 1);
  assert.ok(writes.some(w => w.table === "storage" && w.body === "u/bild.jpg"));
  const doc = writes.find(w => w.table === "documents").body; assert.equal(doc.id, D1); assert.equal(doc.uploader_id, "99999999-9999-4999-8999-999999999999");
  const lk = writes.find(w => w.table === "document_links").body[0]; assert.equal(lk.scope, "player"); assert.equal(lk.node_key, N1);
});
await scenario("F58", "spielerkarte-restore", "Trockenlauf mit Dokumenten schreibt nichts", {}, async ({ call, writes }) => { const j = await js(await call(rstD({ apply: false }))); assert.equal(j.applied, false); assert.equal(j.documents.links_in_file, 1); assert.equal(writes.length, 0); });
await scenario("F59", "spielerkarte-restore", "Kopie ohne Dokumentfelder (alt): Dokumente und Verknüpfungen bleiben unberührt, auch mit replace", { tables: { document_links: [{ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }] } }, async ({ call, writes }) => { await call(rst(TOKEN, { apply: true, replace: true })); assert.ok(!writes.some(w => ["documents", "document_links", "storage"].includes(w.table))); });
await scenario("F60", "spielerkarte-restore", "replace: Verknüpfungen der Spielerkarte, die nicht in der Datei stehen, werden gelöscht; Dokumente nie", { tables: { profiles: [{ id: U1, role: "st" }], document_links: [{ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }, { id: L1 }] } }, async ({ call, writes }) => {
  await call(rstD({ apply: true, replace: true })); const del = writes.filter(w => w.method === "DELETE" && w.table === "document_links"); assert.equal(del.length, 1, JSON.stringify(writes.map(w => w.method + w.table))); assert.ok(del[0].url.includes("bbbbbbbb")); assert.ok(!del[0].url.includes(L1));
  assert.ok(!writes.some(w => w.method === "DELETE" && w.table === "documents"));
});
await scenario("F61", "spielerkarte-restore", "Verknüpfung mit unbekanntem Dokument oder Pfad mit ..: 400, nichts geschrieben", {}, async ({ call, writes }) => {
  for (const data of [{ document_links: [{ ...DOCS.document_links[0], document_id: D2 }] }, { documents: [{ ...DOCS.documents[0], storage_path: "../x" }] }]) { assert.equal((await call(rstD({ apply: true }, data))).status, 400); }
  assert.equal(writes.length, 0);
});

// ---- brain-changes (Website <-> Brain-Workflow) ----
const C1 = "cccccccc-cccc-4ccc-8ccc-cccccccccccc", C2 = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const PEND = [{ id: C1, kind: "npc_update", target: "a1", target_label: "Aniq", payload: { Status: "Tot" }, before: { Status: "Aktiv" }, created_at: "2026-12-19T10:00:00Z" }];
const bc = (tok, body) => body === undefined ? { method: "GET", headers: tok ? { "x-export-token": tok } : {} } : { method: "POST", headers: { "Content-Type": "application/json", ...(tok ? { "x-export-token": tok } : {}) }, body: JSON.stringify(body) };
await scenario("F70", "brain-changes", "Ohne oder mit falschem Token: 401, nichts gelesen; Token fehlt in der Umgebung: 503", {}, async ({ call, calls }) => {
  assert.equal((await call(bc(null))).status, 401); assert.equal((await call(bc("x".repeat(40)))).status, 401); assert.equal(calls.length, 0);
});
await scenario("F71", "brain-changes", "Token nicht gesetzt: 503", { env: { EXPORT_TOKEN: null } }, async ({ call }) => { assert.equal((await call(bc(TOKEN))).status, 503); });
await scenario("F72", "brain-changes", "GET: offene Vormerkungen (nur pending) im Format kbn-brain-changes/1, schreibt nichts", { tables: { st_map_changes: PEND } }, async ({ call, calls, writes }) => {
  const r = await call(bc(TOKEN)); const j = await js(r); assert.equal(r.status, 200); assert.equal(j.format, "kbn-brain-changes/1"); assert.equal(j.changes[0].id, C1);
  assert.ok(calls.some(c => c.includes("status=eq.pending"))); assert.equal(writes.length, 0);
});
await scenario("F73", "brain-changes", "POST: ok setzt applied (nur pending), Konflikt und Fehler setzen nur den Hinweis", {}, async ({ call, writes }) => {
  const r = await call(bc(TOKEN, { results: [{ id: C1, status: "ok", note: "x" }, { id: C2, status: "konflikt", note: "Clan weicht ab" }] })); const j = await js(r);
  assert.equal(r.status, 200); assert.deepEqual(j.applied, [C1]); assert.deepEqual(j.open, [C2]);
  const w = writes.filter(x => x.table === "st_map_changes"); assert.equal(w.length, 2); assert.equal(w[0].method, "PATCH");
  assert.equal(w[0].body.status, "applied"); assert.ok(w[0].body.applied_at); assert.equal(w[1].body.status, undefined); assert.equal(w[1].body.note, "Konflikt: Clan weicht ab");
  assert.ok(w.every(x => x.url.includes("status=eq.pending")), "nur offene Zeilen");
});
await scenario("F74", "brain-changes", "POST mit ungültiger Nutzlast: 400, nichts geschrieben", {}, async ({ call, writes }) => {
  for (const b of [{}, { results: "x" }, { results: [{ id: "keine-uuid", status: "ok" }] }, { results: [{ id: C1, status: "geloescht" }] }]) assert.equal((await call(bc(TOKEN, b))).status, 400);
  assert.equal((await call({ method: "POST", headers: { "x-export-token": TOKEN }, body: "{kaputt" })).status, 400); assert.equal(writes.length, 0);
  assert.equal((await call({ method: "DELETE", headers: { "x-export-token": TOKEN } })).status, 405);
});
await scenario("F75", "brain-changes", "Schreibfehler: 500, Antwort ohne Token", { failTable: "st_map_changes" }, async ({ call }) => { const r = await call(bc(TOKEN, { results: [{ id: C1, status: "ok" }] })); const tx = await r.text(); assert.equal(r.status, 500); assert.ok(!tx.includes(TOKEN)); });

// ---- brain-apply (Knopf) ----
const ENV_GH = { BRAIN_DISPATCH_TOKEN: "g".repeat(40) };
await scenario("F76", "brain-apply", "Ohne Anmeldung, ungültiges JWT oder Spieler: 401/403, GitHub wird nicht aufgerufen", { env: ENV_GH }, async ({ call, writes }) => {
  assert.equal((await call(post(null, {}))).status, 401); assert.equal((await call(post("muell", {}))).status, 401); assert.equal((await call(post("good-player", {}))).status, 403);
  assert.equal((await call({ method: "GET" })).status, 405); assert.equal(writes.length, 0);
});
await scenario("F77", "brain-apply", "ST: startet den Workflow brain-apply.yml auf main im Brain-Repo mit Bearer-Token", { env: ENV_GH }, async ({ call, writes }) => {
  const r = await call(post("good-st", {})); assert.equal(r.status, 200); assert.equal((await js(r)).started, true);
  const g = writes.find(w => w.table === "github"); assert.equal(g.method, "POST"); assert.equal(g.url, "https://api.github.com/repos/LuciusGR/vtm-brain/actions/workflows/brain-apply.yml/dispatches");
  assert.equal(g.headers.authorization, "Bearer " + ENV_GH.BRAIN_DISPATCH_TOKEN); assert.deepEqual(g.body, { ref: "main" });
});
await scenario("F78", "brain-apply", "Token fehlt: 503 mit Hinweis; GitHub lehnt ab: 502 ohne Token in der Antwort", {}, async ({ call, writes }) => {
  const r = await call(post("good-st", {})); assert.equal(r.status, 503); assert.equal((await js(r)).error, "dispatch_token_missing"); assert.equal(writes.length, 0);
});
await scenario("F79", "brain-apply", "GitHub antwortet 401: 502, Token steht nicht in der Antwort", { env: ENV_GH, gh: 401 }, async ({ call }) => {
  const r = await call(post("good-st", {})); const tx = await r.text(); assert.equal(r.status, 502); assert.match(tx, /dispatch_failed/); assert.ok(!tx.includes(ENV_GH.BRAIN_DISPATCH_TOKEN));
});

// ---- st-karte-sync ----
const SY = { format: "kbn-st-karte/1", figures: [{ id: "a1", expect: null, archived: false, set: { name: "Aniq" } }], relations: [], log: [], summary: { konflikte: 0 } };
await scenario("F100", "st-karte-sync", "Ohne oder mit falschem Token (auch mit ST-Anmeldung): 401, Datenbank wird nicht angesprochen; PUT: 405", {}, async ({ call, calls }) => {
  for (const r of [exp(null), exp("x".repeat(40)), post("good-st", SY), imp("x".repeat(40), SY)]) assert.equal((await call(r)).status, 401);
  assert.equal((await call({ method: "PUT" })).status, 405); assert.equal(calls.length, 0);
});
await scenario("F101", "st-karte-sync", "Token fehlt in der Umgebung oder ist zu kurz: 503", { env: { EXPORT_TOKEN: "kurz" } }, async ({ call }) => { assert.equal((await call(exp("kurz"))).status, 503); });
await scenario("F102", "st-karte-sync", "GET: liefert den Export unverändert und schreibt nichts", { sync: { format: "kbn-st-karte/1", figures: [{ id: "a1" }], relations: [] } }, async ({ call, writes }) => { const r = await call(exp(TOKEN)); assert.equal(r.status, 200); assert.equal((await js(r)).figures[0].id, "a1"); assert.equal(writes.length, 0); });
await scenario("F103", "st-karte-sync", "POST: gibt Figuren, Beziehungen, Protokoll und Zusammenfassung an st_sync_apply weiter", {}, async ({ call, writes }) => { const r = await call(imp(TOKEN, SY)); assert.equal(r.status, 200); assert.equal((await js(r)).written, 1); assert.deepEqual(writes[0].body.p, SY); });
await scenario("F104", "st-karte-sync", "POST: falsches Format, kein JSON, fehlende oder zu lange Liste: 400; zu groß: 413; nichts geschrieben", {}, async ({ call, writes }) => {
  for (const b of ["{kaputt", { ...SY, format: "x" }, { ...SY, relations: undefined }, { ...SY, figures: Array(501).fill({}) }]) assert.equal((await call(imp(TOKEN, b))).status, 400);
  assert.equal((await call(imp(TOKEN, { ...SY, pad: "x".repeat(4_100_000) }))).status, 413); assert.equal(writes.length, 0);
});
await scenario("F105", "st-karte-sync", "Zeile inzwischen geändert (40001): 409", { syncError: "40001" }, async ({ call }) => { const r = await call(imp(TOKEN, SY)); assert.equal(r.status, 409); assert.ok(!(await r.text()).includes(TOKEN)); });
await scenario("F106", "st-karte-sync", "Datenbank lehnt den Inhalt ab: 400", { syncError: "23503" }, async ({ call }) => { assert.equal((await call(imp(TOKEN, SY))).status, 400); });

// ---- account-admin ----
const SELF = "11111111-1111-1111-1111-111111111111", OTHER = "22222222-2222-2222-2222-222222222222";
const aa = (tok, body) => post(tok, body), pw = "geheim123";
await scenario("F80", "account-admin", "Ohne Anmeldung, ungültiges JWT oder Spieler: 401/403, keine Konto-Aufrufe", {}, async ({ call, calls }) => {
  assert.equal((await call(aa(null, { action: "list" }))).status, 401); assert.equal((await call(aa("muell", { action: "list" }))).status, 401); assert.equal((await call(aa("good-player", { action: "list" }))).status, 403);
  assert.equal((await call({ method: "GET" })).status, 405); assert.ok(!calls.some(c => c.includes("/auth/v1/admin")));
});
await scenario("F81", "account-admin", "list: Benutzername aus der Pseudo-Adresse, gesperrt nur bei gültigem banned_until", { authUsers: [{ id: SELF, email: "roland@kbn.invalid", banned_until: null }, { id: OTHER, email: "lukas@kbn.invalid", banned_until: "2999-01-01T00:00:00Z" }, { id: "33333333-3333-4333-8333-333333333333", email: "alt@kbn.invalid", banned_until: "2000-01-01T00:00:00Z" }] }, async ({ call }) => {
  const j = await js(await call(aa("good-st", { action: "list" }))); assert.deepEqual(j.users.map(u => [u.username, u.banned]), [["roland", false], ["lukas", true], ["alt", false]]);
});
await scenario("F82", "account-admin", "create: legt Konto (bestätigt, Adresse @kbn.invalid) und Profil an", {}, async ({ call, writes }) => {
  const r = await call(aa("good-st", { action: "create", username: " Anna ", password: pw, display_name: "Anna", role: "player", player_kind: "optional" })); const j = await js(r);
  assert.equal(r.status, 200); assert.equal(j.username, "anna");
  const u = writes.find(w => w.table === "auth" && w.method === "POST"); assert.equal(u.body.email, "anna@kbn.invalid"); assert.equal(u.body.email_confirm, true);
  const p = writes.find(w => w.table === "profiles"); assert.deepEqual(p.body, { id: "99999999-9999-4999-8999-999999999999", display_name: "Anna", role: "player", player_kind: "optional" });
});
await scenario("F83", "account-admin", "create ST: kein player_kind im Profil", {}, async ({ call, writes }) => {
  assert.equal((await call(aa("good-st", { action: "create", username: "chef", password: pw, display_name: "Chef", role: "st", player_kind: "optional" }))).status, 200);
  assert.deepEqual(Object.keys(writes.find(w => w.table === "profiles").body).sort(), ["display_name", "id", "role"]);
});
await scenario("F84", "account-admin", "create: ungültiger Benutzername, kurzes Passwort, fehlender Name, falsche Rolle: 400, nichts geschrieben", {}, async ({ call, writes }) => {
  const ok = { action: "create", username: "anna", password: pw, display_name: "Anna", role: "player" };
  for (const bad of [{ username: "a!" }, { username: "ab" }, { username: "Anna@x.de" }, { password: "kurz" }, { display_name: " " }, { role: "admin" }]) assert.equal((await call(aa("good-st", { ...ok, ...bad }))).status, 400, JSON.stringify(bad));
  assert.equal(writes.length, 0);
});
await scenario("F85", "account-admin", "create: vergebener Benutzername: 409, kein Profil", { createError: "A user with this email address has already been registered" }, async ({ call, writes }) => {
  const r = await call(aa("good-st", { action: "create", username: "anna", password: pw, display_name: "Anna", role: "player" })); assert.equal(r.status, 409); assert.equal((await js(r)).error, "username_taken");
  assert.ok(!writes.some(w => w.table === "profiles"));
});
await scenario("F86", "account-admin", "create: scheitert das Profil, wird das Konto wieder gelöscht", { failTable: "profiles" }, async ({ call, writes }) => {
  const r = await call(aa("good-st", { action: "create", username: "anna", password: pw, display_name: "Anna", role: "player" })); assert.equal(r.status, 500); assert.equal((await js(r)).error, "profile_failed");
  assert.ok(writes.some(w => w.table === "auth" && w.method === "DELETE" && w.url.includes("99999999-9999-4999-8999-999999999999")));
});
await scenario("F87", "account-admin", "set_password: setzt per Admin-API; zu kurz oder ungültige ID: 400", {}, async ({ call, writes }) => {
  assert.equal((await call(aa("good-st", { action: "set_password", id: OTHER, password: pw }))).status, 200);
  const w = writes.find(x => x.method === "PUT"); assert.ok(w.url.endsWith(OTHER)); assert.equal(w.body.password, pw);
  assert.equal((await call(aa("good-st", { action: "set_password", id: OTHER, password: "kurz" }))).status, 400); assert.equal((await call(aa("good-st", { action: "set_password", id: "x", password: pw }))).status, 400);
});
await scenario("F88", "account-admin", "ban und unban: ban_duration gesetzt bzw. none; das eigene Konto lässt sich nicht sperren", {}, async ({ call, writes }) => {
  assert.equal((await call(aa("good-st", { action: "ban", id: SELF }))).status, 400); assert.equal(writes.length, 0);
  assert.equal((await call(aa("good-st", { action: "ban", id: OTHER }))).status, 200); assert.equal(writes[0].body.ban_duration, "876000h");
  assert.equal((await call(aa("good-st", { action: "unban", id: OTHER }))).status, 200); assert.equal(writes[1].body.ban_duration, "none");
});
await scenario("F89", "account-admin", "Unbekanntes Konto: 404; unbekannte Aktion und kaputtes JSON: 400; Passwort nie in der Antwort", { updateError: true }, async ({ call }) => {
  const r = await call(aa("good-st", { action: "set_password", id: OTHER, password: pw })); assert.equal(r.status, 404); assert.ok(!(await r.text()).includes(pw));
  assert.equal((await call(aa("good-st", { action: "loeschen", id: OTHER }))).status, 400); assert.equal((await call(aa("good-st", "{kaputt"))).status, 400);
});
// ---- push ----
const VAPID = { VAPID_PUBLIC_KEY: "B".repeat(87), VAPID_PRIVATE_KEY: "k".repeat(43) };
const dev = (id, ep) => ({ id, user_id: "22222222-2222-2222-2222-222222222222", endpoint: "https://push.example/" + ep, p256dh: "p".repeat(30), auth: "a".repeat(16) });
const withPush = async fn => { globalThis.__push = { sent: [], fail: {} }; await fn(globalThis.__push); };
await scenario("F90", "push", "Ohne Anmeldung: 401; kein Mitglied wäre 403; GET: 405", { env: VAPID }, async ({ call }) => { assert.equal((await call(post(null, { action: "key" }))).status, 401); assert.equal((await call({ method: "GET" })).status, 405); });
await scenario("F91", "push", "Ohne VAPID-Secrets: 503 vapid_missing", {}, async ({ call }) => { const r = await call(post("good-player", { action: "key" })); assert.equal(r.status, 503); assert.equal((await js(r)).error, "vapid_missing"); });
await scenario("F92", "push", "Mitglied holt den öffentlichen Schlüssel (nie den privaten)", { env: VAPID }, async ({ call }) => { const r = await call(post("good-player", { action: "key" })); const tx = await r.text(); assert.equal(r.status, 200); assert.ok(tx.includes(VAPID.VAPID_PUBLIC_KEY)); assert.ok(!tx.includes(VAPID.VAPID_PRIVATE_KEY)); });
await scenario("F93", "push", "Unbekannte Aktion: 400", { env: VAPID }, async ({ call }) => { assert.equal((await call(post("good-player", { action: "x" }))).status, 400); });
await scenario("F94", "push", "Spieler darf keine Session-Meldung auslösen: 403, nichts gesendet", { env: VAPID, targets: [dev("d1", "a")] }, async ({ call, writes }) => withPush(async P => {
  assert.equal((await call(post("good-player", { action: "session", number: 3 }))).status, 403); assert.equal(P.sent.length, 0); assert.ok(!writes.some(w => w.table === "rpc:push_recipients"));
}));
await scenario("F95", "push", "ST: Session-Meldung geht an die Empfänger (ohne den Absender), Text mit Titel und Datum", { env: VAPID, tables: { sessions: [{ number: 3, title: "Hafennacht", play_date: "2027-01-09" }] }, targets: [dev("d1", "a"), dev("d2", "b")] }, async ({ call, writes }) => withPush(async P => {
  const r = await call(post("good-st", { action: "session", number: 3 })); const j = await js(r);
  assert.equal(r.status, 200); assert.equal(j.sent, 2); assert.equal(P.sent.length, 2);
  const rc = writes.find(w => w.table === "rpc:push_recipients"); assert.equal(rc.body.n, 3); assert.equal(rc.body.except_user, "11111111-1111-1111-1111-111111111111");
  const m = JSON.parse(P.sent[0].msg); assert.match(m.title, /Session 3: Hafennacht/); assert.match(m.body, /09\.01\.2027/); assert.equal(m.url, "#sessions"); assert.equal(P.vapid.pub, VAPID.VAPID_PUBLIC_KEY);
}));
await scenario("F96", "push", "Abgelaufene Geräte (410) werden gelöscht, andere Fehler nur gezählt", { env: VAPID, tables: { sessions: [{ number: 3, title: "", play_date: null }] }, targets: [dev("d1", "a"), dev("d2", "b"), dev("d3", "c")] }, async ({ call, writes }) => withPush(async P => {
  P.fail["https://push.example/a"] = 410; P.fail["https://push.example/b"] = 500;
  const j = await js(await call(post("good-st", { action: "session", number: 3 }))); assert.equal(j.sent, 1); assert.equal(j.failed, 1); assert.equal(j.removed, 1);
  assert.ok(writes.some(w => w.table === "push_subscriptions"), "Löschaufruf");
}));
await scenario("F97", "push", "Ungültige Session-Nummer: 400; unbekannte Session: 404", { env: VAPID }, async ({ call }) => { assert.equal((await call(post("good-st", { action: "session", number: "x" }))).status, 400); assert.equal((await call(post("good-st", { action: "session", number: 7 }))).status, 404); });
await scenario("F98", "push", "Probe geht nur an die eigenen Geräte", { env: VAPID, tables: { push_subscriptions: [dev("d1", "a")] } }, async ({ call, calls }) => withPush(async P => {
  const j = await js(await call(post("good-player", { action: "test" }))); assert.equal(j.sent, 1); assert.ok(calls.some(c => c.includes("push_subscriptions") && c.includes("user_id=eq.22222222")), calls.join("\n"));
}));

for (const r of results) console.log(`${r.id}\t${r.status}\t${r.name}${r.detail ? "\t" + r.detail : ""}`);
console.log(`\nSUMMARY total=${results.length} pass=${results.filter(r => r.status === "PASS").length} fail=${results.filter(r => r.status === "FAIL").length}`);
process.exit(results.some(r => r.status === "FAIL") ? 1 : 0);
