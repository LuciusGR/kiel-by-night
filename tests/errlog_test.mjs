// Browserfehler erfassen (web/src/errlog_logic.ts). Aufruf: node tests/errlog_test.mjs
import assert from "node:assert/strict";
import { Throttle, MAX_PER_PAGE, browserOf, describe, fingerprint, groupErrors, isNoise } from "../web/src/errlog_logic.ts";

let n = 0; const T = (name, fn) => { fn(); n++; console.log("PASS\t" + name); };
const rep = (message, extra = {}) => ({ kind: "error", message, stack: "", source: "", ...extra });

T("describe: Error, Objekt mit Meldung und Code, Text, beliebiger Wert", () => {
  const e = new TypeError("x ist undefiniert"); assert.equal(describe(e).message, "TypeError: x ist undefiniert"); assert.match(describe(e).stack, /errlog_test/);
  assert.equal(describe({ message: "kaputt", code: "42501" }).message, "42501: kaputt");
  assert.equal(describe("Text").message, "Text"); assert.equal(describe({ a: 1 }).message, '{"a":1}'); assert.equal(describe(undefined).message, "");
});
T("describe: kürzt lange Meldungen und Stapel auf die Grenzen der Tabelle", () => {
  const d = describe(Object.assign(new Error("m".repeat(5000)), { stack: "s".repeat(9000) })); assert.equal(d.message.length, 600); assert.equal(d.stack.length, 3000);
});
T("Rauschen wird nicht gemeldet: Netz, Abbruch, ResizeObserver, Erweiterungen, leer", () => {
  for (const m of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource.", "ResizeObserver loop completed with undelivered notifications.", "Script error.", "AbortError: The operation was aborted", ""]) assert.equal(isNoise(m), true, m);
  assert.equal(isNoise("Etwas", "chrome-extension://abc/x.js:1:1"), true);
  assert.equal(isNoise("Cannot read properties of undefined (reading 'id')"), false);
});
T("Fingerabdruck: Zahlen und IDs im Text zählen nicht", () => {
  assert.equal(fingerprint(rep("Zeile 41 fehlt")), fingerprint(rep("Zeile 42 fehlt")));
  assert.equal(fingerprint(rep("id 6f1c2c1e-0000-4000-8000-000000000001")), fingerprint(rep("id 6f1c2c1e-0000-4000-8000-000000000002")));
  assert.notEqual(fingerprint(rep("A")), fingerprint(rep("B"))); assert.notEqual(fingerprint(rep("A")), fingerprint(rep("A", { kind: "promise" })));
});
T("Begrenzung: gleicher Fehler nur einmal, insgesamt höchstens MAX_PER_PAGE", () => {
  const t = new Throttle(); assert.equal(t.allow(rep("A 1")), true); assert.equal(t.allow(rep("A 2")), false);
  let ok = 1; for (let i = 0; i < 30; i++) if (t.allow(rep("Fehler " + "x".repeat(i)))) ok++; assert.equal(ok, MAX_PER_PAGE);
});
T("Gruppieren: gleiche Fehler zusammen, neueste Gruppe zuerst, Personen und Versionen ohne Doppelte", () => {
  const row = (id, message, at, user, v) => ({ id, created_at: at, user_id: user, app_version: v, route: "", kind: "error", message, stack: "", source: "", user_agent: "" });
  const g = groupErrors([row(1, "A 1", "2026-12-22T10:00:00Z", "u1", "1.99.0"), row(2, "B", "2026-12-22T12:00:00Z", "u1", "1.99.0"), row(3, "A 2", "2026-12-22T11:00:00Z", "u2", "1.99.0"), row(4, "A 3", "2026-12-22T09:00:00Z", "u2", "1.98.1")]);
  assert.equal(g.length, 2); assert.equal(g[0].rows[0].message, "B"); assert.deepEqual([g[1].rows.length, g[1].users, g[1].versions, g[1].last], [3, ["u1", "u2"], ["1.99.0", "1.98.1"], "2026-12-22T11:00:00Z"]);
});
T("Browser aus dem User-Agent", () => {
  assert.equal(browserOf("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Safari/604.1"), "Safari 17 · iOS");
  assert.equal(browserOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0"), "Edge 120 · Windows");
  assert.equal(browserOf("Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0"), "Firefox 121 · Linux"); assert.equal(browserOf(""), "Browser");
});
console.log(`ERRLOG total=${n}, pass=${n}, fail=0`);
