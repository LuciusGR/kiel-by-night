// Kiel by Night · Browser-UAT (Chrome, Playwright) gegen die echte Website-Dateien mit In-Memory-Supabase (ohne RLS)
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REPO, WEB, SRC, SITE, build, isConfig, isSupabase, configJs, siteFile, walk } from "../site.mjs";
build();

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BR = REPO + "/tests/browser";
const OUT = HERE + "/out";
const SHOTS = OUT + "/shots";
fs.mkdirSync(SHOTS, { recursive: true });

// ---------- Fake-Supabase mit Spionen ----------
let fake = fs.readFileSync(BR + "/fake-supabase.js", "utf8");
// kleinste gültige PDF-Datei (eine Seite mit Text) für die PDF-Vorschau (U371)
const MINI_PDF = (() => { const o = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>", "<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 280]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>", null, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"]; const st = "BT /F1 40 Tf 20 120 Td (PDF) Tj ET"; o[3] = `<</Length ${st.length}>>\nstream\n${st}\nendstream`; let b = "%PDF-1.4\n", xr = []; o.forEach((x, i) => { xr.push(b.length); b += `${i + 1} 0 obj\n${x}\nendobj\n`; }); const at = b.length; b += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n` + xr.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${at}\n%%EOF`; return Buffer.from(b, "latin1"); })();
const rep = (a, b) => { if (!fake.includes(a)) throw new Error("Fake-Patch nicht gefunden: " + a.slice(0, 40)); fake = fake.replace(a, b); };
// Seit 1.47.0 steht ein Charakter ohne zugeordnete Person in keiner Liste: Johana und Damien gehören im Test dem Storyteller
rep('owner_id: null, name: "Johana Talschmidt"', 'owner_id: ST, name: "Johana Talschmidt"');
rep('owner_id: null, name: "Steven', 'owner_id: ST, name: "Steven');
rep('sheet: { hunger: 2, health: [1, 2] }', 'sheet: { hunger: 2, health: [1, 2], xpFree: true }');   // seit 1.78.0: Testbögen ohne XP-Abbuchung, nur U399 schaltet sie ein
rep('clan: "Ventrue", sheet: {}', 'clan: "Ventrue", sheet: { xpFree: true }');
rep('const me = ROLE === "st" ? ST : P1;', 'const me = ROLE === "st" ? ST : ROLE === "noprofile" ? "99999999-9999-9999-9999-999999999999" : P1;');
rep('createSignedUrls: async ps => ({ data: ps.map(p => ({ path: p, signedUrl: "about:blank" }))', 'createSignedUrls: async ps => ({ data: ps.map(p => ({ path: p, signedUrl: p.endsWith(".pdf") ? "https://kbn.test/__test.pdf" : "data:image/gif;base64,R0lGODlhAQABAAAAACw=" }))');
rep("upload: async () => ({ error: null })", "upload: async (p, f, o) => { (window.__uploads = window.__uploads || []).push({ path: p, type: o && o.contentType, size: f && f.size, file: f }); return window.__UPLOAD_ERROR ? { error: { message: 'boom' } } : { error: null }; }");
rep("signInWithPassword: async () => ({ error: { message: \"Invalid login credentials\" } }),", "signInWithPassword: async (a) => { (window.__signins = window.__signins || []).push(a); return window.__SIGNIN_NET ? { error: { message: 'Failed to fetch' } } : { error: { message: 'Invalid login credentials' } }; },");
// Serverseitige Suche (1.66.0): Nachbau von public.search_all über die Attrappen-Tabellen (Teilstring, alle Wörter, Rechte wie RLS)
rep("    rpc: async (name, args) => {\n", "    rpc: async (name, args) => {\n" + [
"      if (name === 'search_all') {",
"        const q = String(args.q || '').trim().toLowerCase(); if (q.length < 2) return { data: [], error: null };",
"        const words = q.split(/\\s+/), st = ROLE === 'st', clean = t => String(t == null ? '' : t).replace(/\\s+/g, ' ');",
"        const sNum = n => { const s = db.sessions.find(x => x.number === n); return 'Session ' + n + (s && s.title ? ' · ' + s.title : ''); };",
"        const cat = id => (db.wiki_categories.find(c => c.id === id) || {}).name;",
"        const prof = id => ((db.profiles || []).find(x => x.id === id) || {}).display_name || '';",
"        const c = [];",
"        for (const x of db.characters) if ((x.status || 'approved') === 'approved' && (st || x.owner_id === me || x.visible !== false)) c.push(['Charaktere', x.id, null, x.name || 'Unbenannt', x.clan, [x.clan, x.sheet && x.sheet.concept, x.sheet && x.sheet.notes].join(' ')]);",
"        for (const x of db.sessions) c.push(['Sessions', null, x.number, sNum(x.number), x.play_date || '', '']);",
"        for (const x of db.session_info) if (x.summary || x.ingame_date) c.push(['Sessions', null, x.session_number, sNum(x.session_number), 'Zusammenfassung', x.ingame_date + ' ' + x.summary]);",
"        for (const x of db.session_notes) c.push(['Session-Notizen', null, x.session_number, sNum(x.session_number), prof(x.author_id), x.body]);",
"        for (const x of db.wiki_pages) c.push(['Wiki', x.id, null, x.title, [cat(x.category_id), ...(x.tags || []).map(t => '#' + t)].filter(Boolean).join(' · '), x.body + ' ' + (x.tags || []).join(' ')]);",
"        for (const x of db.documents) c.push(['Dokumente', x.id, null, x.title, x.draft ? 'Entwurf' : x.file_name, x.description + ' ' + x.file_name]);",
"        for (const x of db.player_map_nodes) c.push(['Spielerkarte', x.id, null, x.label, [x.type, x.sect].filter(Boolean).join(' · '), x.description + ' ' + (x.tags || []).join(' ')]);",
"        for (const x of db.private_notes) if (st || x.owner_id === me) c.push(['Private Notizen', x.id, null, x.title || 'Ohne Titel', x.owner_id === me ? '' : prof(x.owner_id), x.body]);",
"        if (st) for (const x of db.scenes) c.push(['Szenen', x.id, x.session_number, x.title, x.session_number == null ? 'Vorrat' : 'Session ' + x.session_number, [x.place, x.mood, x.goal, x.antagonist, x.body, x.details, ...(x.threads || []), ...(x.outcomes || []), ...db.scene_npcs.filter(n => n.scene_id === x.id).flatMap(n => [n.name, n.motivation])].join(' ')]);",
"        if (st) for (const x of (db.st_figures || [])) if (!x.archived_at) c.push(['ST-Karte', x.id, null, x.name, [x.type, x.clan, x.sect].filter(Boolean).join(' · '), [x.label, x.status, x.category, x.rank, x.faction, (x.tags || []).join(' '), x.notes].join(' ')]);",
"        const order = ['Charaktere', 'Sessions', 'Session-Notizen', 'Wiki', 'Dokumente', 'Spielerkarte', 'Private Notizen', 'Szenen', 'ST-Karte'];",
"        const hit = c.filter(r => { const h = (r[3] + ' ' + r[4] + ' ' + r[5]).toLowerCase(); const f = t => t.replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss'); return words.every(w => h.includes(w) || f(h).includes(f(w))); });",
"        const rows = []; for (const g of order) { const l = hit.filter(r => r[0] === g); l.slice(0, args.per_group || 40).forEach(r => rows.push({ grp: g, ref: r[1], ref_num: r[2], title: r[3], sub: r[4], snippet: clean(r[5]).slice(0, 170), total: l.length })); }",
"        return { data: rows, error: null };",
"      }"].join("\n") + "\n");
rep("signOut: async () => ({}), updateUser: async () => ({ error: null })", "signOut: async () => { window.__log && window.__log('signOut'); return {}; }, updateUser: async (a) => { window.__log && window.__log('updateUser'); return { error: null }; }");
rep("functions: { invoke: async () => ({ data: { ...NOTION, fetched_at: now(), source: \"cache\" }, error: null }) }",
  "functions: { invoke: async (n, o) => { (window.__invokes = window.__invokes || []).push({ n, o }); if (n === 'account-admin') return window.__ACCT ? window.__ACCT(o.body) : { data: null, error: { context: { json: async () => ({ message: 'nicht erreichbar' }) } } }; if (n === 'brain-apply' && window.__SYNC_FAIL) return { data: null, error: { context: { json: async () => ({ message: window.__SYNC_FAIL }) } } }; return { data: { ok: true, started: true }, error: null }; } }");
// ST-Karte (seit 1.87.0 in der Datenbank): vier Figuren, ein Ort, drei Beziehungen, letzter Abgleich nach der letzten Änderung. Regelseiten aus brain_cache.
const FIG = (id, name, o) => ({ id, name, label: "", type: "Kindred", sect: "", clan: "", clan_sect: "", status: "Aktiv", category: "Kernfigur", rank: "", faction: "", tags: [], notes: "", archived_at: null, updated_at: "2026-12-20T10:00:00Z", ...o });
const REL = (id, f, ft, t, tt, direction, label, description) => ({ id, from_ids: f, from_texts: ft, to_ids: t, to_texts: tt, direction, label, description, archived_at: null, archived_with: null, updated_at: "2026-12-20T10:00:00Z" });
const ST_DB = {
  st_figures: [FIG("a1", "Balthasar", { label: "Balthasar", tags: ["Prinz", "Elysium"], notes: "Alt\nsehr alt", sect: "Camarilla", clan: "Ventrue" }), FIG("a2", "Tamsin", { type: "Ghoul", sect: "Anarch", status: "Tot", category: "Nebenfigur" }),
    FIG("a3", "Jäger", { type: "Sterblicher", sect: "Second Inquisition", category: "Statist" }), FIG("a4", "Lukas", { label: "Feller", tags: ["Player Character"] })],
  st_relations: [REL("r1", ["a1"], [], ["a2"], [], "directed", "Herrin von", "geheim"), REL("r2", ["a3"], [], [], ["Hafenamt"], "undirected", "arbeitet für", ""), REL("r3", [], ["Feller"], ["a1"], [], "mutual", "Lehrer", "")],
  st_sync_state: [{ id: 1, last_at: "2026-12-21T10:00:00Z", summary: {} }], st_sync_log: [],
  st_layouts: [{ label: "Cluster-Anordnung", title: "Gespeicherte Gruppen-Anordnung", positions: { Lukas: [255, 139], Balthasar: [-300, 500], Tamsin: [400, -250] }, created_at: "2026-12-22T10:00:00Z", updated_at: "2026-12-22T10:00:00Z" }],
};
rep("  brain_cache: [],\n", "  brain_cache: [{ id: 1, rules: window.__RULES || [], fetched_at: now() }],\n  ..." + JSON.stringify(ST_DB) + ",\n");
rep('...(this.t === "st_map_changes" ?', '...(this.t === "st_relations" ? { from_ids: [], from_texts: [], to_ids: [], to_texts: [], direction: "directed", label: "", description: "", archived_at: null, archived_with: null } : {}), ...(this.t === "st_map_changes" ?');
// Realtime: Abos merken, damit ein Test ein Ereignis auslösen kann (window.__rt.forEach(f => f()))
rep("channel: () => { const c = { on: () => c, subscribe: () => c }; return c; },", "channel: () => { const c = { on: (ev, flt, cb) => { (window.__rt = window.__rt || []).push(cb); return c; }, subscribe: () => c }; return c; },");
// restore_backup (seit 1.65.0): Aufrufe merken, Antwort wie die Datenbankfunktion (window.__RESTORE_FAIL setzt einen Fehler)
rep('if (name === "return_character") {', 'if (name === "restore_backup") { (window.__rpcs = window.__rpcs || []).push({ name, apply: args.p_apply, format: args.p_data && args.p_data.format }); if (window.__RESTORE_FAIL) return { data: null, error: { message: window.__RESTORE_FAIL } }; return { data: { applied: args.p_apply, tables: { wiki_pages: { in_file: 3, new: 1, changed: 1, same: 1, examples: [{ art: "neu", name: "Seite A" }, { art: "geändert", name: "Seite B" }] }, sessions: { in_file: 0, new: 0, changed: 0, same: 0, examples: [] } }, skipped: ["scenes"] }, error: null }; } if (name === "return_character") {');
const MANUAL_FILE = fs.readFileSync(REPO + "/docs/Benutzerhandbuch.md", "utf8");

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const results = [];
const live = [];

// Konto-Menü (seit 1.59.0 auf allen Breiten): öffnet es, falls es noch zu ist
async function acct(p) { const t = p.locator(".who-toggle"); if (await t.isVisible() && (await t.getAttribute("aria-expanded")) !== "true") await t.click(); }
async function openApp(role, hash = "start", o = {}) {
  const page = await browser.newPage({ viewport: o.viewport || { width: 1280, height: 900 }, colorScheme: o.scheme || "light", acceptDownloads: false, hasTouch: !!o.touch, serviceWorkers: "block" });
  // Das Würfel-Overlay fängt seit 1.44.0 Klicks ab und bleibt bis zum nächsten Klick stehen. Tests, die nur würfeln, laufen deshalb mit „Bewegung reduzieren“ (keine Animation); nur o.motion zeigt sie (U341).
  if (!o.motion) await page.emulateMedia({ reducedMotion: "reduce" });
  page.errors = []; page.logs = [];
  page.on("pageerror", e => page.errors.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) page.errors.push("console: " + m.text().slice(0, 160)); });
  await page.exposeFunction("__log", s => page.logs.push(s));
  // Abschnitte einer Session sind seit 1.16.0 anfangs zugeklappt. Die älteren Tests prüfen den Inhalt der Abschnitte und klappen sie
  // deshalb automatisch auf; nur mit o.entries bleibt die Voreinstellung der Seite stehen (Tests U291 und U292).
  if (!o.entries) await page.addInitScript(() => { new MutationObserver(() => document.querySelectorAll("details.entry:not([open]):not([data-auto])").forEach(d => { d.dataset.auto = "1"; d.open = true; })).observe(document, { childList: true, subtree: true }); });
  // Beschriftungen stehen im Stil in Versalien (text-transform). Damit innerText in den Tests den Klartext liefert, schaltet der Harness das ab; o.caps lässt die echte Darstellung stehen.
  if (!o.caps) await page.addInitScript(() => { const st = document.createElement("style"); st.textContent = "*,*::before,*::after{text-transform:none!important}"; const add = () => document.head && document.head.appendChild(st); if (document.head) add(); else document.addEventListener("DOMContentLoaded", add); });
  // Das Upload-Formular der Dokumente ist seit 1.103.0 anfangs zu; die älteren Tests füllen es aus und starten deshalb mit offenem Formular (o.upload: Standard der Seite, U444)
  if (!o.upload) await page.addInitScript(() => { try { const o = JSON.parse(localStorage.getItem("kbn-fold") || "{}"); if (o["docs|Neues Dokument"] === undefined) { o["docs|Neues Dokument"] = 0; localStorage.setItem("kbn-fold", JSON.stringify(o)); } } catch (_) {} });
  await page.addInitScript(([r, lo, extra]) => { window.__KBN_ROLE = r; if (lo) window.__KBN_LOGGED_OUT = true; if (extra) eval(extra); }, [role, !!o.loggedOut, o.init || null]);
  await page.route("**/*", async route => {
    const u = new URL(route.request().url());
    if (u.hostname === "kbn.test") {
      const p = u.pathname === "/" ? "/index.html" : u.pathname;
      if (isConfig(p)) return route.fulfill({ contentType: "text/javascript", body: configJs(o.url || "https://x.supabase.co", "k", "uat") });
      if (p === "/__test.pdf") return route.fulfill({ contentType: "application/pdf", body: MINI_PDF });
      if (isSupabase(p)) return route.fulfill({ contentType: "text/javascript", body: fake });
      const f = siteFile(p);
      if (f) return route.fulfill({ contentType: f.type, body: f.body });
      return route.fulfill({ status: 404, body: "" });
    }
    if (u.hostname === "raw.githubusercontent.com") {
      (page.rawReqs = page.rawReqs || []).push(u.href);
      if (page.manualFail) return route.abort();
      return route.fulfill({ contentType: "text/plain; charset=utf-8", headers: { "access-control-allow-origin": "*" }, body: page.manualBody ?? MANUAL_FILE });
    }
    if (o.blockApi && u.hostname.endsWith(".supabase.co")) return route.abort();
    return route.fulfill({ status: 204, body: "" });
  });
  await page.goto("https://kbn.test/#" + hash);
  await page.waitForTimeout(o.wait ?? 700);
  return page;
}
const nav = async (page, label, wait = 500) => {
  if (label === "Chroniken") { await nav(page, "Sessions", 300); await sesOpen(page); await page.locator("[data-to-chronicles]").click(); await page.waitForTimeout(wait); return; } // seit 1.69.0 über die Sessions
  if (label === "Anleitung") { await acct(page); await page.locator("#who-items [data-manual]").click(); await page.waitForTimeout(wait); return; } // seit 1.69.0 im Konto-Menü
  const re = new RegExp("^" + label + "$"), b = page.locator("#nav button", { hasText: re }).first();
  if (await b.isVisible()) await b.click();
  else { await page.locator("#nav .nav-mehr").click(); await page.locator("#more-sheet button", { hasText: re }).click(); } // Handy: Bereich liegt hinter „Mehr“
  await page.waitForTimeout(wait);
};
// Storyteller-Reiter: am Desktop stehen sie in der Seitenleiste (#st-subnav), sonst als Reiterleiste im Bereich (.st-tabs)
const stTab = (page, label) => page.locator(`#st-subnav button[title="${label}"]:visible, .st-tabs button:visible:text-is("${label}")`).first();
const db = (page, t) => page.evaluate(t => JSON.parse(JSON.stringify(window.__db[t])), t);
const toast = page => page.locator(".toast").allInnerTexts();
const waitToast = async (page, re, ms = 3000) => { const t0 = Date.now(); for (;;) { const all = (await toast(page)).join(" | "); if (re.test(all)) return all; if (Date.now() - t0 > ms) throw new Error("Toast nicht gefunden: " + re + " (war: " + all + ")"); await page.waitForTimeout(100); } };
// Sessions sind ein Karussell: eine Session öffnet man mit einem Tipp auf „Öffnen“ der mittleren Karte (n: vorher in der Auswahl wählen)
const sesOpen = async (p, n) => {
  if (await p.locator(".ses-bar").count()) return;
  if (n != null) await p.selectOption(".car-pick select", String(n));
  await p.locator(".car-card[data-on] .car-open").click(); await p.locator(".ses-bar").waitFor(); await p.waitForTimeout(120);
};
const openLegend = async page => { const d = page.locator("details.legend-fold"); if (!(await d.evaluate(e => e.open))) { await d.locator("summary").click(); await page.waitForTimeout(350); } };
const openMore = async page => { const b = page.locator(".more-menu .more-btn").first(); if ((await b.getAttribute("aria-expanded")) !== "true") { await b.click(); await page.waitForTimeout(350); } };   // „⋯“-Menü (MoreMenu), z. B. Werkzeuge der Karten
const cyEval = (page, fn, arg) => page.evaluate(([f, a]) => { const cy = document.querySelector(".map-canvas")._cyreg.cy; const r = (new Function("cy", "a", "return (" + f + ")(cy,a)"))(cy, a); return r && typeof r === "object" && typeof r.cy === "function" ? null : r; /* Cytoscape-Sammlungen (z. B. von emit) nicht zurückgeben: Playwright würde das ganze Diagramm serialisieren, das dauerte Sekunden bis endlos (U231) */ }, [fn.toString(), arg]);

const AREAS = {};
function T(id, area, name, fn, o = {}) { (AREAS[area] = AREAS[area] || []).push(1); results.push({ id, area, name, fn, o, status: "?", detail: "" }); }

// =====================================================================
// A · Anmeldung, Navigation, Rahmen
// =====================================================================
T("U01", "Anmeldung", "Ohne Sitzung erscheint das Login-Formular mit beschrifteten Feldern", async () => {
  const p = await openApp("st", "", { loggedOut: true });
  assert.equal(await p.locator("#login-user[type=text][autocomplete=username][required]").count(), 1); assert.equal(await p.locator("input[type=email]").count(), 0, "kein E-Mail-Feld mehr");
  assert.equal(await p.locator("#login-pw[type=password][autocomplete=current-password][required]").count(), 1);
  assert.equal(await p.locator("label[for=login-user]").innerText(), "Benutzername"); assert.equal(await p.locator("label[for=login-pw]").count(), 1);
  assert.equal(await p.locator("#nav button").count(), 0, "Navigation darf ohne Login leer sein");
  return p;
});
T("U02", "Anmeldung", "Falsches Passwort: verständliche Meldung, Button wieder bedienbar", async () => {
  const p = await openApp("st", "", { loggedOut: true });
  await p.fill("#login-user", "anna"); await p.fill("#login-pw", "falsch"); await p.click("button[type=submit]");
  await waitToast(p, /Benutzername oder Passwort falsch\./);
  assert.equal(await p.locator("button[type=submit]").isEnabled(), true); assert.equal(await p.locator("button[type=submit]").innerText(), "Anmelden");
  return p;
});
const signin = async (p, u, pw = "geheim-geheim") => { await p.fill("#login-user", u); await p.fill("#login-pw", pw); await p.click("button[type=submit]"); await p.waitForTimeout(250); return p.evaluate(() => window.__signins || []); };
const netLogin = async (o, offline) => {
  const p = await openApp("st", "", { loggedOut: true, init: "window.__SIGNIN_NET = true", ...o }); if (offline) await p.context().setOffline(true);
  await p.fill("#login-user", "anna"); await p.fill("#login-pw", "geheim-geheim"); await p.click("button[type=submit]"); await p.waitForTimeout(1500); return p;
};
T("U02f", "Anmeldung", "Netzfehler beim Anmelden, Server von diesem Gerät nicht erreichbar: Hinweis auf Werbeblocker, VPN, privates DNS und anderes Netz", async () => {
  const p = await netLogin({ blockApi: true }); const t = await waitToast(p, /supabase\.co/); assert.match(t, /Werbeblocker/); assert.match(t, /VPN/); assert.match(t, /privates DNS/); assert.match(t, /anderes Netz/);
  assert.equal(await p.locator("button[type=submit]").isEnabled(), true); return p;
});
T("U02g", "Anmeldung", "Netzfehler, Server aber erreichbar: kein Hinweis auf Werbeblocker, sondern Neuladen und Melden", async () => {
  const p = await netLogin({}); const t = await waitToast(p, /Server ist erreichbar/); assert.match(t, /neu laden/); assert.doesNotMatch(t, /Werbeblocker|VPN/); return p;
});
T("U02h", "Anmeldung", "Netzfehler ohne Internet: Hinweis 'Kein Internet', kein Hinweis auf Werbeblocker", async () => {
  const p = await netLogin({}, true); const t = await waitToast(p, /Kein Internet/); assert.doesNotMatch(t, /Werbeblocker|VPN/); return p;
});
T("U02a", "Anmeldung", "Benutzername wird intern zu name@kbn.invalid (Kleinbuchstaben, ohne Leerzeichen am Rand)", async () => {
  const p = await openApp("st", "", { loggedOut: true }); const s = await signin(p, "  Anna.K-2_x  "); assert.equal(s.length, 1); assert.deepEqual(s[0], { email: "anna.k-2_x@kbn.invalid", password: "geheim-geheim" }); return p;
});
T("U02b", "Anmeldung", "Bestehende Konten: eine eingetippte E-Mail-Adresse geht unverändert (kleingeschrieben) durch", async () => {
  const p = await openApp("st", "", { loggedOut: true }); const s = await signin(p, "Max.Muster@Example.com"); assert.equal(s[0].email, "max.muster@example.com"); return p;
});
T("U02c", "Anmeldung", "Ungültige Benutzernamen werden mit Hinweis abgewiesen, ohne Anfrage an Supabase", async () => {
  const p = await openApp("st", "", { loggedOut: true });
  for (const bad of ["a", "ä ö", "mit leerzeichen", "x".repeat(33), "na!me", "a@", "@b"]) { const s = await signin(p, bad); assert.equal(s.length, 0, "Anfrage trotz ungültigem Namen: " + bad); await waitToast(p, /Benutzername: 2 bis 32 Zeichen/); await p.waitForTimeout(100); }
  return p;
});
T("U02d", "Anmeldung", "Passwort bleibt unverändert (keine Kürzung, keine Kleinschreibung)", async () => {
  const p = await openApp("st", "", { loggedOut: true }); const s = await signin(p, "anna", " ÄÖü Pass-WORT 123 "); assert.equal(s[0].password, " ÄÖü Pass-WORT 123 "); return p;
});
T("U02e", "Anmeldung", "Anmeldeformular: Passwortmanager-tauglich und ohne Auto-Großschreibung am Handy", async () => {
  const p = await openApp("st", "", { loggedOut: true, viewport: { width: 390, height: 800 } }); const a = await p.evaluate(() => { const u = document.querySelector("#login-user"); return { ac: u.autocomplete, cap: u.getAttribute("autocapitalize"), sp: u.spellcheck, pw: document.querySelector("#login-pw").autocomplete }; });
  assert.deepEqual(a, { ac: "username", cap: "none", sp: false, pw: "current-password" }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); return p;
});
T("U03", "Anmeldung", "Konto ohne Profil: klare Meldung, kein Zugriff auf Inhalte", async () => {
  const p = await openApp("noprofile", "start", {});
  const t = await p.locator("main").innerText();
  assert.match(t, /kein Profil/); assert.equal(await p.locator("#nav button").count(), 0);
  return p;
});
T("U04", "Navigation", "ST sieht 7 Bereiche plus Storyteller (Szenen liegen im Storyteller-Bereich), aber nicht Privat", async () => {
  const p = await openApp("st"); const l = await p.locator("#nav button:not(.nav-mehr)").allInnerTexts();
  assert.deepEqual(l, ["Übersicht", "Charaktere", "Sessions", "Spielerkarte", "Wiki", "Dokumente", "Würfel", "Storyteller"]); return p;
});
T("U05", "Navigation", "Spieler sieht 6 Bereiche (ohne Würfel) plus Privat, aber nicht Storyteller", async () => {
  const p = await openApp("player"); const l = await p.locator("#nav button:not(.nav-mehr)").allInnerTexts();
  assert.deepEqual(l, ["Übersicht", "Charaktere", "Sessions", "Spielerkarte", "Wiki", "Dokumente", "Privat"]); return p;
});
T("U06", "Navigation", "Kopfzeile zeigt Rolle und Namen", async () => {
  const a = await openApp("st"); await acct(a); assert.match(await a.locator("#who").innerText(), /Storyteller · Roland/); await a.close();
  const b = await openApp("player"); await acct(b); assert.match(await b.locator("#who").innerText(), /Spieler · Anna/); return b;
});
T("U07", "Navigation", "Theme-Dropdown bietet Auto, Hell, Dunkel und Rave, setzt jeden Modus direkt, zeigt ihn an und merkt sich die Wahl", async () => {
  const p = await openApp("st", "start", {}); await acct(p); const sel = p.locator("#theme-select"); const cur = () => sel.locator("option:checked").textContent();
  const st = () => p.evaluate(() => [document.documentElement.dataset.theme || "auto", localStorage.getItem("kbn-theme")]);
  assert.equal(await sel.evaluate(e => e.tagName), "SELECT"); assert.deepEqual(await sel.locator("option").allTextContents(), ["Auto", "Hell", "Dunkel", "Rave"]);
  assert.equal(await cur(), "Auto"); assert.deepEqual(await st(), ["auto", null]);
  const steps = [["Dunkel", ["dark", "dark"]], ["Hell", ["light", "light"]], ["Auto", ["auto", null]], ["Dunkel", ["dark", "dark"]]];
  for (const [label, state] of steps) { await sel.selectOption({ label }); assert.equal(await cur(), label); assert.deepEqual(await st(), state, label); }
  await p.reload(); await p.waitForTimeout(600); await acct(p); assert.deepEqual(await st(), ["dark", "dark"], "Wahl (Dunkel) überlebt Neuladen"); assert.equal(await sel.locator("option:checked").textContent(), "Dunkel");
  assert.equal(await p.locator("#who button", { hasText: /^Theme:/ }).count(), 0, "kein Durchschalt-Knopf mehr"); return p;
});
T("U08", "Navigation", "Spieler ruft #st auf: Hinweis 'nur für den Storyteller', keine Notion-Anfrage", async () => {
  const p = await openApp("player", "st"); assert.match(await p.locator("main .notice.bad").innerText(), /nur für den Storyteller/);
  assert.equal((await p.evaluate(() => window.__invokes || [])).length, 0); return p;
});
T("U09", "Navigation", "ST ruft #private auf: Hinweis auf den Storyteller-Bereich", async () => {
  const p = await openApp("st", "private"); assert.match(await p.locator("main .notice").innerText(), /Als Storyteller liest du private Notizen/); return p;
});
T("U10", "Navigation", "Unbekannter Hash führt zur Übersicht", async () => {
  const p = await openApp("st", "gibtsnicht"); assert.equal(await p.locator("main h2").first().innerText(), "Übersicht"); return p;
});
T("U11", "Navigation", "Hash-Wechsel von Hand wird übernommen (#wiki)", async () => {
  const p = await openApp("player"); await p.evaluate(() => { location.hash = "#wiki"; }); await p.waitForTimeout(600);
  assert.equal(await p.locator("main h2").first().innerText(), "Wiki"); assert.equal(await p.locator("#nav [aria-current=page]").innerText(), "Wiki"); return p;
});
T("U12", "Navigation", "Aktueller Bereich ist in der Navigation markiert (aria-current)", async () => {
  const p = await openApp("player", "docs"); assert.equal(await p.locator("#nav [aria-current=page]").innerText(), "Dokumente"); return p;
});
T("U13", "Konto", "Passwort ändern: zu kurz, ungleich, gültig", async () => {
  const p = await openApp("player"); await acct(p); await p.getByRole("button", { name: "Passwort" }).click();
  await p.fill("#pw1", "abc"); await p.fill("#pw2", "abc"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Mindestens 8 Zeichen\./);
  await p.fill("#pw1", "abcdefgh"); await p.fill("#pw2", "abcdefgX"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /stimmen nicht überein/);
  await p.fill("#pw2", "abcdefgh"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Passwort geändert\./);
  assert.equal(await p.locator("dialog").count(), 0); assert.ok(p.logs.includes("updateUser")); return p;
});
T("U14", "Konto", "Passwort-Dialog: Abbrechen schließt ohne Änderung", async () => {
  const p = await openApp("player"); await acct(p); await p.getByRole("button", { name: "Passwort" }).click(); await p.getByRole("button", { name: "Abbrechen" }).click();
  assert.equal(await p.locator("dialog").count(), 0); assert.ok(!p.logs.includes("updateUser")); return p;
});
T("U15", "Konto", "Abmelden ruft signOut auf und lädt neu", async () => {
  const p = await openApp("player"); await acct(p); await Promise.all([p.waitForNavigation({ waitUntil: "load" }).catch(() => {}), p.getByRole("button", { name: "Abmelden" }).click()]);
  assert.ok(p.logs.includes("signOut")); return p;
});
T("U16", "Konfiguration", "Platzhalter in config.ts: verständliche Fehlermeldung statt leerer Seite", async () => {
  const p = await openApp("st", "start", { url: "https://DEIN-PROJECT-REF.supabase.co" }); assert.match(await p.locator("main").innerText(), /config\.ts ist noch nicht ausgefüllt/); return p;
});

// =====================================================================
// B · Übersicht
// =====================================================================
T("U20", "Übersicht", "Drei Charakterkarten und Verlauf 'Letzte Änderungen' erscheinen", async () => {
  const p = await openApp("player"); assert.equal(await p.locator(".cards .pc").count(), 3);
  assert.ok(await p.locator(".feed .item").count() >= 2); return p;
});
T("U21", "Übersicht", "Verlaufseintrag Wiki führt direkt zur Seite", async () => {
  const p = await openApp("player"); await p.locator(".feed").getByRole("button", { name: "Prinz", exact: true }).click(); await p.waitForTimeout(600);
  assert.equal(await p.locator(".article h2").innerText(), "Prinz"); assert.equal(await p.locator("#nav [aria-current=page]").innerText(), "Wiki"); return p;
});
T("U22", "Übersicht", "Verlaufseintrag Session-Notiz führt zur Session", async () => {
  const p = await openApp("player"); await p.locator(".feed .linkbtn", { hasText: "Wir trafen" }).click(); await p.waitForTimeout(600);
  assert.equal(await p.locator(".article h2").innerText(), "Session 1"); return p;
});
T("U23", "Übersicht", "Karte zeigt Hunger- und Health-Kästchen passend zum Bogen", async () => {
  const p = await openApp("player"); const card = p.locator(".pc", { hasText: "Lukas" });
  assert.equal(await card.locator(".boxes").first().locator(".hunger").count(), 2); return p;
});
T("U24", "Übersicht", "Leerer Verlauf ohne Daten zeigt freundlichen Hinweis", async () => {
  const p = await openApp("player", "start", { init: "" });
  await p.evaluate(() => { window.__db.wiki_pages.length = 0; window.__db.documents.length = 0; window.__db.session_notes.length = 0; });
  await p.evaluate(() => { location.hash = "#chars"; }); await p.waitForTimeout(300); await nav(p, "Übersicht");
  assert.match(await p.locator(".feed").innerText(), /Noch nichts passiert/); return p;
});

// =====================================================================
// C · Charaktere
// =====================================================================
T("U30", "Charaktere", "Liste zeigt alle Bögen mit Clan und Spielername", async () => {
  const p = await openApp("player", "chars"); const t = await p.locator(".cards").textContent();
  assert.match(t, /Tremere · Anna/i); assert.match(t, /Ventrue · Roland/i); return p;
});
T("U31", "Charaktere", "Spieler: eigener Bogen startet in Ansicht (gesperrt), Umschalten auf Bearbeitung entsperrt; fremder Bogen hat keinen Schalter", async () => {
  const p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400);
  assert.equal(await p.locator("#f-concept").isDisabled(), true); assert.equal(await p.locator('.toggle button[aria-pressed="true"]').innerText(), "Ansicht"); assert.match(await p.locator(".head p").innerText(), /Ansicht: Bearbeiten ist gesperrt/);
  await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); assert.equal(await p.locator("#f-concept").isEnabled(), true); assert.match(await p.locator(".head p").innerText(), /automatisch gespeichert/);
  await p.getByRole("button", { name: "Ansicht", exact: true }).click(); assert.equal(await p.locator("#f-concept").isDisabled(), true);
  await p.getByRole("button", { name: "← Alle Charaktere" }).click(); await p.waitForTimeout(300);
  await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400);
  assert.equal(await p.locator(".toggle").count(), 0, "kein Modus-Schalter bei fremdem Bogen"); assert.equal(await p.locator("#f-concept").isDisabled(), true); assert.match(await p.locator(".head p").innerText(), /Nur Lesen/);
  assert.equal(await p.locator(".sheet button:not([disabled]):not(.fold-btn)").count(), 0, "keine aktiven Bedienelemente im Lesemodus"); return p;
});
T("U31a", "Charaktere", "Ansicht sperrt alle Bedienelemente; Klick auf gesperrte Punkte ändert nichts", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400);
  assert.equal(await p.locator(".sheet button:not([disabled]):not(.fold-btn):not([aria-label^='Stain '])").count(), 0); assert.equal(await p.locator(".sheet input:not([disabled]), .sheet textarea:not([disabled])").count(), 0);
  await p.locator('button[aria-label="Hunger 4"]').click({ force: true }).catch(() => {}); await p.waitForTimeout(1300); assert.equal(((await db(p, "characters"))[1].sheet || {}).hunger ?? 0, 0); return p;
});
T("U31b", "Charaktere", "Zurück auf Ansicht speichert ausstehende Änderungen sofort und sperrt wieder", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.locator('button[aria-label="Hunger 3"]').click(); await p.getByRole("button", { name: "Ansicht", exact: true }).click(); await p.waitForTimeout(500);
  assert.equal((await db(p, "characters"))[1].sheet.hunger, 3); assert.equal(await p.locator("#f-concept").isDisabled(), true); return p;
});
T("U31c", "Charaktere", "Beim erneuten Öffnen eines Bogens ist wieder Ansicht eingestellt (Standard)", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.getByRole("button", { name: "← Alle Charaktere" }).click(); await p.waitForTimeout(300); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400);
  assert.equal(await p.locator('.toggle button[aria-pressed="true"]').innerText(), "Ansicht"); assert.equal(await p.locator("#f-concept").isDisabled(), true); return p;
});
T("U32", "Charaktere", "ST darf jeden Bogen bearbeiten", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  assert.equal(await p.locator("#f-concept").isEnabled(), true); return p;
});
T("U33", "Charaktere", "Hunger setzen speichert automatisch (Status Ungespeichert → Gespeichert) und lässt sich zurücknehmen", async () => {
  const p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.locator('button[aria-label="Hunger 4"]').click(); assert.match(await p.locator(".save-state").innerText(), /Ungespeichert/);
  await p.waitForTimeout(1400); assert.equal(await p.locator(".save-state").innerText(), "Gespeichert");
  assert.equal((await db(p, "characters"))[0].sheet.hunger, 4);
  await p.locator('button[aria-label="Hunger 4"]').click(); await p.waitForTimeout(1400); assert.equal((await db(p, "characters"))[0].sheet.hunger, 3); return p;
});
T("U34", "Charaktere", "Stamina 5 ergibt Health (8)", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.locator('button[aria-label="Stamina: 5 Punkte"]').click(); assert.ok(await p.locator('h4[data-max="8"]').count()); return p;
});
T("U35", "Charaktere", "Willpower = Composure + Resolve", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.locator('button[aria-label="Composure: 3 Punkte"]').click(); await p.locator('button[aria-label="Resolve: 2 Punkte"]').click();
  assert.ok(await p.locator('h4[data-max="5"]', { hasText: "Willpower" }).count()); return p;
});
T("U36", "Charaktere", "Stains: Stain + zählt hoch, Humanity-Kästchen wechseln auf Stain", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.getByRole("button", { name: "Stain 1", exact: true }).click(); await p.getByRole("button", { name: "Stain 2", exact: true }).click();
  assert.ok(await p.locator('h4[data-humanity="7"][data-stains="2"]').count());
  assert.equal(await p.locator('button.hum[aria-label^="Humanity"]').count(), 7); assert.equal(await p.locator('button.stain[aria-label^="Stain"]').count(), 2);
  await p.getByRole("button", { name: "Stain 3", exact: true }).click(); assert.ok(await p.locator('h4[data-stains="3"]').count(), "Tipp auf leeres Kästchen setzt Stains bis dorthin");
  await p.getByRole("button", { name: "Stain 3", exact: true }).click(); assert.ok(await p.locator('h4[data-stains="2"]').count(), "zweiter Tipp nimmt eins zurück");
  const bb = await p.locator('.boxes button.hum').first().boundingBox(); assert.ok(Math.abs(bb.width - bb.height) < 0.5, "Kästchen quadratisch");
  await p.getByRole("button", { name: "Stain 2", exact: true }).click(); await p.getByRole("button", { name: "Stain 1", exact: true }).click();
  assert.ok(await p.locator('h4[data-stains="0"]').count(), "Stains nicht unter 0");
  await p.getByRole("button", { name: "Ansicht", exact: true }).click();
  await p.getByRole("button", { name: "Stain 1", exact: true }).click(); assert.ok(await p.locator('h4[data-stains="1"]').count(), "Stains auch in der Ansicht antippbar");
  assert.ok(await p.locator('button.hum[aria-label="Humanity 7"]').isDisabled(), "Humanity in der Ansicht gesperrt");
  assert.equal(await p.getByRole("button", { name: "Stain +" }).count(), 0, "Knöpfe Stain +/− entfernt"); return p;
});
T("U37", "Charaktere", "Health-Kästchen wechseln leer → oberflächlich → schwer → leer", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  const b = p.locator('button[aria-label^="Health Kästchen 1"]'); const cls = async () => (await b.getAttribute("class")) || "";
  assert.equal(await cls(), ""); await b.click(); assert.equal(await cls(), "s1"); await b.click(); assert.equal(await cls(), "s2"); await b.click(); assert.equal(await cls(), ""); return p;
});
T("U38", "Charaktere", "Disziplin anlegen, benennen, Stufe, Kräfte, entfernen", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.getByRole("button", { name: "Disziplin hinzufügen" }).click(); await p.fill("#disc-0", "Auspex");
  await p.locator(".disc .dots button").nth(2).click(); await p.fill("#discp-0", "Heightened Senses"); await p.waitForTimeout(1400);
  const d = (await db(p, "characters"))[1].sheet.disc; assert.deepEqual(d[0], { name: "Auspex", lvl: 3, powers: "Heightened Senses" });
  await p.locator('button[aria-label="Disziplin entfernen"]').click(); await p.waitForTimeout(1400); assert.deepEqual((await db(p, "characters"))[1].sheet.disc, []); return p;
});
T("U39", "Charaktere", "XP: frei = gesamt − ausgegeben; Werte werden auf 0..9999 begrenzt", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.fill("#n-xpTotal", "10"); await p.keyboard.press("Tab"); await p.waitForTimeout(200); await p.fill("#n-xpSpent", "3"); await p.keyboard.press("Tab"); await p.waitForTimeout(200);
  assert.match(await p.locator(".mono.muted").innerText(), /XP frei: 7/);
  await p.fill("#n-xpTotal", "99999"); await p.keyboard.press("Tab"); await p.waitForTimeout(200); assert.equal(await p.inputValue("#n-xpTotal"), "9999");
  await p.fill("#n-bp", "-5"); await p.keyboard.press("Tab"); await p.waitForTimeout(200); assert.equal(await p.inputValue("#n-bp"), "0");
  await p.fill("#n-bp", "99"); await p.keyboard.press("Tab"); await p.waitForTimeout(200); assert.equal(await p.inputValue("#n-bp"), "10"); return p;
});
T("U39b", "Charaktere", "Fokuswechsel von einem Zahlenfeld direkt in ein anderes (Klick) behält Eingabe und Fokus", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.click("#n-xpTotal"); await p.keyboard.type("10"); await p.click("#n-xpSpent"); await p.keyboard.type("3"); await p.waitForTimeout(300);
  assert.equal(Number(await p.inputValue("#n-xpSpent")), 3, "Eingabe im zweiten Feld ging verloren (Bogen wird beim Verlassen des ersten Feldes neu gezeichnet)");
  assert.equal(await p.inputValue("#n-xpTotal"), "10", "erstes Feld behält seinen Wert"); assert.match(await p.locator(".mono.muted").innerText(), /XP frei: 7/);
  await p.keyboard.press("Tab"); await p.waitForTimeout(200); assert.equal(await p.inputValue("#n-xpSpent"), "3", "Wert wird nach dem Verlassen normalisiert"); return p;
});
T("U40", "Charaktere", "Name ändern: Speichern und Liste zeigt neuen Namen", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.fill("#f-name", "Johana Neu"); await p.waitForTimeout(1400); await p.getByRole("button", { name: "← Alle Charaktere" }).click(); await p.waitForTimeout(400);
  assert.ok(await p.locator(".pc", { hasText: "Johana Neu" }).count()); return p;
});
T("U41", "Charaktere", "Schnelles Verlassen des Bogens speichert die letzte Änderung noch (Flush beim Wechsel)", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.locator('button[aria-label="Hunger 5"]').click(); await nav(p, "Sessions", 300); await sesOpen(p); await p.waitForTimeout(600);
  assert.equal((await db(p, "characters"))[1].sheet.hunger, 5); return p;
});
T("U42", "Charaktere", "Text in Bogen-Feldern erscheint als Text (kein HTML)", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  const x = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>'; await p.fill("#f-notes", x); await p.fill("#f-concept", x); await p.waitForTimeout(1400);
  await nav(p, "Charaktere", 400); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  assert.equal(await p.inputValue("#f-notes"), x); assert.equal(await p.evaluate(() => window.__xss), undefined); return p;
});
T("U43", "Charaktere", "Bogen eines gelöschten/unbekannten Eintrags zeigt Hinweis", async () => {
  const p = await openApp("st", "chars"); await p.evaluate(() => { window.__db.characters.length = 0; });
  await p.evaluate(() => { location.hash = "#start"; }); await p.waitForTimeout(300); await nav(p, "Charaktere", 400);
  assert.match(await p.locator("main").innerText(), /Noch keine freigegebenen Charaktere/); return p;
});

// =====================================================================
// D · Sessions
// =====================================================================
T("U50", "Sessions", "Session 1 mit Titel, Datum und Notiz der Spielerin wird angezeigt", async () => {
  const p = await openApp("player", "sessions/1"); assert.match(await p.locator(".sessions-list").innerText(), /Session 1 · Auftakt/);
  assert.match(await p.locator(".entry").innerText(), /Wir trafen Prinz\./); assert.equal(await p.locator(".entry .wlink").innerText(), "Prinz", "Verweis ist ein Link ins Wiki"); assert.match(await p.locator(".entry .by").innerText(), /Feller/); return p;
});
T("U51", "Sessions", "Neue Notiz anlegen (Session 2) erscheint in der Liste", async () => {
  const p = await openApp("player", "sessions/1"); await p.getByRole("button", { name: "Neue Notiz" }).click(); assert.equal(await p.inputValue("#note-session"), "1");
  await p.fill("#note-session", "2"); await p.fill("#note-body", "Zweite Nacht"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Notiz angelegt\./);
  assert.match(await p.locator(".sessions-list").innerText(), /Session 2/); assert.match(await p.locator(".article").innerText(), /Zweite Nacht/); return p;
});
T("U52", "Sessions", "Ungültige Session-Nummer wird abgewiesen", async () => {
  const p = await openApp("player", "sessions/1"); await p.getByRole("button", { name: "Neue Notiz" }).click();
  for (const v of ["0", "-1", "1.5", ""]) { await p.fill("#note-session", v); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Session-Nummer/); await p.waitForTimeout(150); }
  assert.equal((await db(p, "session_notes")).length, 1); return p;
});
T("U53", "Sessions", "Spieler: fremde Notizen ohne Bearbeiten-Knopf, eigene mit; Storyteller: Knopf an jeder Notiz", async () => {
  const a = await openApp("st", "sessions/1"); assert.equal(await a.locator(".entry button", { hasText: "Bearbeiten" }).count(), 1, "ST bearbeitet die Notiz der Spielerin"); await a.close();
  const b = await openApp("player", "start"); await b.evaluate(() => window.__db.session_notes.push({ id: "st-note", session_number: 1, author_id: "11111111-1111-1111-1111-111111111111", body: "Notiz des ST", created_at: new Date().toISOString(), updated_at: new Date().toISOString() }));
  await nav(b, "Sessions"); await sesOpen(b); assert.equal(await b.locator(".entry").count(), 2); assert.equal(await b.locator(".entry button", { hasText: "Bearbeiten" }).count(), 1); return b;
});
T("U54", "Sessions", "'Nur meine' zeigt nur eigene Notizen, 'Alle' kehrt zurück", async () => {
  const p = await openApp("player", "sessions/1"); await p.getByRole("button", { name: "Nur meine" }).click();
  assert.ok(await p.locator("h3", { hasText: "Meine Notizen" }).count()); assert.equal(await p.locator(".entry").count(), 1);
  await p.getByRole("button", { name: "Alle", exact: true }).click(); assert.ok(await p.locator("h2", { hasText: "Session 1" }).count()); return p;
});
T("U55", "Sessions", "Titel und Spieldatum der Session speichern", async () => {
  const p = await openApp("player", "sessions/1"); await p.locator("details[data-meta] summary").click(); await p.fill("#sess-title", "Neuer Titel"); await p.fill("#sess-date", "2026-10-05");
  await p.locator("details[data-meta]").getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert\./);
  assert.match(await p.locator(".sessions-list").innerText(), /Session 1 · Neuer Titel/); assert.match(await p.locator("details[data-meta] summary").innerText(), /05\.10\.2026/); return p;
});
T("U56", "Sessions", "Eigene Notiz bearbeiten und löschen (mit Rückfrage)", async () => {
  const p = await openApp("player", "sessions/1"); await p.locator(".entry button", { hasText: "Bearbeiten" }).click(); await p.fill("#note-body", "Geändert"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert\./);
  assert.match(await p.locator(".entry").innerText(), /Geändert/);
  await p.locator(".entry button", { hasText: "Bearbeiten" }).click(); await p.getByRole("button", { name: "Löschen", exact: true }).click(); assert.ok(await p.getByText("Wirklich?").count());
  await p.getByRole("button", { name: "Ja, löschen" }).click(); await waitToast(p, /Gelöscht\./); assert.equal((await db(p, "session_notes")).length, 0); return p;
});
T("U57", "Sessions", "Löschen abbrechen lässt die Notiz stehen", async () => {
  const p = await openApp("player", "sessions/1"); await p.locator(".entry button", { hasText: "Bearbeiten" }).click(); await p.getByRole("button", { name: "Löschen", exact: true }).click();
  assert.equal(await p.locator("dialog[data-ask][open]").count(), 1, "Popup erscheint"); await p.locator("dialog[data-ask]").getByRole("button", { name: "Abbrechen" }).click(); assert.equal((await db(p, "session_notes")).length, 1); return p;
});
T("U58", "Sessions", "Notiztext mit HTML/Script wird nur als Text dargestellt", async () => {
  const p = await openApp("player", "sessions/1"); await p.getByRole("button", { name: "Neue Notiz" }).click(); const x = '<img src=x onerror="window.__xss=1"><b>fett</b><script>window.__xss=2</script>';
  await p.fill("#note-body", x); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /angelegt/);
  assert.equal(await p.evaluate(() => window.__xss), undefined); assert.equal(await p.locator(".article b").count(), 0); assert.match(await p.locator(".article").innerText(), /<b>fett<\/b>/); return p;
});
T("U59", "Sessions", "Bearbeiten-Abbrechen verwirft Änderungen", async () => {
  const p = await openApp("player", "sessions/1"); await p.locator(".entry button", { hasText: "Bearbeiten" }).click(); await p.fill("#note-body", "Verworfen"); await p.getByRole("button", { name: "Abbrechen" }).click();
  assert.equal((await db(p, "session_notes"))[0].body, "Wir trafen [[Prinz]]."); return p;
});
const manySessions = "(() => { const db = window.__db; for (const n of [2, 3, 4, 5]) { db.sessions.push({ number: n, title: 'Nacht ' + n, play_date: null }); db.session_notes.push({ id: crypto.randomUUID(), session_number: n, author_id: '11111111-1111-1111-1111-111111111111', body: 'Notiz zu ' + n, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }); } })()";
const cardsOf = p => p.locator(".car-card");
T("U61", "Sessions", "1.117.0: Sessions als Karussell: eine Karte je Session von alt nach neu, die neueste ist aktiv, Inhalt baut nur die geöffnete Session auf, Zurück führt zum Karussell", async () => {
  const p = await openApp("player", "sessions", { init: "" }); await p.evaluate(manySessions); await nav(p, "Charaktere", 300); await nav(p, "Sessions", 700);
  assert.equal(await cardsOf(p).count(), 5); assert.equal(await p.locator(".car-card[data-on]").count(), 1, "genau eine aktive Karte"); assert.match(await p.locator(".car-card[data-on]").innerText(), /Session 5\b/, "neueste ist aktiv");
  assert.equal(await p.locator(".session-item").count(), 0, "im Karussell kein Inhalt"); assert.equal(await p.locator("details.session-item").count(), 0, "keine Liste mehr");
  assert.equal(await p.locator("[data-pager-next]").isDisabled(), true, "neueste: Weiter aus"); assert.equal(await p.locator(".toggle button", { hasText: "Blättern" }).count(), 0, "kein Umschalter Liste/Blättern");
  await sesOpen(p); assert.equal(await p.locator(".session-item .article").count(), 1, "nur die offene Session baut ihren Inhalt auf"); assert.match(await p.locator(".article").innerText(), /Notiz zu 5/);
  assert.equal(await hashOf(p), "#sessions/5"); await p.locator("[data-ses-back]").click(); await p.waitForTimeout(300); assert.equal(await p.locator(".session-item").count(), 0); assert.equal(await hashOf(p), "#sessions"); return p;
});
T("U62", "Sessions", "1.117.0: Karussell: Pfeile, Zeitleiste, „Neueste“ und „Springe zu“ wechseln die aktive Karte; in der geöffneten Session wechseln die Pfeile der Leiste", async () => {
  const p = await openApp("player", "sessions", { init: "" }); await p.evaluate(manySessions); await nav(p, "Charaktere", 300); await nav(p, "Sessions", 700);
  const act = () => p.locator(".car-card[data-on]").innerText().then(t => Number(/Session (\d+)/.exec(t)[1]));
  await p.locator("[data-pager-prev]").click(); await p.waitForTimeout(200); assert.equal(await act(), 4, "Pfeil zurück");
  await p.locator(".car-range").fill("2"); await p.waitForTimeout(200); assert.equal(await act(), 2, "Zeitleiste");
  await p.locator("[data-car-newest]").click(); await p.waitForTimeout(200); assert.equal(await act(), 5, "Neueste");
  await p.selectOption(".car-pick select", "3"); await p.waitForTimeout(200); assert.equal(await act(), 3, "Springe zu");
  await p.locator(".car-card[data-on]").click(); await p.locator("[data-ses-bar]").waitFor(); assert.equal(await p.locator(".session-item").getAttribute("data-session"), "3", "Tipp auf die aktive Karte öffnet");
  await p.locator("[data-ses-bar] [data-pager-next]").click(); await p.waitForTimeout(300); assert.equal(await p.locator(".session-item").getAttribute("data-session"), "4"); assert.equal(await hashOf(p), "#sessions/4"); return p;
});
T("U60", "Sessions", "Mehrere Notizen: eigener Abschnitt steht zuerst", async () => {
  const p = await openApp("player", "sessions/1"); await p.evaluate(() => window.__db.session_notes.push({ id: crypto.randomUUID(), session_number: 1, author_id: "11111111-1111-1111-1111-111111111111", body: "ST-Notiz", created_at: "2020-01-01T00:00:00Z", updated_at: "2020-01-01T00:00:00Z" }));
  await nav(p, "Charaktere", 300); await nav(p, "Sessions", 500); await sesOpen(p); const first = await p.locator(".entry").first().innerText(); assert.match(first, /Wir trafen/); return p;
});

// =====================================================================
// E · Private Notizen
// =====================================================================
T("U70", "Privat", "Spieler legt private Notiz an, bearbeitet und löscht sie", async () => {
  const p = await openApp("player", "private"); await p.getByRole("button", { name: "Neue private Notiz" }).click(); await p.fill("#rec-title", "Mein Verdacht"); await p.fill("#rec-body", "Text eins");
  await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Angelegt\./); assert.match(await p.locator(".article").innerText(), /Text eins/);
  await p.getByRole("button", { name: "Bearbeiten" }).click(); await p.fill("#rec-body", "Text zwei"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert\./);
  await p.getByRole("button", { name: "Bearbeiten" }).click(); await p.getByRole("button", { name: "Löschen", exact: true }).click(); await p.getByRole("button", { name: "Ja, löschen" }).click(); await waitToast(p, /Gelöscht\./);
  assert.equal((await db(p, "private_notes")).filter(n => n.title === "Mein Verdacht").length, 0); return p;
});
T("U71", "Privat", "Notiz ohne Titel heißt 'Ohne Titel'", async () => {
  const p = await openApp("player", "private"); await p.getByRole("button", { name: "Neue private Notiz" }).click(); await p.fill("#rec-body", "nur Text"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Angelegt/);
  assert.ok(await p.locator(".list button", { hasText: "Ohne Titel" }).count()); return p;
});
T("U72", "Privat", "ST: Bereich 'Storyteller → Private Spielernotizen' listet Notizen je Spieler", async () => {
  const p = await openApp("st", "st"); await stTab(p, "Private Spielernotizen").click(); await p.waitForTimeout(500);
  const t = await p.locator("main").innerText(); assert.match(t, /Feller/); assert.match(t, /Verdacht/); return p;
});
T("U73", "Privat", "Notiztext mit HTML wird nur als Text dargestellt", async () => {
  const p = await openApp("player", "private"); await p.getByRole("button", { name: "Neue private Notiz" }).click(); await p.fill("#rec-title", "<img src=x onerror=\"window.__xss=1\">"); await p.fill("#rec-body", "<script>window.__xss=2</script>");
  await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Angelegt/); assert.equal(await p.evaluate(() => window.__xss), undefined); return p;
});

// =====================================================================
// F · Wiki
// =====================================================================
T("U80", "Wiki", "Kategorien mit Seitenzahl; ST-Kategorie trägt 'versteckt'", async () => {
  const p = await openApp("st", "wiki"); const t = await p.locator(".cat-list").innerText(); assert.match(t, /Personen\s*1/); assert.match(t, /ST-Notizen/); assert.ok(await p.locator(".cat-list .badge.st").count()); return p;
});
T("U81", "Wiki", "Neue Seite: Titel ist Pflicht; Tags werden bereinigt (#, Leerzeichen)", async () => {
  const p = await openApp("player", "wiki"); await p.getByRole("button", { name: "Neue Seite" }).click(); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Titel/);
  await p.fill("#wp-title", "Testseite"); await p.fill("#wp-tags", "#a, b ,, #c"); await p.fill("#wp-body", "Inhalt"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Seite angelegt\./);
  assert.equal(await p.locator(".article h2").innerText(), "Testseite"); assert.deepEqual(await p.locator(".article .chip").allInnerTexts(), ["#a", "#b", "#c"]); return p;
});
T("U82", "Wiki", "[[Verweise]]: vorhandene Seite = Knopf, fehlende = markierter Text mit Hinweis", async () => {
  const p = await openApp("player", "wiki"); await p.locator(".list button", { hasText: "Prinz" }).click();
  assert.equal(await p.locator(".article .wlink.missing").getAttribute("title"), "Seite existiert noch nicht");
  await p.getByRole("button", { name: "Neue Seite" }).click(); await p.fill("#wp-title", "Elysium"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /angelegt/);
  await p.locator(".list button", { hasText: "Prinz" }).click(); await p.locator(".article button.wlink", { hasText: "Elysium" }).click(); assert.equal(await p.locator(".article h2").innerText(), "Elysium"); return p;
});
T("U353", "Wiki", "Nicht kanonisch: nur der ST sieht das Kennzeichen und kann es per Knopf umschalten; Spieler sehen es nicht", async () => {
  const p = await openApp("st", "wiki"); await p.locator(".list button", { hasText: "Prinz" }).click();
  assert.match(await p.locator(".wiki-grid .list button", { hasText: "Prinz" }).innerText(), /nicht kanonisch/i); assert.match(await p.locator("article .eyebrow").first().innerText(), /nicht kanonisch/i);
  await p.getByRole("button", { name: "Als kanonisch bestätigen" }).click(); await p.waitForTimeout(600);
  assert.equal((await db(p, "wiki_pages")).find(x => x.title === "Prinz").kanonisch, true); assert.doesNotMatch(await p.locator("article .eyebrow").first().innerText(), /nicht kanonisch/i);
  const q = await openApp("player", "wiki"); await q.locator(".list button", { hasText: "Prinz" }).click(); assert.doesNotMatch(await q.locator(".wiki-grid").innerText(), /nicht kanonisch|kanonisch bestätigen/i); return p;
});
T("U355", "Wiki", "Dokumente an Wiki-Seiten: Verknüpfen und Lösen am Eintrag, Anzeige als Block „Dokumente“, im Bereich Dokumente als Marke „Wiki: Titel“ mit Sprung zurück", async () => {
  const p = await openApp("player", "wiki"); await p.locator(".list button", { hasText: "Prinz" }).click(); await p.waitForTimeout(400);
  await p.evaluate(() => { const id = crypto.randomUUID(); window.__db.documents.push({ id, title: "Porträt Prinz", description: "", storage_path: "x/" + id + ".png", file_name: "p.png", content_type: "image/png", size_bytes: 1, draft: false, uploader_id: "11111111-1111-1111-1111-111111111111", created_at: new Date().toISOString() }); });
  await nav(p, "Dokumente", 500); await nav(p, "Wiki", 700); await p.locator(".list button", { hasText: "Prinz" }).click(); await p.waitForTimeout(500);
  await p.locator("[data-doclinks=wiki]").getByLabel("Dokument verknüpfen").selectOption({ label: "Porträt Prinz" }); await p.locator("[data-doclinks=wiki]").getByRole("button", { name: "Verknüpfen", exact: true }).click(); await waitToast(p, /Verknüpft\./); await p.waitForTimeout(400);
  const l = (await db(p, "document_links"))[0]; assert.equal(l.scope, "wiki"); assert.equal(l.node_key, (await db(p, "wiki_pages")).find(x => x.title === "Prinz").id);
  assert.match(await p.locator("article [data-doclinks=wiki]").innerText(), /Porträt Prinz/);
  await nav(p, "Dokumente", 700); const chip = p.locator(".doc", { hasText: "Porträt Prinz" }).locator("[data-doc-links] .chip"); assert.match(await chip.innerText(), /Wiki: Prinz/);
  await chip.locator(".linkbtn").first().click(); await p.waitForTimeout(900); assert.match(await p.locator("article h2").innerText(), /Prinz/);
  await p.getByRole("button", { name: "Verknüpfung lösen: Porträt Prinz" }).click(); await p.locator("dialog[data-ask]").getByRole("button", { name: "Ja, lösen" }).click(); await waitToast(p, /Verknüpfung gelöst/); assert.equal((await db(p, "document_links")).length, 0); return p;
});
T("U326", "Wiki", "Verlinkt von: Seite nennt alle Seiten, die auf sie verweisen, ein Klick öffnet sie; ohne Verweise ein Hinweis. Ab drei Zwischenüberschriften steht eine Gliederung über dem Text", async () => {
  const p = await openApp("player", "wiki"); await p.locator(".list button", { hasText: "Prinz" }).click();
  assert.match(await p.locator("[data-backlinks]").innerText(), /Keine andere Seite verweist hierher/); assert.equal(await p.locator("[data-toc]").count(), 0, "ohne Überschriften keine Gliederung");
  await p.getByRole("button", { name: "Neue Seite" }).click(); await p.fill("#wp-title", "Elysium"); await p.fill("#wp-body", "# Lage\nAm Hafen.\n## Regeln\nKeine Gewalt.\n### **Gäste**\nNur mit [[Prinz]]."); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /angelegt/);
  assert.deepEqual(await p.locator("[data-toc] li").allInnerTexts(), ["Lage", "Regeln", "Gäste"]);
  await p.locator("[data-toc] li button", { hasText: "Gäste" }).click();
  assert.equal(await p.locator("[data-backlinks] button").allInnerTexts().then(x => x.join("|")), "Prinz");
  await p.locator("[data-backlinks] button", { hasText: "Prinz" }).click(); assert.equal(await p.locator(".article h2").innerText(), "Prinz");
  assert.deepEqual(await p.locator("[data-backlinks] button").allInnerTexts(), ["Elysium"], "Rückverweis in beide Richtungen"); return p;
});
T("U83", "Wiki", "Verweis ohne Beachtung der Groß-/Kleinschreibung", async () => {
  const p = await openApp("player", "wiki"); await p.locator(".list button", { hasText: "Prinz" }).click(); await p.getByRole("button", { name: "Bearbeiten" }).click(); await p.fill("#wp-body", "[[prinz]] und [[PRINZ]]");
  await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert/); assert.equal(await p.locator(".article button.wlink").count(), 2); return p;
});
T("U84", "Wiki", "Suche und Tag-Filter grenzen die Liste ein", async () => {
  const p = await openApp("player", "wiki"); await p.fill("#wiki-search", "zzz"); assert.match(await p.locator(".wiki-grid").innerText(), /Keine Seiten\./);
  await p.fill("#wiki-search", "prinz"); assert.ok(await p.locator(".list button", { hasText: "Prinz" }).count());
  await p.fill("#wiki-search", ""); await p.locator(".wiki-tags > summary").click(); assert.equal(await p.locator(".wiki-tags").evaluate(e => e.open), true); await p.locator(".chip", { hasText: "#camarilla" }).click(); assert.ok(await p.locator(".list button", { hasText: "Prinz" }).count()); await p.locator(".wiki-tags > summary").click(); assert.equal(await p.locator(".wiki-tags").evaluate(e => e.open), false); assert.match(await p.locator(".wiki-tags > summary").innerText(), /#camarilla/, "gewählter Tag steht auch bei zu"); return p;
});
T("U85", "Wiki", "Seite bearbeiten, Kategorie wechseln, löschen (Ersteller)", async () => {
  const p = await openApp("player", "wiki"); await openMore(p); await p.getByRole("button", { name: "Kategorie hinzufügen" }).click(); await p.fill("#newcat", "Orte"); await p.getByRole("button", { name: "Anlegen" }).click(); await waitToast(p, /Kategorie angelegt/);
  await p.locator(".cat-list button", { hasText: "Personen" }).click(); await p.locator(".list button", { hasText: "Prinz" }).click(); await p.getByRole("button", { name: "Bearbeiten" }).click();
  await p.selectOption("#wp-cat", { label: "Orte" }); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert/);
  assert.match(await p.locator(".cat-list .current, .cat-list [aria-current=true]").innerText(), /Orte/);
  await p.getByRole("button", { name: "Bearbeiten" }).click(); await p.getByRole("button", { name: "Löschen", exact: true }).click(); await p.getByRole("button", { name: "Ja, löschen" }).click(); await waitToast(p, /Gelöscht/); return p;
});
T("U86", "Wiki", "Spieler sieht keine Kategorie-Verwaltung (Umbenennen/Löschen)", async () => {
  const p = await openApp("player", "wiki"); await openMore(p); assert.equal(await p.getByRole("button", { name: "Kategorie verwalten", exact: true }).count(), 0, "Spieler sehen kein Verwalten"); return p;
});
T("U87", "Wiki", "ST: Kategorie umbenennen; leere löschen; belegte nicht", async () => {
  const p = await openApp("st", "wiki"); await p.locator(".cat-list button", { hasText: "ST-Notizen" }).click(); await openMore(p); await p.getByRole("button", { name: "Kategorie verwalten", exact: true }).click();
  await p.fill("#cat-rename", "Geheim"); await p.getByRole("button", { name: "Umbenennen" }).click(); await waitToast(p, /Umbenannt/); assert.ok(await p.locator(".cat-list button", { hasText: "Geheim" }).count());
  await openMore(p); await p.getByRole("button", { name: "Kategorie verwalten", exact: true }).click(); await p.getByRole("button", { name: "Löschen", exact: true }).click(); await p.getByRole("button", { name: "Ja, löschen" }).click(); await waitToast(p, /Gelöscht/);
  await p.locator(".cat-list button", { hasText: "Personen" }).click(); await openMore(p); await p.getByRole("button", { name: "Kategorie verwalten", exact: true }).click(); assert.match(await p.locator(".wiki-manage").innerText(), /Löschen erst, wenn die Kategorie leer ist/); return p;
});
T("U88", "Wiki", "HTML/Script in Titel, Tags, Text und Kategorie wird nicht ausgeführt", async () => {
  const p = await openApp("st", "wiki"); const x = '<img src=x onerror="window.__xss=1">';
  await openMore(p); await p.getByRole("button", { name: "Kategorie hinzufügen" }).click(); await p.fill("#newcat", x); await p.getByRole("button", { name: "Anlegen" }).click(); await waitToast(p, /Kategorie angelegt/);
  await p.getByRole("button", { name: "Neue Seite" }).click(); await p.fill("#wp-title", x); await p.fill("#wp-tags", x); await p.fill("#wp-body", x + "[[" + x + "]]<script>window.__xss=2</script>");
  await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /angelegt/); assert.equal(await p.evaluate(() => window.__xss), undefined); assert.equal(await p.locator("main img").count(), 0); return p;
});
T("U89", "Wiki", "Leeres Kategoriename-Feld legt nichts an", async () => {
  const p = await openApp("player", "wiki"); const n = (await db(p, "wiki_categories")).length; await openMore(p); await p.getByRole("button", { name: "Kategorie hinzufügen" }).click(); await p.fill("#newcat", "   "); await p.getByRole("button", { name: "Anlegen" }).click();
  await p.waitForTimeout(300); assert.equal((await db(p, "wiki_categories")).length, n); return p;
});
T("U90", "Wiki", "Sehr lange Seite (200 KB) lässt sich speichern und anzeigen", async () => {
  const p = await openApp("player", "wiki"); await p.getByRole("button", { name: "Neue Seite" }).click(); await p.fill("#wp-title", "Lang"); await p.fill("#wp-body", "x".repeat(200000));
  const t0 = Date.now(); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /angelegt/); assert.ok(Date.now() - t0 < 4000); return p;
});

// =====================================================================
// G · Dokumente
// =====================================================================
const upl = (p, name, mime, size = 10) => p.setInputFiles("#up-file", { name, mimeType: mime, buffer: Buffer.alloc(size, 1) });
T("U100", "Dokumente", "Upload ohne Datei, mit unzulässigem Typ und über 20 MB wird abgewiesen", async () => {
  const p = await openApp("player", "docs"); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Datei wählen/);
  await p.setInputFiles("#up-file", { name: "x.exe", mimeType: "application/x-msdownload", buffer: Buffer.alloc(5) }); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /nicht unterstützt/);
  await upl(p, "gross.pdf", "application/pdf", 21 * 1024 * 1024); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /zu groß/);
  assert.equal((await p.evaluate(() => window.__uploads || [])).length, 0); return p;
});
T("U101", "Dokumente", "PDF, PNG und Markdown (ohne MIME) werden akzeptiert; Pfad = <uid>/<uuid>-<name>", async () => {
  const p = await openApp("player", "docs");
  for (const [n, m] of [["a.pdf", "application/pdf"], ["b.png", "image/png"], ["c.md", ""]]) { await upl(p, n, m); await p.fill("#up-title", "T " + n); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Hochgeladen\./); await p.waitForTimeout(300); }
  const u = await p.evaluate(() => window.__uploads); assert.equal(u.length, 3); assert.ok(u.every(x => /^22222222-2222-2222-2222-222222222222\/[0-9a-f-]{36}-[\w.\-]+$/.test(x.path)), JSON.stringify(u));
  assert.equal(u[2].type, "text/markdown"); const rows = await db(p, "documents"); assert.equal(rows.filter(r => r.title.startsWith("T ")).length, 3); return p;
});
T("U102", "Dokumente", "Dateinamen mit Umlauten, Leerzeichen und Pfadtricks werden bereinigt", async () => {
  const p = await openApp("player", "docs"); await upl(p, "Ärger über ß ../../x y.pdf", "application/pdf"); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Hochgeladen/);
  const path0 = (await p.evaluate(() => window.__uploads))[0].path; assert.equal(path0.split("/").length, 2, "genau ein Ordner: " + path0); assert.ok(!path0.split("/").some(seg => seg === ".."), path0); assert.match(path0, /^[\w\-/.]+$/); return p;
});
T("U103", "Dokumente", "Upload-Fehler: Meldung, Button wieder bedienbar, kein Dokumenteintrag", async () => {
  const p = await openApp("player", "docs", { init: "window.__UPLOAD_ERROR = true" }); await upl(p, "a.pdf", "application/pdf"); const n = (await db(p, "documents")).length; await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Fehler/);
  assert.equal(await p.getByRole("button", { name: "Hochladen" }).isEnabled(), true); assert.equal((await db(p, "documents")).length, n); return p;
});
T("U104", "Dokumente", "ST: Entwurf hochladen, erscheint unter 'ST-Entwürfe', 'Freigeben' macht ihn öffentlich", async () => {
  const p = await openApp("st", "docs"); await upl(p, "e.pdf", "application/pdf"); await p.fill("#up-title", "Entwurf X"); await p.check("#up-draft"); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Hochgeladen/);
  assert.ok(await p.locator("h3", { hasText: "ST-Entwürfe" }).count()); const card = p.locator(".doc", { hasText: "Entwurf X" }); await card.getByRole("button", { name: "Freigeben" }).click(); await waitToast(p, /freigegeben/);
  assert.equal((await db(p, "documents")).find(d => d.title === "Entwurf X").draft, false); return p;
});
T("U105", "Dokumente", "Spieler hat keine Entwurf-Option; Löschen nur bei eigenen Dokumenten", async () => {
  const p = await openApp("player", "docs"); assert.equal(await p.locator("#up-draft").count(), 0);
  await p.evaluate(() => window.__db.documents.push({ id: crypto.randomUUID(), title: "Fremd", description: "", storage_path: "x/y.pdf", file_name: "y.pdf", content_type: "application/pdf", size_bytes: 1, draft: false, uploader_id: "11111111-1111-1111-1111-111111111111", created_at: new Date().toISOString() }));
  await upl(p, "m.pdf", "application/pdf"); await p.fill("#up-title", "Meins"); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Hochgeladen/);
  assert.equal(await p.locator(".doc", { hasText: "Fremd" }).getByRole("button", { name: "Löschen" }).count(), 0); assert.equal(await p.locator(".doc", { hasText: "Meins" }).getByRole("button", { name: "Löschen" }).count(), 1); return p;
});
T("U106", "Dokumente", "Dokument löschen: Rückfrage, Datenbank und Speicher werden bereinigt", async () => {
  const p = await openApp("player", "docs"); await upl(p, "m.pdf", "application/pdf"); await p.fill("#up-title", "Weg"); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Hochgeladen/);
  const card = p.locator(".doc", { hasText: "Weg" }); await card.getByRole("button", { name: "Löschen" }).click(); await p.getByRole("button", { name: "Ja, löschen" }).click(); await waitToast(p, /Gelöscht/);
  assert.equal((await db(p, "documents")).filter(d => d.title === "Weg").length, 0); return p;
});
T("U107", "Dokumente", "Dokumenttitel mit HTML wird nur als Text angezeigt", async () => {
  const p = await openApp("player", "docs"); await upl(p, "m.pdf", "application/pdf"); await p.fill("#up-title", '<img src=x onerror="window.__xss=1">'); await p.fill("#up-desc", "<script>window.__xss=2</script>");
  await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Hochgeladen/); assert.equal(await p.evaluate(() => window.__xss), undefined); assert.equal(await p.locator(".docs img[src='x']").count(), 0); return p;
});
T("U109", "Dokumente", "Titel und Beschreibung ändern: Uploader bei eigenen Dokumenten, ST bei allen; fremde Dokumente haben für Spieler keinen Bearbeiten-Knopf; leerer Titel wird abgewiesen", async () => {
  const p = await openApp("player", "docs"); await p.evaluate(() => window.__db.documents.push({ id: crypto.randomUUID(), title: "Fremd", description: "", storage_path: "x/y.pdf", file_name: "y.pdf", content_type: "application/pdf", size_bytes: 1, draft: false, uploader_id: "11111111-1111-1111-1111-111111111111", created_at: new Date().toISOString() }));
  await upl(p, "m.pdf", "application/pdf"); await p.fill("#up-title", "Meins"); await p.fill("#up-desc", "alt"); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Hochgeladen/);
  assert.equal(await p.locator(".doc", { hasText: "Fremd" }).getByRole("button", { name: "Bearbeiten" }).count(), 0); const mine = p.locator(".doc", { hasText: "Meins" });
  await mine.getByRole("button", { name: "Bearbeiten" }).click(); await p.fill("#doc-title", "  "); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Titel/);
  await p.fill("#doc-title", "Umbenannt <b>x</b>"); await p.fill("#doc-desc", "Neue Beschreibung"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert/); await p.waitForTimeout(300);
  const r = (await db(p, "documents")).find(d => d.description === "Neue Beschreibung"); assert.equal(r.title, "Umbenannt <b>x</b>"); assert.equal(r.storage_path.startsWith("22222222"), true, "Speicherpfad bleibt"); assert.equal(await p.locator(".doc b").count(), 0, "Titel erscheint als Text");
  assert.match(await p.locator(".docs").innerText(), /Neue Beschreibung/);
  await p.locator(".doc", { hasText: "Umbenannt" }).getByRole("button", { name: "Bearbeiten" }).click(); await p.getByRole("button", { name: "Abbrechen" }).click(); assert.equal(await p.locator("#doc-title").count(), 0); await p.close();
  const st = await openApp("st", "docs"); await st.locator(".doc", { hasText: "Annales" }).getByRole("button", { name: "Bearbeiten" }).click(); await st.fill("#doc-title", "Annales (neu)"); await st.getByRole("button", { name: "Speichern" }).click(); await waitToast(st, /Gespeichert/); await st.waitForTimeout(300);
  assert.ok((await db(st, "documents")).some(d => d.title === "Annales (neu)")); return st;
});
const addDoc = (p, title = "Handout") => p.evaluate(t => { const id = crypto.randomUUID(); window.__db.documents.push({ id, title: t, description: "", storage_path: "x/" + id + ".pdf", file_name: "h.pdf", content_type: "application/pdf", size_bytes: 1, draft: false, uploader_id: "11111111-1111-1111-1111-111111111111", created_at: new Date().toISOString() }); return id; }, title);
const tapNode = (p, label) => cyEval(p, (cy, l) => cy.nodes().filter(n => n.data("label") === l)[0].emit("tap"), label);
T("U230", "Dokument-Verknüpfung", "Spielerkarte: Dokumente am Knoten verknüpfen nur im Modus Bearbeitung; Verknüpfung erscheint am Dokument; Klick am Dokument springt zum Knoten; Lösen von beiden Seiten", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await addDoc(p, "Handout");
  await tapNode(p, "Prinz Balthasar"); await p.waitForTimeout(400); assert.equal(await p.getByLabel("Dokument verknüpfen").count(), 0, "in Ansicht kein Verknüpfen");
  await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await p.waitForTimeout(500); await tapNode(p, "Prinz Balthasar"); await p.waitForTimeout(500);
  await p.getByRole("button", { name: "Verknüpfen", exact: true }).click(); await waitToast(p, /Bitte ein Dokument wählen/);
  await p.getByLabel("Dokument verknüpfen").selectOption({ label: "Handout" }); await p.getByRole("button", { name: "Verknüpfen", exact: true }).click(); await waitToast(p, /Verknüpft\./); await p.waitForTimeout(400);
  const l = (await db(p, "document_links"))[0]; assert.equal(l.scope, "player"); assert.equal(l.label, "Prinz Balthasar"); assert.ok(l.node_key && l.document_id);
  assert.match(await p.locator("[data-doclinks=player]").innerText(), /Handout/); assert.equal(await p.locator("[data-doclinks=player] .linkbtn", { hasText: "Handout" }).count(), 1);
  await nav(p, "Dokumente", 700); const chip = p.locator(".doc", { hasText: "Handout" }).locator("[data-doc-links] .chip"); assert.equal(await chip.count(), 1); assert.match(await chip.innerText(), /Prinz Balthasar/);
  await chip.locator(".linkbtn").first().click(); await p.waitForTimeout(2200); assert.ok(await p.locator(".map-panel h3", { hasText: "Prinz Balthasar" }).count(), "Sprung zum Knoten");
  await p.locator("[data-doclinks=player] .linkbtn", { hasText: "Handout" }).click(); await p.waitForTimeout(700); assert.match(await p.locator("main h2").first().innerText(), /Dokumente/); assert.ok((await p.locator('.doc[data-doc]', { hasText: "Handout" }).getAttribute("style") || "").includes("outline"), "Dokument ist hervorgehoben");
  await p.locator(".doc", { hasText: "Handout" }).getByRole("button", { name: /Verknüpfung lösen/ }).click(); await p.locator("dialog[data-ask]").getByRole("button", { name: "Ja, lösen" }).click(); await waitToast(p, /Verknüpfung gelöst/); await p.waitForTimeout(300); assert.equal((await db(p, "document_links")).length, 0); return p;
});
T("U231", "Dokument-Verknüpfung", "Spielerkarte: Verknüpfung im Detailfeld lösen (Bearbeitung); Knoten ohne Dokumente zeigt in Ansicht nichts", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); const id = await addDoc(p, "Karte der Stadt");
  const nodeId = await cyEval(p, cy => cy.nodes().filter(n => n.data("label") === "Prinz Balthasar")[0].id()); await p.evaluate(([d, k]) => window.__db.document_links.push({ id: crypto.randomUUID(), document_id: d, scope: "player", node_key: k, label: "Prinz Balthasar" }), [id, nodeId]);
  await tapNode(p, "Prinz Balthasar"); await p.waitForTimeout(500); assert.match(await p.locator("[data-doclinks=player]").innerText(), /Karte der Stadt/); assert.equal(await p.getByRole("button", { name: /Verknüpfung lösen/ }).count(), 0, "in Ansicht kein Lösen");
  await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await p.waitForTimeout(500); await tapNode(p, "Prinz Balthasar"); await p.waitForTimeout(500);
  await p.getByRole("button", { name: "Verknüpfung lösen: Karte der Stadt" }).click(); await p.locator("dialog[data-ask]").getByRole("button", { name: "Ja, lösen" }).click(); await waitToast(p, /Verknüpfung gelöst/); await p.waitForTimeout(300); assert.equal((await db(p, "document_links")).length, 0);
  await tapNode(p, "Johana Talschmidt"); await p.waitForTimeout(400); assert.equal(await p.getByLabel("Dokument verknüpfen").count(), 1, "Bearbeitung bietet das Verknüpfen an"); return p;
});
T("U232", "Dokument-Verknüpfung", "Storytellerkarte: NPC mit Dokument verknüpfen, am Dokument sichtbar (nur ST), Klick springt zum NPC; Spieler sehen keine Verknüpfungen der Storytellerkarte", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await addDoc(p, "Dossier"); await tapNode(p, "Balthasar"); await p.waitForTimeout(500);
  await p.getByLabel("Dokument verknüpfen").selectOption({ label: "Dossier" }); await p.getByRole("button", { name: "Verknüpfen", exact: true }).click(); await waitToast(p, /Verknüpft\./); await p.waitForTimeout(400);
  const l = (await db(p, "document_links"))[0]; assert.equal(l.scope, "st"); assert.equal(l.node_key, "a1"); assert.equal(l.label, "Balthasar");
  await nav(p, "Dokumente", 700); const chip = p.locator(".doc", { hasText: "Dossier" }).locator("[data-doc-links] .chip"); assert.match(await chip.innerText(), /ST: Balthasar/);
  await chip.locator(".linkbtn").first().click(); await p.waitForTimeout(3000); assert.ok(await p.locator(".map-panel h3", { hasText: "Balthasar" }).count(), "Sprung zum NPC auf der Storytellerkarte"); assert.match(await p.locator("[data-doclinks=st]").innerText(), /Dossier/);
  const q = await openApp("player", "docs"); await addDoc(q, "Dossier"); await q.evaluate(() => { const d = window.__db.documents.find(x => x.title === "Dossier"); window.__db.document_links.push({ id: crypto.randomUUID(), document_id: d.id, scope: "st", node_key: "a1", label: "Balthasar" }); });
  await nav(q, "Charaktere", 300); await nav(q, "Dokumente", 700); assert.equal(await q.locator("[data-doc-links]").count(), 0, "Spieler sehen keine ST-Verknüpfungen"); return q;
});
T("U108", "Dokumente", "Bild-Dokument zeigt Vorschau mit Alternativtext", async () => {
  const p = await openApp("player", "docs"); await upl(p, "b.png", "image/png"); await p.fill("#up-title", "Karte Kiel"); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Hochgeladen/);
  assert.equal(await p.locator('.doc img[alt="Karte Kiel"]').count(), 1); return p;
});

// =====================================================================
// H · Spielerkarte
// =====================================================================
T("U110", "Spielerkarte", "Karte zeigt Knoten, Verbindungen und Statuszeile", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); assert.equal(await cyEval(p, cy => cy.nodes().length), 3); assert.match(await p.locator("main").innerText(), /3 Knoten · 1 Verbindungen/); return p;
});
T("U110f", "Spielerkarte", "Suche mit mehreren Treffern: alle als Liste, zugeklappt; Aufklappen zeigt den Inhalt", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.fill("#map-search", "a"); await p.waitForTimeout(600);
  assert.equal(await p.locator(".map-panel details").count(), 3); assert.equal(await p.locator(".map-panel details[open]").count(), 0, "mehrere Treffer = zugeklappt");
  assert.match(await p.locator(".map-panel [role=status]").innerText(), /3 Treffer/i);
  await p.locator(".map-panel summary", { hasText: "Prinz Balthasar" }).click(); await p.waitForTimeout(300);
  assert.equal(await p.locator(".map-panel details[open]").count(), 1); assert.match(await p.locator(".map-panel details[open]").innerText(), /Verbindungen \(1\)/i); return p;
});
T("U110g", "Spielerkarte", "Suche: Nicht-Treffer werden ausgeblendet; leere Suche stellt alles wieder her", async () => {
  const p = await openApp("player", "map", { wait: 1800 });
  await p.fill("#map-search", "a"); await p.waitForTimeout(600); assert.equal(await cyEval(p, cy => cy.nodes(".faded").length), 0, "alle drei sind Treffer");
  await p.fill("#map-search", "johana"); await p.waitForTimeout(600); assert.equal(await cyEval(p, cy => cy.nodes(".faded").length), 2, "Rest ausgeblendet");
  await p.fill("#map-search", ""); await p.waitForTimeout(500); assert.equal(await cyEval(p, cy => cy.elements(".faded").length), 0); assert.match(await p.locator(".map-panel").textContent(), /Die Suche zeigt alle Treffer als Liste/); return p;
});
T("U110h", "Spielerkarte", "Suche ohne Treffer meldet 'Keine Treffer'", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.fill("#map-search", "zzz"); await p.waitForTimeout(500); assert.match(await p.locator(".map-panel").innerText(), /keine treffer/i); assert.equal(await p.locator(".map-panel details").count(), 0); return p;
});
T("U110i", "Spielerkarte", "Treffer wechselt von mehreren auf einen: Eintrag ist aufgeklappt", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.fill("#map-search", "a"); await p.waitForTimeout(500); assert.equal(await p.locator(".map-panel details[open]").count(), 0);
  await p.fill("#map-search", "balthasar"); await p.waitForTimeout(500); assert.equal(await p.locator(".map-panel details").count(), 1); assert.equal(await p.locator(".map-panel details[open]").count(), 1); return p;
});
T("U110j", "Spielerkarte", "Suche findet Teilwörter ohne Beachtung der Großschreibung", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.fill("#map-search", "TALSCH"); await p.waitForTimeout(500); assert.ok(await p.locator(".map-panel summary", { hasText: "Johana" }).count()); return p;
});
T("U110k", "Spielerkarte", "Knoten auf der Karte antippen beendet die Trefferliste und zeigt die Einzelansicht", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.fill("#map-search", "a"); await p.waitForTimeout(500);
  await cyEval(p, cy => cy.nodes()[0].emit("tap")); await p.waitForTimeout(300); assert.equal(await p.locator(".map-panel details").count(), 0); assert.ok(await p.locator(".map-panel h3").count()); return p;
});
T("U111", "Spielerkarte", "Knoten antippen zeigt Details und Verbindungen; Bearbeiten/Löschen erst im Bearbeitungsmodus", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await cyEval(p, cy => cy.nodes().filter(n => n.data("label") === "Prinz Balthasar")[0].emit("tap")); const t = await p.locator(".map-panel").innerText();
  assert.match(t, /Prinz Balthasar/); assert.match(t, /verbindungen \(1\)/i);
  assert.equal(await p.locator(".map-panel button", { hasText: /^(Bearbeiten|Löschen)$/ }).count(), 0, "in Ansicht keine Bearbeiten/Löschen-Knöpfe");
  await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); assert.ok(await p.locator(".map-panel button", { hasText: /^Bearbeiten$/ }).count()); assert.ok(await p.locator(".map-panel button", { hasText: /^Löschen$/ }).count()); return p;
});
T("U110b", "Spielerkarte", "Standard ist Ansicht: Schalter vorhanden, Anlegen/Neu anordnen ausgeblendet, Knoten nicht verschiebbar", async () => {
  const p = await openApp("player", "map", { wait: 1800 });
  assert.equal(await p.locator('.toggle button[aria-pressed="true"]').innerText(), "Ansicht");
  for (const n of ["Person/Ort hinzufügen", "Verbindung per Formular", "Neu anordnen"]) assert.equal(await p.getByRole("button", { name: n }).isVisible(), false, n + " sichtbar in Ansicht");
  const n = await cyEval(p, cy => { const x = cy.nodes()[1]; return { id: x.id(), rx: x.renderedPosition().x, ry: x.renderedPosition().y, grab: x.grabbable() }; }); assert.equal(n.grab, false);
  const before = JSON.stringify((await db(p, "map_positions")).map(x => [x.node_key, x.x, x.y]).sort()); const box = await p.locator(".map-canvas").boundingBox();
  await p.mouse.move(box.x + n.rx, box.y + n.ry); await p.mouse.down(); await p.mouse.move(box.x + n.rx + 60, box.y + n.ry + 40, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(1300);
  const after = await cyEval(p, (cy, id) => { const q = cy.getElementById(id).position(); return [Math.round(q.x), Math.round(q.y)]; }, n.id); assert.deepEqual(JSON.stringify((await db(p, "map_positions")).map(x => [x.node_key, x.x, x.y]).sort()), before, "Positionen in Ansicht unverändert");
  assert.ok(Array.isArray(after)); return p;
});
T("U110c", "Spielerkarte", "Bearbeitung zeigt die Knöpfe; Zurück auf Ansicht schließt offene Formulare und sperrt wieder", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await openMore(p); for (const n of ["Person/Ort hinzufügen", "Verbindung per Formular", "Neu anordnen"]) assert.equal(await p.getByRole("button", { name: n }).isVisible(), true, n + " fehlt in Bearbeitung");
  await p.getByRole("button", { name: "Person/Ort hinzufügen" }).click(); assert.equal(await p.locator("#nf-label").count(), 1);
  await p.getByRole("button", { name: "Ansicht", exact: true }).click(); assert.equal(await p.locator("#nf-label").count(), 0, "Formular geschlossen"); assert.equal(await p.getByRole("button", { name: "Person/Ort hinzufügen" }).isVisible(), false);
  assert.equal(await cyEval(p, cy => cy.nodes()[0].grabbable()), false); return p;
});
T("U110d", "Spielerkarte", "Suche, Filter und Auswahl funktionieren auch in Ansicht", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.fill("#map-search", "prinz"); await p.waitForTimeout(500); assert.equal(await p.locator(".map-panel details").count(), 1); assert.equal(await p.locator(".map-panel details[open]").count(), 1, "ein Treffer = aufgeklappt"); assert.ok(await p.locator(".map-panel summary", { hasText: "Prinz Balthasar" }).count());
  await openLegend(p); const chip = p.locator(".legend-fold .chip", { hasText: "Kindred" }); await chip.click(); assert.ok(await cyEval(p, cy => cy.nodes(".hide").length) >= 1); return p;
});
// Echte Touch-Wische über das Chrome-Protokoll (Geschwindigkeit zählt): sanft = eine Karte, kräftig = mehrere, Tipp während des Drehens hält an
const touchSwipe = async (p, x0, dx, ms, y = 300, steps = 10) => {
  const c = await p.context().newCDPSession(p); const pt = x => [{ x, y, id: 0 }];
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(x0) });
  for (let i = 1; i <= steps; i++) { await p.waitForTimeout(ms / steps); await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(x0 + dx * i / steps) }); }
  await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); return c;
};
const actNo = p => p.locator(".car-card[data-on]").innerText().then(t => Number(/Session (\d+)/.exec(t)[1]));
const carMany = (p, n = 20) => p.evaluate(n => { const db = window.__db; for (let k = 2; k <= n; k++) { db.sessions.push({ number: k, title: "Nacht " + k, play_date: null }); db.session_notes.push({ id: crypto.randomUUID(), session_number: k, author_id: "11111111-1111-1111-1111-111111111111", body: "Notiz zu " + k, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }); } }, n);
T("U447", "Sessions", "1.117.0: Karussell per Touch: sanfter Wisch dreht eine Karte, kräftiger mehrere (Schwung), langsames Ziehen folgt dem Finger, der Reiter bleibt, am Rand zäh", async () => {
  const p = await openApp("player", "sessions", { viewport: { width: 390, height: 800 }, touch: true, motion: true, init: "" }); await carMany(p); await nav(p, "Charaktere", 300); await nav(p, "Sessions", 900);
  assert.equal(await actNo(p), 20); const hash = await hashOf(p), box = await p.locator(".car").boundingBox(), y = box.y + 150;
  await touchSwipe(p, 80, 120, 260, y); await p.waitForTimeout(1800); assert.equal(await actNo(p), 19, "sanfter Wisch: eine Karte");
  await touchSwipe(p, 80, 290, 90, y, 8); await p.waitForTimeout(2200); const strong = 19 - await actNo(p); assert.ok(strong >= 2, "kräftiger Wisch dreht mehrere Karten: " + strong);
  const before = await actNo(p); await touchSwipe(p, 300, -300, 1600, y, 30); await p.waitForTimeout(1500); const slow = await actNo(p) - before; assert.ok(slow >= 0 && slow <= 2, "langsames Ziehen folgt dem Finger: " + slow);
  assert.equal(await hashOf(p), hash, "der Reiter bleibt"); await swipe(p, 300, 80, 150); assert.notEqual(await hashOf(p), hash, "außerhalb des Karussells wechselt Wischen den Reiter"); await p.evaluate(() => { location.hash = "#sessions"; }); await p.waitForTimeout(800); await touchSwipe(p, 300, -330, 80, y, 8); await p.waitForTimeout(2500); assert.equal(await actNo(p), 20, "am Rand eingerastet, nicht darüber hinaus"); return p;
});
T("U464", "Sessions", "1.117.0: Tipp während des Drehens hält das Karussell an und öffnet keine Session; Tipp auf die ruhende aktive Karte öffnet; Mausziehen wie Wischen", async () => {
  const p = await openApp("player", "sessions", { viewport: { width: 390, height: 800 }, touch: true, motion: true, init: "" }); await carMany(p); await nav(p, "Charaktere", 300); await nav(p, "Sessions", 900);
  const box = await p.locator(".car").boundingBox(), y = box.y + 150, c = await touchSwipe(p, 80, 290, 80, y, 8); await p.waitForTimeout(250);
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 195, y, id: 0 }] }); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(1800);
  assert.equal(await p.locator("[data-ses-bar]").count(), 0, "Tipp zum Anhalten öffnet nichts"); const n = await actNo(p); await p.waitForTimeout(600); assert.equal(await actNo(p), n, "steht auf einer Karte");
  await p.mouse.click(195, y); await p.locator("[data-ses-bar]").waitFor(); assert.equal(await p.locator(".session-item").getAttribute("data-session"), String(n), "Tipp auf die ruhende Karte öffnet"); return p;
});
T("U466", "Sessions", "1.117.0: Karussell in Hell, Dunkel und Rave, am Handy und am PC: Karte hebt sich vom Grund ab, Titel lesbar, Knöpfe ragen nicht heraus", async () => {
  const lum = c => { const m = c.match(/[\d.]+/g).map(Number), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  for (const th of ["light", "dark", "rave"]) for (const [w, h] of [[390, 800], [1280, 900]]) {
    const p = await openApp("player", "sessions", { viewport: { width: w, height: h }, init: 'localStorage.setItem("kbn-theme","' + th + '")' }); await carMany(p, 6); await nav(p, "Charaktere", 300); await nav(p, "Sessions", 900);
    const r = await p.evaluate(() => { const c = document.querySelector(".car-card[data-on]"), t = c.querySelector(".car-title"), o = c.querySelector(".car-open"), cb = c.getBoundingClientRect(), ob = o.getBoundingClientRect(), cs = getComputedStyle(c);
      return { bg: cs.backgroundColor, border: cs.borderTopColor, ink: getComputedStyle(t).color, theme: document.documentElement.dataset.theme || "", page: getComputedStyle(document.body).backgroundColor, inside: ob.left >= cb.left && ob.right <= cb.right && ob.bottom <= cb.bottom }; });
    assert.ok(r.inside, th + " " + w + ": Knopf ragt aus der Karte"); assert.ok(ratio(r.ink, r.bg) >= 4.5, th + " " + w + ": Titel zu blass " + ratio(r.ink, r.bg).toFixed(1)); assert.notEqual(r.bg, "rgba(0, 0, 0, 0)", "Karte hat einen Grund");
    await p.close();
  }
  return await openApp("player");
});
T("U465", "Sessions", "1.117.0: Karussell am PC: Maus ziehen und Pfeiltasten drehen, Tipp auf eine Nachbarkarte holt sie in die Mitte, Karten bleiben im Fenster", async () => {
  const p = await openApp("player", "sessions", { viewport: { width: 1280, height: 900 }, init: "" }); await carMany(p, 8); await nav(p, "Charaktere", 300); await nav(p, "Sessions", 900);
  const box = await p.locator(".car").boundingBox(), y = box.y + 150, cx = box.x + box.width / 2; assert.equal(await actNo(p), 8);
  await p.mouse.move(cx + 100, y); await p.mouse.down(); await p.mouse.move(cx + 420, y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400); assert.ok(await actNo(p) < 8, "Mausziehen dreht");
  const a = await actNo(p); await p.locator(".car").focus(); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(300); assert.equal(await actNo(p), a + 1, "Pfeiltaste");
  const r = await p.evaluate(() => { const c = document.querySelector(".car").getBoundingClientRect(); return { over: document.documentElement.scrollWidth - innerWidth, inside: [...document.querySelectorAll(".car-card")].filter(e => e.style.display !== "none").every(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; }), cw: Math.round(document.querySelector(".car-card[data-on]").getBoundingClientRect().width) }; });
  assert.ok(r.over <= 1, "kein seitliches Überlaufen"); assert.ok(r.inside); assert.ok(r.cw <= 440 && r.cw >= 300, "Kartenbreite " + r.cw); return p;
});
T("U445", "Karten", "1.106.0: Legende und Filter sind eine Kachel (Art, Sekte, Kategorie aus den Knoten), Antippen blendet aus, bei zu bleibt der aktive Filter sichtbar, Alle zeigen setzt zurück; am Handy anfangs zu", async () => {
  const p = await openApp("player", "map", { wait: 1800, motion: false }); const lf = p.locator("details.legend-fold"); assert.equal(await lf.evaluate(e => e.open), false, "auch am PC anfangs zu"); await openLegend(p);
  assert.equal(await p.locator(".map-tools .chips").count(), 0, "keine zweite Knopfreihe mehr");
  assert.ok((await lf.locator(".lg-row strong").allInnerTexts()).includes("Art:"), "Zeile Art");
  const n0 = await cyEval(p, cy => cy.nodes(".hide").length); assert.equal(n0, 0);
  await lf.locator(".chip", { hasText: "Kindred" }).click(); assert.ok(await cyEval(p, cy => cy.nodes(".hide").length) >= 1, "Art ausgeblendet");
  await lf.locator("summary").click(); assert.equal(await lf.evaluate(e => e.open), false); assert.match(await lf.locator("[data-filter-active]").innerText(), /1 ausgeblendet/, "aktiver Filter bei zu sichtbar");
  await lf.locator("summary").click(); await lf.locator("[data-filter-reset]").click(); assert.equal(await cyEval(p, cy => cy.nodes(".hide").length), 0, "Alle zeigen"); assert.equal(await lf.locator("[data-filter-active]").count(), 0);
  const sect = lf.locator(".lg-row", { hasText: "Sekte:" }).locator(".chip").first(); if (await sect.count()) { await sect.click(); assert.ok(await cyEval(p, cy => cy.nodes(".hide").length) >= 1, "Sekte filtert"); }
  await p.close();
  const q = await openApp("player", "map", { viewport: { width: 390, height: 800 }, wait: 1800 }); assert.equal(await q.locator("details.legend-fold").evaluate(e => e.open), false, "am Handy anfangs zu");
  await q.locator("details.legend-fold summary").click(); await q.waitForTimeout(400); assert.ok(await q.locator(".legend-fold .lg-row .glyph").count() >= 2, "1.106.1: Legende nach dem Aufklappen sichtbar"); return q;
});
T("U110e", "Spielerkarte", "Modus bleibt beim Wechsel der Ansicht nicht stehen: neu geöffnet = Ansicht", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await nav(p, "Charaktere", 400); await nav(p, "Spielerkarte", 1800);
  assert.equal(await p.locator('.toggle button[aria-pressed="true"]').innerText(), "Ansicht"); return p;
});
T("U112", "Spielerkarte", "Neuen Knoten anlegen (Name Pflicht, Tags bereinigt) und auswählen", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await p.getByRole("button", { name: "Person/Ort hinzufügen" }).click(); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Namen/);
  await p.fill("#nf-label", "Hafenmeister"); await p.selectOption("#nf-type", "Sterblicher"); await p.fill("#nf-tags", "#hafen, ,Zoll"); await p.fill("#nf-desc", "Kennt jeden."); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Hinzugefügt/);
  assert.equal(await cyEval(p, cy => cy.nodes().length), 4); const row = (await db(p, "player_map_nodes")).find(n => n.label === "Hafenmeister"); assert.deepEqual(row.tags, ["hafen", "Zoll"]); return p;
});
T("U112b", "Spielerkarte", "Typ ist eine Auswahl: ohne Typ möglich, eigener Typ über 'Neuer Typ …', leerer neuer Typ wird abgewiesen", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await p.getByRole("button", { name: "Person/Ort hinzufügen" }).click();
  assert.equal(await p.locator("select#nf-type").count(), 1); assert.equal(await p.locator("#nf-type-new").isHidden(), true); const opts = await p.locator("#nf-type option").allInnerTexts(); assert.ok(opts.includes("Kindred") && opts.includes("Sterblicher") && opts.includes("— ohne Typ —"));
  await p.fill("#nf-label", "Namenlos"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Hinzugefügt/); await p.waitForTimeout(300); assert.equal((await db(p, "player_map_nodes")).find(n => n.label === "Namenlos").type, "");
  await p.getByRole("button", { name: "Person/Ort hinzufügen" }).click(); await p.fill("#nf-label", "Seltsam"); await p.selectOption("#nf-type", "__new__"); assert.equal(await p.locator("#nf-type-new").isVisible(), true);
  await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /neuen Typ/); await p.fill("#nf-type-new", "Wechselbalg"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Hinzugefügt/); await p.waitForTimeout(300);
  assert.equal((await db(p, "player_map_nodes")).find(n => n.label === "Seltsam").type, "Wechselbalg"); return p;
});
T("U113", "Spielerkarte", "Verbindung anlegen: gleiche Knoten werden abgewiesen, gültige gespeichert", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await p.getByRole("button", { name: "Verbindung per Formular" }).click(); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /zwei verschiedene/);
  const opts = await p.locator("#ef-from option").evaluateAll(o => o.map(x => x.value).filter(Boolean)); await p.selectOption("#ef-from", opts[0]); await p.selectOption("#ef-to", opts[0]); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /zwei verschiedene/);
  await p.selectOption("#ef-to", opts[1]); await p.fill("#ef-label", "kennt"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Verbindung angelegt/); assert.equal((await db(p, "player_map_edges")).length, 2); return p;
});
T("U114", "Spielerkarte", "Knoten löschen: Rückfrage, Kanten und Position verschwinden", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await cyEval(p, cy => cy.nodes()[2].emit("tap")); const id = await cyEval(p, cy => cy.nodes()[2].id());
  await p.locator(".map-panel").getByRole("button", { name: "Löschen", exact: true }).click(); assert.ok(await p.getByText("Wirklich?").count()); await p.getByRole("button", { name: "Ja, löschen" }).click(); await p.waitForTimeout(700);
  assert.equal((await db(p, "player_map_nodes")).find(n => n.id === id), undefined); assert.equal((await db(p, "map_positions")).find(x => x.node_key === id), undefined); return p;
});
T("U115", "Spielerkarte", "Suche springt zum Treffer; Typ-Filter blendet Knoten aus und ein", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.fill("#map-search", "prinz"); await p.waitForTimeout(500); assert.equal(await p.locator(".map-panel details").count(), 1); assert.equal(await p.locator(".map-panel details[open]").count(), 1, "ein Treffer = aufgeklappt"); assert.ok(await p.locator(".map-panel summary", { hasText: "Prinz Balthasar" }).count());
  await openLegend(p); const chip = p.locator(".legend-fold .chip", { hasText: "Kindred" }); await chip.click(); assert.ok(await cyEval(p, cy => cy.nodes(".hide").length) >= 1); await chip.click(); assert.equal(await cyEval(p, cy => cy.nodes(".hide").length), 0); return p;
});
T("U116", "Spielerkarte", "Knoten ziehen: Position wird gespeichert und bleibt nach Ansichtswechsel erhalten (Regression)", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); const n = await cyEval(p, cy => { const x = cy.nodes()[1]; return { id: x.id(), rx: x.renderedPosition().x, ry: x.renderedPosition().y }; });
  const box = await p.locator(".map-canvas").boundingBox(); await p.mouse.move(box.x + n.rx, box.y + n.ry); await p.mouse.down(); await p.mouse.move(box.x + n.rx + 50, box.y + n.ry + 40, { steps: 6 }); await p.mouse.move(box.x + n.rx + 120, box.y + n.ry + 90, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500);
  const moved = await cyEval(p, (cy, id) => { const q = cy.getElementById(id).position(); return [Math.round(q.x), Math.round(q.y)]; }, n.id); const saved = (await db(p, "map_positions")).find(x => x.node_key === n.id); assert.deepEqual([saved.x, saved.y], moved);
  await nav(p, "Charaktere", 500); await nav(p, "Spielerkarte", 1800); const back = await cyEval(p, (cy, id) => { const q = cy.getElementById(id).position(); return [Math.round(q.x), Math.round(q.y)]; }, n.id); assert.deepEqual(back, moved); return p;
});
T("U117", "Spielerkarte", "Mehrfach ziehen: alle Verschiebungen werden gespeichert", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  for (let i = 0; i < 3; i++) { const n = await cyEval(p, (cy, i) => { const x = cy.nodes()[i]; return { rx: x.renderedPosition().x, ry: x.renderedPosition().y }; }, i); const box = await p.locator(".map-canvas").boundingBox(); await p.mouse.move(box.x + n.rx, box.y + n.ry); await p.mouse.down(); await p.mouse.move(box.x + n.rx + 30 * (i + 1), box.y + n.ry + 20, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(120); }
  await p.waitForTimeout(1500); const pos = await cyEval(p, cy => cy.nodes().map(n => [n.id(), Math.round(n.position("x")), Math.round(n.position("y"))])); const rows = await db(p, "map_positions");
  for (const [id, x, y] of pos) { const r = rows.find(z => z.node_key === id); assert.deepEqual([r.x, r.y], [x, y], id); } return p;
});
T("U118", "Spielerkarte", "'Neu anordnen' speichert die neue Anordnung", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); const before = JSON.stringify((await db(p, "map_positions")).map(x => [x.node_key, x.x, x.y]).sort()); await openMore(p); await p.getByRole("button", { name: "Neu anordnen" }).click(); await p.waitForTimeout(1800);
  const pos = await cyEval(p, cy => cy.nodes().map(n => [n.id(), Math.round(n.position("x")), Math.round(n.position("y"))])); const rows = await db(p, "map_positions"); for (const [id, x, y] of pos) { const r = rows.find(z => z.node_key === id); assert.deepEqual([r.x, r.y], [x, y]); } return p;
});
T("U119", "Spielerkarte", "Spielerkarte: alle Knoten haben denselben eckigen Umriss, Symbol folgt dem Typ, Farbe der Sekte (ohne Sekte grau)", async () => {
  const p = await openApp("player", "map", { wait: 1800 });
  assert.ok(await cyEval(p, cy => cy.nodes().every(n => /%3Cpolygon/.test(n.style("background-image")))), "gesplitterter Umriss im Knotenbild");
  const r = await cyEval(p, cy => cy.nodes().map(n => [n.data("type"), n.data("sect"), n.style("background-color"), n.style("background-image")]));
  assert.ok(r.length >= 3); assert.equal(new Set(r.map(x => x[2])).size, 1, "alle ohne Sekte: gleiche graue Fläche"); assert.ok(r.every(x => /svg\+xml/.test(x[3])), "Symbol im Knoten");
  assert.notEqual(r.find(x => x[0] === "Ghoul")[3], r.find(x => x[0] === "Kindred")[3], "Ghoul und Kindred haben verschiedene Symbole"); return p;
});
T("U120", "Spielerkarte", "Knotenname mit HTML wird nur als Text gezeigt", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await p.getByRole("button", { name: "Person/Ort hinzufügen" }).click(); await p.fill("#nf-label", '<img src=x onerror="window.__xss=1">'); await p.fill("#nf-desc", "<script>window.__xss=2</script>");
  await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Hinzugefügt/); assert.equal(await p.evaluate(() => window.__xss), undefined); assert.equal(await p.locator(".map-panel img").count(), 0); return p;
});
T("U121", "Spielerkarte", "Erstanordnung wird beim ersten Öffnen gespeichert (alle Knoten haben eine Position)", async () => {
  const p = await openApp("player", "map", { wait: 2000 }); assert.equal((await db(p, "map_positions")).filter(x => x.scope === "player").length, 3); return p;
});
T("U122", "Spielerkarte", "Leere Spielerkarte zeigt Hinweis statt Fehler", async () => {
  const p = await openApp("player", "map", { wait: 1000 }); await p.evaluate(() => { window.__db.player_map_nodes.length = 0; window.__db.player_map_edges.length = 0; });
  await nav(p, "Charaktere", 300); await nav(p, "Spielerkarte", 1000); assert.match(await p.locator(".map-canvas").innerText(), /Die Karte ist leer/); return p;
});

// =====================================================================
// I · ST-Karte (Notion)
// =====================================================================
T("U130", "ST-Karte", "Karte lädt Figuren und Beziehungen aus der Datenbank", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); assert.equal(await cyEval(p, cy => cy.nodes().length), 5); const t = await p.locator("main").innerText(); assert.match(t, /5 Knoten · 3 Verbindungen/);
  return p;
});
T("U131", "ST-Karte", "Farbe je Sekte (Camarilla, Anarch, Second Inquisition, ohne Sekte), Symbol je Wesen; alle Knoten eckig", async () => {
  const p = await openApp("st", "st", { wait: 2500 });
  const m = await cyEval(p, cy => Object.fromEntries(cy.nodes().map(n => [n.data("label"), { sect: n.data("sect"), col: n.style("background-color"), img: n.style("background-image"), shape: n.style("shape") }])));
  assert.ok(Object.values(m).every(x => /%3Cpolygon/.test(x.img)), "gesplitterter Umriss im Knotenbild");
  assert.equal(m["Balthasar"].sect, "Camarilla"); assert.equal(m["Tamsin"].sect, "Anarch"); assert.equal(m["Jäger"].sect, "Second Inquisition"); assert.equal(m["Lukas"].sect, "");
  assert.equal(new Set([m["Balthasar"].col, m["Tamsin"].col, m["Jäger"].col, m["Lukas"].col]).size, 4, "vier Sekten-Zustände, vier Farben");
  assert.notEqual(m["Balthasar"].img, m["Tamsin"].img, "Kindred und Ghoul: anderes Symbol"); return p;
});
T("U132", "ST-Karte", "Spielercharakter, Tote und Platzhalter sind erkennbar", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); const m = await cyEval(p, cy => Object.fromEntries(cy.nodes().map(n => [n.data("label"), { pc: n.data("pc"), dead: n.data("dead"), type: n.data("type") }]))); assert.equal(m["Lukas"].pc, true); assert.equal(m["Tamsin"].dead, true); assert.equal(m["Hafenamt"].type, "Ohne NPC-Eintrag"); return p;
});
T("U133", "ST-Karte", "In der Ansicht keine Hinzufügen-/Bearbeiten-/Löschen-Knöpfe (Bearbeiten nur im Modus Bearbeitung, siehe U310 bis U315)", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); assert.equal(await p.getByRole("button", { name: "Person/Ort hinzufügen" }).count(), 0); await cyEval(p, cy => cy.nodes()[0].emit("tap")); assert.equal(await p.locator(".map-panel").getByRole("button", { name: "Löschen" }).count(), 0); return p;
});
T("U134", "ST-Karte", "Karte liest nur aus der Datenbank: kein Function-Aufruf beim Öffnen, archivierte Einträge fehlen, Feld zeigt den letzten Abgleich", async () => {
  const p = await openApp("st", "st", { wait: 2500, init: "setTimeout(() => {}, 0)" }); assert.equal(await p.evaluate(() => (window.__invokes || []).length), 0); assert.match(await p.locator("[data-stsync-status]").innerText(), /Letzter Abgleich: 21\.12\.2026.*alles im Brain/);
  await p.evaluate(() => { window.__db.st_figures.find(f => f.id === "a3").archived_at = "2026-12-20T09:00:00Z"; }); await nav(p, "Übersicht"); await p.locator('#nav [data-v="st"]').click(); await p.waitForTimeout(1500);
  assert.deepEqual((await cyEval(p, cy => cy.nodes().map(n => n.data("label")))).sort(), ["Balthasar", "Lukas", "Tamsin"], "Figur, ihre Beziehung und der nur dort genannte Ort fehlen"); return p;
});
T("U135", "ST-Karte", "Datenbankfehler: verständliche Meldung statt leerer Karte", async () => {
  const p = await openApp("st", "st", { wait: 1500, init: "window.__FAIL = ['st_figures']" }); assert.match(await p.locator(".map-canvas").innerText(), /Figuren und Beziehungen konnten nicht geladen werden/); return p;
});
T("U137", "ST-Karte", "'Auf Spielerkarte': nur der Name, Typ leer (tragen die Spieler selbst ein), ohne Beschreibung/Tags; zweiter Klick legt kein Duplikat an", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await cyEval(p, cy => cy.nodes().filter(n => n.data("label") === "Balthasar")[0].emit("tap"));
  await p.locator(".map-panel").getByRole("button", { name: "Auf Spielerkarte" }).click(); await waitToast(p, /steht auf der Spielerkarte/); await p.waitForTimeout(2800); await p.locator(".map-panel").getByRole("button", { name: "Auf Spielerkarte" }).click(); await p.waitForTimeout(500);
  const rows = (await db(p, "player_map_nodes")).filter(n => n.label === "Balthasar"); assert.equal(rows.length, 1); assert.equal(rows[0].type, "", "Typ wird nicht übertragen"); assert.equal(rows[0].description, ""); assert.deepEqual(rows[0].tags, []); return p;
});
T("U138", "ST-Karte", "'Auf Spielerkarte' für Verbindung: ohne Beschriftung und Beschreibung, kein Duplikat", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await p.evaluate(() => { window.__db.player_map_edges.length = 0; }); await cyEval(p, cy => cy.edges()[0].emit("tap")); await p.locator(".map-panel").getByRole("button", { name: "Auf Spielerkarte" }).click(); await waitToast(p, /geschoben/);
  await p.waitForTimeout(2800); await p.locator(".map-panel").getByRole("button", { name: "Auf Spielerkarte" }).click(); await p.waitForTimeout(600);
  const e = (await db(p, "player_map_edges")); assert.ok(e.every(x => x.label !== "Herrin von")); return p;
});
T("U139", "ST-Karte", "Notizen mit Zeilenumbruch und Tags stehen im Detailfeld", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await cyEval(p, cy => cy.nodes().filter(n => n.data("label") === "Balthasar")[0].emit("tap")); const t = await p.locator(".map-panel").innerText(); assert.match(t, /Alt\s+sehr alt/); assert.match(t, /Prinz/); assert.match(t, /Elysium/); return p;
});
T("U140", "ST-Karte", "Erstanordnung und Ziehen werden für scope 'st' gespeichert", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); assert.equal((await db(p, "map_positions")).filter(x => x.scope === "st").length, 5);
  const n = await cyEval(p, cy => { const x = cy.nodes()[1]; return { id: x.id(), rx: x.renderedPosition().x, ry: x.renderedPosition().y }; }); const box = await p.locator(".map-canvas").boundingBox();
  await p.mouse.move(box.x + n.rx, box.y + n.ry); await p.mouse.down(); await p.mouse.move(box.x + n.rx + 80, box.y + n.ry + 60, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500);
  const q = await cyEval(p, (cy, id) => { const z = cy.getElementById(id).position(); return [Math.round(z.x), Math.round(z.y)]; }, n.id); const r = (await db(p, "map_positions")).find(x => x.node_key === n.id && x.scope === "st"); assert.deepEqual([r.x, r.y], q);
  await stTab(p, "Private Spielernotizen").click(); await p.waitForTimeout(400); await stTab(p, "Beziehungskarte").click(); await p.waitForTimeout(2500);
  const back = await cyEval(p, (cy, id) => { const z = cy.getElementById(id).position(); return [Math.round(z.x), Math.round(z.y)]; }, n.id); assert.deepEqual(back, q); return p;
});
T("U141c", "ST-Karte", "ST-Karte: Suche zeigt mehrere Treffer zugeklappt, ein Treffer aufgeklappt mit 'Auf Spielerkarte'", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await p.fill("#map-search", "a"); await p.waitForTimeout(600);
  assert.ok(await p.locator(".map-panel details").count() >= 3); assert.equal(await p.locator(".map-panel details[open]").count(), 0);
  await p.fill("#map-search", "tamsin"); await p.waitForTimeout(600); assert.equal(await p.locator(".map-panel details").count(), 1); assert.equal(await p.locator(".map-panel details[open]").count(), 1);
  assert.ok(await p.locator(".map-panel details[open]").getByRole("button", { name: "Auf Spielerkarte" }).count()); return p;
});
T("U141d", "ST-Karte", "ST-Karte: Suche zeigt mehrere Personen mit gemeinsamem Buchstaben (kein 'Find first')", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await p.fill("#map-search", "a"); await p.waitForTimeout(500); const names = await p.locator(".map-panel summary").allInnerTexts();
  assert.ok(names.some(n => /Balthasar/.test(n)) && names.some(n => /Tamsin/.test(n)), names.join(" | ")); return p;
});
T("U141b", "ST-Karte", "ST-Karte hat den Modus-Schalter (Änderungen gehen in den Puffer), Knoten bleiben in der Ansicht verschiebbar", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); assert.equal(await p.locator(".toggle button", { hasText: /^(Ansicht|Bearbeitung)$/ }).count(), 2);
  assert.equal(await cyEval(p, cy => cy.nodes()[0].grabbable()), true); await openMore(p); assert.equal(await p.getByRole("button", { name: "Neu anordnen" }).isVisible(), true); return p;
});
T("U141", "ST-Karte", "Legende zeigt Symbole je Art und Farben je Sekte", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); const t = await p.locator(".shape-legend").textContent();
  assert.match(t, /Art:[\s\S]*Kindred/); assert.match(t, /Sekte:[\s\S]*Camarilla/);   // seit 1.105.0 aus den Knoten, mit Filterfunktion
  assert.ok(await p.locator(".shape-legend .glyph").count() >= 2); return p;
});

// =====================================================================
// K · Chroniken, Session-Infos, Szenenkarten
// =====================================================================
const SAMPLE = { format: "kbn-scenes/1", chronik: "Kiel by Night", session: 1, szenen: [
  { titel: "Treffen im Hafen", reihenfolge: 1, ort: "Hafen", stimmung: "Neblig und angespannt", ziel: "Kontakt herstellen", gegenspieler: "Zoll",
    npcs: [{ name: "Balthasar", motivation: "Will die Loyalität der Gruppe prüfen" }, { name: "Unbekannter Händler", motivation: "Will Geld" }],
    faeden: ["Faden A"], ausgaenge: ["Erfolg: a", "Fehlschlag: b"], text: "Ablauf der Szene", details: "Weitere Infos zur Szene" },
  { titel: "Elysium", reihenfolge: 2, npcs: ["Tamsin"] },
  { titel: "Rückweg", reihenfolge: 3 }] };
const importFile = async (p, obj, name = "szenen.json") => {
  await p.getByRole("button", { name: "Szenen importieren", exact: true }).first().click();
  await p.setInputFiles("#sc-file", { name, mimeType: "application/json", buffer: Buffer.from(typeof obj === "string" ? obj : JSON.stringify(obj)) }); await p.waitForTimeout(600);
};
const stSession = async () => openApp("st", "sessions/1", { wait: 1000 });
const scn = p => db(p, "scenes");
T("U200", "Chroniken", "Spieler sieht die laufende Chronik mit Sessions, aktuellem Kapitel und ohne Verwaltungsknöpfe", async () => {
  const p = await openApp("player", "chronicles"); const t = await p.locator("section[data-chronicle]").innerText();
  assert.equal(await p.locator("section[data-chronicle]").count(), 1); assert.match(t, /Kiel by Night/); assert.match(t, /laufend/i); assert.match(t, /1 Session/); assert.match(t, /Kapitel 1 · Auftakt/);
  assert.equal(await p.getByRole("button", { name: "Neue Chronik" }).count(), 0); return p;
});
T("U201", "Chroniken", "ST legt Chronik an: Titel ist Pflicht, Entwurf wird gespeichert", async () => {
  const p = await openApp("st", "chronicles"); await p.getByRole("button", { name: "Neue Chronik", exact: true }).click(); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Titel/);
  await p.fill("#ch-title", "Zweite Chronik"); await p.selectOption("#ch-status", "draft"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Chronik angelegt/); await p.waitForTimeout(400);
  assert.equal(await p.locator("section[data-chronicle]").count(), 2); const r = (await db(p, "chronicles")).find(c => c.title === "Zweite Chronik"); assert.equal(r.status, "draft"); assert.match(await p.locator("main").innerText(), /entwurf/i); return p;
});
T("U202", "Chroniken", "Detail: Zeitleiste mit Kapitel, Session, Ingame-Datum und Zusammenfassung; Spieler ohne Bearbeiten-Knöpfe", async () => {
  const a = await openApp("player", "chronicles"); await a.locator(".linkbtn", { hasText: "Kiel by Night" }).click(); await a.waitForTimeout(300);
  const t = await a.locator("main").innerText(); assert.match(t, /Kapitel 1 · Auftakt/); assert.match(t, /Session 1 · Auftakt/); assert.match(t, /Ingame Nacht vom 11\. März/); assert.match(t, /Die Gruppe trifft den Prinzen\./);
  assert.equal(await a.locator("details[data-chapter]").first().evaluate(e => e.open), true, "neuestes Kapitel ist aufgeklappt");
  for (const n of ["Chronik bearbeiten", "Kapitel verwalten"]) assert.equal(await a.getByRole("button", { name: n }).count(), 0, n); return a;
});
T("U203", "Chroniken", "ST: Kapitel anlegen; doppelte Nummer und Nummer 0 werden abgewiesen", async () => {
  const p = await openApp("st", "chronicles"); await p.locator(".linkbtn", { hasText: "Kiel by Night" }).click(); await openMore(p); await p.getByRole("button", { name: "Kapitel verwalten" }).click();
  assert.equal(await p.inputValue("#kn-nr"), "2"); await p.fill("#kn-title", "Zweites"); await p.getByRole("button", { name: "Kapitel anlegen" }).click(); await waitToast(p, /Kapitel angelegt/); await p.waitForTimeout(300);
  assert.equal((await db(p, "chapters")).length, 2);
  if (!(await p.locator("#kn-nr").count())) await openMore(p); await p.getByRole("button", { name: "Kapitel verwalten" }).click();
  await p.fill("#kn-nr", "1"); await p.getByRole("button", { name: "Kapitel anlegen" }).click(); await waitToast(p, /gibt es schon/); await p.fill("#kn-nr", "0"); await p.getByRole("button", { name: "Kapitel anlegen" }).click(); await waitToast(p, /ab 1/);
  assert.equal((await db(p, "chapters")).length, 2); return p;
});
T("U204", "Chroniken", "ST: nicht zugeordnete Session wird der Chronik zugeordnet und erscheint in der Zeitleiste", async () => {
  const p = await openApp("st", "chronicles"); await p.evaluate(() => window.__db.sessions.push({ number: 2, title: "Zwei", play_date: null }));
  await nav(p, "Charaktere", 300); await nav(p, "Chroniken", 600); assert.match(await p.locator("main").innerText(), /noch keiner Chronik zugeordnet/);
  await p.locator(".linkbtn", { hasText: "Kiel by Night" }).click(); await p.waitForTimeout(300); assert.equal(await p.locator("[data-unassigned]").count(), 1);
  await p.getByRole("button", { name: "Dieser Chronik zuordnen" }).click(); await waitToast(p, /Zugeordnet/); await p.waitForTimeout(400);
  assert.equal(await p.locator("[data-unassigned]").count(), 0); assert.ok(await p.locator('[data-session="2"]').count()); return p;
});
T("U205", "Sessions", "Zusammenfassung ist für Spieler sichtbar; Bearbeiten-Formular und Szenenkarten nur für den ST", async () => {
  const a = await openApp("player", "sessions/1"); assert.match(await a.locator("[data-info=summary]").innerText(), /Die Gruppe trifft den Prinzen\./); assert.match(await a.locator("[data-info=where]").innerText(), /Kiel by Night · Kapitel 1 Auftakt/);
  assert.equal(await a.locator("[data-info=edit]").count(), 0); assert.equal(await a.locator("#si-summary").count(), 0); assert.equal(await a.getByText("Szenenkarten").count(), 0); await a.close();
  const b = await stSession(); assert.equal(await b.locator("[data-info=edit]").count(), 1); assert.ok(await b.getByText("Szenenkarten").count()); return b;
});
T("U206", "Sessions", "ST speichert Chronik, Ingame-Datum und Zusammenfassung der Session", async () => {
  const p = await stSession(); await p.locator("[data-info=edit] summary").click(); await p.fill("#si-ingame", "Nacht vom 13. März"); await p.fill("#si-summary", "Neue Zusammenfassung"); await p.locator("[data-info=edit]").getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert/);
  const i = (await db(p, "session_info")).find(x => x.session_number === 1); assert.equal(i.summary, "Neue Zusammenfassung"); assert.equal(i.ingame_date, "Nacht vom 13. März"); assert.ok(i.chronicle_id && i.chapter_id); return p;
});
T("U210", "Szenenkarten", "Neue Szene mit NPC und Motivation: NPC wird mit der ST-Karte verknüpft (Notion-ID)", async () => {
  const p = await stSession(); assert.match(await p.locator("section[aria-labelledby=scenes-h]").innerText(), /Noch keine Szenenkarten/);
  await p.getByRole("button", { name: "Neue Szene", exact: true }).click(); await p.locator("section[aria-labelledby=scenes-h]").getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Titel/);
  await p.fill("#sc-title", "Hafen"); await p.fill("#sc-place", "Dock 4"); await p.fill("#sc-mood", "Neblig"); await p.getByRole("button", { name: "NPC hinzufügen" }).click();
  await p.fill('input[aria-label="NPC-Name"]', "balthasar"); await p.fill('input[aria-label="Motivation"]', "Will prüfen"); await p.fill("#sc-det", "Details hier");
  await p.locator("section[aria-labelledby=scenes-h]").getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Szene angelegt/); await p.waitForTimeout(500);
  const s = (await scn(p))[0], n = (await db(p, "scene_npcs"))[0]; assert.equal(s.title, "Hafen"); assert.equal(s.details, "Details hier"); assert.equal(n.notion_id, "a1"); assert.equal(n.motivation, "Will prüfen");
  const t = await p.locator("[data-scene]").innerText(); assert.match(t, /Neblig/); assert.match(t, /Will prüfen/); assert.match(t, /Weitere Details und Infos/); return p;
});
T("U211", "Szenenkarten", "Import: Vorschau zeigt Szenen und NPC-Treffer, danach stehen alle Felder in den Karten", async () => {
  const p = await stSession(); await importFile(p, SAMPLE);
  assert.match(await p.locator("[role=status]").first().innerText(), /Vorschau: 3 Szenen in der Datei, 3 werden importiert/); assert.equal(await p.locator("[data-import]").count(), 3);
  assert.ok(await p.locator(".badge", { hasText: /^verknüpft: Balthasar$/i }).count()); assert.ok(await p.locator(".badge", { hasText: /^nicht verknüpft$/i }).count()); assert.equal((await scn(p)).length, 0, "Vorschau speichert noch nichts");
  await p.getByRole("button", { name: "3 Szenen importieren" }).click(); await waitToast(p, /3 Szenen importiert/); await p.waitForTimeout(500);
  const s = (await scn(p)).sort((a, b) => a.position - b.position); assert.deepEqual(s.map(x => x.title), ["Treffen im Hafen", "Elysium", "Rückweg"]); assert.deepEqual(s.map(x => x.position), [1, 2, 3]);
  assert.equal(s[0].mood, "Neblig und angespannt"); assert.equal(s[0].details, "Weitere Infos zur Szene"); assert.deepEqual(s[0].outcomes, ["Erfolg: a", "Fehlschlag: b"]); assert.deepEqual(s[0].threads, ["Faden A"]);
  const n = await db(p, "scene_npcs"); const by = x => n.find(r => r.name === x); assert.equal(by("Balthasar").notion_id, "a1"); assert.equal(by("Balthasar").motivation, "Will die Loyalität der Gruppe prüfen"); assert.equal(by("Unbekannter Händler").notion_id, ""); assert.equal(by("Tamsin").notion_id, "a2");
  assert.equal(await p.locator("[data-scene]").count(), 3); return p;
});
T("U212", "Szenenkarten", "Zweiter Import ersetzt nichts: doppelte Titel sind abgewählt, vorhandene Szenen bleiben", async () => {
  const p = await stSession(); await importFile(p, SAMPLE); await p.getByRole("button", { name: "3 Szenen importieren" }).click(); await waitToast(p, /3 Szenen importiert/); await p.waitForTimeout(500);
  await importFile(p, SAMPLE); assert.match(await p.locator("[role=status]").first().innerText(), /0 werden importiert/); assert.equal(await p.locator(".badge", { hasText: /Titel gibt es schon/i }).count(), 3);
  assert.equal(await p.getByRole("button", { name: "0 Szenen importieren" }).isDisabled(), true); assert.equal((await scn(p)).length, 3, "nichts doppelt, nichts ersetzt");
  await p.getByLabel("Szene importieren: Elysium").check(); await p.getByRole("button", { name: "1 Szene importieren" }).click(); await waitToast(p, /1 Szene importiert/); await p.waitForTimeout(500);
  const s = await scn(p); assert.equal(s.length, 4); assert.equal(Math.max(...s.map(x => x.position)), 4, "neue Szene wird hinten angehängt"); return p;
});
T("U213", "Szenenkarten", "Fehlerhafte Dateien: verständliche Fehlerliste, es wird nichts gespeichert", async () => {
  const p = await stSession();
  const cases = [["{kaputt", /kein gültiges JSON/], [{ format: "x", session: 1, szenen: [{ titel: "a" }] }, /Unbekanntes Format/], [{ format: "kbn-scenes/1", session: 0, szenen: [{ titel: "a" }] }, /"session" muss/],
    [{ format: "kbn-scenes/1", session: 1, szenen: [] }, /mindestens einer Szene/], [{ format: "kbn-scenes/1", session: 1, szenen: [{ ort: "x" }, { titel: "b", npcs: "x" }, { titel: "c", ausgaenge: [1] }] }, /Szene 1: "titel" fehlt[\s\S]*"npcs" muss eine Liste[\s\S]*"ausgaenge" muss eine Liste/]];
  for (const [c, re] of cases) { await importFile(p, c); assert.match(await p.locator(".notice.bad").first().innerText(), re); assert.match(await p.locator(".notice.bad").first().innerText(), /nichts gespeichert/); assert.equal((await scn(p)).length, 0); }
  return p;
});
T("U214", "Szenenkarten", "Status ändern, Reihenfolge tauschen, Szene löschen (mit Rückfrage)", async () => {
  const p = await stSession(); await importFile(p, SAMPLE); await p.getByRole("button", { name: "3 Szenen importieren" }).click(); await waitToast(p, /3 Szenen importiert/); await p.waitForTimeout(500);
  const card = t => p.locator("[data-scene]", { hasText: t });
  await card("Elysium").locator("summary").click(); await card("Elysium").getByRole("button", { name: "Gespielt", exact: true }).click(); await p.waitForTimeout(500);
  assert.equal((await scn(p)).find(s => s.title === "Elysium").status, "played"); assert.match(await card("Elysium").locator("summary").innerText(), /gespielt/i);
  if (!(await card("Elysium").evaluate(e => e.open))) await card("Elysium").locator("summary").click();
  await card("Elysium").getByRole("button", { name: "Szene nach oben" }).click(); await p.waitForTimeout(600);
  const o = (await scn(p)).sort((a, b) => a.position - b.position).map(s => s.title); assert.deepEqual(o, ["Elysium", "Treffen im Hafen", "Rückweg"]);
  await card("Rückweg").locator("summary").click(); await card("Rückweg").getByRole("button", { name: "Löschen", exact: true }).click(); await p.getByRole("button", { name: "Ja, löschen" }).click(); await waitToast(p, /Gelöscht/); await p.waitForTimeout(400);
  assert.equal((await scn(p)).length, 2); return p;
});
T("U215", "Szenenkarten", "ST-Karte: Knoten zeigt 'Kommt vor in' mit der Motivation aus der Szene; Klick auf den NPC in der Szene springt zum Knoten", async () => {
  const p = await stSession(); await importFile(p, SAMPLE); await p.getByRole("button", { name: "3 Szenen importieren" }).click(); await waitToast(p, /3 Szenen importiert/); await p.waitForTimeout(500);
  await p.locator("[data-scene]", { hasText: "Treffen im Hafen" }).locator(":scope > summary").click(); await p.locator("[data-scene] button.chip", { hasText: "Balthasar" }).click(); await p.waitForTimeout(2800);
  assert.match(await p.locator(".map-panel").innerText(), /Balthasar/); assert.match(await p.locator(".map-panel").innerText(), /kommt vor in \(1\)/i); assert.match(await p.locator(".map-panel").innerText(), /Will die Loyalität der Gruppe prüfen/);
  assert.ok(await p.locator(".map-panel h3", { hasText: "Balthasar" }).count(), "Knoten ist ausgewählt");
  await p.locator(".map-panel").getByRole("button", { name: /Session 1 · Treffen im Hafen/ }).click(); await p.waitForTimeout(700); assert.equal(await p.locator(".article h2").innerText(), "Session 1"); return p;
});
T("U217", "Szenenkarten", "Szenenblock und Chroniken zeigen nie den Text 'null' (leere Bausteine werden übersprungen)", async () => {
  const p = await stSession(); assert.doesNotMatch(await p.locator("section[aria-labelledby=scenes-h]").innerText(), /null/);
  await importFile(p, SAMPLE); assert.doesNotMatch(await p.locator("section[aria-labelledby=scenes-h]").innerText(), /null/);
  await p.getByRole("button", { name: "3 Szenen importieren" }).click(); await waitToast(p, /3 Szenen importiert/); await p.waitForTimeout(500); assert.doesNotMatch(await p.locator("section[aria-labelledby=scenes-h]").innerText(), /null/);
  await nav(p, "Chroniken", 600); assert.doesNotMatch(await p.locator("main").innerText(), /null/); await p.locator(".linkbtn", { hasText: "Kiel by Night" }).click(); await p.waitForTimeout(300); assert.doesNotMatch(await p.locator("main").innerText(), /null/); return p;
});
T("U163", "Handy 390 px", "Session aufgeklappt mit Szenenkarte: Status-Knöpfe und Inhalt passen in die Breite, kein horizontales Scrollen", async () => {
  const p = await openApp("st", "sessions/1", { viewport: { width: 390, height: 800 }, wait: 1000 }); await importFile(p, SAMPLE); await p.getByRole("button", { name: "3 Szenen importieren" }).click(); await waitToast(p, /3 Szenen importiert/); await p.waitForTimeout(500);
  await p.locator("[data-scene]").first().locator(":scope > summary").click(); await p.waitForTimeout(300);
  const r = await p.evaluate(() => { const w = innerWidth; const bad = [...document.querySelectorAll(".toggle.wrap button, [data-scene] .btn, .session-item")].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > w + 1 || b.left < -1); }).map(e => e.textContent.trim().slice(0, 20)); return { bad, scroll: document.documentElement.scrollWidth <= w }; });
  assert.deepEqual(r.bad, []); assert.equal(r.scroll, true); return p;
});
T("U163b", "Handy 390 px", "Zugeklappte Szenenkarten mit langem Ort: Ort bricht um, nichts ragt aus der Karte, kein horizontales Scrollen (auch wenn die Handy-Abfrage nicht greift, 700 px)", async () => {
  const p = await openApp("st", "sessions/1", { viewport: { width: 700, height: 800 }, wait: 1000 });
  const lang = "Wechselnd: Lagerhalle, Werkstatt, Kontor, Frau Beispiel (Ort nach ihrer Wahl), Kai, Nachbarschaft, Gemeindesaal, Dachboden";
  await importFile(p, { format: "kbn-scenes/1", chronik: "Kiel by Night", session: 1, szenen: [{ titel: "Szene 2: Die Probe", ort: lang }, { titel: "Auftakt: Das erste Paket", ort: lang }] });
  await p.getByRole("button", { name: "2 Szenen importieren" }).click(); await waitToast(p, /2 Szenen importiert/); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const w = innerWidth; const bad = [...document.querySelectorAll("[data-scene] > summary, [data-scene] > summary *")].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > w + 1 || b.left < -1); }).map(e => e.textContent.trim().slice(0, 20)); return { bad, scroll: document.documentElement.scrollWidth <= w }; });
  assert.deepEqual(r.bad, []); assert.equal(r.scroll, true); return p;
});
const POOL = { format: "kbn-scenes/1", szenen: [
  { titel: "Verfolgung am Hafen", ort: "Hafen", stimmung: "Hektisch", npcs: [{ name: "Balthasar", motivation: "Will entkommen" }] },
  { titel: "Gespräch im Elysium", ort: "Elysium", npcs: ["Tamsin"], faeden: ["Faden B"] }] };
const poolTab = () => openApp("st", "scenes", { wait: 1000 });
T("U220", "Szenen-Tab", "ST hat den Tab Szenen mit Vorrat; Spieler hat ihn nicht und bekommt auf #scenes nur einen Hinweis", async () => {
  const a = await poolTab(); assert.equal((await a.locator("#nav button").allInnerTexts()).includes("Szenen"), false, "kein eigener Reiter in der Kopfleiste"); assert.equal(await a.locator('#nav [aria-current="page"]').innerText(), "Storyteller"); assert.equal(await a.locator('.st-tabs button[aria-pressed="true"]').innerText(), "Szenen"); assert.match(await a.locator("main h2").first().innerText(), /Szenen/); assert.match(await a.locator("section[aria-labelledby=scenes-h]").innerText(), /Der Vorrat ist leer/); await a.close();
  const b = await openApp("player", "scenes"); assert.equal((await b.locator("#nav button").allInnerTexts()).includes("Szenen"), false); assert.match(await b.locator("main .notice.bad").innerText(), /nur für den Storyteller/); assert.equal(await b.getByRole("button", { name: "Szenen importieren" }).count(), 0); return b;
});
T("U221", "Szenen-Tab", "Import ohne Session-Angabe landet im Vorrat (keine Session), Datei mit Session-Nummer ebenfalls, mit Hinweis", async () => {
  const p = await poolTab(); await importFile(p, POOL); assert.match(await p.locator("[role=status]").first().innerText(), /2 werden importiert/); await p.getByRole("button", { name: "2 Szenen importieren" }).click(); await waitToast(p, /2 Szenen importiert/); await p.waitForTimeout(500);
  let s = await scn(p); assert.equal(s.length, 2); assert.ok(s.every(x => x.session_number == null), "ohne Session"); assert.deepEqual(s.map(x => x.position).sort(), [1, 2]); assert.equal(await p.locator("[data-scene]").count(), 2);
  await importFile(p, { ...POOL, session: 7, szenen: [{ titel: "Dritte Szene" }] }); assert.match(await p.locator("[role=status]").first().innerText(), /Die Datei nennt Session 7, die Szenen kommen trotzdem in den Vorrat/);
  await p.getByRole("button", { name: "1 Szene importieren" }).click(); await waitToast(p, /1 Szene importiert/); await p.waitForTimeout(500); s = await scn(p); assert.equal(s.length, 3); assert.ok(s.every(x => x.session_number == null)); return p;
});
T("U222", "Szenen-Tab", "Szene aus dem Vorrat einer Session zuordnen: sie verlässt den Vorrat und steht in der Session; neue Session über 'Session N (neu)'", async () => {
  const p = await poolTab(); await importFile(p, POOL); await p.getByRole("button", { name: "2 Szenen importieren" }).click(); await waitToast(p, /2 Szenen importiert/); await p.waitForTimeout(500);
  const card = t => p.locator("[data-scene]", { hasText: t });
  await card("Verfolgung am Hafen").locator(":scope > summary").click(); await card("Verfolgung am Hafen").getByRole("button", { name: "Zuordnen" }).click(); await waitToast(p, /Bitte eine Session wählen/);
  await card("Verfolgung am Hafen").getByLabel("Session zuordnen").selectOption("1"); await card("Verfolgung am Hafen").getByRole("button", { name: "Zuordnen" }).click(); await waitToast(p, /Session 1 zugeordnet/); await p.waitForTimeout(500);
  assert.equal((await scn(p)).find(x => x.title === "Verfolgung am Hafen").session_number, 1); assert.equal(await p.locator("[data-scene]").count(), 1, "Vorrat zeigt nur noch die andere Szene");
  if (!(await card("Gespräch im Elysium").evaluate(e => e.open))) await card("Gespräch im Elysium").locator(":scope > summary").click(); await card("Gespräch im Elysium").getByLabel("Session zuordnen").selectOption("new"); await card("Gespräch im Elysium").getByRole("button", { name: "Zuordnen" }).click(); await waitToast(p, /Session 2 zugeordnet/); await p.waitForTimeout(400);
  assert.equal((await scn(p)).find(x => x.title === "Gespräch im Elysium").session_number, 2); assert.match(await p.locator("section[aria-labelledby=scenes-h]").innerText(), /Der Vorrat ist leer/);
  await nav(p, "Sessions", 800); await sesOpen(p, 1); await p.waitForTimeout(600); assert.ok(await p.locator("[data-scene]", { hasText: "Verfolgung am Hafen" }).count(), "Szene steht in Session 1"); return p;
});
T("U223", "Szenen-Tab", "Szene aus einer Session zurück in den Vorrat legen und zwischen Sessions verschieben; Position wird hinten angehängt", async () => {
  const p = await stSession(); await importFile(p, SAMPLE); await p.getByRole("button", { name: "3 Szenen importieren" }).click(); await waitToast(p, /3 Szenen importiert/); await p.waitForTimeout(500);
  const c = t => p.locator("[data-scene]", { hasText: t });
  await c("Elysium").locator(":scope > summary").click(); await c("Elysium").getByLabel("Verschieben nach").selectOption("pool"); await c("Elysium").getByRole("button", { name: "Verschieben" }).click(); await waitToast(p, /In den Vorrat gelegt/); await p.waitForTimeout(500);
  assert.equal((await scn(p)).find(x => x.title === "Elysium").session_number, null); assert.equal(await p.locator("[data-scene]").count(), 2, "Session zeigt nur noch zwei Szenen");
  await c("Rückweg").locator(":scope > summary").click(); await c("Rückweg").getByLabel("Verschieben nach").selectOption("new"); await c("Rückweg").getByRole("button", { name: "Verschieben" }).click(); await waitToast(p, /Session 2 zugeordnet/); await p.waitForTimeout(500);
  assert.equal((await scn(p)).find(x => x.title === "Rückweg").session_number, 2); await c("Treffen im Hafen").locator(":scope > summary").click().catch(() => {}); return p;
});
T("U224", "Szenen-Tab", "Ansichten Vorrat, Zugeordnet, Alle und die Suche über Titel, Ort und NPCs", async () => {
  const p = await poolTab(); await importFile(p, POOL); await p.getByRole("button", { name: "2 Szenen importieren" }).click(); await waitToast(p, /2 Szenen importiert/); await p.waitForTimeout(500);
  await p.evaluate(() => { window.__db.scenes[0].session_number = 1; });
  await p.getByRole("button", { name: "Vorrat", exact: true }).click(); await p.waitForTimeout(700); assert.equal(await p.locator("[data-scene]").count(), 1);
  await p.getByRole("button", { name: "Zugeordnet", exact: true }).click(); await p.waitForTimeout(700); assert.equal(await p.locator("[data-scene]").count(), 1); assert.ok(await p.locator("[data-scene] .badge", { hasText: "Session 1" }).count());
  await p.getByRole("button", { name: "Alle", exact: true }).click(); await p.waitForTimeout(700); assert.equal(await p.locator("[data-scene]").count(), 2);
  await p.fill("#scene-search", "tamsin"); await p.waitForTimeout(300); assert.equal(await p.locator("[data-scene]").count(), 1); assert.ok(await p.locator("[data-scene]", { hasText: "Elysium" }).count());
  await p.fill("#scene-search", "hafen"); await p.waitForTimeout(300); assert.equal(await p.locator("[data-scene]").count(), 1);
  await p.fill("#scene-search", "zzz"); await p.waitForTimeout(300); assert.match(await p.locator("section[aria-labelledby=scenes-h]").innerText(), /Keine Szene passt zur Suche/); return p;
});
T("U225", "Szenen-Tab", "ST-Karte: NPC aus einer Vorrat-Szene zeigt 'Vorrat' unter 'Kommt vor in' und springt in den Tab Szenen", async () => {
  const p = await poolTab(); await importFile(p, POOL); await p.getByRole("button", { name: "2 Szenen importieren" }).click(); await waitToast(p, /2 Szenen importiert/); await p.waitForTimeout(500);
  await p.locator("[data-scene]", { hasText: "Verfolgung am Hafen" }).locator(":scope > summary").click(); await p.locator("[data-scene] button.chip", { hasText: "Balthasar" }).click(); await p.waitForTimeout(2800);
  assert.match(await p.locator(".map-panel").innerText(), /Will entkommen/); const b = p.locator(".map-panel").getByRole("button", { name: /Vorrat · Verfolgung am Hafen/ }); assert.equal(await b.count(), 1);
  await b.click(); await p.waitForTimeout(700); assert.match(await p.locator("main h2").first().innerText(), /Szenen/); return p;
});
T("U216", "Szenenkarten", "Spieler: kein Szenenblock und keine Import-Knöpfe", async () => {
  const p = await openApp("player", "sessions/1"); assert.equal(await p.getByText("Szenenkarten").count(), 0); assert.equal(await p.getByRole("button", { name: "Szenen importieren" }).count(), 0); return p;
});

// =====================================================================
// J · Handy, Barrierefreiheit, Kontrast, Konsole
// =====================================================================
const VIEWS = { st: ["start", "chars", "chronicles", "sessions", "scenes", "map", "wiki", "docs", "st"], player: ["start", "chars", "chronicles", "sessions", "map", "wiki", "docs", "private"] };
for (const role of ["st", "player"]) {
  T("U150" + (role === "st" ? "a" : "b"), "Handy 390 px", `${role}: kein horizontales Scrollen in allen Bereichen`, async () => {
    const p = await openApp(role, "start", { viewport: { width: 390, height: 800 } }); const bad = [];
    for (const v of VIEWS[role]) { await p.evaluate(v => { location.hash = "#" + v; }, v); await p.waitForTimeout(v === "map" || v === "st" ? 1800 : 500); const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]); if (w[0] > w[1] + 1) bad.push(`${v}: ${w[0]}>${w[1]}`); }
    assert.equal(bad.length, 0, JSON.stringify(bad)); return p;
  });
  T("U151" + (role === "st" ? "a" : "b"), "Barrierefreiheit", `${role}: jede Schaltfläche und jedes Feld hat einen zugänglichen Namen`, async () => {
    const p = await openApp(role, "start"); const bad = [];
    for (const v of VIEWS[role]) {
      await p.evaluate(v => { location.hash = "#" + v; }, v); await p.waitForTimeout(v === "map" || v === "st" ? 1800 : 500);
      const r = await p.evaluate(() => [...document.querySelectorAll("main button, main input, main select, main textarea, header button")].filter(e => !e.closest(".map-canvas")).filter(e => {
        const name = (e.getAttribute("aria-label") || e.textContent || e.value || e.placeholder || "").trim(); const lab = e.id && document.querySelector(`label[for="${e.id}"]`); const wrap = e.closest("label");
        return !(name || lab || wrap || e.getAttribute("aria-labelledby") || e.title) && e.type !== "hidden"; }).map(e => e.tagName + "#" + e.id + "." + e.className));
      if (r.length) bad.push(v + ": " + r.slice(0, 4).join(", "));
    } assert.equal(bad.length, 0, JSON.stringify(bad)); return p;
  });
  T("U152" + (role === "st" ? "a" : "b"), "Konsole", `${role}: keine JavaScript-Fehler beim Durchklicken aller Bereiche (hell und dunkel)`, async () => {
    const p = await openApp(role, "start", { scheme: "dark" }); for (const v of VIEWS[role]) { await p.evaluate(v => { location.hash = "#" + v; }, v); await p.waitForTimeout(v === "map" || v === "st" ? 1800 : 450); }
    await p.evaluate(() => { document.documentElement.dataset.theme = "light"; }); await p.waitForTimeout(300); assert.deepEqual(p.errors, []); return p;
  });
}
T("U153", "Barrierefreiheit", "Dokument hat lang=de, Titel, genau eine h1, main-Bereich und Navigation mit Beschriftung", async () => {
  const p = await openApp("player"); const r = await p.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, h1: document.querySelectorAll("h1").length, main: document.querySelectorAll("main").length, nav: document.querySelector("nav")?.getAttribute("aria-label") }));
  assert.deepEqual(r, { lang: "de", title: "Übersicht · Kiel by Night", h1: 1, main: 1, nav: "Bereiche" }); return p;
});
T("U154", "Barrierefreiheit", "Tastatur: Tab erreicht Navigation und Fokus ist sichtbar (focus-visible Outline)", async () => {
  const p = await openApp("player"); await p.keyboard.press("Tab"); await p.keyboard.press("Tab"); await p.keyboard.press("Tab"); await p.keyboard.press("Tab"); await p.keyboard.press("Tab");
  const o = await p.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { tag: e.tagName, outline: s.outlineStyle, w: s.outlineWidth }; }); assert.ok(o.outline !== "none" && o.w !== "0px", JSON.stringify(o)); return p;
});
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
for (const scheme of ["light", "dark"]) T("U155" + (scheme === "light" ? "a" : "b"), "Kontrast", `Textkontrast (WCAG AA 4,5:1) im ${scheme === "light" ? "hellen" : "dunklen"} Modus`, async () => {
  const p = await openApp("st", "start", { scheme }); const rows = [];
  for (const v of ["start", "wiki", "sessions", "docs"]) {
    await p.evaluate(v => { location.hash = "#" + v; }, v); await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const parse = s => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(",").map(x => parseFloat(x)); return { rgb: a.slice(0, 3), a: a[3] ?? 1 }; };
      const bgOf = e => { for (let n = e; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > .5) return c.rgb; } return [255, 255, 255]; };
      const out = []; for (const sel of ["main h2", "main p", ".muted", ".btn", ".btn.primary", ".badge", "#nav button", ".linkbtn", ".eyebrow", "label", ".list button", "input"]) { const e = document.querySelector(sel); if (!e) continue; const s = getComputedStyle(e); const c = parse(s.color); if (c) out.push({ sel, fg: c.rgb, bg: bgOf(e), size: parseFloat(s.fontSize) }); } return out;
    });
    for (const x of r) { const a = lum(x.fg), b = lum(x.bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); rows.push({ v, sel: x.sel, ratio: +ratio.toFixed(2), size: x.size, fg: x.fg.join(), bg: x.bg.join() }); }
  }
  live.push({ scheme, contrast: rows }); const bad = rows.filter(x => x.ratio < 4.5).map(x => `${x.v} ${x.sel} ${x.ratio}:1 (${x.size}px, fg ${x.fg}, bg ${x.bg})`); assert.equal(bad.length, 0, bad.join('; ')); return p;
});
T("U156", "Leistung", "Start bis Übersicht sichtbar in unter 2 Sekunden (lokal, ohne Netz)", async () => {
  const p = await openApp("player", "start", { wait: 0 }); const t0 = Date.now(); await p.locator(".cards .pc").first().waitFor({ timeout: 4000 }); assert.ok(Date.now() - t0 < 2000, "Dauer " + (Date.now() - t0)); return p;
});
T("U157", "Sicherheit", "Keine Geheimnisse im ausgelieferten Frontend (service_role, secret, Notion-Token, JWT)", async () => {
  const bad = []; for (const f of [...walk(SRC), WEB + "/index.html", ...walk(SITE)]) { const s = fs.readFileSync(f, "utf8"); for (const [n, re] of [["secret-key", /sb_secret_/], ["service_role-JWT", /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./], ["Notion-Token", /\b(ntn_|secret_)[A-Za-z0-9]{20,}/], ["privater Schlüssel", /BEGIN (RSA )?PRIVATE KEY/]]) if (re.test(s)) bad.push(n + " in " + f); } assert.deepEqual(bad, []); return null;
});
T("U158", "Sicherheit", "Kein innerHTML/eval/document.write im Frontend-Code", async () => {
  const hits = []; for (const f of [...walk(SRC), WEB + "/index.html"]) fs.readFileSync(f, "utf8").split("\n").forEach((l, i) => { if (/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/i.test(l)) hits.push(path.basename(f) + ":" + (i + 1) + " " + l.trim().slice(0, 90)); });
  live.push({ innerHTML: hits }); assert.deepEqual(hits, []); return null;
});
T("U159", "Sicherheit", "Keine externen Skripte, ESM-Importe oder Google Fonts: alles liegt in der gebauten Website", async () => {
  const html = fs.readFileSync(SITE + "/index.html", "utf8"); const scripts = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="((?:https?:)?\/\/[^"]+)"[^>]*>/g)].map(m => ({ src: m[1], sri: /integrity=/.test(m[0]) }));
  const js = walk(SITE).filter(f => /\.m?js$/.test(f)); assert.ok(js.length >= 5, "gebaute Skripte gefunden"); const esm = js.flatMap(f => [...fs.readFileSync(f, "utf8").matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'`](https?:[^"'`]+)["'`]/g)].map(m => m[1])); const fonts = /fonts\.googleapis\.com/.test(html); const csp = /Content-Security-Policy/i.test(html);
  live.push({ scripts, esm, googleFonts: fonts, csp }); const css = walk(SITE).filter(f => f.endsWith(".css")).map(f => fs.readFileSync(f, "utf8")).join("\n"); assert.ok(css.length > 10000, "Stylesheet gefunden"); assert.equal(scripts.length, 0, "keine externen Skripte"); assert.equal(esm.length, 0, "keine externen ESM-Importe"); assert.ok(!fonts && !/fonts\.g(oogleapis|static)\.com/.test(css), "keine Google Fonts"); return null;
});

// =====================================================================
// Anleitung (Handbuch live aus GitHub)
// =====================================================================
const RAW_URL = "https://raw.githubusercontent.com/LuciusGR/kiel-by-night/main/docs/Benutzerhandbuch.md";
T("U240", "Anleitung", "Tab Anleitung für Spieler und ST: lädt docs/Benutzerhandbuch.md (main) von GitHub und zeigt alle Abschnitte samt Gliederung", async () => {
  let last;
  for (const role of ["player", "st"]) {
    const p = await openApp(role); await nav(p, "Anleitung", 900);
    assert.equal(await p.evaluate(() => location.hash), "#manual"); assert.match(await p.locator("main h2").first().innerText(), /Anleitung/);
    assert.deepEqual(p.rawReqs, [RAW_URL]);
    const expected = MANUAL_FILE.split("\n").filter(l => /^## /.test(l)).map(l => l.slice(3).trim());
    assert.deepEqual(await p.locator(".manual-body h3").allInnerTexts(), expected);
    assert.equal(await p.locator(".toc .list button").count(), expected.length);
    assert.equal(await p.locator('main a[href*="github.com"]').count(), 0, "kein Link auf GitHub in der Anleitung"); assert.equal(await p.getByText("Auf GitHub öffnen").count(), 0);
    last = p;
  }
  return last;
});
T("U241", "Anleitung", "Änderung im Handbuch erscheint ohne Änderung an der Seite (Neu laden holt den neuen Stand)", async () => {
  const p = await openApp("player"); p.manualBody = "# T\n\n## 1. Neu\n\nNeuer **Absatz** mit `Code`.\n"; await nav(p, "Anleitung", 700);
  assert.deepEqual(await p.locator(".manual-body h3").allInnerTexts(), ["1. Neu"]); assert.equal(await p.locator(".manual-body strong").innerText(), "Absatz"); assert.equal(await p.locator(".manual-body code").innerText(), "Code");
  p.manualBody = "# T\n\n## 1. Neu\n\nText\n\n## 2. Noch neuer\n\nText 2\n"; await p.getByRole("button", { name: "Neu laden" }).click(); await p.waitForTimeout(500);
  assert.deepEqual(await p.locator(".manual-body h3").allInnerTexts(), ["1. Neu", "2. Noch neuer"]); assert.equal(p.rawReqs.length, 2); return p;
});
T("U242", "Anleitung", "Darstellung: Absatz, fett, Code, Links (relative Verweise bleiben Text, bloße URL wird Link), verschachtelte Liste, nummerierte Liste, Tabelle, Unterüberschrift; Dateititel (H1) fehlt", async () => {
  const p = await openApp("player");
  p.manualBody = ["# Dateititel", "", "Stand: x", "", "## 1. Test", "", "Absatz Zeile eins", "zeile zwei mit **fett** und `a_b_c` und [Doku](Technische_Doku.md) sowie https://example.org/x.", "", "Liste:", "- eins", "  - eins-a", "  - eins-b", "- zwei", "", "1. erste", "2. zweite", "", "| A | B |", "|---|---|", "| x | `y` |", "", "### Unter", "", "Ende"].join("\n");
  await nav(p, "Anleitung", 700); const b = p.locator(".manual-body");
  assert.equal(await b.locator("h1").count(), 0); assert.doesNotMatch(await b.innerText(), /Dateititel/);
  assert.equal(await b.locator("p", { hasText: "Absatz" }).innerText(), "Absatz Zeile eins zeile zwei mit fett und a_b_c und Doku sowie https://example.org/x.");
  assert.equal(await b.locator("strong").innerText(), "fett"); assert.deepEqual(await b.locator("code").allInnerTexts(), ["a_b_c", "y"]);
  assert.equal(await b.locator('a[href*="Technische_Doku"]').count(), 0, "Verweis auf eine Repo-Datei bleibt Text"); assert.equal(await b.locator("a").first().getAttribute("target"), "_blank"); assert.match(await b.locator("a").first().getAttribute("rel"), /noopener/);
  assert.equal(await b.locator('a[href="https://example.org/x"]').count(), 1, "bloße URL ohne Schlusspunkt");
  assert.equal(await b.locator(":scope > ul > li").count(), 2); assert.equal(await b.locator("ul ul > li").count(), 2); assert.equal(await b.locator("ol > li").count(), 2);
  assert.equal(await b.locator("table th").count(), 2); assert.equal(await b.locator("table td").count(), 2); assert.equal(await b.locator("h4").innerText(), "Unter"); return p;
});
T("U243", "Anleitung", "Sicherheit: HTML und Skripte im Handbuch erscheinen nur als Text, javascript:-/data:-/Anker-Links werden keine Links", async () => {
  const p = await openApp("player");
  p.manualBody = '# T\n\n## A\n\n<img src=x onerror="window.__xss=1"> <script>window.__xss=2</script>\n\n[klick](javascript:window.__xss=3) und [daten](data:text/html,x) und [anker](#a)\n\n[ok](https://example.org)\n';
  await nav(p, "Anleitung", 700); const b = p.locator(".manual-body");
  assert.equal(await p.evaluate(() => window.__xss), undefined); assert.equal(await b.locator("img, script, iframe").count(), 0); assert.match(await b.innerText(), /<img src=x/);
  assert.deepEqual(await b.locator("a").evaluateAll(a => a.map(x => x.getAttribute("href"))), ["https://example.org"]); return p;
});
T("U244", "Anleitung", "GitHub nicht erreichbar: ohne Zwischenspeicher klare Meldung ohne Link, mit Zwischenspeicher die letzte Fassung samt Hinweis", async () => {
  const p = await openApp("player"); p.manualFail = true; await nav(p, "Anleitung", 800);
  assert.match(await p.locator(".notice.bad").innerText(), /nicht geladen/); assert.equal(await p.locator(".notice.bad a").count(), 0, "kein Link auf GitHub"); assert.equal(await p.locator(".manual-body").count(), 0);
  p.manualFail = false; await p.getByRole("button", { name: "Neu laden" }).click(); await p.waitForTimeout(500); assert.ok(await p.locator(".manual-body h3").count() > 5); assert.equal(await p.locator(".notice").count(), 0);
  p.manualFail = true; await p.getByRole("button", { name: "Neu laden" }).click(); await p.waitForTimeout(500);
  assert.match(await p.locator(".notice").innerText(), /Fassung vom \d\d\.\d\d\.\d{4}/); assert.ok(await p.locator(".manual-body h3").count() > 5, "Rückfall zeigt die letzte Fassung"); return p;
});
T("U245", "Anleitung", "Handy (390 px): kein seitliches Scrollen, Gliederung eingeklappt und aufklappbar, Tabellen scrollen im eigenen Rahmen", async () => {
  const p = await openApp("player", "manual", { viewport: { width: 390, height: 800 }, wait: 1000 });
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "kein horizontales Scrollen");
  assert.equal(await p.locator("details.toc[open]").count(), 0); await p.locator(".toc summary").click(); assert.equal(await p.locator("details.toc[open]").count(), 1);
  assert.ok(await p.locator(".table-wrap").count() >= 2, "Tabellen im Handbuch"); return p;
});
T("U246", "Anleitung", "Gliederung: Klick auf einen Abschnitt scrollt dorthin und lässt die Überschrift unter der Kopfleiste sichtbar", async () => {
  const p = await openApp("player", "manual", { wait: 1000 }); await p.locator(".toc .list button", { hasText: "9. Dokumente" }).click(); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => { const t = [...document.querySelectorAll(".manual-body h3")].find(x => x.textContent.startsWith("9.")).getBoundingClientRect().top, h = document.querySelector("header.top").getBoundingClientRect(); return { y: scrollY, t, hh: h.width > innerWidth / 2 && h.top < 50 ? h.height : 0 }; });
  assert.ok(r.y > 500, "gescrollt: " + r.y); assert.ok(r.t >= r.hh && r.t < 360, "Überschrift sichtbar unter der Kopfleiste (Leiste oben: " + r.hh + " px): " + r.t); return p;
});
T("U247", "Anleitung", "Das echte Handbuch bleibt ohne Rohzeichen (**, ](, |---) und ohne JS-Fehler lesbar, auch im Dunkelmodus", async () => {
  const p = await openApp("st", "manual", { scheme: "dark", wait: 1000 }); const t = await p.locator(".manual-body").innerText();
  for (const raw of ["**", "](", "|---", "\n## ", "\n### "]) assert.ok(!t.includes(raw), "Rohzeichen im Text: " + JSON.stringify(raw));
  assert.ok(t.includes("Hilfe bei Problemen")); assert.equal(await p.locator(".manual-body table").count(), MANUAL_FILE.split("\n").filter((l, i, a) => /^\|\s*-{3}/.test(l) || /^\|[-| :]+\|$/.test(l)).length); return p;
});

// =====================================================================
// Stil „Rulebook“ (der einzige Stil, theme.css)
// =====================================================================
const fontOf = (p, sel) => p.evaluate(sel => getComputedStyle(document.querySelector(sel)).fontFamily, sel);
T("U248", "Stil Rulebook", "Der Stil ist der einzige: Bodoni/Garamond ohne jede Wahl; Hell/Dunkel ändert nur die Farben und bleibt nach dem Neuladen", async () => {
  const p = await openApp("player", "start", { scheme: "light" }); await acct(p); const sel = p.locator("#theme-select"); const cur = () => sel.locator("option:checked").textContent();
  assert.equal(await cur(), "Auto"); assert.equal(await p.evaluate(() => localStorage.getItem("kbn-theme")), null, "nichts gespeichert, solange man nicht wählt");
  assert.match(await fontOf(p, "main h2"), /Bodoni Moda/); assert.match(await fontOf(p, "body"), /EB Garamond/);
  const sea0 = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--sea").trim());
  await sel.selectOption({ label: "Dunkel" }); assert.equal(await cur(), "Dunkel");
  assert.match(await fontOf(p, "main h2"), /Bodoni Moda/, "Schrift bleibt"); assert.notEqual(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--sea").trim()), sea0, "Farben wechseln"); assert.equal(await p.evaluate(() => localStorage.getItem("kbn-theme")), "dark");
  await p.reload(); await p.waitForTimeout(800); await acct(p); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "dark", "Dunkel bleibt nach dem Neuladen"); assert.equal(await cur(), "Dunkel");
  await sel.selectOption({ label: "Auto" }); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), undefined); assert.equal(await p.evaluate(() => localStorage.getItem("kbn-theme")), null); return p;
});
T("U248b", "Stil Rulebook", "Der Stil gilt auch bei gesperrtem Browser-Speicher und auf der Anmeldeseite", async () => {
  const p = await openApp("st", "", { loggedOut: true, init: "Object.defineProperty(window, 'localStorage', { get() { throw new Error('gesperrt'); } })" });
  assert.match(await fontOf(p, "body"), /EB Garamond/); assert.equal(await p.locator("#theme-select option:checked", { hasText: /^Auto$/ }).count(), 1); return p;
});
T("U463", "Stil Rave", "1.116.0: Theme „Rave“ ist wählbar, ändert Farben, Schriften (Archivo, Inter lokal) und legt die Röhren-Halle hinter die Seite; bleibt nach dem Neuladen; Auto stellt zurück; Standard bleibt unverändert", async () => {
  const p = await openApp("player", "start", { scheme: "light", caps: true }); await acct(p); const sel = p.locator("#theme-select");
  assert.deepEqual(await sel.locator("option").allTextContents(), ["Auto", "Hell", "Dunkel", "Rave"]);
  assert.equal(await p.evaluate(() => getComputedStyle(document.body, "::after").backgroundImage), "none", "ohne Wahl keine Hintergrundebene");
  await sel.selectOption({ label: "Rave" }); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "rave"); assert.equal(await p.evaluate(() => localStorage.getItem("kbn-theme")), "rave");
  assert.equal(await p.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(5, 1, 2)");
  assert.match(await fontOf(p, "main h2"), /Archivo/); assert.match(await fontOf(p, "body"), /Inter/);
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector("main h2")).textTransform), "uppercase");
  const bg = await p.evaluate(() => getComputedStyle(document.body, "::after").backgroundImage); assert.match(bg, /rave-tubes/, "Röhren-Halle liegt hinter der Seite");
  const ok = await p.evaluate(async b => (await fetch(b.match(/url\("?([^")]+)"?\)/)[1])).ok, bg); assert.ok(ok, "Röhren-Datei erreichbar");
  assert.equal(await p.evaluate(() => getComputedStyle(document.body, "::after").pointerEvents), "none", "Hintergrund fängt keine Tipps ab");
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "kein seitliches Scrollen");
  await p.reload(); await p.waitForTimeout(800); await acct(p); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "rave", "Rave bleibt nach dem Neuladen"); assert.equal(await sel.locator("option:checked").textContent(), "Rave");
  await sel.selectOption({ label: "Auto" }); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), undefined); assert.equal(await p.evaluate(() => getComputedStyle(document.body, "::after").backgroundImage), "none"); return p;
});
T("U249", "Stil Rulebook", "Stil und Hell/Dunkel sind unabhängig: Rulebook gibt es hell und dunkel (Papier hell, nahezu schwarz im Dunkelmodus), vor der Anmeldung ist der Theme-Knopf schon da", async () => {
  const lo = await openApp("st", "", { loggedOut: true }); assert.equal(await lo.locator("#theme-select").count(), 1, "Theme-Auswahl auch auf der Anmeldeseite"); await lo.close();
  const bgOf = p => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const l = await openApp("player", "start", { scheme: "light" }); const lbg = await bgOf(l);
  const d = await openApp("player", "start", { scheme: "dark" }); const dbg = await bgOf(d);
  assert.equal(lbg, "rgb(235, 231, 223)"); assert.equal(dbg, "rgb(8, 8, 10)");
  await d.evaluate(() => { document.documentElement.dataset.theme = "light"; }); assert.equal(await bgOf(d), "rgb(235, 231, 223)", "erzwungen hell trotz dunklem System");
  await l.evaluate(() => { document.documentElement.dataset.theme = "dark"; }); assert.equal(await bgOf(l), "rgb(8, 8, 10)", "erzwungen dunkel trotz hellem System"); return d;
});
for (const scheme of ["light", "dark", "rave"]) T("U250" + { light: "a", dark: "b", rave: "c" }[scheme], "Stil Rulebook", `Textkontrast (WCAG AA 4,5:1) im Rulebook-Stil, ${{ light: "hell", dark: "dunkel", rave: "Rave" }[scheme]}`, async () => {
  const p = await openApp("st", "start", { scheme: scheme === "rave" ? "dark" : scheme }); const rows = [];
  if (scheme === "rave") await p.evaluate(() => { document.documentElement.dataset.theme = "rave"; });
  for (const v of ["start", "wiki", "sessions", "docs", "manual"]) {
    await p.evaluate(v => { location.hash = "#" + v; }, v); await p.waitForTimeout(600);
    const r = await p.evaluate(() => {
      const parse = s => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(",").map(x => parseFloat(x)); return { rgb: a.slice(0, 3), a: a[3] ?? 1 }; };
      const bgOf = e => { for (let n = e; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > .5) return c.rgb; } return [255, 255, 255]; };
      const out = []; for (const sel of ["main h2", "main p", ".muted", ".btn", ".btn.primary", ".badge", ".badge.st", "#nav button", ".hbtn", ".linkbtn", ".eyebrow", "label", ".list button", "input", ".pc h3", ".manual-body a", ".manual-body h4", ".site-foot"]) { const e = document.querySelector(sel); if (!e) continue; const s = getComputedStyle(e); const c = parse(s.color); if (c) out.push({ sel, fg: c.rgb, bg: bgOf(e), size: parseFloat(s.fontSize) }); } return out;
    });
    for (const x of r) { const a = lum(x.fg), b = lum(x.bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); rows.push({ v, sel: x.sel, ratio: +ratio.toFixed(2), size: x.size, fg: x.fg.join(), bg: x.bg.join() }); }
  }
  live.push({ scheme, rulebookContrast: rows }); const bad = rows.filter(x => x.ratio < 4.5).map(x => `${x.v} ${x.sel} ${x.ratio}:1 (${x.size}px, fg ${x.fg}, bg ${x.bg})`); assert.equal(bad.length, 0, bad.join("; ")); return p;
});
T("U251", "Stil Rulebook", "Handy (390 px): kein seitliches Scrollen in allen Bereichen, Kopfzeile mit Knöpfen bricht um statt abgeschnitten zu werden", async () => {
  const p = await openApp("st", "start", { viewport: { width: 390, height: 800 } }); const bad = [];
  for (const v of ["start", "chars", "chronicles", "sessions", "map", "wiki", "docs", "manual", "st"]) {
    await p.evaluate(v => { location.hash = "#" + v; }, v); await p.waitForTimeout(700);
    const r = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, i: innerWidth, who: (() => { const e = document.getElementById("who"); const b = e.getBoundingClientRect(); return b.right <= innerWidth + 1 && b.left >= -1; })() }));
    if (r.w > r.i) bad.push(v + " " + r.w + ">" + r.i); if (!r.who) bad.push(v + " Kopfzeile ragt hinaus");
  }
  await p.evaluate(() => { location.hash = "#start"; }); await p.waitForTimeout(600); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector(".head")).backgroundImage), "none", "Ornament fehlt am Handy, damit es keinen Text überdeckt");
  assert.deepEqual(bad, []); return p;
});
T("U252", "Stil Rulebook", "Schriften kommen von der eigenen Domain (woff2 lokal), keine Anfrage an Google oder andere Fremdserver", async () => {
  const p = await openApp("player", "start", { wait: 0 }); const seen = []; p.on("request", r => seen.push(new URL(r.url()))); await p.reload(); await p.waitForTimeout(1500);
  const names = seen.map(u => u.pathname), font = f => names.some(n => new RegExp("/" + f + "-var-[\\w-]{8}\\.woff2$").test(n)); assert.ok(font("BodoniModa"), "Bodoni Moda geladen"); assert.ok(font("EBGaramond"), "EB Garamond geladen"); assert.ok(font("Montserrat"), "Montserrat geladen");
  const ext = [...new Set(seen.map(u => u.hostname))].filter(h => h !== "kbn.test" && !h.endsWith("supabase.co")); assert.deepEqual(ext, [], "Fremdserver: " + ext.join(", "));
  return p;
});

// =====================================================================
// V · Version 1.14: Handy-Kopfzeile, Wischen, Verlauf, Entwürfe, Suche, Verweise, ST-Verwaltung
// =====================================================================
const PHONE = { width: 390, height: 800 };
const hashOf = p => p.evaluate(() => location.hash);
const curTab = p => p.evaluate(() => [location.hash, document.querySelector('#nav [aria-current="page"]').textContent]);
const draftKeys = p => p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("kbn-draft:")).length);
// Wischgeste über echte Touch-Ereignisse (CDP); y2 für schräge oder senkrechte Bewegungen
const swipe = async (p, x1, x2, y1 = 500, y2 = y1) => {
  const c = await p.context().newCDPSession(p), pt = (x, y) => [{ x, y, id: 1 }];
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(x1, y1) });
  for (let i = 1; i <= 5; i++) await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(x1 + (x2 - x1) * i / 5, y1 + (y2 - y1) * i / 5) });
  await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(600);
};
T("U334", "Darstellung", "Schriftgröße: Normal, Groß, Sehr groß vergrößert die ganze Seite (Wurzel 16, 18, 20 px), bleibt nach dem Neuladen, steht auch im Handy-Menü und auf der Anmeldeseite; Handy ohne waagerechtes Scrollen bei 'Sehr groß'", async () => {
  const p = await openApp("player", "start"); await acct(p); const root = () => p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  assert.equal(await root(), 16); await p.selectOption("#fs-select", "l"); assert.equal(await root(), 18); await p.selectOption("#fs-select", "xl"); assert.equal(await root(), 20);
  await p.reload(); await p.waitForTimeout(700); await acct(p); assert.equal(await root(), 20, "bleibt nach dem Neuladen"); assert.equal(await p.inputValue("#fs-select"), "xl");
  await p.selectOption("#fs-select", ""); assert.equal(await root(), 16); assert.equal(await p.evaluate(() => localStorage.getItem("kbn-fs")), null);
  const m = await openApp("player", "chars", { viewport: PHONE, init: "localStorage.setItem('kbn-fs', 'xl')" }); await m.locator(".who-toggle").click(); assert.ok(await m.locator("#who-items #fs-select").isVisible(), "im Menü");
  assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "kein waagerechtes Scrollen"); await m.close();
  const lo = await openApp("st", "", { loggedOut: true }); assert.equal(await lo.locator("#fs-select").count(), 1); await lo.close(); return p;
});
T("U260", "Handy 390 px", "Kopfzeile ist einzeilig (höchstens 110 px), Konto-Knöpfe liegen hinter 'Menü', das Menü schließt bei Klick außerhalb und Escape; am Desktop gibt es kein Menü", async () => {
  const p = await openApp("player", "start", { viewport: PHONE });
  const hgt = await p.evaluate(() => document.querySelector("header.top").getBoundingClientRect().height); assert.ok(hgt <= 110, "Höhe der Kopfzeile " + hgt);
  assert.equal(await p.locator("#who-items").isVisible(), false); await p.locator(".who-toggle").click(); assert.equal(await p.locator(".who-toggle").getAttribute("aria-expanded"), "true");
  assert.ok(await p.locator("#who-items #theme-select").isVisible(), "Theme-Auswahl im Menü"); for (const n of ["Passwort", "Abmelden"]) assert.ok(await p.locator("#who-items button", { hasText: new RegExp(n, "i") }).isVisible(), n + " im Menü");
  assert.match(await p.locator("#who-items").innerText(), /Spieler · Anna/i);
  await p.mouse.click(60, 600); assert.equal(await p.locator("#who-items").isVisible(), false, "Klick außerhalb schließt");
  await p.locator(".who-toggle").click(); await p.keyboard.press("Escape"); assert.equal(await p.locator("#who-items").isVisible(), false, "Escape schließt");
  await p.locator(".who-toggle").click(); await p.locator("#who-items button", { hasText: /Passwort/i }).click(); assert.equal(await p.locator("dialog[open]").count(), 1); assert.equal(await p.locator("#who-items").isVisible(), false);
  const d = await openApp("player"); assert.equal(await d.locator(".who-toggle").isVisible(), true, "Menü auch am Desktop (seit 1.59.0)"); assert.equal(await d.locator("#who button", { hasText: "Abmelden" }).isVisible(), false); await acct(d); assert.ok(await d.locator("#who button", { hasText: "Abmelden" }).isVisible()); await d.close(); return p;
});
T("U261", "Handy 390 px", "Wischen nach links öffnet den nächsten Reiter, nach rechts den vorigen; am ersten und letzten Reiter passiert nichts, der aktuelle Reiter bleibt in der Leiste sichtbar", async () => {
  const p = await openApp("player", "start", { viewport: PHONE, touch: true });
  await swipe(p, 300, 80); assert.deepEqual(await curTab(p), ["#chars", "Charaktere"]);
  await swipe(p, 300, 80); assert.equal((await curTab(p))[1], "Sessions"); assert.match((await curTab(p))[0], /^#sessions/);
  await swipe(p, 80, 300, 150); assert.deepEqual(await curTab(p), ["#chars", "Charaktere"], "auf der Sessions-Seite wischt man außerhalb des Karussells (Kopf) zum Reiter");
  await swipe(p, 80, 300); await swipe(p, 80, 300); assert.deepEqual(await curTab(p), ["#start", "Übersicht"], "am ersten Reiter kein Wechsel");
  await p.evaluate(() => { location.hash = "#private"; }); await p.waitForTimeout(500); await swipe(p, 300, 80); assert.deepEqual(await curTab(p), ["#private", "Privat"], "am letzten Reiter kein Wechsel");
  assert.ok(await p.evaluate(() => { const n = document.getElementById("nav").getBoundingClientRect(), b = [...document.querySelectorAll('#nav [aria-current="page"], #nav .nav-mehr.active')].map(e => e.getBoundingClientRect()).find(r => r.width > 0); return !!b && b.left >= n.left - 1 && b.right <= n.right + 1; }), "aktueller Reiter sichtbar");
  await swipe(p, 80, 300); assert.equal((await curTab(p))[1], "Dokumente"); await p.goBack(); await p.waitForTimeout(400); assert.equal((await curTab(p))[1], "Privat", "Wischen steht im Verlauf wie ein Antippen"); return p;
});
T("U262", "Handy 390 px", "Kein Wechsel beim Wischen auf der Karte, in einem Eingabefeld, bei kurzer oder senkrechter Bewegung, am Bildschirmrand und bei offenem Dialog", async () => {
  const p = await openApp("player", "map", { viewport: PHONE, touch: true, wait: 1500 });
  const box = await p.locator(".map-canvas").boundingBox(); await swipe(p, 300, 80, Math.min(box.y + 150, 760)); assert.equal(await hashOf(p), "#map", "Karte");
  await p.evaluate(() => { location.hash = "#wiki"; }); await p.waitForTimeout(600);
  const ib = await p.locator("#wiki-search").boundingBox(); await swipe(p, 300, 80, ib.y + ib.height / 2); assert.equal(await hashOf(p), "#wiki", "Eingabefeld");
  const nb = await p.locator("#nav").boundingBox(); await swipe(p, 300, 80, nb.y + nb.height / 2); assert.equal(await hashOf(p), "#wiki", "Reiterleiste");
  await swipe(p, 200, 160, 700); assert.equal(await hashOf(p), "#wiki", "zu kurz");
  await swipe(p, 300, 200, 300, 700); assert.equal(await hashOf(p), "#wiki", "senkrecht");
  await swipe(p, 8, 300, 700); assert.equal(await hashOf(p), "#wiki", "Start am Bildschirmrand");
  await p.locator(".who-toggle").click(); await p.locator("#who-items button", { hasText: "Passwort" }).click(); await swipe(p, 80, 300, 700); assert.equal(await hashOf(p), "#wiki", "Dialog offen"); return p;
});
T("U263", "Navigation", "Zurück- und Vor-Taste wechseln zwischen den Bereichen; Bogen, Wiki-Seite und Session haben eine eigene Adresse; eine Session-Adresse übersteht das Neuladen", async () => {
  const p = await openApp("player"); await nav(p, "Wiki"); await nav(p, "Dokumente"); await p.goBack(); await p.waitForTimeout(400);
  assert.deepEqual(await curTab(p), ["#wiki", "Wiki"]); assert.match(await p.locator("main h2").first().innerText(), /Wiki/); await p.goForward(); await p.waitForTimeout(400); assert.equal(await hashOf(p), "#docs");
  await nav(p, "Charaktere"); await p.locator("button.pc").first().click(); await p.waitForTimeout(400); assert.match(await hashOf(p), /^#chars\/[0-9a-f-]{36}$/); assert.match(await p.locator("main h2").innerText(), /Feller/);
  await p.goBack(); await p.waitForTimeout(400); assert.equal(await hashOf(p), "#chars"); assert.equal(await p.locator("button.pc").count(), 3);
  await nav(p, "Wiki"); await p.locator(".wiki-grid .list button", { hasText: "Prinz" }).click(); await p.waitForTimeout(300); const wh = await hashOf(p); assert.match(wh, /^#wiki\/[0-9a-f-]{36}$/);
  await nav(p, "Übersicht"); await p.evaluate(h => { location.hash = h; }, wh); await p.waitForTimeout(500); assert.equal(await p.locator("article h2").innerText(), "Prinz", "Adresse öffnet die Wiki-Seite");
  assert.equal(await p.title(), "Wiki · Kiel by Night");
  const q = await openApp("player", "sessions/1"); const open = () => q.evaluate(() => [location.hash, document.querySelector(".session-item")?.dataset.session]);
  assert.deepEqual(await open(), ["#sessions/1", "1"]); await q.reload(); await q.waitForTimeout(800); assert.deepEqual(await open(), ["#sessions/1", "1"]); await q.close();
  const r = await openApp("player", "chars/00000000-0000-4000-8000-000000000000"); assert.match(await r.locator("main").innerText(), /Dieser Bogen existiert nicht/); await r.getByRole("button", { name: "← Alle Charaktere" }).click(); await r.waitForTimeout(300); assert.equal(await hashOf(r), "#chars"); await r.close(); return p;
});
T("U264", "Sessions", "Ungespeicherter Notiztext bleibt als Entwurf erhalten (Wechsel des Bereichs, Neuladen), Hinweis und 'Entwurf verwerfen'; nach Speichern oder Abbrechen ist der Entwurf weg", async () => {
  const p = await openApp("player", "sessions/1"); await p.getByRole("button", { name: "Weiteren Abschnitt schreiben" }).click(); await p.fill("#note-body", "Entwurfstext");
  await nav(p, "Wiki"); await waitToast(p, /als Entwurf gesichert/); assert.equal((await db(p, "session_notes")).length, 1, "nichts gespeichert");
  await nav(p, "Sessions"); assert.equal(await p.locator(".car-card [data-draft]:not([hidden])").count(), 1, "Schild Entwurf an der Karte"); await sesOpen(p);
  await p.getByRole("button", { name: "Entwurf fortsetzen" }).click(); assert.equal(await p.inputValue("#note-body"), "Entwurfstext"); assert.match(await p.locator(".draft-notice").innerText(), /Entwurf vom .* wiederhergestellt/);
  await p.reload(); await p.waitForTimeout(800); await p.getByRole("button", { name: "Entwurf fortsetzen" }).click(); assert.equal(await p.inputValue("#note-body"), "Entwurfstext", "übersteht Neuladen");
  await p.getByRole("button", { name: "Entwurf verwerfen" }).click(); assert.equal(await p.inputValue("#note-body"), ""); assert.equal(await p.locator(".draft-notice").count(), 0); assert.equal(await draftKeys(p), 0);
  await p.fill("#note-body", "Jetzt richtig"); assert.equal(await draftKeys(p), 1); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Notiz angelegt\./); assert.equal(await draftKeys(p), 0); assert.equal((await db(p, "session_notes")).length, 2);
  await p.locator(".entry button", { hasText: "Bearbeiten" }).first().click(); await p.fill("#note-body", "geändert"); assert.equal(await draftKeys(p), 1); await p.getByRole("button", { name: "Abbrechen" }).click(); assert.equal(await draftKeys(p), 0, "Abbrechen verwirft"); return p;
});
T("U265", "Wiki", "Entwürfe im Wiki und in privaten Notizen: Text einer neuen Seite und einer bearbeiteten Notiz steht nach dem Verlassen wieder da", async () => {
  const p = await openApp("player", "wiki"); await p.getByRole("button", { name: "Neue Seite" }).click(); await p.fill("#wp-title", "Hafen"); await p.fill("#wp-body", "Kräne und Nebel");
  await nav(p, "Dokumente"); await waitToast(p, /als Entwurf gesichert/); await nav(p, "Wiki"); await p.getByRole("button", { name: "Neue Seite" }).click();
  assert.equal(await p.inputValue("#wp-title"), "Hafen"); assert.equal(await p.inputValue("#wp-body"), "Kräne und Nebel"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Seite angelegt\./); assert.equal(await draftKeys(p), 0);
  assert.equal((await db(p, "wiki_pages")).length, 2);
  await nav(p, "Privat"); await p.locator(".split .list button", { hasText: "Verdacht" }).click(); await p.getByRole("button", { name: "Bearbeiten" }).click(); await p.fill("#rec-body", "Der Prinz lügt nicht.");
  await nav(p, "Übersicht"); await nav(p, "Privat"); await p.locator(".split .list button", { hasText: "Verdacht" }).click(); await p.getByRole("button", { name: "Bearbeiten" }).click(); assert.equal(await p.inputValue("#rec-body"), "Der Prinz lügt nicht.");
  await p.getByRole("button", { name: "Abbrechen" }).click(); assert.equal(await draftKeys(p), 0); assert.equal((await db(p, "private_notes"))[0].body, "Der Prinz lügt."); return p;
});
T("U266", "Sessions", "Verweise [[Titel]] in Session-Notizen führen ins Wiki, fehlende Seiten sind markiert, 'Letzte Änderungen' zeigt keine Klammern", async () => {
  const p = await openApp("player", "start"); assert.ok(!/\[\[/.test(await p.locator(".feed").innerText()), "keine Klammern in der Übersicht"); assert.match(await p.locator(".feed").innerText(), /Wir trafen Prinz\./);
  await nav(p, "Sessions"); await sesOpen(p); await p.getByRole("button", { name: "Neue Notiz" }).click(); await p.fill("#note-body", "Siehe [[Nirgendwo]] und [[prinz]]."); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Notiz angelegt\./); await p.waitForTimeout(300);
  assert.equal(await p.locator(".entry .wlink.missing").innerText(), "Nirgendwo"); assert.equal(await p.locator(".entry button.wlink").count(), 2, "Groß- und Kleinschreibung egal");
  await p.locator(".entry button.wlink").first().click(); await p.waitForTimeout(400); assert.match(await hashOf(p), /^#wiki\//); assert.equal(await p.locator("article h2").innerText(), "Prinz"); return p;
});
T("U267", "Suche", "Suche findet über alle Bereiche, gruppiert und mit Hervorhebung; Sprung zum Treffer und zurück zur Trefferliste; Szenen findet nur der Storyteller", async () => {
  const scene = () => window.__db.scenes.push({ id: "sc1", session_number: null, position: 1, title: "Hinterhalt am Kai", place: "Kai", mood: "", goal: "", antagonist: "", outcomes: [], threads: [], body: "", details: "", status: "open" });
  const p = await openApp("player", "start"); await p.evaluate(scene); await p.click("#top-search-btn"); assert.ok(await p.locator("#top-search-q").isVisible(), "Lupe klappt das Feld aus"); await p.fill("#top-search-q", "prinz"); await p.press("#top-search-q", "Enter"); await p.waitForTimeout(500); assert.equal(await p.locator("#nav button").filter({ hasText: /^Suche$/ }).count(), 0, "Suche steht nicht mehr in der Leiste"); await p.fill("#search-q", "prinz"); await p.waitForTimeout(500);
  const groups = () => p.locator("[data-group]").evaluateAll(e => e.map(x => x.dataset.group));
  assert.deepEqual(await groups(), ["Sessions", "Session-Notizen", "Wiki", "Spielerkarte", "Private Notizen"]); assert.ok(await p.locator("mark").count() >= 3); assert.equal(await hashOf(p), "#search/prinz");
  await p.locator('[data-group="Wiki"] .hit .linkbtn').click(); await p.waitForTimeout(400); assert.match(await hashOf(p), /^#wiki\//); await p.goBack(); await p.waitForTimeout(600);
  assert.equal(await p.inputValue("#search-q"), "prinz"); assert.ok(await p.locator(".hit").count() >= 4, "Trefferliste steht wieder da");
  await p.fill("#search-q", "prinz lügt"); await p.waitForTimeout(400); assert.deepEqual(await groups(), ["Private Notizen"], "alle Wörter müssen vorkommen");
  await p.fill("#search-q", "x"); await p.waitForTimeout(400); assert.match(await p.locator("main .empty").innerText(), /Mindestens zwei Zeichen/);
  await p.fill("#search-q", "zzzz"); await p.waitForTimeout(400); assert.match(await p.locator("main .empty").innerText(), /Nichts gefunden/);
  await p.fill("#search-q", "Hinterhalt"); await p.waitForTimeout(400); assert.match(await p.locator("main .empty").innerText(), /Nichts gefunden/, "Spieler findet keine Szenen");
  const s = await openApp("st", "start"); await s.evaluate(scene); await s.click("#top-search-btn"); await s.fill("#top-search-q", "Hinterhalt"); await s.press("#top-search-q", "Enter"); await s.waitForTimeout(400); await s.fill("#search-q", "Hinterhalt"); await s.waitForTimeout(500);
  assert.deepEqual(await s.locator("[data-group]").evaluateAll(e => e.map(x => x.dataset.group)), ["Szenen"]); await s.locator(".hit .linkbtn").click(); await s.waitForTimeout(400); assert.equal(await hashOf(s), "#scenes"); await s.close(); return p;
});
T("U268", "Storyteller", "ST bearbeitet und löscht eine fremde Session-Notiz, der Abschnitt bleibt beim Autor", async () => {
  const p = await openApp("st", "sessions/1"); await p.locator(".entry button", { hasText: "Bearbeiten" }).click(); assert.match(await p.locator(".session-item .notice").first().innerText(), /als Storyteller den Abschnitt von .*Feller/);
  await p.fill("#note-body", "Vom ST korrigiert"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert\./);
  let n = await db(p, "session_notes"); assert.equal(n[0].body, "Vom ST korrigiert"); assert.equal(n[0].author_id, "22222222-2222-2222-2222-222222222222");
  await p.locator(".entry button", { hasText: "Bearbeiten" }).click(); await p.locator(".session-item .confirm button", { hasText: /^Löschen$/ }).first().click(); await p.getByRole("button", { name: "Ja, löschen" }).click(); await waitToast(p, /Gelöscht\./);
  assert.equal((await db(p, "session_notes")).length, 0); return p;
});
T("U269", "Storyteller", "ST legt einen Charakter an, ordnet ihn einem Spieler zu und löscht ihn; Spieler sehen weder 'Leeren Charakter anlegen' noch die Verwaltung", async () => {
  const p = await openApp("st", "chars"); await openMore(p); await p.getByRole("button", { name: "Leeren Charakter anlegen" }).click(); await p.getByRole("button", { name: "Anlegen", exact: true }).click(); await waitToast(p, /Namen eintragen/);
  await p.fill("#nc-name", "Marta Voss"); await p.fill("#nc-clan", "Nosferatu"); await p.getByRole("button", { name: "Anlegen", exact: true }).click(); await waitToast(p, /Charakter angelegt\./); await p.waitForTimeout(300);
  assert.equal(await p.locator("main h2").innerText(), "Marta Voss"); let c = (await db(p, "characters")).find(x => x.name === "Marta Voss"); assert.equal(c.clan, "Nosferatu"); assert.equal(c.owner_id, null); assert.equal(c.sort, 4);
  await p.locator("[data-admin=char] summary").click(); await p.selectOption("#ca-owner", { label: "Anna" }); await p.getByRole("button", { name: "Zuordnung speichern" }).click(); await waitToast(p, /Zuordnung gespeichert\./);
  assert.equal((await db(p, "characters")).find(x => x.name === "Marta Voss").owner_id, "22222222-2222-2222-2222-222222222222");
  await p.locator("[data-admin=char] summary").click(); await p.getByRole("button", { name: "Charakter löschen" }).click(); await p.getByRole("button", { name: "Ja, charakter löschen" }).click(); await waitToast(p, /Charakter gelöscht\./);
  assert.equal((await db(p, "characters")).length, 3); assert.equal(await hashOf(p), "#chars");
  const q = await openApp("player", "chars"); assert.equal(await q.getByRole("button", { name: "Leeren Charakter anlegen" }).count(), 0); await q.locator("button.pc").first().click(); await q.waitForTimeout(300); assert.equal(await q.locator("[data-admin]").count(), 0); await q.close(); return p;
});
T("U270", "Storyteller", "Gruppe: Anzeigename und Rolle ändern, eigene Rolle gesperrt, Profil für ein neues Konto anlegen (User-ID wird geprüft); Spieler haben keinen Zugriff", async () => {
  const p = await openApp("st", "st/group"); const ST = "11111111-1111-1111-1111-111111111111", P1 = "22222222-2222-2222-2222-222222222222";
  assert.equal(await p.locator("[data-profile]").count(), 2); assert.equal(await p.locator(`[data-profile="${ST}"] select[aria-label="Rolle"]`).isDisabled(), true, "eigene Rolle gesperrt");
  const row = p.locator(`[data-profile="${P1}"]`); await row.locator("input[type=text]").first().fill("Anja"); await row.locator('select[aria-label="Rolle"]').selectOption("st"); await row.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert\./);
  let pr = (await db(p, "profiles")).find(x => x.id === P1); assert.equal(pr.display_name, "Anja"); assert.equal(pr.role, "st");
  await p.locator(`[data-profile="${ST}"]`).getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Nichts geändert\./);
  await p.locator("[data-admin=newprofile] summary").click(); await p.fill("#np-uid", "keine-uid"); await p.fill("#np-name", "Damien"); await p.getByRole("button", { name: "Profil anlegen" }).click(); await waitToast(p, /User-ID hat nicht die Form/);
  await p.fill("#np-uid", "33333333-3333-4333-8333-333333333333"); await p.fill("#np-name", ""); await p.getByRole("button", { name: "Profil anlegen" }).click(); await waitToast(p, /Anzeigenamen eintragen/);
  await p.fill("#np-name", "Damien"); await p.getByRole("button", { name: "Profil anlegen" }).click(); await waitToast(p, /Profil angelegt\./); await p.waitForTimeout(300);
  pr = (await db(p, "profiles")).find(x => x.id === "33333333-3333-4333-8333-333333333333"); assert.equal(pr.display_name, "Damien"); assert.equal(pr.role, "player"); assert.equal(await p.locator("[data-profile]").count(), 3);
  await p.fill("#np-uid", "33333333-3333-4333-8333-333333333333"); await p.fill("#np-name", "Nochmal"); await p.getByRole("button", { name: "Profil anlegen" }).click(); await waitToast(p, /schon ein Profil/);
  assert.equal(await p.getByRole("button", { name: /Profil löschen|Entfernen/ }).count(), 0, "kein Löschen von Profilen");
  const q = await openApp("player", "st/group"); assert.match(await q.locator("main").innerText(), /nur für den Storyteller/); assert.equal(await q.locator("[data-profile]").count(), 0); await q.close(); return p;
});
T("U271", "Storyteller", "ST ändert und löscht eine private Spielernotiz", async () => {
  const p = await openApp("st", "st/private"); await p.locator("details[data-note] summary").click(); await p.locator("details[data-note] button", { hasText: "Bearbeiten" }).click();
  await p.fill("#pn-title", "Verdacht (ST)"); await p.fill("#pn-body", "Ergänzt"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert\./);
  const n = (await db(p, "private_notes"))[0]; assert.equal(n.title, "Verdacht (ST)"); assert.equal(n.body, "Ergänzt"); assert.equal(n.owner_id, "22222222-2222-2222-2222-222222222222");
  await p.locator("details[data-note] summary").click(); await p.locator("details[data-note] button", { hasText: "Bearbeiten" }).click(); await p.locator("[data-note-edit] .confirm button").click(); await p.getByRole("button", { name: "Ja, löschen" }).click(); await waitToast(p, /Gelöscht\./);
  assert.equal((await db(p, "private_notes")).length, 0); assert.match(await p.locator("main").innerText(), /Keine privaten Notizen/); return p;
});
T("U272", "Handy 390 px", "Tippflächen: Punkte und Kästchen des Bogens mindestens 28 px, Knöpfe mindestens 40 px; nach Antippen eines Knotens, einer Wiki-Seite und einer privaten Notiz liegt der Detailbereich im Sichtfeld", async () => {
  const p = await openApp("player", "chars", { viewport: PHONE, touch: true }); await p.locator("button.pc").first().click(); await p.waitForTimeout(300); await p.getByRole("button", { name: "Bearbeitung" }).click();
  const sz = sel => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); }), sel);
  assert.ok((await sz(".dots button")).every(v => v >= 28), "Punkte"); assert.ok((await sz(".boxes button")).every(v => v >= 28), "Kästchen");
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "Bogen läuft nicht über");
  for (const v of ["sessions", "docs", "wiki", "map", "private"]) { await p.evaluate(v => { location.hash = "#" + v; }, v); await p.waitForTimeout(700); const low = await p.evaluate(() => [...document.querySelectorAll("main .btn, main .toggle button, main button.chip, header .hbtn")].filter(e => e.offsetParent && !e.matches(".legend-fold .chip, .wiki-tags .chip") /* 1.107.1: dicht gepackt, Trefferfläche per ::after größer (U448) */ && e.getBoundingClientRect().height < 39.5).map(e => e.textContent.trim().slice(0, 20))); assert.deepEqual(low, [], v + ": zu flache Knöpfe"); }
  const inView = sel => p.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(), top = document.querySelector("header.top").getBoundingClientRect().bottom; return r.top >= top - 2 && r.top <= innerHeight - 120; }, sel);
  await p.locator(".split .list button", { hasText: "Verdacht" }).click(); await p.waitForTimeout(900); assert.ok(await inView(".split > :last-child"), "private Notiz sichtbar");
  await p.evaluate(() => { location.hash = "#map"; }); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector(".map-canvas").scrollIntoView({ block: "start" })); await p.waitForTimeout(300);
  const pos = await p.evaluate(() => { const el = document.querySelector(".map-canvas"), n = el._cyreg.cy.nodes()[2], rp = n.renderedPosition(), r = el.getBoundingClientRect(); return { x: r.left + rp.x, y: r.top + rp.y }; });
  await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(1200); assert.match(await p.locator(".map-panel").innerText(), /Prinz Balthasar/); assert.ok(await inView(".map-panel"), "Detailfeld der Karte sichtbar"); return p;
});

// =====================================================================
// W · Version 1.15: Übersicht, Bogen, Texte, Karte, Storyteller-Bereich
// =====================================================================
const P1ID = "22222222-2222-2222-2222-222222222222", STID = "11111111-1111-1111-1111-111111111111";
const DIE_INIT = "window.__die = 9; crypto.getRandomValues = a => { a[0] = window.__die; return a; };"; // 9 → Würfel zeigt 10, 0 → 1
const pushScenes = () => { for (const [i, t, st] of [[1, "Audienz", "open"], [2, "Hinterhalt", "open"]]) window.__db.scenes.push({ id: "sc" + i, session_number: 1, position: i, title: t, place: "Kai", mood: "", goal: "", antagonist: "", outcomes: ["A"], threads: i === 1 ? ["Der Brief"] : ["Der Brief", "Die Ratten"], body: "Ablauf " + i, details: "", status: st }); };
T("U273", "Übersicht", "Nächste Session mit Wochentag und Countdown; ohne Termin ein Hinweis; 'Offene Punkte' nur für den ST", async () => {
  const p = await openApp("player", "start"); assert.equal(await p.locator('[data-next="none"]').count(), 1); assert.match(await p.locator(".next-session").innerText(), /Noch kein Termin/); assert.equal(await p.locator("[data-st-todo]").count(), 0);
  const d = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10); await p.evaluate(d => window.__db.sessions.push({ number: 2, title: "Kieler Woche", play_date: d }), d); await nav(p, "Wiki"); await nav(p, "Übersicht");
  const t = await p.locator('[data-next="2"]').innerText(); assert.match(t, /(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag), \d\d\.\d\d\.\d{4}/); assert.match(t, /in 3 Tagen/i); assert.match(t, /Session 2 · Kieler Woche/);
  await p.locator('[data-next="2"] .linkbtn').click(); await p.waitForTimeout(300); assert.equal(await hashOf(p), "#sessions/2");
  const s = await openApp("st", "start"); await s.evaluate(pushScenes); await s.evaluate(() => window.__db.sessions.push({ number: 2, title: "", play_date: null })); await nav(s, "Wiki"); await nav(s, "Übersicht");
  const todo = await s.locator("[data-todo]").evaluateAll(e => e.map(x => x.dataset.todo)); assert.deepEqual(todo, ["summary", "title", "chronicle"], "Session 2 ohne Zusammenfassung, Titel und Chronik (Szenen liegen in Session 1, nicht in der neuesten)");
  assert.match(await s.locator('[data-next="none"]').innerText(), /Lege im Bereich Sessions/); await s.close(); return p;
});
T("U328", "Übersicht", "Zur Erinnerung: letzte gespielte Session mit höchstens fünf Zeilen der Zusammenfassung (ohne [[ ]]) und Link, eigene Notizen gezählt, Ambition, Desire und Touchstones nur der eigenen Charaktere; ST ohne Notizzeile", async () => {
  const p = await openApp("player", "start"); const r = p.locator("[data-recap]");
  assert.match(await r.innerText(), /Session 1 · Auftakt/); assert.deepEqual(await r.locator("[data-recap-summary] li").allInnerTexts(), ["Die Gruppe trifft den Prinzen."]);
  assert.equal(await r.locator("[data-recap-notes]").getAttribute("data-recap-notes"), "1"); assert.equal(await r.locator("[data-recap-char]").count(), 0, "ohne Ambition keine Zeile");
  await p.evaluate(() => { const c = window.__db.characters; c[0].sheet = { ...c[0].sheet, ambition: "Den Prinzen stürzen", touchstones: "Tamsin (Schwester)\nDie Klinik\nAlter Freund\nVierter" }; c[1].sheet = { ambition: "Fremdes Ziel" };
    window.__db.session_info[0].summary = "- [[Prinz]] empfängt\nZwei\nDrei\nVier\nFünf\nSechs"; });
  await nav(p, "Wiki"); await nav(p, "Übersicht");
  assert.deepEqual(await r.locator("[data-recap-summary] li").allInnerTexts(), ["Prinz empfängt", "Zwei", "Drei", "Vier", "Fünf"]); assert.equal(await r.getByRole("button", { name: "Ganze Zusammenfassung lesen" }).count(), 1);
  const ch = await r.locator("[data-recap-char]").allInnerTexts(); assert.equal(ch.length, 1); assert.match(ch[0], /Den Prinzen stürzen/); assert.match(ch[0], /Tamsin \(Schwester\) · Die Klinik · Alter Freund/); assert.doesNotMatch(ch[0], /Vierter|Fremdes Ziel/);
  await r.locator("h3 .linkbtn").click(); await p.waitForTimeout(300); assert.equal(await hashOf(p), "#sessions/1");
  const st = await openApp("st", "start"); assert.equal(await st.locator("[data-recap]").count(), 1); assert.equal(await st.locator("[data-recap-notes]").count(), 0); await st.close(); return p;
});
T("U331", "Übersicht", "Nächster Termin: Zusage, Vielleicht, Absage mit Anmerkung, Zählung und Liste mit Offenen; Antwort ändern und zurücknehmen; Kalenderdatei mit ganztägigem Termin", async () => {
  const d = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
  const p = await openApp("player", "start", { init: `window.__dl = []; URL.createObjectURL = b => { window.__dl.push(b); return "blob:x"; }; URL.revokeObjectURL = () => {}; const oc = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) return; return oc.call(this); };` });
  await p.evaluate(d => window.__db.sessions.push({ number: 2, title: "Kieler Woche", play_date: d }), d); await nav(p, "Wiki"); await nav(p, "Übersicht");
  const r = p.locator('[data-rsvp="2"]'); await p.waitForTimeout(300); assert.equal(await r.locator("[data-rsvp-count]").getAttribute("data-rsvp-count"), "0/0/0/2");
  await p.fill("#rsvp-note", "komme später"); await p.fill("#rsvp-desires", "Mit Anna sprechen"); await r.locator('[data-rsvp-set="yes"]').click(); await waitToast(p, /Antwort gespeichert/);
  let rows = await db(p, "session_rsvps"); assert.equal(rows.length, 1); assert.equal(rows[0].status, "yes"); assert.equal(rows[0].note, "komme später"); assert.equal(rows[0].desires, "Mit Anna sprechen"); assert.equal(rows[0].session_number, 2); assert.match(await r.locator("[data-rsvp-desires]").innerText(), /Desires: Mit Anna sprechen/);
  assert.equal(await r.locator('[data-rsvp-set="yes"]').getAttribute("aria-pressed"), "true"); assert.equal(await r.locator("[data-rsvp-count]").getAttribute("data-rsvp-count"), "1/0/0/1");
  assert.match(await r.locator('[data-rsvp-row="yes"]').innerText(), /Anna kommt · komme später/); assert.match(await r.locator('[data-rsvp-row="open"]').innerText(), /Roland hat noch nicht geantwortet/);
  await r.locator('[data-rsvp-set="maybe"]').click(); await waitToast(p, /gespeichert/); rows = await db(p, "session_rsvps"); assert.equal(rows.length, 1, "Antwort wird ersetzt, nicht verdoppelt"); assert.equal(rows[0].status, "maybe");
  await r.getByRole("button", { name: "Antwort zurücknehmen" }).click(); await p.waitForTimeout(300); assert.equal((await db(p, "session_rsvps")).length, 0);
  await p.locator('[data-next="2"] [data-ics]').click(); await p.waitForTimeout(200);
  const ics = await p.evaluate(async () => window.__dl[0].text()); assert.match(ics, /BEGIN:VEVENT/); assert.ok(ics.includes("DTSTART;VALUE=DATE:" + d.replace(/-/g, ""))); assert.match(ics, /SUMMARY:Kiel by Night · Session 2: Kieler Woche/); 
  const q = await openApp("st", "start"); await q.evaluate(d => window.__db.sessions.push({ number: 2, title: "Kieler Woche", play_date: d }), d); await nav(q, "Wiki"); await nav(q, "Übersicht"); await q.waitForTimeout(300);
  assert.equal(await q.locator('[data-rsvp="2"]').count(), 1); assert.equal(await q.locator("#rsvp-desires").count(), 0, "Storyteller hat keine Desires-Zeile"); await q.close();
  return p;
});
T("U274", "Übersicht", "Neu seit dem letzten Besuch: Einträge anderer tragen 'Neu', eigene nicht; 'Als gelesen markieren' räumt auf", async () => {
  const p = await openApp("player", "start", { init: "localStorage.setItem('kbn-seen:" + P1ID + "', '2020-01-01T00:00:00.000Z')" });
  assert.equal(await p.locator("[data-new-count]").getAttribute("data-new-count"), "1", "nur das Dokument des ST ist neu, Wiki-Seite und Notiz sind eigene"); assert.equal(await p.locator(".feed .item.is-new").count(), 1);
  assert.match(await p.locator(".feed").innerText(), /Neu seit deinem letzten Besuch am 01\.01\.2020/);
  await p.getByRole("button", { name: "Als gelesen markieren" }).click(); await p.waitForTimeout(500); assert.equal(await p.locator("[data-new-count]").count(), 0); assert.equal(await p.locator(".feed .item.is-new").count(), 0);
  const q = await openApp("player", "start"); assert.equal(await q.locator("[data-new-count]").count(), 0, "erster Besuch: nichts ist 'neu'"); await q.close(); return p;
});
T("U275", "Charaktere", "Würfeln: Pool aus Attribut und Modifikator, Hunger-Würfel aus dem Bogen, Messy Critical, Bestialischer Fehlschlag, Willenskraft-Neuwurf; geht in der Ansicht; seit 1.32.0 trägt der Neuwurf 1 Willpower ein, ein bestandener Rouse ändert Hunger nicht", async () => {
  const p = await openApp("player", "chars", { init: DIE_INIT }); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(300);
  const dice = p.locator('[data-sec="Würfeln"]'); assert.match(await dice.locator("[data-dice-pool]").innerText(), /Pool 1 · davon 1 Hunger/);
  await p.fill("#dice-mod", "3"); assert.match(await dice.locator("[data-dice-pool]").innerText(), /Pool 4 · davon 2 Hunger/);
  await dice.locator(".btn.primary").click(); assert.equal(await dice.locator(".die").count(), 4); assert.equal(await dice.locator(".die.hunger").count(), 2); assert.equal(await dice.locator("[data-dice-verdict]").innerText(), "Messy Critical"); assert.match(await dice.locator("[data-dice-out]").innerText(), /8 Erfolge/);
  await p.evaluate(() => { window.__die = 0; }); await p.fill("#dice-diff", "2"); await dice.locator(".btn.primary").click(); assert.equal(await dice.locator("[data-dice-verdict]").innerText(), "Bestialischer Fehlschlag"); assert.match(await dice.locator("[data-dice-out]").innerText(), /gegen Schwierigkeit 2 \(Differenz -2\)/);
  await p.evaluate(() => { window.__die = 9; }); await dice.getByRole("button", { name: /Willenskraft/ }).click(); assert.equal(await dice.locator(".die.re").count(), 2, "zwei normale Würfel neu"); assert.equal(await dice.locator(".die.hunger.one").count(), 2, "Hunger-Würfel bleiben"); assert.equal(await dice.getByRole("button", { name: /Willenskraft/ }).count(), 0, "nur einmal je Wurf");
  await dice.getByRole("button", { name: "Rouse Check" }).click(); assert.equal(await dice.locator("[data-dice-verdict]").innerText(), "Hunger bleibt");
  await p.waitForTimeout(1200); const sh = (await db(p, "characters"))[0].sheet; assert.equal(sh.hunger, 2, "bestandener Rouse: Hunger bleibt"); assert.deepEqual(sh.wp, [1, 0], "Neuwurf kostet 1 Willpower (oberflächlich)"); assert.equal(await p.locator(".save-state").innerText(), "Gespeichert"); return p;
});
T("U276", "Charaktere", "Vorteile, Hintergründe und Nachteile in eigenen Kacheln mit Punkten, XP-Verlauf rechnet XP mit und zurück, Sprungmarken, Clan-Vorschläge", async () => {
  const p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  assert.deepEqual(await p.locator(".sheet-nav .chip").allInnerTexts(), ["Würfeln", "Schnellleiste", "Kopf", "Attribute", "Fertigkeiten", "Zustand", "Disziplinen", "Vorteile", "XP", "Notizen"]); assert.equal(await p.locator("#f-clan").getAttribute("list"), "clan-list"); assert.ok(await p.locator("#clan-list option").count() >= 13);
  assert.deepEqual((await p.locator('[data-sec="Vorteile"] h4').allTextContents()), ["Vorteile", "Hintergründe", "Nachteile"]);
  await p.getByRole("button", { name: "Hintergrund hinzufügen" }).click(); await p.fill("#merit-0", "Ressourcen"); await p.locator('[data-kind="Hintergrund"] .merit .dots button').nth(2).click(); assert.equal(await p.locator('#meritn-0').isVisible(), false, "Freitext ist standardmäßig eingeklappt"); await p.locator('[data-kind="Hintergrund"] .merit-note > summary').click(); await p.fill("#meritn-0", "Vermögen aus Reederei, V5 Core S. 175"); await p.locator('[data-kind="Hintergrund"] .merit .dots button').nth(3).click(); assert.ok(await p.locator('#meritn-0').isVisible()); await p.waitForTimeout(1200);
  assert.deepEqual((await db(p, "characters"))[0].sheet.merits, [{ name: "Ressourcen", kind: "Hintergrund", dots: 4, note: "Vermögen aus Reederei, V5 Core S. 175" }]); assert.match(await p.locator('[data-kind="Hintergrund"] h4').textContent(), /Hintergründe · 4/); assert.equal(await p.locator('[data-kind="Vorteil"] .merit').count(), 0); assert.equal(await p.locator('[data-kind="Nachteil"] .merit').count(), 0);
  // mehrere Freitexte gleichzeitig offen, Knopf klappt alle ein und aus
  await p.getByRole("button", { name: "Vorteil hinzufügen" }).click(); assert.equal(await p.locator('#meritn-1').isVisible(), false); await p.locator('[data-kind="Vorteil"] .merit-note > summary').click();
  assert.ok(await p.locator('#meritn-0').isVisible() && await p.locator('#meritn-1').isVisible(), "zwei Blöcke gleichzeitig offen"); const tg = p.locator("[data-merit-toggle]"); await p.waitForTimeout(200); assert.equal((await tg.innerText()).trim(), "Alle zuklappen");
  await tg.click(); assert.ok(!(await p.locator('#meritn-0').isVisible()) && !(await p.locator('#meritn-1').isVisible()), "alle zu"); assert.equal((await tg.innerText()).trim(), "Alle aufklappen");
  await tg.click(); assert.ok(await p.locator('#meritn-0').isVisible() && await p.locator('#meritn-1').isVisible(), "alle auf");
  await p.locator('[data-kind="Vorteil"] button[aria-label="Vorteil entfernen"]').click();
  await p.fill("#xl-amount", "3"); await p.fill("#xl-text", "Auspex 2"); await p.getByRole("button", { name: "Eintragen", exact: true }).click(); await p.selectOption("#xl-kind", "gained"); await p.fill("#xl-amount", "5"); await p.getByRole("button", { name: "Eintragen", exact: true }).click(); await p.waitForTimeout(1200);
  let sh = (await db(p, "characters"))[0].sheet; assert.equal(sh.xpSpent, 3); assert.equal(sh.xpTotal, 5); assert.deepEqual(sh.xplog.map(x => x.n), [-3, 5]); assert.match(await p.locator('[data-sec="XP"]').innerText(), /Auspex 2/);
  await p.locator('.xprow button[aria-label="XP-Eintrag entfernen"]').last().click(); await p.waitForTimeout(1200); sh = (await db(p, "characters"))[0].sheet; assert.equal(sh.xpSpent, 0, "Entfernen rechnet zurück"); assert.equal(sh.xplog.length, 1);
  await p.locator(".sheet-nav .chip", { hasText: "XP" }).click(); await p.waitForTimeout(900); assert.ok(await p.evaluate(() => { const r = document.querySelector('[data-sec="XP"]').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight - 100; }), "Sprungmarke bringt den Abschnitt ins Bild"); return p;
});
T("U432", "Charaktere", "1.92.0: Scheitert das Speichern des Bogens, bleibt die Änderung vorgemerkt und wird beim Verlassen erneut geschrieben, mit genau einem Eintrag im Änderungsprotokoll", async () => {
  const p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.evaluate(() => { window.__FAIL = ["characters"]; });
  await p.fill("#f-concept", "Ohne Netz"); await p.locator('button[aria-label="Dexterity: 3 Punkte"]').click(); await p.waitForTimeout(1300);
  assert.equal(await p.locator(".save-state").innerText(), "Nicht gespeichert"); assert.notEqual((await db(p, "characters"))[0].sheet.concept, "Ohne Netz");
  await p.evaluate(() => { window.__FAIL = []; });
  await nav(p, "Sessions"); await sesOpen(p); const sheet = (await db(p, "characters"))[0].sheet;
  assert.equal(sheet.concept, "Ohne Netz", "beim Verlassen nachgeholt"); assert.deepEqual(sheet.history.map(e => e.ch), [["Dexterity 1 → 3"]], "genau ein Protokolleintrag"); return p;
});
T("U277", "Charaktere", "Gleichzeitiges Bearbeiten: Bogen speichert nicht über eine fremde Änderung (Hinweis, Überschreiben möglich); Notiz fragt vor dem Überschreiben nach", async () => {
  const p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.evaluate(() => { const c = window.__db.characters[0]; c.sheet = { ...c.sheet, hunger: 4 }; c.updated_at = new Date(Date.now() + 9000).toISOString(); });
  await p.fill("#f-concept", "Mein Konzept"); await p.waitForTimeout(1300); assert.equal(await p.locator("[data-conflict]").count(), 1); assert.equal(await p.locator(".save-state").innerText(), "Nicht gespeichert"); assert.equal((await db(p, "characters"))[0].sheet.hunger, 4, "fremde Änderung steht noch");
  await p.getByRole("button", { name: "Mit meinem Stand überschreiben" }).click(); await p.waitForTimeout(400); assert.equal(await p.locator("[data-conflict]").count(), 0); assert.equal((await db(p, "characters"))[0].sheet.concept, "Mein Konzept");
  await nav(p, "Sessions"); await sesOpen(p); await p.locator(".entry button", { hasText: "Bearbeiten" }).click(); await p.fill("#note-body", "Meine Fassung");
  await p.evaluate(() => { const n = window.__db.session_notes[0]; n.body = "Fassung des ST"; n.updated_at = new Date(Date.now() + 9000).toISOString(); });
  await p.getByRole("button", { name: "Speichern" }).click(); await p.waitForTimeout(300); assert.equal(await p.locator("dialog[data-ask][open]").count(), 1); await p.getByRole("button", { name: "Abbrechen" }).last().click();
  assert.equal((await db(p, "session_notes"))[0].body, "Fassung des ST"); assert.equal(await p.inputValue("#note-body"), "Meine Fassung", "Text bleibt im Editor");
  await p.getByRole("button", { name: "Speichern" }).click(); await p.getByRole("button", { name: "Mit meinem Text überschreiben" }).click(); await waitToast(p, /Gespeichert\./); assert.equal((await db(p, "session_notes"))[0].body, "Meine Fassung"); return p;
});
T("U278", "Sessions", "Rückgängig nach dem Löschen: Notiz, private Notiz und Wiki-Seite kommen unverändert zurück", async () => {
  const p = await openApp("player", "sessions/1"); const note = (await db(p, "session_notes"))[0];
  await p.locator(".entry button", { hasText: "Bearbeiten" }).click(); await p.locator(".session-item .confirm button").first().click(); await p.getByRole("button", { name: "Ja, löschen" }).click(); await waitToast(p, /Gelöscht\./);
  assert.equal((await db(p, "session_notes")).length, 0); await p.locator(".toast-btn").click(); await waitToast(p, /Wiederhergestellt\./); const back = (await db(p, "session_notes"))[0]; assert.equal(back.id, note.id); assert.equal(back.body, note.body); assert.equal(await p.locator(".entry").count(), 1);
  await nav(p, "Privat"); await p.locator(".split .list button", { hasText: "Verdacht" }).click(); await p.getByRole("button", { name: "Bearbeiten" }).click(); await p.locator(".split .confirm button").click(); await p.getByRole("button", { name: "Ja, löschen" }).click(); await p.waitForTimeout(200);
  assert.equal((await db(p, "private_notes")).length, 0); await p.locator(".toast-btn").last().click(); await p.waitForTimeout(400); assert.equal((await db(p, "private_notes"))[0].title, "Verdacht");
  await nav(p, "Wiki"); await p.locator(".wiki-grid .list button", { hasText: "Prinz" }).click(); await p.getByRole("button", { name: "Bearbeiten" }).click(); await p.locator(".wiki-grid .confirm button").click(); await p.getByRole("button", { name: "Ja, löschen" }).click(); await p.waitForTimeout(200);
  assert.equal((await db(p, "wiki_pages")).length, 0); await p.locator(".toast-btn").last().click(); await p.waitForTimeout(500); assert.equal((await db(p, "wiki_pages"))[0].title, "Prinz"); assert.equal(await p.locator(".wiki-grid .list button", { hasText: "Prinz" }).count(), 1); return p;
});
T("U279", "Sessions", "Formatierung: fett, kursiv, Zwischenüberschrift und Aufzählung werden gesetzt, Zeilen bleiben, HTML bleibt Text", async () => {
  const p = await openApp("player", "sessions/1"); await p.getByRole("button", { name: "Neue Notiz" }).click(); await p.fill("#note-body", "# Der Abend\n- erster **wichtiger** Punkt\n- zweiter *leiser* Punkt mit [[Prinz]]\nnormale Zeile\n<b>kein HTML</b> <img src=x onerror=alert(1)>\n2 * 3 * 4 bleibt"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Notiz angelegt\./); await p.waitForTimeout(300);
  const e = p.locator(".entry", { hasText: "kein HTML" }); assert.equal(await e.locator(".fmt-h").innerText(), "Der Abend"); assert.equal(await e.locator(".fmt-li").count(), 2); assert.equal(await e.locator("strong").last().innerText(), "wichtiger"); assert.equal(await e.locator("em").innerText(), "leiser"); assert.equal(await e.locator("button.wlink").innerText(), "Prinz");
  const txt = await e.innerText(); assert.ok(!txt.includes("**") && !txt.includes("# Der")); assert.ok(txt.includes("<b>kein HTML</b>"), "HTML erscheint als Text"); assert.ok(txt.includes("2 * 3 * 4 bleibt"), "Rechenzeichen bleiben"); assert.equal(await e.locator("b, img").count(), 0);
  await nav(p, "Wiki"); await p.getByRole("button", { name: "Neue Seite" }).click(); await p.fill("#wp-title", "Formate"); await p.fill("#wp-body", "## Abschnitt\n- **Punkt** siehe [[Prinz]]"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Seite angelegt\./);
  assert.equal(await p.locator("article .fmt-h2").innerText(), "Abschnitt"); assert.equal(await p.locator("article .fmt-li strong").innerText(), "Punkt"); assert.equal(await p.locator("article button.wlink").innerText(), "Prinz"); return p;
});
T("U329", "Sessions", "Formatierung: Rückstrich hebt die Wirkung auf (\\* bleibt Sternchen, \\# am Zeilenanfang bleibt Raute, \\- keine Aufzählung, \\[[ kein Verweis, \\\\ ein Rückstrich); normale Formatierung daneben wirkt weiter", async () => {
  const p = await openApp("player", "sessions/1"); await p.getByRole("button", { name: "Neue Notiz" }).click();
  await p.fill("#note-body", "Wert \\*nicht kursiv\\* und *kursiv*\n\\# keine Überschrift\n\\- kein Punkt\nkein \\[[Prinz]] Link\nPfad C:\\\\Kiel"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Notiz angelegt\./); await p.waitForTimeout(300);
  const e = p.locator(".entry", { hasText: "kein Punkt" }); const txt = await e.innerText();
  assert.ok(txt.includes("Wert *nicht kursiv* und kursiv"), txt); assert.ok(txt.includes("# keine Überschrift")); assert.ok(txt.includes("- kein Punkt")); assert.ok(txt.includes("kein [[Prinz]] Link")); assert.ok(txt.includes("Pfad C:\\Kiel"));
  assert.equal(await e.locator("em").count(), 1); assert.equal(await e.locator(".fmt-h, .fmt-li, .wlink").count(), 0); return p;
});
T("U280", "Spielerkarte", "Handy: Detailfeld als Einblendung mit 'Schließen'; Liste aller Knoten wählt einen Knoten; Knoten von Spielercharakteren löscht nur der ST", async () => {
  const p = await openApp("player", "map", { viewport: PHONE, wait: 1500 }); assert.equal(await p.locator(".node-list .list button").count(), 3); await p.locator(".node-list summary").click(); await p.locator(".node-list .list button", { hasText: "Prinz Balthasar" }).click(); await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector(".map-panel")).position), "fixed"); assert.match(await p.locator(".map-panel").innerText(), /Prinz Balthasar/);
  assert.ok(await p.evaluate(() => { const r = document.querySelector(".map-panel").getBoundingClientRect(); return Math.abs(r.bottom - innerHeight) < 2 && r.height <= innerHeight * 0.6; }), "am unteren Rand, höchstens 60 % hoch");
  await p.getByRole("button", { name: "Schließen" }).click(); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector(".map-panel")).position), "static"); assert.match(await p.locator(".map-panel").textContent(), /antippen/);
  const d = await openApp("player", "map", { wait: 1500 }); await d.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await d.locator(".node-list summary").click(); await d.locator(".node-list .list button", { hasText: "Lukas" }).click(); await d.waitForTimeout(400);
  assert.equal(await d.evaluate(() => getComputedStyle(document.querySelector(".map-panel")).position), "static", "am Desktop bleibt das Feld neben der Karte"); assert.equal(await d.locator(".map-panel .confirm").count(), 0); assert.equal(await d.locator("[data-nodelete]").count(), 1);
  await d.locator(".node-list .list button", { hasText: "Prinz Balthasar" }).click(); await d.waitForTimeout(300); assert.equal(await d.locator(".map-panel .confirm").count(), 1, "andere Knoten bleiben löschbar"); await d.close();
  const s = await openApp("st", "map", { wait: 1500 }); await s.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await s.locator(".node-list summary").click(); await s.locator(".node-list .list button", { hasText: "Lukas" }).click(); await s.waitForTimeout(300); assert.equal(await s.locator(".map-panel .confirm").count(), 1, "ST löscht auch Spielercharaktere"); await s.close(); return p;
});
T("U281", "ST-Karte", "Farben folgen der Sekte und kommen aus den Tokens, in beiden Stilen; Legende und Knoten nutzen dieselbe Farbe", async () => {
  for (const scheme of ["light", "dark"]) {
    const p = await openApp("st", "st", { wait: 2500, scheme });
    const r = await p.evaluate(() => { const cy = document.querySelector(".map-canvas")._cyreg.cy, col = l => cy.nodes().filter(n => n.data("label") === l)[0].style("background-color"); const rgb = t => { const n = parseInt(getComputedStyle(document.documentElement).getPropertyValue(t).trim().slice(1), 16); return `rgb(${n >> 16},${(n >> 8) & 255},${n & 255})`; };
      return { cam: col("Balthasar"), anarch: col("Tamsin"), none: col("Lukas"), tCam: rgb("--slate"), tAnarch: rgb("--rust"), tNone: rgb("--grey"), dot: [...document.querySelectorAll(".shape-legend .dot")].map(d => getComputedStyle(d).backgroundColor.replace(/\s/g, "")) }; });
    const n = s => s.replace(/\s/g, ""); assert.equal(n(r.cam), n(r.tCam)); assert.equal(n(r.anarch), n(r.tAnarch)); assert.equal(n(r.none), n(r.tNone)); assert.ok(r.dot.includes(n(r.tCam))); assert.notEqual(r.cam, r.anarch); await p.close();
  }
  return null;
});
T("U282", "Storyteller", "Spielabend: eine Szene groß, 'Gespielt, weiter' setzt den Status und blättert, Coterie-Kästchen ändern den Bogen, eigene Notiz ist privat; Spieler haben keinen Zugriff", async () => {
  const p = await openApp("st", "start"); await p.evaluate(pushScenes); await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Spielabend").click(); await p.waitForTimeout(900);
  assert.equal(await hashOf(p), "#play/1"); assert.equal(await p.locator('#nav [aria-current="page"]').innerText(), "Storyteller"); assert.equal(await p.locator("[data-play-scene] h3").innerText(), "Audienz"); assert.match(await p.locator("[data-play-scene]").innerText(), /Szene 1 von 2/i); assert.match(await p.locator("[data-play-scene]").innerText(), /Der Brief/i);
  await p.getByRole("button", { name: /Gespielt, weiter/ }).click(); await p.waitForTimeout(300); assert.equal((await scn(p)).find(x => x.id === "sc1").status, "played"); assert.equal(await p.locator("[data-play-scene] h3").innerText(), "Hinterhalt");
  await p.getByRole("button", { name: "Übersprungen" }).click(); await p.waitForTimeout(300); assert.equal((await scn(p)).find(x => x.id === "sc2").status, "skipped"); await p.getByRole("button", { name: "Wieder offen" }).click(); await p.waitForTimeout(300); assert.equal((await scn(p)).find(x => x.id === "sc2").status, "open");
  const lukas = p.locator("[data-play-char]").first(); await lukas.locator('button[aria-label$="Hunger 4"]').click(); await p.waitForTimeout(500); assert.equal((await db(p, "characters"))[0].sheet.hunger, 4); await lukas.locator('button[aria-label$="Willpower Kästchen 1"]').click(); await p.waitForTimeout(500); assert.deepEqual((await db(p, "characters"))[0].sheet.wp, [1, 0]);
  await p.fill("#play-note", "Der Sheriff hat gelogen"); await p.locator("[data-play-note]").getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Notiz gespeichert\./); const n = (await db(p, "private_notes")).find(x => x.title === "Spielabend · Session 1"); assert.equal(n.body, "Der Sheriff hat gelogen"); assert.equal(n.owner_id, STID);
  const q = await openApp("player", "play"); assert.match(await q.locator("main .notice.bad").innerText(), /nur für den Storyteller/); await q.close(); return p;
});
T("U337", "Storyteller", "Spielabend: Nachtuhr dreht die Uhrzeit im Spiel (auch über Mitternacht), zeigt die Zeit bis Sonnenaufgang, warnt unter einer Stunde und merkt sich den Stand je Session", async () => {
  const p = await openApp("st", "start"); await p.evaluate(pushScenes); await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Spielabend").click(); await p.waitForTimeout(900);
  const c = p.locator("[data-play-clock]"); assert.equal(await c.locator("[data-clock-now]").getAttribute("data-clock-now"), "21:00"); assert.match(await c.locator("[data-clock-left]").innerText(), /noch 11 h 30 min bis Sonnenaufgang/i);
  await c.getByRole("button", { name: "+1 h" }).click(); await c.getByRole("button", { name: "+1 h" }).click(); await c.getByRole("button", { name: "+1 h" }).click(); await c.getByRole("button", { name: "+30 min" }).click();
  assert.equal(await c.locator("[data-clock-now]").getAttribute("data-clock-now"), "00:30", "über Mitternacht");
  await p.fill("#clock-now", "07:45"); await p.locator("#clock-now").dispatchEvent("change"); assert.match(await c.locator("[data-clock-left]").innerText(), /Sonnenaufgang in 45 min!/i); assert.equal(await c.locator(".badge.st").count(), 1);
  await c.getByRole("button", { name: "-10 min" }).click(); assert.equal(await c.locator("[data-clock-now]").getAttribute("data-clock-now"), "07:35");
  assert.deepEqual(JSON.parse(await p.evaluate(() => localStorage.getItem("kbn-clock:1"))), { now: "07:35", sunrise: "08:30" }); return p;
});
T("U338", "Storyteller", "Spielabend: Gegner im Kampf mit Health-Tracker (Name Pflicht), oberflächlich/schwer/heilen wie am Bogen, voller Tracker 'ausgeschaltet', bleibt je Session gespeichert, entfernen", async () => {
  const p = await openApp("st", "start"); await p.evaluate(pushScenes); await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Spielabend").click(); await p.waitForTimeout(900);
  const f = p.locator("[data-play-foes]"); await f.getByRole("button", { name: "Hinzufügen" }).click(); await waitToast(p, /Namen/);
  await p.fill("#foe-name", "Ghul"); await p.fill("#foe-hp", "2"); await f.getByRole("button", { name: "Hinzufügen" }).click();
  assert.equal(await f.locator("[data-foe-left]").innerText(), "2/2");
  await f.getByRole("button", { name: "Ghul: oberflächlicher Schaden" }).click(); await f.getByRole("button", { name: "Ghul: schwerer Schaden" }).click(); assert.equal(await f.locator("[data-foe-left]").getAttribute("data-foe-left"), "0");
  await f.getByRole("button", { name: "Ghul: oberflächlicher Schaden" }).click(); assert.match(await f.locator("[data-foe-left]").innerText(), /ausgeschaltet/i, "voller Tracker: oberflächlich wird schwer");
  assert.deepEqual(JSON.parse(await p.evaluate(() => localStorage.getItem("kbn-foes:1"))), [{ name: "Ghul", hp: 2, track: [2, 2] }]);
  await p.reload(); await p.waitForTimeout(1200); assert.equal(await p.locator("[data-play-foes] [data-foe]").count(), 1, "bleibt nach dem Neuladen");
  await p.locator("[data-play-foes]").getByRole("button", { name: "Ghul entfernen" }).click(); assert.equal(await p.evaluate(() => localStorage.getItem("kbn-foes:1")), null); return p;
});
T("U377", "Storyteller", "Spielabend: Initiative-Reihenfolge (V5 S. 300): Wert Composure + Awareness, Gleichstand SC vor SPC, Passen rückt ans Ende, Fertig, nächste Runde, Name Pflicht, bleibt je Session gespeichert", async () => {
  const p = await openApp("st", "start"); await p.evaluate(pushScenes); await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Spielabend").click(); await p.waitForTimeout(900);
  const b = p.locator("[data-play-init]"), order = async () => b.locator("[data-init]").evaluateAll(l => l.map(x => x.getAttribute("data-init")));
  const addE = async (n, c, a, sc, v) => { await p.fill("#init-name", n); await p.fill("#init-comp", String(c)); await p.fill("#init-aw", String(a)); await p.locator("#init-sc").setChecked(sc); await p.locator("#init-vamp").setChecked(v); await b.getByRole("button", { name: "Hinzufügen" }).click(); };
  await b.getByRole("button", { name: "Hinzufügen" }).click(); await waitToast(p, /Namen/);
  await addE("Ghul", 2, 2, false, false); await addE("Sheriff", 3, 3, false, true); await addE("Anna", 2, 2, true, true);
  assert.deepEqual(await order(), ["n:sheriff", "n:anna", "n:ghul"], "Wert 6 vor 4; bei Gleichstand SC vor SPC");
  assert.equal(await b.locator("[data-init='n:sheriff'] [data-init-value]").getAttribute("data-init-value"), "6"); assert.match(await b.locator("[aria-current=step]").innerText(), /Sheriff/);
  await b.getByRole("button", { name: "Sheriff: passt" }).click(); assert.deepEqual(await order(), ["n:anna", "n:ghul", "n:sheriff"], "Passer ans Ende");
  await b.getByRole("button", { name: "Anna: hat gehandelt" }).click(); assert.match(await b.locator("[aria-current=step]").innerText(), /Ghul/);
  await b.getByRole("button", { name: "Ghul: hat gehandelt" }).click(); await b.getByRole("button", { name: "Sheriff: hat gehandelt" }).click(); assert.equal(await b.locator("[aria-current=step]").count(), 0, "Runde durch");
  await b.getByRole("button", { name: "Nächste Runde" }).click(); assert.equal(await b.locator("[data-init-round]").getAttribute("data-init-round"), "2"); assert.deepEqual(await order(), ["n:sheriff", "n:anna", "n:ghul"]);
  await p.reload(); await p.waitForTimeout(1200); assert.equal(await p.locator("[data-play-init] [data-init]").count(), 3, "bleibt nach dem Neuladen");
  await p.locator("[data-play-init]").getByRole("button", { name: "Alles zurücksetzen" }).click(); assert.equal(await p.evaluate(() => localStorage.getItem("kbn-init:1")), null); return p;
});
T("U283", "Storyteller", "Fünf Reiter im Storyteller-Bereich; Fäden-Übersicht über alle Szenen mit 'offen' und 'erledigt'; Fäden stehen oben auf der Szenenkarte", async () => {
  const p = await openApp("st", "start"); await p.evaluate(pushScenes); await p.evaluate(() => { window.__db.scenes.push({ id: "sc3", session_number: null, position: 1, title: "Epilog", place: "", mood: "", goal: "", antagonist: "", outcomes: [], threads: ["Alte Schuld"], body: "", details: "", status: "played" }); });
  await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); assert.deepEqual(await p.locator("#st-subnav button:visible, .st-tabs button:visible").evaluateAll(l => l.map(b => b.title || b.textContent)), ["Beziehungskarte", "Szenen", "Spielabend", "Private Spielernotizen", "Gruppe"]);
  await stTab(p, "Szenen").click(); await p.waitForTimeout(600); await p.getByRole("button", { name: "Fäden", exact: true }).click(); await p.waitForTimeout(500); assert.equal(await hashOf(p), "#scenes/threads");
  const th = await p.locator("[data-thread]").evaluateAll(e => e.map(x => [x.dataset.thread, x.querySelector(".badge").textContent, x.querySelectorAll(".conn .c").length])); assert.deepEqual(th, [["Der Brief", "offen", 2], ["Die Ratten", "offen", 1], ["Alte Schuld", "erledigt", 1]]);
  await p.locator('[data-thread="Der Brief"] .linkbtn').first().click(); await p.waitForTimeout(600); assert.equal(await hashOf(p), "#sessions/1"); await p.locator('details[data-scene="sc2"] summary').click();
  assert.ok(await p.evaluate(() => { const b = document.querySelector('details[data-scene="sc2"] .stack'); return b.firstElementChild.hasAttribute("data-threads-top"); }), "Fäden sind das erste Element der Karte"); return p;
});
T("U327", "Storyteller", "Fäden: Schreibweisen (Groß/Klein, Anführungszeichen) sind ein Faden mit 'Auch geschrieben' und Vereinheitlichen; Tippfehler werden als ähnlich vorgeschlagen und nach Rückfrage zusammengeführt; Umbenennen ändert alle Szenen; neue Szene übernimmt vorhandene Schreibweise und bietet Fäden zum Anklicken", async () => {
  const p = await openApp("st", "start"); await p.evaluate(() => { const mk = (id, title, threads, n) => window.__db.scenes.push({ id, session_number: n, position: 1, title, place: "", mood: "", goal: "", antagonist: "", outcomes: [], threads, body: "", details: "", status: "open" });
    mk("t1", "Eins", ["Der Brief", "Die Ratten"], 1); mk("t2", "Zwei", ["der brief.", "Die Ratten"], 2); mk("t3", "Drei", ["Die Raten"], null); });
  await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Szenen").click(); await p.waitForTimeout(600);
  await p.getByRole("button", { name: "Fäden", exact: true }).click(); await p.waitForTimeout(600);
  assert.deepEqual(await p.locator("[data-thread]").evaluateAll(e => e.map(x => x.dataset.thread)), ["Der Brief", "Die Raten", "Die Ratten"]);
  assert.match(await p.locator('[data-thread="Der Brief"] [data-thread-variants]').innerText(), /„der brief\.“/);
  await p.locator('[data-thread="Der Brief"] [data-thread-variants] button').click(); await waitToast(p, /vereinheitlicht \(1 Szene geändert\)/);
  assert.deepEqual((await scn(p)).find(x => x.id === "t2").threads, ["Der Brief", "Die Ratten"]);
  await p.locator("[data-thread-similar] button").click(); await p.locator("dialog[data-ask] .btn.danger, dialog[data-ask] .btn.primary").first().click(); await waitToast(p, /Zusammengeführt/);
  assert.deepEqual((await scn(p)).find(x => x.id === "t3").threads, ["Die Ratten"]); assert.equal(await p.locator("[data-thread-similar]").count(), 0);
  await p.locator('[data-thread="Die Ratten"]').getByRole("button", { name: "Umbenennen" }).click(); await p.locator('[data-thread="Die Ratten"] [data-thread-rename] input').fill("Rattenplage");
  await p.locator('[data-thread="Die Ratten"] [data-thread-rename]').getByRole("button", { name: "Übernehmen" }).click(); await waitToast(p, /Umbenannt \(3 Szenen geändert\)/);
  assert.ok((await scn(p)).every(x => x.threads.includes("Rattenplage")));
  await p.getByRole("button", { name: "Vorrat", exact: true }).click(); await p.waitForTimeout(600); await p.getByRole("button", { name: "Neue Szene", exact: true }).click(); await p.waitForTimeout(400);
  await p.fill("#sc-title", "Vier"); await p.fill("#sc-thr", "DER BRIEF"); await p.locator("[data-thread-hints] button", { hasText: "Rattenplage" }).click(); await p.locator("[data-thread-hints] button", { hasText: "Der Brief" }).click();
  assert.equal(await p.inputValue("#sc-thr"), "DER BRIEF, Rattenplage", "vorhandener Faden wird nicht doppelt angehängt");
  await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Szene angelegt/); await p.waitForTimeout(300);
  assert.deepEqual((await scn(p)).find(x => x.title === "Vier").threads, ["Der Brief", "Rattenplage"]); return p;
});
T("U332", "Szenen-Tab", "Szene duplizieren: Kopie mit allen Feldern, Fäden und NPCs, Titel mit '(Kopie)', offen, hinten im selben Bereich", async () => {
  const p = await openApp("st", "start"); await p.evaluate(() => { window.__db.scenes.push({ id: "d1", session_number: null, position: 1, title: "Hafen", place: "Kai", mood: "Nebel", goal: "Ziel", antagonist: "Balthasar", outcomes: ["A"], threads: ["Der Brief"], body: "Ablauf", details: "Mehr", status: "played" });
    window.__db.scene_npcs.push({ id: "n1", scene_id: "d1", notion_id: "a1", name: "Balthasar", motivation: "prüft" }); });
  await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Szenen").click(); await p.waitForTimeout(700);
  await p.locator('[data-duplicate="d1"]').click(); await waitToast(p, /Kopie angelegt/); await p.waitForTimeout(300);
  const s = await scn(p); assert.equal(s.length, 2); const c = s.find(x => x.id !== "d1");
  assert.equal(c.title, "Hafen (Kopie)"); assert.equal(c.place, "Kai"); assert.deepEqual(c.threads, ["Der Brief"]); assert.deepEqual(c.outcomes, ["A"]); assert.equal(c.details, "Mehr"); assert.equal(c.session_number, null); assert.equal(c.position, 2); assert.notEqual(c.status, "played");
  const n = (await db(p, "scene_npcs")).filter(x => x.scene_id === c.id); assert.equal(n.length, 1); assert.equal(n[0].notion_id, "a1"); assert.equal(n[0].motivation, "prüft"); return p;
});
T("U333", "Storyteller", "Gruppe: XP-Übersicht je Charakter mit gesamt, ausgegeben, frei, letzten XP-Einträgen und Änderungen der letzten 14 Tage; Name öffnet den Bogen", async () => {
  const p = await openApp("st", "start"); await p.evaluate(() => { const c = window.__db.characters[0]; c.sheet = { ...c.sheet, xpTotal: 12, xpSpent: 15, xplog: [{ d: "2026-12-01", t: "Session 1", n: 12 }, { d: "2026-12-02", t: "Auspex 2", n: -15 }], history: [{ d: new Date().toISOString(), by: "x", ch: ["Auspex 1 → 2", "XP ausgegeben 0 → 15"] }, { d: "2020-01-01T00:00:00Z", by: "x", ch: ["alt"] }] }; });
  await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Gruppe").click(); await p.waitForTimeout(800);
  const row = p.locator("[data-xp-row]").first(); const cells = await row.locator("td").allInnerTexts();
  assert.match(cells[0], /Lukas/); assert.equal(cells[1], "Anna"); assert.deepEqual(cells.slice(2, 5), ["12", "15", "-3"]); assert.equal(cells[5], "-15 Auspex 2 · +12 Session 1"); assert.equal(cells[6], "2");
  assert.equal(await p.locator("[data-xp-row]").count(), 3); await row.locator(".linkbtn").click(); await p.waitForTimeout(400); assert.match(await hashOf(p), /^#chars\//); return p;
});
T("U339", "Dokumente", "Bild vor dem Hochladen drehen: Vorschau nur für JPEG/PNG/WEBP, 'Drehen' in 90-Grad-Schritten, hochgeladen wird das gedrehte Bild (Breite und Höhe getauscht), ohne Drehen die Originaldatei", async () => {
  const p = await openApp("player", "docs"); assert.equal(await p.locator("[data-up-preview]").isVisible(), false);
  const pick = (w, hh, name) => p.evaluate(async ([w, hh, name]) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; c.getContext("2d").fillRect(0, 0, w, hh);
    const b = await new Promise(r => c.toBlob(r, "image/png")); const dt = new DataTransfer(); dt.items.add(new File([b], name, { type: "image/png" }));
    const i = document.getElementById("up-file"); i.files = dt.files; i.dispatchEvent(new Event("change")); }, [w, hh, name]);
  await pick(40, 20, "quer.png"); assert.equal(await p.locator("[data-up-preview]").isVisible(), true);
  await p.locator("[data-rotate]").click(); assert.match(await p.locator("[data-rotate]").innerText(), /90°/);
  await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Hochgeladen/);
  const dims = await p.evaluate(async () => { const b = await createImageBitmap(window.__uploads[0].file); return [b.width, b.height, window.__uploads[0].file.name]; }); assert.deepEqual(dims, [20, 40, "quer.png"]);
  assert.equal(await p.locator("[data-up-preview]").isVisible(), false, "Vorschau nach dem Hochladen weg");
  await pick(40, 20, "gerade.png"); await p.getByRole("button", { name: "Hochladen" }).click(); await waitToast(p, /Hochgeladen/);
  assert.deepEqual(await p.evaluate(async () => { const b = await createImageBitmap(window.__uploads[1].file); return [b.width, b.height]; }), [40, 20]); return p;
});
T("U284", "ST-Karte", "'Mit Angaben …' überträgt einen NPC mit gewähltem Typ und gewählter Sekte auf die Spielerkarte, die Beschreibung nur auf Wunsch", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await p.locator(".node-list summary").click(); await p.locator(".node-list .list button", { hasText: "Balthasar" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Mit Angaben …" }).click();
  assert.deepEqual(await p.locator("dialog [data-reveal]").evaluateAll(e => e.map(x => [x.dataset.reveal, x.checked])), [["type", false], ["sect", false], ["description", false]]);
  await p.locator('[data-reveal="type"]').check(); await p.locator('[data-reveal="sect"]').check(); await p.getByRole("button", { name: "Übertragen" }).click(); await waitToast(p, /steht auf der Spielerkarte \(mit Typ, Sekte\)/);
  const n = (await db(p, "player_map_nodes")).find(x => x.label === "Balthasar"); assert.equal(n.type, "Kindred"); assert.equal(n.sect, "Camarilla"); assert.equal(n.description, "", "Beschreibung nicht angehakt"); assert.equal(await p.locator("dialog[open]").count(), 0);
  await p.getByRole("button", { name: "Mit Angaben …" }).click(); await p.locator('[data-reveal="description"]').check(); await p.getByRole("button", { name: "Übertragen" }).click(); await p.waitForTimeout(400);
  const all = (await db(p, "player_map_nodes")).filter(x => x.label === "Balthasar"); assert.equal(all.length, 1, "kein Duplikat"); assert.match(all[0].description, /Alt/); assert.equal(all[0].type, "Kindred", "nicht angehakte Angaben bleiben"); return p;
});
T("U330", "Charaktere", "Änderungen am Bogen: Steigerungen stehen mit Person und Zeit im Protokoll (zusammengefasst binnen 15 Minuten), Hunger nicht; XP vom ST erscheint ebenfalls", async () => {
  const p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400);
  assert.equal(await p.locator("[data-sheet-history]").getAttribute("data-sheet-history"), "0");
  await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.locator('button[aria-label="Dexterity: 2 Punkte"]').click(); await p.waitForTimeout(1100); await p.locator('button[aria-label="Dexterity: 3 Punkte"]').click(); await p.locator('button[aria-label="Hunger 4"]').click(); await p.waitForTimeout(1400);
  let h = (await db(p, "characters"))[0].sheet.history; assert.equal(h.length, 1); assert.deepEqual(h[0].ch, ["Dexterity 1 → 3"]); assert.equal(h[0].by, "22222222-2222-2222-2222-222222222222");
  await p.locator("[data-sheet-history] summary").click(); assert.match(await p.locator("[data-sheet-history]").innerText(), /Anna[\s\S]*Dexterity 1 → 3/);
  const s = await openApp("st", "chars"); await openMore(s); await s.getByRole("button", { name: "XP vergeben" }).click(); await s.fill("#xp-amount", "4"); await s.getByRole("button", { name: "Vergeben", exact: true }).click(); await s.waitForTimeout(500);
  h = (await db(s, "characters"))[0].sheet.history; assert.deepEqual(h[h.length - 1].ch, ["XP gesamt 0 → 4"]); await s.close(); return p;
});
T("U335", "Charaktere", "Bogen als Datei: herunterladen (kbn-sheet/1, ohne Protokoll und Porträt) und als neuen Stand laden (Rückfrage, Name bleibt, Änderung steht im Protokoll); falsche Datei gibt eine Meldung; fremde Bögen nur herunterladen", async () => {
  const p = await openApp("player", "chars", { init: `window.__dl = []; URL.createObjectURL = b => { window.__dl.push(b); return "blob:x"; }; URL.revokeObjectURL = () => {}; const oc = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) return; return oc.call(this); };` });
  await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400);
  await p.locator("[data-sheet-export]").click(); await p.waitForTimeout(200);
  const file = JSON.parse(await p.evaluate(() => window.__dl[0].text())); assert.equal(file.format, "kbn-sheet/1"); assert.match(file.name, /Lukas/); assert.equal(file.sheet.hunger, 2); assert.ok(!("history" in file.sheet));
  await p.locator("[data-sheet-import]").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") }); await waitToast(p, /keine Bogen-Datei/);
  file.name = "Vorlage"; file.sheet.attr.Wits = 4; file.sheet.hunger = 0;
  await p.locator("[data-sheet-import]").setInputFiles({ name: "v.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
  await p.locator("dialog[data-ask] .btn.danger").click(); await waitToast(p, /Bogen geladen/); await p.waitForTimeout(1400);
  const c = (await db(p, "characters"))[0]; assert.equal(c.sheet.attr.Wits, 4); assert.equal(c.sheet.hunger, 0); assert.match(c.name, /Lukas/, "Name bleibt"); assert.deepEqual(c.sheet.history[0].ch, ["Wits 1 → 4"]);
  await nav(p, "Charaktere"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400);
  assert.equal(await p.locator("[data-sheet-export]").count(), 1); assert.equal(await p.getByRole("button", { name: "Aus Datei laden" }).count(), 0); return p;
});
T("U336", "Charaktere", "Ziele am Bogen: hinzufügen (Pflichttext), abhaken mit Datum (erledigte unten, durchgestrichen), entfernen; offene Ziele erscheinen in der Übersicht unter 'Zur Erinnerung'", async () => {
  const p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  const g = p.locator('[data-sec="Ziele"]'); await g.getByRole("button", { name: "Hinzufügen" }).click(); await waitToast(p, /Bitte ein Ziel/);
  await p.fill("#goal-text", "Den Brief zurückholen"); await g.getByRole("button", { name: "Hinzufügen" }).click();
  await p.fill("#goal-text", "Prinz stürzen"); await p.selectOption("#goal-kind", "Ambition"); await g.getByRole("button", { name: "Hinzufügen" }).click();
  assert.equal(await g.getAttribute("data-goals"), "2");
  await g.getByRole("checkbox", { name: "Erledigt: Den Brief zurückholen" }).check(); await p.waitForTimeout(1400);
  const sh = (await db(p, "characters"))[0].sheet; assert.equal(sh.goals.length, 2); assert.equal(sh.goals[0].done, true); assert.match(sh.goals[0].d, /^\d{4}-\d{2}-\d{2}$/); assert.equal(sh.goals[1].kind, "Ambition");
  assert.deepEqual(await g.locator(".goal .goal-t").allInnerTexts(), ["Prinz stürzen", "Den Brief zurückholen"], "erledigte unten"); assert.equal(await g.locator(".goal.done").count(), 1);
  await nav(p, "Übersicht"); const r = await p.locator("[data-recap-char]").innerText(); assert.match(r, /Offene Ziele\s*Prinz stürzen/); assert.doesNotMatch(r, /Brief/);
  await nav(p, "Charaktere"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.locator('[data-sec="Ziele"]').getByRole("button", { name: "Ziel entfernen" }).first().click(); await p.waitForTimeout(1400); assert.equal((await db(p, "characters"))[0].sheet.goals.length, 1); return p;
});
T("U340", "Charaktere", "Würfeln: Disziplin als dritter Pool-Bestandteil (Attribut + Fertigkeit + Disziplin, Fertigkeit und Disziplin je optional)", async () => {
  const p = await openApp("player", "chars"); await p.evaluate(() => { const c = window.__db.characters[0]; c.sheet = { ...c.sheet, hunger: 1, attr: { ...c.sheet.attr, Charisma: 3 }, skills: { ...c.sheet.skills, Persuasion: { v: 2, spec: "" } }, disc: [{ name: "Presence", lvl: 2, powers: "" }] }; });
  await nav(p, "Übersicht"); await nav(p, "Charaktere"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(300);
  const dice = p.locator('[data-sec="Würfeln"]'), pool = () => dice.locator("[data-dice-pool]").innerText();
  await p.selectOption("#dice-attr", "Charisma"); await p.fill("#dice-mod", "0");
  assert.match(await pool(), /Pool 3 /, "nur Attribut");
  await p.selectOption("#dice-skill", "s:Persuasion"); assert.match(await pool(), /Pool 5 /, "Attribut + Fertigkeit");
  await p.selectOption("#dice-disc", "Presence"); assert.match(await pool(), /Pool 7 · davon 1 Hunger/, "Attribut + Fertigkeit + Disziplin");
  await p.selectOption("#dice-skill", ""); assert.match(await pool(), /Pool 5 /, "Attribut + Disziplin");
  await p.fill("#dice-mod", "1"); assert.match(await pool(), /Pool 6 /, "mit Modifikator");
  await dice.locator(".btn.primary").click(); assert.equal(await dice.locator(".die").count(), 6); return p;
});
T("U341", "Charaktere", "Würfelanimation: Vollbild-Overlay beim Würfeln, bleibt ohne Timer stehen und verschwindet erst bei erneutem Klick; dieser Klick löst auf der Maske darunter nichts aus; Ergebnis steht sofort im Bogen", async () => {
  const p = await openApp("player", "chars", { init: DIE_INIT, motion: true }); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(300);
  const dice = p.locator('[data-sec="Würfeln"]'); await dice.locator(".btn.primary").click();
  const cv = p.locator("[data-dice-anim]"); await cv.waitFor({ timeout: 3000 }); assert.equal(await cv.count(), 1);
  assert.equal(await cv.evaluate(el => getComputedStyle(el).pointerEvents), "auto"); assert.equal(await cv.getAttribute("aria-hidden"), "true");
  assert.ok(await dice.locator(".die").count() > 0, "Ergebnis steht sofort im Bogen"); assert.ok(await dice.locator("[data-dice-verdict]").innerText());
  const rolls = async () => (await db(p, "dice_rolls")).length, before = await rolls();
  await p.waitForTimeout(600); const b = await dice.locator(".btn.primary").boundingBox();
  await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(500); // Klick genau auf den Würfeln-Knopf unter dem Overlay
  await cv.waitFor({ state: "detached", timeout: 3000 }); assert.equal(await rolls(), before, "der Klick zum Schließen würfelt nicht neu");
  await dice.locator(".btn.primary").click(); await cv.waitFor({ timeout: 3000 }); assert.equal(await cv.count(), 1);
  await p.waitForTimeout(5000); assert.equal(await cv.count(), 1, "kein Timer: Overlay steht weiter"); await p.mouse.click(5, 5); await cv.waitFor({ state: "detached", timeout: 3000 }); return p;
});
T("U348", "Charaktere", "Würfelanimation: auf dem Touchgerät schließt ein Tipp das Overlay und löst darunter nichts aus (kein Neuwurf)", async () => {
  const p = await openApp("player", "chars", { init: DIE_INIT, motion: true, touch: true, viewport: { width: 412, height: 800 } }); await p.locator(".pc", { hasText: "Lukas" }).tap(); await p.waitForTimeout(300);
  const dice = p.locator('[data-sec="Würfeln"]'); await dice.locator(".btn.primary").tap();
  const cv = p.locator("[data-dice-anim]"); await cv.waitFor({ timeout: 3000 }); await p.waitForTimeout(600);
  const rolls = async () => (await db(p, "dice_rolls")).length, before = await rolls();
  const b = await dice.locator(".btn.primary").boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); // Tipp genau auf den Würfeln-Knopf unter dem Overlay
  await cv.waitFor({ state: "detached", timeout: 3000 }); await p.waitForTimeout(400); assert.equal(await rolls(), before, "der Tipp zum Schließen würfelt nicht neu"); assert.equal(await cv.count(), 0);
  await dice.locator(".btn.primary").tap(); await cv.waitFor({ timeout: 3000 }); return p;
});
T("U285", "Storyteller", "XP vergeben: Betrag kommt zu 'XP gesamt' der gewählten Charaktere und steht mit Grund im XP-Verlauf", async () => {
  const p = await openApp("st", "chars"); await p.evaluate(() => { window.__db.characters[1].owner_id = null; window.__db.characters[2].owner_id = null; }); await nav(p, "Übersicht"); await nav(p, "Charaktere"); await openMore(p); await p.getByRole("button", { name: "XP vergeben" }).click(); assert.deepEqual(await p.locator("[data-xp-char]").evaluateAll(e => e.map(x => x.checked)), [true, false, false], "vorgewählt sind Charaktere mit Spieler");
  await p.fill("#xp-amount", "0"); await p.getByRole("button", { name: "Vergeben", exact: true }).click(); await waitToast(p, /1 bis 99 XP/);
  await p.fill("#xp-amount", "2"); await p.fill("#xp-reason", "Session 1"); await p.locator("[data-xp-char]").nth(1).check(); await p.getByRole("button", { name: "Vergeben", exact: true }).click(); await waitToast(p, /2 XP an 2 Charaktere vergeben/);
  const c = await db(p, "characters"); assert.equal(c[0].sheet.xpTotal, 2); assert.equal(c[0].sheet.hunger, 2, "übriger Bogen unverändert"); assert.equal(c[0].sheet.xplog[0].t, "Session 1"); assert.equal(c[0].sheet.xplog[0].n, 2); assert.equal(c[1].sheet.xpTotal, 2); assert.ok(!c[2].sheet.xpTotal);
  const q = await openApp("player", "chars"); assert.equal(await q.getByRole("button", { name: "XP vergeben" }).count(), 0); await q.close(); return p;
});
T("U286", "Wiki", "Verlauf: früherer Stand lässt sich ansehen und wiederherstellen; ohne frühere Stände kein Verlauf", async () => {
  const p = await openApp("player", "wiki"); await p.locator(".wiki-grid .list button", { hasText: "Prinz" }).click(); await p.waitForTimeout(300); assert.equal(await p.locator("details.history").count(), 0);
  await p.evaluate(() => { const pg = window.__db.wiki_pages[0]; (window.__db.wiki_page_versions = window.__db.wiki_page_versions || []).push({ id: "v1", page_id: pg.id, title: "Prinz (alt)", body: "Alter Text über den Prinzen.", tags: ["alt"], saved_at: "2026-10-01T18:00:00.000Z", saved_by: "11111111-1111-1111-1111-111111111111" }); });
  await nav(p, "Dokumente"); await nav(p, "Wiki"); await p.locator(".wiki-grid .list button", { hasText: "Prinz" }).click(); await p.waitForTimeout(300); assert.match(await p.locator("details.history summary").innerText(), /Verlauf \(1\)/);
  await p.locator("details.history summary").click(); assert.match(await p.locator("[data-version]").innerText(), /Stand vom 01\.10\.2026.*Storyteller/s); await p.getByRole("button", { name: "Ansehen" }).click(); assert.match(await p.locator("[data-version] .panel").innerText(), /Alter Text über den Prinzen/);
  await p.getByRole("button", { name: "Wiederherstellen" }).first().click(); await p.locator("dialog[data-ask]").getByRole("button", { name: "Wiederherstellen" }).click(); await waitToast(p, /Wiederhergestellt\./);
  const pg = (await db(p, "wiki_pages"))[0]; assert.equal(pg.title, "Prinz (alt)"); assert.equal(pg.body, "Alter Text über den Prinzen."); assert.deepEqual(pg.tags, ["alt"]); assert.equal(await p.locator("article h2").innerText(), "Prinz (alt)"); return p;
});
T("U288", "Sessions", "Live: Notiz eines anderen erscheint ohne Neuladen; ist ein Editor offen, kommt nur ein Hinweis und der eigene Text bleibt; im Wiki ebenso", async () => {
  const add = () => { window.__db.session_notes.push({ id: "live1", session_number: 1, author_id: "11111111-1111-1111-1111-111111111111", body: "Nachtrag des ST", created_at: new Date().toISOString(), updated_at: new Date().toISOString() }); window.__rt.forEach(f => f()); };
  const p = await openApp("player", "sessions/1"); assert.equal(await p.locator(".entry").count(), 1); await p.evaluate(add); await p.waitForTimeout(900); assert.equal(await p.locator(".entry").count(), 2); assert.match(await p.locator(".sessions-list").innerText(), /Nachtrag des ST/);
  await p.locator(".entry button", { hasText: "Bearbeiten" }).click(); await p.fill("#note-body", "Ich tippe gerade"); await p.evaluate(() => { window.__db.session_notes.push({ id: "live2", session_number: 1, author_id: "11111111-1111-1111-1111-111111111111", body: "Zweiter Nachtrag", created_at: new Date().toISOString(), updated_at: new Date().toISOString() }); window.__rt.forEach(f => f()); }); await p.waitForTimeout(900);
  assert.equal(await p.locator(".live-hint").isVisible(), true); assert.equal(await p.inputValue("#note-body"), "Ich tippe gerade"); assert.ok(!(await p.locator(".sessions-list").innerText()).includes("Zweiter Nachtrag"));
  await p.locator(".live-hint button").click(); await p.waitForTimeout(400); assert.match(await p.locator(".sessions-list").innerText(), /Zweiter Nachtrag/); assert.equal(await p.locator(".live-hint").isVisible(), false);
  await nav(p, "Wiki"); await p.evaluate(() => { const c = window.__db.wiki_pages[0].category_id; window.__db.wiki_pages.push({ id: "wlive", category_id: c, title: "Neu von Johana", tags: [], body: "", created_by: "x", updated_by: "x", created_at: new Date().toISOString(), updated_at: new Date().toISOString() }); window.__rt.forEach(f => f()); }); await p.waitForTimeout(900);
  assert.equal(await p.locator(".wiki-grid .list button", { hasText: "Neu von Johana" }).count(), 1); return p;
});
T("U289", "Storyteller", "Sicherung lädt alle Tabellen als JSON; Zeitleiste lässt sich umdrehen und merkt sich die Wahl; 'Zusammenfassung fehlt' sieht nur der ST", async () => {
  const p = await openApp("st", "st/group"); await p.evaluate(() => { window.__blobs = []; const orig = URL.createObjectURL; URL.createObjectURL = b => { window.__blobs.push(b); return orig.call(URL, b); }; });
  await p.getByRole("button", { name: "Sicherung herunterladen" }).click(); await waitToast(p, /Sicherung heruntergeladen \(\d+ Einträge\)/);
  const bk = JSON.parse(await p.evaluate(() => window.__blobs[0].text())); assert.equal(bk.format, "kbn-backup/1"); assert.deepEqual(bk.missing, []); for (const t of ["profiles", "characters", "sessions", "session_notes", "private_notes", "wiki_pages", "player_map_nodes", "scenes", "chronicles"]) assert.ok(Array.isArray(bk.tables[t]), t); assert.equal(bk.tables.private_notes[0].title, "Verdacht");
  await p.evaluate(() => { window.__db.sessions.push({ number: 2, title: "Zwei", play_date: "2026-10-08" }); window.__db.session_info.push({ session_number: 2, chronicle_id: window.__db.chronicles[0].id, chapter_id: window.__db.chapters[0].id, ingame_date: "", summary: "" }); });
  await nav(p, "Chroniken"); await p.getByRole("button", { name: "Zeitleiste öffnen" }).click(); await p.waitForTimeout(500); const order = () => p.locator("[data-chapter] [data-session]").evaluateAll(e => e.map(x => x.dataset.session));
  assert.deepEqual(await order(), ["2", "1"]); await p.getByRole("button", { name: "Von Anfang an" }).click(); assert.deepEqual(await order(), ["1", "2"]); assert.equal(await p.evaluate(() => localStorage.getItem("kbn-timeline")), "asc");
  await nav(p, "Sessions"); assert.deepEqual(await p.locator(".car-card").evaluateAll(e => e.map(x => !!x.querySelector("[data-nosummary]"))), [false, true], "Karten von alt nach neu");
  const q = await openApp("player", "start"); await q.evaluate(() => window.__db.sessions.push({ number: 2, title: "Zwei", play_date: "2026-10-08" })); await nav(q, "Sessions"); assert.equal(await q.locator("[data-nosummary]").count(), 0); await q.close(); return p;
});
T("U290", "Szenenkarten", "Reihenfolge per Ziehen am Griff; Entwurf einer Szene sichert auch die NPC-Zeilen", async () => {
  const p = await openApp("st", "start"); await p.evaluate(pushScenes); await nav(p, "Sessions"); await sesOpen(p); await p.waitForTimeout(400); assert.equal(await p.locator(".grip").count(), 2);
  await p.locator('details[data-scene="sc2"] .grip').dragTo(p.locator('details[data-scene="sc1"] summary')); await p.waitForTimeout(700); assert.deepEqual((await scn(p)).sort((a, b) => a.position - b.position).map(x => x.id), ["sc2", "sc1"]);
  await p.getByRole("button", { name: "Neue Szene" }).click(); await p.fill("#sc-title", "Entwurfsszene"); await p.getByRole("button", { name: "NPC hinzufügen" }).click(); await p.locator('input[aria-label="NPC-Name"]').fill("Tamsin"); await p.locator('input[aria-label="Motivation"]').fill("will fliehen");
  await nav(p, "Wiki"); await waitToast(p, /als Entwurf gesichert/); await nav(p, "Sessions"); await sesOpen(p); await p.getByRole("button", { name: "Neue Szene" }).click(); await p.waitForTimeout(300);
  assert.equal(await p.inputValue("#sc-title"), "Entwurfsszene"); assert.equal(await p.locator('input[aria-label="NPC-Name"]').inputValue(), "Tamsin"); assert.equal(await p.locator('input[aria-label="Motivation"]').inputValue(), "will fliehen"); assert.equal(await p.locator(".draft-notice").count(), 1);
  await p.locator(".session-item .panel.stack").getByRole("button", { name: "Abbrechen" }).click(); assert.equal(await draftKeys(p), 0); return p;
});

// =====================================================================
// X · Version 1.16: Abschnitte einer Session aufklappbar, Sprung an den Anfang
// =====================================================================
T("U291", "Sessions", "Abschnitte einer Session sind anfangs zugeklappt und zeigen Autor, Datum und den Textanfang; aufklappen zeigt Text und 'Bearbeiten'; der Zustand übersteht das Speichern", async () => {
  const p = await openApp("player", "start", { entries: true }); await p.evaluate(() => window.__db.session_notes.push({ id: "st-note", session_number: 1, author_id: "11111111-1111-1111-1111-111111111111", body: "# Rückblick\nDer Prinz schweigt.", created_at: new Date().toISOString(), updated_at: new Date().toISOString() }));
  await nav(p, "Sessions"); await sesOpen(p); const own = p.locator("details.entry").first(), other = p.locator('details.entry[data-note="st-note"]');
  assert.deepEqual(await p.locator("details.entry").evaluateAll(e => e.map(x => x.open)), [false, false], "beide zu"); assert.match(await own.locator("summary").innerText(), /Feller[\s\S]*Anna · \d\d\.\d\d\.\d{4}[\s\S]*Wir trafen Prinz\./); assert.equal(await own.locator(".entry-body").isVisible(), false);
  assert.match(await other.locator(".entry-preview").innerText(), /^Rückblick$/, "Vorschau ohne Formatzeichen"); assert.equal(await p.getByRole("button", { name: "Bearbeiten" }).isVisible(), false);
  await own.locator("summary").click(); assert.equal(await own.locator(".entry-body").isVisible(), true); assert.equal(await own.locator(".entry-preview").isVisible(), false); assert.equal(await other.evaluate(d => d.open), false, "der andere Abschnitt bleibt zu");
  await own.getByRole("button", { name: "Bearbeiten" }).click(); await p.fill("#note-body", "Neu gefasst"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert\./);
  assert.deepEqual(await p.locator("details.entry").evaluateAll(e => e.map(x => x.open)), [true, false], "bearbeiteter Abschnitt bleibt offen"); assert.match(await p.locator("details.entry").first().locator(".entry-body").innerText(), /Neu gefasst/);
  await p.locator("details.entry").first().locator("summary").click(); assert.equal(await p.locator("details.entry").first().evaluate(d => d.open), false); assert.equal(await other.getByRole("button", { name: "Bearbeiten" }).count(), 0, "fremder Abschnitt ohne Bearbeiten");
  await p.getByRole("button", { name: "Nur meine" }).click(); assert.equal(await p.locator("details.entry").count(), 1); assert.equal(await p.locator("details.entry").evaluate(d => d.open), false); assert.match(await p.locator("details.entry summary").innerText(), /Session 1/); return p;
});
T("U292", "Handy 390 px", "Session wechseln springt an ihren Anfang: auch aus der Mitte einer langen Session führt der Pfeil in der Leiste zum Anfang der nächsten", async () => {
  const p = await openApp("player", "start", { viewport: PHONE, entries: true });
  await p.evaluate(() => { const long = "Zeile\n".repeat(120); for (let n = 2; n <= 6; n++) { window.__db.sessions.push({ number: n, title: "Abend " + n, play_date: "2026-10-0" + n }); window.__db.session_notes.push({ id: "n" + n, session_number: n, author_id: "22222222-2222-2222-2222-222222222222", body: long, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }); } });
  await nav(p, "Sessions"); await sesOpen(p); await p.locator("details.entry summary").first().click(); await p.waitForTimeout(200); await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(300);
  await p.locator('[data-ses-bar] [data-pager-prev]').click(); await p.waitForTimeout(700);
  const r = await p.evaluate(() => { const si = document.querySelector(".session-item"), b = si.getBoundingClientRect(); return { top: Math.round(b.top), vh: innerHeight, n: si.dataset.session }; });
  assert.equal(r.n, "5"); assert.ok(r.top >= 0 && r.top < r.vh / 2, "Anfang der Session ist im oberen Teil des Fensters, Abstand " + r.top); assert.equal(await hashOf(p), "#sessions/5"); return p;
});
T("U293", "ST-Karte", "Symbolstil umschaltbar (Holzschnitt, Sigil, Spritzer, Würfel): Knotenbild, Legende und Auswahl wechseln, die Wahl bleibt nach dem Neuladen", async () => {
  const p = await openApp("st", "st", { wait: 2500 });
  await openMore(p); const sel = p.locator("#map-symstyle"); assert.deepEqual(await sel.locator("option").allInnerTexts(), ["Holzschnitt", "Sigil", "Spritzer", "Würfel"]); assert.equal(await sel.inputValue(), "spritzer", "Standard ist Spritzer");
  const img = () => cyEval(p, cy => cy.nodes().filter(n => n.data("label") === "Balthasar")[0].style("background-image"));
  const seen = new Set([await img()]); const legend = [await p.locator(".shape-legend .glyph").first().getAttribute("style")];
  for (const id of ["holzschnitt", "sigil", "wuerfel"]) { await sel.selectOption(id); await p.waitForTimeout(300); seen.add(await img()); legend.push(await p.locator(".shape-legend .glyph").first().getAttribute("style")); }
  assert.equal(seen.size, 4, "vier verschiedene Knotenbilder"); assert.equal(new Set(legend).size, 4, "Legende wechselt mit");
  assert.ok((await seen.values().next().value).includes("polygon") || [...seen].every(x => /svg\+xml/.test(x)), "Knotenbild ist ein SVG");
  assert.equal(await p.evaluate(() => localStorage.getItem("kbn_symstyle")), "wuerfel");
  await p.reload(); await p.waitForTimeout(2500); await openMore(p); assert.equal(await p.locator("#map-symstyle").inputValue(), "wuerfel", "Wahl bleibt nach dem Neuladen"); return p;
});

// =====================================================================
// Y · Version 1.24: Charakter-Creator, Einreichen, Freischalten, Ein- und Ausblenden
// =====================================================================
const dotBtn = (p, label, n) => p.locator(`button[aria-label="${label}: ${n} Punkte"]`).click();
const next = p => p.locator("[data-next]").click();
const stepNo = p => p.locator("[data-step]").getAttribute("data-step");
// Füllt den Creator mit einem regelkonformen Neonaten (Tremere, Alleycat). Beginnt bei Schritt 1.
async function fillCreator(p, o = {}) {
  await p.fill("#cr-name", o.name || "Test Tremere"); await p.fill("#cr-concept", "Gerichtsmedizinerin"); await next(p);
  await p.locator('.clans [data-v="Tremere"]').click(); await p.fill("#cr-sire", "Prinz Balthasar"); await p.selectOption("#cr-sect", "Camarilla"); await next(p);
  const att = { Strength: 4, Dexterity: 3, Stamina: 3, Charisma: 3, Manipulation: 2, Composure: 2, Intelligence: 2, Wits: 2, Resolve: 1 };
  for (const [a, v] of Object.entries(att)) await dotBtn(p, a, v);
  await next(p);
  const sk = { Medicine: 3, Science: 3, Occult: 3, Academics: 2, Insight: 2, Investigation: 2, Awareness: 2, Stealth: 2, Persuasion: 1, Streetwise: 1, Brawl: 1, Finance: 1, Larceny: 1, Politics: 1, Technology: 1 };
  for (const [k, v] of Object.entries(sk)) await dotBtn(p, k, v);
  await p.fill("#cr-spec-Science", "Forensics"); await p.fill("#cr-spec-Academics", "History"); await p.fill("#cr-spec-Medicine", "Pathology"); await next(p);
  await p.selectOption("#cr-disc0", "Blood Sorcery"); await p.selectOption("#cr-disc1", "Auspex");
  await p.selectOption("#cr-pw-BloodSorcery1", "Corrosive Vitae"); await p.selectOption("#cr-pw-BloodSorcery2", "Extinguish Vitae"); await p.selectOption("#cr-pw-Auspex1", "Heightened Senses"); await p.fill("#cr-ritual", "Blood Walk"); await next(p);
  await p.locator('[data-v="alleycat"]').click(); await p.locator('#lbl-cr-pspec + div [data-v="1"]').click(); await p.locator('#lbl-cr-pdisc + div [data-v="Celerity"]').click(); await p.selectOption("#cr-pw-Celerity1", "Cat's Grace"); await next(p);
  await p.fill("#cr-cv0", "Töte nie Unschuldige"); await p.fill("#cr-ts0", "Schwester Marie"); await p.fill("#cr-ambition", "Hausvorstand werden"); await p.fill("#cr-desire", "Das Archiv öffnen"); await next(p);
  for (const [k, n, d] of [["Hintergrund", "Resources", 3], ["Hintergrund", "Haven", 2], ["Vorteil", "Linguistics", 2], ["Nachteil", "Enemy", 2]]) {
    await p.selectOption("#cr-advkind", k); await p.selectOption("#cr-advname", n); await p.selectOption("#cr-advdots", String(d)); await p.locator("[data-add-adv]").click();
  }
  await next(p);
}
T("U294", "Creator", "Spieler legt einen Entwurf an, geht durch alle neun Schritte, die Prüfung wird grün, Einreichen setzt den Status; die Liste der anderen zeigt ihn nicht", async () => {
  const p = await openApp("player", "chars");
  assert.equal(await p.locator("[data-create]").innerText(), "Charakter erstellen"); await p.locator("[data-create]").click(); await p.waitForTimeout(500);
  assert.match(await hashOf(p), /^#create\//); const rows = await db(p, "characters"), d = rows[rows.length - 1];
  assert.equal(d.status, "draft"); assert.equal(d.owner_id, "22222222-2222-2222-2222-222222222222"); assert.equal(d.name, "Neuer Charakter");
  assert.deepEqual(await p.locator(".creator-nav .chip").allInnerTexts().then(a => a.map(x => x.replace(/^\S+\s/, ""))), ["Konzept", "Clan & Alter", "Attribute", "Fertigkeiten", "Disziplinen", "Jagd", "Überzeugungen", "Vorteile", "Prüfen"]);
  assert.match(await p.locator("[data-step-problems]").innerText(), /fehlt ein Name/, "offene Punkte im Schritt sichtbar");
  await fillCreator(p);
  assert.equal(await stepNo(p), "8"); assert.equal(await p.locator('[data-check="ok"]').count(), 1, await p.locator("main").innerText());
  await p.waitForTimeout(900); const saved = (await db(p, "characters")).find(c => c.id === d.id);
  assert.equal(saved.name, "Test Tremere"); assert.equal(saved.clan, "Tremere"); assert.equal(saved.sheet.attr.Strength, 4); assert.equal(saved.sheet.humanity, 6, "Alleycat −1"); assert.equal(saved.sheet.generation, "12. Generation");
  assert.equal(saved.sheet.skills.Brawl.spec, "Grappling"); assert.ok(saved.sheet.merits.some(m => m.name === "Contacts (Kriminelle)" && m.dots === 3));
  await p.locator("[data-submit]").click(); await p.locator("dialog[data-ask] .btn.danger").click(); await p.waitForTimeout(600);
  const after = (await db(p, "characters")).find(c => c.id === d.id); assert.equal(after.status, "submitted");
  assert.match(await hashOf(p), new RegExp("^#chars/" + d.id)); assert.match(await p.locator("[data-review]").innerText(), /Wartet auf die Freischaltung/); assert.equal(await p.locator("[data-withdraw]").count(), 1);
  assert.equal(await p.locator("#f-name").isDisabled(), true, "eingereichter Bogen ist gesperrt"); return p;
});
T("U295", "Creator", "Unvollständiger Entwurf: Fehler je Schritt, Einreichen gesperrt, Schrittleiste springt, Zurück/Weiter, Speichern und schließen", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400);
  await p.locator('[data-step-btn="8"]').click(); assert.equal(await p.locator("[data-submit]").isDisabled(), true); assert.equal(await p.locator('[data-check="err"]').count(), 1);
  const errTexts = await p.locator(".check-list li").allInnerTexts(); assert.ok(errTexts.some(t => /Attribute: 1 × 4/.test(t)), errTexts.join("|")); assert.ok(errTexts.some(t => /Clan/.test(t)));
  await p.locator(".check-list li .linkbtn", { hasText: "Schritt 3" }).first().click(); assert.equal(await stepNo(p), "2");
  assert.equal(await p.locator("[data-prev]").isEnabled(), true); await p.locator("[data-prev]").click(); assert.equal(await stepNo(p), "1");
  await p.locator('[data-step-btn="0"]').click(); assert.equal(await p.locator("[data-prev]").isDisabled(), true);
  await p.fill("#cr-name", "Entwurf Eins"); await p.locator("[data-save-close]").click(); await p.waitForTimeout(500);
  assert.equal(await hashOf(p), "#chars"); assert.match(await p.locator('[data-section="mine"]').innerText(), /Entwurf Eins[\s\S]*Entwurf[\s\S]*Weiter bearbeiten/i);
  assert.equal((await db(p, "characters")).find(c => c.name === "Entwurf Eins").status, "draft"); return p;
});
T("U296", "Creator", "Attribute und Fertigkeiten: Zähler zeigen Soll und Ist, Fertigkeiten ohne Punkt haben kein Spezialisierungsfeld, Verteilung wechselt", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400); await p.locator('[data-step-btn="2"]').click();
  assert.match(await p.locator("[data-counter]").innerText(), /•••• × 1 : 0[\s\S]*••• × 3 : 0[\s\S]*•• × 4 : 0[\s\S]*• × 1 : 9/, "alle Attribute starten bei 1");
  await dotBtn(p, "Strength", 4); assert.equal(await p.locator('[data-counter] [data-pts="4"]').getAttribute("class"), "chip done");
  await dotBtn(p, "Dexterity", 4); assert.equal(await p.locator('[data-counter] [data-pts="4"]').getAttribute("class"), "chip done", "zweites 4 wird seit 1.80.0 blockiert");
  await p.locator('[data-step-btn="3"]').click(); assert.equal(await p.locator("#cr-spec-Science").isDisabled(), true); await dotBtn(p, "Science", 2); assert.equal(await p.locator("#cr-spec-Science").isDisabled(), false);
  await p.locator('[data-v="specialist"]').click(); assert.match(await p.locator("[data-counter]").innerText(), /•••• × 1[\s\S]*••• × 3[\s\S]*•• × 3[\s\S]*• × 3/); return p;
});
T("U297", "Creator", "Clan-Auswahl zeigt Disziplinen, Bane und Compulsion; Thin-Blood setzt Generation 14 und streicht Disziplinen und Jäger-Typ", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400); await p.locator('[data-step-btn="1"]').click();
  await p.locator('.clans [data-v="Ventrue"]').click(); const t = await p.locator(".notice").first().innerText(); assert.match(t, /Dominate, Fortitude, Presence/); assert.match(t, /Bane: Rarefied Tastes/); assert.match(t, /Compulsion: Arrogance/);
  await p.locator('.clans [data-v="Thin-Blood"]').click(); assert.equal(await p.locator("#cr-gen").inputValue(), "14"); assert.deepEqual(await p.locator("#cr-gen option").evaluateAll(o => o.map(x => x.value)), ["14", "15", "16"]);
  await p.locator('[data-step-btn="4"]').click(); assert.match(await p.locator("main").innerText(), /Thin-Bloods haben keine eigenen Disziplinen/);
  await p.locator('[data-step-btn="5"]').click(); assert.match(await p.locator("main").innerText(), /wählen keinen Jäger-Typ/);
  await p.locator('[data-step-btn="7"]').click(); await p.locator('[data-tb="Lifelike"]').click(); await p.locator('[data-tb="Baby Teeth"]').click();
  assert.equal(await p.locator('[data-tb="Lifelike"]').getAttribute("aria-pressed"), "true"); assert.doesNotMatch(await p.locator("[data-step-problems]").innerText().catch(() => ""), /Thin-Blood-Nachteil/); return p;
});
T("U298", "Creator", "Jäger-Typ: Ventrue kann Bagger nicht wählen, Disziplin wählt der Spieler, Osiris verteilt Punkte, Wirkung steht im Hinweis", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400); await p.locator('[data-step-btn="1"]').click(); await p.locator('.clans [data-v="Ventrue"]').click();
  await p.locator('[data-step-btn="5"]').click(); assert.equal(await p.locator('#lbl-cr-pred + div [data-v="bagger"]').isDisabled(), true); assert.equal(await p.locator('#lbl-cr-pred + div [data-v="farmer"]').isDisabled(), true);
  await p.locator('[data-v="osiris"]').click(); assert.equal(await p.locator('#lbl-cr-pdisc + div [data-v="Blood Sorcery"]').isDisabled(), true, "Blood Sorcery nur für Tremere");
  await p.selectOption("#cr-psplit0", "2"); assert.match(await p.locator("[data-pred-effects]").innerText(), /Fame ••.*Herd •.*Enemy •/);
  await p.locator('[data-v="alleycat"]').click(); assert.match(await p.locator("[data-pred-effects]").innerText(), /-1 Humanity.*Contacts \(Kriminelle\) •••/); return p;
});
T("U299", "Creator", "Vorteile: Budget 7 und 2 wird gezählt, Überschreiten ist ein Fehler, eigene Einträge sind möglich, der Jäger-Typ zählt nicht mit", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400); await p.locator('[data-step-btn="7"]').click();
  assert.match(await p.locator("[data-budget]").innerText(), /0 \/ 7[\s\S]*0 \/ 2/);
  await p.selectOption("#cr-advname", "Resources"); await p.selectOption("#cr-advdots", "5"); await p.locator("[data-add-adv]").click(); await p.selectOption("#cr-advname", "Contacts"); await p.selectOption("#cr-advdots", "3"); await p.locator("[data-add-adv]").click();
  assert.match(await p.locator("[data-budget]").innerText(), /5 \/ 7/, "Überschreiten wird seit 1.80.0 blockiert"); assert.equal(await p.locator("[data-adv]").count(), 1);
  await p.locator("details.panel summary").click(); await p.fill("#cr-cadvname", "Loresheet: Die Schule"); await p.selectOption("#cr-cadvkind", "Vorteil"); await p.selectOption("#cr-cadvdots", "2"); await p.locator("[data-add-custom]").click();
  assert.match(await p.locator("[data-budget]").innerText(), /7 \/ 7/); assert.equal(await p.locator("[data-adv]").count(), 2); return p;
});
T("U300", "Creator", "Nach Zurückgeben mit Rückmeldung zeigt der Creator die Rückmeldung; die Eingaben bleiben, erneutes Einreichen klappt", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400); await fillCreator(p); await p.waitForTimeout(800);
  await p.locator("[data-submit]").click(); await p.locator("dialog[data-ask] .btn.danger").click(); await p.waitForTimeout(500); await p.locator("[data-withdraw]").click(); await p.waitForTimeout(500);
  assert.match(await hashOf(p), /^#create\//); const id = (await hashOf(p)).split("/")[1];
  await p.evaluate(i => { const c = window.__db.characters.find(x => x.id === i); c.st_feedback = "Bitte die Ambition konkreter fassen."; }, id); await nav(p, "Charaktere"); await p.locator(`[data-pending="${id}"]`).click(); await p.waitForTimeout(600);
  assert.match(await p.locator('[data-feedback]').first().innerText(), /Bitte die Ambition konkreter fassen/); await p.locator('[data-step-btn="6"]').click(); assert.equal(await p.locator("#cr-ambition").inputValue(), "Hausvorstand werden");
  return p;
});
T("U320", "Charaktere", "Eigenen Entwurf löschen: Knopf in der Liste und in jedem Creator-Schritt, Rückfrage, Abbrechen behält ihn, Löschen entfernt ihn; eingereichte Charaktere haben keinen Löschknopf", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(500);
  const id = (await hashOf(p)).split("/")[1]; assert.equal(await p.locator("[data-discard]").count(), 1, "Löschknopf schon im ersten Schritt");
  await p.locator("[data-discard]").click(); await p.locator("dialog[data-ask] .btn:not(.danger)").click(); await p.waitForTimeout(300);
  assert.equal((await db(p, "characters")).some(c => c.id === id), true, "Abbrechen behält den Entwurf"); assert.match(await hashOf(p), /^#create\//);
  await p.locator("[data-save-close]").click(); await p.waitForTimeout(500); assert.equal(await hashOf(p), "#chars");
  await p.evaluate(() => { window.__db.characters.push({ id: "sub-9", owner_id: window.__db.characters.find(c => c.status === "draft").owner_id, name: "Wartende Wanda", clan: "Brujah", sheet: {}, sort: 100, updated_at: new Date().toISOString(), status: "submitted", visible: true, st_feedback: "", creation: {} }); });
  await nav(p, "Charaktere"); assert.equal(await p.locator(`[data-delete-draft="${id}"]`).count(), 1); assert.equal(await p.locator('[data-delete-draft="sub-9"]').count(), 0, "eingereicht: kein Löschknopf");
  await p.locator(`[data-delete-draft="${id}"]`).click(); await p.locator("dialog[data-ask] .btn.danger").click(); await waitToast(p, /Entwurf gelöscht/);
  assert.equal((await db(p, "characters")).some(c => c.id === id), false); assert.equal(await p.locator(`[data-pending="${id}"]`).count(), 0); assert.equal(await p.locator('[data-pending="sub-9"]').count(), 1);
  await p.locator("[data-create]").click(); await p.waitForTimeout(500); const id2 = (await hashOf(p)).split("/")[1];
  await p.locator("[data-discard]").click(); await p.locator("dialog[data-ask] .btn.danger").click(); await waitToast(p, /Entwurf gelöscht/); await p.waitForTimeout(300);
  assert.equal(await hashOf(p), "#chars"); assert.equal((await db(p, "characters")).some(c => c.id === id2), false); return p;
});
T("U301", "Charaktere", "Storyteller sieht eingereichte Charaktere in eigener Gruppe, prüft mit Regelergebnis und gibt frei: dann steht er in der Liste", async () => {
  const p = await openApp("st", "chars");
  const sheet = await p.evaluate(() => { window.__db.characters.push({ id: "sub-1", owner_id: "22222222-2222-2222-2222-222222222222", name: "Eingereichte Eva", clan: "Brujah", sheet: {}, sort: 100, updated_at: new Date().toISOString(), status: "submitted", visible: true, st_feedback: "", submitted_at: new Date().toISOString(), creation: {} }); return 1; });
  await nav(p, "Charaktere"); assert.match(await p.locator('[data-section="review"]').innerText(), /Zur Prüfung eingereicht\s*1[\s\S]*Eingereichte Eva[\s\S]*Prüfen/);
  assert.equal(await p.locator('[data-section="review"]').count(), 1); assert.doesNotMatch(await p.locator(".cards").last().innerText(), /Eingereichte Eva/, "noch nicht in der Liste");
  await p.locator('[data-pending="sub-1"]').click(); await p.waitForTimeout(500); const box = p.locator("[data-review]"); assert.match(await box.innerText(), /Freischaltung von „Eingereichte Eva“[\s\S]*Anna/); assert.match(await box.innerText(), /nicht aus dem Creator/);
  await p.locator("[data-return]").click(); await waitToast(p, /Rückmeldung schreiben/); assert.equal((await db(p, "characters")).find(c => c.id === "sub-1").status, "submitted");
  await p.locator("[data-approve]").click(); await p.waitForTimeout(600); const c = (await db(p, "characters")).find(x => x.id === "sub-1"); assert.equal(c.status, "approved"); assert.equal(c.visible, true);
  assert.equal(await hashOf(p), "#chars"); assert.match(await p.locator(".cards").last().innerText(), /Eingereichte Eva/); assert.equal(await p.locator('[data-section="review"]').count(), 0); return p;
});
T("U302", "Charaktere", "Storyteller gibt zurück: Status wird Entwurf, Rückmeldung steht im Datensatz; Entwürfe anderer erscheinen dem Storyteller nicht", async () => {
  const p = await openApp("st", "chars");
  await p.evaluate(() => { const base = { owner_id: "22222222-2222-2222-2222-222222222222", clan: "Brujah", sheet: {}, sort: 100, updated_at: new Date().toISOString(), visible: true, st_feedback: "", creation: {} };
    window.__db.characters.push({ ...base, id: "sub-2", name: "Zweite Zora", status: "submitted" }, { ...base, id: "dr-1", name: "Heimlicher Hans", status: "draft" }); });
  await nav(p, "Charaktere"); assert.equal(await p.locator('[data-pending="dr-1"]').count(), 0, "fremder Entwurf unsichtbar"); assert.equal(await p.locator('[data-pending="sub-2"]').count(), 1);
  await p.locator('[data-pending="sub-2"]').click(); await p.waitForTimeout(400); await p.fill("#review-feedback", "Bitte Touchstone ergänzen."); await p.locator("[data-return]").click(); await p.waitForTimeout(600);
  const c = (await db(p, "characters")).find(x => x.id === "sub-2"); assert.equal(c.status, "draft"); assert.equal(c.st_feedback, "Bitte Touchstone ergänzen."); return p;
});
T("U303", "Charaktere", "Sichtbarkeit steht bei Storyteller, Gruppe neben dem zugeordneten Charakter (nicht mehr auf den Karten); ausgeblendete stehen in der Liste mit Marke, Spieler sehen sie nicht; Charaktere ohne Spieler stehen in keiner Liste", async () => {
  const p = await openApp("st", "chars"); assert.equal(await p.locator("[data-vis]").count(), 0, "keine Schalter auf den Karten");
  await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Gruppe").click(); await p.waitForTimeout(800);
  const boxes = p.locator("[data-vis]"); const n = await boxes.count(); assert.ok(n >= 1, "ein Schalter je zugeordnetem Charakter: " + n); assert.equal(await boxes.first().isChecked(), true);
  const first = await boxes.first().getAttribute("data-vis"); await boxes.first().uncheck(); await waitToast(p, /ausgeblendet/);
  assert.equal((await db(p, "characters")).find(c => c.id === first).visible, false);
  await nav(p, "Charaktere"); await p.waitForTimeout(300); assert.equal(await p.locator("[data-hidden-badge]").count(), 1); assert.equal(await p.locator(".pc-wrap.is-hidden").count(), 1);
  await p.evaluate(() => { window.__db.characters.push({ id: "own-0", owner_id: null, name: "Namenlose Nora", clan: "Gangrel", sheet: {}, sort: 99, status: "approved", visible: true, updated_at: new Date().toISOString() }); });
  await nav(p, "Startseite").catch(() => {}); await nav(p, "Charaktere"); await p.waitForTimeout(300);
  assert.ok(!(await p.locator(".cards .pc h3").allInnerTexts()).some(t => /Nora/.test(t)), "Charakter ohne Spieler steht in keiner Liste");
  const q = await openApp("player", "start"); await q.evaluate(() => { window.__db.characters[1].visible = false; }); await nav(q, "Charaktere"); await q.waitForTimeout(300);
  const names = await q.locator(".cards").last().locator(".pc h3").allInnerTexts(); assert.ok(!names.some(t => /Talschmidt/.test(t)), "Spieler sieht den ausgeblendeten Charakter nicht: " + names.join("|")); assert.ok(names.some(t => /Feller/.test(t)));
  assert.equal(await q.locator("[data-vis]").count(), 0, "Spieler hat keine Schalter"); return q;
});
T("U304", "Charaktere", "Besitzer sieht seinen ausgeblendeten Charakter mit Marke 'für andere ausgeblendet', fremde ausgeblendete bleiben weg, Entwürfe stehen nicht auf der Übersicht", async () => {
  const p = await openApp("player", "start", { wait: 900 }); const ids = await p.evaluate(() => { const c = window.__db.characters; c[0].visible = false; c[1].visible = false; c.push({ id: "dr-9", owner_id: "22222222-2222-2222-2222-222222222222", name: "Mein Entwurf", clan: "", sheet: {}, sort: 100, status: "draft", visible: true, updated_at: new Date().toISOString(), creation: {} }); return c.map(x => x.id); });
  await nav(p, "Charaktere"); await p.waitForTimeout(400); const txt = await p.locator(".cards").last().innerText(); assert.match(txt, /für andere ausgeblendet[\s\S]*Feller/i, "eigener ausgeblendeter Charakter: " + txt); assert.doesNotMatch(txt, /Talschmidt/, "fremder ausgeblendeter bleibt weg");
  assert.match(await p.locator('[data-section="mine"]').innerText(), /Mein Entwurf/); await nav(p, "Übersicht"); await p.waitForTimeout(500); assert.doesNotMatch(await p.locator(".cards").first().innerText(), /Mein Entwurf/); return p;
});
T("U305", "Handy 390 px", "Creator am Handy: Schrittleiste scrollt seitlich, Attribute, Fertigkeiten und Vorteile laufen nicht über den Rand", async () => {
  const p = await openApp("player", "chars", { viewport: PHONE }); await p.locator("[data-create]").click(); await p.waitForTimeout(400);
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8]) { await p.locator(`[data-step-btn="${i}"]`).click(); await p.waitForTimeout(150); const w = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth })); assert.ok(w.sw <= w.iw, "Schritt " + (i + 1) + " läuft über: " + w.sw + " > " + w.iw); }
  return p;
});
T("U306", "Creator", "Fremde Adresse: Entwurf eines anderen und unbekannte Id zeigen eine Meldung statt eines Absturzes; freigegebener Charakter springt zum Bogen", async () => {
  const p = await openApp("player", "create/gibtsnicht"); assert.match(await p.locator("main").innerText(), /gibt es nicht oder er gehört dir nicht/);
  const c1 = await p.evaluate(() => window.__db.characters[0].id); await p.evaluate(h => { location.hash = h; }, "#create/" + c1); await p.waitForTimeout(600); assert.match(await hashOf(p), new RegExp("^#chars/" + c1)); assert.equal(await p.locator("#f-name").count(), 1); return p;
});

T("U307", "ST-Karte", "'Cluster-Anordnung' stellt die gespeicherte Gruppen-Anordnung wieder her: bekannte Knoten an festen Positionen, unbekannte ohne Überlappung daneben, alles gespeichert", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); const L = await p.evaluate(() => window.__db.st_layouts[0].positions);
  await cyEval(p, cy => cy.nodes().forEach(n => n.position({ x: 5, y: 5 })));
  await openMore(p); await p.getByRole("button", { name: "Cluster-Anordnung" }).click(); await p.waitForTimeout(1800);
  const pos = await cyEval(p, cy => Object.fromEntries(cy.nodes().map(n => [n.data("label"), [Math.round(n.position("x")), Math.round(n.position("y"))]])));
  for (const l of ["Lukas", "Balthasar", "Tamsin"]) assert.deepEqual(pos[l], L[l], l + " nicht an der festen Position");
  for (const l of ["Jäger", "Hafenamt"]) assert.ok(!(pos[l][0] === 5 && pos[l][1] === 5), l + " (ohne Eintrag) bleibt unplatziert");
  const all = Object.values(pos); for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(Math.abs(all[i][0] - all[j][0]) >= 190 || Math.abs(all[i][1] - all[j][1]) >= 110, "Knoten überlappen");
  const rows = await db(p, "map_positions"); for (const l of Object.keys(pos)) { const id = await cyEval(p, (cy, a) => cy.nodes().filter(n => n.data("label") === a)[0].id(), l); const r = rows.find(z => z.scope === "st" && z.node_key === id); assert.ok(r, l + " nicht gespeichert"); assert.deepEqual([r.x, r.y], pos[l]); }
  return p;
});

T("U308", "Karten", "Vollbild: Knopf auf Spielerkarte und Storytellerkarte, Karte füllt das Fenster und wird neu bemessen, Esc und zweiter Klick beenden", async () => {
  let last;
  for (const [role, hash] of [["player", "map"], ["st", "st"]]) {
    const p = await openApp(role, hash, { wait: 2500 }); last = p;
    const btn = p.getByRole("button", { name: "Vollbild", exact: true }); assert.equal(await btn.count(), 1, role + ": Vollbild-Knopf fehlt");
    await btn.click(); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const g = document.querySelector(".map-grid"), c = document.querySelector(".map-canvas"), b = c.getBoundingClientRect(); return { full: g.classList.contains("map-full"), lock: document.body.classList.contains("map-lock"), w: innerWidth, h: innerHeight, cw: b.width, ch: b.height, cyw: c._cyreg.cy.width(), cyh: c._cyreg.cy.height() }; });
    assert.ok(r.full && r.lock, role + ": Vollbild nicht aktiv"); assert.ok(r.ch > r.h * 0.75, role + ": Karte zu niedrig " + r.ch + " von " + r.h); assert.ok(r.cw > r.w * 0.5, role + ": Karte zu schmal");
    assert.ok(Math.abs(r.cyw - r.cw) < 3 && Math.abs(r.cyh - r.ch) < 3, role + ": Cytoscape nicht neu bemessen");
    assert.equal(await p.getByRole("button", { name: "Vollbild beenden" }).count(), 1);
    assert.equal(await p.locator(".map-grid.map-full .shape-legend").count(), 1, role + ": Legende fehlt im Vollbild"); assert.ok(!(await p.locator(".map-grid.map-full .shape-legend").isVisible()), role + ": Legende belegt im Vollbild Platz (sollte eingeklappt sein)"); await p.locator(".map-grid.map-full .legend-float > summary").click(); assert.ok(await p.locator(".map-grid.map-full .shape-legend").isVisible(), role + ": Legende nicht aufklappbar");
    // Suche im Vollbild: Trefferliste muss im Fenster bleiben und scrollbar sein (1.72.2)
    await p.locator("#map-search").fill("a"); await p.waitForTimeout(500);
    const sc = await p.evaluate(() => { const el = document.querySelector(".map-panel"), b = el.getBoundingClientRect(); el.style.minHeight = "0"; const tall = document.createElement("div"); tall.style.height = "3000px"; tall.style.flex = "none"; el.append(tall); el.scrollTop = 500; const st = el.scrollTop; tall.remove(); const cs = getComputedStyle(el); return { bottom: b.bottom, h: innerHeight, ov: cs.overflowY, st}; });
    assert.ok(sc.bottom <= sc.h + 1, role + ": Detailfeld ragt im Vollbild über das Fenster " + sc.bottom + " von " + sc.h); assert.ok(sc.ov === "auto" && sc.st > 0, role + ": Detailfeld im Vollbild nicht scrollbar ");
    await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    const r2 = await p.evaluate(() => ({ full: document.querySelector(".map-grid").classList.contains("map-full"), lock: document.body.classList.contains("map-lock") })); assert.ok(!r2.full && !r2.lock, role + ": Esc beendet das Vollbild nicht");
    assert.equal(await p.locator(".map-grid .shape-legend").count(), 0, role + ": Legende bleibt im Vollbildbereich"); assert.equal(await p.locator(".legend-fold + .map-grid").count(), 1, role + ": Legende kehrt nicht an ihren Platz über der Karte zurück");
    assert.equal(await cyEval(p, cy => cy.nodes()[0].numericStyle("font-size")), 12.5, role + ": Namen nicht auf 12,5 px");
    await p.getByRole("button", { name: "Vollbild", exact: true }).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: "Vollbild beenden" }).click(); await p.waitForTimeout(300);
    assert.equal(await p.locator(".map-grid.map-full").count(), 0, role + ": zweiter Klick beendet nicht");
  }
  return last;
});

T("U309", "Layout", "Seitenbreite folgt dem Fenster: Kopfzeile, Inhalt und Fußzeile füllen 1280, 1920 und 2560 px bis auf den Seitenrand, die Karte wächst mit der Fensterhöhe", async () => {
  let last;
  for (const [w, h] of [[1280, 900], [1920, 1080], [2560, 1400]]) {
    const p = await openApp("st", "map", { viewport: { width: w, height: h }, wait: 1500 }); last = p;
    const r = await p.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(); return { main: b("main").width, top: b(".top-inner").width, foot: b(".site-foot").width, canvas: b(".map-canvas").height, sw: document.documentElement.scrollWidth, iw: innerWidth }; });
    const side = w >= 1000 ? 160 : 0, edge = Math.max(16, w * 0.016) * 2 + 2 + side; /* am Desktop steht die Kopfzeile als Seitenleiste links */ assert.ok(r.main >= w - edge - 20, w + ": Inhalt nur " + r.main + " px breit"); if (!side) assert.ok(r.top >= w - edge - 20, w + ": Kopfzeile nur " + r.top); assert.ok(r.foot >= w - edge - 20, w + ": Fußzeile nur " + r.foot);
    assert.ok(r.sw <= r.iw, w + ": horizontaler Überlauf"); if (h >= 1400) assert.ok(r.canvas > 820, "Karte bei " + h + " px Höhe nur " + r.canvas);
  }
  return last;
});

// =====================================================================
// I2 · ST-Karte: direkt bearbeiten (st_figures, st_relations) und Abgleich mit dem Brain anstoßen
// =====================================================================
const stEdit = async p => { await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); };
const stTap = (p, label) => cyEval(p, (cy, l) => { cy.nodes().filter(n => n.data("label") === l)[0].emit("tap"); return 1; }, label); // nichts zurückgeben: Playwright würde sonst die Cytoscape-Sammlung übertragen (hängt)
const mp = p => p.locator(".map-panel");
const stForm = async (p, label) => { await stTap(p, label); await mp(p).getByRole("button", { name: "Bearbeiten", exact: true }).click(); };
const stSave = async (p, re) => { await mp(p).getByRole("button", { name: "Speichern" }).click(); await waitToast(p, re); await p.waitForTimeout(400); };
const one = async (p, t, id) => (await db(p, t)).find(x => x.id === id);
const invoked = p => p.evaluate(() => (window.__invokes || []).filter(x => x.n === "brain-apply").length);
T("U310", "ST-Karte", "Figur ändern: sofort in der Datenbank, nur geänderte Spalten, Karte zeigt den neuen Stand, offene Änderung wird gezählt", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await stEdit(p); await p.evaluate(() => { window.__db.st_figures[0].clan_sect = "Altfeld"; window.__db.st_figures[0].rank = "8. Gen"; }); await stForm(p, "Balthasar");
  assert.equal(await p.locator("#nf-x-status").inputValue(), "Aktiv"); assert.equal(await p.locator("#nf-x-clan").inputValue(), "Ventrue");
  assert.deepEqual(await p.locator("#nf-type option").allInnerTexts(), ["— ohne Typ —", "Kindred", "Sterblicher", "Ghoul", "Wight", "Geist", "Werwolf"], "Wesen: nur die festen Werte, kein neuer Typ");
  await p.selectOption("#nf-x-status", "Tot"); await p.fill("#nf-desc", "Alt\nsehr alt\nNeu: im Hafen gesehen"); await stSave(p, /Gespeichert/);
  const r = await one(p, "st_figures", "a1"); assert.equal(r.status, "Tot"); assert.equal(r.notes, "Alt\nsehr alt\nNeu: im Hafen gesehen"); assert.equal(r.clan_sect, "Altfeld"); assert.equal(r.rank, "8. Gen", "inzwischen anders geändertes Feld bleibt unberührt"); assert.deepEqual(r.tags, ["Prinz", "Elysium"]);
  assert.equal(await cyEval(p, cy => cy.getElementById("a1").data("dead")), true, "Status Tot wirkt sofort auf der Karte");
  assert.match(await p.locator("[data-stsync-status]").innerText(), /1 Änderung noch nicht im Brain/); assert.equal(await invoked(p), 0, "nicht nach jedem Speichern abgleichen"); return p;
});
T("U311", "ST-Karte", "Neue Figur (Sekte ohne Umlaut gespeichert) und Verbindungen zu ihr und zu einem Ort", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await stEdit(p); await p.getByRole("button", { name: "Person/Ort hinzufügen" }).click();
  await p.fill("#nf-label", "Neuer Spitzel"); await p.selectOption("#nf-type", "Sterblicher"); await p.selectOption("#nf-sect", "Unabhängig"); await p.selectOption("#nf-x-category", "Statist"); await stSave(p, /Angelegt/);
  const f = (await db(p, "st_figures")).find(x => x.name === "Neuer Spitzel"); assert.equal(f.type, "Sterblicher"); assert.equal(f.sect, "Unabhaengig"); assert.equal(f.category, "Statist"); assert.equal(await cyEval(p, cy => cy.nodes().length), 6);
  await p.getByRole("button", { name: "Verbindung per Formular" }).click(); await p.selectOption("#ef-from", { label: "Neuer Spitzel" }); await p.selectOption("#ef-to", { label: "Balthasar" }); await p.fill("#ef-label", "informiert"); await stSave(p, /Verbindung angelegt/);
  await p.getByRole("button", { name: "Verbindung per Formular" }).click(); await p.selectOption("#ef-from", { label: "Neuer Spitzel" }); await p.selectOption("#ef-to", { label: "Hafenamt" }); await p.selectOption("#ef-dir", "undirected"); await mp(p).getByRole("button", { name: "Speichern" }).click(); await p.waitForTimeout(600);
  const rel = (await db(p, "st_relations")).filter(x => (x.from_ids || []).includes(f.id)); assert.equal(rel.length, 2);
  assert.deepEqual([rel[0].to_ids, rel[0].label, rel[0].direction], [["a1"], "informiert", "directed"]); assert.deepEqual([rel[1].to_ids, rel[1].to_texts, rel[1].direction], [[], ["Hafenamt"], "undirected"]);
  assert.equal(await cyEval(p, cy => cy.edges().length), 5); return p;
});
T("U312", "ST-Karte", "Verbindung ändern (Endpunkte unberührt), Figur archivieren und aus dem Archiv zurückholen, nichts wird gelöscht", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await stEdit(p); await p.evaluate(() => { window.__db.st_relations[0].to_ids.push("a3"); });
  await cyEval(p, cy => { cy.getElementById("r1").emit("tap"); return 1; }); await mp(p).getByRole("button", { name: "Bearbeiten", exact: true }).click(); await p.fill("#ef-label", "Gebieterin von"); await stSave(p, /Gespeichert/);
  let r = await one(p, "st_relations", "r1"); assert.equal(r.label, "Gebieterin von"); assert.equal(r.description, "geheim"); assert.deepEqual(r.to_ids, ["a2", "a3"], "weitere Enden bleiben"); assert.equal(await cyEval(p, cy => cy.getElementById("r1").data("label")), "Gebieterin von");
  await stTap(p, "Tamsin"); await mp(p).getByRole("button", { name: "Archivieren" }).click(); await p.getByRole("button", { name: /^Ja, archivieren/ }).click(); await waitToast(p, /Archiviert/); await p.waitForTimeout(500);
  assert.ok((await one(p, "st_figures", "a2")).archived_at); assert.equal((await db(p, "st_figures")).length, 4, "Zeile bleibt"); assert.equal(await cyEval(p, cy => cy.nodes().filter(n => n.data("label") === "Tamsin").length), 0);
  await p.locator('[data-stsync-list="archive"] summary').click(); await p.locator('[data-archived="a2"]').getByRole("button", { name: "wiederherstellen" }).click(); await waitToast(p, /Wiederhergestellt/); await p.waitForTimeout(500);
  assert.equal((await one(p, "st_figures", "a2")).archived_at, null); assert.equal(await cyEval(p, cy => cy.nodes().filter(n => n.data("label") === "Tamsin").length), 1); return p;
});
T("U313", "ST-Karte", "Speichern ohne Änderung schreibt nichts, unbekannte Sekte bleibt stehen; Orte ohne Figur sind nicht änderbar; Fehler lässt das Formular offen", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await p.evaluate(() => { window.__db.st_figures[2].sect = "Sterblich"; }); await stEdit(p); await stForm(p, "Balthasar"); await stSave(p, /Nichts geändert/); assert.equal((await one(p, "st_figures", "a1")).updated_at, "2026-12-20T10:00:00Z");
  await stForm(p, "Jäger"); await p.selectOption("#nf-x-status", "Gefangen"); await stSave(p, /Gespeichert/); const j = await one(p, "st_figures", "a3"); assert.equal(j.status, "Gefangen"); assert.equal(j.sect, "Sterblich");
  await stTap(p, "Hafenamt"); assert.equal(await mp(p).getByRole("button", { name: "Bearbeiten", exact: true }).count(), 0); assert.equal(await mp(p).locator("[data-nodelete]").count(), 1);
  await stForm(p, "Balthasar"); await p.fill("#nf-label", "Balthasar II"); await p.evaluate(() => { window.__FAIL = ["st_figures"]; }); await mp(p).getByRole("button", { name: "Speichern" }).click(); await p.waitForTimeout(500); assert.equal(await p.locator("#nf-label").inputValue(), "Balthasar II", "Eingabe nicht verloren"); return p;
});
T("U314", "ST-Karte", "Abgleich: Knopf startet ihn, sperrt sich, lädt die Karte danach neu; offene Änderungen gehen beim Verlassen der Karte ins Brain", async () => {
  const p = await openApp("st", "st", { wait: 2500 }); await p.locator('[data-act="sync"]').click(); await waitToast(p, /Abgleich gestartet/); assert.equal(await invoked(p), 1); assert.equal(await p.locator('[data-act="sync"]').isDisabled(), true); assert.match(await p.locator('[data-act="sync"]').innerText(), /läuft/);
  await p.evaluate(() => { window.__db.st_figures.push({ ...window.__db.st_figures[1], id: "brain-neu", name: "Aus dem Brain", status: "Aktiv" }); window.__db.st_sync_state[0].last_at = "2026-12-22T09:00:00Z"; }); await waitToast(p, /Abgeglichen/, 7000); await p.waitForTimeout(400);
  assert.equal(await cyEval(p, cy => cy.nodes().filter(n => n.data("label") === "Aus dem Brain").length), 1); assert.equal(await p.locator('[data-act="sync"]').isDisabled(), false);
  await stEdit(p); await stForm(p, "Balthasar"); await p.fill("#nf-x-rank", "8. Generation"); await stSave(p, /Gespeichert/); assert.equal(await invoked(p), 1); await nav(p, "Übersicht"); assert.equal(await invoked(p), 2, "beim Verlassen angestoßen"); await nav(p, "Wiki"); assert.equal(await invoked(p), 2, "nur einmal"); return p;
});
T("U315", "ST-Karte", "Feld unter der Karte: Hinweise des letzten Abgleichs, überschriebene Werte, Meldung bei gescheitertem Anstoß; liegen gebliebene Änderungen werden nachgeholt", async () => {
  const p = await openApp("st", "st", { wait: 1500, init: "window.__SYNC_FAIL = 'GitHub antwortet 401'" });
  await p.evaluate(() => { const d = window.__db; d.st_sync_state[0].summary = { warnungen: ["Figurenseite test.md fehlte im Brain"] }; d.st_sync_log.push({ id: 1, at: "2026-12-21T10:00:00Z", kind: "figure", target: "a1", label: "Balthasar", field: "status", winner: "brain", won_value: "Aktiv", lost_value: "Verschollen" }); d.st_figures[1].updated_at = "2026-12-21T12:00:00Z"; });
  await nav(p, "Übersicht"); await p.locator('#nav [data-v="st"]').click(); await p.waitForTimeout(1000);
  assert.match(await p.locator("[data-stsync-warn]").innerText(), /test\.md fehlte/); await p.locator('[data-stsync-list="log"] summary').click(); const t = await p.locator('[data-stsync-list="log"]').innerText(); assert.match(t, /Balthasar · status/); assert.match(t, /übernommen aus: Brain/); assert.match(t, /Überschrieben: Verschollen/);
  assert.match(await p.locator("[data-stsync-status]").innerText(), /1 Änderung noch nicht/); await p.waitForTimeout(5000); assert.equal(await invoked(p), 1, "nachgeholt"); assert.match(await p.locator("[data-stsync-problem]").innerText(), /GitHub antwortet 401/); return p;
});
T("U316", "Creator", "Regelbücher: 17 Clans, Hecata zeigt Oblivion, Bane und Variante; Oblivion-Kräfte mit Amalgam-Hinweis, Zeremonie-Auswahl, Amalgam-Fehler", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400); await p.locator('[data-step-btn="1"]').click();
  assert.equal(await p.locator(".clans [data-v]").count(), 17, "14 Clans, Caitiff, Thin-Blood, Anderer Clan");
  await p.locator('.clans [data-v="Hecata"]').click(); const t = await p.locator(".notice").first().innerText(); assert.match(t, /Auspex, Fortitude, Oblivion/); assert.match(t, /Bane: Painful Kiss/); assert.match(t, /Compulsion: Morbidity/);
  assert.match(await p.locator("[data-bane-variant]").innerText(), /Decay/); await p.locator("#cr-baneVariant").check(); assert.equal(await p.locator("#cr-baneVariant").isChecked(), true);
  await p.locator('.clans [data-v="Lasombra"]').click(); assert.equal(await p.locator("#cr-baneVariant").isChecked(), false, "Variante wird beim Clanwechsel zurückgesetzt"); assert.match(await p.locator("[data-bane-variant]").innerText(), /Callousness/);
  await p.locator('[data-step-btn="4"]').click(); await p.selectOption("#cr-disc0", "Oblivion"); await p.selectOption("#cr-disc1", "Potence");
  assert.equal(await p.locator("#cr-ceremony").count(), 1, "Zeremonie-Feld bei Oblivion");
  const opts = await p.locator("#cr-pw-Oblivion2 option").allInnerTexts(); assert.ok(opts.some(o => /Arms of Ahriman \(Amalgam: Potence 2\)/.test(o)), opts.join("|"));
  await p.selectOption("#cr-pw-Oblivion1", "Ashes to Ashes"); await p.selectOption("#cr-pw-Oblivion2", "Arms of Ahriman"); await p.selectOption("#cr-ceremony", "The Gift of False Life");
  assert.match(await p.locator("[data-step-problems]").innerText(), /Arms of Ahriman ist eine Amalgam-Kraft und braucht Potence 2/);
  await p.selectOption("#cr-pw-Oblivion2", "Shadow Cast"); assert.doesNotMatch(await p.locator("[data-step-problems]").innerText().catch(() => ""), /Amalgam/); return p;
});
T("U317", "Creator", "Regelbücher: Sabbat-Jäger-Typen nur mit Sekte Sabbat, Reclaimer mit festem Punkt und Folgen; Path of Enlightenment für Spieler ausgeblendet", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400); await p.locator('[data-step-btn="1"]').click(); await p.locator('.clans [data-v="Tremere"]').click();
  await p.locator('[data-step-btn="5"]').click(); assert.equal(await p.locator('#lbl-cr-pred + div [data-v="reclaimer"]').isDisabled(), true, "ohne Sabbat gesperrt"); assert.equal(await p.locator('#lbl-cr-pred + div [data-v="trapdoor"]').isDisabled(), false);
  await p.locator('[data-step-btn="1"]').click(); await p.selectOption("#cr-sect", "Sabbat"); await p.locator('[data-step-btn="5"]').click();
  assert.equal(await p.locator('#lbl-cr-pred + div [data-v="reclaimer"]').isDisabled(), false); await p.locator('[data-v="reclaimer"]').click();
  const eff = await p.locator("[data-pred-effects]").innerText(); assert.match(eff, /-2 Humanity/); assert.match(eff, /\+1 Blood Potency/); assert.match(eff, /\+1 Blood Sorcery/); assert.match(eff, /Sweet Tooth/);
  await p.locator('[data-v="trapdoor"]').click(); assert.equal(await p.locator("#lbl-cr-palt2").count(), 1, "zweite Wahlgruppe bei Trapdoor"); assert.equal(await p.locator("#lbl-cr-palt").count(), 1);
  await p.locator('[data-step-btn="6"]').click(); assert.equal(await p.locator("[data-path]").count(), 0, "Path of Enlightenment ist für Spieler ausgeblendet (seit 1.81.0)"); assert.equal(await p.locator("#cr-path").count(), 0); return p;
});
T("U318", "Creator", "Regelbücher: Loresheets als eigene Art, nur eine pro Charakter; Caitiff-Vorteile nur für Caitiff; Ritae nur Sabbat", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400); await p.locator('[data-step-btn="1"]').click(); await p.locator('.clans [data-v="Tremere"]').click(); await p.locator('[data-step-btn="7"]').click();
  await p.selectOption("#cr-advkind", "Loresheet"); const ls = await p.locator("#cr-advname option").allInnerTexts(); assert.ok(ls.length >= 55 && ls.includes("The Bahari") && ls.includes("Sascha Vykos"), ls.length + "");
  await p.selectOption("#cr-advname", "Loresheet: The Bahari"); await p.selectOption("#cr-advdots", "2"); await p.locator("[data-add-adv]").click();
  await p.selectOption("#cr-advkind", "Loresheet"); await p.selectOption("#cr-advname", "Loresheet: Golconda"); await p.selectOption("#cr-advdots", "1"); await p.locator("[data-add-adv]").click(); assert.match(await p.locator("[data-step-problems]").innerText(), /nur eine Loresheet/);
  await p.selectOption("#cr-advkind", "Vorteil"); assert.ok(!(await p.locator("#cr-advname option").allInnerTexts()).includes("Mockingbird"), "Caitiff-Vorteil bei Tremere nicht angeboten");
  assert.ok((await p.locator("#cr-advname option").allInnerTexts()).includes("Luck of the Devil"));
  await p.selectOption("#cr-advkind", "Hintergrund"); assert.ok(!(await p.locator("#cr-advname option").allInnerTexts()).includes("Ritae"), "Ritae nur Sabbat");
  await p.locator('[data-step-btn="1"]').click(); await p.locator('.clans [data-v="Caitiff"]').click(); await p.locator('[data-step-btn="7"]').click(); await p.selectOption("#cr-advkind", "Vorteil");
  assert.ok((await p.locator("#cr-advname option").allInnerTexts()).includes("Mockingbird"), "Caitiff sieht Caitiff-Vorteile"); return p;
});
T("U319", "Creator", "Regelbücher: Thin-Blood mit Alchemist wählt eine Formel, mit Discipline Affinity Disziplin und Kraft; neue Thin-Blood-Einträge", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400); await p.locator('[data-step-btn="1"]').click(); await p.locator('.clans [data-v="Thin-Blood"]').click(); await p.locator('[data-step-btn="7"]').click();
  for (const n of ["Abhorrent Blood", "Faith-Proof", "Swift Feeder", "Heliophobia", "Sun-Faded", "Unending Hunger"]) assert.equal(await p.locator(`[data-tb="${n}"]`).count(), 1, n);
  await p.locator('[data-tb="Thin-blood Alchemist"]').click(); await p.locator('[data-tb="Sun-Faded"]').click(); assert.equal(await p.locator("#cr-formula").count(), 1);
  assert.match(await p.locator("[data-step-problems]").innerText(), /Formel der Stufe 1/); await p.selectOption("#cr-formula", "Haze"); assert.doesNotMatch(await p.locator("[data-step-problems]").innerText().catch(() => ""), /Formel/);
  await p.locator('[data-tb="Discipline Affinity"]').click(); await p.locator('[data-tb="Heliophobia"]').click(); assert.equal(await p.locator("#cr-thindisc").count(), 1);
  await p.selectOption("#cr-thindisc", "Celerity"); assert.equal(await p.locator("#cr-pw-Celerity1").count(), 1); await p.selectOption("#cr-pw-Celerity1", "Rapid Reflexes");
  assert.doesNotMatch(await p.locator("[data-step-problems]").innerText().catch(() => ""), /Discipline Affinity|Celerity/); return p;
});

// ---------- Würfelprotokoll (1.30.0) ----------
const ROLL = (o) => ({ id: crypto.randomUUID(), user_id: "22222222-2222-2222-2222-222222222222", character_id: null, who: "Lukas", kind: "pool", label: "", pool: 4, hunger: 2, normal_dice: [8, 3], hunger_dice: [10, 10], difficulty: 0, successes: 5, win: true, critical: true, messy: true, bestial: false, request_id: null, created_at: new Date().toISOString(), ...o });
T("U321", "Würfelprotokoll", "Jeder Wurf im Bogen (Pool, Willenskraft-Neuwurf, Rouse Check) landet im Protokoll mit Name, Pool, Hunger und Würfeln; Anforderung des ST erscheint am Bogen, Wurf damit erfüllt sie", async () => {
  const p = await openApp("player", "chars", { init: DIE_INIT }); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(300);
  await p.evaluate(() => window.__db.dice_requests.push({ id: "rq1", created_by: "11111111-1111-1111-1111-111111111111", character_id: null, label: "Wahrnehmung", difficulty: 3, created_at: new Date().toISOString() }));
  await nav(p, "Charaktere"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400);
  const dice = p.locator('[data-sec="Würfeln"]'); assert.equal(await dice.locator("[data-dice-reqwrap]").isVisible(), true, "Anforderung sichtbar");
  await dice.locator("#dice-req").selectOption("rq1"); assert.equal(await p.inputValue("#dice-diff"), "3", "Schwierigkeit aus der Anforderung");
  await p.fill("#dice-mod", "3"); await p.evaluate(() => { window.__die = 0; }); await dice.locator(".btn.primary").click(); await p.waitForTimeout(300);
  let rows = await db(p, "dice_rolls"); assert.equal(rows.length, 1); assert.equal(rows[0].kind, "pool"); assert.equal(rows[0].pool, 4); assert.equal(rows[0].hunger, 2); assert.equal(rows[0].normal_dice.length, 2); assert.equal(rows[0].hunger_dice.length, 2); assert.equal(rows[0].request_id, "rq1"); assert.equal(rows[0].difficulty, 3); assert.match(rows[0].who, /Lukas/); assert.ok(rows[0].character_id);
  assert.equal(await dice.locator("[data-dice-reqwrap]").isVisible(), false, "erfüllte Anforderung verschwindet");
  await p.evaluate(() => { window.__die = 2; }); await dice.getByRole("button", { name: /Willenskraft/ }).click(); await p.waitForTimeout(300);
  await dice.getByRole("button", { name: "Rouse Check" }).click(); await p.waitForTimeout(300);
  rows = await db(p, "dice_rolls"); assert.deepEqual(rows.map(r => r.kind), ["pool", "reroll", "rouse"]); assert.equal(rows[2].pool, 1); assert.deepEqual(rows[2].hunger_dice, []);
  await p.goto("https://kbn.test/#dice"); await p.waitForTimeout(600); assert.equal(await p.locator("[data-roll]").count(), 3, "alle drei Würfe stehen im Protokoll (das Ergebnis berechnet in der echten Datenbank der Trigger)"); return p;
});
T("U324", "Charaktere", "Schnellleiste: Hunger ±1, Rouse trägt Hunger ein und steht im Würfelprotokoll, Willpower und Health je ein Kästchen, voller Tracker wird schwer, Rückgängig nimmt die letzte Aktion zurück; Bogen speichert auch in der Ansicht; fremde Bögen ohne Leiste", async () => {
  const p = await openApp("player", "chars", { init: DIE_INIT }); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400);
  const q = p.locator("[data-quickbar]"); assert.equal(await q.isVisible(), true, "Leiste auch in der Ansicht");
  const state = () => q.locator("[data-quick-state]").innerText();
  assert.equal(await state(), "Hunger 2 · Willpower 2/2 · Health 2/4");
  await q.getByRole("button", { name: "Hunger +1" }).click(); assert.match(await state(), /^Hunger 3/);
  await p.evaluate(() => { window.__die = 0; }); await q.getByRole("button", { name: /Rouse Check würfeln/ }).click(); await p.waitForTimeout(300);
  assert.match(await state(), /^Hunger 4/, "misslungener Rouse erhöht Hunger"); assert.match(await q.locator("[data-quick-msg]").innerText(), /Hunger steigt auf 4/);
  assert.deepEqual((await db(p, "dice_rolls")).map(r => r.kind), ["rouse"]);
  await p.evaluate(() => { window.__die = 9; }); await q.getByRole("button", { name: /Rouse Check würfeln/ }).click(); await p.waitForTimeout(300); assert.match(await state(), /^Hunger 4/, "bestandener Rouse hält Hunger");
  await q.getByRole("button", { name: "Hunger +1" }).click(); await q.getByRole("button", { name: /Rouse Check würfeln/ }).click(); await p.waitForTimeout(200);
  assert.match(await q.locator("[data-quick-msg]").innerText(), /Hunger 5: kein freiwilliger Rouse/); assert.equal((await db(p, "dice_rolls")).length, 2, "bei Hunger 5 kein Wurf");
  await q.getByRole("button", { name: "Willpower ausgeben (oberflächlich)" }).click(); await q.getByRole("button", { name: "Willpower ausgeben (oberflächlich)" }).click(); assert.match(await state(), /Willpower 0\/2/);
  await q.getByRole("button", { name: "Willpower ausgeben (oberflächlich)" }).click();
  await q.getByRole("button", { name: "Health oberflächlicher Schaden" }).click();
  await q.locator("[data-quick-undo]").click(); assert.match(await state(), /Health 2\/4/, "Rückgängig nimmt den Schaden zurück");
  assert.match(await q.locator("[data-quick-undo]").innerText(), /Willpower ausgegeben/);
  await p.waitForTimeout(1400); const sh = (await db(p, "characters"))[0].sheet;
  assert.equal(sh.hunger, 5); assert.deepEqual(sh.wp, [2, 1], "voller Tracker: oberflächlich wird schwer"); assert.deepEqual(sh.health, [1, 2], "Rückgängig stellt den alten Stand her");
  await q.locator("[data-quick-undo]").click(); await p.waitForTimeout(1400); assert.deepEqual((await db(p, "characters"))[0].sheet.wp, [1, 1]);
  await nav(p, "Charaktere"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400);
  assert.equal(await p.locator("[data-quickbar]").count(), 0, "fremder Bogen ohne Leiste"); return p;
});
T("U325", "Charaktere", "Tab schließen oder wechseln speichert sofort: Bogen und Creator schreiben offene Änderungen beim Verbergen der Seite, ohne die 800 ms abzuwarten", async () => {
  const hide = pg => pg.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); });
  const p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  await p.locator('button[aria-label="Hunger 4"]').click(); await hide(p); await p.waitForTimeout(150);
  assert.equal((await db(p, "characters"))[0].sheet.hunger, 4, "gespeichert vor Ablauf der 800 ms");
  await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" }); });
  await nav(p, "Charaktere"); await p.locator("[data-create]").click(); await p.waitForTimeout(600);
  await p.locator("#cr-name").fill("Eilig"); await hide(p); await p.waitForTimeout(150);
  assert.ok((await db(p, "characters")).some(c => c.name === "Eilig"), "Creator speichert beim Verbergen"); return p;
});
T("U322", "Würfelprotokoll", "Protokoll zeigt Würfe aller mit Name, Pool, Hunger, Würfeln, Urteil (Messy, Bestial, Fehlschlag) und Zeit; neue Würfe anderer erscheinen live; Spieler haben keine ST-Werkzeuge", async () => {
  const p = await openApp("player", "dice"); assert.equal(await p.locator("[data-st-dice]").count(), 0); assert.equal(await p.getByRole("button", { name: "Protokoll leeren" }).count(), 0);
  assert.match(await p.locator("[data-dice-log]").innerText(), /Noch kein Wurf/);
  await p.evaluate(r => { window.__db.dice_rolls.push(r[0], r[1], r[2]); window.__rt.forEach(cb => cb({})); }, [ROLL({ who: "Lukas", label: "Wahrnehmung" }), ROLL({ who: "Johana", pool: 3, hunger: 1, normal_dice: [2, 4], hunger_dice: [1], successes: 0, win: false, critical: false, messy: false, bestial: true }), ROLL({ who: "Balthasar (NPC)", pool: 2, hunger: 0, normal_dice: [7, 2], hunger_dice: [], successes: 1, win: true, critical: false, messy: false })]);
  await p.waitForTimeout(900);
  assert.equal(await p.locator("[data-roll]").count(), 3);
  assert.deepEqual(await p.locator("[data-roll-verdict]").allInnerTexts().then(a => a.sort()), ["1 Erfolg", "Bestialischer Fehlschlag", "Messy Critical"]);
  assert.equal(await p.locator('[data-roll-flag="messy"] .die').count(), 4); assert.equal(await p.locator('[data-roll-flag="messy"] .die.hunger.ten').count(), 2);
  const t = await p.locator('[data-roll-flag="messy"]').innerText(); assert.match(t, /Lukas/); assert.match(t, /Wahrnehmung/); assert.match(t, /Pool 4 · Hunger 2/); assert.match(t, /5 Erfolge/);
  assert.match(await p.locator('[data-roll-flag="bestial"]').innerText(), /Johana[\s\S]*Pool 3 · Hunger 1/); return p;
});
T("U323", "Würfelprotokoll", "ST fordert einen Wurf an (für alle oder einen Charakter), Spieler sieht ihn; ST würfelt für einen NPC, leert das Protokoll nach Rückfrage und nimmt Anforderungen zurück", async () => {
  const p = await openApp("st", "dice"); assert.equal(await p.locator("[data-st-dice]").count(), 1);
  await p.click("#dreq-label"); await p.getByRole("button", { name: "Anfordern", exact: true }).click(); await p.waitForTimeout(200); assert.equal((await db(p, "dice_requests")).length, 0, "ohne Text keine Anforderung");
  await p.fill("#dreq-label", "Selbstbeherrschung + Wille"); await p.fill("#dreq-diff", "4"); await p.getByRole("button", { name: "Anfordern", exact: true }).click(); await p.waitForTimeout(500);
  const rq = await db(p, "dice_requests"); assert.equal(rq.length, 1); assert.equal(rq[0].character_id, null); assert.equal(rq[0].difficulty, 4); assert.equal(await p.locator("[data-dice-request]").count(), 1);
  await p.fill("#npc-label", "Balthasar"); await p.fill("#npc-pool", "5"); await p.fill("#npc-hunger", "9"); await p.getByRole("button", { name: "Würfeln" }).click(); await p.waitForTimeout(500);
  const r = (await db(p, "dice_rolls"))[0]; assert.equal(r.who, "Balthasar"); assert.equal(r.pool, 5); assert.equal(r.hunger, 5); assert.equal(r.normal_dice.length + r.hunger_dice.length, 5); assert.equal(r.character_id, null); assert.equal(await p.locator("[data-roll]").count(), 1);
  await p.getByRole("button", { name: "Zurücknehmen" }).click(); await p.waitForTimeout(400); assert.equal((await db(p, "dice_requests")).length, 0);
  await p.getByRole("button", { name: "Protokoll leeren" }).click(); await p.locator("[data-ask] .btn", { hasText: "Abbrechen" }).click(); assert.equal((await db(p, "dice_rolls")).length, 1, "Abbrechen behält");
  await p.getByRole("button", { name: "Protokoll leeren" }).click(); await p.locator("[data-ask] .btn.danger").click(); await p.waitForTimeout(500); assert.equal((await db(p, "dice_rolls")).length, 0); assert.match(await p.locator("[data-dice-log]").innerText(), /Noch kein Wurf/); return p;
});
T("U342", "Würfelprotokoll", "Würfeln steht am Bogen ganz oben (vor Schnellleiste und Bogen); ST würfelt mit Attribut, Fertigkeit und Disziplin für einen NPC (Werte von Hand) und für einen Charakter (Werte und Hunger aus dem Bogen)", async () => {
  let p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(300);
  const ys = await p.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return [y('[data-sec="Würfeln"]'), y('[data-sec="Attribute"]')]; }); assert.ok(ys[0] < ys[1], "Würfeln liegt über den Attributen");
  p = await openApp("st", "dice"); const cx = p.locator("[data-cx-dice]"); assert.equal(await cx.count(), 1);
  await cx.locator("#cx-name").fill("Balthasar"); await p.selectOption("#cx-attr", "Strength"); await cx.locator("#cx-va").fill("4"); await p.selectOption("#cx-skill", "Brawl"); await cx.locator("#cx-vb").fill("2"); await cx.locator("#cx-disc").fill("Potence"); await cx.locator("#cx-vd").fill("1"); await cx.locator("#cx-diff").fill("3");
  assert.match(await cx.locator("[data-cx-pool]").innerText(), /Pool 7 · davon 0 Hunger/); await cx.getByRole("button", { name: "Probe werfen" }).click(); await p.waitForTimeout(500);
  let r = (await db(p, "dice_rolls"))[0]; assert.equal(r.who, "Balthasar"); assert.equal(r.pool, 7); assert.equal(r.difficulty, 3); assert.equal(r.label, "Strength + Brawl + Potence"); assert.equal(r.character_id, null);
  await p.selectOption("#cx-who", { index: 1 }); await p.waitForTimeout(100); await cx.getByRole("button", { name: "Probe werfen" }).click(); await p.waitForTimeout(500);
  r = (await db(p, "dice_rolls")).find(x => /Lukas/.test(x.who)); assert.ok(r, "Wurf für den Charakter"); assert.match(r.who, /Lukas/); assert.ok(r.character_id); return p;
});
T("U346", "Würfelprotokoll", "ST fordert einen Wurf mit Attribut- und Fertigkeits-Auswahl und eigenen Teilpools an (Wits (3) + Awareness (2)); bei einem Charakter kommen die Werte aus dem Bogen", async () => {
  const p = await openApp("st", "dice"); await p.selectOption("#dreq-attr", "Wits"); await p.fill("#dreq-va", "3"); await p.selectOption("#dreq-skill", "s:Awareness"); await p.fill("#dreq-vs", "2"); await p.fill("#dreq-mod", "1");
  assert.match(await p.locator("[data-dreq-pool]").innerText(), /Pool 6/); await p.getByRole("button", { name: "Anfordern", exact: true }).click(); await p.waitForTimeout(500);
  let rq = await db(p, "dice_requests"); assert.equal(rq.length, 1); assert.equal(rq[0].label, "Wits (3) + Awareness (2) +1"); assert.equal(rq[0].character_id, null);
  await p.selectOption("#dreq-who", { index: 1 }); await p.selectOption("#dreq-attr", "Strength"); const v = await p.inputValue("#dreq-va"); assert.ok(v !== "", "Wert aus dem Bogen");
  await p.fill("#dreq-va", "4"); await p.fill("#dreq-mod", "-1"); await p.fill("#dreq-label", "Tür aufbrechen"); await p.getByRole("button", { name: "Anfordern", exact: true }).click(); await p.waitForTimeout(500);
  rq = await db(p, "dice_requests"); assert.ok(rq.some(r => r.label === "Strength (4) −1 · Tür aufbrechen" && r.character_id)); return p;
});
T("U347", "Charaktere", "Schnellleiste zeigt Willpower und Health als Kästchen (oberflächlich = Querstrich, schwer = gefüllt); der Würfelbereich im Bogen lässt sich ein- und ausklappen", async () => {
  const p = await openApp("player", "chars", { init: DIE_INIT }); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400);
  const q = p.locator("[data-quickbar]"), hb = q.locator('[data-quick-boxes="Health"] span');
  assert.equal(await hb.count(), 4, "vier Health-Kästchen"); assert.equal(await q.locator('[data-quick-boxes="Willpower"] span').count(), 2);
  await q.getByRole("button", { name: "Health oberflächlicher Schaden" }).click(); await p.waitForTimeout(200);
  await q.getByRole("button", { name: "Health schwerer Schaden" }).click(); await p.waitForTimeout(200);
  const cls = await q.locator('[data-quick-boxes="Health"] span').evaluateAll(a => a.map(e => e.className)); assert.equal(cls.filter(c => c === "s2").length >= 1, true, "schwer"); assert.equal(cls.filter(c => c === "s1").length >= 1 || cls.filter(c => c === "s2").length >= 2, true);
  const bg = c => q.locator('[data-quick-boxes="Health"] .' + c).first().evaluate(e => getComputedStyle(e).backgroundColor);
  assert.notEqual(await bg("s2"), await bg("s1"), "schwere Kästchen sind gefüllt, oberflächliche nicht");
  const d = p.locator("details.dice-panel"); assert.equal(await d.evaluate(e => e.open), true, "offen als Standard");
  await d.locator("summary").click(); assert.equal(await d.evaluate(e => e.open), false, "eingeklappt");
  await q.getByRole("button", { name: "Hunger +1" }).click(); await p.waitForTimeout(200); assert.equal(await p.locator("details.dice-panel").evaluate(e => e.open), false, "bleibt nach dem Neuzeichnen zu"); return p;
});
T("U349", "Charaktere", "Schnellleiste: Sind alle Kästchen schwer, sind die Schadensknöpfe gesperrt, es gibt kein weiteres Rückgängig und einen Hinweis (Health und Willpower)", async () => {
  const p = await openApp("player", "chars", { init: DIE_INIT }); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400);
  const q = p.locator("[data-quickbar]");
  for (const [stat, n] of [["Health", 5], ["Willpower", 4]]) {
    const btn = q.getByRole("button", { name: stat + " schwerer Schaden" });
    for (let i = 0; i < n && await btn.isEnabled(); i++) { await btn.click(); await p.waitForTimeout(120); }
    assert.equal(await q.getByRole("button", { name: stat + " schwerer Schaden" }).isDisabled(), true, stat + ": gesperrt");
    assert.equal(await q.locator('[data-quick-boxes="' + stat + '"] .s2').count(), await q.locator('[data-quick-boxes="' + stat + '"] span').count(), stat + ": alle schwer");
  }
  assert.equal(await q.getByRole("button", { name: "Health oberflächlicher Schaden" }).isDisabled(), true); assert.equal(await q.getByRole("button", { name: "Willpower ausgeben (oberflächlich)" }).isDisabled(), true);
  assert.match(await q.locator("[data-quick-full]").innerText(), /weiterer Schaden ist nicht möglich/);
  const undo = q.locator("[data-quick-undo]"); await undo.click(); await p.waitForTimeout(150);
  assert.equal(await q.locator('[data-quick-boxes="Willpower"] .s2').count(), 1, "ein Rückgängig nimmt genau einen echten Schritt zurück (keine Leerschritte)");
  assert.equal(await q.getByRole("button", { name: "Willpower schwerer Schaden" }).isEnabled(), true); return p;
});
T("U350", "Charaktere", "Alle Blöcke des Bogens sind aufklappbar; der Zustand bleibt beim Neuzeichnen; die Sprungleiste öffnet den Zielblock", async () => {
  const p = await openApp("player", "chars", { init: DIE_INIT }); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400);
  const names = ["Schnellleiste", "Kopf", "Attribute", "Fertigkeiten", "Zustand", "Disziplinen", "Vorteile", "XP", "Notizen"];
  for (const n of names) assert.equal(await p.locator('details[data-sec="' + n + '"] > summary').count(), 1, n + ": aufklappbar");
  const d = p.locator('details[data-sec="Attribute"]'); assert.equal(await d.evaluate(e => e.open), true, "Standard offen");
  await d.locator("> summary").click(); assert.equal(await d.evaluate(e => e.open), false, "zu");
  await p.locator("[data-quickbar]").getByRole("button", { name: "Hunger +1" }).click(); await p.waitForTimeout(200);
  assert.equal(await p.locator('details[data-sec="Attribute"]').evaluate(e => e.open), false, "bleibt nach dem Neuzeichnen zu");
  await p.locator("nav.sheet-nav").getByRole("button", { name: "Attribute" }).click(); await p.waitForTimeout(200);
  assert.equal(await p.locator('details[data-sec="Attribute"]').evaluate(e => e.open), true, "Sprung öffnet den Block"); return p;
});
T("U351", "Wiki", "Ein Wiki-Verweis tief in einem langen Eintrag öffnet den Zielartikel am Anfang, unter der festen Kopfzeile (breit und schmal)", async () => {
  const p = await openApp("player", "wiki"); await p.locator(".list button", { hasText: "Prinz" }).click();
  await p.getByRole("button", { name: "Neue Seite" }).click(); await p.fill("#wp-title", "Ziel"); await p.fill("#wp-body", "Anfang\n" + "Zeile\n".repeat(150)); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /angelegt/);
  await p.getByRole("button", { name: "Neue Seite" }).click(); await p.fill("#wp-title", "Quelle"); await p.fill("#wp-body", "Zeile\n".repeat(150) + "Weiter zu [[Ziel]]"); await p.getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /angelegt/);
  for (const vp of [{ width: 1400, height: 800 }, { width: 420, height: 800 }]) {
    await p.setViewportSize(vp); await p.waitForTimeout(200);
    await p.locator(".list button", { hasText: "Quelle" }).first().click(); await p.waitForTimeout(300);
    await p.locator(".article button.wlink", { hasText: "Ziel" }).scrollIntoViewIfNeeded(); await p.locator(".article button.wlink", { hasText: "Ziel" }).click(); await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({ t: document.querySelector(".article h2").getBoundingClientRect().top, hh: (h => h.width > innerWidth / 2 && h.top < 50 ? h.height : 0)(document.querySelector("header.top").getBoundingClientRect()), h2: document.querySelector(".article h2").innerText }));
    assert.equal(r.h2, "Ziel"); assert.ok(r.t >= r.hh - 2 && r.t < r.hh + 150, vp.width + " px: Überschrift bei " + r.t + ", Kopfzeile " + r.hh);
  }
  return p;
});
T("U352", "Storyteller", "Gruppe: Jeder Charakter hat ein Auswahlfeld für den Spieler; Zuordnen ändert den Besitzer, „Ohne Spieler“ nimmt ihn aus der Charakterliste", async () => {
  const p = await openApp("st", "chars"); await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Gruppe").click(); await p.waitForTimeout(800);
  const rows = p.locator("[data-assign]"); assert.equal(await rows.count(), 3, "eine Zeile je Charakter");
  const chars = await db(p, "characters"), jo = chars.find(c => /Talschmidt/.test(c.name)); const row = p.locator('[data-assign="' + jo.id + '"]');
  await row.locator("select").selectOption(P1ID); await row.getByRole("button", { name: "Zuordnung speichern" }).click(); await waitToast(p, /Zuordnung gespeichert/);
  assert.equal((await db(p, "characters")).find(c => c.id === jo.id).owner_id, P1ID);
  await row.locator("select").selectOption(""); await p.locator('[data-assign="' + jo.id + '"]').getByRole("button", { name: "Zuordnung speichern" }).click(); await waitToast(p, /Zuordnung gespeichert/);
  assert.equal((await db(p, "characters")).find(c => c.id === jo.id).owner_id, null);
  await nav(p, "Charaktere"); await p.waitForTimeout(300); assert.ok(!(await p.locator(".cards .pc h3").allInnerTexts()).some(t => /Talschmidt/.test(t)), "ohne Spieler nicht in der Liste"); return p;
});
T("U353b", "Karte", "Verbindungsmodus: Zwei Knoten nacheinander antippen öffnet das Formular mit Von und Nach vorbelegt; erneutes Antippen desselben Knotens bricht ab; nur in Bearbeitung sichtbar", async () => {
  const p = await openApp("player", "map", { wait: 1800 });
  assert.equal(await p.getByRole("button", { name: "Verbindung per Antippen", exact: true }).isVisible(), false, "in Ansicht kein Verbindung per Antippen");
  await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await p.getByRole("button", { name: "Verbindung per Antippen", exact: true }).click();
  const names = await cyEval(p, cy => cy.nodes().slice(0, 2).map(n => n.data("label")));
  const before = await cyEval(p, cy => cy.edges().length);
  await tapNode(p, names[0]); await tapNode(p, names[0]); await p.waitForTimeout(300); assert.equal(await p.locator("#ef-from").count(), 0, "gleicher Knoten bricht ab");
  await tapNode(p, names[0]); assert.equal(await p.locator("#ef-from").count(), 0, "nach dem ersten Tipp noch kein Formular"); await tapNode(p, names[1]); await p.waitForTimeout(300);
  assert.equal(await p.locator("#ef-from option:checked").innerText(), names[0]); assert.equal(await p.locator("#ef-to option:checked").innerText(), names[1]);
  await p.fill("#ef-label", "kennt"); await mp(p).getByRole("button", { name: "Speichern" }).click(); await p.waitForTimeout(700);
  assert.equal(await cyEval(p, cy => cy.edges().length), before + 1, "Verbindung angelegt");
  await p.getByRole("button", { name: "Ansicht", exact: true }).click(); assert.equal(await p.getByRole("button", { name: "Verbindung per Antippen", exact: true }).isVisible(), false); return p;
});
T("U354", "Storyteller", "Spielerart: Basic oder Optional je Mitglied (Gruppe); optionale Spieler zählen beim Termin nur, wenn der ST sie in der Session hinzufügt; Spieler sehen die Auswahl nicht", async () => {
  const d = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), BEA = "33333333-3333-3333-3333-333333333333";
  const p = await openApp("st", "start"); await p.evaluate(([d, id]) => { window.__db.sessions.push({ number: 2, title: "Kieler Woche", play_date: d }); window.__db.profiles.push({ id, display_name: "Bea", role: "player" }); }, [d, BEA]);
  await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Gruppe").click(); await p.waitForTimeout(800);
  assert.equal(await p.locator('[data-kind="' + BEA + '"]').inputValue(), "basic", "Standard ist Basic"); assert.equal(await p.locator('[data-kind="' + STID + '"]').isDisabled(), true, "ST hat keine Spielerart");
  await p.locator('[data-kind="' + BEA + '"]').selectOption("optional"); await p.locator('[data-profile="' + BEA + '"]').getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert/);
  assert.equal((await db(p, "profiles")).find(x => x.id === BEA).player_kind, "optional");
  await nav(p, "Übersicht"); await p.waitForTimeout(500); assert.equal(await p.locator('[data-rsvp="2"] [data-rsvp-count]').getAttribute("data-rsvp-count"), "0/0/0/2", "Bea ohne Hinzufügen nicht gezählt");
  await nav(p, "Sessions"); await sesOpen(p); await p.waitForTimeout(600); const cb = p.locator('[data-attendees="2"] [data-attendee="' + BEA + '"]'); assert.equal(await p.locator('[data-attendee="' + P1ID + '"]').count(), 0, "nur optionale Spieler stehen zur Wahl");
  await cb.check(); await waitToast(p, /Bea hinzugefügt/); assert.deepEqual((await db(p, "session_attendees")).map(a => a.session_number + ":" + a.user_id), ["2:" + BEA]);
  await nav(p, "Übersicht"); await p.waitForTimeout(500); assert.equal(await p.locator('[data-rsvp="2"] [data-rsvp-count]').getAttribute("data-rsvp-count"), "0/0/0/3", "mit Hinzufügen gezählt");
  await nav(p, "Sessions"); await sesOpen(p); await p.waitForTimeout(600); await p.locator('[data-attendees="2"] [data-attendee="' + BEA + '"]').uncheck(); await waitToast(p, /Bea herausgenommen/); assert.equal((await db(p, "session_attendees")).length, 0);
  const q = await openApp("player", "sessions/1"); await q.waitForTimeout(500); assert.equal(await q.locator("[data-attendees]").count(), 0, "Spieler sehen die Auswahl nicht"); return p;
});
T("U370", "Charaktere", "Schnellleiste: „heilen“ nimmt oberflächlichen, „schwer heilen“ schweren Schaden weg; ohne passenden Schaden sind die Knöpfe gesperrt", async () => {
  const p = await openApp("player", "chars", { init: DIE_INIT }); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(400);
  const q = p.locator("[data-quickbar]"), n = (cls) => q.locator('[data-quick-boxes="Health"] .' + cls).count();
  const hs = q.getByRole("button", { name: "Health 1 oberflächlich heilen" }), ha = q.getByRole("button", { name: "Health 1 schweren Schaden heilen" });
  assert.equal(await n("s1"), 1); assert.equal(await n("s2"), 1); assert.equal(await ha.isEnabled(), true);
  await ha.click(); await p.waitForTimeout(150); assert.equal(await n("s2"), 0, "schwer geheilt"); assert.equal(await n("s1"), 1, "oberflächlich bleibt"); assert.equal(await ha.isDisabled(), true, "nichts Schweres mehr");
  await hs.click(); await p.waitForTimeout(150); assert.equal(await n("s1"), 0); assert.equal(await hs.isDisabled(), true, "nichts Oberflächliches mehr"); return p;
});
T("U371", "Dokumente", "PDF-Vorschau: Die Karte zeigt die erste Seite der PDF-Datei auf einer Leinwand mit Inhalt", async () => {
  const p = await openApp("player", "docs", { wait: 300 });
  await p.evaluate(() => { for (const n of ["Ein PDF"]) window.__db.documents.push({ id: crypto.randomUUID(), title: n, description: "", storage_path: "x/" + n + ".pdf", file_name: n + ".pdf", content_type: "application/pdf", size_bytes: 1, draft: false, uploader_id: "11111111-1111-1111-1111-111111111111", created_at: new Date().toISOString() }); });
  await p.goto("https://kbn.test/#chars"); await p.goto("https://kbn.test/#docs"); await p.waitForTimeout(2500);
  const c = p.locator('.doc[data-doc]:has-text("Ein PDF") canvas[data-pdf-preview]'); assert.equal(await c.count(), 1, "Leinwand da");
  const dark = await c.evaluate(cv => { const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 100) n++; return n; }); assert.ok(dark > 50, "Text gerendert: " + dark); return p;
});
T("U467", "Dokumente", "1.118.0: Tags beim Tippen vervollständigen: vorhandene Tags erscheinen, bereits eingetragene nicht, Tipp (Handy) und Pfeiltasten mit Enter übernehmen den Tag samt Komma", async () => {
  const p = await openApp("player", "docs", { wait: 300, viewport: { width: 390, height: 844 } });
  await p.evaluate(() => { const mk = (n, folder, tags) => window.__db.documents.push({ id: crypto.randomUUID(), title: n, description: "", storage_path: "x/" + n + ".txt", file_name: n + ".txt", content_type: "text/plain", size_bytes: 1, draft: false, uploader_id: "22222222-2222-2222-2222-222222222222", folder, tags, created_at: new Date().toISOString() }); mk("Karte Nord", "Karten", ["Kiel", "Nord"]); mk("Karte Süd", "Karten", ["Kiel"]); mk("Brief", "", ["Nord"]); });
  await p.goto("https://kbn.test/#chars"); await p.goto("https://kbn.test/#docs"); await p.waitForTimeout(500);
  await p.locator('.doc:has-text("Brief") button:has-text("Bearbeiten")').click();
  const opts = () => p.locator("[data-tag-suggest] [data-tag-option]").allTextContents();
  await p.fill("#doc-tags", "N"); assert.deepEqual(await opts(), ["#Nord"], "Wortanfang");
  await p.fill("#doc-tags", "Nord, K"); assert.deepEqual(await opts(), ["#Kiel"], "nur das Fragment nach dem Komma, Nord ist schon eingetragen");
  await p.locator('[data-tag-option="Kiel"]').tap().catch(() => p.locator('[data-tag-option="Kiel"]').click()); await p.waitForTimeout(100);
  assert.equal(await p.inputValue("#doc-tags"), "Nord, Kiel, ", "Tag übernommen, Komma angehängt");
  await p.fill("#doc-tags", "i"); await p.press("#doc-tags", "ArrowDown"); await p.press("#doc-tags", "Enter");
  assert.match(await p.inputValue("#doc-tags"), /^Kiel, $/, "Pfeiltaste und Enter");
  await p.fill("#doc-tags", "zzz"); assert.equal(await p.locator("[data-tag-suggest]").count(), 0, "kein Treffer, keine Liste");
  await p.fill("#doc-tags", "Ni"); await p.waitForTimeout(100);
  const r = await p.evaluate(() => { const u = document.querySelector("[data-tag-suggest]"); return u && { w: u.getBoundingClientRect().right <= innerWidth }; }); assert.ok(!r || r.w, "Liste im Bild");
  await p.fill("#doc-folder", "ka"); assert.deepEqual(await p.locator('[data-tag-option][data-tag-kind="folder"]').allTextContents(), ["Karten"], "Ordner-Vorschlag");
  await p.locator('[data-tag-option="Karten"]').click(); assert.equal(await p.inputValue("#doc-folder"), "Karten", "Ordner übernommen"); assert.equal(await p.locator("[data-tag-suggest]").count(), 0, "Liste zu");
  return p;
});
T("U468", "Charaktere", "1.118.3: Würfelfeld am Handy: Disziplin und Modifikator stehen auf einer Linie (Beschriftung und Feld), Hinweise fangen keine Tipps ab", async () => {
  const p = await openApp("player", "chars", { viewport: { width: 390, height: 800 }, touch: true }); await nav(p, "Charaktere"); await p.locator(".pc").first().click(); await p.waitForTimeout(400);
  const m = await p.evaluate(() => { const t = s => document.querySelector(s).getBoundingClientRect(); return { l1: t('label[for="dice-disc"]').top, l2: t('label[for="dice-mod"]').top, f1: t("#dice-disc").top, f2: t("#dice-mod").top, h1: t("#dice-disc").height, h2: t("#dice-mod").height }; });
  assert.ok(Math.abs(m.l1 - m.l2) < 1.5 && Math.abs(m.f1 - m.f2) < 1.5 && Math.abs(m.h1 - m.h2) < 1.5, "Disziplin und Modifikator auf einer Linie: " + JSON.stringify(m));
  await p.evaluate(() => { const d = document.createElement("div"); d.className = "toast"; d.id = "t-probe"; d.textContent = "Probe"; document.body.append(d); });
  assert.equal(await p.locator("#t-probe").evaluate(e => getComputedStyle(e).pointerEvents), "none"); return p;
});
T("U469", "Charaktere", "1.120.0: Frenzy-Widerstand und Remorse am Bogen, auch in der Ansicht: Pool aus Bogen, Wurf im Protokoll ohne Hunger-Würfel, Remorse trägt Folgen erst nach Tipp ein (Stains weg, bei Fehlschlag Humanity −1), Rückgängig stellt sie wieder her", async () => {
  const p = await openApp("st", "chars", { init: DIE_INIT }); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(400);
  await p.getByRole("button", { name: "Stain 1", exact: true }).click(); await p.getByRole("button", { name: "Stain 2", exact: true }).click(); await p.waitForTimeout(200);
  assert.ok(await p.locator('h4[data-humanity="7"][data-stains="2"]').count());
  const ck = p.locator('[data-checks]'); await ck.locator("summary").click();
  assert.match(await ck.locator('[data-check-pool="frenzy"]').innerText(), /Humanity 7 ÷ 3 = 2 · keine Hunger-Würfel/);
  assert.match(await ck.locator('[data-check-pool="remorse"]').innerText(), /Pool 1 · .*Humanity 7 − Stains 2/);
  await p.evaluate(() => { window.__die = 9; }); await ck.locator('[data-check-roll="frenzy"]').click(); await p.waitForTimeout(300);
  assert.equal(await ck.locator('[data-check-verdict="frenzy"]').innerText(), "Kritischer Erfolg"); assert.equal(await ck.locator(".die.hunger").count(), 0);
  await p.evaluate(() => { window.__die = 0; }); await ck.locator('[data-check-roll="frenzy"]').click(); assert.equal(await ck.locator('[data-check-verdict="frenzy"]').innerText(), "Raserei");
  const rolls = await db(p, "dice_rolls"); assert.ok(rolls.every(r => r.hunger_dice.length === 0) && /^Frenzy-Widerstand/.test(rolls[0].label), "im Protokoll, ohne Hunger");
  await ck.locator('[data-check-roll="remorse"]').click(); await p.waitForTimeout(300);
  assert.equal(await ck.locator('[data-check-verdict="remorse"]').innerText().then(t => t.split(" · ")[0]), "Das Biest gewinnt");
  assert.ok(await p.locator('h4[data-humanity="7"][data-stains="2"]').count(), "ohne Tipp ändert sich nichts");
  await ck.locator("[data-check-apply]").click(); await p.waitForTimeout(300); assert.ok(await p.locator('h4[data-humanity="6"][data-stains="0"]').count(), "Humanity −1, Stains weg");
  await ck.locator("[data-check-undo]").click(); assert.ok(await p.locator('h4[data-humanity="7"][data-stains="2"]').count(), "Rückgängig");
  await p.evaluate(() => { window.__die = 9; }); await ck.locator('[data-check-roll="remorse"]').click(); await ck.locator("[data-check-apply]").click(); await p.waitForTimeout(300);
  assert.ok(await p.locator('h4[data-humanity="7"][data-stains="0"]').count(), "Erfolg: Humanity bleibt, Stains weg"); assert.equal(await ck.locator('[data-check-roll="remorse"]').isDisabled(), true, "ohne Stains kein Remorse"); return p;
});
T("U378", "Dokumente", "Ordner und Tags: beim Hochladen setzen, nach Ordner und Tags filtern (mehrere Tags gelten zusammen), am Dokument nachträglich ändern, Filter zurücksetzen", async () => {
  const p = await openApp("player", "docs", { wait: 300 });
  await p.evaluate(() => { const mk = (n, folder, tags) => window.__db.documents.push({ id: crypto.randomUUID(), title: n, description: "", storage_path: "x/" + n + ".txt", file_name: n + ".txt", content_type: "text/plain", size_bytes: 1, draft: false, uploader_id: "22222222-2222-2222-2222-222222222222", folder, tags, created_at: new Date().toISOString() }); mk("Karte Nord", "Karten", ["Kiel", "Nord"]); mk("Karte Süd", "Karten", ["Kiel"]); mk("Brief", "", ["Nord"]); });
  await p.goto("https://kbn.test/#chars"); await p.goto("https://kbn.test/#docs"); await p.waitForTimeout(500);
  const titles = async () => (await p.locator(".docs .doc strong").allTextContents()).sort();
  assert.deepEqual(await titles(), ["Brief", "Karte Nord", "Karte Süd"], "ohne Filter alle");
  await p.locator('[data-doc-filter] [data-f="Karten"]').click(); assert.deepEqual(await titles(), ["Karte Nord", "Karte Süd"], "Ordner Karten");
  await p.locator('[data-doc-filter] [data-t="Nord"]').click(); assert.deepEqual(await titles(), ["Karte Nord"], "Ordner und Tag zusammen");
  await p.locator("[data-filter-reset]").click(); assert.equal((await titles()).length, 3, "zurückgesetzt");
  await p.locator('[data-doc-filter] [data-f="none"]').click(); assert.deepEqual(await titles(), ["Brief"], "ohne Ordner");
  await p.locator('[data-doc-filter] [data-f="all"]').click();
  // nachträglich ändern
  await p.locator('.doc:has-text("Brief") button:has-text("Bearbeiten")').click();
  await p.fill("#doc-folder", "Briefe"); await p.fill("#doc-tags", "Post, Nord , post"); await p.getByRole("button", { name: "Speichern" }).click(); await p.waitForTimeout(400);
  const row = await p.evaluate(() => { const r = window.__db.documents.find(x => x.title === "Brief"); return { f: r.folder, t: r.tags }; });
  assert.equal(row.f, "Briefe"); assert.deepEqual(row.t, ["Post", "Nord"]);
  assert.equal(await p.locator('[data-doc-filter] [data-f="Briefe"]').count(), 1, "neuer Ordner in der Leiste");
  // Hochladen mit Ordner und Tags
  await p.setInputFiles("#up-file", { name: "neu.txt", mimeType: "text/plain", buffer: Buffer.from("hallo") });
  await p.fill("#up-title", "Neu"); await p.fill("#up-folder", "Briefe"); await p.fill("#up-tags", "Neu, Post"); await p.getByRole("button", { name: "Hochladen" }).click(); await p.waitForTimeout(500);
  const neu = await p.evaluate(() => { const r = window.__db.documents.find(x => x.title === "Neu"); return r && { f: r.folder, t: r.tags }; });
  assert.deepEqual(neu, { f: "Briefe", t: ["Neu", "Post"] }); return p;
});
T("U372", "Handy 390 px", "UX 1.59.0: Bogen am Handy mit nur Würfeln, Schnellleiste und Zustand offen, Wahl bleibt; Reiterleiste unten; Karten mit Willpower; Legende zu; Spielabend mit Coterie vor den Szenen", async () => {
  const p = await openApp("st", "chars", { viewport: PHONE }); await p.locator("button.pc").first().click(); await p.waitForTimeout(400);
  const open = n => p.locator('details.sec-fold[data-sec="' + n + '"]').evaluate(e => e.open);
  assert.equal(await open("Schnellleiste"), true); assert.equal(await open("Zustand"), true); assert.equal(await open("Attribute"), false, "Attribute zu"); assert.equal(await open("Notizen"), false, "Notizen zu");
  await p.locator('details.sec-fold[data-sec="Attribute"] > summary').click(); assert.equal(await open("Attribute"), true);
  await p.waitForTimeout(300); assert.ok(!(await p.evaluate(() => localStorage.getItem("kbn-sheet-fold"))).includes("Attribute"), "Wahl im Speicher"); await p.goto("https://kbn.test/#chars"); await p.waitForTimeout(500); await p.locator("button.pc").first().click(); await p.waitForTimeout(500); assert.equal(await open("Attribute"), true, "Wahl bleibt");
  const nav = await p.locator("nav.tabs").evaluate(e => { const r = e.getBoundingClientRect(); return { b: Math.round(r.bottom), h: innerHeight, pos: getComputedStyle(e).position }; });
  assert.equal(nav.pos, "fixed"); assert.ok(Math.abs(nav.b - nav.h) <= 12, "Reiterleiste unten (schwebende Leiste mit Abstand): " + JSON.stringify(nav));
  await p.goto("https://kbn.test/#start"); await p.waitForTimeout(700); { const kt = await p.locator(".pc").first().innerText(); assert.match(kt, /willpower/i); assert.doesNotMatch(kt, /willpower \d/i, "Karten ohne Zahlen seit 1.77.6"); }
  await p.goto("https://kbn.test/#st"); await p.waitForTimeout(500); await p.goto("https://kbn.test/#map"); await p.waitForTimeout(900);
  assert.equal(await p.locator("details.legend-fold").evaluate(e => e.open), false, "Legende am Handy zu");
  await p.goto("https://kbn.test/#play"); await p.waitForTimeout(1200);
  const ys = await p.evaluate(() => ["[data-play-coterie]", "[data-play-clock]", ".play-main"].map(s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top : null; }));
  assert.ok(ys.every(v => v != null) && ys[0] < ys[1] && ys[1] < ys[2], "Reihenfolge Coterie, Uhr, Szenen: " + ys.join(", ")); return p;
});
T("U373", "Zugänglichkeit", "UX 1.60.0: Sprunglink setzt den Fokus in den Inhalt ohne die Adresse zu ändern; Handy: Reiter mindestens 48 px, Fokus-Abstand unten, Unterreiter einzeilig; Kästchen und Auswahlkästchen mindestens 24 px", async () => {
  const p = await openApp("st", "play", { viewport: PHONE, wait: 1000 });
  const hash0 = await p.evaluate(() => location.hash); await p.keyboard.press("Tab"); assert.equal(await p.evaluate(() => document.activeElement.id), "skip-link", "erster Tab-Stopp");
  await p.keyboard.press("Enter"); assert.equal(await p.evaluate(() => document.activeElement.id), "main"); assert.equal(await p.evaluate(() => location.hash), hash0, "Adresse unverändert");
  const m = await p.evaluate(() => ({ nav: Math.min(...[...document.querySelectorAll("nav.tabs button")].map(b => b.getBoundingClientRect().height).filter(v => v > 0)), pad: parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom), tabs: (() => { const t = [...document.querySelectorAll(".st-tabs button")].map(b => Math.round(b.getBoundingClientRect().top)); return new Set(t).size; })() }));
  assert.ok(m.nav >= 47.5, "Reiter " + m.nav); assert.ok(m.pad >= 60, "scroll-padding-bottom " + m.pad); assert.equal(m.tabs, 1, "Unterreiter einzeilig");
  const d = await openApp("st", "play", { wait: 1000 }); const sz = await d.evaluate(() => [...document.querySelectorAll(".boxes button")].map(b => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)));
  assert.ok(sz.length > 0 && sz.every(v => v >= 24), "Kästchen " + sz.join(",")); await d.close(); return p;
});
T("U380", "Storyteller", "Sicherung wiederherstellen: Datei wählen löst nur den Trockenlauf aus, die Vorschau zeigt neu/überschrieben mit Beispielen, erst „Jetzt einspielen“ (mit Rückfrage) schreibt; falsche Datei und Fehler werden gemeldet; Spieler sehen den Block nicht", async () => {
  const p = await openApp("st", "st/group");
  const good = { name: "s.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ format: "kbn-backup/1", created_at: "2026-12-01T00:00:00Z", tables: { wiki_pages: [] } })) };
  await p.setInputFiles("#restore-file", { name: "x.json", mimeType: "application/json", buffer: Buffer.from("kein json") }); await p.waitForTimeout(300); assert.match(await p.locator('[data-admin="restore"]').innerText(), /kein gültiges JSON/);
  await p.setInputFiles("#restore-file", { name: "y.json", mimeType: "application/json", buffer: Buffer.from('{"format":"anders","tables":{}}') }); await p.waitForTimeout(300); assert.match(await p.locator('[data-admin="restore"]').innerText(), /keine Sicherung dieser Seite/);
  assert.equal((await p.evaluate(() => window.__rpcs || [])).length, 0, "falsche Dateien erreichen die Datenbank nicht");
  await p.setInputFiles("#restore-file", good); await p.locator('[data-restore="summary"]').waitFor();
  assert.deepEqual(await p.evaluate(() => window.__rpcs), [{ name: "restore_backup", apply: false, format: "kbn-backup/1" }], "nur Trockenlauf");
  assert.match(await p.locator('[data-restore="summary"]').innerText(), /1 Einträge wären neu, 1 würden überschrieben\. Es wurde nichts geändert/);
  const row = p.locator('[data-restore-row="wiki_pages"]'); assert.match(await row.innerText(), /3\s+1\s+1\s+1/); assert.match(await row.innerText(), /neu: Seite A · geändert: Seite B/); assert.equal(await p.locator('[data-restore-row="sessions"]').count(), 0, "leere Tabellen ausgeblendet"); assert.match(await p.locator('[data-admin="restore"]').innerText(), /fehlen: scenes/);
  await p.locator('[data-restore="apply"]').click(); await p.locator("dialog[data-ask]").getByRole("button", { name: "Abbrechen" }).click(); await p.waitForTimeout(200); assert.equal((await p.evaluate(() => window.__rpcs)).length, 1, "Abbrechen schreibt nicht");
  await p.evaluate(() => { window.__RESTORE_FAIL = "insert or update on table \"session_notes\" violates foreign key (Tabelle session_notes)"; });
  await p.locator('[data-restore="apply"]').click(); await p.locator("dialog[data-ask]").getByRole("button", { name: "Jetzt einspielen" }).click(); await p.locator('[data-restore="error"]').waitFor(); assert.match(await p.locator('[data-restore="error"]').innerText(), /Nichts wurde geändert\. Fehler: .*session_notes/);
  await p.evaluate(() => { window.__RESTORE_FAIL = null; }); await p.setInputFiles("#restore-file", good); await p.locator('[data-restore="summary"]').waitFor();
  await p.locator('[data-restore="apply"]').click(); await p.locator("dialog[data-ask]").getByRole("button", { name: "Jetzt einspielen" }).click(); await p.locator('[data-restore="done"]').waitFor();
  assert.match(await p.locator('[data-restore="done"]').innerText(), /Wiederhergestellt: 1 neu, 1 überschrieben/);
  assert.deepEqual((await p.evaluate(() => window.__rpcs)).map(r => r.apply), [false, true, false, true]);
  const q = await openApp("player", "start"); await q.evaluate(() => { location.hash = "#st/group"; }); await q.waitForTimeout(500); assert.equal(await q.locator("#restore-file").count(), 0); await q.close(); return p;
});
T("U379", "Storyteller", "Kontoverwaltung 1.64.0: Konten mit Benutzername, Sperren und Entsperren (nicht das eigene), Passwort setzen, neues Konto anlegen mit Prüfung; ohne erreichbare Function bleibt der alte Weg", async () => {
  const ST = "11111111-1111-1111-1111-111111111111", P1 = "22222222-2222-2222-2222-222222222222";
  const init = `window.__calls = []; window.__banned = false; window.__ACCT = async b => { window.__calls.push(b); if (b.action === "list") return { data: { users: [{ id: "${ST}", username: "roland", banned: false }, { id: "${P1}", username: "lukas", banned: window.__banned }] }, error: null }; if (b.action === "ban") window.__banned = true; if (b.action === "unban") window.__banned = false; if (b.action === "create" && b.username === "doppelt") return { data: null, error: { context: { json: async () => ({ message: "Diesen Benutzernamen gibt es schon." }) } } }; return { data: { ok: true }, error: null }; };`;
  const p = await openApp("st", "st/group", { init });
  const calls = () => p.evaluate(() => window.__calls);
  const mine = p.locator(`[data-acct="${ST}"]`), row = p.locator(`[data-acct="${P1}"]`);
  assert.match(await mine.locator("label").innerText(), /roland/); assert.equal(await mine.getByRole("button", { name: "Sperren" }).count(), 0, "eigenes Konto nicht sperrbar");
  await row.getByRole("button", { name: "Passwort setzen" }).click(); await waitToast(p, /mindestens 8 Zeichen/);
  await row.locator("input[type=password]").fill("geheim123"); await row.getByRole("button", { name: "Passwort setzen" }).click(); await waitToast(p, /Passwort gesetzt\./);
  assert.deepEqual((await calls()).find(c => c.action === "set_password"), { action: "set_password", id: P1, password: "geheim123" });
  await row.getByRole("button", { name: "Sperren" }).click(); await p.getByRole("button", { name: "Ja, sperren" }).click(); await waitToast(p, /Konto gesperrt\./);
  assert.match(await p.locator(`[data-acct="${P1}"] label`).innerText(), /gesperrt/); await p.locator(`[data-acct="${P1}"]`).getByRole("button", { name: "Entsperren" }).click(); await waitToast(p, /Konto entsperrt\./);
  await p.fill("#na-user", "A!"); await p.fill("#na-name", "Anna"); await p.fill("#na-pw", "geheim123"); await p.getByRole("button", { name: "Konto anlegen", exact: true }).click(); await waitToast(p, /Benutzername: 3 bis 32/);
  await p.fill("#na-user", "doppelt"); await p.getByRole("button", { name: "Konto anlegen", exact: true }).click(); await waitToast(p, /gibt es schon/);
  await p.fill("#na-user", " Anna "); await p.selectOption("#na-kind", "optional"); await p.getByRole("button", { name: "Konto anlegen", exact: true }).click(); await waitToast(p, /Konto angelegt\. Benutzername: anna/);
  assert.deepEqual((await calls()).filter(c => c.action === "create").pop(), { action: "create", username: "anna", password: "geheim123", display_name: "Anna", role: "player", player_kind: "optional" });
  await p.close();
  const q = await openApp("st", "st/group"); assert.equal(await q.locator("[data-admin=newaccount]").count(), 0); assert.equal(await q.locator("[data-acct]").count(), 0); assert.equal(await q.locator("[data-admin=newprofile]").count(), 1, "alter Weg bleibt"); return q;
});
T("U374", "Handy 390 px", "UX 1.61.0: untere Leiste mit vier Zielen plus Mehr (Spieler: Karte, ST: Storyteller), Mehr-Blatt öffnet Wiki und schließt per Esc; Statusleiste im Bogen; Würfelaktionen des ST oberhalb des Protokolls; Kartenwerkzeuge in einer Schublade", async () => {
  const vis = p => p.evaluate(() => [...document.querySelectorAll("#nav button")].filter(b => b.getBoundingClientRect().width > 0).map(b => b.textContent));
  const a = await openApp("player", "start", { viewport: PHONE }); assert.deepEqual(await vis(a), ["Übersicht", "Charaktere", "Sessions", "Spielerkarte", "Mehr"]);
  await a.locator("#nav .nav-mehr").click(); assert.equal(await a.locator("#more-sheet").isVisible(), true); assert.ok(await a.locator("#more-sheet button", { hasText: "Wiki" }).isVisible());
  await a.keyboard.press("Escape"); assert.equal(await a.locator("#more-sheet").isVisible(), false, "Esc schließt");
  await a.locator("#nav .nav-mehr").click(); await a.locator("#more-sheet button", { hasText: "Wiki" }).click(); await a.waitForTimeout(400); assert.equal(await a.evaluate(() => location.hash.startsWith("#wiki")), true);
  assert.ok(await a.locator("#nav .nav-mehr.active").count(), "Mehr trägt den aktuellen Bereich");
  await a.goto("https://kbn.test/#chars"); await a.waitForTimeout(500); await a.locator("button.pc").first().click(); await a.waitForTimeout(500);
  assert.equal(await a.locator("[data-status-strip]").count(), 1, "Statusleiste"); assert.match(await a.locator("[data-status-strip]").innerText(), /hunger/i); await a.close();
  const b = await openApp("st", "start", { viewport: PHONE }); assert.deepEqual(await vis(b), ["Übersicht", "Charaktere", "Sessions", "Storyteller", "Mehr"]);
  await b.goto("https://kbn.test/#dice"); await b.waitForTimeout(900);
  const pos = await b.evaluate(() => ({ log: document.querySelector("[data-dice-log]").getBoundingClientRect().top, st: document.querySelector("[data-st-dice]").getBoundingClientRect().top }));
  assert.ok(pos.st > 0 && pos.st < pos.log, "Würfelaktionen oben, Protokoll darunter " + JSON.stringify(pos)); assert.equal(await b.locator("details.st-dice-fold").count(), 0);
  await b.goto("https://kbn.test/#st"); await b.waitForTimeout(900); assert.equal(await b.locator(".more-menu .more-btn").count(), 1, "Werkzeuge-Schublade"); return b;
});
T("U375", "Würfelprotokoll", "UX 1.61.0 (V2): Spieler haben keinen Reiter Würfel, der Bogen zeigt das Protokoll der Gruppe mit Link auf das ganze Protokoll; der ST behält den Reiter", async () => {
  const p = await openApp("player", "chars"); assert.equal(await p.locator("#nav button", { hasText: /^Würfel$/ }).count(), 0, "kein Würfel-Reiter für Spieler");
  await p.locator("button.pc").first().click(); await p.waitForTimeout(600);
  assert.equal(await p.locator("[data-sheet-rolllog]").count(), 1, "Protokoll im Bogen"); await p.locator("[data-sheet-rolllog] button", { hasText: "Ganzes Protokoll" }).click(); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => location.hash), "#dice", "Link öffnet den Bereich");
  const s = await openApp("st", "start"); assert.equal(await s.locator("#nav button", { hasText: /^Würfel$/ }).count(), 1, "ST behält den Würfel-Reiter"); await s.close(); return p;
});
T("U376", "Handy 390 px", "Wischen mit Animation (1.61.0): Der Inhalt folgt dem Finger, rastet beim Loslassen ein und wechselt den Bereich; zu kurzer Zug springt zurück; mit 'Bewegung reduzieren' wird nur gewechselt", async () => {
  const p = await openApp("player", "chars", { viewport: PHONE, touch: true, motion: true }); await p.waitForTimeout(500);
  const c = await p.context().newCDPSession(p), pt = (x, y) => [{ x, y, id: 1 }], tf = () => p.evaluate(() => document.getElementById("main").style.transform);
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(300, 500) });
  for (let i = 1; i <= 3; i++) await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(300 - i * 40, 500) });
  assert.match(await tf(), /translateX\(-/, "folgt dem Finger: " + await tf()); assert.equal(await p.evaluate(() => document.getElementById("main").classList.contains("swiping")), true);
  await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(60, 500) }); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(900);
  assert.match(await p.evaluate(() => location.hash), /^#sessions/, "wechselt zum nächsten Bereich"); assert.equal(await tf(), "", "Transform nach dem Einrasten zurückgesetzt");
  // zu kurz: springt zurück
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(300, 500) }); await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(260, 500) }); await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(250, 500) });
  await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(500);
  assert.match(await p.evaluate(() => location.hash), /^#sessions/, "kein Wechsel"); assert.equal(await tf(), "", "zurückgesprungen");
  const r = await openApp("player", "chars", { viewport: PHONE, touch: true }); await r.waitForTimeout(400);
  const c2 = await r.context().newCDPSession(r); await c2.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(300, 500) }); await c2.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(240, 500) });
  assert.equal(await r.evaluate(() => document.getElementById("main").style.transform), "", "reduzierte Bewegung: keine Verschiebung"); await c2.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await r.close(); return p;
});
const RULES_INIT = "window.__RULES = " + JSON.stringify([
  { slug: "hunger", titel: "Hunger", kategorie: "vampire", quellen: ["V5 Grundregelwerk S. 205"], stand: "2026-12-11", status: "geprüft", text: "## Hunger steigt\nBei jedem **Rouse Check** kann der Hunger steigen, siehe [[frenzy|Frenzy und Furor]].\n\n| Hunger | Wirkung |\n|---|---|\n| 1 | ruhig |\n| 5 | Frenzy droht |" },
  { slug: "frenzy", titel: "Frenzy und Furor", kategorie: "vampire", quellen: ["V5 Grundregelwerk S. 219"], stand: "2026-12-11", status: "entwurf", text: "Wer provoziert wird, verfällt dem Frenzy. Zurück zu [[hunger]]." },
  { slug: "willenskraft", titel: "Willenskraft", kategorie: "regeln", quellen: [], stand: "", status: "", text: "Neuwurf kostet 1 Willenskraft." },
]);
T("U381", "Spielabend", "Regelkarte 1.67.0: lädt erst beim Suchen, findet nach Titel und Text, zeigt Buch und Seite, Tabelle und Verweise, Zurück; Fehlerhinweis; nur ST", async () => {
  const p = await openApp("st", "play", { wait: 1000, init: RULES_INIT }); const card = p.locator('[data-play-rules]');
  assert.equal(await card.count(), 1); assert.match(await card.locator(".rules-out").innerText(), /^\s*$/, "vor der Suche nichts geladen");
  await p.locator("#rules-q").fill("hunger"); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => (window.__invokes || []).length), 0, "direkt aus der Datenbank, ohne Function");
  const hits = await p.locator("[data-rules-hit]").evaluateAll(l => l.map(e => e.dataset.rulesHit)); assert.equal(hits[0], "hunger"); assert.ok(hits.includes("frenzy"), "Text-Treffer");
  assert.match(await card.locator('[data-rules-hit="hunger"]').innerText(), /V5 Grundregelwerk S\. 205/);
  await card.locator('[data-rules-hit="hunger"]').click();
  assert.match(await card.locator("[data-rules-source]").innerText(), /^Quelle: V5 Grundregelwerk S\. 205$/);
  assert.equal(await card.locator(".rules-table tbody tr").count(), 2); assert.equal(await card.locator(".rules-table th").count(), 2);
  await card.locator('[data-rules-link="frenzy"]').click(); assert.equal(await card.locator("[data-rules-page]").getAttribute("data-rules-page"), "frenzy");
  assert.match(await card.locator("[data-rules-source]").innerText(), /S\. 219 · Entwurf im Brain/);
  await card.locator("[data-rules-back]").click(); assert.equal(await card.locator("[data-rules-page]").getAttribute("data-rules-page"), "hunger");
  await card.locator("[data-rules-back]").click(); assert.ok(await card.locator("[data-rules-hit]").count() >= 2, "zurück zur Trefferliste");
  await card.locator('[data-rules-chip="Willenskraft"]').click(); await p.waitForTimeout(300); assert.equal(await p.locator("#rules-q").inputValue(), "Willenskraft");
  assert.match(await card.locator('[data-rules-hit="willenskraft"]').innerText(), /Quelle nicht angegeben/);
  await p.locator("#rules-q").fill("zzzzz"); await p.waitForTimeout(400); assert.equal(await card.locator("[data-rules-none]").count(), 1);
  const e = await openApp("st", "play", { wait: 800, init: "window.__FAIL = ['brain_cache']" }); await e.locator("#rules-q").focus(); await e.waitForTimeout(500);
  assert.match(await e.locator('[data-play-rules] [role="alert"]').innerText(), /Regeln konnten nicht gelesen werden: relation "brain_cache"/); await e.close();
  const q = await openApp("player", "play"); assert.equal(await q.locator("[data-play-rules]").count(), 0); await q.close(); return p;
});
const FAKE_SW = `Object.defineProperty(navigator, "serviceWorker", { value: { register: async () => ({ pushManager: { getSubscription: async () => null } }), addEventListener() {} } }); Object.defineProperty(Notification, "permission", { get: () => "default" });`;
T("U382", "App und Push", "1.68.0: Manifest und Symbole vorhanden, Seite verweist darauf; Service Worker wird geladen; Menü bietet Benachrichtigungen an; ST sieht beim Session-Datum das Push-Häkchen, Spieler nicht", async () => {
  const p = await openApp("st", "sessions/1", { wait: 1000, init: FAKE_SW });
  const man = await p.evaluate(async () => { const l = document.querySelector('link[rel="manifest"]'); const r = await fetch(l.href); return { href: l.getAttribute("href"), j: await r.json(), theme: document.querySelector('meta[name="theme-color"]').content, apple: !!document.querySelector('link[rel="apple-touch-icon"]') }; });
  assert.equal(man.href, "./manifest.webmanifest"); assert.equal(man.j.display, "standalone"); assert.equal(man.j.name, "Kiel by Night"); assert.ok(man.j.icons.some(i => i.sizes === "192x192") && man.j.icons.some(i => i.sizes === "512x512") && man.j.icons.some(i => i.purpose === "maskable"), "Symbole 192, 512, maskable"); assert.ok(man.apple);
  for (const i of man.j.icons) assert.ok(fs.existsSync(path.join(SITE, i.src)), "Datei " + i.src); assert.ok(fs.existsSync(path.join(SITE, "icons/apple-touch-icon.png")));
  assert.ok(fs.existsSync(path.join(SITE, man.j.start_url === "./" ? "index.html" : man.j.start_url)));
  const sw = await p.evaluate(async () => { const r = await fetch("sw.js"); return { ok: r.ok, t: await r.text() }; }); assert.ok(sw.ok && /addEventListener\("push"/.test(sw.t) && /notificationclick/.test(sw.t));
  await p.locator(".who-toggle").click(); await p.waitForTimeout(500);
  assert.ok((await p.locator('[data-app="push-on"], [data-app="denied"], [data-app="push-off"], [data-app="ios-hint"]').count()) >= 1, "Menü zeigt Benachrichtigungen");
  assert.ok((await p.locator('[data-app="install"], [data-app="install-help"]').count()) === 1, "Menü bietet App installieren (Dialog oder Hilfe)"); assert.equal(await p.locator('[data-app="push-test"]').count(), 0, "keine Probe im Menü");
  await p.locator('[data-app="install-help"]').click(); await p.waitForTimeout(300); assert.match(await p.locator(".toast").last().innerText(), /App installieren/, "Hilfeknopf zeigt den Weg über das Browser-Menü"); assert.deepEqual(p.errors, [], "kein JS-Fehler");
  await p.evaluate(() => { const e = new Event("beforeinstallprompt"); e.prompt = () => { throw new Error("verweigert"); }; e.userChoice = Promise.resolve({ outcome: "dismissed" }); window.dispatchEvent(e); }); await p.waitForTimeout(300);
  await p.locator(".who-toggle").click().catch(() => {}); await p.locator('[data-app="install"]').click(); await p.waitForTimeout(300); assert.match(await p.locator(".toast").last().innerText(), /nicht geöffnet.*Browser-Menü/s, "Fehler beim Dialog wird gemeldet"); assert.deepEqual(p.errors, []);
  await p.locator("details[data-meta] > summary").first().click(); assert.equal(await p.locator("#sess-push").isChecked(), true, "Häkchen Standard an");
  const q = await openApp("player", "sessions/1", { wait: 1000 }); await q.locator("details[data-meta] > summary").first().click().catch(() => {}); assert.equal(await q.locator("#sess-push").count(), 0, "Spieler sieht das Häkchen nicht"); await q.close(); return p;
});
T("U470", "App und Push", "1.121.2: Spieler sehen oben auf der Übersicht den Hinweis mit Knopf „Benachrichtigungen einschalten“, solange das Gerät kein Abo hat", async () => {
  const p = await openApp("player", "start", { wait: 1000, init: FAKE_SW });
  assert.equal(await p.locator('[data-app="push-banner"]').count(), 1, "Hinweis sichtbar");
  assert.equal(await p.locator('[data-app="push-on-banner"]').count(), 1, "Knopf vorhanden"); assert.deepEqual(p.errors, [], "kein JS-Fehler"); return p;
});
T("U344", "Würfelprotokoll", "Darstellung der Würfel: alle Würfel haben denselben einen Rand; normal dunkel, Hunger rot, leere Hunger-Würfel abgedunkelt", async () => {
  const p = await openApp("st", "dice"); await p.evaluate(() => { const h = (c) => { const e = document.createElement("span"); e.className = "die " + c; e.setAttribute("data-t", c); document.body.append(e); return e; }; h("normal hit"); h("normal"); h("hunger"); h("hunger hit"); h("hunger one"); });
  const css = async c => p.locator('[data-t="' + c + '"]').evaluate(e => { const s = getComputedStyle(e); return { b: s.borderTopColor, w: s.borderTopWidth, st: s.borderTopStyle, bg: s.backgroundColor, o: s.opacity }; });
  const all = await Promise.all(["normal hit", "normal", "hunger", "hunger hit", "hunger one"].map(css));
  for (const c of all) { assert.equal(c.b, all[0].b, "gleiche Randfarbe"); assert.equal(c.w, all[0].w, "gleiche Randbreite"); assert.equal(c.st, "solid", "durchgehender Rand"); }
  assert.notEqual(all[0].bg, all[3].bg, "normal dunkel, Hunger rot"); assert.equal(all[2].o, "0.6", "leerer Hunger-Würfel abgedunkelt"); assert.equal(all[1].o, "1", "leerer normaler Würfel nicht abgedunkelt"); assert.equal(all[3].o, "1"); assert.equal(all[4].o, "1"); return p;
});
T("U345", "Würfelprotokoll", "Zu Messy Critical, Bestial Failure, Erfolg und Rouse Check steht ein Link zur passenden Regelseite im Wiki; er öffnet die Seite", async () => {
  const p = await openApp("player", "dice"); const ids = await p.evaluate(() => { const T = ["Regel: Erfolg, Critical und Messy Critical", "Regel: Fehlschlag, Totaler Fehlschlag und Bestial Failure", "Regel: Würfelergebnisse und Konsequenzen"]; const cat = window.__db.wiki_pages[0].category_id; return T.map(title => { const id = crypto.randomUUID(); window.__db.wiki_pages.push({ id, category_id: cat, title, tags: [], body: "x", created_by: null, updated_by: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }); return id; }); });
  await nav(p, "Übersicht"); await p.goto("https://kbn.test/#dice"); await p.waitForTimeout(600);
  await p.evaluate(r => { window.__db.dice_rolls.push(r[0], r[1], r[2]); window.__rt.forEach(cb => cb({})); }, [ROLL({ who: "Lukas" }), ROLL({ who: "Johana", pool: 3, hunger: 1, normal_dice: [2, 4], hunger_dice: [1], successes: 0, win: false, critical: false, messy: false, bestial: true }), ROLL({ who: "Balthasar", pool: 2, hunger: 0, normal_dice: [7, 2], hunger_dice: [], successes: 1, win: true, critical: false, messy: false })]);
  await p.waitForTimeout(900);
  assert.equal(await p.locator("[data-rule-link]").count(), 3);
  assert.equal(await p.locator('[data-roll-flag="messy"] [data-rule-link]').innerText(), "Regel: Erfolg, Critical und Messy Critical");
  assert.equal(await p.locator('[data-roll-flag="bestial"] [data-rule-link]').innerText(), "Regel: Fehlschlag, Totaler Fehlschlag und Bestial Failure");
  assert.equal(await p.locator('[data-roll-flag="win"] [data-rule-link]').innerText(), "Regel: Würfelergebnisse und Konsequenzen");
  await p.locator('[data-roll-flag="messy"] [data-rule-link]').click(); await p.waitForTimeout(500); assert.match(await p.evaluate(() => location.hash), new RegExp("wiki.*" + ids[0])); return p;
});
T("U383", "Navigation", "1.69.0: Chroniken nur über die Sessions erreichbar (Reiter Sessions bleibt markiert, Rückweg vorhanden), Anleitung im Konto-Menü statt in der Leiste, Handy-Mehr ohne beide", async () => {
  const p = await openApp("player", "start");
  assert.equal(await p.locator("#nav button", { hasText: /^(Chroniken|Anleitung)$/ }).count(), 0, "kein eigener Reiter");
  await nav(p, "Sessions", 400); await sesOpen(p); await p.locator("[data-to-chronicles]").click(); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => location.hash.startsWith("#chronicles")), true); assert.equal((await curTab(p))[1], "Sessions", "Sessions bleibt markiert");
  assert.match(await p.locator("main h2").first().innerText(), /Chroniken/);
  await p.locator("[data-to-sessions]").click(); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => location.hash.startsWith("#sessions")), true);
  await acct(p); assert.ok(await p.locator("#who-items [data-manual]").isVisible(), "Anleitung im Menü"); await p.locator("#who-items [data-manual]").click(); await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => location.hash), "#manual"); assert.equal(await p.locator("#who-items").isVisible(), false, "Menü schließt");
  const m = await openApp("player", "start", { viewport: PHONE }); await m.locator("#nav .nav-mehr").click();
  assert.deepEqual(await m.locator("#more-sheet button").allInnerTexts(), ["Wiki", "Dokumente", "Privat"]); return m;
});
// ---------- Board-Ansicht (Test, 1.71.0) ----------
const shot = async (p, name) => { if (process.env.KBN_SHOT) await p.screenshot({ path: path.join(process.env.KBN_SHOT, name + ".png"), fullPage: true }); };
T("U384", "Navigation", "1.82.0 / 1.85.0: Board-Ansicht ist die einzige Ansicht (kein Legacy-Schalter mehr); gespeicherte Altansichten landen ohne Fehler auf der Standardansicht; Übersicht als Kachel-Board mit Kalender und Seitenleiste", async () => {
  const p = await openApp("player", "start", { viewport: { width: 1440, height: 1000 }, scheme: "dark" });
  assert.ok(await p.locator(".board-grid").count(), "Standard: Board"); assert.equal(await p.evaluate(() => localStorage.getItem("kbn-legacy")), null);
  assert.deepEqual(await p.locator("[data-tile]").evaluateAll(e => e.map(x => x.dataset.tile)), ["hero", "cal", "cot", "recap", "feed"], "Spieler: ohne Offene Punkte");
  assert.ok(await p.locator("[data-tile=hero] .next-session").count(), "Nächster Termin in der Hero-Kachel"); assert.ok(await p.locator("[data-tile=cot] .pc").count() >= 1, "Charakterkarten in der Coterie");
  assert.equal(await p.locator("[data-calendar] .cal-d").count() >= 28, true, "Kalender mit allen Tagen des Monats");
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector("header.top")).position), "fixed", "Seitenleiste am Desktop");
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#nav button[data-v="start"]'), "::before").content), '""', "Reiter mit Symbol");
  await shot(p, "board-spieler-desktop");
  await nav(p, "Sessions"); await sesOpen(p); await nav(p, "Übersicht"); assert.ok(await p.locator(".board-grid").count(), "bleibt nach Bereichswechsel");
  await acct(p); assert.equal(await p.locator("#who-items [data-legacy-toggle], #who-items [data-board-toggle]").count(), 0, "keine Schalter für Altansichten mehr");
  assert.deepEqual(await p.locator("#theme-select option").allTextContents(), ["Auto", "Hell", "Dunkel", "Rave"], "nur noch der Farbmodus ist wählbar"); await p.close();
  // Wer früher „Klassisch“ oder die Legacy-Ansicht gespeichert hat, landet ohne Fehler auf der Standardansicht, die Reste werden aus dem Browser geräumt
  const old = await openApp("player", "start", { viewport: { width: 1440, height: 1000 }, init: 'localStorage.setItem("kbn-legacy","1"); localStorage.setItem("kbn-style","classic"); localStorage.setItem("kbn-board","1")' });
  assert.ok(await old.locator(".board-grid").count(), "Board trotz gespeicherter Altansicht"); assert.match(await fontOf(old, "main h2"), /Bodoni Moda/, "Standard-Schrift");
  assert.deepEqual(await old.evaluate(() => ["kbn-legacy", "kbn-style", "kbn-board"].map(k => localStorage.getItem(k))), [null, null, null], "Reste geräumt"); assert.deepEqual(old.errors, []); return old;
});
T("U385", "Navigation", "1.71.0: Board-Ansicht für den Storyteller (Kachel Offene Punkte) und am Handy (Leiste unten mit Symbolen, Mehr erreichbar); Klick auf einen Spieltag im Kalender öffnet die Session", async () => {
  const init = 'localStorage.setItem("kbn-board","1")';
  const p = await openApp("st", "start", { viewport: { width: 1440, height: 1000 }, scheme: "dark", init });
  assert.ok(await p.locator("[data-tile=todo] [data-st-todo]").count(), "Offene Punkte als Kachel"); await shot(p, "board-st-desktop");
  const day = p.locator("[data-cal-session]").first();
  if (await day.count()) { const n = await day.getAttribute("data-cal-session"); await day.click(); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => location.hash), "#sessions/" + n); }
  const m = await openApp("player", "start", { viewport: PHONE, scheme: "dark", init });
  assert.equal(await m.evaluate(() => getComputedStyle(document.querySelector("#nav")).position), "fixed", "Leiste unten");
  assert.ok(await m.locator("[data-tile=hero]").isVisible()); await shot(m, "board-spieler-handy");
  await m.locator("#nav .nav-mehr").click(); assert.deepEqual(await m.locator("#more-sheet button").allInnerTexts(), ["Wiki", "Dokumente", "Privat"]); await p.close(); return m;
});
T("U386", "Navigation", "1.72.0: Board-Ansicht: Kacheln und Panels klappen per Klick auf die Überschrift ein und aus, der Zustand bleibt nach dem Neuladen; Untertitel und Erklärtexte entfallen", async () => {
  const init = 'localStorage.setItem("kbn-board","1")';
  const p = await openApp("st", "start", { viewport: { width: 1440, height: 1000 }, scheme: "dark", init });
  const cot = p.locator("[data-tile=cot]"); assert.equal(await cot.locator(".fold-btn").getAttribute("aria-expanded"), "true");
  await cot.locator(".tile-title").click(); await p.waitForTimeout(200);
  assert.equal(await cot.getAttribute("data-folded"), "1"); assert.equal(await cot.locator(".pc").first().isVisible(), false, "eingeklappt: Karten verborgen");
  assert.equal(await p.locator("main .head p").first().isVisible(), false, "Untertitel ausgeblendet");
  await p.reload(); await p.waitForTimeout(900); assert.equal(await p.locator("[data-tile=cot]").getAttribute("data-folded"), "1", "bleibt eingeklappt");
  await p.locator("[data-tile=cot] .fold-btn").click(); await p.waitForTimeout(200); assert.equal(await p.locator("[data-tile=cot] .pc").first().isVisible(), true, "wieder offen");
  await shot(p, "board-st-desktop-2");
  await nav(p, "Storyteller", 900); await p.getByRole("button", { name: "Gruppe", exact: true }).click().catch(() => {}); await p.waitForTimeout(700);
  const pan = p.locator("main .panel[data-folded]").first(); assert.ok(await pan.count(), "Panels im Storyteller-Bereich einklappbar");
  await pan.locator(":scope > .fold-head").click(); await p.waitForTimeout(200); assert.equal(await pan.getAttribute("data-folded"), "1");
  assert.equal(await p.locator(".expl").evaluateAll(e => e.filter(x => x.offsetParent !== null).length), 0, "Erklärtexte ausgeblendet");
  await shot(p, "board-st-gruppe");
  return p;
});
T("U387", "Karten", "1.72.2: Vollbild am Handy: Suche öffnet das Detailfeld als Blatt (höchstens 58 % der Höhe) und es scrollt in sich", async () => {
  const p = await openApp("player", "map", { viewport: { width: 390, height: 800 }, wait: 2500 });
  await p.getByRole("button", { name: "Vollbild", exact: true }).click(); await p.waitForTimeout(500);
  await p.locator("#map-search").fill("a"); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const el = document.querySelector(".map-panel.sheet-open"); if (!el) return null; const tall = document.createElement("div"); tall.style.cssText = "height:3000px;flex:none"; el.append(tall); el.scrollTop = 400; const st = el.scrollTop, h = el.getBoundingClientRect().height; tall.remove(); return { st, h, vh: innerHeight }; });
  assert.ok(r, "Detailfeld nicht offen"); assert.ok(r.h <= r.vh * 0.6, "Blatt zu hoch " + r.h + " von " + r.vh); assert.ok(r.st > 0, "Blatt nicht scrollbar");
  return p;
});
T("U388", "Karten", "1.73.0: Detailblatt am Handy per Wischen am Griff minimieren und wieder öffnen, Auswahl bleibt; neue Auswahl öffnet es wieder", async () => {
  const p = await openApp("player", "map", { viewport: { width: 390, height: 800 }, wait: 2500, motion: true });
  await p.locator("#map-search").fill("a"); await p.waitForTimeout(500);
  const H = () => p.evaluate(() => document.querySelector(".map-panel").getBoundingClientRect().height);
  const grip = p.locator(".map-panel.sheet-open .sheet-grip"); assert.equal(await grip.count(), 1, "Griff fehlt");
  const h0 = await H(); const b = await grip.boundingBox(); const bc = await p.locator(".map-panel .sheet-close").boundingBox(); assert.ok(b.width > 300 && bc.x > b.x + b.width / 2, "1.104.2: Kopfzeile ist die ganze Breite, Schließen sitzt rechts darin");
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 60, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(400);
  const h1 = await H(); assert.ok(h1 < 80 && h1 < h0, "Blatt nicht minimiert " + h0 + " -> " + h1);
  assert.equal(await p.locator("#map-search").inputValue(), "a", "Suche verloren");
  const b2 = await grip.boundingBox(); const y2 = b2.y + b2.height / 2;
  await p.mouse.move(x, y2); await p.mouse.down(); await p.mouse.move(x, y2 - 60, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(400);
  const h2 = await H(); assert.ok(h2 > 150, "Blatt nicht wieder offen " + h2);
  await grip.click(); await p.waitForTimeout(400); assert.ok(await H() < 80, "Tippen minimiert nicht");
  await grip.click(); await p.waitForTimeout(400); assert.ok(await H() > 150, "Tippen öffnet nicht");
  await p.locator(".map-panel .sheet-close").click(); await p.waitForTimeout(60);
  assert.ok(await p.locator('.map-panel[aria-hidden="true"]').count() >= 1, "1.104.1: Schließen fährt das Blatt weg (Kopie steht kurz)");
  await p.waitForTimeout(500); assert.equal(await p.locator('.map-panel[aria-hidden="true"]').count(), 0, "Kopie ist wieder weg");
  assert.equal(await p.evaluate(() => document.querySelector(".map-panel").style.overflow), "", "1.104.0: Animation lässt kein overflow:hidden zurück");
  return p;
});
T("U389", "Navigation", "1.109.0: Wiki mit Board am Handy: Kategorien als Akkordeon, anfangs alle zu, Auswahl eines Eintrags lässt die Kategorie offen", async () => {
  const p = await openApp("player", "wiki", { viewport: { width: 390, height: 800 }, init: 'localStorage.setItem("kbn-board","1")' }); await p.waitForTimeout(800);
  assert.equal(await p.locator(".wiki-acc").count() >= 2, true, "Kategorien fehlen"); assert.equal(await p.locator(".wiki-acc.open").count(), 0, "am Handy anfangs alle zu");
  await p.locator(".wiki-acc-h", { hasText: "Personen" }).click(); await p.waitForTimeout(400); assert.equal(await p.locator(".wiki-acc.open").count(), 1, "aufgeklappt");
  await p.locator(".wiki-acc.open .list button").first().click(); await p.waitForTimeout(400); assert.equal(await p.locator(".wiki-acc.open").count(), 1, "bleibt offen nach Auswahl");
  return p;
});
T("U391", "Navigation", "1.76.0: Board: Schilder und Pillen einzeilig, Navigationsbeschriftung mit Randabstand, Aufklapper (Bogen, Wiki) als Kasten mit Pfeilknopf rechts, Wiki-Knopf liegt nicht auf dem Rand der Liste", async () => {
  const init = 'localStorage.setItem("kbn-board","1")';
  const p = await openApp("st", "wiki", { viewport: { width: 1280, height: 900 }, scheme: "dark", init }); await p.waitForTimeout(900);
  const m = await p.evaluate(() => {
    const lines = e => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top / 4))).size; };
    const pills = [...document.querySelectorAll("#main .badge, #main .chip")].filter(e => e.offsetParent).map(lines);
    const nav = [...document.querySelectorAll("nav.tabs button")].filter(e => e.offsetParent && e.textContent.trim().length > 4).map(e => { const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return Math.min(t.left - b.left, b.right - t.right); });
    const sum = document.querySelector("#main details>summary:not(.btn)"); const af = sum ? getComputedStyle(sum, "::after") : null;
    return { pills, nav, chev: af ? af.width : null, boxed: sum ? getComputedStyle(sum.parentElement).borderTopWidth : null };
  });
  assert.ok(m.pills.every(n => n === 1), "Pille bricht um"); assert.ok(m.nav.every(n => n >= 5), "Navigationstext zu nah am Rand " + m.nav);
  assert.equal(m.chev, "32px", "Pfeilknopf am Aufklapper"); assert.equal(m.boxed, "1px", "Aufklapper als Kasten");
  const gap = await p.evaluate(() => { const b = document.querySelector(".wiki-tile>.btn"), prev = b && b.previousElementSibling; return b && prev ? Math.round(b.getBoundingClientRect().top - prev.getBoundingClientRect().bottom) : 99; });
  assert.ok(gap >= 8, "Knopf klebt an der Liste: " + gap);
  return p;
});
T("U390", "Karten", "1.75.0: Bild direkt am Karteneintrag hinzufügen: Spielerkarte (nur in Bearbeitung) legt Dokument und Verknüpfung an, Vorschau erscheint; falscher Dateityp wird abgelehnt", async () => {
  const p = await openApp("player", "map", { wait: 1800 });
  await tapNode(p, "Prinz Balthasar"); await p.waitForTimeout(400); assert.equal(await p.locator("[data-img-upload]").count(), 0, "in Ansicht kein Bild-Knopf");
  await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await p.waitForTimeout(500); await tapNode(p, "Prinz Balthasar"); await p.waitForTimeout(500);
  const inp = p.locator("[data-img-upload=player] input[type=file]");
  await inp.setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(5) }); await waitToast(p, /Bitte ein Bild/);
  await inp.setInputFiles({ name: "balthasar.png", mimeType: "image/png", buffer: Buffer.alloc(20, 1) }); await waitToast(p, /Bild hinzugefügt/); await p.waitForTimeout(500);
  const d = (await db(p, "documents")).find(x => x.file_name === "balthasar.png"); assert.ok(d, "Dokument fehlt"); assert.equal(d.content_type, "image/png"); assert.equal(d.draft, false); assert.equal(d.folder, "Karten-Bilder");
  const l = (await db(p, "document_links")).find(x => x.document_id === d.id); assert.equal(l.scope, "player"); assert.equal(l.label, "Prinz Balthasar");
  assert.match(await p.locator("[data-doclinks=player]").innerText(), /Prinz Balthasar · balthasar/, "Eintrag fehlt in der Dokumentliste");
  assert.equal(await p.locator("[data-doclinks=player] .doc-thumbs.doc-figures").count(), 1, "Vorschau nicht im natürlichen Seitenverhältnis (1.77.5)");
  return p;

});
T("U392", "Navigation", "1.76.0: Board am Desktop: Storyteller-Bereiche stehen direkt in der Seitenleiste, der aktive ist markiert, die Reiterzeile im Bereich entfällt; Spieler sehen keine; am Handy stattdessen die Reiterzeile im Bereich", async () => {
  const init = 'localStorage.setItem("kbn-board","1")';
  const p = await openApp("st", "st", { viewport: { width: 1440, height: 1000 }, scheme: "dark", init });
  const sub = p.locator("#st-subnav button"); assert.deepEqual(await sub.allTextContents(), ["Karte", "Szenen", "Spielabend", "Notizen", "Gruppe"]);
  assert.ok(await sub.first().isVisible(), "in der Seitenleiste sichtbar");
  const over = await p.evaluate(() => [...document.querySelectorAll("#nav, #st-subnav, #nav button, #st-subnav button")].filter(e => getComputedStyle(e).display !== "none" && e.scrollWidth > e.clientWidth + 1).map(e => e.id || e.textContent));
  assert.deepEqual(over, [], "1.77.1: nichts läuft über, kein Querbalken in der Seitenleiste"); assert.equal(await p.locator('#st-subnav [aria-current="page"]').getAttribute("data-sub"), "map");
  assert.equal(await p.locator("main .st-tabs").isVisible(), false, "Reiterzeile entfällt");
  await p.locator('#st-subnav [data-sub="group"]').click(); await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => location.hash), "#st/group"); assert.equal(await p.locator('#st-subnav [aria-current="page"]').getAttribute("data-sub"), "group");
  await p.locator('#st-subnav [data-sub="play"]').click(); await p.waitForTimeout(700); assert.ok((await p.evaluate(() => location.hash)).startsWith("#play"));
  await shot(p, "board-st-subnav");
  const q = await openApp("player", "start", { viewport: { width: 1440, height: 1000 }, init }); assert.equal(await q.locator("#st-subnav button").count(), 0, "Spieler: keine");
  const r = await openApp("st", "st", { viewport: PHONE }); assert.equal(await r.locator("#st-subnav").isVisible(), false, "am Handy unsichtbar"); assert.ok(await r.locator("main .st-tabs").isVisible(), "am Handy: Reiterzeile im Bereich");
  await p.close(); await q.close(); return r;
});
T("U393", "Sessions", "1.117.0: Karussell-Karten: alle gleich groß, Karten und Kopfknöpfe laufen nicht aus dem Fenster, am PC wie am Handy", async () => {
  for (const [w, h] of [[1280, 900], [390, 800]]) {
    const p = await openApp("st", "sessions", { viewport: { width: w, height: h }, scheme: "dark", init: "" }); await carMany(p, 4); await nav(p, "Charaktere", 300); await nav(p, "Sessions", 900);
    const r = await p.evaluate(() => { const cs = [...document.querySelectorAll(".car-card")].filter(e => e.style.display !== "none"), sizes = [...new Set(cs.map(e => e.offsetWidth + "x" + e.offsetHeight))];
      return { n: cs.length, sizes, over: document.documentElement.scrollWidth - innerWidth, btnRight: Math.max(...[...document.querySelectorAll("main .head .btn")].map(b => b.getBoundingClientRect().right)), vw: innerWidth, clip: [...document.querySelectorAll(".car-card")].some(e => e.scrollHeight > e.clientHeight + 1) }; });
    assert.ok(r.n >= 3, "Karten fehlen"); assert.equal(r.sizes.length, 1, "Karten verschieden groß " + r.sizes); assert.ok(r.over <= 1, "Seite läuft seitlich über " + r.over); assert.ok(r.btnRight <= r.vw, "Kopfknöpfe laufen aus dem Fenster"); assert.equal(r.clip, false, "Inhalt der Karte abgeschnitten");
    await p.close();
  }
  return await openApp("player");
});
T("U394", "Navigation", "1.77.2: Board: Legende der Beziehungskarte im Kasten, kein leerer Hinweis-Kasten neben der Karte, Ziffern der Übersicht in Fließschrift statt Monospace, Aufklapper-Kopfzeilen ohne Mittelstellung", async () => {
  const init = 'localStorage.setItem("kbn-board","1")';
  const p = await openApp("st", "st", { viewport: { width: 1280, height: 900 }, scheme: "dark", init }); await p.waitForTimeout(1200);
  const m = await p.evaluate(() => { const lg = document.querySelector(".legend-fold"); const emptyBoxes = [...document.querySelectorAll("main .panel")].filter(e => e.offsetParent && e.getBoundingClientRect().height > 0 && !e.textContent.trim() && !e.querySelector("input,button,canvas,svg,img")).length; return { legend: lg ? getComputedStyle(lg).borderTopWidth : null, emptyBoxes }; });
  assert.equal(m.legend, "1px", "Legende im Kasten"); assert.equal(m.emptyBoxes, 0, "leere Kästen");
  await p.close();
  const q = await openApp("st", "start", { viewport: { width: 1280, height: 900 }, scheme: "dark", init }); await q.waitForTimeout(1200);
  const f = await q.evaluate(() => [...document.querySelectorAll("#main .mono")].filter(e => e.offsetParent).map(e => getComputedStyle(e).fontFamily).filter(x => /mono/i.test(x)).length);
  assert.equal(f, 0, "Monospace in der Übersicht"); return q;
});
T("U395", "Navigation", "1.77.3: Board am Handy: Reiterleiste im Storyteller zeigt den aktiven Reiter und markiert weitere Reiter an den Rändern; Konto-Menü und Dialoge mit runden Feldern", async () => {
  const init = 'localStorage.setItem("kbn-board","1")';
  const p = await openApp("st", "play", { viewport: { width: 390, height: 800 }, scheme: "dark", init }); await p.waitForTimeout(1200);
  const t = await p.evaluate(() => { const e = document.querySelector(".st-tabs"), a = e.querySelector('[aria-pressed="true"]'), r = a.getBoundingClientRect(), b = e.getBoundingClientRect(); return { more: e.dataset.moreL + e.dataset.moreR, inView: r.left >= b.left - 1 && r.right <= b.right + 1 }; });
  assert.ok(/1/.test(t.more), "Rand-Hinweis fehlt " + t.more); assert.ok(t.inView, "aktiver Reiter nicht im Bild");
  await p.locator(".who-toggle").click(); await p.waitForTimeout(250);
  const r = await p.evaluate(() => ({ item: getComputedStyle(document.querySelector(".who-items button")).borderTopLeftRadius, box: getComputedStyle(document.querySelector(".who-items")).borderTopLeftRadius }));
  assert.equal(r.item, "14px"); assert.equal(r.box, "18px");
  return p;
});
T("U420", "Charaktere", "1.80.0: Würfelbereich nur am eigenen Charakterbogen; der ST würfelt für jeden", async () => {
  const p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Johana" }).click(); await p.waitForTimeout(600);
  assert.equal(await p.locator('[data-sec="Würfeln"]').count(), 0, "fremder Bogen: kein Würfelbereich");
  await p.evaluate(() => { location.hash = "#chars"; }); await p.waitForTimeout(500); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(600);
  assert.equal(await p.locator('[data-sec="Würfeln"]').count(), 1, "eigener Bogen: Würfelbereich");
  const q = await openApp("st", "chars"); await q.locator(".pc", { hasText: "Johana" }).click(); await q.waitForTimeout(600);
  assert.equal(await q.locator('[data-sec="Würfeln"]').count(), 1, "ST würfelt für jeden"); return q;
});
T("U421", "Storyteller", "1.80.0: Gruppe: Haken „Für Spieler unsichtbar“ je Mitglied wird mit Speichern gesetzt; die eigene Zeile ist gesperrt", async () => {
  const BEA = "33333333-3333-3333-3333-333333333333";
  const p = await openApp("st", "start"); await p.evaluate(id => { window.__db.profiles.push({ id, display_name: "Testspieler", role: "player" }); }, BEA);
  await p.locator("#nav button", { hasText: /^Storyteller$/ }).click(); await p.waitForTimeout(900); await stTab(p, "Gruppe").click(); await p.waitForTimeout(800);
  assert.equal(await p.locator('[data-hidden="' + STID + '"]').isDisabled(), true, "eigene Zeile gesperrt");
  await p.locator('[data-hidden="' + BEA + '"]').check(); await p.locator('[data-profile="' + BEA + '"]').getByRole("button", { name: "Speichern" }).click(); await waitToast(p, /Gespeichert/);
  assert.equal((await db(p, "profiles")).find(x => x.id === BEA).hidden, true); return p;
});
T("U396", "Charaktere", "1.77.4: Board am Handy: Charakterbogen mit gleichen Abständen zwischen allen Kacheln, runde Statusleiste, Schnellleiste-Knöpfe laufen nicht aus ihrer Spalte, eingeklappte Kacheln kompakt", async () => {
  const p = await openApp("st", "chars", { viewport: { width: 390, height: 800 }, scheme: "dark", init: 'localStorage.setItem("kbn-board","1")' }); await p.waitForTimeout(1200);
  await p.locator(".pc", { hasText: "Lukas" }).evaluate(e => e.click()); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { const els = [...document.querySelectorAll(".sheet-slot,.roll-log-panel,.sheet>*")].filter(e => e.offsetParent).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top); let prev = null; const gaps = els.map(k => { const t = k.getBoundingClientRect(); const g = prev === null ? null : Math.round(t.top - prev); prev = t.bottom; return g; }).filter(g => g !== null);
    const st = document.querySelector(".status-strip"); const closed = [...document.querySelectorAll(".sheet>details.sec-fold:not([open])")].map(e => Math.round(e.getBoundingClientRect().height));
    const btns = [...document.querySelectorAll(".quick-group>.btn")].filter(e => e.offsetParent).map(e => e.scrollWidth - e.clientWidth);
    return { gaps, rad: getComputedStyle(st).borderTopLeftRadius, closed, btns }; });
  assert.ok(r.gaps.every(g => g >= 10 && g <= 16), "Abstände ungleich " + r.gaps); assert.equal(r.rad, "14px"); assert.ok(r.closed.length && r.closed.every(h => h <= 70), "eingeklappte Kacheln zu hoch " + r.closed);
  assert.ok(r.btns.length && r.btns.every(d => d <= 1), "Knopftext läuft über " + r.btns); return p;
});
T("U397", "Charaktere", "1.77.5: Schnellleiste offen blendet die Statusleiste aus; Statusleiste und Schnellleiste zeigen nur Kästchen ohne Zahlen (Willpower 5/5 entfällt), Hunger auch als Kästchen in der Schnellleiste", async () => {
  const p = await openApp("player", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(600);
  const det = p.locator('details.sec-fold[data-sec="Schnellleiste"]'); await det.waitFor();
  if (!(await det.evaluate(e => e.open))) await det.locator(":scope > summary").click(); await p.waitForTimeout(300);
  assert.equal(await p.locator(".status-strip").isVisible(), false, "Statusleiste bei offener Schnellleiste ausgeblendet");
  await det.locator(":scope > summary").click(); await p.waitForTimeout(300); assert.equal(await p.locator(".status-strip").isVisible(), true, "Statusleiste bei geschlossener Schnellleiste da");
  const t = await p.locator(".status-strip").innerText(); assert.ok(!/\d/.test(t), "Statusleiste ohne Zahlen: " + t);
  await det.locator(":scope > summary").click(); await p.waitForTimeout(300);
  assert.equal(await p.locator('[data-quick-boxes="Hunger"] span').count(), 5, "Hunger-Kästchen in der Schnellleiste");
  assert.ok((await p.locator("[data-quick-state]").evaluate(e => e.getBoundingClientRect().width)) <= 1, "Zustandstext nur für Screenreader"); return p;
});
T("U398", "Charaktere", "1.77.7: Keine Zahlen in den Überschriften von Zustand (Health, Willpower, Humanity) und auf den Kartenkacheln; Werte nur als Kästchen", async () => {
  const p = await openApp("st", "chars"); const kartenText = await p.locator(".pc").first().innerText(); assert.ok(!/(Health|Willpower|Hunger) \d/.test(kartenText), "Zahlen auf der Kartenkachel: " + kartenText);
  await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(600);
  const hs = await p.locator('.sheet h4[data-max], .sheet h4[data-humanity]').allInnerTexts(); assert.ok(hs.length >= 3, "Überschriften fehlen"); assert.ok(hs.every(t => !/\d/.test(t)), "Zahl in Überschrift: " + hs); return p;
});
T("U400", "Charaktere", "1.78.1: Zustand ist eine einzige Karte mit allen Gruppen (Health, Willpower, Humanity, Hunger, Blood Potency, Resonanz); XP-Felder im XP-Reiter", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(600);
  const sec = p.locator('.sheet [data-sec="Zustand"]'); assert.equal(await sec.count(), 1);
  assert.equal(await sec.locator(".zs-group .panel").count(), 0, "keine inneren Karten"); assert.equal(await sec.locator(".zs-group").count(), 3); assert.equal(await sec.locator("#n-xpTotal").count(), 0, "XP gehört in den XP-Reiter"); assert.equal(await p.locator('.sheet [data-sec="XP"] #n-xpTotal').count(), 1);
  for (const s of ['h4[data-max]', 'h4[data-humanity]', '#n-bp']) assert.equal(await sec.locator(s).count() >= 1, true, s); return p;
});
T("U401", "Creator", "1.81.0: Path of Enlightenment nur für den Storyteller sichtbar; mit Pfad-Conviction wie bisher", async () => {
  const p = await openApp("st", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400);
  await p.locator('[data-step-btn="1"]').click(); await p.locator('.clans [data-v="Tremere"]').click(); await p.selectOption("#cr-sect", "Sabbat");
  await p.locator('[data-step-btn="6"]').click(); assert.equal(await p.locator("[data-path]").count(), 1); await p.selectOption("#cr-path", "Path of Caine"); await p.locator("#cr-cv0").fill("Der Pfad ist alles"); await p.locator("#cr-ts0").fill("Ritual der Asche");
  assert.match(await p.locator("[data-step-problems]").innerText(), /mindestens eine Conviction zum Pfad/); await p.locator("#cr-cvpath0").check();
  assert.doesNotMatch(await p.locator("[data-step-problems]").innerText().catch(() => ""), /Pfad/);
  await p.locator('[data-step-btn="1"]').click(); await p.selectOption("#cr-sect", "Camarilla"); await p.locator('[data-step-btn="6"]').click(); assert.equal(await p.locator("[data-path]").count(), 0, "Pfad nur bei Sabbat"); return p;
});
T("U402", "Creator", "1.81.0: Punktverteilung wird sofort geprüft: zweites Attribut mit 4, zu viele Fertigkeiten einer Stufe und zu hohes Vorteil-Budget werden mit Hinweis blockiert", async () => {
  const p = await openApp("player", "chars"); await p.locator("[data-create]").click(); await p.waitForTimeout(400); await p.locator('[data-step-btn="2"]').click();
  await dotBtn(p, "Strength", 4); await dotBtn(p, "Dexterity", 4);
  assert.match(await p.locator(".toast.bad").last().innerText(), /Nur ein Attribut darf 4 Punkte haben[\s\S]*Strength/);
  assert.equal(await p.locator('button[aria-label="Dexterity: 4 Punkte"]').evaluate(b => b.classList.contains("on")), false, "Dexterity bleibt unverändert");
  await dotBtn(p, "Dexterity", 3); await dotBtn(p, "Stamina", 3); await dotBtn(p, "Charisma", 3); await dotBtn(p, "Manipulation", 3);
  assert.match(await p.locator(".toast.bad").last().innerText(), /Höchstens 3 Attribute dürfen 3 Punkte/);
  await next(p); await p.locator('[data-v="jack"]').click(); await dotBtn(p, "Medicine", 3); await dotBtn(p, "Science", 3);
  assert.match(await p.locator(".toast.bad").last().innerText(), /nur eine Fertigkeit 3 Punkte/); await dotBtn(p, "Science", 4);
  assert.match(await p.locator(".toast.bad").last().innerText(), /keine Fertigkeit mit 4 Punkten/);
  await p.locator('[data-step-btn="7"]').click(); await p.selectOption("#cr-advname", "Resources"); await p.selectOption("#cr-advdots", "5"); await p.locator("[data-add-adv]").click();
  await p.selectOption("#cr-advname", "Haven"); await p.selectOption("#cr-advdots", "3"); await p.locator("[data-add-adv]").click();
  assert.match(await p.locator(".toast.bad").last().innerText(), /höchstens 7 Punkte, mit „Haven“ wären es 8/); assert.equal(await p.locator("[data-adv]").count(), 1); return p;
});
T("U399", "Charaktere", "1.78.0: XP-Abbuchung: Steigerung kostet XP (Attribut neue Stufe x 5), Übernehmen bucht ab, nie ins Negative, Senken unter den gebuchten Stand geht nicht, Verlassen mit offener Buchung fragt nach, ST-Schalter gibt die Bearbeitung ohne XP frei", async () => {
  const p = await openApp("st", "chars"); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(600);
  await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await p.waitForTimeout(200);
  assert.equal(await p.locator('[data-xp-pending="free"]').count(), 1, "Testbogen ist frei"); await p.click('[data-xp-free="off"]'); await p.waitForTimeout(300);
  await p.fill("#n-xpTotal", "99"); await p.fill("#n-xpSpent", "0"); await p.waitForTimeout(200);
  const row = () => p.locator(".sheet .trait", { hasText: "Dexterity" }).first(), on = async () => row().locator(".dots button.on").count();
  const cur = await on(); assert.ok(cur >= 1 && cur < 5, "Dexterity " + cur);
  await row().locator(".dots button").nth(cur).click(); await p.waitForTimeout(250);
  const panel = p.locator('[data-xp-pending="open"]'); assert.equal(await panel.count(), 1, "offene Buchung fehlt");
  assert.match(await panel.innerText(), new RegExp("Dexterity " + cur + " → " + (cur + 1) + "\\s*·\\s*" + (cur + 1) * 5 + " XP"));
  // Verlassen mit offener Buchung: Rückfrage, Hier bleiben
  await p.evaluate(() => { location.hash = "#start"; }); await p.waitForTimeout(400);
  assert.equal(await p.locator("[data-xp-leave]").count(), 1, "Rückfrage beim Verlassen fehlt"); await p.click("[data-xp-leave-stay]"); await p.waitForTimeout(150);
  // Übernehmen
  await p.click("[data-xp-book]"); await p.waitForTimeout(300);
  assert.equal(await p.inputValue("#n-xpSpent"), String((cur + 1) * 5)); assert.equal(await p.locator('[data-xp-pending="open"]').count(), 0);
  // Senken unter den gebuchten Stand: zurückgenommen
  await row().locator(".dots button").nth(cur).click(); await p.waitForTimeout(250);
  assert.equal(await on(), cur + 1, "Senken unter die Linie ging durch");
  // Nie ins Negative: XP frei 0, Steigern geht nicht
  await p.fill("#n-xpTotal", String((cur + 1) * 5)); await p.waitForTimeout(200);
  await row().locator(".dots button").nth(cur + 1).click(); await p.waitForTimeout(250);
  assert.equal(await on(), cur + 1, "Steigern ohne XP ging durch");
  // ST-Schalter: frei bearbeiten
  await p.click('[data-xp-free="on"]'); await p.waitForTimeout(300);
  await row().locator(".dots button").nth(cur + 1).click(); await p.waitForTimeout(250);
  assert.equal(await on(), cur + 2, "freie Bearbeitung greift nicht");
  assert.equal(await p.inputValue("#n-xpSpent"), String((cur + 1) * 5)); assert.equal(await p.locator('[data-xp-pending="free"]').count(), 1); return p;
});
T("U430", "Suche", "1.88.0: Suche findet ST-Figuren der ST-Karte (Teilname, Umlaut-Schreibweise), nur der Storyteller sieht sie; Sprung öffnet die Figur auf der ST-Karte", async () => {
  const groups = pg => pg.locator("[data-group]").evaluateAll(e => e.map(x => x.dataset.group));
  const p = await openApp("player", "start"); await p.click("#top-search-btn"); await p.fill("#top-search-q", "Jaeger"); await p.press("#top-search-q", "Enter"); await p.waitForTimeout(500); await p.fill("#search-q", "Jaeger"); await p.waitForTimeout(500);
  assert.ok(!(await groups(p)).includes("ST-Karte"), "Spieler sieht keine ST-Figuren"); assert.match(await p.locator("main .empty").innerText(), /Nichts gefunden/); await p.close();
  const s = await openApp("st", "start"); await s.click("#top-search-btn"); await s.fill("#top-search-q", "Balthasar"); await s.press("#top-search-q", "Enter"); await s.waitForTimeout(500); await s.fill("#search-q", "Balthasar"); await s.waitForTimeout(500);
  assert.ok((await groups(s)).includes("ST-Karte")); await s.fill("#search-q", "jaeger"); await s.waitForTimeout(500); assert.deepEqual(await groups(s), ["ST-Karte"], "ae findet ä");
  await s.locator('[data-group="ST-Karte"] .hit .linkbtn').click(); await s.waitForTimeout(500); assert.match(await hashOf(s), /^#st\b/); return s;
});
T("U433", "Spielerkarte", "1.93.0: Suchen lässt ein offenes Formular mit seinen Eingaben stehen; Abbrechen stellt Typ und Sekte am Knoten wieder her", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click(); await cyEval(p, cy => cy.nodes().filter(n => n.data("label") === "Prinz Balthasar")[0].emit("tap")); await p.waitForTimeout(200);
  await p.locator(".map-panel button", { hasText: /^Bearbeiten$/ }).click(); await p.fill("#nf-label", "Halb getippt"); await p.selectOption("#nf-sect", "Anarch");
  const sect = () => cyEval(p, cy => cy.nodes().filter(n => n.data("label") === "Prinz Balthasar")[0].data("sect")); assert.equal(await sect(), "Anarch", "Vorschau am Knoten");
  await p.fill("#map-search", "johana"); await p.waitForTimeout(700); assert.equal(await p.inputValue("#nf-label"), "Halb getippt");
  await p.locator(".map-panel").getByRole("button", { name: "Abbrechen", exact: true }).click(); await p.waitForTimeout(200); assert.equal(await sect(), "", "gespeicherter Stand"); assert.match(await p.locator(".map-panel").innerText(), /Johana/); return p;
});
T("U431", "Spielerkarte", "1.88.0: Tippen im Kartensuchfeld startet höchstens eine Zoom-Animation (keine überlagerten Animationen, kein Rein- und Rauszoomen)", async () => {
  const p = await openApp("player", "map", { wait: 1800 });
  await cyEval(p, cy => { window.__anim = 0; const o = cy.animate.bind(cy); cy.animate = (...a) => { window.__anim++; return o(...a); }; return 1; });
  await p.locator("#map-search").pressSequentially("prinz", { delay: 60 }); await p.waitForTimeout(900);
  assert.ok(await p.evaluate(() => window.__anim) <= 1, "Animationen: " + await p.evaluate(() => window.__anim));
  assert.match(await p.locator(".map-panel").innerText(), /Prinz Balthasar/); return p;
});
T("U434", "Board", "1.96.0: Jede Kachel und jedes Panel mit eigener Überschrift lässt sich einklappen, in allen Bereichen", async () => {
  const missing = p => p.evaluate(() => [...document.querySelectorAll("#main .tile, #main .panel")].filter(e => !e.closest("dialog") && !(e.classList.contains("panel") && e.closest(".tile")))
    .map(e => [...e.children].slice(0, 3).find(k => /^H[2-4]$/.test(k.tagName))).filter(h => h && !h.querySelector(".fold-btn")).map(h => h.textContent));
  let last; for (const [role, views] of [["player", ["start", "chars", "sessions", "chronicles", "map", "wiki", "docs", "private", "manual"]], ["st", ["start", "chars", "sessions", "chronicles", "wiki", "docs", "st", "st/private", "st/group", "scenes", "play"]]]) {
    const p = await openApp(role, "start"); for (const v of views) { await p.evaluate(x => { location.hash = x; }, v); await p.waitForTimeout(500); assert.deepEqual(await missing(p), [], role + " " + v); }
    await p.evaluate(() => { location.hash = "search/prinz"; }); await p.waitForTimeout(900); assert.ok(await p.locator("[data-group] .fold-btn").count() > 0, "Suchergebnisse"); assert.deepEqual(await missing(p), []);
    await p.evaluate(() => { location.hash = "chars"; }); await p.waitForTimeout(500); await p.locator("main .pc-wrap .pc").first().click(); await p.waitForTimeout(700);
    for (const n of ["Attribute", "Fertigkeiten", "Disziplinen", "Ziele und Vorhaben", "XP-Verlauf"]) assert.equal(await p.locator('.sheet .fold-btn[aria-label$="klappen: ' + n + '"]').count(), 1, role + " Bogen " + n);
    if (last) await last.close(); last = p; }
  return last;
});
T("U435", "Board", "1.96.2: Lange erfundene Texte (mit und ohne Leerzeichen) verbreitern am Handy keinen Bereich", async () => {
  const LONG = "Erfundener sehr langer Satz zur Prüfung des Umbruchs in schmalen Kacheln und Listen, er geht weiter und weiter. ".repeat(3), TOKEN = "Langeswortohneleerzeichen".repeat(8) + "/pfad/" + "abcdefghij".repeat(10);
  let last;
  for (const [role, views] of [["st", ["start", "chars", "sessions", "sessions/1", "wiki", "docs", "scenes", "play", "chronicles"]], ["player", ["start", "chars", "sessions", "wiki", "docs", "chronicles"]]]) for (const [txt, w] of [[LONG, 360], [TOKEN, 360], [TOKEN, 390]]) {
    const p = await openApp(role, "start", { viewport: { width: w, height: 800 }, touch: true });
    await p.evaluate(([tx]) => { const d = window.__db, K = ["name", "title", "body", "description", "summary", "label", "file_name"];
      for (const t of Object.keys(d)) for (const r of d[t]) for (const k of K) if (typeof r[k] === "string" && r[k].length > 1) r[k] += " " + tx;
      for (const i of [1, 2]) d.scenes.push({ id: "sc" + i, session_number: i === 1 ? 1 : null, position: i, title: "Szene " + i + " " + tx, place: tx, mood: tx, goal: tx, antagonist: tx, outcomes: [tx], threads: [tx], body: tx, details: tx, status: "open" }); }, [txt]);
    for (const v of views) { await p.evaluate(x => { location.hash = x; }, v); await p.waitForTimeout(450);
      const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(o <= 0, `${role} ${v} (${w}px, ${txt === TOKEN ? "ein langes Wort" : "langer Satz"}): Seite ${o}px zu breit`); }
    if (last) await last.close(); last = p;
  }
  return last;
});
T("U436", "Board", "1.98.0: Kacheln klappen mit Bewegung auf und zu, Zustand sofort, Geist verschwindet, ohne Bewegung keine Animation", async () => {
  const init = 'localStorage.setItem("kbn-board","1")';
  const p = await openApp("st", "start", { viewport: { width: 1440, height: 1000 }, scheme: "dark", init, motion: true });
  const cot = p.locator("[data-tile=cot]"); await cot.waitFor();
  const probe = () => cot.evaluate(el => ({ ghost: !!el.querySelector(".fold-ghost"), anims: el.getAnimations().length, overflow: el.style.overflow }));
  await cot.locator(".fold-btn").click();
  assert.equal(await cot.getAttribute("data-folded"), "1", "Zustand sofort");
  const mid = await probe(); assert.ok(mid.anims > 0 && mid.ghost && mid.overflow === "hidden", "Zuklappen läuft animiert mit Geist: " + JSON.stringify(mid));
  await p.waitForTimeout(500); const end = await probe(); assert.deepEqual([end.ghost, end.anims, end.overflow], [false, 0, ""], "danach aufgeräumt");
  await cot.locator(".fold-btn").click(); assert.equal(await cot.getAttribute("data-folded"), "0");
  assert.ok((await probe()).anims > 0, "Aufklappen animiert"); await cot.locator(".fold-btn").click(); await cot.locator(".fold-btn").click(); await p.waitForTimeout(500);
  assert.deepEqual(await probe().then(r => [r.ghost, r.anims, r.overflow]), [false, 0, ""], "schnelles Mehrfachklicken räumt auf"); assert.equal(await cot.locator(".pc").first().isVisible(), true);
  await p.emulateMedia({ reducedMotion: "reduce" }); await cot.locator(".fold-btn").click(); assert.deepEqual(await probe().then(r => [r.ghost, r.anims]), [false, 0], "mit reduzierter Bewegung keine Animation");
  await p.close();
});
T("U437", "Board", "1.98.1: Aufklapper (details) öffnen und schließen mit Bewegung, ohne Bewegung sofort", async () => {
  const p = await openApp("player", "sessions/1", { motion: true }); const d = p.locator("details[data-meta]"); await d.waitFor();
  const st = () => d.evaluate(el => ({ open: el.open, anims: el.getAnimations().length, ov: el.style.overflow }));
  await d.locator("summary").click(); let r = await st(); assert.ok(r.open && r.anims > 0 && r.ov === "hidden", "Öffnen sofort offen und animiert: " + JSON.stringify(r));
  await p.waitForTimeout(450); r = await st(); assert.deepEqual([r.open, r.anims, r.ov], [true, 0, ""], "nach dem Öffnen aufgeräumt");
  await d.locator("summary").click(); r = await st(); assert.ok(r.open && r.anims > 0, "Schließen: erst Bewegung, noch offen: " + JSON.stringify(r));
  await p.waitForTimeout(450); r = await st(); assert.deepEqual([r.open, r.anims, r.ov], [false, 0, ""], "danach zu");
  await d.locator("summary").click(); await d.locator("summary").click(); await p.waitForTimeout(450); r = await st(); assert.deepEqual([r.open, r.anims], [false, 0], "schnelles Doppelklicken endet zu");
  await d.locator("summary").click(); await p.waitForTimeout(450); const vis = () => d.evaluate(el => [...el.children].filter(k => k.tagName !== "SUMMARY").map(k => getComputedStyle(k).opacity));
  assert.ok((await vis()).every(o => o === "1"), "1.104.3: nach Zu- und Wiederaufklappen bleibt der Inhalt sichtbar: " + (await vis()));
  await d.locator("summary").click(); await p.waitForTimeout(450);
  await p.emulateMedia({ reducedMotion: "reduce" }); await d.locator("summary").click(); r = await st(); assert.deepEqual([r.open, r.anims], [true, 0], "ohne Bewegung sofort offen");
  await d.locator("summary").click(); r = await st(); assert.equal(r.open, false, "ohne Bewegung sofort zu"); await p.close();
});
T("U440", "Board", "1.100.0: nicht abgefangene Fehler gehen als Meldung in die Datenbank (einmal je Fehler, Netzrauschen nicht)", async () => {
  const p = await openApp("player", "start"); const rows = () => db(p, "client_errors");
  await p.evaluate(() => { setTimeout(() => { throw new Error("UAT Testfehler 41"); }); setTimeout(() => { throw new Error("UAT Testfehler 42"); }); Promise.reject(new Error("UAT Zusage kaputt")); Promise.reject(new TypeError("Failed to fetch")); });
  await p.waitForTimeout(600); p.errors.length = 0;
  const r = await rows(); assert.deepEqual(r.map(x => x.kind + ":" + x.message).sort(), ["error:UAT Testfehler 41", "promise:UAT Zusage kaputt"], "Zahlen im Text gelten als gleicher Fehler, Netzfehler werden nicht gemeldet");
  assert.ok(r[0].app_version && r[0].route.startsWith("#"), "Version und Ansicht stehen dabei: " + JSON.stringify(r[0])); await p.close();
});
T("U441", "Board", "1.100.0: Storyteller sieht gemeldete Fehler gruppiert in der Gruppe und löscht sie", async () => {
  const p = await openApp("st", "st"); const t = () => new Date().toISOString();
  await p.evaluate(t => { const base = { user_id: "x", app_version: "1.99.0", route: "#/wiki", source: "", stack: "Error: kaputt\n    at f (https://kbn.test/a.js:1:2)", user_agent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Safari/604.1" };
    window.__db.client_errors = [1, 2, 3].map(i => ({ ...base, id: i, created_at: t, kind: "error", message: i < 3 ? "UAT Fehler A" : "UAT Fehler B" })); }, t());
  await stTab(p, "Gruppe").click(); await p.waitForTimeout(600);
  const panel = p.locator('[data-admin="errors"]'); await panel.waitFor();
  assert.equal(await panel.locator("[data-error-group]").count(), 2, "zwei Gruppen");
  await panel.locator("[data-error-group]").first().locator("summary").click(); await p.waitForTimeout(400);
  assert.match(await panel.innerText(), /UAT Fehler A[\s\S]*2×/); assert.match(await panel.innerText(), /Safari 17 · iOS/); await panel.locator('[data-act="error-done"]').first().click(); await p.waitForTimeout(500);
  assert.equal((await db(p, "client_errors")).length, 1, "eine Gruppe gelöscht"); assert.equal(await panel.locator("[data-error-group]").count(), 1); await p.close();
});
T("U436b", "Anmeldung", "1.98.2: Abgemeldete Ansicht an Handy, iPad und PC, hell und dunkel: Name sichtbar, Felder gleich hoch, nichts abgeschnitten, kein Einklappen, kein Überlauf; Fehlerzustand", async () => {
  let last;
  for (const [w, h, touch] of [[390, 844, true], [820, 1180, true], [1440, 900, false]]) for (const scheme of ["light", "dark"]) {
    const p = await openApp("st", "", { loggedOut: true, viewport: { width: w, height: h }, touch, scheme, caps: true });
    const tag = `${w}px ${scheme}`;
    assert.equal(await p.locator("main h1.login-brand").innerText().then(t => /Kiel by Night/i.test(t)), true, tag + ": Name fehlt");
    assert.equal(await p.locator("main .login .fold-btn").count(), 0, tag + ": Anmeldekachel darf sich nicht einklappen lassen");
    assert.equal(await p.locator("header.top").isVisible(), false, tag + ": leere Kopfleiste bleibt verborgen");
    const m = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), u = r("#login-user"), pw = r("#login-pw");
      const sel = ["#theme-select", "#fs-select"].map(i => { const e = document.querySelector(i), b = e.closest("label").getBoundingClientRect(); return { fits: e.getBoundingClientRect().right <= b.right + 1 && e.scrollWidth <= e.clientWidth + 1, vis: b.width > 0, inCard: !!e.closest(".login"), vw: b.right <= innerWidth }; });
      return { hu: Math.round(u.height), hp: Math.round(pw.height), wu: Math.round(u.width), wp: Math.round(pw.width), over: document.documentElement.scrollWidth - document.documentElement.clientWidth, sel, pwRadius: getComputedStyle(document.querySelector("#login-pw")).borderRadius, uRadius: getComputedStyle(document.querySelector("#login-user")).borderRadius }; });
    assert.equal(m.hu, m.hp, tag + ": Passwortfeld " + m.hp + " px, Benutzername " + m.hu + " px"); assert.equal(m.wu, m.wp, tag + ": Feldbreiten"); assert.equal(m.pwRadius, m.uRadius, tag + ": Passwortfeld im Standardstil des Browsers");
    assert.ok(m.over <= 0, tag + ": Seite " + m.over + " px zu breit");
    for (const x of m.sel) assert.ok(x.fits && x.vis && x.inCard && x.vw, tag + ": Theme- oder Schriftfeld abgeschnitten oder außerhalb: " + JSON.stringify(x));
    // Fehler: Hinweis steht sichtbar, Knopf wieder bedienbar
    await p.fill("#login-user", "anna"); await p.fill("#login-pw", "falsch"); await p.click("button[type=submit]"); await waitToast(p, /falsch/);
    assert.equal(await p.locator("button[type=submit]").isEnabled(), true, tag + ": Knopf nach Fehler");
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), tag + ": Überlauf nach Fehler");
    if (last) await last.close(); last = p;
  }
  return last;
});
T("U437b", "Anmeldung", "1.98.2: Meldung ohne Profil und Fehlerhinweis in der Anmeldekachel sind sichtbar und laufen nicht über", async () => {
  const p = await openApp("noprofile", "start", { viewport: { width: 390, height: 800 } });
  assert.match(await p.locator("main .login .notice.bad").innerText(), /kein Profil/); assert.equal(await p.locator("main .login .notice.bad[role=alert]").count(), 1);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)); return p;
});
T("U439", "Board", "1.100.1: Navigation lesbar (>= 10,2 px, nichts abgeschnitten), Übersicht ohne Termin kompakt, Wiki ohne Auswahl ohne leere Spalte", async () => {
  for (const w of [360, 390]) {
    const m = await openApp("player", "start", { viewport: { width: w, height: 800 }, caps: true });
    const r = await m.locator("#nav button:visible").evaluateAll(b => b.map(x => ({ t: x.textContent, fs: parseFloat(getComputedStyle(x).fontSize), cut: x.scrollWidth > x.clientWidth + 1, sw: x.scrollWidth, cw: x.clientWidth, tt: getComputedStyle(x).textTransform, ls: getComputedStyle(x).letterSpacing })));
    for (const x of r) { assert.ok(x.fs >= 10.2, w + " px: Schrift " + x.fs + " (" + x.t + ")"); assert.equal(x.cut, false, w + " px: abgeschnitten: " + x.t + " " + JSON.stringify(x)); } await m.close();
  }
  const d = await openApp("player", "start", { viewport: { width: 1440, height: 1000 }, caps: true });
  assert.equal(await d.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#nav button[data-v="chars"]')).fontSize) >= 10.8), true, "Seitenleiste lesbar");
  assert.ok(await d.locator(".board-grid.no-term").count(), "ohne Termin: kompaktes Raster");
  const hh = await d.locator("[data-tile=hero]").evaluate(e => e.getBoundingClientRect().height); assert.ok(hh < 150, "Hero ohne Termin schmal: " + hh);
  await nav(d, "Wiki"); assert.ok(await d.locator(".wiki-grid.no-detail").count(), "Wiki ohne Auswahl");
  const cols = await d.locator(".wiki-grid").evaluate(e => getComputedStyle(e).gridTemplateColumns.split(" ").length); assert.equal(cols, 2, "zwei Spalten ohne gewählte Seite");
  await d.locator(".wiki-grid .list:not(.cat-list) button").first().click(); await d.waitForTimeout(300);
  assert.equal(await d.locator(".wiki-grid").evaluate(e => getComputedStyle(e).gridTemplateColumns.split(" ").length), 2, "zwei Spalten mit Seite (Liste, Artikel), seit 1.109.0 ohne eigene Spalte für Einträge"); assert.ok(await d.locator(".wiki-grid article").isVisible(), "Artikel steht rechts"); await d.close();
});
T("U442", "Board", "1.101.0: Handy: Coterie vor Initiative im Spielabend und vor dem Kalender in der Übersicht, Würfelfelder zu zweit", async () => {
  const V = { width: 390, height: 844 }, top = (p, sel) => p.locator(sel).first().evaluate(e => e.getBoundingClientRect().top + scrollY);
  let p = await openApp("st", "play", { viewport: V }); 
  const c = await top(p, "[data-play-coterie]"), i = await top(p, "[data-play-init]"), r = await top(p, "[data-play-rulewrap]"); assert.ok(c < i && i < r, "Coterie < Initiative < Regelkarte: " + [c, i, r]); await p.close();
  p = await openApp("st", "start", { viewport: V }); assert.ok(await top(p, "[data-tile=cot]") < await top(p, "[data-tile=cal]"), "Coterie vor Kalender"); await p.close();
  p = await openApp("player", "chars", { viewport: V }); await p.locator(".pc").first().click(); await p.waitForTimeout(600);
  const y = await p.locator("#dice-attr").evaluate(e => e.getBoundingClientRect().top), y2 = await p.locator("#dice-skill").evaluate(e => e.getBoundingClientRect().top);
  assert.ok(Math.abs(y - y2) < 4, "Attribut und Fertigkeit nebeneinander: " + [y, y2]); return p;
});
T("U443", "Board", "1.102.0: Notizformular im Bild und aktiv, Szenenformular mit stehenden Knöpfen, Wurf anfordern im Spielabend, ST-Entwürfe vor den Dokumenten, eine Überschrift je Session", async () => {
  const V = { width: 390, height: 844 }, inView = (p, sel) => p.locator(sel).first().evaluate(e => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; });
  let p = await openApp("player", "sessions/1", { viewport: V }); assert.equal(await p.locator(".article h2").count(), 1); assert.equal(await p.locator(".article .eyebrow", { hasText: /^Session$/ }).count(), 0, "keine zweite Überschrift");
  await p.getByRole("button", { name: "Neue Notiz", exact: true }).click(); await p.waitForTimeout(400);
  assert.ok(await inView(p, "#note-body"), "Textfeld im Bild"); assert.equal(await p.evaluate(() => document.activeElement?.id), "note-body", "Textfeld aktiv"); assert.ok(await inView(p, ".form-actions button"), "Speichern im Bild"); await p.close();
  p = await openApp("st", "scenes", { viewport: V }); await p.getByRole("button", { name: "Neue Szene", exact: true }).click(); await p.waitForTimeout(400);
  assert.ok(await inView(p, ".form-actions .primary"), "Speichern der Szene steht im Bild, ohne zu scrollen"); await p.close();
  p = await openApp("st", "play", { viewport: V }); const f = p.locator("[data-play-request]"); assert.equal(await f.locator("#dreq-attr").isVisible(), false, "anfangs zu");
  await f.locator(".fold-btn").click(); await p.waitForTimeout(500); await p.selectOption("#dreq-attr", { index: 1 }); await p.getByRole("button", { name: "Anfordern", exact: true }).click(); await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => window.__db.dice_requests.length), 1, "Anforderung steht in der Datenbank"); assert.equal(await p.evaluate(() => location.hash.startsWith("#play")), true, "bleibt im Spielabend"); await p.close();
  p = await openApp("st", "docs", { viewport: V }); const dr = await p.locator("[data-drafts]").evaluate(e => e.getBoundingClientRect().top), up = await p.locator(".docs").first().evaluate(e => e.getBoundingClientRect().top);
  assert.ok(dr < up || await p.locator("[data-drafts]").count() === 0, "Entwürfe vor den freigegebenen Dokumenten"); return p;
});
T("U444", "Board", "1.103.0: Upload-Formular der Dokumente ist anfangs zu, ein Tipp öffnet es, Hochladen bleibt möglich, Freigeben ohne Scrollen am Handy", async () => {
  const V = { width: 390, height: 844 };
  let p = await openApp("st", "docs", { viewport: V, upload: true }); assert.equal(await p.locator("#up-file").isVisible(), false, "anfangs zu");
  
  await p.locator("[data-upload] .fold-btn").click(); await p.waitForTimeout(500); assert.equal(await p.locator("#up-file").isVisible(), true, "ein Tipp öffnet");
  await p.setInputFiles("#up-file", { name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hallo") }); await p.fill("#up-title", "Neu"); await p.getByRole("button", { name: "Hochladen", exact: true }).click(); await p.waitForTimeout(800);
  assert.ok(await p.locator("[data-doc]", { hasText: "Neu" }).count(), "Dokument steht in der Liste"); await p.close();
  p = await openApp("st", "docs", { viewport: V, upload: true }); const top = await p.getByRole("button", { name: "Freigeben", exact: true }).first().evaluate(e => e.getBoundingClientRect().bottom);
  assert.ok(top <= V.height, "Freigeben ohne Scrollen im Bild: " + top); return p;
});
T("U459", "Karte", "1.110.3: Verbindung per Antippen: Während das vorausgefüllte Formular offen ist ruht der Modus, nach Abbrechen und nach Speichern läuft er weiter, bis der Knopf erneut getippt wird", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  const link = p.getByRole("button", { name: "Verbindung per Antippen", exact: true }); await link.click();
  const names = await cyEval(p, cy => cy.nodes().slice(0, 3).map(n => n.data("label"))); const before = await cyEval(p, cy => cy.edges().length);
  await tapNode(p, names[0]); await tapNode(p, names[1]); await p.waitForTimeout(300); assert.equal(await p.locator("#ef-from").count(), 1, "Formular offen"); assert.equal(await link.getAttribute("aria-pressed"), "true", "Modus ruht, ist aber nicht beendet"); assert.match(await p.locator(".row .muted").last().innerText(), /ruht/, "Statuszeile sagt ruht");
  await mp(p).getByRole("button", { name: "Abbrechen" }).click(); await p.waitForTimeout(300); assert.equal(await p.locator("#ef-from").count(), 0);
  assert.match(await p.locator(".row .muted").last().innerText(), /Ausgangsknoten/, "Modus läuft nach Abbrechen weiter");
  await tapNode(p, names[0]); await tapNode(p, names[2]); await p.waitForTimeout(300); assert.equal(await p.locator("#ef-from").count(), 1, "zweite Verbindung: Formular wieder offen");
  await p.fill("#ef-label", "kennt"); await mp(p).getByRole("button", { name: "Speichern" }).click(); await p.waitForTimeout(700); assert.equal(await cyEval(p, cy => cy.edges().length), before + 1, "Verbindung angelegt");
  assert.match(await p.locator(".row .muted").last().innerText(), /Ausgangsknoten/, "Modus läuft nach Speichern weiter");
  await link.click(); assert.equal(await link.getAttribute("aria-pressed"), "false", "Knopf beendet den Modus"); return p;
});
T("U460", "Karte", "1.114.0: „⋯“-Menü der Karten als schwebendes Popover am Knopf (PC und Handy gleich, nicht gedimmt, stark gerundet, Symbol links); Esc und Tipp daneben schließen; Aktion schließt, Auswahlfeld nicht; Pfeiltasten; Beschriftung für Screenreader", async () => {
  let p = await openApp("player", "map", { wait: 1800, motion: true }); const btn = p.locator(".more-menu .more-btn");
  assert.equal(await btn.getAttribute("aria-label"), "Werkzeuge"); assert.equal(await btn.getAttribute("aria-expanded"), "false"); assert.equal(await p.locator(".more-pop").count(), 0, "zu: nichts im Dokument");
  const box = await btn.boundingBox(); assert.ok(box.x > 700, "oben rechts: " + box.x);
  await btn.click(); await p.waitForTimeout(350); assert.equal(await btn.getAttribute("aria-expanded"), "true"); assert.equal(await p.locator(".more-pop").evaluate(e => getComputedStyle(e).position), "absolute", "PC: Menü am Knopf");
  await p.keyboard.press("ArrowDown"); assert.ok(await p.evaluate(() => !!document.activeElement.closest(".more-pop")), "Fokus im Menü");
  await p.selectOption("#map-symstyle", "sigil"); await p.waitForTimeout(250); assert.equal(await p.locator(".more-pop").count(), 1, "Auswahlfeld lässt das Menü offen");
  await p.keyboard.press("Escape"); await p.waitForTimeout(400); assert.equal(await p.locator(".more-pop").count(), 0, "Esc schließt"); assert.equal(await p.evaluate(() => document.activeElement.classList.contains("more-btn")), true, "Fokus zurück auf ⋯");
  await btn.click(); await p.waitForTimeout(300); await p.mouse.click(200, 400); await p.waitForTimeout(400); assert.equal(await p.locator(".more-pop").count(), 0, "Tipp daneben schließt");
  await btn.click(); await p.waitForTimeout(300); await p.locator(".more-pop").getByRole("button", { name: "Bild (.png)" }).click().catch(() => {}); await p.waitForTimeout(400); assert.equal(await p.locator(".more-pop").count(), 0, "Aktion schließt");
  await p.close();
  p = await openApp("player", "map", { viewport: { width: 390, height: 800 }, wait: 1800, motion: true, touch: true }); await p.locator(".more-menu .more-btn").click(); await p.waitForTimeout(450);
  const r = await p.locator(".more-pop").evaluate(e => { const b = e.getBoundingClientRect(), k = document.querySelector(".more-btn").getBoundingClientRect(); return { pos: getComputedStyle(e).position, w: Math.round(b.width), gap: Math.round(b.top - k.bottom), right: Math.round(b.right), kr: Math.round(k.right), rad: parseFloat(getComputedStyle(e).borderTopLeftRadius), vh: innerHeight, bottom: Math.round(b.bottom) }; });
  assert.equal(r.pos, "absolute", "Handy: Popover am Knopf, kein Blatt"); assert.ok(r.w >= 230 && r.w <= 320, "Breite " + r.w); assert.ok(r.gap >= 0 && r.gap <= 16, "direkt am Knopf: " + r.gap); assert.ok(Math.abs(r.right - r.kr) <= 2, "rechtsbündig zum Knopf"); assert.ok(r.rad >= 20, "stark gerundet: " + r.rad); assert.ok(r.bottom < r.vh - 100, "nicht am unteren Rand");
  assert.equal(await p.locator(".more-grip, .more-title").count(), 0, "kein Griff und keine Überschrift mehr");
  assert.equal(await p.locator(".more-backdrop").evaluate(e => getComputedStyle(e).backgroundColor), "rgba(0, 0, 0, 0)", "Inhalt dahinter bleibt ungedimmt");
  assert.ok(await p.locator(".more-pop .more-item svg[aria-hidden]").count() >= 2, "Zeilen mit Symbol links");
  await p.mouse.click(40, 700); await p.waitForTimeout(500); assert.equal(await p.locator(".more-pop").count(), 0, "Tipp daneben schließt");
  await p.locator(".more-menu .more-btn").click(); await p.waitForTimeout(450); await p.keyboard.press("Escape"); await p.waitForTimeout(500); assert.equal(await p.locator(".more-pop").count(), 0, "Esc schließt"); return p;
});
T("U461", "Bedienung", "1.112.0: Nebenaktionen hinter „⋯“: Charaktere (ST: XP, leerer Charakter), Chronik (ST), Wiki (Kategorie hinzufügen für alle, verwalten nur ST); Hauptaktionen bleiben sichtbar; Spieler sehen kein ⋯ bei Charakteren", async () => {
  const st = await openApp("st", "chars"); assert.equal(await st.getByRole("button", { name: "Charakter erstellen" }).isVisible(), true, "Hauptaktion sichtbar");
  assert.equal(await st.getByRole("button", { name: "XP vergeben" }).count(), 0, "XP vergeben nicht mehr offen im Kopf"); await openMore(st);
  assert.deepEqual(await st.locator(".more-pop .more-body button").allInnerTexts(), ["XP vergeben", "Leeren Charakter anlegen"]); await st.close();
  const pl = await openApp("player", "chars"); assert.equal(await pl.locator(".more-menu").count(), 0, "Spieler: kein ⋯ bei Charakteren"); await pl.close();
  const w = await openApp("player", "wiki"); await openMore(w); assert.deepEqual(await w.locator(".more-pop .more-body button").allInnerTexts(), ["Kategorie hinzufügen"]); await w.close();
  const sw = await openApp("st", "wiki"); await openMore(sw); assert.deepEqual(await sw.locator(".more-pop .more-body button").allInnerTexts(), ["Kategorie hinzufügen", "Kategorie verwalten"]); return sw;
});
T("U462", "Karte", "1.113.0: „Verbindung von hier“ im Detailblatt: schaltet auf Bearbeitung, nimmt den Eintrag als Ausgangsknoten, Blatt geht zu, ein Tipp aufs Ziel öffnet das Formular mit Von und Nach, danach läuft der Modus weiter", async () => {
  for (const [role, view] of [["player", "map"], ["st", "st"]]) {
    const p = await openApp(role, view, { wait: 2200 }); const names = await cyEval(p, cy => cy.nodes().slice(0, 2).map(n => n.data("label"))); const before = await cyEval(p, cy => cy.edges().length);
    await tapNode(p, names[0]); await p.waitForTimeout(400); assert.equal(await p.getByRole("button", { name: "Bearbeitung", exact: true }).getAttribute("aria-pressed"), "false", role + ": Ansicht");
    await p.locator("[data-connect-from]").first().click(); await p.waitForTimeout(400);
    assert.equal(await p.getByRole("button", { name: "Bearbeitung", exact: true }).getAttribute("aria-pressed"), "true", role + ": auf Bearbeitung geschaltet");
    assert.equal(await p.getByRole("button", { name: "Verbindung per Antippen", exact: true }).getAttribute("aria-pressed"), "true", role + ": Modus läuft"); assert.equal(await p.locator("[data-connect-from]").count(), 0, "Blatt zu");
    assert.match(await p.locator("[data-map-status]").innerText(), new RegExp("Von: " + names[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), role + ": Ausgangsknoten steht in der Statuszeile");
    await tapNode(p, names[1]); await p.waitForTimeout(300); assert.equal(await p.locator("#ef-from option:checked").innerText(), names[0]); assert.equal(await p.locator("#ef-to option:checked").innerText(), names[1]);
    await p.fill("#ef-label", "kennt"); await mp(p).getByRole("button", { name: "Speichern" }).click(); await p.waitForTimeout(700); assert.equal(await cyEval(p, cy => cy.edges().length), before + 1, role + ": Verbindung angelegt");
    assert.match(await p.locator("[data-map-status]").innerText(), /Ausgangsknoten/, role + ": Modus läuft weiter"); await p.close();
  }
  return null;
});
T("U458", "Karte", "1.110.2: Formular und Verbindungsmodus schließen sich aus; zweiter Tipp auf Hinzufügen schließt; schon eingetippter Text wird nicht ohne Rückfrage verworfen", async () => {
  const p = await openApp("player", "map", { wait: 1800 }); await p.getByRole("button", { name: "Bearbeitung", exact: true }).click();
  const add = p.getByRole("button", { name: "Verbindung per Formular", exact: true }), link = p.getByRole("button", { name: "Verbindung per Antippen", exact: true });
  await add.click(); assert.equal(await p.locator("#ef-from").count(), 1, "Formular offen"); await add.click(); await p.waitForTimeout(300); assert.equal(await p.locator("#ef-from").count(), 0, "zweiter Tipp schließt (nichts eingetippt, keine Rückfrage)");
  await add.click(); await link.click(); await p.waitForTimeout(300); assert.equal(await p.locator("#ef-from").count(), 0, "Verbindung per Antippen schließt das leere Formular"); assert.equal(await link.getAttribute("aria-pressed"), "true", "Verbindungsmodus läuft");
  await add.click(); await p.waitForTimeout(300); assert.equal(await link.getAttribute("aria-pressed"), "false", "Formular öffnen beendet den Verbindungsmodus"); assert.equal(await p.locator("#ef-from").count(), 1);
  await p.fill("#ef-label", "kennt"); await link.click(); await p.waitForTimeout(300);
  await p.getByRole("button", { name: "Weiter bearbeiten" }).click(); await p.waitForTimeout(300); assert.equal(await p.inputValue("#ef-label"), "kennt", "Text bleibt nach Rückfrage Nein"); assert.equal(await link.getAttribute("aria-pressed"), "false");
  await add.click(); await p.waitForTimeout(300); assert.ok(await p.getByRole("button", { name: "Weiter bearbeiten" }).count(), "Rückfrage auch beim Schließen mit Text"); await p.getByRole("button", { name: "Verwerfen" }).click(); await p.waitForTimeout(300); assert.equal(await p.locator("#ef-from").count(), 0, "verworfen");
  return p;
});
T("U448", "Karten", "1.107.1: Legende und Filter am Handy kompakt: offen höchstens 220 px hoch, Einträge einzeilig und flach, Trefferfläche größer als der Eintrag", async () => {
  for (const [role, view] of [["player", "map"], ["st", "st"]]) {
    const p = await openApp(role, view, { viewport: { width: 390, height: 800 }, wait: 2200 }); await openLegend(p);
    const m = await p.evaluate(() => { const d = document.querySelector("details.legend-fold"), cs = [...d.querySelectorAll(".chip")]; return { h: Math.round(d.getBoundingClientRect().height), n: cs.length, ch: Math.round(Math.max(...cs.map(c => c.getBoundingClientRect().height))), over: document.documentElement.scrollWidth > innerWidth, hit: (() => { const c = cs[0].getBoundingClientRect(), el = document.elementFromPoint(c.left + c.width / 2, c.bottom + 1.5); return el === cs[0] || cs[0].contains(el); })() }; });
    assert.equal(m.hit, true, role + ": Trefferfläche reicht über den sichtbaren Eintrag hinaus");
    assert.ok(m.h <= 220, role + ": Kachel offen zu hoch " + m.h + " (" + m.n + " Einträge)"); assert.ok(m.ch <= 26, role + ": Eintrag einzeilig und flach " + m.ch); assert.equal(m.over, false, "kein Überlauf nach rechts");
    if (role === "player") await p.close(); else return p;
  }
});
T("U446", "Wiki", "1.109.0: Akkordeon (Kopfzeile bleibt oben stehen): Kategorie antippen klappt ihre Einträge auf und die andere zu, Handy: alle zu, Eintrag im Bild", async () => {
  const V = { width: 390, height: 844 };
  const p = await openApp("player", "wiki", { viewport: V, wait: 800 });
  assert.equal(await p.locator(".wiki-acc.open").count(), 0, "Handy: alle zu");
  await p.locator(".wiki-acc-h", { hasText: "Personen" }).click(); await p.waitForTimeout(600);
  assert.equal(await p.locator(".wiki-acc.open").count(), 1); assert.ok(await p.locator(".wiki-acc.open .list button", { hasText: "Prinz" }).isVisible(), "Eintrag sichtbar");
  const top = await p.locator(".wiki-acc.open").evaluate(e => e.getBoundingClientRect().top); assert.ok(top >= 0 && top < V.height - 200, "Kategorie im Bild: " + top);
  await p.locator(".wiki-acc-h", { hasText: "Personen" }).click(); await p.waitForTimeout(300); assert.equal(await p.locator(".wiki-acc.open").count(), 0, "zweiter Tipp klappt zu");
  const q = await openApp("player", "wiki"); assert.equal(await q.locator(".wiki-acc.open").count(), 1, "PC: erste Kategorie offen");
  assert.equal(await q.locator(".wiki-acc.open > .wiki-acc-h").evaluate(e => getComputedStyle(e).position), "sticky", "offene Kategorie bleibt oben stehen");
  assert.notEqual(await q.locator(".wiki-acc.open").evaluate(e => getComputedStyle(e).overflow), "hidden", "overflow:hidden würde sticky aufheben");
  if (process.env.WIKI_SHOT) { await q.screenshot({ path: process.env.WIKI_SHOT + "-pc.png" }); await p.locator(".wiki-acc-h", { hasText: "Personen" }).click(); await p.waitForTimeout(400); await p.screenshot({ path: process.env.WIKI_SHOT + "-phone.png" }); }
  return q;
});
T("U449", "Wiki", "1.116.1: Suche und offene (Hell, Dunkel, Rave) Kategorie bleiben beim Scrollen durch eine lange Liste unter der Kopfleiste stehen, Tags eingeklappt (gemessen, Handy und PC, nach der Animation)", async () => {
  let last;
  for (const th of ["light", "dark", "rave"]) for (const [name0, V] of [["Handy", { width: 390, height: 844 }], ["PC", { width: 1280, height: 800 }]]) {
    const name = name0 + "/" + th;
    const p = await openApp("player", "wiki", { viewport: V, wait: 800, scheme: th === "light" ? "light" : "dark", init: 'localStorage.setItem("kbn-theme", "' + th + '")' });
    assert.equal(await p.evaluate(() => document.documentElement.dataset.theme || ""), th === "light" ? "light" : th, name + ": Theme gesetzt");
    await p.evaluate(() => { const c = window.__db.wiki_categories[0]; for (let i = 0; i < 60; i++) window.__db.wiki_pages.push({ id: "00000000-0000-4000-8000-" + String(i).padStart(12, "0"), category_id: c.id, title: "Langer Eintrag " + String(i).padStart(2, "0"), body: "x", tags: [], st_only: false, kanonisch: true, created_by: null, updated_by: null, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z" }); location.hash = "#start"; });
    await p.waitForTimeout(500); await p.evaluate(() => { location.hash = "#wiki"; }); await p.waitForTimeout(900);
    const open = p.locator(".wiki-acc.open > .wiki-acc-h").first();
    if (!(await open.count())) { await p.locator(".wiki-acc-h").first().click(); await p.waitForTimeout(600); }
    assert.ok((await p.locator(".wiki-acc.open .list button").count()) >= 60, name + ": lange Liste fehlt");
    const bar = await p.evaluate(() => { const h = document.querySelector("header.top"), r = h ? h.getBoundingClientRect() : null; return r && r.top <= 1 && r.width >= innerWidth * .9 ? r.bottom : 0; });
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
    const gap0 = await p.evaluate(() => { const i = document.querySelector("#wiki-search").getBoundingClientRect(), b = [...document.querySelectorAll(".wiki-nav > .btn")][0].getBoundingClientRect(); return b.top - i.bottom; });
    const y0 = await open.evaluate(e => e.getBoundingClientRect().top);
    await p.evaluate(() => window.scrollBy(0, 900)); await p.waitForTimeout(400);
    const y1 = await open.evaluate(e => e.getBoundingClientRect().top);
    const sr = await p.locator(".wiki-search").evaluate(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
    assert.ok(sr.top >= bar - 1 && sr.top <= bar + 6, name + ": Suche bleibt nicht stehen: " + Math.round(sr.top) + ", Kopfleiste unten " + Math.round(bar));
    const shape = await p.evaluate(() => { const h = document.querySelector(".wiki-acc.open > .wiki-acc-h"), r = h.getBoundingClientRect(), x = r.left + r.width / 2, at = y => document.elementFromPoint(x, y), cs = getComputedStyle(h); return { rad: parseFloat(cs.borderTopLeftRadius), shadow: cs.boxShadow, onTop: !!at(r.top + 1)?.closest(".wiki-acc-h"), above: !!at(r.top - 2)?.closest(".wiki-search"), left: !!document.elementFromPoint(r.left + 20, r.top + 4)?.closest(".wiki-acc-h") }; });
    assert.ok(shape.rad >= 10, name + ": feste Kopfzeile verliert die runde Form: " + shape.rad); assert.match(shape.shadow, /inset/, name + ": Linie oben fehlt: " + shape.shadow);
    assert.ok(shape.onTop && shape.above && shape.left, name + ": am oberen Rand scheint etwas durch " + JSON.stringify(shape));
    const gap1 = await p.evaluate(() => document.querySelector(".wiki-acc.open > .wiki-acc-h").getBoundingClientRect().top - document.querySelector("#wiki-search").getBoundingClientRect().bottom);
    assert.ok(gap1 >= 10 && Math.abs(gap1 - gap0) <= 3, name + ": Abstand Suche zur Kopfzeile beim Scrollen " + Math.round(gap1) + " px, in Ruhe " + Math.round(gap0) + " px");
    assert.ok(y1 >= sr.bottom - 2 && y1 <= sr.bottom + 6, name + ": Kopfzeile liegt nicht direkt unter der Suche: " + Math.round(y1) + " gegen " + Math.round(sr.bottom));
    assert.ok(y1 >= bar - 1 && y1 <= bar + 120, name + ": Kopfzeile bleibt nicht stehen: vorher " + Math.round(y0) + ", nachher " + Math.round(y1) + ", Kopfleiste unten " + Math.round(bar));
    await p.evaluate(() => window.scrollBy(0, 400)); await p.waitForTimeout(300);
    const y2 = await open.evaluate(e => e.getBoundingClientRect().top); assert.ok(Math.abs(y2 - y1) <= 1, name + ": Kopfzeile wandert beim Weiterscrollen: " + y1 + " -> " + y2);
    await p.locator(".wiki-search .more-btn").click(); await p.waitForTimeout(400);
    const pop = await p.evaluate(() => { const m = document.querySelector(".wiki-search .more-pop"); if (!m) return null; const r = m.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + 24); return { top: r.top, hit: !!e?.closest(".more-pop") }; });
    assert.ok(pop && pop.hit, name + ": das ⋯-Menü liegt unter der festen Kopfzeile " + JSON.stringify(pop));
    await p.keyboard.press("Escape"); await p.waitForTimeout(200); if (await p.locator(".wiki-search .more-pop").count()) await p.mouse.click(5, V.height - 5);
    const tg = p.locator(".wiki-acc.open .wiki-tags"); if (await tg.count()) assert.equal(await tg.evaluate(e => e.open), false, name + ": Tags anfangs zu");
    await open.click(); await p.waitForTimeout(500); assert.equal(await p.locator(".wiki-acc.open").count(), 0, name + ": Tipp klappt zu");
    const top = await p.locator(".wiki-acc-h").first().evaluate(e => e.getBoundingClientRect().top); assert.ok(top >= bar && top < V.height - 100, name + ": Kategorie nach dem Zuklappen im Bild und nicht unter der Suche: " + top);
    if (last) await last.close(); last = p;
  }
  return last;
});
// ---------- Ende Würfelprotokoll ----------

// ---------- Wiederkehrende Prüfungen über alle Ansichten (1.107.1, aus der erneuten UI-Prüfung) ----------
const VIEWS_ALL = { player: ["start", "chars", "sessions", "chronicles", "map", "wiki", "docs", "private", "manual"], st: ["start", "chars", "sessions", "chronicles", "wiki", "docs", "st", "st/private", "st/group", "scenes", "play"] };
T("U453", "Navigation", "1.110.1: Seitenleiste des Storyteller-Bereichs am PC und iPad quer: Schrift mindestens 11 px, nichts läuft über, Tipp öffnet den Bereich", async () => {
  for (const [w, h] of [[1000, 800], [1180, 820], [1440, 900]]) {
    const p = await openApp("st", "start", { viewport: { width: w, height: h }, caps: true });
    const r = await p.locator("#st-subnav button:visible").evaluateAll(b => b.map(x => ({ t: x.textContent, title: x.title, fs: parseFloat(getComputedStyle(x).fontSize), cut: x.scrollWidth > x.clientWidth + 1 })));
    assert.deepEqual(r.map(x => x.title), ["Beziehungskarte", "Szenen", "Spielabend", "Private Spielernotizen", "Gruppe"], w + " px");
    for (const x of r) { assert.ok(x.fs >= 11, `${w} px: Schrift ${x.fs} (${x.t})`); assert.equal(x.cut, false, `${w} px: abgeschnitten: ${x.t}`); }
    await stTab(p, "Gruppe").click(); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => location.hash), "#st/group", w + " px"); await p.close();
  }
});
T("U454", "Barrierefreiheit", "1.110.1: Jedes Feld, jeder Knopf und jeder Aufklapper hat in allen Ansichten einen Namen (Spieler und Storyteller, Handy)", async () => {
  let last;
  for (const role of ["player", "st"]) {
    const p = await openApp(role, "start", { viewport: { width: 390, height: 800 }, touch: true });
    for (const v of VIEWS_ALL[role]) {
      await p.evaluate(x => { location.hash = x; }, v); await p.waitForTimeout(450);
      const bad = await p.evaluate(() => [...document.querySelectorAll("#main :is(button,a[href],input,select,textarea,summary,[role=button],[role=switch])")].filter(e => e.type !== "hidden" && !e.closest("[hidden]") && getComputedStyle(e).display !== "none")
        .filter(e => { const lab = e.getAttribute("aria-label") || (e.getAttribute("aria-labelledby") && document.getElementById(e.getAttribute("aria-labelledby"))?.textContent) || e.title || (e.labels && e.labels.length) || e.getAttribute("placeholder") || [...e.querySelectorAll("img[alt]")].some(i => i.alt) || (e.textContent || "").trim(); return !lab; })
        .map(e => e.outerHTML.slice(0, 120)));
      assert.deepEqual(bad, [], `${role} ${v}: ohne Namen`);
    }
    if (last) await last.close(); last = p;
  }
  return last;
});
T("U455", "Board", "1.110.1: Aufklapper (details) und Kacheln: mehrfaches schnelles Auf und Zu endet im verlangten Zustand, der Inhalt ist danach sichtbar (alle Ansichten, beide Rollen, Handy und PC)", async () => {
  let last;
  for (const [role, vp] of [["player", { width: 390, height: 800 }], ["st", { width: 390, height: 800 }], ["st", { width: 1440, height: 900 }], ["player", { width: 1440, height: 900 }]]) {
    const p = await openApp(role, "start", { viewport: vp, scheme: "dark", motion: true, touch: vp.width < 600 });
    for (const v of VIEWS_ALL[role]) {
      await p.evaluate(x => { location.hash = x; }, v); await p.waitForTimeout(400);
      const bad = await p.evaluate(async () => {
        const sleep = ms => new Promise(r => setTimeout(r, ms)), bad = [];
        const shown = k => { const cs = getComputedStyle(k); return cs.display === "none" || (cs.opacity === "1" && (k.getBoundingClientRect().height > 0 || !k.textContent.trim())); };
        // Die Ansichten zeichnen sich beim Umschalten teils neu: Elemente werden vor jedem Schritt über ihre Nummer neu gesucht
        const dets = () => [...document.querySelectorAll("#main details")].filter(d => d.querySelector(":scope > summary")?.getBoundingClientRect().height > 0), nd = Math.min(dets().length, 6);
        for (let n = 0; n < nd; n++) {
          const D = () => dets()[n], S = () => D().querySelector(":scope > summary"), label = (S().textContent || "").trim().slice(0, 30);
          if (D().open) { S().click(); await sleep(400); }
          for (let i = 0; i < 3; i++) { S().click(); await sleep(50); S().click(); await sleep(50); } // dreimal auf und zu, endet zu
          await sleep(450); if (D().open) bad.push("details nicht zu: " + label);
          S().click(); await sleep(450); const d = D(); if (!d.open) { bad.push("details nicht offen: " + label); continue; }
          const dead = [...d.children].filter(k => k !== S() && !shown(k)); if (dead.length) bad.push("details Inhalt unsichtbar: " + label);
          if (d.style.overflow || d.getAnimations().length) bad.push("details Rest der Animation: " + label);
        }
        const folds = () => [...document.querySelectorAll("#main .fold-btn")].filter(b => b.closest("[data-folded]") && b.getBoundingClientRect().height > 0), nf = Math.min(folds().length, 6);
        for (let n = 0; n < nf; n++) {
          const B = () => folds()[n], label = B().getAttribute("aria-label") || "", box0 = B().closest("[data-folded]"), start = box0.getAttribute("data-folded");
          for (let i = 0; i < 4; i++) { B().click(); await sleep(60); } await sleep(500);
          let box = B().closest("[data-folded]"); if (box.getAttribute("data-folded") !== start) bad.push("Kachel Zustand nach 4 Klicks: " + label);
          if (box.getAttribute("data-folded") === "1") { B().click(); await sleep(500); box = B().closest("[data-folded]"); }
          if (box.getAttribute("data-folded") !== "0") { bad.push("Kachel nicht offen: " + label); continue; }
          const dead = [...box.children].filter(k => !k.classList.contains("fold-ghost") && !k.classList.contains("fold-keep") && !shown(k)); if (dead.length) bad.push("Kachel Inhalt unsichtbar: " + label);
          if (box.style.overflow || box.querySelector(".fold-ghost")) bad.push("Kachel Rest der Animation: " + label);
        }
        return bad;
      });
      assert.ok(!bad.length, `${role} ${vp.width} ${v}: ${bad.join(" / ")}`);
    }
    if (last) await last.close(); last = p;
  }
  return last;
});
T("U456", "Board", "1.110.1: Kein seitliches Scrollen an iPad hoch und quer und am PC, hell und dunkel, in allen Ansichten (Spieler und Storyteller)", async () => {
  let last;
  for (const role of ["player", "st"]) for (const [w, h] of [[820, 1100], [1180, 820], [1440, 900]]) for (const scheme of ["light", "dark"]) {
    const p = await openApp(role, "start", { viewport: { width: w, height: h }, scheme });
    for (const v of VIEWS_ALL[role]) {
      await p.evaluate(x => { location.hash = x; }, v); await p.waitForTimeout(350);
      const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(o <= 0, `${role} ${v} (${w} px, ${scheme}): ${o} px zu breit`);
    }
    if (last) await last.close(); last = p;
  }
  return last;
});
T("U457", "Storyteller", "1.110.1: Gruppe: Kontrollkästchen „Für Spieler unsichtbar“ hat einen zugänglichen Namen", async () => {
  const p = await openApp("st", "st/group"); await p.locator("[data-hidden]").first().waitFor();
  assert.equal(await p.locator("[data-hidden]").evaluateAll(l => l.every(e => e.getAttribute("aria-label") === "Für Spieler unsichtbar")), true); return p;
});
T("U473", "Würfeln", "1.123.0: Schwebende Würfel: Knopf auf jeder Seite, Würfelfeld bleibt beim Seitenwechsel offen, kein Knopf am geöffneten Bogen; der ST wählt den Charakter", async () => {
  const p = await openApp("player", "sessions"); const fab = p.locator(".dice-fab");
  await fab.waitFor(); assert.equal(await p.locator(".dice-float-pop").count(), 0, "zu: kein Feld");
  await fab.click(); await p.locator(".dice-float-pop [data-dice-pool]").waitFor();
  await p.locator(".dice-float-pop .btn.primary", { hasText: "Würfeln" }).click(); await p.locator(".dice-float-pop [data-dice-verdict]").waitFor();
  await p.evaluate(() => { location.hash = "#wiki"; }); await p.waitForTimeout(500);
  assert.equal(await p.locator(".dice-float-pop [data-dice-verdict]").count(), 1, "bleibt mit Ergebnis offen");
  const box = await p.locator(".dice-float-pop").boundingBox(), vp = p.viewportSize(); assert.ok(box.x >= 0 && box.x + box.width <= vp.width + 1, "Feld im Bild");
  await p.keyboard.press("Escape"); await p.waitForTimeout(400); assert.equal(await p.locator(".dice-float-pop").count(), 0, "Esc schließt");
  await p.evaluate(() => { location.hash = "#chars"; }); await p.waitForTimeout(500); await p.locator(".pc", { hasText: "Lukas" }).click(); await p.waitForTimeout(600);
  assert.equal(await p.locator(".dice-fab").count(), 0, "eigener Bogen: kein Knopf");
  const q = await openApp("st", "sessions"); await q.waitForTimeout(600); await q.locator(".dice-fab").click(); await q.locator(".dice-float-pop select[aria-label=\"Würfeln für Charakter\"]").waitFor();
  await q.locator(".dice-float-pop .btn.primary", { hasText: "Würfeln" }).click(); await q.locator(".dice-float-pop [data-dice-verdict]").waitFor(); return q;
});
T("U474", "Sessions", "1.125.0: Private ST-Zusammenfassung: nur der ST sieht und speichert sie, Spieler weder Abschnitt noch Text", async () => {
  const a = await openApp("player", "sessions/1"); assert.equal(await a.locator("[data-stsum]").count(), 0); assert.equal(await a.getByText("Geheimer Hinweis zum Test.").count(), 0);
  await a.close();
  const p = await stSession(); const box = p.locator("[data-stsum] textarea"); assert.equal(await box.inputValue(), "Geheimer Hinweis zum Test.");
  await box.fill("Neue private Notiz"); await p.locator("[data-stsum]").getByRole("button", { name: "Zusammenfassung sichern" }).click(); await waitToast(p, /Gespeichert/);
  assert.equal((await db(p, "session_st_notes")).find(x => x.session_number === 1).body, "Neue private Notiz");
  assert.equal((await db(p, "session_info")).find(x => x.session_number === 1).summary.includes("Neue private"), false, "nicht in der Zusammenfassung für alle"); return p;
});
T("U471", "Übersicht", "1.122.0: Der ST wählt Sessions für die Übersicht; ohne Auswahl der früheste Termin; Spieler können die Auswahl nicht setzen", async () => {
  const d = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const p = await openApp("player", "start");
  await p.evaluate(([a, b]) => { window.__db.sessions.push({ number: 2, title: "Früh", play_date: a }, { number: 3, title: "Spät", play_date: b, on_overview: true }); }, [d(3), d(10)]); await nav(p, "Wiki"); await nav(p, "Übersicht");
  assert.deepEqual(await p.locator(".next-session [data-next]").evaluateAll(e => e.map(x => x.dataset.next)), ["3"], "nur die gewählte Session");
  await p.evaluate(() => { window.__db.sessions.find(x => x.number === 2).on_overview = true; }); await nav(p, "Wiki"); await nav(p, "Übersicht");
  assert.deepEqual(await p.locator(".next-session [data-next]").evaluateAll(e => e.map(x => x.dataset.next)), ["2", "3"], "mehrere gewählt, nach Datum");
  await p.evaluate(() => { for (const x of window.__db.sessions) x.on_overview = false; }); await nav(p, "Wiki"); await nav(p, "Übersicht");
  assert.deepEqual(await p.locator(".next-session [data-next]").evaluateAll(e => e.map(x => x.dataset.next)), ["2"], "ohne Auswahl der früheste Termin");
  assert.equal(await p.locator("#sess-ov").count(), 0);
  const s = await openApp("st", "sessions/2"); await s.evaluate(a => window.__db.sessions.push({ number: 2, title: "Früh", play_date: a }), d(3)); await nav(s, "Wiki"); await nav(s, "Sessions"); await s.goto(s.url().split("#")[0] + "#sessions/2"); await s.waitForTimeout(300);
  await s.locator("details[data-meta] summary").click(); await s.locator("#sess-ov").check(); await s.locator("details[data-meta] button.btn").click(); await s.waitForTimeout(400);
  assert.equal(await s.evaluate(() => window.__db.sessions.find(x => x.number === 2).on_overview), true, "ST speichert die Auswahl"); await s.close(); return p;
});
T("U472", "Übersicht", "1.122.0: Kalender wechselt die Monate vor und zurück und springt zum heutigen Monat", async () => {
  const p = await openApp("player", "start"); const cal = p.locator("[data-calendar]"), start = await cal.getAttribute("data-calendar");
  await p.locator("[data-cal-next]").click(); const next = await cal.getAttribute("data-calendar"); assert.notEqual(next, start); assert.ok(next > start);
  assert.ok(await p.locator("[data-calendar] .cal-d").count() >= 28); assert.equal(await p.locator("[data-calendar] .cal-d.today").count(), 0, "heute nur im laufenden Monat");
  await p.locator("[data-cal-prev]").click(); await p.locator("[data-cal-prev]").click(); assert.ok(await cal.getAttribute("data-calendar") < start);
  await p.locator("[data-cal-today]").click(); assert.equal(await cal.getAttribute("data-calendar"), start); assert.equal(await p.locator("[data-cal-today]").count(), 0);
});

// =====================================================================
// Ausführen
// =====================================================================
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
// Aufteilung auf mehrere Prozesse: SHARD="i/n" (i ab 0) führt nur jeden n-ten Fall aus, Ergebnis in ui_results.<i>.json (zusammengeführt von run_parallel.mjs)
const shard = process.env.SHARD ? process.env.SHARD.split("/").map(Number) : null;
for (const [idx, t] of results.entries()) {
  if (only && !only.test(t.id)) { t.status = "SKIP"; continue; }
  if (shard && idx % shard[1] !== shard[0]) { t.status = "SKIP"; continue; }
  let page = null; const t0 = Date.now();
  try { page = await Promise.race([t.fn(), new Promise((_, rej) => setTimeout(() => rej(new Error("Zeitlimit: Fall dauert länger als 120 s (hängt?)")), 120000).unref())]); if (page && page.errors && page.errors.length && !["U02", "U16"].includes(t.id)) { /* nur melden, wenn Test nicht selbst Fehler erwartet */ if (page.errors.some(e => !/Invalid|Failed to fetch/.test(e))) throw new Error("JS-Fehler: " + page.errors[0]); } t.status = "PASS"; }
  catch (e) { t.status = "FAIL"; t.detail = (e.message || String(e)).split("\n").slice(0, 3).join(" ⏎ ").slice(0, 400); try { if (page && page.screenshot) await page.screenshot({ path: `${SHOTS}/${t.id}.png` }); } catch (_) {} }
  t.ms = Date.now() - t0;
  try { for (const pg of browser.contexts().flatMap(c => c.pages())) await pg.close(); } catch (_) {}
  console.log(`${t.id}\t${t.status}\t${t.area}\t${t.name}${t.detail ? "\t→ " + t.detail : ""}`);
}
fs.writeFileSync(OUT + (shard ? "/ui_results." + shard[0] + ".json" : "/ui_results.json"), JSON.stringify({ results: results.map(({ fn, ...r }) => r), live }, null, 1));
await browser.close();
const pass = results.filter(r => r.status === "PASS").length, fail = results.filter(r => r.status === "FAIL").length;
console.log(`\nUI-UAT total=${results.length} pass=${pass} fail=${fail}`);
