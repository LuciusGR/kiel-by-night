// Kiel by Night · spielerkarte-export v1.0
// Liefert die Spielerkarte (Knoten und Kanten) als JSON für den regelmäßigen Abzug ins Brain (vtm-brain).
// Aufruf mit Lesetoken statt Anmeldung. Der Schlüssel liegt als Secret EXPORT_TOKEN hier und als GitHub-Secret im Brain-Repo, nie im Repo.
// Die Function kann nur LESEN, und nur die zwei Tabellen player_map_nodes und player_map_edges (Migration 20261217200000).
//
// Aufruf: GET <SUPABASE_URL>/functions/v1/spielerkarte-export
//   Header: x-export-token: <EXPORT_TOKEN>
// Antwort: { format: "kbn-spielerkarte/1", nodes: [...], edges: [...] }

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const EXPORT_TOKEN = Deno.env.get("EXPORT_TOKEN") ?? "";
const MIN_TOKEN = 32;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// Vergleich in konstanter Zeit (über SHA-256, damit die Länge nichts verrät)
async function sameToken(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return json(405, { ok: false, error: "Nur GET." });
  if (EXPORT_TOKEN.length < MIN_TOKEN) return json(503, { ok: false, error: "EXPORT_TOKEN ist nicht gesetzt oder zu kurz." });
  if (!(await sameToken(req.headers.get("x-export-token") ?? "", EXPORT_TOKEN))) return json(401, { ok: false, error: "Nicht erlaubt." });

  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const [n, e] = await Promise.all([
    sb.from("player_map_nodes").select("id,label,type,sect,is_pc,tags,description"),
    sb.from("player_map_edges").select("id,from_node,to_node,label,direction,description"),
  ]);
  if (n.error) return json(500, { ok: false, error: n.error.message });
  if (e.error) return json(500, { ok: false, error: e.error.message });
  return json(200, { format: "kbn-spielerkarte/1", nodes: n.data, edges: e.data });
});
