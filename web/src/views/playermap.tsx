// Kiel by Night · Spielerkarte (gemeinsam, alle bearbeiten; Symbol = Typ, Farbe = Sekte)
import { useMemo } from "preact/hooks";
import { S, sb, subscribeTables } from "../core.ts";
import { guard } from "../lib.ts";
import { loadPositions, savePositions } from "../map_positions.ts";
import type { EdgeInput, NodeInput } from "../stmap_logic.ts";
import type { Direction, Graph } from "../types.ts";
import { Head, registerPage } from "../ui.tsx";
import { DocLinks } from "./doclinks.tsx";
import { MapView } from "./map.tsx";
import type { MapSource } from "./map.tsx";

const nodeRow = (b: NodeInput) => ({ label: b.label, type: b.type, tags: b.tags || [], description: b.description, sect: b.sect || "" });
const edgeRow = (b: EdgeInput) => ({ from_node: b.from, to_node: b.to, label: b.label, direction: b.direction, description: b.description });

function playerMapSource(): MapSource {
  return {
    focus: S.arg?.focus ? String(S.arg.focus) : null, exportName: "spielerkarte",
    // Knoten von Spielercharakteren löscht nur der Storyteller (Anzeige hier, Recht in der Datenbank ab Migration v1_16)
    canDeleteNode: n => !n.pc || S.isST, noDeleteText: "Spielercharaktere löscht nur der Storyteller.",
    // Dokumente am Knoten: Liste für alle, Verknüpfen und Lösen nur im Modus Bearbeitung
    nodeExtras: (n, id, editing) => <DocLinks scope="player" nodeKey={id} label={n.label} canEdit={editing} />,
    async load() {
      const [n, e, positions] = await Promise.all([sb.from("player_map_nodes").select("*"), sb.from("player_map_edges").select("*"), loadPositions("player")]);
      if (n.error) throw n.error; if (e.error) throw e.error;
      const nodes: Graph["nodes"] = new Map(n.data.map(x => [x.id, { label: x.label, type: x.type, tags: x.tags || [], description: x.description, pc: x.is_pc, sect: x.sect || "" }]));
      const edges: Graph["edges"] = new Map(e.data.map(x => [x.id, { from: x.from_node, to: x.to_node, label: x.label, direction: x.direction as Direction, description: x.description }]));
      return { nodes, edges, positions };
    },
    savePositions: list => savePositions("player", list),
    watch: onChange => subscribeTables("player-map", ["player_map_nodes", "player_map_edges"], onChange),
    metaRows: n => n.sect ? [["Sekte", n.sect]] : [],
    addNode: async b => (await guard(sb.from("player_map_nodes").insert(nodeRow(b)).select("id").single(), "Hinzugefügt.")).id,
    updateNode: (id, b) => guard(sb.from("player_map_nodes").update(nodeRow(b)).eq("id", id), "Gespeichert."),
    deleteNode: async id => {
      await guard(sb.from("player_map_nodes").delete().eq("id", id), "Gelöscht."); // Kanten per FK-Cascade
      await sb.from("map_positions").delete().eq("scope", "player").eq("node_key", id);
    },
    addEdge: b => guard(sb.from("player_map_edges").insert(edgeRow(b)), "Verbindung angelegt."),
    updateEdge: (id, b) => guard(sb.from("player_map_edges").update(edgeRow(b)).eq("id", id), "Gespeichert."),
    deleteEdge: id => guard(sb.from("player_map_edges").delete().eq("id", id), "Gelöscht."),
  };
}

registerPage("map", () => {
  const src = useMemo(playerMapSource, []);
  return <><Head title="Spielerkarte" text="Was die Coterie über Kiels Nächte weiß. Alle bearbeiten diese Karte gemeinsam; Änderungen der anderen erscheinen automatisch." /><MapView src={src} /></>;
});
