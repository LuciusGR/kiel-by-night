// Kiel by Night · brain-import v2.0
// Nimmt die V5-Regelseiten { rules } aus dem Brain-Repo entgegen (GitHub-Workflow „Brain-Cache“, tools/brain-to-cache.mjs) für die Regelkarte
// und ersetzt sie in public.brain_cache (id = 1). Figuren und Beziehungen laufen seit 1.87.0 über st-karte-sync; npcs und rels in der
// Nutzlast werden ignoriert, der letzte Stand im Cache bleibt als Rückweg unverändert stehen. Aufruf mit Token statt Anmeldung.
// Der Schlüssel ist dasselbe Secret EXPORT_TOKEN wie bei spielerkarte-export (Supabase-Secret und GitHub-Secret im Brain-Repo), nie im Repo.
//
// Aufruf: POST <SUPABASE_URL>/functions/v1/brain-import
//   Header: x-export-token: <EXPORT_TOKEN>, Content-Type: application/json
//   Body: { "rules": [...] }
// Prüft Form und Größe (höchstens 4 MB, 600 Regelseiten) und verweigert eine leere Liste.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const EXPORT_TOKEN = Deno.env.get("EXPORT_TOKEN") ?? "";
const MIN_TOKEN = 32, MAX_BYTES = 4_000_000, MAX_RULES = 600;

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
  const rules = body?.rules;
  if (!Array.isArray(rules) || rules.length === 0 || rules.length > MAX_RULES) return json(400, { ok: false, error: "rules muss eine Liste mit 1 bis " + MAX_RULES + " Seiten sein." });
  if (!rules.every((r: any) => r && typeof r.slug === "string" && r.slug && typeof r.titel === "string" && typeof r.text === "string" && Array.isArray(r.quellen))) return json(400, { ok: false, error: "Jede Regelseite braucht slug, titel, text und quellen." });

  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const { data: old, error: readErr } = await sb.from("brain_cache").select("payload").eq("id", 1).maybeSingle();
  if (readErr) return json(500, { ok: false, error: readErr.message }); // sonst ginge der Rückweg verloren
  const payload = { npcs: [], rels: [], ...(old?.payload ?? {}), rules };
  const { error } = await sb.from("brain_cache").upsert({ id: 1, payload, fetched_at: new Date().toISOString() });
  if (error) return json(500, { ok: false, error: error.message });
  return json(200, { ok: true, rules: rules.length });
});
