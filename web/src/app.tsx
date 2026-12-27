// Kiel by Night · Start: Anmeldung prüfen, Daten laden, ersten Bereich öffnen, Adresse und Verlauf verfolgen
import type { ComponentChild } from "preact";
import { APP_VERSION, SUPABASE_URL } from "./config.ts";
import { S, go, loadChars, loadProfiles, parseHash, sb, setNavRenderer, showMain } from "./core.ts";
import type { User } from "./core.ts";
import { errMsg, store } from "./lib.ts";
import { installErrorLog, flushErrors, noticeErrors } from "./errlog.ts";
import { Login } from "./login.tsx";
import { registerSW, syncPush } from "./push.ts";
import { mountShell, paintShell } from "./shell.tsx";
import { mountDetailsMotion } from "./motion.ts";
import { mountSwipe } from "./swipe.ts";
import "./views/overview.tsx";
import "./views/characters.tsx";
import "./views/creator.tsx";
import "./views/chronicles.tsx";
import "./views/sessions.tsx";
import "./views/scenepool.tsx";
import "./views/private.tsx";
import "./views/playermap.tsx";
import "./views/wiki.tsx";
import "./views/docs.tsx";
import "./views/search.tsx";
import "./views/manual.tsx";
import "./views/storyteller.tsx";
import "./views/play.tsx";
import "./views/dicelog.tsx";

const VALID = new Set(["start", "chars", "chronicles", "sessions", "scenes", "map", "wiki", "docs", "dice", "search", "manual", "private", "st", "play", "create"]);
setNavRenderer(paintShell);
// Bereich zur Adresse zeigen; unbekannte Adressen führen beim Start zur Übersicht
function openHash(fallback?: string) {
  const r = parseHash(location.hash);
  if (VALID.has(r.view)) go(r.view, r.arg, { replace: true }); else if (fallback) go(fallback, null, { replace: true });
}
function showLogin(message?: string) { const form: ComponentChild = <Login message={message} />; showMain(form); }

let started = false, entering = false;
async function enter(user: User) {
  if (entering || started) return;
  entering = true;
  try { await enterInner(user); } finally { entering = false; }
}
async function enterInner(user: User) {
  S.user = user;
  try { await Promise.all([loadProfiles(), loadChars()]); }
  catch (e) { showLogin("Daten konnten nicht geladen werden: " + errMsg(e)); return; }
  if (!S.profiles.has(user.id)) { showLogin("Für dieses Konto gibt es kein Profil. Der Storyteller muss es anlegen."); return; }
  started = true;
  void syncPush();
  void flushErrors(); if (S.isST) void noticeErrors();
  // Besuch: Liegt die letzte Aktivität mehr als 30 Minuten zurück, beginnt ein neuer Besuch und ihr Zeitpunkt wird zur Marke
  // für "Neu seit deinem letzten Besuch" (je Konto, nur in diesem Browser).
  const seenKey = "kbn-seen:" + user.id, prevKey = "kbn-seen-prev:" + user.id, seen = store(seenKey);
  if (seen && Date.now() - Date.parse(seen) > 30 * 60000) store(prevKey, seen);
  store(seenKey, new Date().toISOString());
  S.lastVisit = store(prevKey) || null;
  openHash("start");
}

(async function boot() {
  installErrorLog();
  registerSW();
  if (SUPABASE_URL.includes("DEIN-PROJECT-REF")) { showMain(<div class="notice bad">web/src/config.ts ist noch nicht ausgefüllt (Supabase-URL und anon key).</div>); return; }
  paintShell(); mountShell();
  const { data } = await sb.auth.getSession();
  if (data.session) await enter(data.session.user); else showLogin();
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === "SIGNED_IN" && session && !started) enter(session.user);
    if (ev === "SIGNED_OUT") { started = false; S.user = null as unknown as User; paintShell(); showLogin(); }
  });
  // Zurück- und Vor-Taste des Browsers sowie von Hand geänderte Adressen
  const sync = () => { if (started && location.hash !== S.route) openHash(); };
  window.addEventListener("popstate", sync); window.addEventListener("hashchange", sync);
  mountSwipe(document.getElementById("nav")!); mountDetailsMotion();
  console.info("Kiel by Night v" + APP_VERSION);
})();
