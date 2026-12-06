// Kiel by Night · Tests der Puffer-Logik für die ST-Karte (web/js/mapchanges_logic.js). Aufruf: node tests/mapchanges_test.mjs
import assert from "node:assert/strict";
import { npcValues, npcBefore, diffProps, relValues, relDiff, overlay, describe, buildBatch, batchText, splitPipes, brToNl } from "../web/js/mapchanges_logic.js";

let n = 0; const t = (name, fn) => { try { fn(); n++; console.log("ok  " + name); } catch (e) { console.log("FAIL " + name + ": " + e.message); process.exitCode = 1; } };
const H = { normType: x => x || "", normSect: s => ({ Camarilla: 1, Anarch: 1, Sabbat: 1, "Unabhängig": 1, "Second Inquisition": 1 })[String(s || "").replace("Unabhaengig", "Unabhängig")] ? String(s).replace("Unabhaengig", "Unabhängig") : "" };
const raw = { id: "a1", name: "Aniq", label: "Aniq", tags: "Prinz \\| Elysium", notes: "Alt<br>sehr alt", sekte: "Unabhaengig", status: "Aktiv", kategorie: "Kernfigur", wesen: "Kindred", clan: "Ventrue", rank: "", fraktion: "" };
const graph = () => ({
  nodes: new Map([["a1", { label: "Aniq", alt: "Aniq", type: "Kindred", tags: ["Prinz", "Elysium"], sect: "Unabhängig", description: "Alt\nsehr alt", raw }],
    ["a2", { label: "Mara", alt: "", type: "Ghoul", tags: [], sect: "Anarch", description: "", raw: { id: "a2", name: "Mara" } }],
    ["lbl:Hafenamt", { label: "Hafenamt", type: "Ohne NPC-Eintrag", tags: [], raw: null }]]),
  edges: new Map([["r1", { from: "a1", to: "a2", label: "Herrin von", description: "geheim", direction: "directed" }]]),
});
const ch = (id, kind, o = {}) => ({ id, kind, status: "pending", target: null, target_label: "", payload: {}, before: {}, note: "", created_at: "2026-12-06T10:00:0" + id.length + "Z", ...o });

t("Hilfen: Pipes und <br>", () => { assert.deepEqual(splitPipes("A \\| B|C"), ["A", "B", "C"]); assert.equal(brToNl("a<br>b<br/>c"), "a\nb\nc"); });
t("npcValues/npcBefore: gleiche Form, Sekte ohne Umlaut", () => {
  const v = npcValues({ label: " Aniq ", type: "Kindred", sect: "Unabhängig", tags: ["Prinz", "Elysium"], description: "Alt\nsehr alt", extra: { Status: "Aktiv", Clan: "Ventrue", Kategorie: "Kernfigur", "Generation/Rang": "", Fraktion: "", "Map-Label": "Aniq" } });
  assert.equal(v.Sekte, "Unabhaengig"); assert.equal(v.Name, "Aniq"); assert.deepEqual(diffProps(npcBefore(raw), v), {}, "unverändertes Formular = kein Unterschied");
});
t("diffProps: nur Abweichungen, Leer gegen fehlend ist gleich", () => {
  const d = diffProps(npcBefore(raw), { Name: "Aniq", Status: "Tot", Fraktion: "", Clan: "Ventrue", Notizen: "neu" }); assert.deepEqual(Object.keys(d).sort(), ["Notizen", "Status"]);
});
t("relValues: Titel, Klartext, Relation-IDs, ref für neue NPCs, Orte ohne ID", () => {
  const g = graph(); g.nodes.set("new:x1", { label: "Spitzel", alt: "", raw: { id: null } });
  const v = relValues(g.nodes, { from: "new:x1", to: "a1", label: "informiert", direction: "mutual", description: "d" });
  assert.equal(v.Beziehung, "Spitzel → Aniq: informiert"); assert.deepEqual(v["Von (NPC)"], ["ref:x1"]); assert.deepEqual(v["Nach (NPC)"], ["a1"]); assert.equal(v.Richtung, "wechselseitig");
  const o = relValues(g.nodes, { from: "a1", to: "lbl:Hafenamt", label: "", direction: "undirected", description: "" });
  assert.equal(o.Beziehung, "Aniq → Hafenamt"); assert.deepEqual(o["Nach (NPC)"], []); assert.equal(o.Nach, "Hafenamt");
});
t("relDiff: Beschriftung ändert Titel, Endpunkte bleiben unberührt; ohne Änderung leer", () => {
  const g = graph(), r = { id: "r1", title: "Aniq → Mara: Herrin von", von: "Aniq", nach: "Mara", vonIds: ["a1"], nachIds: ["a2"], beschreibung: "geheim", richtung: "gerichtet" };
  const same = relDiff(r, g.edges.get("r1"), g.nodes, { from: "a1", to: "a2", label: "Herrin von", direction: "directed", description: "geheim" }); assert.deepEqual(same.diff, {});
  const d = relDiff(r, g.edges.get("r1"), g.nodes, { from: "a1", to: "a2", label: "Gebieterin von", direction: "mutual", description: "geheim" }); assert.deepEqual(d.diff, { Beziehung: "Aniq → Mara: Gebieterin von", Richtung: "wechselseitig" });
  const e = relDiff(r, g.edges.get("r1"), g.nodes, { from: "a1", to: "lbl:Hafenamt", label: "Herrin von", direction: "directed", description: "geheim" }); assert.deepEqual(Object.keys(e.diff).sort(), ["Beziehung", "Nach", "Nach (NPC)"]);
});
t("overlay: neu, ändern, löschen; Quelle bleibt unverändert", () => {
  const g = graph(), before = JSON.stringify([...g.nodes.keys()]);
  const list = [ch("c1", "npc_create", { payload: { Name: "Spitzel", Wesen: "Sterblicher", Sekte: "Unabhaengig" } }),
    ch("c22", "npc_update", { target: "a1", payload: { Status: "Tot", Notizen: "neu" } }),
    ch("c333", "npc_delete", { target: "a2" }),
    ch("c4444", "rel_create", { payload: { Beziehung: "Spitzel → Aniq: informiert", "Von (NPC)": ["ref:c1"], "Nach (NPC)": ["a1"], Richtung: "gerichtet", Beschreibung: "" } }),
    ch("c55555", "rel_update", { target: "r1", payload: { Beziehung: "Aniq → Mara: Gebieterin von" } }),
    ch("c666666", "rel_delete", { target: "r1" })];
  const o = overlay(g, list, H);
  assert.equal(JSON.stringify([...g.nodes.keys()]), before, "Eingabe nicht verändert");
  const nw = o.nodes.get("new:c1"); assert.equal(nw.pending, "new"); assert.equal(nw.type, "Sterblicher"); assert.equal(nw.sect, "Unabhängig");
  const up = o.nodes.get("a1"); assert.equal(up.pending, "edit"); assert.equal(up.dead, true); assert.equal(up.description, "neu"); assert.equal(up.label, "Aniq"); assert.equal(up.raw.status, "Tot");
  assert.equal(o.nodes.get("a2").pending, "delete"); const e = o.edges.get("new:c4444"); assert.equal(e.from, "new:c1"); assert.equal(e.to, "a1"); assert.equal(e.label, "informiert");
  assert.equal(o.edges.get("r1").pending, "delete", "später gelöschte Beziehung zeigt Löschen (zuletzt angewendet)"); assert.deepEqual(o.orphans, []);
});
t("overlay: Vormerkung ohne Ziel (in Notion weg) landet in orphans, übernommene werden ignoriert", () => {
  const o = overlay(graph(), [ch("c1", "npc_update", { target: "gibtsnicht", payload: { Status: "Tot" } }), ch("c22", "npc_update", { target: "a1", payload: { Status: "Tot" }, status: "applied" })], H);
  assert.deepEqual(o.orphans, ["c1"]); assert.equal(o.nodes.get("a1").pending, undefined);
});
t("overlay: Beziehung zu Ort per Klartext aufgelöst", () => {
  const o = overlay(graph(), [ch("c1", "rel_create", { payload: { Beziehung: "Aniq → Hafenamt: kontrolliert", Von: "Aniq", Nach: "Hafenamt", "Von (NPC)": ["a1"], "Nach (NPC)": [], Richtung: "ungerichtet" } })], H);
  const e = o.edges.get("new:c1"); assert.equal(e.to, "lbl:Hafenamt"); assert.equal(e.direction, "undirected");
});
t("describe: lesbare Zeilen ohne technische Schlüssel", () => {
  const d = describe(ch("c1", "npc_update", { target: "a1", target_label: "Aniq", payload: { Status: "Tot" }, before: { Status: "Aktiv" } })); assert.equal(d.title, "NPC ändern: Aniq"); assert.deepEqual(d.lines, ["Status: Aktiv → Tot"]);
  const r = describe(ch("c22", "rel_create", { payload: { Beziehung: "A → B: x", "Von (NPC)": ["a"], Richtung: "gerichtet", Beschreibung: "" } })); assert.equal(r.title, "Beziehung neu anlegen: A → B: x");
});
t("buildBatch: Reihenfolge, nur offene, Nummern, Hinweise", () => {
  const list = [ch("c1", "npc_delete", { target: "a2" }), ch("c22", "rel_create", { payload: { Beziehung: "x" } }), ch("c333", "npc_update", { target: "a1", payload: { Status: "Tot" }, before: { Status: "Aktiv" } }), ch("c4444", "npc_create", { payload: { Name: "N" } }), ch("c55555", "rel_delete", { target: "r1" }), ch("c666666", "npc_update", { target: "a9", status: "applied" })];
  const b = buildBatch(list, "2026-12-06T12:00:00Z"); assert.equal(b.format, "kbn-notion-batch/1"); assert.deepEqual(b.schritte.map(s => s.aktion), ["npc_create", "npc_update", "rel_create", "rel_delete", "npc_delete"]); assert.deepEqual(b.schritte.map(s => s.nr), [1, 2, 3, 4, 5]);
  assert.equal(b.schritte[1].vorher.Status, "Aktiv"); assert.ok(b.hinweise.length >= 5); assert.match(batchText(b), /```json\n[\s\S]*kbn-notion-batch\/1[\s\S]*\n```/);
});
console.log(process.exitCode ? "\nFEHLER" : "\nalle " + n + " Fälle ok");
