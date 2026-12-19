// Kiel by Night · brain-changes v1.0
// Schnittstelle zwischen Website und Brain-Workflow „Brain-Übernahme“ (vtm-brain, tools/brain-apply.mjs).
//   GET  → { format: "kbn-brain-changes/1", changes: [offene Vormerkungen aus st_map_changes] }
//   POST { results: [{ id, status: "ok"|"konflikt"|"fehler", note }] } → "ok" setzt die Vormerkung auf applied, sonst bleibt sie offen mit Hinweis in note
// Aufruf mit Token statt Anmeldung: Header x-export-token = Secret EXPORT_TOKEN (wie spielerkarte-export und brain-import), nie im Repo.
// Schreibt nur in st_map_changes (status, applied_at, note) und nur Zeilen, die noch pending sind.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const EXPORT_TOKEN = Deno.env.get("EXPORT_TOKEN") ?? "";
const MIN_TOKEN = 32, MAX_RESULTS = 500, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

Deno.serve(async (req: Request) => {
  if (req.method !== "GET" && req.method !== "POST") return json(405, { ok: false, error: "Nur GET oder POST." });
  if (EXPORT_TOKEN.length < MIN_TOKEN) return json(503, { ok: false, error: "EXPORT_TOKEN ist nicht gesetzt oder zu kurz." });
  if (!(await sameToken(req.headers.get("x-export-token") ?? "", EXPORT_TOKEN))) return json(401, { ok: false, error: "Nicht erlaubt." });
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  if (req.method === "GET") {
    const r = await sb.from("st_map_changes").select("id,kind,target,target_label,payload,before,created_at").eq("status", "pending").order("created_at");
    if (r.error) return json(500, { ok: false, error: r.error.message });
    return json(200, { format: "kbn-brain-changes/1", exported_at: new Date().toISOString(), changes: r.data });
  }

  let body: any;
  try { body = JSON.parse(await req.text()); } catch { return json(400, { ok: false, error: "Kein gültiges JSON." }); }
  const results = body?.results;
  if (!Array.isArray(results) || results.length > MAX_RESULTS) return json(400, { ok: false, error: "results muss eine Liste sein (höchstens " + MAX_RESULTS + ")." });
  for (const x of results) {
    if (!x || typeof x.id !== "string" || !UUID.test(x.id) || !["ok", "konflikt", "fehler"].includes(x.status)) return json(400, { ok: false, error: "Jedes Ergebnis braucht id (UUID) und status ok, konflikt oder fehler." });
  }
  const done: string[] = [], open: string[] = [];
  const now = new Date().toISOString();
  for (const x of results) {
    const text = String(x.note ?? "").slice(0, 500);
    const q = x.status === "ok"
      ? sb.from("st_map_changes").update({ status: "applied", applied_at: now, note: "" }).eq("id", x.id).eq("status", "pending")
      : sb.from("st_map_changes").update({ note: (x.status === "konflikt" ? "Konflikt: " : "Fehler: ") + text }).eq("id", x.id).eq("status", "pending");
    const r = await q;
    if (r.error) return json(500, { ok: false, error: r.error.message, applied: done, open });
    (x.status === "ok" ? done : open).push(x.id);
  }
  return json(200, { ok: true, applied: done, open });
});
