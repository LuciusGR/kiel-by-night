// Kiel by Night · spielerkarte-restore v1.2 (v1.2: Richtungen wie in der Datenbank)
// Stellt die Spielerkarte aus der Kopie im Brain (wiki/beziehungen/spielerkarte-daten.json, Format kbn-spielerkarte/2) wieder her.
// Aufruf mit Token statt Anmeldung (Secret EXPORT_TOKEN, wie spielerkarte-export). Schreibt nur player_map_nodes, player_map_edges
// und map_positions (scope player). Ohne "apply": true passiert nichts, die Antwort zeigt nur, was geschehen würde.
//
// Aufruf: POST <SUPABASE_URL>/functions/v1/spielerkarte-restore, Header x-export-token
//   Body: { "apply": false|true, "replace": false|true, "data": <Inhalt der Datei> }
//   replace=false: Knoten, Kanten und Positionen aus der Datei werden angelegt oder überschrieben, nichts wird gelöscht.
//   replace=true:  zusätzlich werden Knoten und Kanten gelöscht, die nicht in der Datei stehen (Karte = Datei).
// Seit 1.1 auch die verknüpften Dokumente: documents (Zeile und Datei im Bucket documents) und document_links (scope player).
//   Dokumente werden angelegt oder überschrieben, nie gelöscht; mit replace=true werden nur Verknüpfungen der Spielerkarte gelöscht, die nicht in der Datei stehen.
//   Fehlt document_links in der Datei (alte Kopie), bleiben Dokumente und Verknüpfungen unberührt.
// Verweise auf Konten oder Charaktere, die es nicht mehr gibt (created_by, character_id), werden beim Schreiben auf null gesetzt.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const EXPORT_TOKEN = Deno.env.get("EXPORT_TOKEN") ?? "";
const MIN_TOKEN = 32, MAX_BYTES = 17_000_000, MAX_NODES = 1000, MAX_EDGES = 5000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DIRS = ["directed", "mutual", "undirected"]; // wie die Prüfung auf player_map_edges.direction

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
async function sameToken(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}
const str = (v: unknown) => typeof v === "string";

function validate(d: any): string | null {
  if (!d || d.format !== "kbn-spielerkarte/2") return "format muss kbn-spielerkarte/2 sein";
  if (!Array.isArray(d.nodes) || !Array.isArray(d.edges) || !Array.isArray(d.positions)) return "nodes, edges und positions müssen Listen sein";
  if (d.nodes.length > MAX_NODES || d.edges.length > MAX_EDGES) return "zu viele Einträge";
  const ids = new Set<string>();
  for (const n of d.nodes) {
    if (!n || !UUID.test(n.id) || !str(n.label) || !n.label.trim()) return "Knoten ohne gültige id oder label";
    if (ids.has(n.id)) return "doppelte Knoten-id " + n.id;
    ids.add(n.id);
    if (!str(n.type) || !str(n.sect) || !str(n.description) || !Array.isArray(n.tags) || typeof n.is_pc !== "boolean") return "Knoten " + n.label + ": Felder type, sect, description, tags, is_pc fehlen oder haben die falsche Art";
  }
  const labels = new Set<string>();
  for (const n of d.nodes) { const k = n.label.toLowerCase(); if (labels.has(k)) return "doppelter Knotenname " + n.label; labels.add(k); }
  const eids = new Set<string>();
  for (const e of d.edges) {
    if (!e || !UUID.test(e.id) || !ids.has(e.from_node) || !ids.has(e.to_node)) return "Kante ohne gültige id oder mit unbekanntem Ende";
    if (eids.has(e.id)) return "doppelte Kanten-id " + e.id;
    eids.add(e.id);
    if (!str(e.label) || !str(e.description) || !DIRS.includes(e.direction)) return "Kante " + e.id + ": label, description oder direction ungültig";
  }
  for (const p of d.positions) if (!p || !ids.has(p.node_key) || typeof p.x !== "number" || typeof p.y !== "number" || !isFinite(p.x) || !isFinite(p.y)) return "Position ohne bekannten Knoten oder mit ungültigen Zahlen";
  if (d.document_links !== undefined || d.documents !== undefined) {
    if (!Array.isArray(d.document_links) || !Array.isArray(d.documents)) return "documents und document_links müssen Listen sein";
    const dids = new Set<string>();
    for (const x of d.documents) {
      if (!x || !UUID.test(x.id) || !str(x.title) || !str(x.storage_path) || !x.storage_path || x.storage_path.includes("..") || x.storage_path.startsWith("/")) return "Dokument ohne gültige id, title oder storage_path";
      if (dids.has(x.id)) return "doppelte Dokument-id " + x.id;
      dids.add(x.id);
      if (!str(x.description) || !str(x.file_name) || !str(x.content_type) || typeof x.draft !== "boolean") return "Dokument " + x.title + ": Felder description, file_name, content_type, draft ungültig";
      if (x.file_b64 != null && !str(x.file_b64)) return "Dokument " + x.title + ": file_b64 ungültig";
    }
    const lk = new Set<string>(), lids = new Set<string>();
    for (const l of d.document_links) {
      if (!l || !UUID.test(l.id) || !dids.has(l.document_id) || !ids.has(l.node_key) || !str(l.label)) return "Verknüpfung ohne gültige id, ohne bekanntes Dokument oder ohne bekannten Knoten";
      const k = l.document_id + "|" + l.node_key;
      if (lk.has(k) || lids.has(l.id)) return "doppelte Verknüpfung";
      lk.add(k); lids.add(l.id);
    }
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "Nur POST." });
  if (EXPORT_TOKEN.length < MIN_TOKEN) return json(503, { ok: false, error: "EXPORT_TOKEN ist nicht gesetzt oder zu kurz." });
  if (!(await sameToken(req.headers.get("x-export-token") ?? "", EXPORT_TOKEN))) return json(401, { ok: false, error: "Nicht erlaubt." });
  const raw = await req.text();
  if (raw.length > MAX_BYTES) return json(413, { ok: false, error: "Nutzlast zu groß." });
  let body: any;
  try { body = JSON.parse(raw); } catch { return json(400, { ok: false, error: "Kein gültiges JSON." }); }
  const bad = validate(body?.data);
  if (bad) return json(400, { ok: false, error: bad });
  const d = body.data, apply = body.apply === true, replace = body.replace === true;

  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const [cn, ce, pr, ch] = await Promise.all([
    sb.from("player_map_nodes").select("id,label"), sb.from("player_map_edges").select("id"),
    sb.from("profiles").select("id,role"), sb.from("characters").select("id"),
  ]);
  for (const r of [cn, ce, pr, ch]) if (r.error) return json(500, { ok: false, error: r.error.message });
  const hasDocs = Array.isArray(d.documents) && Array.isArray(d.document_links);
  const nodeIds = new Set(d.nodes.map((n: any) => n.id)), edgeIds = new Set(d.edges.map((e: any) => e.id));
  const delNodes = replace ? cn.data!.filter((n: any) => !nodeIds.has(n.id)) : [];
  const delEdges = replace ? ce.data!.filter((e: any) => !edgeIds.has(e.id)) : [];
  const haveNodes = new Set(cn.data!.map((n: any) => n.id)), haveEdges = new Set(ce.data!.map((e: any) => e.id));
  const summary = {
    nodes: { in_file: d.nodes.length, new: d.nodes.filter((n: any) => !haveNodes.has(n.id)).length, overwritten: d.nodes.filter((n: any) => haveNodes.has(n.id)).length, deleted: delNodes.map((n: any) => n.label) },
    edges: { in_file: d.edges.length, new: d.edges.filter((e: any) => !haveEdges.has(e.id)).length, overwritten: d.edges.filter((e: any) => haveEdges.has(e.id)).length, deleted: delEdges.length },
    positions: d.positions.length,
    ...(hasDocs ? { documents: { in_file: d.documents.length, without_file: d.documents.filter((x: any) => !x.file_b64).length, links_in_file: d.document_links.length } } : {}),
  };
  if (!apply) return json(200, { ok: true, applied: false, replace, ...summary });

  const profiles = new Set(pr.data!.map((p: any) => p.id)), chars = new Set(ch.data!.map((c: any) => c.id));
  const owner = (v: unknown) => (str(v) && profiles.has(v) ? v : null);
  const stId = (pr.data as any[]).find(p => p.role === "st")?.id ?? null; // Ersatz für Pflichtfelder (uploader_id, created_by), wenn das Konto fehlt
  const fail = (step: string, e: { message: string }) => json(500, { ok: false, error: step + ": " + e.message, ...summary });
  if (replace) {
    if (delEdges.length) { const r = await sb.from("player_map_edges").delete().in("id", delEdges.map((e: any) => e.id)); if (r.error) return fail("Kanten löschen", r.error); }
    if (delNodes.length) {
      const ids = delNodes.map((n: any) => n.id);
      const r = await sb.from("player_map_nodes").delete().in("id", ids); if (r.error) return fail("Knoten löschen", r.error);
      const q = await sb.from("map_positions").delete().eq("scope", "player").in("node_key", ids); if (q.error) return fail("Positionen löschen", q.error);
    }
  }
  const nodes = d.nodes.map((n: any) => ({
    id: n.id, label: n.label, type: n.type, sect: n.sect, is_pc: n.is_pc, tags: n.tags, description: n.description,
    character_id: str(n.character_id) && chars.has(n.character_id) ? n.character_id : null, created_by: owner(n.created_by),
    ...(str(n.created_at) ? { created_at: n.created_at } : {}),
  }));
  if (nodes.length) { const r = await sb.from("player_map_nodes").upsert(nodes, { onConflict: "id" }); if (r.error) return fail("Knoten schreiben", r.error); }
  const edges = d.edges.map((e: any) => ({ id: e.id, from_node: e.from_node, to_node: e.to_node, label: e.label, direction: e.direction, description: e.description, created_by: owner(e.created_by), ...(str(e.created_at) ? { created_at: e.created_at } : {}) }));
  if (edges.length) { const r = await sb.from("player_map_edges").upsert(edges, { onConflict: "id" }); if (r.error) return fail("Kanten schreiben", r.error); }
  const pos = d.positions.map((p: any) => ({ scope: "player", node_key: p.node_key, x: p.x, y: p.y }));
  if (pos.length) { const r = await sb.from("map_positions").upsert(pos, { onConflict: "scope,node_key" }); if (r.error) return fail("Positionen schreiben", r.error); }
  if (hasDocs) {
    for (const x of d.documents) {
      if (x.file_b64) {
        let bytes: Uint8Array;
        try { bytes = Uint8Array.from(atob(x.file_b64), c => c.charCodeAt(0)); } catch { return fail("Datei " + x.title, { message: "kein gültiges Base64" }); }
        const up = await sb.storage.from("documents").upload(x.storage_path, bytes, { contentType: x.content_type || "application/octet-stream", upsert: true });
        if (up.error) return fail("Datei hochladen (" + x.title + ")", up.error);
      }
      const up = owner(x.uploader_id) ?? stId;
      if (!up) return fail("Dokument " + x.title, { message: "kein Konto für uploader_id und kein ST-Konto als Ersatz" });
      const r = await sb.from("documents").upsert({ id: x.id, title: x.title, description: x.description, storage_path: x.storage_path, file_name: x.file_name, content_type: x.content_type, size_bytes: Number(x.size_bytes) || 0, draft: x.draft, folder: str(x.folder) ? x.folder.slice(0, 60) : "", tags: Array.isArray(x.tags) ? x.tags.filter((t: unknown) => typeof t === "string").slice(0, 12) : [], uploader_id: up, ...(str(x.created_at) ? { created_at: x.created_at } : {}) }, { onConflict: "id" });
      if (r.error) return fail("Dokument schreiben (" + x.title + ")", r.error);
    }
    if (replace) {
      const have = await sb.from("document_links").select("id").eq("scope", "player");
      if (have.error) return fail("Verknüpfungen lesen", have.error);
      const keep = new Set(d.document_links.map((l: any) => l.id));
      const gone = (have.data ?? []).filter((l: any) => !keep.has(l.id)).map((l: any) => l.id);
      if (gone.length) { const r = await sb.from("document_links").delete().in("id", gone); if (r.error) return fail("Verknüpfungen löschen", r.error); }
    }
    const links = d.document_links.map((l: any) => ({ id: l.id, document_id: l.document_id, scope: "player", node_key: l.node_key, label: l.label, created_by: owner(l.created_by) ?? stId, ...(str(l.created_at) ? { created_at: l.created_at } : {}) }));
    if (links.some((l: any) => !l.created_by)) return fail("Verknüpfungen schreiben", { message: "kein Konto für created_by und kein ST-Konto als Ersatz" });
    if (links.length) { const r = await sb.from("document_links").upsert(links, { onConflict: "document_id,scope,node_key" }); if (r.error) return fail("Verknüpfungen schreiben", r.error); }
  }
  return json(200, { ok: true, applied: true, replace, ...summary });
});
