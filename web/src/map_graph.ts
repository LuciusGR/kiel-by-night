// Kiel by Night · Zeichenfläche der Karten: hält das Cytoscape-Diagramm auf dem Stand der Daten und kennt alle Bewegungen (Anordnen, Zoomen, Hervorheben).
// Die Ansicht drumherum (Werkzeuge, Filter, Detailfeld) steht in views/map.tsx.
import cytoscape from "cytoscape";
import { cyStyle, normSect, normType } from "./map_look.ts";
import type { Graph, MapNode } from "./types.ts";

export type Positions = Record<string, [number, number]>;
export type Placed = [id: string, x: number, y: number];
export type Selection = { kind: "node" | "edge"; id: string };
export interface GraphEvents { onPick: (sel: Selection | null) => void; onMoved: (list: Placed[]) => void }
export type MapGraph = ReturnType<typeof createGraph>;

export const drawnEdge = (g: Graph, id: string): boolean => { const e = g.edges.get(id); return !!e && g.nodes.has(e.from) && g.nodes.has(e.to); };

function elementsFor({ nodes, edges }: Graph, positions: Positions): cytoscape.ElementDefinition[] {
  const out: cytoscape.ElementDefinition[] = [];
  for (const [id, n] of nodes) { const p = positions[id]; out.push({ group: "nodes", data: { id, label: n.label || "?", type: normType(n.type), sect: normSect(n.sect), pc: !!n.pc, dead: !!n.dead }, position: p ? { x: p[0], y: p[1] } : undefined }); }
  for (const [id, e] of edges) if (nodes.has(e.from) && nodes.has(e.to)) out.push({ group: "edges", data: { id, source: e.from, target: e.to, label: e.label || "", dir: e.direction || "directed" } });
  return out;
}

export function createGraph(container: HTMLElement, first: Graph, positions: Positions, { onPick, onMoved }: GraphEvents) {
  // layout "preset": sonst legt Cytoscape nach dem Start ein Raster über die gespeicherten Positionen. wheelSensitivity 2: doppelt so schnell wie der Standard
  const cy = cytoscape({ container, elements: elementsFor(first, positions), style: cyStyle(), layout: { name: "preset" }, minZoom: .1, maxZoom: 3, wheelSensitivity: 2 });
  const at = (n: cytoscape.NodeSingular): Placed => [n.id(), n.position("x"), n.position("y")];
  const all = () => cy.nodes().map(n => at(n));
  // Bei wenigen Knoten nicht maximal hineinzoomen
  const capZoom = () => { if (cy.zoom() > 1.2) { cy.zoom(1.2); cy.center(); } };
  const fit = () => { cy.fit(undefined, 30); capZoom(); };

  // Knoten ohne gespeicherte Position irgendwo in den sichtbaren Ausschnitt setzen
  function placeMissing() {
    const c = cy.extent(), out: Placed[] = [];
    cy.nodes().forEach(n => { if (!positions[n.id()]) { n.position({ x: c.x1 + Math.random() * (c.x2 - c.x1), y: c.y1 + Math.random() * (c.y2 - c.y1) }); out.push(at(n)); } });
    return out;
  }
  let running: { stop(): unknown } | null = null;   // laufende Anordnung: beim Abbau anhalten, sonst feuert sie in die zerstörte Karte
  function relayout(animate: boolean) {
    if (cy.destroyed()) return;
    running?.stop();
    const l = cy.layout({ name: "cose", animate: animate && !matchMedia("(prefers-reduced-motion: reduce)").matches, randomize: true, nodeRepulsion: () => 9000, idealEdgeLength: () => 95, gravity: .6, numIter: 1200, fit: true, padding: 30 });
    running = l;
    l.one("layoutstop", () => { if (running === l) running = null; if (cy.destroyed()) return; capZoom(); onMoved(all()); });
    l.run();
  }
  // Feste Anordnung nach Anzeigenamen. Knoten ohne Eintrag (neu oder umbenannt) kommen in freie Nähe ihrer platzierten Nachbarn,
  // ohne Nachbarn in eine Reihe unter die Karte. Alles wird dauerhaft gespeichert. Liefert die Zahl der Knoten ohne Eintrag.
  function applyPreset(preset: Positions, nodes: Map<string, MapNode>): number {
    const idByLabel = new Map<string, string>(); for (const [id, d] of nodes) if (!idByLabel.has(d.label)) idByLabel.set(d.label, id);
    const placed = new Set<string>(), out: Placed[] = [];
    for (const [label, [x, y]] of Object.entries(preset)) {
      const id = idByLabel.get(label), n = id === undefined ? null : cy.getElementById(id);
      if (!id || !n || n.empty()) continue;
      n.position({ x, y }); placed.add(id); out.push([id, x, y]);
    }
    const free = (x: number, y: number) => cy.nodes().toArray().every(o => !placed.has(o.id()) || Math.abs(o.position("x") - x) >= 190 || Math.abs(o.position("y") - y) >= 110);
    const rest = cy.nodes().filter(n => !placed.has(n.id()));
    let row = 0; const bb = placed.size ? cy.nodes().filter(n => placed.has(n.id())).boundingBox({ includeLabels: false }) : { x1: 0, y2: 0 };
    rest.forEach(n => {
      const nb = n.neighborhood("node").filter(o => placed.has(o.id())).nodes();
      let spot: { x: number; y: number } | null = null;
      if (nb.length) {
        const cx = nb.reduce((s, o) => s + o.position("x"), 0) / nb.length, cyy = nb.reduce((s, o) => s + o.position("y"), 0) / nb.length;
        for (let r = 0; r < 12 && !spot; r++) for (let k = 0; k < 12 && !spot; k++) { const a = k * Math.PI / 6, x = cx + Math.cos(a) * (200 + r * 80), y = cyy + Math.sin(a) * (200 + r * 80); if (free(x, y)) spot = { x, y }; }
      }
      if (!spot) spot = { x: bb.x1 + (row++) * 230, y: bb.y2 + 360 };
      n.position(spot); placed.add(n.id()); out.push([n.id(), spot.x, spot.y]);
    });
    fit(); onMoved(out);
    return rest.length;
  }
  // Neuer Stand der Daten: nur ändern, was sich unterscheidet, damit Ausschnitt und Auswahl stehen bleiben
  function update(g: Graph, positions: Positions) {
    const els = elementsFor(g, positions), want = new Set(els.map(e => e.data.id)), fresh: Placed[] = [];
    cy.elements().forEach(el => { if (!want.has(el.id())) el.remove(); });
    for (const el of els) {
      const ex = cy.getElementById(el.data.id!);
      if (ex.empty()) {
        const added = cy.add(el);
        if (el.group === "nodes" && !el.position) { const c = cy.extent(); added.position({ x: (c.x1 + c.x2) / 2 + Math.random() * 60 - 30, y: (c.y1 + c.y2) / 2 + Math.random() * 60 - 30 }); fresh.push(at(added)); }
      } else if (el.group === "edges" && (ex.data("source") !== el.data.source || ex.data("target") !== el.data.target)) { ex.remove(); cy.add(el); }
      else {
        const { id: _id, source: _source, target: _target, ...rest } = el.data; ex.data(rest);
        if (el.group === "nodes" && el.position && !ex.grabbed()) { const p = ex.position(); if (Math.abs(p.x - el.position.x) > 1 || Math.abs(p.y - el.position.y) > 1) ex.position(el.position); }
      }
    }
    if (fresh.length) onMoved(fresh);
  }
  // Auswahl mit ihren Verbindungen hervorheben. Ohne Auswahl: Treffer der Suche; ohne beides bleibt alles gleich stark.
  function show(sel: Selection | null, hits: string[]) {
    const all = cy.elements(), picked = cy.collection().union(sel ? cy.getElementById(sel.id) : cy.collection());
    const chosen = sel ? picked : cy.nodes().filter(n => hits.includes(n.id()));
    all.removeClass("faded hl"); all.not(chosen).unselect(); chosen.select();
    if (!chosen.length) return;
    const keep = !sel ? chosen : sel.kind === "node" ? picked.closedNeighborhood() : picked.union(picked.connectedNodes());
    all.not(keep).addClass("faded"); if (sel) keep.edges().addClass("hl");
  }
  const focus = (id: string, minZoom = 1) => { const n = cy.getElementById(id); if (!n.empty()) cy.animate({ center: { eles: n }, zoom: Math.max(cy.zoom(), minZoom) }, { duration: 250 }); };
  // Ansicht auf Treffer der Suche einpassen; eine laufende Zoom-Animation endet, bevor die neue startet
  function focusHits(ids: string[]) {
    cy.stop();
    if (ids.length === 1) focus(ids[0], 1.1);
    else if (ids.length) cy.animate({ fit: { eles: cy.nodes().filter(n => ids.includes(n.id())), padding: 80 } }, { duration: 250, complete: capZoom });
  }

  cy.on("tap", "node", ev => onPick({ kind: "node", id: ev.target.id() }));
  cy.on("tap", "edge", ev => onPick({ kind: "edge", id: ev.target.id() }));
  cy.on("tap", ev => { if (ev.target === cy) onPick(null); });
  cy.on("dragfree", "node", ev => onMoved([at(ev.target)]));
  // Fehlen viele Positionen (neue Karte), wird einmal angeordnet und gespeichert, sonst nur das Fehlende gesetzt
  if (cy.nodes().filter(n => !!positions[n.id()]).length < cy.nodes().length * .6) relayout(false);
  else { const fresh = placeMissing(); fit(); if (fresh.length) onMoved(fresh); }

  return {
    cy, update, relayout, applyPreset, show, focus, focusHits,
    destroy: () => { if (cy.destroyed()) return; running?.stop(); running = null; cy.stop(true, false); cy.destroy(); },
    refit: () => { if (cy.destroyed()) return; cy.resize(); fit(); },
    restyle: () => { cy.style(cyStyle()); },
    movable: (on: boolean) => { cy.autoungrabify(!on); },
    // Filter: ausgeblendete Knoten
    hide: (hidden: (id: string) => boolean) => { cy.nodes().forEach(n => { n.toggleClass("hide", hidden(n.id())); }); },
    // Verbindungsmodus: Mauszeiger und Markierung des Ausgangsknotens
    linking: (on: boolean, from: string | null) => { cy.nodes().removeClass("link-src"); if (from) cy.getElementById(from).addClass("link-src"); container.style.cursor = on ? "crosshair" : ""; },
    // Vorschau im Formular: Typ und Sekte eines Knotens sofort zeigen
    preview: (id: string, data: { type?: string; sect?: string }) => { const n = cy.getElementById(id); if (!n.empty()) n.data(data); },
  };
}
