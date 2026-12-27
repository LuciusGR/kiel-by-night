// Kiel by Night · Rahmen der Seite: Kopfzeile mit Suche und Konto-Menü, Bereichsleiste, „Mehr“-Blatt am Handy.
// Das Gerüst steht schon in index.html (erstes Bild ohne Wartezeit), paintShell() übernimmt es und zeichnet es bei jedem Bereichswechsel neu.
import { render } from "preact";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { APP_VERSION } from "./config.ts";
import { S, go, personName, sb } from "./core.ts";
import { openDialog } from "./dialogs.tsx";
import { errMsg, store, toast } from "./lib.ts";
import { motionOk } from "./motion.ts";
import { canInstall, disablePush, enablePush, install, installHelpText, isStandalone, pushNeedsInstall, pushState, pushSupported } from "./push.ts";
import { Field } from "./ui.tsx";
import { DiceFloat } from "./views/dicefloat.tsx";
import { ST_VIEWS, StSubnav } from "./views/sttabs.tsx";

const NAV: [string, string][] = [["start", "Übersicht"], ["chars", "Charaktere"], ["sessions", "Sessions"], ["map", "Spielerkarte"], ["wiki", "Wiki"], ["docs", "Dokumente"], ["dice", "Würfel"]];

// ---------- Zustand ----------
let menuOpen = false, moreOpen = false;   // Konto-Menü und „Mehr“-Blatt (beide nur am Handy sichtbar, CSS)
const byId = (id: string) => document.getElementById(id)!;
function paint() {
  const sheet = byId("more-sheet"), show = moreOpen && !!S.user, wasShown = !sheet.hidden;
  if (show) { sheet.getAnimations().forEach(a => a.cancel()); sheet.hidden = false; }
  else if (wasShown && S.user && motionOk()) {   // Schließen: kurz ausblenden, dann verbergen
    sheet.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(12px)" }], { duration: 150, easing: "ease-in" }).onfinish = () => { if (!moreOpen) sheet.hidden = true; };
  } else sheet.hidden = true;
  render(<Header />, document.querySelector("header.top")!);
  render(S.user ? <MoreSheet /> : null, sheet);
  let fl = document.getElementById("dice-float-root"); if (!fl) { fl = document.createElement("div"); fl.id = "dice-float-root"; document.body.append(fl); }
  render(S.user ? <DiceFloat /> : null, fl);   // schwebende Würfel (1.122.0)
}
const closeMenus = () => { if (menuOpen || moreOpen) { menuOpen = moreOpen = false; paint(); } };
// Nach Bereichswechsel, Anmelden und Abmelden: Menüs zu, Leisten neu
export function paintShell(): void { menuOpen = moreOpen = false; paint(); }

// ---------- Bereichsleiste ----------
const isCurrent = (v: string) => S.view === v || (v === "chars" && S.view === "create") || (v === "sessions" && S.view === "chronicles"); // Chroniken gehören zu Sessions (1.69.0)
const areas = () => [...NAV.filter(([v]) => v !== "dice" || S.isST), ...(S.isST ? [] : [["private", "Privat"] as [string, string]])]; // Reiter „Würfel“ nur für den ST, Spieler würfeln und sehen das Protokoll im Bogen
// Handy (bis 600 px): vier Hauptziele je Rolle plus „Mehr“ (Material: 3 bis 5 Ziele, Apple: Überlauf vermeiden). Am Desktop bleiben alle Reiter.
const isPrimary = (v: string) => (S.isST ? ["start", "chars", "sessions"] : ["start", "chars", "sessions", "map"]).includes(v);

function Nav() {
  const ref = useRef<HTMLElement>(null);
  const fade = () => { const nav = ref.current; if (!nav) return; const max = nav.scrollWidth - nav.clientWidth; nav.classList.toggle("more-left", nav.scrollLeft > 4); nav.classList.toggle("more-right", nav.scrollLeft < max - 4); };
  // Am Handy scrollt die Reiterleiste seitlich: den aktuellen Reiter in die Mitte holen, Ränder mit Verlauf zeigen, dass es weitergeht
  useLayoutEffect(() => {
    const nav = ref.current!, cur = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (!S.user) document.title = "Kiel by Night";
    else if (cur) { nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2; document.title = cur.textContent + " · Kiel by Night"; }
    fade();
  }, [S.view, S.route, S.user]);
  useEffect(() => { ref.current?.addEventListener("scroll", fade, { passive: true }); window.addEventListener("resize", fade); }, []);
  const more = S.user ? areas().filter(([v]) => !isPrimary(v)) : [];
  return <nav class="tabs" id="nav" aria-label="Bereiche" ref={ref}>{S.user && <>
    {areas().map(([v, l]) => <button key={v} type="button" class={isPrimary(v) ? undefined : "nav-more"} data-v={v} aria-current={isCurrent(v) ? "page" : undefined} onClick={() => go(v)}>{l}</button>)}
    {S.isST && <button type="button" class="st" data-v="st" aria-current={ST_VIEWS.has(S.view) ? "page" : undefined} onClick={() => go("st")}>Storyteller</button>}
    <button type="button" class={"nav-mehr" + (more.some(([v]) => isCurrent(v)) ? " active" : "")} data-v="mehr" aria-haspopup="true" aria-expanded={moreOpen} aria-controls="more-sheet"
      onClick={() => { moreOpen = !moreOpen; paint(); if (moreOpen) byId("more-sheet").querySelector("button")?.focus(); }}>Mehr</button></>}</nav>;
}
// „Mehr“-Blatt: Die Reiter dahinter bleiben zusätzlich in der Leiste, damit Wischen weiter alle Bereiche erreicht.
const MoreSheet = () => <>{areas().filter(([v]) => !isPrimary(v)).map(([v, l]) => <button key={v} type="button" aria-current={isCurrent(v) ? "page" : undefined} onClick={() => { closeMenus(); go(v); }}>{l}</button>)}</>;

// ---------- Suche ----------
// Lupe in der Kopfzeile: Antippen klappt das Feld aus, Esc oder Verlassen mit leerem Feld klappt es ein (1.58.1)
function TopSearch() {
  const [open, setOpen] = useState(false), input = useRef<HTMLInputElement>(null), form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    const q = input.current!; if (!S.user || S.view !== "search" || document.activeElement === q) return;
    q.value = String(S.arg?.q || ""); if (q.value) setOpen(true);
  }, [S.view, S.route]);
  const click = () => {
    const q = input.current!;
    if (!open) { setOpen(true); form.current!.classList.add("open"); q.focus(); } // sofort sichtbar, sonst nimmt das Feld den Fokus nicht an
    else if (q.value.trim()) form.current!.requestSubmit(); else { setOpen(false); q.blur(); }
  };
  return <form class={"top-search" + (open ? " open" : "")} id="top-search" role="search" hidden={!S.user} ref={form} onSubmit={e => { e.preventDefault(); const q = input.current!.value.trim(); if (!q) return; go("search", { q }); input.current!.blur(); }}>
    <input type="search" id="top-search-q" placeholder="Suche …" autocomplete="off" enterkeyhint="search" aria-label="Suche in allen Bereichen" ref={input}
      onKeyDown={e => { if (e.key === "Escape") { e.currentTarget.value = ""; setOpen(false); e.currentTarget.blur(); } }} onBlur={e => { if (!e.currentTarget.value.trim() && S.view !== "search") setOpen(false); }} />
    <button type="button" class="ts-btn" id="top-search-btn" aria-label="Suche" aria-expanded={open} aria-controls="top-search-q" onMouseDown={e => e.preventDefault() /* Fokus im Feld lassen, sonst klappt es vor dem Klick zu */} onClick={click}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg></button></form>;
}

// ---------- Darstellung ----------
// Ein Dropdown wählt den Farbmodus: Auto (folgt dem Gerät), Hell, Dunkel oder Rave (seit 1.116.0, Leuchtröhren-Optik). Gespeichert wird kbn-theme ("light"/"dark"/"rave", sonst Auto);
// Schriftgröße (seit 1.32.0): Normal, Groß, Sehr groß, gespeichert in kbn-fs. Das <head>-Skript in index.html setzt beides vor dem ersten Rendern.
function RootPicker({ attr, storeKey, id, text, label, title, options }: { attr: "theme" | "fs"; storeKey: string; id: string; text: string; label: string; title: string; options: [string, string][] }) {
  const root = document.documentElement.dataset, [value, setValue] = useState(root[attr] || options[0]![0]);
  const pick = (v: string) => { const std = v === options[0]![0]; if (std) delete root[attr]; else root[attr] = v; store(storeKey, std ? null : v); setValue(v); }; // erster Eintrag = Standard, wird nicht gespeichert
  return <label class="hbtn theme-pick">{text + " "}<select id={id} aria-label={label} title={title} value={value} onChange={e => pick(e.currentTarget.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
}
export const Pickers = () => <>
  <RootPicker attr="theme" storeKey="kbn-theme" id="theme-select" text="Theme" label="Darstellung: Farbmodus" title="Farbmodus wählen: Auto, Hell, Dunkel oder Rave" options={[["auto", "Auto"], ["light", "Hell"], ["dark", "Dunkel"], ["rave", "Rave"]]} />
  <RootPicker attr="fs" storeKey="kbn-fs" id="fs-select" text="Schrift" label="Schriftgröße" title="Schriftgröße der Seite" options={[["", "Normal"], ["l", "Groß"], ["xl", "Sehr groß"]]} /></>;

// ---------- Konto ----------
const HeadButton = ({ app, onClick, children }: { app: string; onClick: () => unknown; children: ComponentChildren }) => <button class="hbtn" type="button" data-app={app} onClick={onClick}>{children}</button>;
// App installieren und Push (seit 1.68.0): erscheint nur, wo der Browser es kann
function AppButtons() {
  const [push, setPush] = useState<Awaited<ReturnType<typeof pushState>> | null>(null), [installable, setInstallable] = useState(canInstall);
  const refresh = async () => { setInstallable(canInstall()); setPush(await pushState()); };
  useEffect(() => { refresh(); document.addEventListener("kbn-install-ready", refresh); return () => document.removeEventListener("kbn-install-ready", refresh); }, []);
  if (push === null) return <span class="app-btns" style="display:contents" />;
  const run = async (act: () => Promise<void>, msg: string) => { try { await act(); toast(msg); } catch (e) { toast(errMsg(e), true); } refresh(); };
  const startInstall = async () => {
    closeMenus(); const r = await install();
    if (r === "accepted") toast("App wird installiert.");
    else toast((r === "dismissed" ? "Installation abgebrochen. " : "Der Browser hat den Dialog nicht geöffnet. ") + "Du kannst es jederzeit im " + installHelpText(), r !== "dismissed");
  };
  return <span class="app-btns" style="display:contents">
    {/* Bietet der Browser den Dialog nicht von selbst an (schon abgelehnt, schon installiert, anderer Browser), zeigt der Knopf den Weg über das Browser-Menü */}
    {isStandalone() ? null : installable ? <HeadButton app="install" onClick={startInstall}>App installieren</HeadButton> : <HeadButton app="install-help" onClick={() => { closeMenus(); toast(installHelpText()); }}>App installieren</HeadButton>}
    {!pushSupported() ? null : pushNeedsInstall() && push !== "on" ? <span class="band-hint" data-app="ios-hint">Push am iPhone: Seite zuerst „Zum Home-Bildschirm“ hinzufügen.</span>
      : push === "denied" ? <span class="band-hint" data-app="denied">Benachrichtigungen sind im Browser blockiert.</span>
      : push === "on" ? <HeadButton app="push-off" onClick={() => run(disablePush, "Benachrichtigungen auf diesem Gerät aus.")}>Benachrichtigungen: an</HeadButton>
      : push === "off" ? <HeadButton app="push-on" onClick={() => run(enablePush, "Benachrichtigungen an.")}>Benachrichtigungen: aus</HeadButton> : null}</span>;
}
function PasswordForm({ close }: { close: () => void }) {
  const [p1, setP1] = useState(""), [p2, setP2] = useState("");
  const save = async () => {
    if (p1.length < 8) return toast("Mindestens 8 Zeichen.", true);
    if (p1 !== p2) return toast("Die Passwörter stimmen nicht überein.", true);
    const { error } = await sb.auth.updateUser({ password: p1 });
    if (error) return toast(errMsg(error), true);
    toast("Passwort geändert."); close();
  };
  return <form method="dialog" class="stack"><h3>Passwort ändern</h3>
    <Field label="Neues Passwort (mind. 8 Zeichen)" id="pw1"><input type="password" id="pw1" autocomplete="new-password" minlength={8} value={p1} onInput={e => setP1(e.currentTarget.value)} /></Field>
    <Field label="Wiederholen" id="pw2"><input type="password" id="pw2" autocomplete="new-password" minlength={8} value={p2} onInput={e => setP2(e.currentTarget.value)} /></Field>
    <div class="row"><button class="btn primary" type="button" onClick={save}>Speichern</button><button class="btn" type="button" onClick={close}>Abbrechen</button></div></form>;
}
async function signOut() {
  // Das Gerät bleibt beim Abmelden angemeldet (bis 1.121.1 wurde es hier gelöscht, dann kamen nach dem nächsten Abmelden keine Meldungen mehr).
  // Die nächste Anmeldung weist es über syncPush dem dann angemeldeten Konto zu.
  await sb.auth.signOut(); location.hash = ""; location.reload();
}
// Am Desktop stehen die Konto-Knöpfe nebeneinander in der Kopfzeile, am Handy hinter dem Knopf "Menü" (spart Höhe)
function Account() {
  if (!S.user) return <span class="who-box" id="who" />;   // Abgemeldet stehen Theme und Schrift in der Anmeldekachel
  return <span class={"who-box has-menu" + (menuOpen ? " open" : "")} id="who">
    <button class="hbtn who-toggle" type="button" aria-expanded={menuOpen} aria-controls="who-items" onClick={() => { menuOpen = !menuOpen; paint(); }}>Menü</button>
    <div class="who-items" id="who-items"><span>{(S.isST ? "Storyteller" : "Spieler") + " · " + personName(S.user.id)}</span><span class="ver" title="Stand der Website">{"Version " + APP_VERSION}</span>
      <Pickers /><AppButtons />
      <button class="hbtn" type="button" data-manual="1" onClick={() => { closeMenus(); go("manual"); }}>Anleitung</button>
      <button class="hbtn" type="button" onClick={() => { closeMenus(); openDialog<void>(undefined, done => <PasswordForm close={done} />); }}>Passwort</button>
      <button class="hbtn" type="button" onClick={signOut}>Abmelden</button></div></span>;
}

const Header = () => <><div class="top-inner">
  <div class="brand"><h1>Kiel by Night</h1><span class="coords">54°19′ N · 10°08′ O · VTM V5</span><TopSearch /><Account key={S.user ? S.user.id : "anon"} /></div>
  <Nav /><nav class="st-subnav" id="st-subnav" aria-label="Storyteller-Bereich" hidden={!S.user || !S.isST}>{S.user && S.isST && <StSubnav />}</nav></div>
  <div id="loadbar" class="loadbar" aria-hidden="true" /></>;

// Einmal beim Start: Menüs schließen bei Klick daneben und Escape, Höhe der Kopfzeile messen, Sprunglink
export function mountShell(): void {
  document.addEventListener("click", ev => { const t = ev.target as Element; if ((moreOpen && !t.closest("#more-sheet, .nav-mehr")) || (menuOpen && !t.closest("#who"))) closeMenus(); });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") closeMenus(); });
  // Höhe der festen Kopfzeile für Sprungziele (scroll-margin). Am Desktop steht sie als feste Seitenleiste links: dann gibt es oben keinen Versatz.
  // Liegt sie als Leiste oben (auch fest, am Handy), zählt ihre Höhe.
  const top = document.querySelector("header.top")!;
  const measure = () => { const r = top.getBoundingClientRect(), side = getComputedStyle(top).position === "fixed" && !(r.width > innerWidth / 2 && r.top < 50); document.documentElement.style.setProperty("--top-h", (side ? 0 : Math.round(r.height)) + "px"); };
  measure(); new ResizeObserver(measure).observe(top);
  // Sprunglink (WCAG 2.4.1): Fokus in den Inhalt setzen, ohne die Adresse (Hash-Routing) zu ändern
  byId("skip-link").addEventListener("click", e => { e.preventDefault(); const m = byId("main"); m.focus({ preventScroll: true }); m.scrollIntoView({ block: "start" }); });
}
