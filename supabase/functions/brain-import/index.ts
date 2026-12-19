// Kiel by Night · brain-import v1.0
// Nimmt die Nutzlast { npcs, rels } aus dem Brain-Repo entgegen (GitHub-Workflow „Brain-Cache“, tools/brain-to-cache.mjs)
// und ersetzt damit public.brain_cache (id = 1). Aufruf mit Token statt Anmeldung.
// Der Schlüssel ist dasselbe Secret EXPORT_TOKEN wie bei spielerkarte-export (Supabase-Secret und GitHub-Secret im Brain-Repo), nie im Repo.
//
// Aufruf: POST <SUPABASE_URL>/functions/v1/brain-import
//   Header: x-export-token: <EXPORT_TOKEN>, Content-Type: application/json
//   Body: { "npcs": [...], "rels": [...] }
// Prüft Form und Größe (höchstens 2 MB, 500 Figuren, 3000 Kanten) und verweigert eine Nutzlast ohne Figuren.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const EXPORT_TOKEN = Deno.env.get("EXPORT_TOKEN") ?? "";
const MIN_TOKEN = 32, MAX_BYTES = 2_000_000, MAX_NPCS = 500, MAX_RELS = 3000;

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
  if (req.method !== "POST") return json(405, { ok: false, error: "Nur POST." });
  if (EXPORT_TOKEN.length < MIN_TOKEN) return json(503, { ok: false, error: "EXPORT_TOKEN ist nicht gesetzt oder zu kurz." });
  if (!(await sameToken(req.headers.get("x-export-token") ?? "", EXPORT_TOKEN))) return json(401, { ok: false, error: "Nicht erlaubt." });

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return json(413, { ok: false, error: "Nutzlast zu groß." });
  let body: any;
  try { body = JSON.parse(raw); } catch { return json(400, { ok: false, error: "Kein gültiges JSON." }); }
  const npcs = body?.npcs, rels = body?.rels;
  if (!Array.isArray(npcs) || !Array.isArray(rels)) return json(400, { ok: false, error: "npcs und rels müssen Listen sein." });
  if (npcs.length === 0 || npcs.length > MAX_NPCS || rels.length > MAX_RELS) return json(400, { ok: false, error: "Anzahl außerhalb der Grenzen." });
  if (!npcs.every((n: any) => n && typeof n.id === "string" && n.id && typeof n.name === "string")) return json(400, { ok: false, error: "Jede Figur braucht id und name." });
  if (!rels.every((r: any) => r && typeof r.id === "string" && r.id && Array.isArray(r.vonIds) && Array.isArray(r.nachIds))) return json(400, { ok: false, error: "Jede Kante braucht id, vonIds und nachIds." });

  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const { error } = await sb.from("brain_cache").upsert({ id: 1, payload: { npcs, rels }, fetched_at: new Date().toISOString() });
  if (error) return json(500, { ok: false, error: error.message });
  return json(200, { ok: true, npcs: npcs.length, rels: rels.length });
});
