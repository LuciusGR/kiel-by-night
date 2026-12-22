// Kiel by Night · Tests der Logik der ST-Karte (web/src/stmap_logic.ts). Aufruf: node tests/stmap_test.mjs
import assert from "node:assert/strict";
import { buildGraph, figureSet, relationSet, relationName, openCount } from "../web/src/stmap_logic.ts";

let n = 0; const t = (name, fn) => { try { fn(); n++; console.log("ok  " + name); } catch (e) { console.log("FAIL " + name + ": " + e.message); process.exitCode = 1; } };
const SEKTEN = ["Camarilla", "Anarch", "Sabbat", "Unabhängig", "Second Inquisition"];
const H = { normType: x => x || "", normSect: s => { const k = String(s || "").replace("Unabhaengig", "Unabhängig"); return SEKTEN.includes(k) ? k : ""; } };
const F = (id, name, o) => ({ id, name, label: "", type: "Kindred", sect: "", clan: "", status: "Aktiv", category: "", rank: "", faction: "", tags: [], notes: "", archived_at: null, updated_at: "2026-12-20T10:00:00Z", ...o });
const R = (id, o) => ({ id, from_ids: [], from_texts: [], to_ids: [], to_texts: [], direction: "directed", label: "", description: "", archived_at: null, updated_at: "2026-12-20T10:00:00Z", ...o });
const figs = [F("a1", "Balthasar", { sect: "Unabhaengig", clan: "Ventrue", tags: ["Prinz"], notes: "Alt\nsehr alt" }), F("a2", "Tamsin", { label: "Die Alte", status: "Tot" }), F("a3", "Weg", { archived_at: "2026-12-20T10:00:00Z" })];
const form = (f, o) => ({ label: f.name, type: H.normType(f.type), sect: H.normSect(f.sect), tags: [...f.tags], description: f.notes, extra: { status: f.status, category: f.category, clan: f.clan, rank: f.rank, faction: f.faction, label: f.label }, ...o });

t("Karte: archivierte Einträge fehlen, Orte werden Platzhalter, Klartext findet die Figur über Namen und Kurznamen", () => {
  const g = buildGraph(figs, [R("r1", { from_ids: ["a1"], to_ids: ["a2"] }), R("r2", { from_ids: ["a1"], to_ids: ["a3"] }), R("r3", { from_ids: ["a1"], to_texts: ["Hafenamt"] }), R("r4", { from_texts: ["die alte"], to_ids: ["a1"], direction: "mutual" }), R("r5", { from_ids: ["a1"], to_ids: ["a2"], archived_at: "x" }), R("r6", { from_ids: ["a1"], to_ids: ["a1"] }), R("r7", { from_ids: ["a3"], to_texts: ["Lagerhaus"] })], H);
  assert.deepEqual([...g.nodes.keys()], ["a1", "a2", "lbl:Hafenamt"]); assert.deepEqual([...g.edges.keys()], ["r1", "r3", "r4"]); assert.equal(g.edges.get("r4").from, "a2"); assert.equal(g.nodes.get("a2").dead, true); assert.equal(g.nodes.get("a1").sect, "Unabhängig");
});
t("Figur: unverändertes Formular = nichts zu schreiben, auch bei Windows-Zeilenumbrüchen", () => { assert.deepEqual(figureSet(form(figs[0], { description: "Alt\r\nsehr alt" }), figs[0], H), {}); });
t("Figur: nur geänderte Spalten, Leeren möglich, Sekte in Brain-Schreibweise", () => {
  const b = form(figs[0], { tags: [], sect: "Camarilla" }); b.extra.clan = ""; b.extra.status = "Tot"; assert.deepEqual(figureSet(b, figs[0], H), { sect: "Camarilla", tags: [], status: "Tot", clan: "" });
  assert.equal(figureSet(form(figs[1], { sect: "Unabhängig" }), figs[1], H).sect, "Unabhaengig");
});
t("Figur: Sekte, die die Auswahl nicht kennt, bleibt beim Speichern erhalten", () => { const f = F("x", "X", { sect: "Sterblich" }); assert.deepEqual(figureSet(form(f), f, H), {}); });
t("Neue Figur: leere Felder werden nicht geschickt", () => { assert.deepEqual(figureSet({ label: " Neu ", type: "", sect: "", tags: [], description: "", extra: { status: "", clan: "Gangrel" } }, null, H), { name: "Neu", clan: "Gangrel" }); });
t("Beziehung: neu, geändert ohne Enden, Ende auf Ort", () => {
  const g = buildGraph(figs, [R("r1", { from_ids: ["a1"], to_ids: ["a2", "a3"], label: "Herrin" }), R("r3", { from_ids: ["a1"], to_texts: ["Hafenamt"] })], H), e = g.edges.get("r1"), b = { from: "a1", to: "a2", label: "Herrin", direction: "directed", description: "" };
  assert.deepEqual(relationSet(b, e, g.nodes), {}); assert.deepEqual(relationSet({ ...b, label: "", direction: "mutual" }, e, g.nodes), { label: "", direction: "mutual" });
  assert.deepEqual(relationSet({ ...b, to: "lbl:Hafenamt" }, e, g.nodes), { to_ids: [], to_texts: ["Hafenamt"] });
  assert.deepEqual(relationSet(b, null, g.nodes), { from_ids: ["a1"], from_texts: [], to_ids: ["a2"], to_texts: [], direction: "directed", label: "Herrin" });
});
t("Anzeige: Name einer Beziehung, Zahl offener Änderungen", () => {
  assert.equal(relationName(R("r", { from_ids: ["a1"], to_ids: ["a2"], to_texts: ["Ort"], direction: "undirected" }), figs), "Balthasar — Tamsin, Ort");
  assert.equal(openCount(figs, [R("r", { updated_at: "2026-12-22T00:00:00Z" })], { last_at: "2026-12-21T00:00:00Z" }), 1); assert.equal(openCount(figs, [], null), 3);
});
console.log(process.exitCode ? "\nFEHLER" : "\nalle " + n + " Fälle ok");
