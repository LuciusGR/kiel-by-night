// Kiel by Night · Start, Anmeldung, Navigation
import { h, toast, errMsg, store, diagnoseNetwork } from "./lib.js";
import { sb, S, go, parseHash, loadProfiles, loadChars, setNavRenderer, personName } from "./core.js";
import { SUPABASE_URL, APP_VERSION } from "./config.js";
import { mountFooter } from "./legal.js";
import { mountSwipe } from "./swipe.js";
import { mountFold } from "./board_fold.js";
import { registerSW, pushSupported, pushState, enablePush, disablePush, pushNeedsInstall, canInstall, install, installHelpText, isStandalone } from "./push.js";
import "./views/overview.js";
import "./views/characters.js";
import "./views/creator.js";
import "./views/chronicles.js";
import "./views/sessions.js";
import "./views/scenepool.js";
import "./views/private.js";
import "./views/playermap.js";
import "./views/wiki.js";
import "./views/docs.js";
import "./views/search.js";
import "./views/manual.js";
import "./views/storyteller.js";
import "./views/play.js";
import "./views/dicelog.js";
import { ST_VIEWS, stSubnav } from "./views/sttabs.js";

const NAV = [["start", "Übersicht"], ["chars", "Charaktere"], ["sessions", "Sessions"], ["map", "Spielerkarte"], ["wiki", "Wiki"], ["docs", "Dokumente"], ["dice", "Würfel"]];
const VALID = new Set(["start", "chars", "chronicles", "sessions", "scenes", "map", "wiki", "docs", "dice", "search", "manual", "private", "st", "play", "create"]);

// Supabase Auth braucht eine E-Mail als Kennung. Die Gruppe meldet sich mit einem Benutzernamen an, intern wird
// daraus name@kbn.invalid (".invalid" kann nie eine echte Adresse sein, es werden keine Mails verschickt).
// Eine eingetippte Adresse mit @ geht unverändert durch, so bleiben bestehende Konten nutzbar.
const LOGIN_DOMAIN = "kbn.invalid";
export function toLoginEmail(input) {
  const v = String(input || "").trim().toLowerCase();
  if (v.includes("@")) return /^[^\s@]+@[^\s@]+$/.test(v) ? v : null;
  return /^[a-z0-9._-]{2,32}$/.test(v) ? v + "@" + LOGIN_DOMAIN : null;
}

// Suche als Lupe in der Kopfzeile: Antippen klappt das Feld aus, Esc oder Verlassen mit leerem Feld klappt es ein (1.58.1)
function setSearchOpen(on) {
  const f = document.getElementById("top-search"), b = document.getElementById("top-search-btn"); if (!f) return;
  f.classList.toggle("open", on); b.setAttribute("aria-expanded", on ? "true" : "false");
}
function renderNav() {
  const nav = document.getElementById("nav");
  nav.replaceChildren();
  closeWhoMenu(); closeMore();
  // Suche sitzt fest in der Kopfzeile, außerhalb der Reiterleiste (1.53.0)
  const ts = document.getElementById("top-search"), tq = document.getElementById("top-search-q");
  if (ts) { ts.hidden = !S.user; if (S.user && S.view === "search" && tq && document.activeElement !== tq) { tq.value = (S.arg && S.arg.q) || ""; if (tq.value) setSearchOpen(true); } }
  if (!S.user) { document.title = "Kiel by Night"; return; }
  const items = NAV.filter(([v]) => v !== "dice" || S.isST); // Reiter „Würfel“ nur für den ST, Spieler würfeln und sehen das Protokoll im Bogen
  if (!S.isST) items.push(["private", "Privat"]);
  // Handy (bis 600 px): vier Hauptziele je Rolle plus „Mehr“ (Material: 3 bis 5 Ziele, Apple: Überlauf vermeiden). Am Desktop bleiben alle Reiter.
  const PRIMARY = S.isST ? ["start", "chars", "sessions", "st"] : ["start", "chars", "sessions", "map"];
  const isCur = v => S.view === v || (v === "chars" && S.view === "create") || (v === "sessions" && S.view === "chronicles"); // Chroniken gehören zu Sessions (1.69.0)
  const more = [];
  for (const [v, l] of items) {
    const prim = PRIMARY.includes(v);
    if (!prim) more.push([v, l]);
    nav.append(h("button", { type: "button", class: prim ? null : "nav-more", "data-v": v, "aria-current": isCur(v) ? "page" : null, onclick: () => go(v) }, l));
  }
  if (S.isST) nav.append(h("button", { type: "button", class: "st", "data-v": "st", "aria-current": ST_VIEWS.has(S.view) ? "page" : null, onclick: () => go("st") }, "Storyteller")); // Szenen und Spielabend gehören zum Storyteller-Bereich
  // Board-Ansicht (seit 1.76.0): Storyteller-Bereiche direkt in der Seitenleiste (sichtbar nur am Desktop mit Board, CSS)
  const sub = document.getElementById("st-subnav");
  if (sub) { sub.hidden = !S.isST; sub.replaceChildren(...(S.isST ? stSubnav(S.view, S.arg) : [])); }
  // „Mehr“-Blatt: nur am Handy sichtbar (CSS). Die Reiter dahinter bleiben im DOM, damit Wischen und Tests weiter alle Bereiche erreichen.
  const sheet = document.getElementById("more-sheet");
  const moreActive = more.some(([v]) => isCur(v));
  const mehrBtn = h("button", { type: "button", class: "nav-mehr" + (moreActive ? " active" : ""), "data-v": "mehr", "aria-haspopup": "true", "aria-expanded": "false", "aria-controls": "more-sheet", onclick: () => toggleMore() }, "Mehr");
  nav.append(mehrBtn);
  if (sheet) { sheet.hidden = true; sheet.replaceChildren(...more.map(([v, l]) => h("button", { type: "button", "aria-current": isCur(v) ? "page" : null, onclick: () => { closeMore(); go(v); } }, l))); }
  // Am Handy scrollt die Reiterleiste seitlich: den aktuellen Reiter in die Mitte holen, Ränder mit Verlauf zeigen, dass es weitergeht
  const cur = nav.querySelector('[aria-current="page"]');
  if (cur) { nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2; document.title = cur.textContent + " · Kiel by Night"; }
  navFade();
}
function closeMore() {
  const sheet = document.getElementById("more-sheet"), b = document.querySelector("#nav .nav-mehr"); if (!sheet) return;
  sheet.hidden = true; if (b) b.setAttribute("aria-expanded", "false");
}
function toggleMore() {
  const sheet = document.getElementById("more-sheet"), b = document.querySelector("#nav .nav-mehr"); if (!sheet || !b) return;
  const open = sheet.hidden; sheet.hidden = !open; b.setAttribute("aria-expanded", String(open));
  if (open) { const first = sheet.querySelector("button"); if (first) first.focus(); }
}
document.addEventListener("click", ev => { const sheet = document.getElementById("more-sheet"); if (sheet && !sheet.hidden && !sheet.contains(ev.target) && !ev.target.closest(".nav-mehr")) closeMore(); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape") closeMore(); });
function navFade() {
  const nav = document.getElementById("nav"); if (!nav) return;
  const max = nav.scrollWidth - nav.clientWidth;
  nav.classList.toggle("more-left", nav.scrollLeft > 4);
  nav.classList.toggle("more-right", nav.scrollLeft < max - 4);
}
setNavRenderer(renderNav);

// ---------- Theme ----------
// Ein Dropdown wählt direkt einen der Darstellungsmodi: Stil (Rulebook = Look der V5-Regelbücher, voreingestellt, oder Klassisch) mal Farbmodus (Auto, Hell, Dunkel).
// Sechs Einträge (Rulebook/Klassisch × Auto/Hell/Dunkel). Gespeichert wird getrennt:
// kbn-theme ("light"/"dark", sonst Auto) und kbn-style ("classic", sonst Rulebook). Das <head>-Skript in index.html setzt beides vor dem ersten Rendern.
const MODES = [["rulebook", "auto"], ["rulebook", "light"], ["rulebook", "dark"], ["classic", "auto"], ["classic", "light"], ["classic", "dark"]];
const COLOR = { auto: "Auto", light: "Hell", dark: "Dunkel" };
function currentMode() { const d = document.documentElement.dataset; return [d.style === "rulebook" ? "rulebook" : "classic", d.theme === "light" || d.theme === "dark" ? d.theme : "auto"]; }
const modeLabel = ([st, co]) => (st === "rulebook" ? "Rulebook" : "Klassisch") + " · " + COLOR[co];
function applyMode([st, co]) {
  const d = document.documentElement.dataset;
  if (st === "rulebook") { d.style = "rulebook"; store("kbn-style", null); } else { delete d.style; store("kbn-style", "classic"); }
  if (co === "auto") { delete d.theme; store("kbn-theme", null); } else { d.theme = co; store("kbn-theme", co); }
}
function themePicker() {
  const sel = h("select", { id: "theme-select", "aria-label": "Darstellung: Stil und Farbmodus", title: "Darstellung wählen: Rulebook oder Klassisch, jeweils Auto, Hell oder Dunkel" },
    ...MODES.map(m => h("option", { value: m.join(":") }, modeLabel(m))));
  sel.value = currentMode().join(":");
  sel.addEventListener("change", () => applyMode(sel.value.split(":")));
  return h("label", { class: "hbtn theme-pick" }, "Theme ", sel);
}

// Schriftgröße (seit 1.32.0): Normal, Groß, Sehr groß. Gespeichert in kbn-fs, das <head>-Skript setzt sie vor dem ersten Rendern.
const FS = [["", "Normal"], ["l", "Groß"], ["xl", "Sehr groß"]];
function fontPicker() {
  const sel = h("select", { id: "fs-select", "aria-label": "Schriftgröße", title: "Schriftgröße der Seite" }, ...FS.map(([v, l]) => h("option", { value: v }, l)));
  sel.value = document.documentElement.dataset.fs || "";
  sel.addEventListener("change", () => { const d = document.documentElement.dataset; if (sel.value) { d.fs = sel.value; store("kbn-fs", sel.value); } else { delete d.fs; store("kbn-fs", null); } });
  return h("label", { class: "hbtn theme-pick" }, "Schrift ", sel);
}

// Board-Ansicht (Test, seit 1.71.0): Übersicht als Kachel-Board, Seitenleiste am Desktop. Gilt nur in diesem Browser (kbn-board),
// ausschalten stellt sofort den bisherigen Stand her; der bisherige Aufbau bleibt unverändert im Code.
export const boardOn = () => document.documentElement.dataset.board === "1";
function boardButton() {
  return h("button", { class: "hbtn", type: "button", "data-board-toggle": boardOn() ? "on" : "off", title: "Testansicht: Übersicht als Board mit Seitenleiste. Gilt nur für diesen Browser.", onclick: () => {
    const d = document.documentElement.dataset;
    if (boardOn()) { delete d.board; store("kbn-board", null); toast("Board-Ansicht aus. Die bisherige Ansicht ist zurück."); }
    else { d.board = "1"; store("kbn-board", "1"); toast("Board-Ansicht an (Test). Ausschalten im Menü."); }
    closeWhoMenu(); renderWho(); renderNav(); go(S.view, S.arg, { replace: true });
  } }, "Board-Ansicht (Test): " + (boardOn() ? "an" : "aus"));
}

// Konto-Knöpfe: am Desktop stehen sie nebeneinander in der Kopfzeile, am Handy hinter dem Knopf "Menü" (spart Höhe)
function closeWhoMenu() {
  const who = document.getElementById("who"); if (!who) return;
  who.classList.remove("open");
  const t = who.querySelector(".who-toggle"); if (t) t.setAttribute("aria-expanded", "false");
}
function renderWho() {
  const who = document.getElementById("who");
  const themeBtn = themePicker();
  who.classList.remove("open");
  if (!S.user) { who.classList.remove("has-menu"); who.replaceChildren(themeBtn, fontPicker()); return; }
  who.classList.add("has-menu");
  const toggle = h("button", { class: "hbtn who-toggle", type: "button", "aria-expanded": "false", "aria-controls": "who-items", onclick: () => {
    const open = who.classList.toggle("open"); toggle.setAttribute("aria-expanded", String(open));
  } }, "Menü");
  who.replaceChildren(toggle, h("div", { class: "who-items", id: "who-items" },
    h("span", {}, (S.isST ? "Storyteller" : "Spieler") + " · " + personName(S.user.id)),
    h("span", { class: "ver", title: "Stand der Website" }, "Version " + APP_VERSION),
    themeBtn, fontPicker(), boardButton(),
    appButtons(),
    h("button", { class: "hbtn", type: "button", "data-manual": "1", onclick: () => { closeWhoMenu(); go("manual"); } }, "Anleitung"),
    h("button", { class: "hbtn", type: "button", onclick: () => { closeWhoMenu(); passwordDialog(); } }, "Passwort"),
    h("button", { class: "hbtn", type: "button", onclick: async () => { try { if (pushSupported()) await disablePush(); } catch (_) { /* Abmelden hat Vorrang */ } await sb.auth.signOut(); location.hash = ""; location.reload(); } }, "Abmelden")));
}
// App installieren und Push (seit 1.68.0): erscheint nur, wo der Browser es kann
function appButtons() {
  const box = h("span", { class: "app-btns", style: "display:contents" });
  const paint = async () => {
    const kids = [];
    if (!isStandalone()) {
      if (canInstall()) kids.push(h("button", { class: "hbtn", type: "button", "data-app": "install", onclick: async () => { closeWhoMenu(); const r = await install(); if (r === "accepted") toast("App wird installiert."); else toast((r === "dismissed" ? "Installation abgebrochen. " : "Der Browser hat den Dialog nicht geöffnet. ") + "Du kannst es jederzeit im " + installHelpText(), r === "dismissed" ? false : true); } }, "App installieren"));
      // Bietet der Browser den Dialog nicht von selbst an (schon abgelehnt, schon installiert, anderer Browser), zeigt der Knopf den Weg über das Browser-Menü
      else kids.push(h("button", { class: "hbtn", type: "button", "data-app": "install-help", onclick: () => { closeWhoMenu(); toast(installHelpText()); } }, "App installieren"));
    }
    if (pushSupported()) {
      const st = await pushState();
      if (pushNeedsInstall() && st !== "on") kids.push(h("span", { class: "muted", "data-app": "ios-hint" }, "Push am iPhone: Seite zuerst „Zum Home-Bildschirm“ hinzufügen."));
      else if (st === "denied") kids.push(h("span", { class: "muted", "data-app": "denied" }, "Benachrichtigungen sind im Browser blockiert."));
      else if (st === "on") kids.push(
        h("button", { class: "hbtn", type: "button", "data-app": "push-off", onclick: async () => { try { await disablePush(); toast("Benachrichtigungen auf diesem Gerät aus."); } catch (e) { toast(errMsg(e), true); } paint(); } }, "Benachrichtigungen: an"));
      else if (st === "off") kids.push(h("button", { class: "hbtn", type: "button", "data-app": "push-on", onclick: async () => { try { await enablePush(); toast("Benachrichtigungen an."); } catch (e) { toast(errMsg(e), true); } paint(); } }, "Benachrichtigungen: aus"));
    }
    box.replaceChildren(...kids);
  };
  paint(); document.addEventListener("kbn-install-ready", paint);
  return box;
}
document.addEventListener("click", ev => { const who = document.getElementById("who"); if (who && who.classList.contains("open") && !who.contains(ev.target)) closeWhoMenu(); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape") closeWhoMenu(); });

function passwordDialog() {
  const p1 = h("input", { type: "password", id: "pw1", autocomplete: "new-password", minlength: "8" });
  const p2 = h("input", { type: "password", id: "pw2", autocomplete: "new-password", minlength: "8" });
  const dlg = h("dialog", {},
    h("form", { method: "dialog", class: "stack" },
      h("h3", {}, "Passwort ändern"),
      h("div", { class: "field" }, h("label", { for: "pw1" }, "Neues Passwort (mind. 8 Zeichen)"), p1),
      h("div", { class: "field" }, h("label", { for: "pw2" }, "Wiederholen"), p2),
      h("div", { class: "row" },
        h("button", { class: "btn primary", type: "button", onclick: async () => {
          if (p1.value.length < 8) return toast("Mindestens 8 Zeichen.", true);
          if (p1.value !== p2.value) return toast("Die Passwörter stimmen nicht überein.", true);
          const { error } = await sb.auth.updateUser({ password: p1.value });
          if (error) return toast(errMsg(error), true);
          toast("Passwort geändert."); dlg.close(); dlg.remove();
        } }, "Speichern"),
        h("button", { class: "btn", type: "button", onclick: () => { dlg.close(); dlg.remove(); } }, "Abbrechen"))));
  document.body.append(dlg);
  dlg.showModal();
}

// ---------- Login ----------
function renderLogin(msg) {
  const main = document.getElementById("main");
  const user = h("input", { type: "text", id: "login-user", autocomplete: "username", autocapitalize: "none", autocorrect: "off", spellcheck: "false", required: true });
  const pw = h("input", { type: "password", id: "login-pw", autocomplete: "current-password", required: true });
  const btn = h("button", { class: "btn primary", type: "submit" }, "Anmelden");
  const form = h("form", { class: "panel stack login" },
    h("h2", {}, "Anmelden"),
    h("p", { class: "muted" }, "Zugang nur für die Chronik-Gruppe. Konten vergibt der Storyteller."),
    msg ? h("div", { class: "notice bad" }, msg) : null,
    h("div", { class: "field" }, h("label", { for: "login-user" }, "Benutzername"), user),
    h("div", { class: "field" }, h("label", { for: "login-pw" }, "Passwort"), pw),
    h("div", {}, btn));
  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    const loginEmail = toLoginEmail(user.value);
    if (!loginEmail) { toast("Benutzername: 2 bis 32 Zeichen, nur Buchstaben, Zahlen, Punkt, Minus und Unterstrich.", true); return; }
    btn.disabled = true; btn.textContent = "Prüfe …";
    const { error } = await sb.auth.signInWithPassword({ email: loginEmail, password: pw.value });
    if (error) {
      let msg = /invalid/i.test(error.message) ? "Benutzername oder Passwort falsch." : errMsg(error);
      if (/Failed to fetch|NetworkError|Load failed/i.test(error.message)) { btn.textContent = "Prüfe Verbindung …"; msg = await diagnoseNetwork(); }
      btn.disabled = false; btn.textContent = "Anmelden"; toast(msg, true); return;
    }
    btn.disabled = false; btn.textContent = "Anmelden";
    // weiter geht es über onAuthStateChange
  });
  main.replaceChildren(form);
  user.focus();
}

// ---------- Start ----------
let started = false, entering = false;
async function enter(user) {
  if (entering || started) return;
  entering = true;
  try { await enterInner(user); } finally { entering = false; }
}
async function enterInner(user) {
  S.user = user;
  try { await Promise.all([loadProfiles(), loadChars()]); }
  catch (e) { renderLogin("Daten konnten nicht geladen werden: " + errMsg(e)); return; }
  if (!S.profiles.has(user.id)) { renderLogin("Für dieses Konto gibt es kein Profil. Der Storyteller muss es anlegen."); return; }
  started = true;
  // Besuch: Liegt die letzte Aktivität mehr als 30 Minuten zurück, beginnt ein neuer Besuch und ihr Zeitpunkt wird zur Marke
  // für "Neu seit deinem letzten Besuch" (je Konto, nur in diesem Browser).
  const seenKey = "kbn-seen:" + user.id, prevKey = "kbn-seen-prev:" + user.id, seen = store(seenKey), nowIso = new Date().toISOString();
  if (seen && Date.now() - Date.parse(seen) > 30 * 60000) store(prevKey, seen);
  store(seenKey, nowIso);
  S.lastVisit = store(prevKey) || null;
  renderWho();
  const r = parseHash(location.hash);
  if (VALID.has(r.view)) go(r.view, r.arg, { replace: true }); else go("start", null, { replace: true });
}

(async function boot() {
  mountFooter();
  registerSW();
  if (SUPABASE_URL.includes("DEIN-PROJECT-REF")) {
    document.getElementById("main").replaceChildren(h("div", { class: "notice bad" }, "web/js/config.js ist noch nicht ausgefüllt (Supabase-URL und anon key)."));
    return;
  }
  renderWho();
  const { data } = await sb.auth.getSession();
  if (data.session) await enter(data.session.user); else renderLogin();
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === "SIGNED_IN" && session && !started) enter(session.user);
    if (ev === "SIGNED_OUT") { started = false; S.user = null; renderNav(); renderWho(); renderLogin(); }
  });
  // Zurück- und Vor-Taste des Browsers sowie von Hand geänderte Adressen: den Bereich zur Adresse zeigen
  const syncFromHash = () => {
    if (!started || location.hash === S.route) return;
    const r = parseHash(location.hash);
    if (VALID.has(r.view)) go(r.view, r.arg, { replace: true });
  };
  window.addEventListener("popstate", syncFromHash);
  window.addEventListener("hashchange", syncFromHash);
  // Höhe der festen Kopfzeile für Sprungziele (scroll-margin) bereitstellen
  const top = document.querySelector("header.top");
  // In der Board-Ansicht steht die Kopfzeile am Desktop als feste Seitenleiste links: dann gibt es oben keinen Versatz
  const setTopH = () => document.documentElement.style.setProperty("--top-h", (getComputedStyle(top).position === "fixed" ? 0 : Math.round(top.getBoundingClientRect().height)) + "px");
  setTopH(); try { new ResizeObserver(setTopH).observe(top); } catch (_) {}
  const nav = document.getElementById("nav");
  const tsForm = document.getElementById("top-search"), tsIn = document.getElementById("top-search-q");
  const tsBtn = document.getElementById("top-search-btn");
  tsForm.addEventListener("submit", e => { e.preventDefault(); const q = tsIn.value.trim(); if (!q) return; go("search", { q }); tsIn.blur(); });
  tsBtn.addEventListener("mousedown", e => e.preventDefault()); // Fokus im Feld lassen, sonst klappt es vor dem Klick zu
  tsBtn.addEventListener("click", () => {
    if (!tsForm.classList.contains("open")) { setSearchOpen(true); tsIn.focus(); }
    else if (tsIn.value.trim()) tsForm.requestSubmit();
    else { setSearchOpen(false); tsIn.blur(); }
  });
  tsIn.addEventListener("keydown", e => { if (e.key === "Escape") { tsIn.value = ""; setSearchOpen(false); tsIn.blur(); } });
  tsIn.addEventListener("blur", () => { if (!tsIn.value.trim() && S.view !== "search") setSearchOpen(false); });
  nav.addEventListener("scroll", navFade, { passive: true }); window.addEventListener("resize", navFade);
  mountSwipe(nav);
  mountFold(); // Board-Ansicht: Kacheln und Panels einklappbar (wirkt nur mit data-board)
  // Sprunglink (WCAG 2.4.1): Fokus in den Inhalt setzen, ohne die Adresse (Hash-Routing) zu ändern
  document.getElementById("skip-link").addEventListener("click", e => { e.preventDefault(); const m = document.getElementById("main"); m.focus({ preventScroll: true }); m.scrollIntoView({ block: "start" }); });
  console.info("Kiel by Night v" + APP_VERSION);
})();
