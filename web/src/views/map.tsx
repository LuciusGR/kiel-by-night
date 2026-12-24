// Kiel by Night · Kartenansicht (gemeinsam für Spielerkarte und ST-Karte): Werkzeuge, Filter, Suche, Detailfeld, Vollbild.
// Die Zeichenfläche selbst steht in ../map_graph.ts, das Aussehen in ../map_look.ts, die Formulare in mapforms.tsx.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { MIME, download, mapTables, stamp, toCsv, toXlsx } from "../export.ts";
import { STYLES, STYLE_IDS, frameClip, getStyleId, glyphMask, setStyleId } from "../glyphs.ts";
import { ask, onHide, themeListeners, toast } from "../lib.ts";
import { motionOk } from "../motion.ts";
import { createGraph, drawnEdge } from "../map_graph.ts";
import type { MapGraph, Placed, Positions, Selection } from "../map_graph.ts";
import { mapPng } from "../map_image.ts";
import { SEKTEN, fontReady, glyphKey, normSect, normType, sectColor, typeName } from "../map_look.ts";
import type { EdgeInput, NodeInput } from "../stmap_logic.ts";
import type { Graph, MapEdge, MapNode } from "../types.ts";
import { ConfirmButton, Fold, MoreIcon, MoreItem, MoreMenu, MoreSep, Toggle, useRedraw } from "../ui.tsx";
import { EdgeForm, NodeForm } from "./mapforms.tsx";

export interface NodeFieldDef { key: string; label: string; options?: string[]; get: (n: { raw?: unknown }) => string }
// Woher eine Karte ihre Daten bekommt und was sie zusätzlich kann. Schreibende Aufrufe melden Fehler selbst und werfen sie weiter.
export interface MapSource {
  exportName: string; focus: string | null;                          // focus: Knoten, der nach dem Laden gewählt wird
  load(): Promise<Graph & { positions: Positions }>;
  savePositions(list: Placed[]): Promise<void>;
  watch(onChange: () => void): () => void;                           // Änderungen anderer; liefert die Abmeldung
  addNode(b: NodeInput): Promise<string | undefined>; updateNode(id: string, b: NodeInput): Promise<unknown>; deleteNode(id: string): Promise<unknown>;
  addEdge(b: EdgeInput): Promise<unknown>; updateEdge(id: string, b: EdgeInput): Promise<unknown>; deleteEdge(id: string): Promise<unknown>;
  metaRows(n: MapNode): [string, string][];
  nodeExtras?(n: MapNode, id: string, editing: boolean): ComponentChildren; edgeExtras?(e: MapEdge, nodes: Graph["nodes"]): ComponentChildren;
  canEditNode?(n: MapNode): boolean; canDeleteNode?(n: MapNode): boolean; noDeleteText: string; deleteLabel?: string;
  freeLayout?: boolean;                                              // Knoten auch in der Ansicht verschiebbar (Positionen sind keine Inhalte)
  presetLayouts?: { label: string; title: string; positions: Positions }[];
  types?: string[]; nodeFields?: NodeFieldDef[]; descLabel?: string; // Formular: feste Typen, Zusatzfelder, Beschriftung
}
type Editing = { kind: "node"; id?: string; node?: MapNode } | { kind: "edge"; id?: string; edge: Partial<MapEdge> };

const Glyph = ({ type }: { type: string }) => <span class="glyph " aria-hidden="true" style={`-webkit-mask-image:${glyphMask(type)};mask-image:${glyphMask(type)}`} />;

// Legende und Filter in einem: Jeder Eintrag erklärt Symbol oder Farbe und ist zugleich der Schalter, ihn aus- oder einzublenden.
// Die Einträge entstehen aus den Knoten der Karte (nicht aus einer festen Liste); ein neuer Typ, eine neue Sekte oder Kategorie erscheint also sofort.
// Anfangs zu (auf jedem Gerät), damit die Karte früher beginnt. Im Vollbild liegt sie als eingeklapptes Feld über der Karte. Zu sieht man, wie viel ausgeblendet ist.
interface FilterKeys { types: string[]; sects: string[]; cats: string[] }
function filterKeys(nodes: Graph["nodes"]): FilterKeys {
  const list = [...nodes.values()], present = new Set(list.map(n => normSect(n.sect)));
  return { types: [...new Set(list.map(n => normType(n.type)))].sort((a, b) => a.localeCompare(b, "de")), sects: [...SEKTEN, ""].filter(k => present.has(k)), cats: [...new Set(list.flatMap(n => n.cat || []))] };
}
const keyList = (k: FilterKeys) => [...k.types.map(t => "t:" + t), ...k.sects.map(t => "s:" + t), ...k.cats.map(t => "c:" + t)];
function Legend({ float, keys, hidden, onToggle, onAll }: { float: boolean; keys: FilterKeys; hidden: ReadonlySet<string>; onToggle: (key: string) => void; onAll: () => void }) {
  const [open] = useState(false), off = keyList(keys).filter(k => hidden.has(k)).length;
  const chip = (key: string, label: ComponentChildren, name: string) => <button key={key} type="button" class="chip" title={name} aria-pressed={!hidden.has(key)} onClick={() => onToggle(key)}>{label}<span class="chip-label">{name}</span></button>;
  return <details class={"legend-fold" + (float ? " legend-float" : "")} open={open}><summary class="muted">Legende und Filter{off > 0 && <span class="badge" data-filter-active="1">{off + " ausgeblendet"}</span>}</summary>
    <div class="shape-legend" aria-label="Symbole und Farben, antippen blendet aus oder ein">
      <div class="lg-row"><strong>Art:</strong>{keys.types.map(t => chip("t:" + t, <Glyph type={glyphKey(t)} />, typeName(t)))}</div>
      {keys.sects.length > 0 && <div class="lg-row"><strong>Sekte:</strong>{keys.sects.map(t => chip("s:" + t, <span class="dot" style={`background:${sectColor(t)};clip-path:${frameClip()}`} />, t || "ohne Sekte"))}</div>}
      {keys.cats.length > 0 && <div class="lg-row"><strong>Kategorie:</strong>{keys.cats.map(c => chip("c:" + c, null, c))}</div>}
      {off > 0 && <div class="lg-row"><button class="btn small" type="button" data-filter-reset="1" onClick={onAll}>Alle zeigen</button></div>}
    </div></details>;
}

// Herunterladen als Bild (PNG), CSV (Knoten, Verbindungen) oder Excel (beides als zwei Blätter), z. B. zur Auswertung durch Claude
function ExportMenu({ graph, name, image, flat = false }: { graph: Graph | null; name: string; image: () => Promise<Blob> | null; flat?: boolean }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const save = async (kind: "png" | "xlsx" | "nodes" | "edges") => {
    const { nodeRows, edgeRows } = mapTables(graph?.nodes || new Map(), graph?.edges || new Map()), base = name + "_" + stamp();
    if (kind === "png") {
      const png = image(); if (!png) { toast("Die Karte ist noch nicht geladen.", true); return; }
      try { download(base + ".png", await png, "image/png"); } catch (e) { toast("Bild konnte nicht erzeugt werden: " + ((e as Error).message || e), true); }
    } else if (kind === "xlsx") download(base + ".xlsx", toXlsx([["Knoten", nodeRows], ["Verbindungen", edgeRows]]), MIME.xlsx);
    else download(base + (kind === "nodes" ? "_knoten" : "_verbindungen") + ".csv", toCsv(kind === "nodes" ? nodeRows : edgeRows), MIME.csv);
    if (menu.current) menu.current.open = false;
  };
  const buttons = ([["Bild (.png)", "png"], ["Excel (.xlsx)", "xlsx"], ["Knoten (.csv)", "nodes"], ["Verbindungen (.csv)", "edges"]] as const)
    .map(([label, kind]) => flat ? <MoreItem key={kind} icon="download" onClick={() => save(kind)}>{label}</MoreItem> : <button key={kind} class="btn small" type="button" onClick={() => save(kind)}>{label}</button>);
  if (flat) return <div class="more-group" role="group" aria-label="Herunterladen"><MoreSep /><span class="more-label">Herunterladen</span>{buttons}</div>;
  return <details class="export-menu" ref={menu}><summary class="btn" aria-label="Karte herunterladen">Herunterladen</summary>
    <div class="row" style="margin-top:6px">{buttons}</div></details>;
}

// Positionen: Verschobenes sammeln und kurz danach speichern; beim Verlassen und Schließen sofort
function usePositions(save: MapSource["savePositions"]) {
  const s = useRef({ at: {} as Positions, queue: new Map<string, Placed>(), timer: 0 }).current;
  const flush = () => {
    clearTimeout(s.timer); if (!s.queue.size) return;
    const list = [...s.queue.values()]; s.queue.clear();
    save(list).catch(e => toast("Positionen nicht gespeichert: " + ((e as Error).message || e), true));
  };
  useLayoutEffect(() => { const off = onHide(flush); return () => { off(); flush(); }; }, []);
  return {
    get at() { return s.at; }, flush,
    move(list: Placed[]) {
      for (const [id, x, y] of list) { const p: Placed = [id, Math.round(x), Math.round(y)]; s.queue.set(id, p); s.at[id] = [p[1], p[2]]; }
      clearTimeout(s.timer); s.timer = window.setTimeout(flush, 700);
    },
    // frisch geladen; noch nicht gespeicherte Züge behalten
    loaded(at: Positions) { s.at = { ...at }; for (const [id, x, y] of s.queue.values()) s.at[id] = [x, y]; },
  };
}

// Vollbild: Der Kartenbereich füllt das Fenster, dazu der Vollbildmodus des Browsers, wo er möglich ist (am iPhone nicht).
// Beenden: Knopf, Esc oder Browser-Vollbild verlassen.
function useFullscreen(): [boolean, (on: boolean) => void] {
  const [full, setFull] = useState(false);
  const flip = (on: boolean) => {
    setFull(on);
    try { if (on && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (_) {}
  };
  useLayoutEffect(() => {
    if (!full) return;
    let seen = !!document.fullscreenElement;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") flip(false); };
    const onChange = () => { if (seen && !document.fullscreenElement) setFull(false); seen = !!document.fullscreenElement; };
    document.addEventListener("keydown", onKey); document.addEventListener("fullscreenchange", onChange); document.body.classList.add("map-lock");
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("fullscreenchange", onChange); document.body.classList.remove("map-lock"); };
  }, [full]);
  useEffect(() => () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }, []);
  return [full, flip];
}

function Canvas({ start }: { start: (box: HTMLElement) => () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => start(box.current!), []);
  return <div class="map-canvas" ref={box} />;
}

// Detailfeld. Am Handy ist es ein Blatt am unteren Rand: auf der ganzen Kopfzeile (Griff und freie Fläche neben „Schließen“) nach unten wischen (oder tippen) klappt es auf einen schmalen Streifen,
// nach oben wischen holt es zurück. Auswahl und Hervorhebung bleiben dabei; eine neue Auswahl (anderer key) öffnet es wieder ganz.
let ghost: { node: HTMLElement; parent: HTMLElement } | null = null;
function Panel({ open, onClose, children }: { open: boolean; onClose: () => void; children: ComponentChildren }) {
  const panel = useRef<HTMLElement>(null), drag = useRef<{ y: number | null; moved: boolean }>({ y: null, moved: false }).current, [min, setMin] = useState(false);
  // Schließen: Der alte Panel-Knoten verschwindet sofort (neuer key), deshalb bleibt eine Kopie kurz stehen und fährt nach unten weg.
  // Wechselt nur die Auswahl, ist das neue Panel wieder offen und die Kopie wird verworfen.
  useLayoutEffect(() => {
    const g = ghost; ghost = null;
    if (g && !open && motionOk() && g.parent.isConnected) {
      const a = g.node.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(60%)", opacity: 0 }], { duration: 200, easing: "ease-in" });
      g.parent.append(g.node); a.onfinish = a.oncancel = () => g.node.remove();
    }
    const el = panel.current;
    return () => {
      if (!open || !el || !el.parentElement || !motionOk() || !matchMedia("(max-width:900px)").matches) return;
      const node = el.cloneNode(true) as HTMLElement; node.style.animation = "none"; node.style.pointerEvents = "none"; node.setAttribute("aria-hidden", "true"); node.removeAttribute("id");
      node.querySelectorAll("[id]").forEach(n => n.removeAttribute("id")); node.querySelectorAll("button,input,select,textarea,a").forEach(n => n.setAttribute("tabindex", "-1"));
      ghost = { node, parent: el.parentElement };
    };
  }, []);
  const from = useRef<number | null>(null);
  const size = (small: boolean) => {
    if (small === min) return;
    from.current = panel.current ? panel.current.offsetHeight : null;     // Höhe vor dem Wechsel, damit das Blatt von dort zur neuen Höhe fährt
    setMin(small); if (!small && panel.current) panel.current.scrollTop = 0;
  };
  useLayoutEffect(() => {
    const el = panel.current, h0 = from.current; from.current = null;
    if (!el || h0 == null || !motionOk() || !matchMedia("(max-width:900px)").matches) return;
    const h1 = el.offsetHeight; if (Math.abs(h1 - h0) < 2) return;
    el.style.overflow = "hidden";
    const a = el.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: 240, easing: "cubic-bezier(.2,.7,.2,1)" });
    if (!min) [...el.children].filter(k => !k.classList.contains("sheet-grip")).forEach(k => (k as HTMLElement).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" }));
    const done = () => { el.style.overflow = ""; }; a.onfinish = done; a.oncancel = done;
  }, [min]);
  const end = () => { drag.y = null; };
  return <aside class={"map-panel no-swipe" + (open ? " sheet-open" : "") + (open && min ? " sheet-min" : "")} ref={panel}>
    {open && <div class="sheet-grip"
      onPointerDown={e => { if ((e.target as Element).closest(".sheet-close")) return; drag.y = e.clientY; drag.moved = false; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {} }}
      onPointerMove={e => { if (drag.y == null) return; const dy = e.clientY - drag.y; if (Math.abs(dy) > 24) { drag.moved = true; size(dy > 0); drag.y = e.clientY; } }}
      onPointerUp={end} onPointerCancel={end} onClick={e => { if ((e.target as Element).closest(".sheet-close")) return; if (drag.moved) { drag.moved = false; return; } size(!min); }}>
      <button class="grip-btn" type="button" aria-label="Eintrag minimieren oder wieder öffnen" aria-expanded={!min}><span class="grip-bar" /></button>
      <button class="btn small sheet-close" type="button" onClick={onClose}>Schließen</button></div>}
    {children}
  </aside>;
}

export function MapView({ src }: { src: MapSource }) {
  const [graph, setGraph] = useState<Graph | null>(null), [problem, setProblem] = useState("");
  const [mode, setMode] = useState<"view" | "edit">("view"), [sel, setSel] = useState<Selection | null>(null), [editing, setEditing] = useState<{ form: Editing; key: number } | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set()), [query, setQuery] = useState("");          // query: angewendete Suche, solange die Trefferliste offen ist
  const [link, setLink] = useState<{ from: string | null; paused?: boolean } | null>(null);                                          // Verbindungsmodus: zwei Knoten nacheinander antippen
  const [full, setFull] = useFullscreen(), [symbols, setSymbols] = useState(getStyleId);
  const redraw = useRedraw(), pos = usePositions(src.savePositions), map = useRef<MapGraph | null>(null), alive = useRef(true), search = useRef<HTMLInputElement>(null), typing = useRef(0), forms = useRef(0);
  const edit = mode === "edit", nodes: Graph["nodes"] = graph?.nodes || new Map(), edges: Graph["edges"] = graph?.edges || new Map();
  const nodeLabel = (id: string) => nodes.get(id)?.label ?? "?";
  const find = (q: string) => { const s = q.toLowerCase(); return s ? [...nodes].filter(([, n]) => (n.label || "").toLowerCase().includes(s) || (n.alt || "").toLowerCase().includes(s)).map(([id]) => id) : []; };
  const hits = useMemo(() => find(query), [graph, query]);

  // ---------- Daten ----------
  const refresh = async () => {
    try {
      const [r] = await Promise.all([src.load(), fontReady()]);
      if (!alive.current) return;
      pos.loaded(r.positions); setProblem(""); setGraph(r);
      setSel(s => s && (s.kind === "node" ? r.nodes.has(s.id) : drawnEdge(r, s.id)) ? s : null);
    } catch (e) {
      if (!alive.current) return;
      const msg = (e as Error)?.message || String(e);
      if (map.current) toast(msg, true); else setProblem(msg);
    }
  };
  const written = async () => { await refresh(); setEditing(null); };
  const openForm = (form: Editing, pause = false) => { setLink(pause ? { from: null, paused: true } : null); setEditing({ form, key: ++forms.current }); };   // Formular und Verbindungsmodus schließen sich aus: pause = der Modus ruht, bis das Formular zu ist, und läuft dann weiter
  // Ein offenes Formular mit schon eingetipptem Text wird nicht kommentarlos geschlossen oder ersetzt
  const dirty = useRef(false);
  useEffect(() => { if (!editing) setLink(l => l?.paused ? { from: null } : l); }, [editing]);      // Formular zu (gespeichert, abgebrochen, anderer Knoten): ruhender Modus läuft weiter
  const discardOk = async () => !editing || !dirty.current || await ask("Eingabe verwerfen?", "Im Formular steht ungespeicherter Text.", "Verwerfen", "Weiter bearbeiten");
  const toggleForm = async (form: Editing) => {
    const same = editing?.form.kind === form.kind && !editing.form.id;
    if (editing && !(await discardOk())) return;
    if (same) setEditing(null); else openForm(form);
  };
  // „Verbindung von hier“ im Detailblatt: schaltet bei Bedarf auf Bearbeitung, nimmt den geöffneten Eintrag als Ausgangsknoten und gibt die Karte frei (Blatt zu), damit man nur noch das Ziel antippt
  const connectFrom = async (id: string) => {
    if (editing && !(await discardOk())) return;
    setEditing(null); setMode("edit"); setLink({ from: id }); setSel(null); setQuery("");
  };
  const toggleLink = async () => {
    if (link) { setLink(null); return; }
    if (editing && !(await discardOk())) return;
    setEditing(null); setLink({ from: null });
  };

  // ---------- Auswahl ----------
  const select = (next: Selection | null) => { setSel(next); setEditing(null); setQuery(""); };
  const jump = (id: string) => { if (!nodes.has(id)) return; setSel({ kind: "node", id }); setQuery(""); map.current?.focus(id); };
  const applySearch = () => {
    const q = (search.current?.value || "").trim(), ids = find(q);
    clearTimeout(typing.current); setQuery(q); setSel(ids.length === 1 ? { kind: "node", id: ids[0] } : null); map.current?.focusHits(ids);
  };
  const pick = (next: Selection | null) => {
    if (!next) { setSel(null); setQuery(""); return; }               // Tippen ins Leere lässt ein offenes Formular stehen
    if (!link || link.paused || !edit || next.kind !== "node") { select(next); return; }
    if (!link.from) { setLink({ from: next.id }); return; }
    setLink({ from: null }); if (link.from === next.id) return;     // derselbe Knoten nochmal: abgebrochen
    setSel(null); setQuery(""); openForm({ kind: "edge", edge: { from: link.from, to: next.id } }, true);     // der Modus ruht während des Formulars
  };
  const now = { pick, refresh, editing, jump, applySearch, nodes }, live = useRef(now); live.current = now;

  // Start: Daten und Positionen zuerst laden, dann zeichnen
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let off = () => {};
    refresh().then(() => { if (!alive.current) return; setLoaded(true); off = src.watch(() => { if (!live.current.editing) live.current.refresh(); }); });
    return () => { alive.current = false; clearTimeout(typing.current); off(); };
  }, []);
  useEffect(() => { if (loaded && src.focus) live.current.jump(src.focus); }, [loaded]);
  const start = (box: HTMLElement) => {
    const m = createGraph(box, graph!, pos.at, { onPick: s => live.current.pick(s), onMoved: pos.move }); map.current = m;
    return () => { map.current = null; m.destroy(); };
  };

  // ---------- Diagramm nachführen ----------
  const free = edit || !!src.freeLayout, lasting = useRef(full);
  useLayoutEffect(() => { if (graph) map.current?.update(graph, pos.at); }, [graph]);
  useLayoutEffect(() => { map.current?.movable(free); }, [graph, free]);
  useLayoutEffect(() => { map.current?.hide(id => { const n = nodes.get(id); return !!n && (hidden.has("t:" + normType(n.type)) || hidden.has("s:" + normSect(n.sect)) || (!!n.cat && hidden.has("c:" + n.cat))); }); }, [graph, hidden]);
  // Fällt ein Eintrag weg oder wird umbenannt, während nach ihm gefiltert wird, verschwindet auch der Filter (sonst bliebe etwas unsichtbar ohne Schalter dafür)
  useEffect(() => { if (!graph) return; const have = new Set(keyList(filterKeys(nodes))), keep = [...hidden].filter(k => have.has(k)); if (keep.length !== hidden.size) setHidden(new Set(keep)); }, [graph]);
  useLayoutEffect(() => { map.current?.show(sel, sel ? [] : hits); }, [graph, sel, hits]);
  useLayoutEffect(() => { map.current?.linking(!!link, link?.from ?? null); }, [graph, link]);
  useEffect(() => { const paint = () => { map.current?.restyle(); redraw(); }; themeListeners.add(paint); return () => { themeListeners.delete(paint); }; }, []);
  useEffect(() => { if (lasting.current === full) return; lasting.current = full; const t = setTimeout(() => map.current?.refit(), 80); return () => clearTimeout(t); }, [full]);

  // ---------- Werkzeuge ----------
  const chooseMode = (next: "view" | "edit") => { if (next === mode) return; setMode(next); if (next === "view") { setEditing(null); setLink(null); pos.flush(); } };
  const chooseSymbols = (id: string) => { setStyleId(id); setSymbols(id); map.current?.restyle(); };
  const preset = (p: NonNullable<MapSource["presetLayouts"]>[number]) => {
    if (!map.current) return;
    const rest = map.current.applyPreset(p.positions, nodes);
    toast("„" + p.label + "“ angewendet" + (rest ? " (" + rest + " Knoten ohne Eintrag neben ihre Nachbarn gesetzt)." : "."));
  };
  const layoutTools = <>
    {free && <MoreItem icon="layout" onClick={() => map.current?.relayout(true)}>Neu anordnen</MoreItem>}
    {free && src.presetLayouts?.map(p => <MoreItem key={p.label} icon="layout" title={p.title} onClick={() => preset(p)}>{p.label}</MoreItem>)}
    <label class="more-item more-field"><MoreIcon name="palette" /><span>{"Symbolstil "}</span><select id="map-symstyle" aria-label="Symbolstil" value={symbols} onChange={e => chooseSymbols(e.currentTarget.value)}>{STYLE_IDS.map(id => <option key={id} value={id}>{STYLES[id].name}</option>)}</select></label>
    <ExportMenu flat graph={graph} name={src.exportName} image={() => map.current && mapPng(map.current.cy)} />
  </>;
  const status = link?.paused ? "Verbindung per Antippen ruht, bis das Formular geschlossen ist." : link ? (link.from ? "Von: " + nodeLabel(link.from) + ". Jetzt den Zielknoten antippen (denselben Knoten nochmal antippen bricht ab)." : "Verbindung per Antippen: erst den Ausgangsknoten, dann den Zielknoten antippen.")
    : nodes.size ? nodes.size + " Knoten · " + edges.size + " Verbindungen" : "";
  const message = problem && !map.current ? problem : !graph ? "Karte wird geladen …" : !nodes.size ? "Die Karte ist leer. Oben auf „Bearbeitung“ umschalten und „Person/Ort hinzufügen“ wählen." : "";

  // ---------- Filter und Liste ----------
  const keys = filterKeys(nodes), toggle = (key: string) => { const next = new Set(hidden); if (!next.delete(key)) next.add(key); setHidden(next); };
  // Alle Knoten als Liste: Weg für Tastatur und Screenreader, die die gezeichnete Karte nicht bedienen können
  const nodeList = useMemo(() => <details class="node-list"><summary style="cursor:pointer">{"Alle Knoten als Liste (" + nodes.size + ")"}</summary>
    <div class="list" style="margin-top:8px;max-height:320px;overflow:auto">{[...nodes].sort((a, b) => String(a[1].label || "").localeCompare(String(b[1].label || ""), "de"))
      .map(([id, n]) => <button key={id} type="button" data-node={id} onClick={() => live.current.jump(id)}><span>{n.label || "?"}</span><span class="muted">{typeName(n.type)}</span></button>)}</div></details>, [graph]);

  // ---------- Detailfeld ----------
  const body = (id: string, n: MapNode, titled: boolean) => <NodeBody src={src} id={id} n={n} graph={graph!} titled={titled} edit={edit}
    onOpen={other => { setSel({ kind: "node", id: other }); setQuery(""); }} onEdit={() => openForm({ kind: "node", id, node: n })} onConnect={() => connectFrom(id)} onDelete={async () => { await src.deleteNode(id); setSel(null); await written(); }} />;
  const details = () => {
    const f = editing?.form;
    if (f?.kind === "node") return <NodeForm key={editing!.key} dirty={dirty} src={src} graph={graph || { nodes, edges }} id={f.id} node={f.node} close={() => setEditing(null)}
      preview={look => { const n = f.id && live.current.nodes.get(f.id); if (n) map.current?.preview(f.id!, look || { type: normType(n.type), sect: normSect(n.sect) }); }}
      onSave={async b => { if (f.id) await src.updateNode(f.id, b); else { const id = await src.addNode(b); if (id) setSel({ kind: "node", id }); } await written(); }} />;
    if (f?.kind === "edge") return <EdgeForm key={editing!.key} dirty={dirty} graph={graph || { nodes, edges }} id={f.id} edge={f.edge} close={() => setEditing(null)}
      onSave={async b => { if (f.id) await src.updateEdge(f.id, b); else await src.addEdge(b); await written(); }} />;
    // Trefferliste: mehrere Treffer zugeklappt, genau ein Treffer aufgeklappt (dann hat die Suche schon hingezoomt)
    if (query) return <div class="stack" key={query}><span class="eyebrow" role="status">{hits.length ? hits.length + " Treffer" : "Keine Treffer"}</span>
      {hits.map(id => <details key={id} class="panel hit" open={hits.length === 1} onToggle={e => { if (e.currentTarget.open && hits.length > 1) map.current?.focus(id); }}>
        <summary style="cursor:pointer"><strong>{nodeLabel(id)}</strong>{" "}<span class="muted">{typeName(nodes.get(id)!.type)}</span></summary>
        <div class="stack" style="margin-top:8px">{body(id, nodes.get(id)!, false)}</div></details>)}</div>;
    if (!sel) return <div class="panel"><p class="muted expl">Knoten oder Verbindung antippen, um Details zu sehen. Die Suche zeigt alle Treffer als Liste.</p></div>;
    if (sel.kind === "node") { const n = nodes.get(sel.id); return n && <div class="panel stack" key={sel.id}>{body(sel.id, n, true)}</div>; }
    const e = edges.get(sel.id), id = sel.id;
    return e && <Fold key={id} class="panel stack" before={<span class="eyebrow fold-keep">Verbindung</span>} title={nodeLabel(e.from) + (e.direction === "undirected" ? " — " : e.direction === "mutual" ? " ↔ " : " → ") + nodeLabel(e.to)}>
      {e.label && <p>{e.label}</p>}{e.description && <div class="pre muted">{e.description}</div>}
      <div class="row">{edit && <><button class="btn small" type="button" onClick={() => openForm({ kind: "edge", id, edge: e })}>Bearbeiten</button>
        <ConfirmButton label={src.deleteLabel || "Löschen"} onYes={async () => { await src.deleteEdge(id); setSel(null); await written(); }} /></>}{src.edgeExtras?.(e, nodes)}</div></Fold>;
  };
  const legend = <Legend key={full ? "full" : "page"} float={full} keys={keys} hidden={hidden} onToggle={toggle} onAll={() => setHidden(new Set())} />;

  return <>
    <div class="row" style="margin-bottom:10px">
      <Toggle label="Modus" value={mode} options={[["view", "Ansicht"], ["edit", "Bearbeitung"]]} onPick={chooseMode} />
      {edit && <button class="btn primary" type="button" onClick={() => toggleForm({ kind: "node" })}>Person/Ort hinzufügen</button>}
      {edit && <button class="btn" type="button" onClick={() => toggleForm({ kind: "edge", edge: { from: sel?.kind === "node" ? sel.id : "" } })} title="Formular öffnen: Von und Nach aus Listen wählen">Verbindung per Formular</button>}
      {edit && <button class={"btn" + (link ? " primary" : "")} type="button" aria-pressed={!!link} onClick={toggleLink} title="Zwei Knoten auf der Karte nacheinander antippen">Verbindung per Antippen</button>}
      <span class="muted" data-map-status="1" style="font-size:.86rem">{status}</span>
      <MoreMenu label="Werkzeuge">{layoutTools}</MoreMenu>
    </div>
    {!full && legend}
    <div class={"map-grid" + (full ? " map-full" : "")}>
      <div style="min-width:0">
        <div class="map-tools">
          <input type="search" id="map-search" placeholder="Name suchen …" aria-label="Name suchen" ref={search}
            onInput={() => { clearTimeout(typing.current); typing.current = window.setTimeout(() => live.current.applySearch(), 300); }} onKeyDown={e => { if (e.key === "Enter") applySearch(); }} />
          <button class="btn small full-btn" type="button" aria-pressed={full} onClick={() => setFull(!full)}>{full ? "Vollbild beenden" : "Vollbild"}</button>
        </div>
        {message ? <div key="text" class="map-canvas"><div class="state">{message}</div></div> : <Canvas key="graph" start={start} />}
        {nodeList}{full && legend}
      </div>
      <Panel key={editing ? "form" + editing.key : JSON.stringify([sel, !!query])} open={!!(editing || sel || query)} onClose={() => select(null)}>{details()}</Panel>
    </div>
  </>;
}

// Inhalt eines Knotens: für die Einzelansicht (mit Titel) und für die Trefferliste (Titel steht in der Kopfzeile des Eintrags)
interface NodeBodyProps { src: MapSource; id: string; n: MapNode; graph: Graph; titled: boolean; edit: boolean; onOpen: (id: string) => void; onEdit: () => void; onDelete: () => Promise<void>; onConnect: () => void }
function NodeBody({ src, id, n, graph, titled, edit, onOpen, onEdit, onDelete, onConnect }: NodeBodyProps) {
  const conn = [...graph.edges.entries()].filter(([, e]) => e.from === id || e.to === id), rows = [...src.metaRows(n), ...(n.tags?.length ? [["Tags", n.tags.join(", ")]] : [])];
  const kind = <span class="eyebrow">{typeName(n.type)}</span>;
  return <>
    {titled ? <div>{kind}<h3>{n.label}</h3></div> : kind}
    {rows.length > 0 && <dl class="kv">{rows.map(([k, v]) => <><dt>{k}</dt><dd>{v}</dd></>)}</dl>}
    {n.description && <div class="pre" style="font-size:.94rem">{n.description}</div>}
    {conn.length > 0 && <div><h4 class="eyebrow" style="margin:0 0 6px">{"Verbindungen (" + conn.length + ")"}</h4><div class="conn">{conn.map(([key, e]) => {
      const other = e.from === id ? e.to : e.from;
      return <div class="c" key={key}>{(e.direction === "undirected" ? "—" : e.direction === "mutual" ? "↔" : e.from === id ? "→" : "←") + " "}
        <button class="linkbtn" type="button" onClick={() => onOpen(other)}>{graph.nodes.get(other)?.label ?? "?"}</button>
        {e.label && <div class="muted">{e.label}</div>}{e.description && <div class="pre muted" style="font-size:.88rem;margin-top:2px">{e.description}</div>}</div>;
    })}</div></div>}
    <div class="row"><button class="btn small" type="button" data-connect-from="1" title="Diesen Eintrag als Ausgangspunkt nehmen, dann das Ziel auf der Karte antippen" onClick={onConnect}>Verbindung von hier</button>
      {edit && (!src.canEditNode || src.canEditNode(n)) && <button class="btn small" type="button" onClick={onEdit}>Bearbeiten</button>}
      {edit && (!src.canDeleteNode || src.canDeleteNode(n) ? <ConfirmButton label={src.deleteLabel || "Löschen"} onYes={onDelete} /> : <span class="muted" style="font-size:.86rem" data-nodelete="1">{src.noDeleteText}</span>)}
      {src.nodeExtras?.(n, id, edit)}</div>
  </>;
}
