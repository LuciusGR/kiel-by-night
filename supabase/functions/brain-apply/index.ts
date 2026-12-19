// Kiel by Night · brain-apply v1.0
// Knopf „Ins Brain übernehmen“ der ST-Karte: startet den GitHub-Workflow „Brain-Übernahme“ (vtm-brain, brain-apply.yml).
// Der Workflow holt die offenen Vormerkungen über brain-changes, setzt sie in den Brain-Seiten um, committet, aktualisiert den Cache
// und meldet das Ergebnis zurück. Antwortet nur dem ST-Konto.
// Secrets: BRAIN_DISPATCH_TOKEN (GitHub-Token, fein abgestuft, nur Repo LuciusGR/vtm-brain, Recht „Actions: Read and write“).
// Optional: BRAIN_REPO (Standard LuciusGR/vtm-brain), BRAIN_WORKFLOW (Standard brain-apply.yml), BRAIN_REF (Standard main).
//
// Aufruf aus dem Browser: supabase.functions.invoke("brain-apply", { body: {} })

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const ALLOWED_ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "*";
const TOKEN = Deno.env.get("BRAIN_DISPATCH_TOKEN") ?? "";
const REPO = Deno.env.get("BRAIN_REPO") ?? "LuciusGR/vtm-brain";
const WORKFLOW = Deno.env.get("BRAIN_WORKFLOW") ?? "brain-apply.yml";
const REF = Deno.env.get("BRAIN_REF") ?? "main";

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
  if (!SUPABASE_URL || !ANON_KEY) return json(500, { error: "config_missing", message: "SUPABASE_URL/ANON_KEY fehlen in der Function-Umgebung" });

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "unauthorized" });
  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } });
  const { data: u, error: uErr } = await userClient.auth.getUser(auth.slice(7));
  if (uErr || !u?.user) return json(401, { error: "unauthorized" });
  const { data: isSt, error: stErr } = await userClient.rpc("is_st");
  if (stErr) return json(500, { error: "role_check_failed" });
  if (isSt !== true) return json(403, { error: "forbidden" });

  if (TOKEN.length < 20) return json(503, { ok: false, error: "dispatch_token_missing", message: "BRAIN_DISPATCH_TOKEN ist nicht gesetzt. Bis dahin: Workflow „Brain-Übernahme“ im Brain-Repo von Hand starten (Actions → Run workflow)." });
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: { Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "kbn-brain-apply", "Content-Type": "application/json" },
    body: JSON.stringify({ ref: REF }),
  });
  if (r.status !== 204) {
    const t = (await r.text()).slice(0, 300);
    return json(502, { ok: false, error: "dispatch_failed", message: "GitHub antwortet " + r.status + (r.status === 404 ? " (Repo oder Workflow nicht gefunden, oder das Token darf es nicht)" : r.status === 401 ? " (Token ungültig oder abgelaufen)" : "") + ". " + t });
  }
  return json(200, { ok: true, started: true });
});
