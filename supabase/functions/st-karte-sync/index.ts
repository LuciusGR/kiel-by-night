// Kiel by Night · st-karte-sync v1.0
// Schnittstelle für den Abgleich der ST-Karte (Figuren, Beziehungen) mit dem Brain-Repo. Gegenstück: tools/st-karte-sync.mjs und der
// Workflow „ST-Karte abgleichen“ in vtm-brain. Der Abgleich selbst (Drei-Wege-Vergleich) läuft dort, hier wird nur gelesen und geschrieben.
//   GET  → { format: "kbn-st-karte/1", exported_at, figures, relations, state }   (auch archivierte Zeilen, mit archived_at)
//   POST { format, figures: [{ id, expect, archived, set }], relations: [...], log: [...], summary } → { ok, written, logged }
//        409, wenn eine Zeile seit dem Lesen geändert wurde: Dann ist nichts geschrieben und der Abgleich beginnt neu.
// Aufruf mit Token statt Anmeldung: Header x-export-token = Secret EXPORT_TOKEN (wie wiki-export und brain-import), nie im Repo.
// Lesen und Schreiben gehen nur über st_sync_export() und st_sync_apply(); gelöscht wird nie, nur archiviert.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const EXPORT_TOKEN = Deno.env.get("EXPORT_TOKEN") ?? "";
const MIN_TOKEN = 32, MAX_BYTES = 4_000_000, MAX_FIGURES = 500, MAX_RELATIONS = 3000, FORMAT = "kbn-st-karte/1";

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
    const r = await sb.rpc("st_sync_export");
    return r.error ? json(500, { ok: false, error: r.error.message }) : json(200, r.data);
  }

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return json(413, { ok: false, error: "Nutzlast zu groß." });
  let body: any;
  try { body = JSON.parse(raw); } catch { return json(400, { ok: false, error: "Kein gültiges JSON." }); }
  if (body?.format !== FORMAT) return json(400, { ok: false, error: `Format ${FORMAT} erwartet.` });
  for (const [k, max] of [["figures", MAX_FIGURES], ["relations", MAX_RELATIONS], ["log", 5000]] as [string, number][]) {
    if (!Array.isArray(body[k]) || body[k].length > max) return json(400, { ok: false, error: `${k} muss eine Liste mit höchstens ${max} Einträgen sein.` });
  }
  const r = await sb.rpc("st_sync_apply", { p: { format: FORMAT, figures: body.figures, relations: body.relations, log: body.log, summary: body.summary ?? {} } });
  if (r.error) return json(r.error.code === "40001" ? 409 : 400, { ok: false, error: r.error.message });
  return json(200, r.data);
});
