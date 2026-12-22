// Kiel by Night · Service Worker (sw.js): Push zeigt die Meldung, Klick öffnet oder fokussiert die App. Aufruf: node tests/push_sw_test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const src = fs.readFileSync(new URL("../web/public/sw.js", import.meta.url), "utf8");
function boot(clients = []) {
  const h = {}, shown = [], opened = [], focused = [];
  const self = {
    addEventListener: (t, f) => { h[t] = f; }, skipWaiting() {}, registration: { scope: "https://luciusgr.github.io/kiel-by-night/", showNotification: async (t, o) => { shown.push({ t, o }); } },
    clients: { claim: async () => {}, matchAll: async () => clients, openWindow: async u => { opened.push(u); } },
  };
  vm.runInNewContext(src, { self, URL, String });
  return { h, shown, opened, focused };
}
const ev = (extra = {}) => { const p = []; return Object.assign({ waitUntil: x => p.push(x), done: () => Promise.all(p) }, extra); };

{ // Push mit JSON
  const { h, shown } = boot(); const e = ev({ data: { json: () => ({ title: "Session 3: Hafen", body: "Neue Session am 09.01.2027.", url: "#sessions", tag: "kbn-session-3" }) } });
  h.push(e); await e.done();
  assert.equal(shown.length, 1); assert.equal(shown[0].t, "Session 3: Hafen"); assert.equal(shown[0].o.data.url, "#sessions"); assert.equal(shown[0].o.tag, "kbn-session-3");
}
{ // Push ohne Daten oder mit fremder URL: Standardtitel, nur Hash-Ziele
  const { h, shown } = boot(); let e = ev({ data: null }); h.push(e); await e.done();
  assert.equal(shown[0].t, "Kiel by Night"); assert.equal(shown[0].o.data.url, "#start");
  e = ev({ data: { json: () => ({ title: "x", url: "https://boese.example/" }) } }); h.push(e); await e.done(); assert.equal(shown[1].o.data.url, "#start", "keine fremden Ziele");
}
{ // Klick ohne offenes Fenster: App öffnen
  const { h, opened } = boot([]); let closed = false; const e = ev({ notification: { close: () => { closed = true; }, data: { url: "#sessions" } } });
  h.notificationclick(e); await e.done(); assert.ok(closed); assert.deepEqual(opened, ["https://luciusgr.github.io/kiel-by-night/#sessions"]);
}
{ // Klick mit offenem Fenster: fokussieren und zum Ziel springen
  const nav = []; let foc = 0; const win = { url: "https://luciusgr.github.io/kiel-by-night/#play", focus: async () => { foc++; }, navigate: async u => { nav.push(u); } };
  const { h, opened } = boot([{ url: "https://anders.example/", focus() {} }, win]); const e = ev({ notification: { close() {}, data: { url: "#sessions" } } });
  h.notificationclick(e); await e.done(); assert.equal(foc, 1); assert.deepEqual(nav, ["https://luciusgr.github.io/kiel-by-night/#sessions"]); assert.equal(opened.length, 0);
}
{ const { h } = boot(); assert.equal(typeof h.fetch, "function", "fetch-Handler vorhanden (Installierbarkeit Android)"); let responded = false; h.fetch({ respondWith() { responded = true; } }); assert.equal(responded, false, "kein respondWith"); }
console.log("push_sw_test: 5 Gruppen bestanden");
