// Kalenderdatei (web/src/ics.js). Aufruf: node tests/ics_test.mjs
import assert from "node:assert/strict";
import { sessionIcs } from "../web/src/ics.js";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const now = new Date("2026-12-18T06:00:00.123Z");
T("Ganztägiger Termin mit Folgetag als Ende, CRLF und feste UID", () => {
  const t = sessionIcs({ number: 12, title: "Kieler Woche", play_date: "2026-12-31" }, "https://luciusgr.github.io/kiel-by-night/#sessions/12", now);
  assert.ok(t.includes("DTSTART;VALUE=DATE:20261231\r\n")); assert.ok(t.includes("DTEND;VALUE=DATE:20270101\r\n"), "Jahreswechsel");
  assert.ok(t.includes("UID:kbn-session-12@luciusgr.github.io\r\n")); assert.ok(t.includes("DTSTAMP:20261218T060000Z\r\n"));
  assert.ok(t.startsWith("BEGIN:VCALENDAR\r\n") && t.endsWith("END:VCALENDAR\r\n")); assert.ok(!/[^\r]\n/.test(t), "nur CRLF");
});
T("Sonderzeichen werden maskiert", () => {
  const t = sessionIcs({ number: 3, title: "Blut, Schweiß; Tränen", play_date: "2026-01-05" }, "", now);
  assert.match(t, /SUMMARY:Kiel by Night · Session 3: Blut\\, Schweiß\\; Tränen/); assert.ok(!t.includes("URL:"));
});
T("Lange Zeilen werden nach 75 Byte gefaltet", () => {
  const t = sessionIcs({ number: 1, title: "Ä".repeat(80), play_date: "2026-02-01" }, "", now);
  for (const line of t.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.ok(t.includes("\r\n Ä"));
});
T("Ohne Datum keine Datei", () => { assert.equal(sessionIcs({ number: 1, play_date: null }), null); assert.equal(sessionIcs(null), null); });
console.log(n + " Tests bestanden");
