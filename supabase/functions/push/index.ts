// Kiel by Night · push v1.1 (v1.0 seit 1.68.0; v1.1: VAPID_SUBJECT darf eine bloße E-Mail-Adresse sein, Fehler kommen mit CORS zurück)
// Push-Benachrichtigungen per Web Push (VAPID). Aufruf aus dem Browser mit Anmeldung (POST, Authorization: Bearer <Sitzung>):
//   { action: "key" }                          → { key }  öffentlicher VAPID-Schlüssel (jedes Mitglied)
//   { action: "test" }                         → schickt eine Probe an die eigenen Geräte (jedes Mitglied)
//   { action: "session", number: <int> }       → Meldung „Session N …“ an alle, die die Session sehen dürfen (nur ST)
// Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (erzeugen mit `node tools/vapid-keys.mjs`), optional VAPID_SUBJECT (https- oder mailto-Adresse).
// Abgelaufene Geräte (404/410) werden gelöscht. Es werden nur Titel und kurzer Text verschickt, keine Spielinhalte.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const SUBJECT_FALLBACK = "https://github.com/LuciusGR/kiel-by-night";
// VAPID verlangt eine https- oder mailto-Adresse. Eine bloße E-Mail-Adresse bekommt „mailto:“, alles andere Unbrauchbare fällt auf den Standard zurück.
const subject = (raw: string) => { const v = raw.trim(); if (/^(https:\/\/|mailto:)\S+$/.test(v)) return v; if (/^[^\s@:]+@[^\s@:]+$/.test(v)) return "mailto:" + v; return SUBJECT_FALLBACK; };
const VAPID_SUBJECT = subject(Deno.env.get("VAPID_SUBJECT") ?? "");
const ALLOWED_ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "https://luciusgr.github.io";

const cors = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const fmtDate = (d: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d); return m ? `${m[3]}.${m[2]}.${m[1]}` : d; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) return json(500, { error: "config_missing" });
  if (VAPID_PUBLIC.length < 40 || VAPID_PRIVATE.length < 20) return json(503, { error: "vapid_missing", message: "VAPID_PUBLIC_KEY und VAPID_PRIVATE_KEY sind nicht gesetzt." });

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "unauthorized" });
  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } });
  const { data: u, error: uErr } = await userClient.auth.getUser(auth.slice(7));
  if (uErr || !u?.user) return json(401, { error: "unauthorized" });
  const { data: isMember } = await userClient.rpc("is_member");
  if (isMember !== true) return json(403, { error: "forbidden" });
  const uid = u.user.id;

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch (_) { /* leer */ }
  const action = String(body.action ?? "");
  if (action === "key") return json(200, { key: VAPID_PUBLIC });

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  let targets: { id: string; endpoint: string; p256dh: string; auth: string }[] = [];
  let payload: { title: string; body: string; url: string; tag: string };

  if (action === "test") {
    const { data, error } = await admin.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", uid);
    if (error) return json(500, { error: "read_failed", message: error.message });
    targets = data ?? [];
    payload = { title: "Kiel by Night", body: "Benachrichtigungen funktionieren.", url: "#start", tag: "kbn-test" };
  } else if (action === "session") {
    const { data: isSt } = await userClient.rpc("is_st");
    if (isSt !== true) return json(403, { error: "forbidden" });
    const n = Number(body.number);
    if (!Number.isInteger(n) || n < 1) return json(400, { error: "bad_number" });
    const { data: s, error: sErr } = await admin.from("sessions").select("number,title,play_date").eq("number", n).maybeSingle();
    if (sErr) return json(500, { error: "read_failed", message: sErr.message });
    if (!s) return json(404, { error: "no_session" });
    const { data, error } = await admin.rpc("push_recipients", { n, except_user: uid });
    if (error) return json(500, { error: "recipients_failed", message: error.message });
    targets = data ?? [];
    const when = s.play_date ? " am " + fmtDate(s.play_date) : "";
    payload = { title: "Session " + n + (s.title ? ": " + String(s.title).slice(0, 60) : ""), body: "Neue Session" + when + ". Bitte zu- oder absagen.", url: "#sessions", tag: "kbn-session-" + n };
  } else return json(400, { error: "bad_action" });

  try { webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE); }
  catch (e) { return json(500, { error: "vapid_invalid", message: "VAPID-Schlüssel oder -Absender ungültig: " + (e instanceof Error ? e.message : String(e)) }); }
  const msg = JSON.stringify(payload);
  let sent = 0, failed = 0; const gone: string[] = [];
  await Promise.all(targets.map(async t => {
    try {
      await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, msg, { TTL: 86400 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(t.id); else failed++;
    }
  }));
  if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
  return json(200, { ok: true, devices: targets.length, sent, failed, removed: gone.length });
});
