// Kiel by Night · Kalenderdatei (iCalendar, RFC 5545) für einen Spieltermin. Reine Funktion (tests/ics_test.mjs).
// Sessions haben nur ein Datum, deshalb ein ganztägiger Termin. Gleiche UID je Session: ein erneuter Import aktualisiert den Termin.

const esc = (s: string) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// Zeilen über 75 Byte werden gefaltet (Fortsetzung beginnt mit einem Leerzeichen), Zeilenende CRLF
function fold(line: string): string {
  const out: string[] = []; let cur = "", bytes = 0;
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length;
    if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ""; bytes = 0; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}
const ymd = (d: string) => d.replace(/-/g, "");
function nextDay(d: string): string { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); }

// session: { number, title, play_date: "JJJJ-MM-TT" }, url: Adresse der Session auf der Website, now: Zeitstempel (Test)
export function sessionIcs(session: { number: number; title?: string | null; play_date?: string | null } | null, url: string | null, now = new Date()): string | null {
  const day = session?.play_date || "";
  if (!session || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kiel by Night//Spieltermin//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", "UID:kbn-session-" + session.number + "@luciusgr.github.io", "DTSTAMP:" + stamp,
    "DTSTART;VALUE=DATE:" + ymd(day), "DTEND;VALUE=DATE:" + ymd(nextDay(day)),
    "SUMMARY:" + esc("Kiel by Night · Session " + session.number + (session.title ? ": " + session.title : "")),
    url ? "URL:" + url : null, url ? "DESCRIPTION:" + esc("Session auf der Website: " + url) : null,
    "END:VEVENT", "END:VCALENDAR"].filter(l => l !== null);
  return lines.map(fold).join("\r\n") + "\r\n";
}
