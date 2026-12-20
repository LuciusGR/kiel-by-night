// Kiel by Night · brain-proxy v1.1 (löst notion-proxy ab; v1.1: Teil „rules“ für die Regelkarte)
// Liefert NPCs und Beziehungen der ST-Karte aus public.brain_cache (Quelle: Brain-Repo, Seiten wiki/figuren und wiki/beziehungen).
// Antwortet nur dem ST-Konto. Gleiche Antwort wie früher notion-proxy: { npcs, rels, fetched_at, source: "brain" }.
// Body `{ part: "rules" }` liefert stattdessen die V5-Regelseiten der Regelkarte im Spielabend: { rules, fetched_at, source: "brain" }.
// Die Regelseiten sind nicht Teil der Standardantwort, damit die ST-Karte nicht mit ~1 MB Regeltext belastet wird.
// `refresh` wird angenommen und ignoriert: Es gibt nichts nachzuladen, das Brain schiebt per brain-import selbst nach.
//
// Aufruf aus dem Browser: supabase.functions.invoke("brain-proxy", { body: { refresh: false } })

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ALLOWED_ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "*";

const cors = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) return json(500, { error: "config_missing", message: "SUPABASE_URL/ANON_KEY/SERVICE_ROLE_KEY fehlen in der Function-Umgebung" });

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "unauthorized" });

  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } });
  const { data: u, error: uErr } = await userClient.auth.getUser(auth.slice(7));
  if (uErr || !u?.user) return json(401, { error: "unauthorized" });
  const { data: isSt, error: stErr } = await userClient.rpc("is_st");
  if (stErr) return json(500, { error: "role_check_failed" });
  if (isSt !== true) return json(403, { error: "forbidden" });

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const { data, error } = await admin.from("brain_cache").select("payload, fetched_at").eq("id", 1).maybeSingle();
  if (error) return json(500, { error: "cache_failed", message: error.message });
  if (!data) return json(404, { error: "brain_empty", message: "Das Brain hat noch keine Daten geliefert (brain_cache leer). Workflow „Brain-Cache“ im Brain-Repo starten." });
  let part = "";
  try { part = String((await req.json())?.part ?? ""); } catch (_) { /* Body ist optional */ }
  const { rules, ...rest } = data.payload ?? {};
  if (part === "rules") {
    if (!Array.isArray(rules) || rules.length === 0) return json(404, { error: "rules_empty", message: "Das Brain hat noch keine Regelseiten geliefert. Workflow „Brain-Cache“ im Brain-Repo starten (Schema 1.7.0 oder neuer)." });
    return json(200, { rules, fetched_at: data.fetched_at, source: "brain" });
  }
  return json(200, { ...rest, fetched_at: data.fetched_at, source: "brain" });
});
