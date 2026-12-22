// Kiel by Night · Browserfehler erfassen (seit 1.99.0)
// Nicht abgefangene Fehler (window.onerror, unhandledrejection, Ladefehler von Skripten und Stylesheets) und Ladefehler der Ansichten
// gehen in die Tabelle client_errors der eigenen Datenbank. Lesen und Löschen darf nur der Storyteller (Gruppe, „Browserfehler“).
// Vor der Anmeldung gesammelte Meldungen warten im Speicher und gehen nach der Anmeldung hinaus. Fehlschläge beim Melden werden verschluckt.
import { APP_VERSION } from "./config.ts";
import { toast } from "./lib.ts";
import { S, sb } from "./core.ts";
import { LIMITS, Throttle, describe } from "./errlog_logic.ts";
import type { ErrKind, ErrReport } from "./errlog_logic.ts";

const throttle = new Throttle(), queue: ErrReport[] = [];
let flushing = false, installed = false;

export function reportError(kind: ErrKind, value: unknown, source = ""): void {
  try {
    const { message, stack } = describe(value), r: ErrReport = { kind, message, stack, source: source.slice(0, LIMITS.source) };
    if (!throttle.allow(r)) return;
    queue.push(r); void flushErrors();
  } catch { /* Die Fehlererfassung darf nie selbst stören. */ }
}

// Nach der Anmeldung aufrufen; sendet, was wartet. Ohne Anmeldung bleibt alles liegen.
export async function flushErrors(): Promise<void> {
  if (flushing || !S.user || !queue.length) return;
  flushing = true;
  try {
    const route = (location.hash || "").slice(0, LIMITS.route), ua = (navigator.userAgent || "").slice(0, LIMITS.ua);
    while (queue.length) {
      const r = queue[0];
      const { error } = await sb.from("client_errors").insert({ kind: r.kind, message: r.message, stack: r.stack, source: r.source, route, app_version: APP_VERSION, user_agent: ua });
      queue.shift();
      if (error) queue.length = 0; // Tabelle fehlt oder kein Recht: aufgeben, nicht in Schleife geraten
    }
  } catch { queue.length = 0; } finally { flushing = false; }
}

export function installErrorLog(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("error", e => {
    const t = e.target as HTMLElement | null;
    if (t && t !== (window as unknown as HTMLElement) && (t.tagName === "SCRIPT" || t.tagName === "LINK")) {
      const src = (t as HTMLScriptElement).src || (t as HTMLLinkElement).href || "";
      reportError("resource", "Datei nicht geladen: " + src.replace(location.origin, ""), src); return;
    }
    reportError("error", e.error ?? e.message, e.filename ? e.filename + ":" + e.lineno + ":" + e.colno : "");
  }, true);
  window.addEventListener("unhandledrejection", e => reportError("promise", e.reason));
}

// Für den Storyteller beim Start: Hinweis, wenn in den letzten 24 Stunden Fehler gemeldet wurden
export async function noticeErrors(): Promise<void> {
  try {
    const { data, error } = await sb.from("client_errors").select("id").gte("created_at", new Date(Date.now() - 864e5).toISOString()).limit(100);
    if (!error && data && data.length) toast(data.length + " Browserfehler" + " in den letzten 24 Stunden gemeldet (Storyteller, Gruppe).");
  } catch { /* nur ein Hinweis */ }
}
