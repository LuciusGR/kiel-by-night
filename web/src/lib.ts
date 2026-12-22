// Kiel by Night · Hilfsfunktionen: Fehlertexte, Datum, Browserspeicher, Entwürfe, Scrollen, Verlassen der Seite

import { SUPABASE_URL } from "./config.ts";
import { ask, toast } from "./dialogs.tsx";
export { ask, toast };

// Supabase-/PostgREST-Fehler in verständliche Meldungen übersetzen
export function errMsg(err: unknown): string {
  const e = err as { code?: string; status?: string | number; message?: string } | null | undefined;
  const c = e && (e.code || e.status);
  const m = (e && e.message) || "";
  if (c === "42501" || /row-level security|permission denied/i.test(m)) return "Keine Berechtigung für diese Aktion.";
  if (c === "23505") return "Eintrag existiert bereits (gleicher Name).";
  if (c === "23503") return "Eintrag wird noch verwendet und kann nicht gelöscht werden.";
  if (c === "PGRST301" || /JWT/i.test(m)) return "Anmeldung abgelaufen. Seite neu laden und erneut anmelden.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Keine Verbindung. Netz prüfen und erneut versuchen.";
  return "Fehler: " + (m || "unbekannt").slice(0, 160);
}

// Ursache eines Netzfehlers eingrenzen, damit der Hinweis nur kommt, wenn er stimmt:
// kein Internet, Server (supabase.co) von diesem Gerät aus nicht erreichbar oder Server erreichbar.
export async function diagnoseNetwork(): Promise<string> {
  if (navigator.onLine === false) return "Kein Internet. WLAN oder mobile Daten prüfen und erneut versuchen.";
  const reach = async (url: string) => {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 6000);
    try { await fetch(url, { mode: "no-cors", cache: "no-store", signal: ac.signal }); return true; } catch (_) { return false; } finally { clearTimeout(t); }
  };
  if (!(await reach(location.origin + location.pathname))) return "Keine Verbindung zum Internet. Netz prüfen und erneut versuchen.";
  if (!(await reach(SUPABASE_URL + "/auth/v1/health"))) return "Diese Seite erreicht den Server (supabase.co) von diesem Gerät aus nicht, andere Seiten gehen aber. Meist blockiert ein Werbeblocker, ein VPN, privates DNS oder ein Filter im WLAN die Adresse. Das ausschalten, einen anderen Browser oder ein anderes Netz (WLAN oder mobile Daten) probieren.";
  return "Der Server ist erreichbar, die Anfrage ist trotzdem fehlgeschlagen. Seite neu laden und noch einmal versuchen. Bleibt es, dem Storyteller melden.";
}

// Supabase-Antwort {data,error} auswerten; Fehler als Toast, dann werfen
export async function guard<R extends { data: unknown; error: unknown }>(p: PromiseLike<R>, okMsg?: string): Promise<NonNullable<R["data"]>> {
  let r: R;
  try { r = await p; } catch (e) { toast(errMsg(e), true); throw e; }
  if (r.error) { toast(errMsg(r.error), true); throw r.error; }
  if (okMsg) toast(okMsg);
  return r.data as NonNullable<R["data"]>;
}

export const fmtDate = (ts: string | null | undefined): string => ts ? new Date(ts).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
export const fmtShort = (ts: string | null | undefined): string => ts ? new Date(ts).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }) : "";
export const fmtDateTime = (ts: string | number | null | undefined): string => ts ? new Date(ts).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

export function tok(name: string): string { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

export const themeListeners = new Set<() => void>();
try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => themeListeners.forEach(f => f())); } catch (_) {}
new MutationObserver(() => themeListeners.forEach(f => f())).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

// store(k) liest, store(k, null) löscht, store(k, wert) schreibt. Ohne Speicher (privater Modus) liefert Lesen null.
export function store(k: string, v?: string | null): string | null | undefined {
  try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return undefined; }
  catch (_) { return null; }
}

export const splitTags = (s: string | null | undefined): string[] => String(s || "").split(",").map(x => x.trim().replace(/^#/, "")).filter(Boolean);

// ---------- Entwürfe ----------
// Ungespeicherter Text aus Editoren (Session-Notiz, Wiki-Seite, private Notiz, Szene) bleibt in diesem Browser liegen,
// bis er gespeichert oder verworfen wird. Wer den Editor verlässt, findet den Text beim nächsten Öffnen wieder.
const DRAFT = "kbn-draft:";
export const drafts = {
  get(key: string): (Record<string, unknown> & { _ts?: number }) | null { try { const v = JSON.parse(store(DRAFT + key) || "null"); return v && typeof v === "object" ? v : null; } catch (_) { return null; } },
  set(key: string, val: Record<string, unknown>): void { store(DRAFT + key, JSON.stringify({ ...val, _ts: Date.now() })); },
  clear(key: string): void { store(DRAFT + key, null); },
  has(key: string): boolean { return !!this.get(key); },
};
// ---------- Schmale Bildschirme ----------
// Liegt ein Detailbereich unter der Liste oder Karte (einspaltig), dorthin scrollen, damit die Auswahl sichtbar wird.
export function revealOnNarrow(el: Element | null | undefined, maxWidth: number, block: ScrollLogicalPosition = "start"): void {
  try {
    if (!el) return;
    const narrow = matchMedia("(max-width:" + maxWidth + "px)").matches;
    // Sofort springen (kein weiches Scrollen): Der Inhalt wird gleichzeitig ersetzt, ein weicher Lauf endet sonst in der Mitte.
    // Zwei Bilder warten: Der neue Inhalt muss gezeichnet sein, davor wäre die Zielhöhe noch falsch.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!el.isConnected) return;
      // Breit: nur scrollen, wenn der Anfang oberhalb der sichtbaren Fläche liegt (z. B. Link tief in einem langen Eintrag)
      const top = document.querySelector("header.top"), hh = top ? top.getBoundingClientRect().height : 0;
      if (narrow || el.getBoundingClientRect().top < hh) el.scrollIntoView({ block, behavior: "auto" });
    }));
  } catch (_) {}
}

// Wiki-Schreibweise aus Kurztexten entfernen: "[[Prinz]]" wird "Prinz"
export const plainLinks = (s: string | null | undefined): string => String(s || "").replace(/\[\[([^\]]+)\]\]/g, "$1");

// fn läuft, sobald die Seite verborgen wird (Tab schließen oder wechseln, App wechseln, Handy sperren). Zuverlässiger als
// beforeunload, besonders am Handy. Liefert eine Funktion zum Abmelden (für onCleanup).
export function onHide(fn: () => unknown): () => void {
  const vis = () => { if (document.visibilityState === "hidden") fn(); };
  document.addEventListener("visibilitychange", vis); window.addEventListener("pagehide", fn);
  return () => { document.removeEventListener("visibilitychange", vis); window.removeEventListener("pagehide", fn); };
}
