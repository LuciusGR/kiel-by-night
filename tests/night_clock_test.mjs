// Nachtuhr (web/src/night_clock.ts). Aufruf: node tests/night_clock_test.mjs
import assert from "node:assert/strict";
import { addMinutes, minutesUntil, durationText, dawnLevel, validTime } from "../web/src/night_clock.ts";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
T("Uhr dreht über Mitternacht", () => {
  assert.equal(addMinutes("21:50", 20), "22:10"); assert.equal(addMinutes("23:30", 60), "00:30"); assert.equal(addMinutes("00:05", -10), "23:55"); assert.equal(addMinutes("25:00", 10), null);
});
T("Zeit bis Sonnenaufgang", () => {
  assert.equal(minutesUntil("22:00", "08:30"), 630); assert.equal(minutesUntil("07:45", "08:30"), 45); assert.equal(minutesUntil("08:30", "08:30"), 0); assert.equal(minutesUntil("x", "08:30"), null);
});
T("Text und Warnstufe", () => {
  assert.equal(durationText(630), "10 h 30 min"); assert.equal(durationText(120), "2 h"); assert.equal(durationText(45), "45 min"); assert.equal(durationText(null), "");
  assert.equal(dawnLevel(45), "dawn"); assert.equal(dawnLevel(90), "late"); assert.equal(dawnLevel(300), ""); assert.equal(validTime("7:05"), true); assert.equal(validTime("7:5"), false);
});
console.log(n + " Tests bestanden");
