// Kiel by Night · Durchläufe gegen eine ECHTE lokale Supabase (Anmeldung, RLS, Storage, Edge Function, Browser)
// Läuft nur im Workflow "Tests" (Job "Echte Datenbank") nach `supabase start`, oder lokal mit einer lokalen Supabase (Docker).
// Alles hier ist erfunden: Konten, Namen, Dateien. Es werden keine Produktionsdaten, kein Backup und keine Geheimnisse benutzt.
//
// Eingabe (Umgebung, kommt aus `supabase status -o env`):
//   KBN_LOCAL_URL (z. B. http://127.0.0.1:54321), KBN_LOCAL_ANON_KEY, KBN_LOCAL_SERVICE_KEY
//   optional: KBN_LOCAL_FUNCTIONS=1 (Edge Functions laufen, `supabase functions serve`), CHROME (Pfad zu Chromium)
//
// Sperre gegen Produktion: Das Skript bricht ab, wenn die URL nicht auf dieselbe Maschine zeigt oder irgendein
// Wert die Kennung des Produktionsprojekts oder "supabase.co" enthält. Die Zugangsdaten der Produktion stehen
// nirgends in diesem Lauf (der Workflow bekommt keine Secrets).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const HERE = path.dirname(fileURLToPath(import.meta.url)), WEB = path.resolve(HERE, "../../web");
const URL_ = process.env.KBN_LOCAL_URL, ANON = process.env.KBN_LOCAL_ANON_KEY, SVC = process.env.KBN_LOCAL_SERVICE_KEY;

// ---------- Sperre ----------
function guard() {
  if (!URL_ || !ANON || !SVC) throw new Error("KBN_LOCAL_URL, KBN_LOCAL_ANON_KEY und KBN_LOCAL_SERVICE_KEY sind Pflicht (aus `supabase status -o env`).");
  const u = new URL(URL_);
  if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(u.hostname)) throw new Error("Sperre: URL zeigt nicht auf die eigene Maschine: " + u.hostname);
  for (const v of [URL_, ANON, SVC, process.env.KBN_LOCAL_FUNCTIONS_URL || ""]) {
    if (/supabase\.co|ueiqslwzpjzfpexiwtbb/i.test(v)) throw new Error("Sperre: Wert verweist auf die Produktion.");
  }
}
guard();

const results = [];
async function T(id, name, fn) {
  try { await fn(); results.push({ id, name, ok: true }); console.log("PASS " + id + " " + name); }
  catch (e) { results.push({ id, name, ok: false, msg: e.message }); console.log("FAIL " + id + " " + name + " → " + e.message); }
}
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || "ungleich") + ": " + JSON.stringify(a) + " ≠ " + JSON.stringify(b)); };
const ok = (c, m) => { if (!c) throw new Error(m || "Bedingung falsch"); };

const mk = key => createClient(URL_, key, { auth: { persistSession: false, autoRefreshToken: false } });
const admin = mk(SVC);
const PW = "Test-" + Math.random().toString(36).slice(2) + "-Pw1!"; // nur für diesen Lauf, nur gegen die lokale Datenbank
const USERS = { st: "it-st", p1: "it-spieler1", p2: "it-spieler2", nop: "it-ohneprofil" };
const email = n => n + "@kbn.invalid";
const ids = {};

async function login(n) {
  const c = mk(ANON);
  const { error } = await c.auth.signInWithPassword({ email: email(USERS[n]), password: PW });
  if (error) throw new Error("Anmeldung " + n + ": " + error.message);
  return c;
}

// ---------- Vorbereitung: Konten und Profile (wie in docs/Setup_Anleitung, aber automatisch) ----------
for (const [k, name] of Object.entries(USERS)) {
  const r = await admin.auth.admin.createUser({ email: email(name), password: PW, email_confirm: true });
  if (r.error) throw new Error("Konto " + name + ": " + r.error.message);
  ids[k] = r.data.user.id;
}
{
  const r = await admin.from("profiles").insert([
    { id: ids.st, display_name: "Test-ST", role: "st" },
    { id: ids.p1, display_name: "Test-Spielerin Eins", role: "player" },
    { id: ids.p2, display_name: "Test-Spieler Zwei", role: "player" },
  ]);
  if (r.error) throw new Error("Profile: " + r.error.message);
}

// ---------- 1 Migrationen und Startdaten ----------
await T("I01", "Migrationen eingespielt, Startdaten (3 Charaktere) vorhanden", async () => {
  const r = await admin.from("characters").select("name"); ok(!r.error, r.error && r.error.message);
  ok(r.data.length >= 3, "weniger als 3 Charaktere: " + r.data.length);
});

// ---------- 2 Anmeldung und Rechte ----------
await T("I02", "Anonym sieht keine Charaktere", async () => {
  const r = await mk(ANON).from("characters").select("id");
  ok(r.error || r.data.length === 0, "anonym sieht " + (r.data || []).length);
});
await T("I03", "Angemeldet ohne Profil sieht nichts", async () => {
  const c = await login("nop"); const r = await c.from("characters").select("id");
  ok(r.error || r.data.length === 0, "ohne Profil sieht " + (r.data || []).length);
});
await T("I04", "Spielerin sieht die Charaktere, ST legt einen neuen an, Spielerin darf das nicht", async () => {
  const p1 = await login("p1"), st = await login("st");
  const bad = await p1.from("characters").insert({ name: "Unbefugt", clan: "Test" }).select();
  ok(bad.error || (bad.data || []).length === 0, "Spielerin durfte einen Charakter anlegen");
  const good = await st.from("characters").insert({ name: "Testfigur Eins", clan: "Brujah", owner_id: ids.p1 }).select().single();
  ok(!good.error, good.error && good.error.message); ids.ch = good.data.id;
  const seen = await p1.from("characters").select("id").eq("id", ids.ch); ok(seen.data && seen.data.length === 1, "Spielerin sieht ihre eigene Figur nicht: " + (seen.error && seen.error.message));
});
await T("I05", "Eigener Bogen änderbar, fremder nicht, Löschen nur ST", async () => {
  const p1 = await login("p1"), p2 = await login("p2"), st = await login("st");
  const mine = await p1.from("characters").update({ sheet: { notiz: "von Spielerin Eins" } }).eq("id", ids.ch).select();
  ok(!mine.error && mine.data.length === 1, "eigener Bogen nicht änderbar: " + (mine.error ? mine.error.message : mine.data.length + " Zeilen"));
  const theirs = await p2.from("characters").update({ sheet: { notiz: "fremd" } }).eq("id", ids.ch).select();
  ok(theirs.error || theirs.data.length === 0, "fremder Bogen wurde geändert");
  const del = await p1.from("characters").delete().eq("id", ids.ch).select();
  ok(del.error || del.data.length === 0, "Spielerin durfte löschen");
  const chk = await admin.from("characters").select("sheet").eq("id", ids.ch).single();
  eq(chk.data.sheet.notiz, "von Spielerin Eins", "Bogen nach den Versuchen");
  const stdel = await st.from("characters").delete().eq("id", ids.ch).select();
  ok(!stdel.error && stdel.data.length === 1, "ST konnte nicht löschen");
});
await T("I06", "Session anlegen (Mitglied) und löschen (nur ST)", async () => {
  const p1 = await login("p1"), st = await login("st"), nop = await login("nop");
  const no = await nop.from("sessions").insert({ number: 9002, title: "Unbefugt" }).select();
  ok(no.error || (no.data || []).length === 0, "Konto ohne Profil legte Session an");
  const s = await p1.from("sessions").insert({ number: 9001, title: "Testabend" }).select().single();
  ok(!s.error, s.error && s.error.message);
  const d1 = await p1.from("sessions").delete().eq("number", s.data.number).select();
  ok(d1.error || d1.data.length === 0, "Spielerin durfte die Session löschen");
  const d2 = await st.from("sessions").delete().eq("number", s.data.number).select();
  ok(!d2.error && d2.data.length === 1, "ST konnte die Session nicht löschen");
});

// ---------- 3 Storage ----------
await T("I07", "Storage: Upload nur in den eigenen Ordner, Fremde lesen nichts, ST liest alles", async () => {
  const p1 = await login("p1"), p2 = await login("p2"), st = await login("st");
  const body = new Blob(["Testdatei, erfunden"], { type: "text/plain" });
  const mine = await p1.storage.from("documents").upload(ids.p1 + "/it-test.txt", body, { contentType: "text/plain" });
  ok(!mine.error, "eigener Ordner: " + (mine.error && mine.error.message));
  const foreign = await p1.storage.from("documents").upload(ids.p2 + "/it-fremd.txt", body, { contentType: "text/plain" });
  ok(foreign.error, "Upload in fremden Ordner war erlaubt");
  const other = await p2.storage.from("documents").download(ids.p1 + "/it-test.txt");
  ok(other.error, "Spieler Zwei las die Datei von Spielerin Eins");
  const boss = await st.storage.from("documents").download(ids.p1 + "/it-test.txt");
  ok(!boss.error && (await boss.data.text()).startsWith("Testdatei"), "ST konnte nicht lesen");
});

// ---------- 4 Edge Function ----------
if (process.env.KBN_LOCAL_FUNCTIONS === "1") {
  await T("I08", "Function brain-proxy: ST darf, Spieler nicht, ohne Anmeldung nicht", async () => {
    const call = async tok => (await fetch(URL_ + "/functions/v1/brain-proxy", { method: "POST", headers: { "content-type": "application/json", apikey: ANON, ...(tok ? { authorization: "Bearer " + tok } : {}) }, body: "{}" })).status;
    const st = await login("st"), p1 = await login("p1");
    const sSt = await call((await st.auth.getSession()).data.session.access_token);
    const sP = await call((await p1.auth.getSession()).data.session.access_token);
    const sNo = await call(null);
    ok(sSt === 200 || sSt === 404, "ST bekam " + sSt);
    ok(sP === 401 || sP === 403, "Spieler bekam " + sP);
    ok(sNo === 401 || sNo === 403, "ohne Anmeldung " + sNo);
  });
}

// ---------- 5 Browser: Anmeldung über die echte Oberfläche ----------
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p === "/js/config.js") { // Konfiguration kommt aus der Umgebung, nie aus dem Repo (dort steht die Produktion)
    res.writeHead(200, { "content-type": "text/javascript" });
    return res.end(`export const SUPABASE_URL=${JSON.stringify(URL_)};export const SUPABASE_ANON_KEY=${JSON.stringify(ANON)};export const APP_VERSION="integration";`);
  }
  const f = path.join(WEB, p);
  if (!f.startsWith(WEB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); res.end(fs.readFileSync(f));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;

await T("I09", "Browser: Anmeldung als ST und als Spielerin, falsches Passwort wird abgewiesen", async () => {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"] });
  try {
    const open = async () => {
      const ctx = await browser.newContext(); const page = await ctx.newPage();
      await page.route("**/*", route => { // nichts außer dem eigenen Server und der lokalen Supabase
        const u = new URL(route.request().url());
        if (u.origin === base || u.origin === new URL(URL_).origin || u.protocol === "data:" || u.protocol === "blob:") return route.continue();
        return route.abort();
      });
      await page.goto(base + "/#start"); await page.waitForSelector("#login-user", { timeout: 15000 }); return { ctx, page };
    };
    // falsches Passwort
    let s = await open();
    await s.page.fill("#login-user", USERS.p1); await s.page.fill("#login-pw", "falsch");
    await s.page.click("form.login button[type=submit]");
    await s.page.waitForSelector(".toast", { timeout: 10000 });
    ok(/falsch/i.test((await s.page.locator(".toast").allInnerTexts()).join(" ")), "keine Fehlermeldung bei falschem Passwort");
    await s.ctx.close();
    // Spielerin und ST
    for (const who of ["p1", "st"]) {
      s = await open();
      await s.page.fill("#login-user", USERS[who]); await s.page.fill("#login-pw", PW);
      await s.page.click("form.login button[type=submit]");
      await s.page.waitForSelector("#nav", { timeout: 20000 });
      ok(await s.page.locator("#login-user").count() === 0, who + ": Anmeldemaske noch da");
      await s.ctx.close();
    }
  } finally { await browser.close(); }
});

server.close();
const fail = results.filter(r => !r.ok);
console.log(`\nINTEGRATION total=${results.length} pass=${results.length - fail.length} fail=${fail.length}`);
process.exit(fail.length ? 1 : 0);
