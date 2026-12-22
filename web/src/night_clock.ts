// Kiel by Night · Nachtuhr für den Spielabend: Uhrzeit im Spiel weiterdrehen und Zeit bis Sonnenaufgang. Reine Funktionen (tests/night_clock_test.mjs).
// Zeiten als "HH:MM" (24 Stunden). Eine Nacht läuft über Mitternacht: 23:30 + 60 Minuten = 00:30.

const toMin = (t: string | null | undefined): number | null => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || "").trim()); if (!m || +m[1] > 23 || +m[2] > 59) return null; return +m[1] * 60 + +m[2]; };
const fmt = (n: number): string => { n = ((n % 1440) + 1440) % 1440; return String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0"); };
export const validTime = (t: string | null | undefined): boolean => toMin(t) != null;

export function addMinutes(t: string, mins: number): string | null { const n = toMin(t); return n == null ? null : fmt(n + mins); }

// Minuten von now bis sunrise (über Mitternacht hinweg, 0 bis 1439)
export function minutesUntil(now: string, sunrise: string): number | null {
  const a = toMin(now), b = toMin(sunrise); if (a == null || b == null) return null;
  return ((b - a) % 1440 + 1440) % 1440;
}

// "3 h 20 min", "45 min"; ab 60 Minuten mit Stunden
export function durationText(m: number | null): string {
  if (m == null) return "";
  const h = Math.floor(m / 60), r = m % 60;
  return h ? h + " h" + (r ? " " + r + " min" : "") : r + " min";
}

// Warnstufe: "dawn" unter 60 Minuten (Gefahr), "late" unter 120 Minuten, sonst ""
export const dawnLevel = (m: number | null): "" | "dawn" | "late" => m == null ? "" : m < 60 ? "dawn" : m < 120 ? "late" : "";
