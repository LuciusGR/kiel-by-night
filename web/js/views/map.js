// Kiel by Night · Kartenansicht (gemeinsam für Spielerkarte und ST-Karte)
// Backlog umgesetzt: A1 schneller Zoom · A2 Positionen dauerhaft (inkl. Erstanordnung) · A4 gleich große Knoten
//                    A5/A7 (ab 1.17.0 umgekehrt): Symbol = Art des Wesens, Farbe = Sekte
import { h, toast, tok, themeListeners, confirmBtn, splitTags, onHide } from "../lib.js";
import { onCleanup } from "../core.js";
import { toCsv, toXlsx, mapTables, download, MIME, stamp } from "../export.js";
import { STYLES, STYLE_IDS, getStyleId, setStyleId, nodeFaceUri, glyphIcon, frameClip, framePolygon } from "../glyphs.js";

// ---------- Symbol = Art des Wesens, Farbe = Zugehörigkeit (Sekte) ----------
// Bis 1.16.1 war es umgekehrt (Form je Sekte, Farbe je Wesen). Die Symbole und Umrisse stehen in `glyphs.js` in drei
// umschaltbaren Stilen (Holzschnitt, Sigil, Spritzer); hier stehen Zuordnung Art → Symbol, Sektenfarben und die Knoten.
const GLYPH_ALIAS = { Kine: "Sterblicher", Ghul: "Ghoul", "": "unbekannt", "Ohne NPC-Eintrag": "unbekannt" };
// A3: alte Schreibweise abfangen
export const normType = t => (t === "Ghul" ? "Ghoul" : (t || ""));
export const glyphKey = t => { t = normType(t); t = GLYPH_ALIAS[t] || t; return STYLES.spritzer.g[t] ? t : "sonst"; };
// Farbe je Sekte (Zugehörigkeit). Ohne Sekte grau.
export const SEKTEN = ["Camarilla", "Anarch", "Sabbat", "Unabhängig", "Second Inquisition"]; // Auswahl für Knoten der Spielerkarte
const SECT_TOK = { Camarilla: "--slate", Anarch: "--rust", Sabbat: "--blood", "Unabhängig": "--teal", "Second Inquisition": "--plum" };
export const normSect = s => { const k = String(s || "").trim().replace("Unabhaengig", "Unabhängig"); return SEKTEN.includes(k) ? k : ""; };
export const sectColor = s => tok(SECT_TOK[normSect(s)] || "--grey");
// schwarz oder weiß, je nach Helligkeit der Fläche
function inkOn(color) {
  const m = /^#([0-9a-f]{6})$/i.exec(color); if (!m) return "#fff";
  const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) > .35 ? "#1a1a1a" : "#fff";
}
// Rand: die Farbe der Fläche, stark abgedunkelt
function darken(color, k = .38) {
  const m = /^#([0-9a-f]{6})$/i.exec(color); if (!m) return color;
  const n = parseInt(m[1], 16), f = v => Math.round(v * k).toString(16).padStart(2, "0");
  return "#" + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
}
const nodeFace = (e, theme) => {
  const fill = sectColor(e.data("sect"));
  return nodeFaceUri({ type: glyphKey(e.data("type")), fill, ink: inkOn(fill), edge: darken(fill), pc: !!e.data("pc"), dead: !!e.data("dead"), sel: e.selected(), inkTheme: theme.ink, sea: theme.sea });
};

// Inhalt der Legende: gemeinsam für die Anzeige (shapeLegend) und das Bild (mapPng)
const LEGEND_TYPES = ["Kindred", "Ghoul", "Sterblicher", "Ort", "Organisation", "Wight", "Geist", "Werwolf", "Gegenstand", "unbekannt"];
const LEGEND_TYPE_NAME = { unbekannt: "ohne Typ" };

export function shapeLegend() {
  const el = h("div", { class: "shape-legend", "aria-label": "Symbole und Farben" });
  const row = (label, items) => h("div", { class: "lg-row" }, h("strong", {}, label), ...items);
  el.append(
    row("Symbol = Art:", LEGEND_TYPES.map(k => h("span", {}, glyphIcon(k), LEGEND_TYPE_NAME[k] || k))),
    row("Farbe = Sekte:", [...SEKTEN, ""].map(s => h("span", {}, h("span", { class: "dot", style: "background:" + sectColor(s) + ";clip-path:" + frameClip() }), s || "ohne Sekte"))));
  // Handy (bis 600 px): Legende eingeklappt, damit die Karte früher beginnt (1.59.0)
  return h("details", { class: "legend-fold", open: matchMedia("(max-width:600px)").matches ? null : true }, h("summary", { class: "muted" }, "Legende"), el);
}

// Download als Bild: ganze Karte (nicht nur der Ausschnitt) in doppelter Auflösung, Hintergrund passend zum Theme.
// Mit `withLegend` hängt unten ein Streifen mit der Legende (Symbol = Art, Farbe = Sekte) an, damit das Bild allein verständlich ist.
async function mapPng(cy, withLegend) {
  const S = 2, bg = tok("--surface") || "#ffffff";
  const map = await cy.png({ output: "blob-promise", full: true, scale: S, bg });
  if (!withLegend) return map;
  const bmp = await createImageBitmap(map);
  const ink = tok("--ink"), line = tok("--line2"), sea = tok("--sea"), grey = tok("--grey") || "#8a949a";
  const FONT = '"Alegreya Sans", system-ui, sans-serif', fs = 12 * S, icon = 20 * S, pad = 12 * S, lineH = 26 * S, gap = 16 * S, ig = 6 * S;
  // Symbole als Bild laden (gleiche Flächen wie auf der Karte, in Grau, weil die Art zählt und nicht die Sekte)
  const typeImgs = await Promise.all(LEGEND_TYPES.map(async k => {
    const img = new Image(); img.src = nodeFaceUri({ type: k, fill: grey, ink: inkOn(grey), edge: darken(grey), pc: false, dead: false, sel: false, inkTheme: ink, sea });
    await img.decode(); return img;
  }));
  const rows = [
    { title: "Symbol = Art:", items: LEGEND_TYPES.map((k, i) => ({ label: LEGEND_TYPE_NAME[k] || k, img: typeImgs[i] })) },
    { title: "Farbe = Sekte:", items: [...SEKTEN, ""].map(s => ({ label: s || "ohne Sekte", color: sectColor(s) })) },
  ];
  const W = Math.max(bmp.width, 480 * S), maxX = W - pad;
  const mc = document.createElement("canvas").getContext("2d");
  const measure = (txt, bold) => { mc.font = (bold ? "bold " : "") + fs + "px " + FONT; return mc.measureText(txt).width; };
  // Zeilenumbruch je Reihe: Titel nur in der ersten Zeile, Folgezeilen rücken darunter ein
  let lines = 0;
  for (const r of rows) {
    r.titleW = measure(r.title, true) + gap / 2; r.lines = [[]];
    let x = pad + r.titleW;
    for (const it of r.items) {
      it.w = icon + ig + measure(it.label, false);
      if (x + it.w > maxX && r.lines[r.lines.length - 1].length) { r.lines.push([]); x = pad + r.titleW; }
      r.lines[r.lines.length - 1].push(it); x += it.w + gap;
    }
    lines += r.lines.length;
  }
  const legendH = pad * 2 + lines * lineH;
  const c = document.createElement("canvas"); c.width = W; c.height = bmp.height + legendH;
  const g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, Math.round((W - bmp.width) / 2), 0);
  g.strokeStyle = line; g.lineWidth = S; g.beginPath(); g.moveTo(pad, bmp.height + S / 2); g.lineTo(W - pad, bmp.height + S / 2); g.stroke();
  g.textBaseline = "middle";
  const pts = framePolygon().split(" ").map(Number);
  let y = bmp.height + pad;
  for (const r of rows) {
    r.lines.forEach((ln, li) => {
      const cy0 = y + lineH / 2;
      if (li === 0) { g.font = "bold " + fs + "px " + FONT; g.fillStyle = ink; g.fillText(r.title, pad, cy0); }
      let x = pad + r.titleW;
      for (const it of ln) {
        if (it.img) g.drawImage(it.img, x, cy0 - icon / 2, icon, icon);
        else { // Sektenfarbe im Umriss des aktuellen Symbolstils
          const fillC = it.color, k = icon / 2 * .92;
          g.beginPath(); for (let i = 0; i < pts.length; i += 2) { const px = x + icon / 2 + pts[i] * k, py = cy0 + pts[i + 1] * k; i ? g.lineTo(px, py) : g.moveTo(px, py); }
          g.closePath(); g.fillStyle = fillC; g.fill(); g.strokeStyle = darken(fillC); g.lineWidth = S; g.stroke();
        }
        g.font = fs + "px " + FONT; g.fillStyle = ink; g.fillText(it.label, x + icon + ig, cy0);
        x += it.w + gap;
      }
      y += lineH;
    });
  }
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("Bild leer")), "image/png"));
}

// Marker vor dem Namen für vorgemerkte Änderungen: neu, geändert, zum Löschen
const PEND = { new: "＋ ", edit: "✎ ", delete: "✕ " };
const PEND_TEXT = { new: "Neu, noch nicht im Brain (vorgemerkt).", edit: "Änderungen vorgemerkt, noch nicht im Brain.", delete: "Zum Löschen im Brain vorgemerkt (wird dort archiviert)." };
const NODE_SIZE = 44; // A4: alle Knoten gleich groß

function cyStyle() {
  const ink = tok("--ink"), paper = tok("--surface"), line = tok("--line2"), sea = tok("--sea"), muted = tok("--muted");
  return [
    { selector: "node", style: { "background-color": e => sectColor(e.data("sect")), "background-opacity": 0, "shape": "polygon", "shape-polygon-points": framePolygon(), "label": "data(label)", "font-size": 12.5, "color": ink, "text-valign": "bottom", "text-margin-y": 3,
      "background-image": e => nodeFace(e, { ink, sea }), "background-fit": "contain", "background-clip": "none", "bounds-expansion": 0,
      "width": NODE_SIZE, "height": NODE_SIZE, "text-wrap": "ellipsis", "text-max-width": 162, "font-family": "Alegreya Sans, system-ui, sans-serif",
      "text-background-color": paper, "text-background-opacity": .75, "text-background-padding": 1, "border-width": 0 } },
    { selector: "node[?dead]", style: { "opacity": .62 } },
    { selector: "edge", style: { "width": 1.1, "line-color": line, "curve-style": "bezier", "target-arrow-shape": "triangle", "target-arrow-color": line, "arrow-scale": .7, "opacity": .8,
      "label": "data(label)", "font-size": 8, "color": muted, "text-rotation": "autorotate", "text-background-color": paper, "text-background-opacity": .85, "text-background-padding": 1.5,
      "text-wrap": "ellipsis", "text-max-width": 110, "min-zoomed-font-size": 7 } },
    { selector: "edge[dir = 'undirected']", style: { "target-arrow-shape": "none" } },
    { selector: "edge[dir = 'mutual']", style: { "source-arrow-shape": "triangle", "source-arrow-color": line } },
    { selector: ".faded", style: { "opacity": .1 } },
    { selector: "edge.hl", style: { "label": "data(label)", "font-size": 9, "color": ink, "text-rotation": "autorotate", "text-background-color": paper, "text-background-opacity": .9, "text-background-padding": 2,
      "line-color": sea, "target-arrow-color": sea, "source-arrow-color": sea, "width": 2, "opacity": 1, "text-wrap": "ellipsis", "text-max-width": 160, "min-zoomed-font-size": 0 } },
    // Vorgemerkte, noch nicht in Notion übernommene Änderungen (nur ST-Karte)
    { selector: "node[?pend]", style: { "underlay-color": sea, "underlay-opacity": .3, "underlay-padding": 7 } },
    { selector: "node[pend = 'delete']", style: { "opacity": .4 } },
    { selector: "edge[?pend]", style: { "line-style": "dashed" } },
    { selector: "edge[pend = 'delete']", style: { "line-style": "dotted", "opacity": .4 } },
    { selector: "node.link-src", style: { "underlay-color": sea, "underlay-opacity": .45, "underlay-padding": 9 } },
    { selector: ".hide", style: { "display": "none" } },
  ];
}

/*
 src = {
   editable, legend?,
   load(): Promise<{nodes:Map<id,{label,type,sect?,tags?,description?,pc?,dead?,cat?,alt?}>, edges:Map<id,{from,to,label,direction,description}>, positions:{[id]:[x,y]}}>
   savePositions(list:[[id,x,y]]): Promise
   watch?(onChange): unsubscribe       // Realtime
   reloadLabel?: string                // z. B. "Aus dem Brain neu laden"
   reload?(): Promise                  // erzwungenes Neuladen der Quelle
   addNode, updateNode, deleteNode(id), addEdge, updateEdge, deleteEdge(id)   // nur wenn editable
   freeLayout?: boolean                                                        // Knoten auch in der Ansicht verschiebbar
   canEditNode?(node), canDeleteNode?(node), noDeleteText?, deleteLabel?       // Rechte je Knoten, Beschriftung des Löschknopfs
   types?: string[], nodeFields?: [{key,label,options?,get(node)}], formNote?: string  // ST-Karte: feste Typen, Zusatzfelder, Hinweis im Formular
   Knoten und Verbindungen mit pending ("new"|"edit"|"delete") werden als vorgemerkt markiert
   metaRows?(node), nodeExtras?(node,id,nodes), edgeExtras?(edge,id,nodes), statusText?()
 }
*/
export function MapView(root, src) {
  let nodes = new Map(), edges = new Map(), positions = {}, cy = null, sel = null, editing = null;
  const hidden = new Set(), hiddenCat = new Set();
  const search = h("input", { type: "search", id: "map-search", placeholder: "Name suchen …", "aria-label": "Name suchen" });
  const chips = h("div", { class: "chips" });
  const tools = h("div", { class: "map-tools" }, search, chips);
  const canvas = h("div", { class: "map-canvas" }, h("div", { class: "state" }, "Karte wird geladen …"));
  const panel = h("aside", { class: "map-panel no-swipe" });
  // Alle Knoten als Liste: Weg für Tastatur und Screenreader, die die gezeichnete Karte nicht bedienen können
  const nodeList = h("details", { class: "node-list" });
  const actions = h("div", { class: "row", style: "margin-bottom:10px" });
  const status = h("span", { class: "muted", style: "font-size:.86rem" });
  let legendEl = src.legend ? shapeLegend() : null;
  const grid = h("div", { class: "map-grid" }, h("div", { style: "min-width:0" }, tools, canvas, nodeList), panel);
  root.append(...[actions, legendEl, grid].filter(Boolean));

  // ---------- Vollbild ----------
  // Der Kartenbereich (Suche, Filter, Karte, Detailfeld) füllt das ganze Fenster; zusätzlich der Vollbildmodus des Browsers, wo er möglich ist
  // (am iPhone nicht), sonst bleibt es bei der Überlagerung. Beenden: Knopf, Esc oder Browser-Vollbild verlassen.
  let full = false, fsSeen = false;
  const fullBtn = h("button", { class: "btn small full-btn", type: "button", "aria-pressed": "false", onclick: () => setFull(!full) }, "Vollbild");
  tools.append(fullBtn);
  function setFull(on) {
    if (on === full) return; full = on;
    grid.classList.toggle("map-full", on); document.body.classList.toggle("map-lock", on);
    // die Legende liegt im Vollbild als eingeklapptes Feld über der Karte (unten links) statt Platz zu belegen, und kehrt danach an ihren Platz zurück
    if (legendEl) { if (on) { legendEl.open = false; legendEl.classList.add("legend-float"); canvas.parentElement.append(legendEl); } else { legendEl.classList.remove("legend-float"); legendEl.open = !matchMedia("(max-width:600px)").matches; grid.before(legendEl); } }
    fullBtn.textContent = on ? "Vollbild beenden" : "Vollbild"; fullBtn.setAttribute("aria-pressed", String(on));
    const de = document.documentElement;
    try { if (on && de.requestFullscreen && !document.fullscreenElement) de.requestFullscreen().catch(() => {}); if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (_) {}
    setTimeout(() => { if (alive && cy) { cy.resize(); cy.fit(undefined, 30); capZoom(); } }, 80);
  }
  const onFullKey = e => { if (e.key === "Escape" && full) setFull(false); };
  const onFullChange = () => { if (full && fsSeen && !document.fullscreenElement) setFull(false); fsSeen = !!document.fullscreenElement; };
  document.addEventListener("keydown", onFullKey); document.addEventListener("fullscreenchange", onFullChange);
  onCleanup(() => { document.removeEventListener("keydown", onFullKey); document.removeEventListener("fullscreenchange", onFullChange); document.body.classList.remove("map-lock"); try { if (full && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (_) {} });

  // Zwei Modi für bearbeitbare Karten: Ansicht (Standard) sperrt Anlegen, Bearbeiten, Löschen, Verschieben und Neu anordnen.
  let mode = "view";
  const bView = h("button", { type: "button", onclick: () => setMode("view") }, "Ansicht"), bEdit = h("button", { type: "button", onclick: () => setMode("edit") }, "Bearbeitung");
  const addNodeBtn = h("button", { class: "btn primary", type: "button", onclick: () => { editing = { kind: "node" }; drawPanel(); } }, "Person/Ort hinzufügen");
  const addEdgeBtn = h("button", { class: "btn", type: "button", onclick: () => { editing = { kind: "edge" }; drawPanel(); } }, "Verbindung hinzufügen");
  // Verbindungsmodus: zwei Knoten nacheinander antippen, dann öffnet sich das Formular der neuen Verbindung (Von und Nach vorbelegt)
  let linkOn = false, linkFrom = null;
  const linkBtn = h("button", { class: "btn", type: "button", "aria-pressed": "false", onclick: () => setLink(!linkOn) }, "Verbinden");
  function setLink(on) {
    linkOn = on; linkFrom = null;
    linkBtn.setAttribute("aria-pressed", String(on)); linkBtn.classList.toggle("primary", on);
    if (cy) { cy.nodes().removeClass("link-src"); cy.container().style.cursor = on ? "crosshair" : ""; }
    status.textContent = on ? "Verbindungsmodus: erst den Ausgangsknoten, dann den Zielknoten antippen." : (status.dataset.base || "");
  }
  function linkTap(id) {
    if (!linkFrom) { linkFrom = id; cy.getElementById(id).addClass("link-src"); status.textContent = "Von: " + nodeLabel(id) + ". Jetzt den Zielknoten antippen (denselben Knoten nochmal antippen bricht ab)."; return; }
    if (linkFrom === id) { linkFrom = null; cy.nodes().removeClass("link-src"); status.textContent = "Verbindungsmodus: erst den Ausgangsknoten, dann den Zielknoten antippen."; return; }
    const from = linkFrom; linkFrom = null; cy.nodes().removeClass("link-src");
    sel = null; resultsOn = false; highlight();
    editing = { kind: "edge", data: { from, to: id } }; drawPanel();
    status.textContent = "Verbindungsmodus: erst den Ausgangsknoten, dann den Zielknoten antippen.";
  }
  const relayoutBtn = h("button", { class: "btn", type: "button", onclick: () => relayout(true, true) }, "Neu anordnen");
  if (src.editable) actions.append(h("div", { class: "toggle", role: "group", "aria-label": "Modus" }, bView, bEdit), addNodeBtn, addEdgeBtn, linkBtn);
  // Feste Anordnungen (src.presetLayouts), z. B. die Cluster-Anordnung der Storytellerkarte: ein Knopf je Anordnung
  const presetBtns = (src.presetLayouts || []).map(p => h("button", { class: "btn", type: "button", title: p.title || "", onclick: () => applyPreset(p) }, p.label));
  actions.append(relayoutBtn, ...presetBtns);
  // Symbolstil (Holzschnitt, Sigil, Spritzer): gilt für beide Karten, bleibt im Browser gespeichert
  const styleSel = h("select", { id: "map-symstyle", "aria-label": "Symbolstil" }, ...STYLE_IDS.map(id => h("option", { value: id, selected: id === getStyleId() ? true : null }, STYLES[id].name)));
  styleSel.addEventListener("change", () => {
    setStyleId(styleSel.value);
    if (legendEl) { const n = shapeLegend(); legendEl.replaceWith(n); legendEl = n; }
    if (cy) cy.style(cyStyle());
    drawChips();
  });
  const symLabel = h("label", { class: "symstyle" }, "Symbolstil ", styleSel); actions.append(symLabel);
  function paintMode() {
    if (!src.editable) return;
    const e = mode === "edit";
    bView.setAttribute("aria-pressed", String(!e)); bEdit.setAttribute("aria-pressed", String(e));
    const free = e || !!src.freeLayout; // freeLayout: Verschieben und Neu anordnen auch in der Ansicht (ST-Karte, Positionen sind keine Inhalte)
    for (const b of [addNodeBtn, addEdgeBtn, linkBtn]) b.style.display = e ? "" : "none";
    for (const b of [relayoutBtn, ...presetBtns]) b.style.display = free ? "" : "none";
    if (cy) cy.autoungrabify(!free);
  }
  function setMode(next) { if (next === mode) return; mode = next; if (mode === "view") { editing = null; setLink(false); flushPositions(); } paintMode(); drawPanel(); }
  paintMode();
  let reloadBtn = null;
  if (src.reload) { reloadBtn = h("button", { class: "btn", type: "button", onclick: async () => { await src.reload(); await refresh(); } }, src.reloadLabel || "Neu laden"); actions.append(reloadBtn); }
  // Herunterladen als Bild (PNG), CSV (Knoten, Verbindungen) oder Excel (beides als zwei Blätter), z. B. zur Auswertung durch Claude
  const exportMenu = h("details", { class: "export-menu" }, h("summary", { class: "btn", "aria-label": "Karte herunterladen" }, "Herunterladen"),
    h("div", { class: "row", style: "margin-top:6px" },
      ...[["Bild (.png)", "png"], ["Excel (.xlsx)", "xlsx"], ["Knoten (.csv)", "nodes"], ["Verbindungen (.csv)", "edges"]].map(([label, kind]) => h("button", { class: "btn small", type: "button", onclick: async () => {
        const { nodeRows, edgeRows } = mapTables(nodes, edges), base = (src.exportName || "karte") + "_" + stamp();
        if (kind === "png") {
          // Ganze Karte mit Legende am unteren Rand (wo die Karte eine Legende hat, also Spieler- und Storytellerkarte)
          if (!cy) { toast("Die Karte ist noch nicht geladen.", true); return; }
          try { download(base + ".png", await mapPng(cy, !!src.legend), "image/png"); }
          catch (e) { toast("Bild konnte nicht erzeugt werden: " + (e.message || e), true); }
        }
        else if (kind === "xlsx") download(base + ".xlsx", toXlsx([["Knoten", nodeRows], ["Verbindungen", edgeRows]]), MIME.xlsx);
        else download(base + (kind === "nodes" ? "_knoten" : "_verbindungen") + ".csv", toCsv(kind === "nodes" ? nodeRows : edgeRows), MIME.csv);
        exportMenu.open = false;
      } }, label))));
  actions.append(exportMenu, status);
  // Handy (UX-Review K2): Layout, Symbolstil, Brain und Herunterladen hinter einem Knopf „Werkzeuge“, die Karte beginnt früher
  if (matchMedia("(max-width:600px)").matches) {
    const more = h("details", { class: "map-more", style: "flex:1 1 100%" }, h("summary", { class: "btn" }, "Werkzeuge"),
      h("div", { class: "row", style: "margin-top:8px" }, relayoutBtn, ...presetBtns, symLabel, ...(reloadBtn ? [reloadBtn] : []), exportMenu));
    actions.insertBefore(more, status);
  }

  const onTheme = () => { if (cy) cy.style(cyStyle()); drawChips(); };
  themeListeners.add(onTheme);
  let unwatch = null, alive = true;
  onCleanup(() => { alive = false; themeListeners.delete(onTheme); if (unwatch) unwatch(); if (cy) cy.destroy(); clearTimeout(posTimer); flushPositions(); });
  onCleanup(onHide(() => { clearTimeout(posTimer); flushPositions(); }));   // verschobene Knoten nicht verlieren, wenn der Tab zugeht

  // ---------- Positionen (A2) ----------
  const posQueue = new Map(); let posTimer = null;
  function queuePos(list) {
    for (const [id, x, y] of list) { posQueue.set(id, [id, Math.round(x), Math.round(y)]); positions[id] = [Math.round(x), Math.round(y)]; }
    clearTimeout(posTimer); posTimer = setTimeout(flushPositions, 700);
  }
  function flushPositions() {
    if (!posQueue.size) return;
    const list = [...posQueue.values()]; posQueue.clear();
    src.savePositions(list).catch(e => toast("Positionen nicht gespeichert: " + (e.message || e), true));
  }
  const allPositions = () => cy.nodes().map(n => [n.id(), n.position("x"), n.position("y")]);

  // ---------- Daten ----------
  async function refresh() {
    try {
      const r = await src.load();
      if (!alive) return;
      nodes = r.nodes; edges = r.edges; positions = { ...(r.positions || {}) };
      for (const [id, x, y] of posQueue.values()) positions[id] = [x, y]; // noch nicht gespeicherte Züge behalten
      sync();
    } catch (e) {
      if (!alive) return;
      const msg = (e && e.message) || String(e);
      if (cy) toast(msg, true); else canvas.replaceChildren(h("div", { class: "state" }, msg));
    }
  }

  function elementsFor() {
    const out = [];
    for (const [id, n] of nodes) out.push({ group: "nodes", data: { id, label: (PEND[n.pending] || "") + (n.label || "?"), type: normType(n.type), sect: normSect(n.sect), pc: !!n.pc, dead: !!n.dead, pend: n.pending || "" }, position: pos(id) });
    for (const [id, e] of edges) if (nodes.has(e.from) && nodes.has(e.to)) out.push({ group: "edges", data: { id, source: e.from, target: e.to, label: (e.label ? (PEND[e.pending] || "") : "") + (e.label || ""), dir: e.direction || "directed", pend: e.pending || "" } });
    return out;
  }
  function pos(id) { const p = positions[id]; return p ? { x: p[0], y: p[1] } : undefined; }

  function sync() {
    if (typeof cytoscape === "undefined") { canvas.replaceChildren(h("div", { class: "state" }, "Die Karten-Bibliothek konnte nicht geladen werden. Seite neu laden.")); return; }
    if (!nodes.size) {
      if (cy) { cy.destroy(); cy = null; }
      canvas.replaceChildren(h("div", { class: "state" }, src.editable ? "Die Karte ist leer. Oben auf „Bearbeitung“ umschalten und „Person/Ort hinzufügen“ wählen." : "Keine Einträge gefunden."));
      drawChips(); drawPanel(); status.textContent = ""; return;
    }
    if (!cy) {
      canvas.replaceChildren();
      // A1: Zoomgeschwindigkeit (v1 hatte 0.25 = viermal langsamer; seit 1.24.1 doppelt so schnell wie der Cytoscape-Standard)
      // layout "preset": sonst legt Cytoscape nach dem Start ein Raster über die gespeicherten Positionen
      cy = cytoscape({ container: canvas, elements: elementsFor(), style: cyStyle(), layout: { name: "preset" }, minZoom: .1, maxZoom: 3, wheelSensitivity: 2 });
      paintMode();
      const placed = cy.nodes().filter(n => !!positions[n.id()]).length;
      if (placed < cy.nodes().length * 0.6) relayout(false, true);      // Erstanordnung wird gespeichert
      else { const fresh = placeMissing(); cy.fit(undefined, 30); capZoom(); if (fresh.length) queuePos(fresh); }
      cy.on("tap", "node", ev => { if (linkOn && mode === "edit") { linkTap(ev.target.id()); return; } sel = { kind: "node", id: ev.target.id() }; editing = null; resultsOn = false; highlight(); drawPanel(); });
      cy.on("tap", "edge", ev => { sel = { kind: "edge", id: ev.target.id() }; editing = null; resultsOn = false; highlight(); drawPanel(); });
      cy.on("tap", ev => { if (ev.target === cy) { sel = null; resultsOn = false; highlight(); drawPanel(); } });
      cy.on("dragfree", "node", ev => { const n = ev.target; queuePos([[n.id(), n.position("x"), n.position("y")]]); });
    } else {
      const els = elementsFor();
      const want = new Set(els.map(e => e.data.id));
      cy.elements().forEach(el => { if (!want.has(el.id())) el.remove(); });
      const fresh = [];
      for (const el of els) {
        const ex = cy.getElementById(el.data.id);
        if (ex.empty()) {
          const added = cy.add(el);
          if (el.group === "nodes" && !el.position) { const c = cy.extent(); added.position({ x: (c.x1 + c.x2) / 2 + Math.random() * 60 - 30, y: (c.y1 + c.y2) / 2 + Math.random() * 60 - 30 }); fresh.push([added.id(), added.position("x"), added.position("y")]); }
        } else if (el.group === "edges" && (ex.data("source") !== el.data.source || ex.data("target") !== el.data.target)) { ex.remove(); cy.add(el); }
        else {
          const { id: _i, source: _s, target: _t, ...rest } = el.data; ex.data(rest);
          if (el.group === "nodes" && el.position && !ex.grabbed()) { const p = ex.position(); if (Math.abs(p.x - el.position.x) > 1 || Math.abs(p.y - el.position.y) > 1) ex.position(el.position); }
        }
      }
      if (fresh.length) queuePos(fresh);
    }
    if (sel && cy.getElementById(sel.id).empty()) sel = null;
    applyFilter(); highlight(); drawChips(); drawPanel();
    status.dataset.base = (src.statusText ? src.statusText() + " · " : "") + nodes.size + " Knoten · " + edges.size + " Verbindungen";
    if (!linkOn) status.textContent = status.dataset.base;
  }
  function placeMissing() {
    const c = cy.extent(), out = [];
    cy.nodes().forEach(n => { if (!positions[n.id()]) { n.position({ x: c.x1 + Math.random() * (c.x2 - c.x1), y: c.y1 + Math.random() * (c.y2 - c.y1) }); out.push([n.id(), n.position("x"), n.position("y")]); } });
    return out;
  }
  function relayout(animate, persist) {
    if (!cy) return;
    const l = cy.layout({ name: "cose", animate: !!animate && !matchMedia("(prefers-reduced-motion: reduce)").matches, randomize: true, nodeRepulsion: () => 9000, idealEdgeLength: () => 95, gravity: .6, numIter: 1200, fit: true, padding: 30 });
    l.one("layoutstop", () => { capZoom(); if (persist) queuePos(allPositions()); });
    l.run();
  }
  // Feste Anordnung anwenden: p.positions = { Anzeigename: [x, y] }. Knoten ohne Eintrag (neu oder umbenannt) kommen in freie Nähe
  // ihrer platzierten Nachbarn, ohne Nachbarn in eine Reihe unter die Karte. Alles wird dauerhaft gespeichert.
  function applyPreset(p) {
    if (!cy) return;
    const idByLabel = new Map(); for (const [id, d] of nodes) if (!idByLabel.has(d.label)) idByLabel.set(d.label, id);
    const placed = new Set(), out = [];
    for (const [label, [x, y]] of Object.entries(p.positions)) {
      const id = idByLabel.get(label), n = id && cy.getElementById(id);
      if (!n || n.empty()) continue;
      n.position({ x, y }); placed.add(id); out.push([id, x, y]);
    }
    const free = (x, y) => cy.nodes().every(o => !placed.has(o.id()) || Math.abs(o.position("x") - x) >= 190 || Math.abs(o.position("y") - y) >= 110);
    const rest = cy.nodes().filter(n => !placed.has(n.id()));
    let row = 0; const bb = placed.size ? cy.nodes().filter(n => placed.has(n.id())).boundingBox({ includeLabels: false }) : { x1: 0, y2: 0 };
    rest.forEach(n => {
      const nb = n.neighborhood("node").filter(o => placed.has(o.id()));
      let spot = null;
      if (nb.length) {
        const cx = nb.reduce((s, o) => s + o.position("x"), 0) / nb.length, cyy = nb.reduce((s, o) => s + o.position("y"), 0) / nb.length;
        for (let r = 0; r < 12 && !spot; r++) for (let k = 0; k < 12 && !spot; k++) { const a = k * Math.PI / 6, x = cx + Math.cos(a) * (200 + r * 80), y = cyy + Math.sin(a) * (200 + r * 80); if (free(x, y)) spot = { x, y }; }
      }
      if (!spot) spot = { x: bb.x1 + (row++) * 230, y: bb.y2 + 360 };
      n.position(spot); placed.add(n.id()); out.push([n.id(), spot.x, spot.y]);
    });
    cy.fit(undefined, 30); capZoom(); queuePos(out);
    toast("„" + p.label + "“ angewendet" + (rest.length ? " (" + rest.length + " Knoten ohne Eintrag neben ihre Nachbarn gesetzt)." : "."));
  }
  // Bei wenigen Knoten nicht maximal hineinzoomen
  function capZoom() { if (cy && cy.zoom() > 1.2) { cy.zoom(1.2); cy.center(); } }
  function applyFilter() { if (!cy) return; cy.nodes().forEach(n => { const d = nodes.get(n.id()); const hide = hidden.has(normType(d.type)) || (d.cat && hiddenCat.has(d.cat)); n.toggleClass("hide", !!hide); }); }
  function highlight() {
    if (!cy) return; cy.elements().removeClass("faded hl");
    if (!sel) return; const el = cy.getElementById(sel.id); if (el.empty()) return;
    const keep = sel.kind === "node" ? el.closedNeighborhood() : el.union(el.connectedNodes());
    cy.elements().not(keep).addClass("faded"); keep.edges().addClass("hl"); if (sel.kind === "edge") el.addClass("hl");
  }
  function drawChips() {
    const types = [...new Set([...nodes.values()].map(n => normType(n.type)))].sort((a, b) => a.localeCompare(b, "de"));
    const cats = [...new Set([...nodes.values()].map(n => n.cat).filter(Boolean))];
    drawNodeList();
    chips.replaceChildren(
      ...types.map(t => h("button", { type: "button", class: "chip", "aria-pressed": String(!hidden.has(t)), onclick: () => { hidden.has(t) ? hidden.delete(t) : hidden.add(t); applyFilter(); drawChips(); } }, glyphIcon(glyphKey(t)), t || "ohne Typ")),
      ...cats.map(c => h("button", { type: "button", class: "chip", "aria-pressed": String(!hiddenCat.has(c)), onclick: () => { hiddenCat.has(c) ? hiddenCat.delete(c) : hiddenCat.add(c); applyFilter(); drawChips(); } }, c)));
  }
  // Suche: zeigt alle Treffer als Liste im Detailfeld. Mehrere Treffer = zugeklappt, genau ein Treffer = aufgeklappt.
  let resultsOn = false;
  const searchIds = () => { const q = search.value.trim().toLowerCase(); return q ? [...nodes].filter(([, n]) => (n.label || "").toLowerCase().includes(q) || (n.alt || "").toLowerCase().includes(q)).map(([id]) => id) : []; };
  function applySearch() {
    resultsOn = !!search.value.trim();
    if (!cy) { drawPanel(); return; }
    const ids = searchIds();
    cy.$(":selected").unselect();
    if (!resultsOn) { sel = null; highlight(); drawPanel(); return; }
    if (ids.length === 1) {
      sel = { kind: "node", id: ids[0] }; highlight(); drawPanel();
      const n = cy.getElementById(ids[0]); if (!n.empty()) { n.select(); cy.animate({ center: { eles: n }, zoom: Math.max(cy.zoom(), 1.1) }, { duration: 250 }); }
      return;
    }
    sel = null; cy.elements().removeClass("faded hl");
    if (ids.length) {
      const hit = cy.nodes().filter(n => ids.includes(n.id()));
      cy.elements().addClass("faded"); hit.removeClass("faded"); hit.select();
      cy.animate({ fit: { eles: hit, padding: 80 } }, { duration: 250, complete: capZoom });
    }
    drawPanel();
  }
  function selectNode(id) { if (!cy) return; const n = cy.getElementById(id); if (n.empty()) return; sel = { kind: "node", id }; resultsOn = false; highlight(); drawPanel(); n.select(); cy.animate({ center: { eles: n }, zoom: Math.max(cy.zoom(), 1) }, { duration: 250 }); }
  function focusNode(id) { if (!cy) return; const n = cy.getElementById(id); if (!n.empty()) cy.animate({ center: { eles: n }, zoom: Math.max(cy.zoom(), 1) }, { duration: 250 }); }
  search.addEventListener("input", applySearch);
  search.addEventListener("keydown", e => { if (e.key === "Enter") applySearch(); }); // Enter: Ansicht erneut auf die Treffer einpassen

  const nodeLabel = id => { const n = nodes.get(id); return n ? n.label : "?"; };
  const afterWrite = async () => { editing = null; await refresh(); };

  // Inhalt eines Knotens: für die Einzelansicht (mit Titel) und für die Trefferliste (Titel steht in der Kopfzeile des Eintrags)
  function nodeBody(id, n, withTitle) {
    const conn = [...edges.values()].filter(e => e.from === id || e.to === id);
    const out = [withTitle ? h("div", {}, h("span", { class: "eyebrow" }, normType(n.type) || "ohne Typ"), h("h3", {}, n.label)) : h("span", { class: "eyebrow" }, normType(n.type) || "ohne Typ")];
    if (n.pending) out.push(h("div", { class: "notice", "data-pending": n.pending }, PEND_TEXT[n.pending]));
    const rows = src.metaRows ? src.metaRows(n) : []; if (n.tags && n.tags.length) rows.push(["Tags", n.tags.join(", ")]);
    if (rows.length) out.push(h("dl", { class: "kv" }, ...rows.flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])));
    if (n.description) out.push(h("div", { class: "pre", style: "font-size:.94rem" }, n.description));
    if (conn.length) out.push(h("div", {}, h("h4", { class: "eyebrow", style: "margin:0 0 6px" }, "Verbindungen (" + conn.length + ")"), h("div", { class: "conn" }, ...conn.map(e => {
      const other = e.from === id ? e.to : e.from;
      const arrow = e.direction === "undirected" ? "—" : (e.direction === "mutual" ? "↔" : (e.from === id ? "→" : "←"));
      return h("div", { class: "c" }, arrow + " ", h("button", { class: "linkbtn", type: "button", onclick: () => { resultsOn = false; sel = { kind: "node", id: other }; highlight(); drawPanel(); } }, nodeLabel(other)), e.label ? h("div", { class: "muted" }, e.label) : null, e.description ? h("div", { class: "pre muted", style: "font-size:.88rem;margin-top:2px" }, e.description) : null);
    }))));
    const btns = h("div", { class: "row" });
    if (src.editable && mode === "edit") btns.append(
      !src.canEditNode || src.canEditNode(n) ? h("button", { class: "btn small", type: "button", onclick: () => { editing = { kind: "node", data: { id, ...n } }; drawPanel(); } }, "Bearbeiten") : null,
      !src.canDeleteNode || src.canDeleteNode(n) ? confirmBtn(src.deleteLabel || "Löschen", async () => { await src.deleteNode(id); sel = null; await afterWrite(); })
        : h("span", { class: "muted", style: "font-size:.86rem", "data-nodelete": "1" }, src.noDeleteText || "Spielercharaktere löscht nur der Storyteller."));
    if (src.nodeExtras) btns.append(...src.nodeExtras(n, id, nodes, { edit: !!src.editable && mode === "edit" }));
    out.push(btns);
    return out;
  }
  // Trefferliste der Suche: mehrere Treffer zugeklappt, genau ein Treffer aufgeklappt
  function resultsView() {
    const ids = searchIds();
    const box = h("div", { class: "stack" }, h("span", { class: "eyebrow", role: "status" }, ids.length ? ids.length + " Treffer" : "Keine Treffer"));
    for (const id of ids) {
      const n = nodes.get(id);
      const det = h("details", { class: "panel hit", open: ids.length === 1 ? true : null },
        h("summary", { style: "cursor:pointer" }, h("strong", {}, n.label || "?"), " ", h("span", { class: "muted" }, normType(n.type) || "ohne Typ")),
        h("div", { class: "stack", style: "margin-top:8px" }, ...nodeBody(id, n, false)));
      det.addEventListener("toggle", () => { if (det.open) focusNode(id); });
      box.append(det);
    }
    return box;
  }

  function drawNodeList() {
    const list = [...nodes].sort((a, b) => String(a[1].label || "").localeCompare(String(b[1].label || ""), "de"));
    nodeList.replaceChildren(h("summary", { style: "cursor:pointer" }, "Alle Knoten als Liste (" + list.length + ")"),
      h("div", { class: "list", style: "margin-top:8px;max-height:320px;overflow:auto" }, ...list.map(([id, n]) => h("button", { type: "button", "data-node": id, onclick: () => selectNode(id) }, h("span", {}, n.label || "?"), h("span", { class: "muted" }, normType(n.type) || "ohne Typ")))));
  }
  // Am Handy (einspaltig) erscheint das Detailfeld als Einblendung am unteren Rand über der Karte, mit "Schließen"
  const closeSheet = () => { sel = null; editing = null; resultsOn = false; if (cy) cy.elements().unselect(); highlight(); drawPanel(); };
  // Blatt am Handy minimieren: am Griff nach unten wischen (oder tippen) klappt es auf einen schmalen Streifen, nach oben wischen holt es zurück.
  // Auswahl und Hervorhebung auf der Karte bleiben dabei erhalten; eine neue Auswahl öffnet das Blatt wieder ganz.
  let sheetMin = false, sheetKey = "";
  function setSheetMin(on) { sheetMin = on; panel.classList.toggle("sheet-min", on); panel.querySelector(".sheet-grip")?.setAttribute("aria-expanded", String(!on)); if (!on) panel.scrollTop = 0; }
  function sheetGrip() {
    let y0 = null, moved = false;
    const g = h("button", { class: "sheet-grip", type: "button", "aria-label": "Eintrag minimieren oder wieder öffnen", "aria-expanded": String(!sheetMin) }, h("span", { class: "grip-bar" }));
    g.addEventListener("pointerdown", e => { y0 = e.clientY; moved = false; try { g.setPointerCapture(e.pointerId); } catch (_) {} });
    g.addEventListener("pointermove", e => { if (y0 == null) return; const dy = e.clientY - y0; if (Math.abs(dy) > 24) { moved = true; setSheetMin(dy > 0); y0 = e.clientY; } });
    const end = () => { y0 = null; };
    g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
    g.addEventListener("click", () => { if (moved) { moved = false; return; } setSheetMin(!sheetMin); });
    return g;
  }
  function drawPanel() {
    panel.replaceChildren();
    const open = !!(editing || sel || (resultsOn && search.value.trim()));
    const key = open ? JSON.stringify([sel, editing && editing.kind, resultsOn]) : "";
    if (key !== sheetKey) { sheetKey = key; sheetMin = false; }
    panel.classList.toggle("sheet-open", open); panel.classList.toggle("sheet-min", open && sheetMin);
    if (open) panel.append(sheetGrip());
    if (open) panel.append(h("button", { class: "btn small sheet-close", type: "button", onclick: closeSheet }, "Schließen"));
    if (editing) { panel.append(editing.kind === "node" ? nodeForm(editing.data) : edgeForm(editing.data)); return; }
    if (resultsOn && search.value.trim()) { panel.append(resultsView()); return; }
    if (!sel) { panel.append(h("div", { class: "panel" }, h("p", { class: "muted expl" }, "Knoten oder Verbindung antippen, um Details zu sehen. Die Suche zeigt alle Treffer als Liste."))); return; }
    if (sel.kind === "node") {
      const n = nodes.get(sel.id); if (!n) return;
      panel.append(h("div", { class: "panel stack" }, ...nodeBody(sel.id, n, true)));
    } else {
      const e = edges.get(sel.id); if (!e) return;
      const id = sel.id;
      const p = h("div", { class: "panel stack" }, h("span", { class: "eyebrow" }, "Verbindung"), h("h3", {}, nodeLabel(e.from) + (e.direction === "undirected" ? " — " : e.direction === "mutual" ? " ↔ " : " → ") + nodeLabel(e.to)));
      if (e.pending) p.append(h("div", { class: "notice", "data-pending": e.pending }, PEND_TEXT[e.pending]));
      if (e.label) p.append(h("p", {}, e.label));
      if (e.description) p.append(h("div", { class: "pre muted" }, e.description));
      const btns = h("div", { class: "row" });
      if (src.editable && mode === "edit") btns.append(
        h("button", { class: "btn small", type: "button", onclick: () => { editing = { kind: "edge", data: { id, ...e } }; drawPanel(); } }, "Bearbeiten"),
        confirmBtn(src.deleteLabel || "Löschen", async () => { await src.deleteEdge(id); sel = null; await afterWrite(); }));
      if (src.edgeExtras) btns.append(...src.edgeExtras(e, id, nodes));
      p.append(btns); panel.append(p);
    }
  }
  function nodeForm(d) {
    d = d || {};
    const cur = normType(d.type);
    const types = (src.types ? [...src.types, cur] : ["Kindred", "Ghoul", "Sterblicher", "Ort", "Organisation", ...[...nodes.values()].map(n => normType(n.type)), cur]).filter((v, i, a) => v && a.indexOf(v) === i);
    const label = h("input", { type: "text", id: "nf-label", value: d.label || ""});
    // Sekte (nur Karten mit src.sects): bestimmt die Form des Knotens, die Vorschau wechselt sofort
    const sect = src.sects ? h("select", { id: "nf-sect" }, h("option", { value: "" }, "— keine —"), ...SEKTEN.map(x => h("option", { value: x, selected: x === d.sect ? true : null }, x))) : null;
    // Vorschau: Farbe (Sekte) und Symbol (Typ) wechseln sofort, „Abbrechen“ stellt den gespeicherten Stand wieder her
    const nodeEl = () => { const el = cy && d.id && cy.getElementById(d.id); return el && !el.empty() ? el : null; };
    if (sect) sect.addEventListener("change", () => { const el = nodeEl(); if (el) el.data("sect", normSect(sect.value)); });
    const type = h("select", { id: "nf-type" }, h("option", { value: "" }, "— ohne Typ —"), ...types.map(t => h("option", { value: t, selected: t === cur ? true : null }, t)), src.types ? null : h("option", { value: "__new__" }, "＋ Neuer Typ …"));
    const newType = h("input", { type: "text", id: "nf-type-new", placeholder: "Neuen Typ eingeben", hidden: true, "aria-label": "Neuer Typ" });
    type.addEventListener("change", () => { const el = nodeEl(); if (el && type.value !== "__new__") el.data("type", normType(type.value)); newType.hidden = type.value !== "__new__"; if (!newType.hidden) newType.focus(); });
    const tags = h("input", { type: "text", id: "nf-tags", value: (d.tags || []).join(", "), placeholder: "durch Komma getrennt" }), desc = h("textarea", { id: "nf-desc" }, d.description || "");
    // Zusatzfelder der Quelle (ST-Karte: Status, Kategorie, Clan, Rang, Fraktion, Map-Label)
    const extras = (src.nodeFields || []).map(f => {
      const val = f.get(d) || "", id = "nf-x-" + f.key.replace(/\W+/g, "_");
      const el = f.options ? h("select", { id }, h("option", { value: "" }, "— keine —"), ...[...f.options, val].filter((v, i, a) => v && a.indexOf(v) === i).map(o => h("option", { value: o, selected: o === val ? true : null }, o))) : h("input", { type: "text", id, value: val });
      return { f, id, el };
    });
    return h("div", { class: "panel stack" }, h("h3", {}, d.id ? "Knoten bearbeiten" : "Neuer Knoten"), src.formNote ? h("div", { class: "notice" }, src.formNote) : null,
      h("div", { class: "field" }, h("label", { for: "nf-label" }, "Name"), label),
      h("div", { class: "field" }, h("label", { for: "nf-type" }, "Typ"), type, newType),
      sect ? h("div", { class: "field" }, h("label", { for: "nf-sect" }, "Sekte"), sect) : null,
      h("div", { class: "field" }, h("label", { for: "nf-tags" }, "Tags"), tags),
      ...extras.map(x => h("div", { class: "field" }, h("label", { for: x.id }, x.f.label), x.el)),
      h("div", { class: "field" }, h("label", { for: "nf-desc" }, src.descLabel || "Was wir wissen"), desc),
      h("div", { class: "row" },
        h("button", { class: "btn primary", type: "button", onclick: async () => {
          if (!label.value.trim()) { toast("Bitte einen Namen eintragen.", true); return; }
          const typeVal = type.value === "__new__" ? newType.value.trim() : type.value;
          if (type.value === "__new__" && !typeVal) { toast("Bitte einen neuen Typ eintragen.", true); return; }
          const body = { label: label.value.trim(), type: normType(typeVal), tags: splitTags(tags.value), description: desc.value, sect: sect ? sect.value : undefined };
          if (extras.length) body.extra = Object.fromEntries(extras.map(x => [x.f.key, x.el.value.trim()]));
          if (d.id) await src.updateNode(d.id, body); else { const id = await src.addNode(body); if (id) sel = { kind: "node", id }; }
          await afterWrite();
        } }, "Speichern"),
        h("button", { class: "btn", type: "button", onclick: () => { const el = nodeEl(), o = nodes.get(d.id); if (el && o) { el.data("sect", normSect(o.sect)); el.data("type", normType(o.type)); } editing = null; drawPanel(); } }, "Abbrechen")));
  }
  function edgeForm(d) {
    d = d || {};
    const opts = [...nodes].sort((a, b) => (a[1].label || "").localeCompare(b[1].label || "", "de"));
    const mk = (id, val) => h("select", { id }, h("option", { value: "" }, "— wählen —"), ...opts.map(([nid, n]) => h("option", { value: nid, selected: nid === val ? true : null }, n.label)));
    const from = mk("ef-from", d.from || (sel && sel.kind === "node" ? sel.id : "")), to = mk("ef-to", d.to);
    const label = h("input", { type: "text", id: "ef-label", value: d.label || "", placeholder: "z. B. Erzeuger von, schuldet einen Boon" });
    const dir = h("select", { id: "ef-dir" }, ...[["directed", "gerichtet (→)"], ["mutual", "wechselseitig (↔)"], ["undirected", "ungerichtet (—)"]].map(([v, l]) => h("option", { value: v, selected: (d.direction || "directed") === v ? true : null }, l)));
    const desc = h("textarea", { id: "ef-desc", style: "min-height:70px" }, d.description || "");
    return h("div", { class: "panel stack" }, h("h3", {}, d.id ? "Verbindung bearbeiten" : "Neue Verbindung"), src.formNote ? h("div", { class: "notice" }, src.formNote) : null,
      h("div", { class: "field" }, h("label", { for: "ef-from" }, "Von"), from), h("div", { class: "field" }, h("label", { for: "ef-to" }, "Nach"), to),
      h("div", { class: "field" }, h("label", { for: "ef-label" }, "Beschriftung"), label), h("div", { class: "field" }, h("label", { for: "ef-dir" }, "Richtung"), dir),
      h("div", { class: "field" }, h("label", { for: "ef-desc" }, "Details"), desc),
      h("div", { class: "row" },
        h("button", { class: "btn primary", type: "button", onclick: async () => {
          if (!from.value || !to.value || from.value === to.value) { toast("Bitte zwei verschiedene Knoten wählen.", true); return; }
          const body = { from: from.value, to: to.value, label: label.value.trim(), direction: dir.value, description: desc.value };
          if (d.id) await src.updateEdge(d.id, body); else await src.addEdge(body);
          await afterWrite();
        } }, "Speichern"),
        h("button", { class: "btn", type: "button", onclick: () => { editing = null; drawPanel(); } }, "Abbrechen")));
  }

  // Start: Daten UND Positionen zuerst laden, dann zeichnen (A2: kein Race wie in v1)
  refresh().then(() => {
    if (alive && src.watch) unwatch = src.watch(() => { if (!editing) refresh(); });
    if (alive && src.focus) selectNode(src.focus);
  });
  return { refresh };
}
