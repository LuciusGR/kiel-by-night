// Kiel by Night · ST-Karte: Figuren und Beziehungen aus der Website-Datenbank (st_figures, st_relations), direkt bearbeitbar.
// Der Abgleich mit dem Brain steht im Feld darunter (stsync.tsx). Reine Logik: ../stmap_logic.ts
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { go, sb } from "../core.ts";
import { openDialog } from "../dialogs.tsx";
import { errMsg, toast } from "../lib.ts";
import { normSect, normType } from "../map_look.ts";
import type { Positions } from "../map_graph.ts";
import { loadPositions, savePositions } from "../map_positions.ts";
import { NODE_FIELDS, WESEN, buildGraph, figureSet, relationSet } from "../stmap_logic.ts";
import type { Figure, StGraph } from "../stmap_logic.ts";
import type { MapEdge, MapNode, Update } from "../types.ts";
import { DocLinks } from "./doclinks.tsx";
import { MapView } from "./map.tsx";
import type { MapSource } from "./map.tsx";
import { resetNpcCache, sceneMentions } from "./scenes.tsx";
import { NO_SYNC_DATA, SyncPanel, useSync } from "./stsync.tsx";
import type { SyncData, SyncTable } from "./stsync.tsx";

const NORM = { normType, normSect };
const ok = <T,>(r: { data: T; error: unknown }): NonNullable<T> => { if (r.error) throw r.error; return r.data as NonNullable<T>; };
const found = (rows: { id: string }[]) => { if (!rows.length) throw new Error("Der Eintrag wurde nicht gefunden."); };
// Nur geänderte Spalten schreiben. false: nichts zu ändern
async function patchFigure(id: string, set: Update<"st_figures">) { if (!Object.keys(set).length) return false; found(ok(await sb.from("st_figures").update(set).eq("id", id).select("id"))); }
async function patchRelation(id: string, set: Update<"st_relations">) { if (!Object.keys(set).length) return false; found(ok(await sb.from("st_relations").update(set).eq("id", id).select("id"))); }

export function StMap({ focus }: { focus: string | null }) {
  const [data, setData] = useState<SyncData | null>(null), act = useRef({ view: { nodes: new Map(), edges: new Map() } as StGraph, reload: () => {}, presets: [] as NonNullable<MapSource["presetLayouts"]> }).current;   // act: gezeichneter Stand und Neuladen der Karte
  const sync = useSync(data, async () => act.reload());
  const src = useMemo((): MapSource => {
    // Schreiben: Fehler als Hinweis zeigen und weiterreichen (das Formular bleibt offen), danach den Abgleich vormerken
    const write = async <T,>(run: () => Promise<T>, msg: string): Promise<T | undefined> => {
      try { const r = await run(); if (r === false) { toast("Nichts geändert."); return; } resetNpcCache(); toast(msg); sync.schedule(); return r; }
      catch (e) { toast(errMsg(e), true); throw e; }
    };
    const archived = () => ({ archived_at: new Date().toISOString() });
    return {
      freeLayout: true, exportName: "storytellerkarte", focus, types: WESEN, nodeFields: NODE_FIELDS, descLabel: "Notizen", deleteLabel: "Archivieren",
      canEditNode: n => !!n.raw, canDeleteNode: n => !!n.raw,
      noDeleteText: "Dieser Eintrag (Ort, Organisation) ist keine Figur. Er verschwindet, wenn keine Verbindung ihn mehr nennt.",
      presetLayouts: act.presets,   // aus der Tabelle st_layouts (nur für den ST lesbar), load() füllt sie
      async load() {
        let next: SyncData;
        try {
          const [f, r, s, l, a] = await Promise.all([sb.from("st_figures").select("*").order("name"), sb.from("st_relations").select("*").order("id"), sb.from("st_sync_state").select("*").eq("id", 1).maybeSingle(), sb.from("st_sync_log").select("*").order("at", { ascending: false }).limit(30), sb.from("st_layouts").select("label,title,positions").order("label")]);
          if (s.error) throw s.error;
          act.presets.splice(0, act.presets.length, ...(a.data || []).map(x => ({ label: x.label, title: x.title, positions: x.positions as unknown as Positions })));
          next = { figures: ok(f), relations: ok(r), state: s.data, log: ok(l) };
        } catch (e) { throw new Error("Figuren und Beziehungen konnten nicht geladen werden: " + errMsg(e)); }
        const positions = await loadPositions("st");
        act.view = buildGraph(next.figures, next.relations, NORM); setData(next);
        return { ...act.view, positions };
      },
      watch(onChange) { act.reload = onChange; return () => { act.reload = () => {}; }; }, // offenes Formular bleibt stehen (MapView)
      savePositions: list => savePositions("st", list),
      addNode: b => write(async () => ok(await sb.from("st_figures").insert(figureSet(b, null, NORM) as { name: string }).select("id").single()).id, "Angelegt."),
      updateNode: (id, b) => write(() => patchFigure(id, figureSet(b, act.view.nodes.get(id)?.raw || null, NORM)), "Gespeichert."),
      deleteNode: id => write(() => patchFigure(id, archived()), "Archiviert, samt ihren Verbindungen. Zurückholen: Archiv unter der Karte."),
      addEdge: b => write(async () => { const { error } = await sb.from("st_relations").insert(relationSet(b, null, act.view.nodes)); if (error) throw error; }, "Verbindung angelegt."),
      updateEdge: (id, b) => write(() => patchRelation(id, relationSet(b, act.view.edges.get(id) || null, act.view.nodes)), "Gespeichert."),
      deleteEdge: id => write(() => patchRelation(id, archived()), "Verbindung archiviert."),
      metaRows: n => {
        const r = n.raw as Figure | null; if (!r) return [];
        return ([["Clan", r.clan], ["Sekte", r.sect || r.clan_sect], ["Status", r.status], ["Kategorie", r.category], ["Rang", r.rank], ["Fraktion", r.faction !== "-" ? r.faction : ""], ["Map-Label", r.label]] as [string, string][]).filter(([, v]) => v);
      },
      nodeExtras: (n, id) => <>{!!n.raw && <><Mentions figureId={id} /><DocLinks scope="st" nodeKey={id} label={n.label} canEdit /></>}
        <button class="btn small" type="button" onClick={() => reveal(n)}>Auf Spielerkarte</button>
        {/* Enthüllen in einem Schritt: wählen, welche Angaben die Spieler sehen sollen */}
        {!!n.raw && <button class="btn small" type="button" onClick={() => { openDialog<void>(undefined, done => <RevealForm n={n} done={done} />, { "data-reveal-dialog": "1" } as object); }}>Mit Angaben …</button>}</>,
      edgeExtras: (e, nodes) => <button class="btn small" type="button" onClick={() => revealEdge(e, nodes)}>Auf Spielerkarte</button>,
    };
  }, []);
  const restore = async (table: SyncTable, id: string) => {
    const { error } = await sb.from(table).update({ archived_at: null }).eq("id", id); if (error) throw error;
    sync.schedule(); act.reload();
  };
  return <><MapView src={src} /><SyncPanel data={data || NO_SYNC_DATA} sync={sync} restore={restore} /></>;
}

// "Kommt vor in": Szenen, in denen dieser NPC verknüpft ist (mit Motivation der jeweiligen Szene)
function Mentions({ figureId }: { figureId: string }) {
  const [list, setList] = useState<Awaited<ReturnType<typeof sceneMentions>>>([]);
  useEffect(() => { let gone = false; sceneMentions(figureId).then(l => { if (!gone) setList(l); }).catch(() => {}); return () => { gone = true; }; }, [figureId]);
  return <div class="stack" style="width:100%" data-mentions="1">{list.length > 0 && <><h4 class="eyebrow" style="margin:0">{"Kommt vor in (" + list.length + ")"}</h4>
    {list.map(({ scene, npc }) => <div class="conn"><div class="c">
      <button class="linkbtn" type="button" onClick={() => scene.session_number == null ? go("scenes") : go("sessions", { session: scene.session_number })}>{(scene.session_number == null ? "Vorrat" : "Session " + scene.session_number) + " · " + scene.title}</button>
      {npc.motivation && <div class="muted">{npc.motivation}</div>}</div></div>)}</>}</div>;
}

// ---------- Auf die Spielerkarte ----------
// Nur der Name. Typ (Kindred, Sterblicher, …) bleibt leer: Die Spieler tragen ihn selbst ein, weil er nicht immer offensichtlich ist. Keine Beschreibung, keine Tags.
async function ensurePlayerNode(n: MapNode): Promise<string> {
  const hit = ok(await sb.from("player_map_nodes").select("id, label")).find(d => d.label.toLowerCase() === n.label.toLowerCase());
  if (hit) return hit.id;
  return ok(await sb.from("player_map_nodes").insert({ label: n.label, type: "", tags: n.pc ? ["Spielercharakter"] : [], description: "", is_pc: !!n.pc }).select("id").single()).id;
}
const failed = (e: unknown) => toast("Fehler: " + ((e as Error).message || e), true);
async function reveal(n: MapNode) { try { await ensurePlayerNode(n); toast("„" + n.label + "“ steht auf der Spielerkarte."); } catch (e) { failed(e); } }
async function revealEdge(e: MapEdge, nodes: Map<string, MapNode>) {
  try {
    const a = await ensurePlayerNode(nodes.get(e.from)!), b = await ensurePlayerNode(nodes.get(e.to)!);
    if (ok(await sb.from("player_map_edges").select("id").or(`and(from_node.eq.${a},to_node.eq.${b}),and(from_node.eq.${b},to_node.eq.${a})`)).length) { toast("Diese Verbindung gibt es auf der Spielerkarte schon."); return; }
    // bewusst ohne Beschriftung und Beschreibung
    const { error } = await sb.from("player_map_edges").insert({ from_node: a, to_node: b, label: "", description: "", direction: e.direction });
    if (error) throw error;
    toast("Verbindung auf die Spielerkarte geschoben.");
  } catch (err) { failed(err); }
}
// Dialog: Knoten mit ausgewählten Angaben auf die Spielerkarte bringen. Besteht der Knoten schon, werden nur die gewählten Angaben überschrieben.
type Detail = "type" | "sect" | "description";
function RevealForm({ n, done }: { n: MapNode; done: () => void }) {
  const [picked, setPicked] = useState<Detail[]>([]);
  const options = ([["type", "Typ", n.type], ["sect", "Sekte", n.sect || ""], ["description", "Beschreibung (deine Notizen)", n.description]] as [Detail, string, string][]).filter(([, , v]) => v), chosen = options.filter(([k]) => picked.includes(k));
  const send = async () => {
    try {
      const id = await ensurePlayerNode(n);
      if (chosen.length) { const { error } = await sb.from("player_map_nodes").update(Object.fromEntries(chosen.map(([k, , v]) => [k, v]))).eq("id", id); if (error) throw error; }
      toast("„" + n.label + "“ steht auf der Spielerkarte" + (chosen.length ? " (mit " + chosen.map(([, l]) => l.split(" ")[0]).join(", ") + ")." : "."));
      done();
    } catch (e) { failed(e); }
  };
  return <div class="stack"><h3>{"„" + n.label + "“ auf die Spielerkarte"}</h3>
    <p class="muted expl">Der Name wird immer übertragen. Hake an, was die Spieler zusätzlich sehen sollen. Nichts angehakt heißt: nur der Name.</p>
    {options.map(([k, l, v]) => <label key={k} class="row" style="align-items:flex-start;gap:8px"><input type="checkbox" style="width:auto" data-reveal={k} checked={picked.includes(k)} onChange={e => setPicked(e.currentTarget.checked ? [...picked, k] : picked.filter(x => x !== k))} />
      <span><strong>{l + ": "}</strong>{v.slice(0, 200) + (v.length > 200 ? " …" : "")}</span></label>)}
    {!options.length && <p class="muted">Zu diesem Eintrag gibt es keine weiteren Angaben.</p>}
    <div class="row"><button class="btn primary" type="button" onClick={send}>Übertragen</button><button class="btn" type="button" onClick={() => done()}>Abbrechen</button></div></div>;
}
