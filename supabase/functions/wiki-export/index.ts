// Kiel by Night · wiki-export v1.0
// Liefert das Wiki der Website (Kategorien und Seiten, auch versteckte) als JSON für den Abzug ins Brain (vtm-brain, Bereich „Website-Wiki“).
// Aufruf mit Lesetoken statt Anmeldung (Secret EXPORT_TOKEN, wie spielerkarte-export). Die Function kann nur LESEN, und nur wiki_categories und wiki_pages
// (Migration 20261219210000). Die Seiten der Website sind nicht durchgehend kanonisch; das Brain kennzeichnet sie entsprechend.
//
// Aufruf: GET <SUPABASE_URL>/functions/v1/wiki-export
//   Header: x-export-token: <EXPORT_TOKEN>
// Antwort: { format: "kbn-wiki/1", exported_at, categories, pages }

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
  const [c, p] = await Promise.all([
    sb.from("wiki_categories").select("id,name,sort,st_only").order("sort").order("name"),
    sb.from("wiki_pages").select("id,category_id,title,tags,body,st_only,kanonisch,created_at,updated_at").order("title"),
  ]);
  if (c.error) return json(500, { ok: false, error: c.error.message });
  if (p.error) return json(500, { ok: false, error: p.error.message });
  return json(200, { format: "kbn-wiki/1", exported_at: new Date().toISOString(), categories: c.data, pages: p.data });
});
