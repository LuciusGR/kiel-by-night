// Kiel by Night · Kartenpositionen (Tabelle map_positions, je Karte ein scope)
import { sb } from "./core.ts";
import type { Placed, Positions } from "./map_graph.ts";

export type MapScope = "player" | "st";
export async function savePositions(scope: MapScope, list: Placed[]): Promise<void> {
  if (!list.length) return;
  const rows = list.map(([node_key, x, y]) => ({ scope, node_key, x, y, updated_at: new Date().toISOString() }));
  const { error } = await sb.from("map_positions").upsert(rows, { onConflict: "scope,node_key" });
  if (error) throw error;
}
export async function loadPositions(scope: MapScope): Promise<Positions> {
  const { data, error } = await sb.from("map_positions").select("node_key, x, y").eq("scope", scope);
  if (error) throw error;
  return Object.fromEntries(data.map(r => [r.node_key, [r.x, r.y]]));
}
