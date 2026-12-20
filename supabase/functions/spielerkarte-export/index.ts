// Kiel by Night · spielerkarte-export v1.2
// Liefert die Spielerkarte (Knoten und Kanten) als JSON für den regelmäßigen Abzug ins Brain (vtm-brain).
// Aufruf mit Lesetoken statt Anmeldung. Der Schlüssel liegt als Secret EXPORT_TOKEN hier und als GitHub-Secret im Brain-Repo, nie im Repo.
// Die Function kann nur LESEN, und nur player_map_nodes, player_map_edges und die Positionen (map_positions, scope player; Migrationen 20261217200000 und 20261219120000).
// Seit 1.1 ein Vollabzug (alle Spalten, Format kbn-spielerkarte/2), aus dem spielerkarte-restore die Karte 1:1 wiederherstellen kann.
// Seit 1.2 mit den verknüpften Dokumenten: document_links (scope player), die zugehörigen Zeilen aus documents und die Dateien als Base64
// (höchstens 3 MB je Datei, 12 MB gesamt; größere Dateien erscheinen ohne Inhalt mit file_skipped).
//
// Aufruf: GET <SUPABASE_URL>/functions/v1/spielerkarte-export
//   Header: x-export-token: <EXPORT_TOKEN>
// Antwort: { format: "kbn-spielerkarte/2", exported_at, nodes, edges, positions, document_links, documents }

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const EXPORT_TOKEN = Deno.env.get("EXPORT_TOKEN") ?? "";
const MIN_TOKEN = 32, MAX_FILE = 3_000_000, MAX_TOTAL = 12_000_000;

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

function b64(buf: ArrayBuffer): string {
  const u = new Uint8Array(buf); let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return json(405, { ok: false, error: "Nur GET." });
  if (EXPORT_TOKEN.length < MIN_TOKEN) return json(503, { ok: false, error: "EXPORT_TOKEN ist nicht gesetzt oder zu kurz." });
  if (!(await sameToken(req.headers.get("x-export-token") ?? "", EXPORT_TOKEN))) return json(401, { ok: false, error: "Nicht erlaubt." });

  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const [n, e, p] = await Promise.all([
    sb.from("player_map_nodes").select("id,label,type,sect,is_pc,tags,description,character_id,created_by,created_at,updated_at").order("id"),
    sb.from("player_map_edges").select("id,from_node,to_node,label,direction,description,created_by,created_at").order("id"),
    sb.from("map_positions").select("node_key,x,y,updated_at").eq("scope", "player").order("node_key"),
  ]);
  if (n.error) return json(500, { ok: false, error: n.error.message });
  if (e.error) return json(500, { ok: false, error: e.error.message });
  if (p.error) return json(500, { ok: false, error: p.error.message });

  // verknüpfte Dokumente (nur Verknüpfungen der Spielerkarte)
  const l = await sb.from("document_links").select("id,document_id,node_key,label,created_by,created_at").eq("scope", "player").order("id");
  if (l.error) return json(500, { ok: false, error: l.error.message });
  const docIds = [...new Set((l.data ?? []).map((x: any) => x.document_id))];
  let documents: any[] = [];
  if (docIds.length) {
    const d = await sb.from("documents").select("id,title,description,storage_path,file_name,content_type,size_bytes,draft,folder,tags,uploader_id,created_at").in("id", docIds).order("id");
    if (d.error) return json(500, { ok: false, error: d.error.message });
    let total = 0;
    for (const doc of d.data ?? []) {
      const out: any = { ...doc, file_b64: null };
      if (doc.size_bytes > MAX_FILE || total + doc.size_bytes > MAX_TOTAL) out.file_skipped = "zu groß für den Abzug";
      else {
        const f = await sb.storage.from("documents").download(doc.storage_path);
        if (f.error || !f.data) out.file_skipped = "Datei nicht lesbar: " + (f.error?.message ?? "leer");
        else { const buf = await f.data.arrayBuffer(); total += buf.byteLength; out.file_b64 = b64(buf); }
      }
      documents.push(out);
    }
  }
  return json(200, { format: "kbn-spielerkarte/2", exported_at: new Date().toISOString(), nodes: n.data, edges: e.data, positions: p.data, document_links: l.data, documents });
});
