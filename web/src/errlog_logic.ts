// Kiel by Night · Browserfehler erfassen: reine Logik (ohne Browser und Datenbank), getestet in tests/errlog_test.mjs.
export type ErrKind = "error" | "promise" | "resource" | "load";
export interface ErrReport { kind: ErrKind; message: string; stack: string; source: string }

export const LIMITS = { message: 600, stack: 3000, source: 300, route: 200, ua: 300 };
export const MAX_PER_PAGE = 10;

const cut = (s: unknown, n: number): string => String(s ?? "").slice(0, n);
// Meldungen, die kein Fehler der Seite sind: kein Netz (der Hinweis kommt ohnehin in der Oberfläche), abgebrochene Anfragen,
// Browser-Rauschen ohne Aussage und Erweiterungen fremder Herkunft.
const IGNORE = [/ResizeObserver loop/i, /^Script error\.?$/i, /Failed to fetch|NetworkError|Load failed|Network request failed/i, /AbortError|The operation was aborted|aborted a request/i,
  /^(chrome|moz|safari)-extension:/i, /Non-Error promise rejection captured with value: *$/i];
export function isNoise(message: string, source = ""): boolean {
  return !message.trim() || IGNORE.some(r => r.test(message)) || /^(chrome|moz|safari-web)-extension:/i.test(source);
}

// Aus einem beliebigen geworfenen Wert eine Meldung machen
export function describe(value: unknown): { message: string; stack: string } {
  if (value instanceof Error) return { message: cut(value.name !== "Error" ? value.name + ": " + value.message : value.message, LIMITS.message), stack: cut(value.stack, LIMITS.stack) };
  if (value && typeof value === "object") {
    const o = value as { message?: unknown; code?: unknown; stack?: unknown };
    if (typeof o.message === "string") return { message: cut((o.code ? o.code + ": " : "") + o.message, LIMITS.message), stack: cut(o.stack, LIMITS.stack) };
    try { return { message: cut(JSON.stringify(value), LIMITS.message), stack: "" }; } catch { return { message: "Unbekannter Fehler", stack: "" }; }
  }
  return { message: cut(value, LIMITS.message), stack: "" };
}

// Gleiche Fehler zusammenfassen: Art, Text ohne Zahlen/IDs und erste Stapelzeile
export function fingerprint(r: Pick<ErrReport, "kind" | "message" | "stack">): string {
  const first = (r.stack.split("\n").find(l => /:\d+:\d+/.test(l)) || "").replace(/\d+/g, "#").trim();
  return r.kind + "|" + r.message.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "<id>").replace(/\d+/g, "#").slice(0, 160) + "|" + first;
}

// Begrenzt je Seitenaufruf: gleiche Fehler nur einmal, insgesamt höchstens MAX_PER_PAGE
export class Throttle {
  private seen = new Set<string>(); count = 0;
  allow(r: ErrReport): boolean {
    if (this.count >= MAX_PER_PAGE || isNoise(r.message, r.source)) return false;
    const k = fingerprint(r); if (this.seen.has(k)) return false;
    this.seen.add(k); this.count++; return true;
  }
}

export interface ErrRow { id: number; created_at: string; user_id: string; app_version: string; route: string; kind: ErrKind; message: string; stack: string; source: string; user_agent: string }
export interface ErrGroup { key: string; rows: ErrRow[]; last: string; users: string[]; versions: string[] }
// Für die Anzeige des Storytellers: gleiche Fehler zusammen, neueste Gruppe zuerst
export function groupErrors(rows: ErrRow[]): ErrGroup[] {
  const m = new Map<string, ErrGroup>();
  for (const r of rows) {
    const k = fingerprint(r); let g = m.get(k);
    if (!g) m.set(k, g = { key: k, rows: [], last: r.created_at, users: [], versions: [] });
    g.rows.push(r); if (r.created_at > g.last) g.last = r.created_at;
    if (!g.users.includes(r.user_id)) g.users.push(r.user_id);
    if (r.app_version && !g.versions.includes(r.app_version)) g.versions.push(r.app_version);
  }
  return [...m.values()].sort((a, b) => b.last.localeCompare(a.last));
}
// Kurzer Browsername aus dem User-Agent (nur zur Anzeige)
export function browserOf(ua: string): string {
  const pick = (r: RegExp, n: string) => { const m = r.exec(ua); return m ? n + " " + m[1].split(".")[0] : ""; };
  const os = /iPad|iPhone/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  const b = pick(/Edg\/([\d.]+)/, "Edge") || pick(/(?:Chrome|CriOS)\/([\d.]+)/, "Chrome") || pick(/(?:Firefox|FxiOS)\/([\d.]+)/, "Firefox") || pick(/Version\/([\d.]+).*Safari/, "Safari") || "Browser";
  return b + (os ? " · " + os : "");
}
