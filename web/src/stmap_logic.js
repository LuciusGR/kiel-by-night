// Kiel by Night · Reine Logik der ST-Karte (ohne Browser und Datenbank, daher testbar): Zeilen aus st_figures und st_relations → Karte,
// Formularwerte → nur die geänderten Spalten.

// Auswahllisten des Formulars (Schreibweisen wie im Brain)
export const WESEN = ["Kindred", "Sterblicher", "Ghoul", "Wight", "Geist", "Werwolf"];
export const STATUS = ["Aktiv", "Tot", "Verschollen", "Gefangen"];
export const KATEGORIE = ["Kernfigur", "Nebenfigur", "Statist"];
export const CLANS = ["Ventrue", "Toreador", "Tremere", "Nosferatu", "Gangrel", "Brujah", "Malkavian", "Lasombra", "Tzimisce", "Hecata", "Ministry", "Banu Haqim", "Thin-Blood", "Duennbluetig"];
// Zusatzfelder des Formulars: key = Spalte in st_figures
export const NODE_FIELDS = [
  { key: "status", label: "Status", options: STATUS }, { key: "category", label: "Kategorie", options: KATEGORIE }, { key: "clan", label: "Clan", options: CLANS },
  { key: "rank", label: "Generation / Rang" }, { key: "faction", label: "Fraktion" }, { key: "label", label: "Map-Label (Kurzname auf der Karte)" },
].map(f => ({ ...f, get: n => (n.raw || {})[f.key] || "" }));

export const LBL = "lbl:"; // Knoten ohne Figur (Ort, Organisation): Kennung = Klartext, auch Schlüssel der Kartenposition
const active = r => !r.archived_at;

// H = { normType, normSect } aus views/map.js. Liefert { nodes, edges } für MapView
export function buildGraph(figures, relations, H) {
  const nodes = new Map(), byLabel = new Map(), edges = new Map();
  for (const r of figures.filter(active)) {
    const tags = r.tags || [];
    nodes.set(r.id, { label: r.name || r.label || "?", alt: r.label || "", type: H.normType(r.type), cat: r.category || "", tags, description: r.notes || "", dead: r.status === "Tot", pc: tags.includes("Player Character"), sect: H.normSect(r.sect), raw: r });
    if (r.label) byLabel.set(r.label.toLowerCase(), r.id);
    byLabel.set(String(r.name).toLowerCase(), r.id);
  }
  // Die Karte zeigt je Seite einen Endpunkt: die erste Figur, sonst den ersten Klartext
  const end = (ids, texts) => {
    const u = (ids || []).find(x => nodes.has(x)); if (u) return u;
    const l = String((texts || [])[0] || "").trim(); if (!l) return null;
    return byLabel.get(l.toLowerCase()) || LBL + l;
  };
  const place = id => {
    const l = id.slice(LBL.length);
    if (!nodes.has(id)) nodes.set(id, { label: l, type: "Ohne NPC-Eintrag", tags: [], sect: "", description: "Kommt nur als Endpunkt in „Beziehungen“ vor (Ort, Organisation oder fehlender NPC-Eintrag).", raw: null });
  };
  for (const r of relations.filter(active)) {
    const from = end(r.from_ids, r.from_texts), to = end(r.to_ids, r.to_texts);
    if (!from || !to || from === to) continue; // ein Ende archiviert: weder Verbindung noch der nur dort genannte Ort
    for (const id of [from, to]) if (id.startsWith(LBL)) place(id);
    edges.set(r.id, { from, to, label: r.label || "", description: r.description || "", direction: r.direction || "directed", raw: r });
  }
  return { nodes, edges };
}

const str = v => String(v == null ? "" : v).trim();
const lines = v => str(v).replace(/\r\n?/g, "\n");
const sameList = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
// Formular der Karte → Spalten von st_figures. old = Zeile (null = neue Figur): dann nur, was sich unterscheidet.
// Typ und Sekte zeigt das Formular normalisiert; unverändert gelassen, bleibt die Schreibweise der Zeile (z. B. eine Sekte, die die Auswahl nicht kennt).
export function figureSet(b, old, H) {
  const o = old || {}, out = {};
  const put = (k, v) => { if (!old ? (Array.isArray(v) ? v.length : v) : v !== str(o[k])) out[k] = v; };
  put("name", str(b.label));
  if (str(b.type) !== H.normType(o.type || "")) out.type = str(b.type);
  if (b.sect !== undefined && b.sect !== H.normSect(o.sect || "")) out.sect = b.sect.replace("Unabhängig", "Unabhaengig");
  if (!sameList(b.tags, o.tags)) out.tags = b.tags || [];
  if (lines(b.description) !== lines(o.notes)) out.notes = lines(b.description);
  for (const f of NODE_FIELDS) if (b.extra && f.key in b.extra) put(f.key, str(b.extra[f.key]));
  return out;
}
const endOf = (nodes, id) => String(id).startsWith(LBL) ? { ids: [], texts: [String(id).slice(LBL.length)] } : { ids: nodes.has(id) ? [id] : [], texts: [] };
// edge = Verbindung, wie sie die Karte zeigt (null = neu). Unveränderte Endpunkte bleiben unberührt, auch wenn die Zeile mehrere Figuren nennt.
export function relationSet(b, edge, nodes) {
  const out = {}, o = edge || {};
  for (const side of ["from", "to"]) if (b[side] !== o[side]) { const e = endOf(nodes, b[side]); out[side + "_ids"] = e.ids; out[side + "_texts"] = e.texts; }
  if (b.direction !== o.direction) out.direction = b.direction;
  if (str(b.label) !== str(o.label)) out.label = str(b.label);
  if (lines(b.description) !== lines(o.description)) out.description = lines(b.description);
  return out;
}

// Anzeigename einer Beziehung für Archiv und Protokoll
export function relationName(r, figures) {
  const name = (ids, texts) => [...(ids || []).map(id => (figures.find(f => f.id === id) || {}).name || "?"), ...(texts || [])].join(", ");
  return name(r.from_ids, r.from_texts) + (r.direction === "directed" ? " → " : r.direction === "mutual" ? " ↔ " : " — ") + name(r.to_ids, r.to_texts);
}
// Wie viele Einträge hat die Website seit dem letzten Abgleich geändert? (Der Abgleich selbst setzt updated_at = last_at)
export const openCount = (figures, relations, state) => { const t = state ? Date.parse(state.last_at) : 0; return [...figures, ...relations].filter(r => Date.parse(r.updated_at) > t).length; };
