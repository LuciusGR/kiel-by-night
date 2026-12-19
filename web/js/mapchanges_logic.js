// Kiel by Night · Puffer für Änderungen an der ST-Karte: reine Logik (ohne Browser und Datenbank, daher testbar).
// Die Karte liest NPCs und Beziehungen aus Notion. Änderungen gehen nicht direkt nach Notion, sondern in die Tabelle
// st_map_changes (kind, target, payload, before). Hier: Werte aus Formularen in Notion-Eigenschaften übersetzen, den
// Unterschied zum Notion-Stand bilden, Änderungen über die Karte legen und den Stapel (Batch) für Notion bauen.

export const DS = { npcs: "collection://43d92643-5cc1-44f9-b12b-8977a87767f4", beziehungen: "collection://51381fc5-6079-4b3d-bfe7-94a65ead1c6d" };
// Auswahllisten der Notion-Eigenschaften (Stand der Datenbank vom 06.12.2026). Notion legt unbekannte Werte beim Schreiben still neu an, deshalb nur diese.
export const WESEN = ["Kindred", "Sterblicher", "Ghoul", "Wight", "Geist", "Werwolf"];
export const STATUS = ["Aktiv", "Tot", "Verschollen", "Gefangen"];
export const KATEGORIE = ["Kernfigur", "Nebenfigur", "Statist"];
export const CLANS = ["Ventrue", "Toreador", "Tremere", "Nosferatu", "Gangrel", "Brujah", "Malkavian", "Lasombra", "Tzimisce", "Hecata", "Ministry", "Banu Haqim", "Thin-Blood", "Duennbluetig"];
export const RICHTUNG = { directed: "gerichtet", mutual: "wechselseitig", undirected: "ungerichtet" };
const DIR = Object.fromEntries(Object.entries(RICHTUNG).map(([k, v]) => [v, k]));

export const splitPipes = s => String(s || "").split(/\\?\|/).map(x => x.trim()).filter(Boolean); // maskierte Pipes "\|"
export const brToNl = s => String(s || "").replace(/<br\s*\/?>/gi, "\n");
export const notionSect = s => String(s || "").replace("Unabhängig", "Unabhaengig");              // Notion schreibt ohne Umlaut
const str = v => Array.isArray(v) ? v.join("|") : String(v == null ? "" : v).trim();
export const same = (a, b) => str(a) === str(b);

// ---------- NPC ----------
// Formularwerte → Notion-Eigenschaften. b = { label, type, sect, tags[], description, extra{Status, Kategorie, Clan, Generation/Rang, Fraktion, Map-Label} }
export function npcValues(b) {
  const v = { "Name": String(b.label || "").trim(), "Wesen": b.type || "", "Sekte": notionSect(b.sect), "Map-Tags": (b.tags || []).join("|"), "Notizen": b.description || "" };
  for (const [k, x] of Object.entries(b.extra || {})) v[k] = x;
  return v;
}
// Notion-Zeile (so, wie notion-proxy sie liefert) → dieselben Eigenschaften
export const npcBefore = r => ({
  "Name": r.name || "", "Wesen": r.wesen || "", "Sekte": r.sekte || "", "Map-Tags": splitPipes(r.tags).join("|"), "Notizen": brToNl(r.notes),
  "Status": r.status || "", "Kategorie": r.kategorie || "", "Clan": r.clan || "", "Generation/Rang": r.rank || "", "Fraktion": r.fraktion || "", "Map-Label": r.label || "",
});
// Nur die Eigenschaften, die sich vom Notion-Stand unterscheiden
export function diffProps(before, next) {
  const out = {};
  for (const [k, v] of Object.entries(next)) if (!same(before[k], v)) out[k] = v;
  return out;
}

// ---------- Beziehung ----------
// Endpunkt einer Beziehung auf der Karte → Klartext (Map-Label) und Notion-ID (oder "ref:<Änderungs-ID>" für einen noch nicht angelegten NPC)
function endpoint(nodes, id) {
  const n = nodes.get(id);
  const text = n ? (n.alt || n.label || "") : "";
  if (String(id).startsWith("new:")) return { text, ids: ["ref:" + String(id).slice(4)] };
  if (n && n.raw && n.raw.id && !String(id).startsWith("lbl:")) return { text, ids: [id] };
  return { text, ids: [] }; // Ort, Organisation oder fehlender NPC-Eintrag: nur Klartext
}
export function relValues(nodes, b) {
  const a = endpoint(nodes, b.from), c = endpoint(nodes, b.to), label = String(b.label || "").trim();
  return { "Beziehung": a.text + " → " + c.text + (label ? ": " + label : ""), "Von": a.text, "Nach": c.text, "Von (NPC)": a.ids, "Nach (NPC)": c.ids,
    "Richtung": RICHTUNG[b.direction] || "gerichtet", "Beschreibung": b.description || "" };
}
export const relBefore = r => ({ "Beziehung": r.title || "", "Von": r.von || "", "Nach": r.nach || "", "Von (NPC)": r.vonIds || [], "Nach (NPC)": r.nachIds || [],
  "Richtung": r.richtung || "", "Beschreibung": brToNl(r.beschreibung) });
// Unterschied einer bearbeiteten Beziehung. Titel und Endpunkte nur, wenn Beschriftung oder Endpunkte geändert wurden
// (sonst würde ein anderer Schreibstil im Notion-Titel als Änderung gelten).
export function relDiff(raw, baseEdge, nodes, b) {
  const before = relBefore(raw), full = relValues(nodes, b), out = {};
  const ends = b.from !== baseEdge.from || b.to !== baseEdge.to, label = String(b.label || "").trim() !== String(baseEdge.label || "").trim();
  if (ends || label) for (const k of ["Beziehung", "Von", "Nach"]) if (!same(before[k], full[k])) out[k] = full[k];
  if (ends) for (const k of ["Von (NPC)", "Nach (NPC)"]) if (!same(before[k], full[k])) out[k] = full[k];
  for (const k of ["Richtung", "Beschreibung"]) if (!same(before[k], full[k])) out[k] = full[k];
  return { diff: out, before };
}

// ---------- Überlagerung ----------
const RAW_KEY = { "Name": "name", "Wesen": "wesen", "Sekte": "sekte", "Map-Tags": "tags", "Notizen": "notes", "Status": "status", "Kategorie": "kategorie", "Clan": "clan", "Generation/Rang": "rank", "Fraktion": "fraktion", "Map-Label": "label" };
function patchNode(n, props, H) {
  const raw = { ...(n.raw || {}) };
  for (const [k, v] of Object.entries(props)) if (RAW_KEY[k]) raw[RAW_KEY[k]] = k === "Notizen" ? String(v || "") : v;
  const out = { ...n, raw };
  if ("Name" in props) out.label = props["Name"] || out.label;
  if ("Wesen" in props) out.type = H.normType(props["Wesen"]);
  if ("Sekte" in props) out.sect = H.normSect(props["Sekte"]);
  if ("Map-Tags" in props) { out.tags = splitPipes(props["Map-Tags"]); out.pc = out.tags.includes("Player Character"); }
  if ("Notizen" in props) out.description = props["Notizen"] || "";
  if ("Map-Label" in props) out.alt = props["Map-Label"] || "";
  if ("Status" in props) out.dead = props["Status"] === "Tot";
  return out;
}
const edgeLabel = title => { const i = String(title || "").indexOf(": "); return i >= 0 ? title.slice(i + 2) : ""; };
function patchEdge(e, props, resolve) {
  const out = { ...e };
  if ("Beziehung" in props) out.label = edgeLabel(props["Beziehung"]);
  if ("Richtung" in props) out.direction = DIR[props["Richtung"]] || "directed";
  if ("Beschreibung" in props) out.description = props["Beschreibung"] || "";
  if ("Von (NPC)" in props || "Von" in props) { const f = resolve(props["Von (NPC)"], props["Von"]); if (f) out.from = f; }
  if ("Nach (NPC)" in props || "Nach" in props) { const t = resolve(props["Nach (NPC)"], props["Nach"]); if (t) out.to = t; }
  return out;
}

// graph = { nodes: Map, edges: Map } wie aus buildGraph; changes = offene Zeilen aus st_map_changes. H = { normType, normSect }.
// Gibt neue Maps zurück; betroffene Einträge tragen pending ("new" | "edit" | "delete") und changeId.
export function overlay(graph, changes, H) {
  const nodes = new Map(graph.nodes), edges = new Map(graph.edges), orphans = [];
  const list = [...changes].filter(c => c.status === "pending").sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const byLabel = () => { const m = new Map(); for (const [id, n] of nodes) { if (n.alt) m.set(n.alt.toLowerCase(), id); m.set(String(n.label).toLowerCase(), id); } return m; };
  const resolve = (ids, text) => {
    const u = (ids || [])[0];
    if (u) { if (String(u).startsWith("ref:")) return "new:" + String(u).slice(4); if (nodes.has(u)) return u; }
    const t = String(text || "").trim().toLowerCase(); return t ? (byLabel().get(t) || null) : null;
  };
  for (const c of list.filter(c => c.kind === "npc_create")) {
    const p = c.payload || {}, base = { label: p["Name"] || "?", alt: "", type: "", tags: [], sect: "", description: "", dead: false, pc: false, raw: { id: null } };
    nodes.set("new:" + c.id, { ...patchNode(base, p, H), pending: "new", changeId: c.id });
  }
  for (const c of list.filter(c => c.kind === "npc_update")) { const n = nodes.get(c.target); if (n) nodes.set(c.target, { ...patchNode(n, c.payload || {}, H), pending: "edit", changeId: c.id }); else orphans.push(c.id); }
  for (const c of list.filter(c => c.kind === "npc_delete")) { const n = nodes.get(c.target); if (n) nodes.set(c.target, { ...n, pending: "delete", changeId: c.id }); else orphans.push(c.id); }
  for (const c of list.filter(c => c.kind === "rel_create")) {
    const p = c.payload || {}, from = resolve(p["Von (NPC)"], p["Von"]), to = resolve(p["Nach (NPC)"], p["Nach"]);
    if (!from || !to || from === to) { orphans.push(c.id); continue; }
    edges.set("new:" + c.id, { from, to, label: edgeLabel(p["Beziehung"]), description: p["Beschreibung"] || "", direction: DIR[p["Richtung"]] || "directed", pending: "new", changeId: c.id });
  }
  for (const c of list.filter(c => c.kind === "rel_update")) { const e = edges.get(c.target); if (e) edges.set(c.target, { ...patchEdge(e, c.payload || {}, resolve), pending: "edit", changeId: c.id }); else orphans.push(c.id); }
  for (const c of list.filter(c => c.kind === "rel_delete")) { const e = edges.get(c.target); if (e) edges.set(c.target, { ...e, pending: "delete", changeId: c.id }); else orphans.push(c.id); }
  return { nodes, edges, orphans };
}

// ---------- Anzeige ----------
export const KIND_TEXT = { npc_create: "NPC neu anlegen", npc_update: "NPC ändern", npc_delete: "NPC archivieren", rel_create: "Beziehung neu anlegen", rel_update: "Beziehung ändern", rel_delete: "Beziehung archivieren" };
const show = v => { const s = Array.isArray(v) ? v.join(", ") : String(v == null ? "" : v); return s ? (s.length > 80 ? s.slice(0, 80) + " …" : s) : "–"; };
// Lesbare Zeilen zu einer Änderung. Technische Schlüssel (Von (NPC), Nach (NPC)) bleiben außen vor.
export function describe(c) {
  const p = c.payload || {}, b = c.before || {}, hide = new Set(["Von (NPC)", "Nach (NPC)", "Von", "Nach"]);
  const title = KIND_TEXT[c.kind] + ": " + (c.target_label || p["Name"] || p["Beziehung"] || "?");
  let lines = [];
  if (c.kind === "npc_update" || c.kind === "rel_update") lines = Object.keys(p).filter(k => !hide.has(k)).map(k => k + ": " + show(b[k]) + " → " + show(p[k]));
  else if (c.kind === "npc_create") lines = Object.entries(p).filter(([k, v]) => k !== "Name" && str(v)).map(([k, v]) => k + ": " + show(v));
  else if (c.kind === "rel_create") lines = ["Richtung: " + show(p["Richtung"]), p["Beschreibung"] ? "Beschreibung: " + show(p["Beschreibung"]) : ""].filter(Boolean);
  if (c.kind === "rel_update" && ("Von (NPC)" in p || "Nach (NPC)" in p)) lines.unshift("Endpunkte geändert: " + show(p["Von"]) + " → " + show(p["Nach"]));
  return { title, lines };
}

// ---------- Stapel fürs Brain (Format-Kennung bleibt kbn-notion-batch/1, die Schlüssel sind die früheren Notion-Eigenschaften) ----------
const ORDER = ["npc_create", "npc_update", "rel_create", "rel_update", "rel_delete", "npc_delete"];
export const BATCH_FORMAT = "kbn-notion-batch/1";
export const BATCH_NOTES = [
  "Ziel ist das Brain-Repo LuciusGR/vtm-brain: NPCs in wiki/figuren/<slug>.md (Frontmatter und Text), Beziehungen als Zeilen der Tabellen „Von | Typ | Nach | Notiz“ in wiki/beziehungen/*.md. Zuerst CLAUDE.md des Brain-Repos lesen (Abschnitt „Brain als Quelle der ST-Karte“). Datenquellen und Notion-Seiten-IDs sind veraltet; maßgeblich ist die notion_id im Frontmatter der Figur.",
  "Schlüssel in setze und vorher heißen wie die früheren Notion-Eigenschaften: Name = map_name, Map-Label = map_label, Map-Tags = map_tags (Liste), Wesen = wesen, Sekte, Clan = clan, Status = status, Kategorie = kategorie_chronik, Generation/Rang = generation_rang, Fraktion = fraktion, Notizen = Fließtext der Seite. Nur die Eigenschaften in setze ändern, alle anderen unberührt lassen.",
  "Ein leerer Text oder eine leere Liste in setze bedeutet: Feld leeren.",
  "Vor jeder Änderung die Seite lesen und mit vorher vergleichen. Weicht der Stand im Brain ab, diesen Schritt nicht ausführen und melden (Konflikt).",
  "Reihenfolge einhalten (Feld schritte). Eine Referenz \"ref:<id>\" in Von (NPC) oder Nach (NPC) ist die Seite, die der Schritt mit dieser id (npc_create) angelegt hat.",
  "Von (NPC) und Nach (NPC) sind die notion_id der Figuren (im Frontmatter); in der Tabelle steht der Slug als [[Link]]. Ist die Liste leer (Ort, Organisation), nur Von und Nach als Text oder als [[Link]] auf die Seite setzen.",
  "Sekte und Clan mit den bisherigen Schreibweisen schreiben (Unabhaengig ohne Umlaut). Unbekannte Auswahlwerte nicht neu erfinden, sondern melden.",
  "Archivieren heißt: Seite nach _archiv/ verschieben (nicht endgültig löschen), Index und Verweise nachziehen. Beim Archivieren eines NPC zuvor dessen Beziehungen prüfen und melden. Neue Figuren bekommen eine notion_id der Form brain-<slug>.",
  "Nach der Ausführung je Schritt berichten: ok, Konflikt oder Fehler. Brain-Änderung committen und auf main bringen (der Workflow Brain-Cache aktualisiert die Website), danach in der Website „Als übernommen markieren“.",
];
export function buildBatch(changes, nowIso) {
  const open = [...changes].filter(c => c.status === "pending");
  const steps = ORDER.flatMap(k => open.filter(c => c.kind === k).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))))
    .map((c, i) => ({ nr: i + 1, id: c.id, aktion: c.kind, seite: c.target || null, bezeichnung: c.target_label || "", setze: c.payload || {}, vorher: c.before || {}, notiz: c.note || undefined }));
  return { format: BATCH_FORMAT, erzeugt: nowIso, datenquellen: DS, hinweise: BATCH_NOTES, schritte: steps };
}
export const batchText = batch => "Bitte diese Änderungen im Brain übernehmen (Repo LuciusGR/vtm-brain, Seiten der Chronik Kiel by Night). Vorgehen steht unter hinweise.\n\n```json\n" + JSON.stringify(batch, null, 1) + "\n```\n";
