// Kiel by Night · account-admin v1.0
// Kontoverwaltung für den Storyteller: Konto anlegen, Passwort setzen, sperren und entsperren, Konten auflisten.
// Antwortet nur dem ST-Konto (JWT + is_st()). Der Service-Schlüssel bleibt in der Function, nie im Browser.
// Konten sind Pseudo-Adressen <benutzername>@kbn.invalid; es werden keine Mails verschickt.
//
// Aufruf aus dem Browser: supabase.functions.invoke("account-admin", { body: { action, ... } })
//   { action: "list" }
//   { action: "create", username, password, display_name, role: "player"|"st", player_kind?: "basic"|"optional" }
//   { action: "set_password", id, password }
//   { action: "ban", id } / { action: "unban", id }
// Gesperrte Konten können sich nicht mehr anmelden; eine laufende Sitzung endet spätestens, wenn ihr Zugangstoken
// abläuft (höchstens eine Stunde). Löschen gibt es bewusst nicht (mit dem Konto verschwänden alle Inhalte).

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ALLOWED_ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "https://luciusgr.github.io";

const DOMAIN = "kbn.invalid", MIN_PW = 8, MAX_PW = 72, BAN = "876000h"; // rund 100 Jahre
const USER_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/, UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const cors = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (status: number, error: string, message: string) => json(status, { error, message });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) return fail(500, "config_missing", "SUPABASE_URL/ANON_KEY/SERVICE_ROLE_KEY fehlen in der Function-Umgebung");

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "unauthorized" });
  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } });
  const { data: u, error: uErr } = await userClient.auth.getUser(auth.slice(7));
  if (uErr || !u?.user) return json(401, { error: "unauthorized" });
  const { data: isSt, error: stErr } = await userClient.rpc("is_st");
  if (stErr) return json(500, { error: "role_check_failed" });
  if (isSt !== true) return json(403, { error: "forbidden" });
  const me = u.user.id;

  let b: any;
  try { b = await req.json(); } catch { return fail(400, "bad_json", "Kein gültiges JSON."); }
  if (!b || typeof b !== "object") return fail(400, "bad_request", "Anfrage fehlt.");
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const pwOk = (p: unknown) => typeof p === "string" && p.length >= MIN_PW && p.length <= MAX_PW;
  const pwMsg = `Das Passwort braucht ${MIN_PW} bis ${MAX_PW} Zeichen.`;

  switch (b.action) {
    case "list": {
      const out: unknown[] = [];
      for (let page = 1; page <= 10; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
        if (error) return fail(500, "list_failed", error.message);
        for (const x of data.users) {
          const email = String(x.email ?? "");
          out.push({
            id: x.id, username: email.split("@")[0], email_domain: email.split("@")[1] ?? "",
            banned: !!x.banned_until && Date.parse(x.banned_until) > Date.now(),
            last_sign_in_at: x.last_sign_in_at ?? null, created_at: x.created_at ?? null,
          });
        }
        if (data.users.length < 200) break;
      }
      return json(200, { users: out });
    }
    case "create": {
      const username = typeof b.username === "string" ? b.username.trim().toLowerCase() : "";
      const name = typeof b.display_name === "string" ? b.display_name.trim() : "";
      const role = b.role === "st" ? "st" : b.role === "player" ? "player" : "";
      const kind = b.player_kind === "optional" ? "optional" : "basic";
      if (!USER_RE.test(username)) return fail(400, "bad_username", "Benutzername: 3 bis 32 Zeichen, nur a–z, 0–9, Punkt, Bindestrich, Unterstrich, am Anfang Buchstabe oder Ziffer.");
      if (!name || name.length > 60) return fail(400, "bad_name", "Bitte einen Anzeigenamen (höchstens 60 Zeichen) eintragen.");
      if (!role) return fail(400, "bad_role", "Rolle muss „player“ oder „st“ sein.");
      if (!pwOk(b.password)) return fail(400, "bad_password", pwMsg);
      const { data: c, error: cErr } = await admin.auth.admin.createUser({ email: `${username}@${DOMAIN}`, password: b.password, email_confirm: true });
      if (cErr || !c?.user) {
        const taken = /already|registered|exists/i.test(cErr?.message ?? "");
        return fail(taken ? 409 : 500, taken ? "username_taken" : "create_failed", taken ? "Diesen Benutzernamen gibt es schon." : (cErr?.message ?? "Konto konnte nicht angelegt werden."));
      }
      const row: Record<string, unknown> = { id: c.user.id, display_name: name, role };
      if (role === "player") row.player_kind = kind;
      const { error: pErr } = await admin.from("profiles").insert(row);
      if (pErr) {
        await admin.auth.admin.deleteUser(c.user.id); // kein Konto ohne Profil zurücklassen
        return fail(500, "profile_failed", "Profil konnte nicht angelegt werden: " + pErr.message);
      }
      return json(200, { ok: true, id: c.user.id, username });
    }
    case "set_password": {
      if (typeof b.id !== "string" || !UUID_RE.test(b.id)) return fail(400, "bad_id", "Konto-ID fehlt oder ist ungültig.");
      if (!pwOk(b.password)) return fail(400, "bad_password", pwMsg);
      const { error } = await admin.auth.admin.updateUserById(b.id, { password: b.password });
      if (error) return fail(/not found/i.test(error.message) ? 404 : 500, "update_failed", error.message);
      return json(200, { ok: true });
    }
    case "ban":
    case "unban": {
      if (typeof b.id !== "string" || !UUID_RE.test(b.id)) return fail(400, "bad_id", "Konto-ID fehlt oder ist ungültig.");
      if (b.action === "ban" && b.id.toLowerCase() === me) return fail(400, "self_ban", "Das eigene Konto lässt sich nicht sperren.");
      const { error } = await admin.auth.admin.updateUserById(b.id, { ban_duration: b.action === "ban" ? BAN : "none" });
      if (error) return fail(/not found/i.test(error.message) ? 404 : 500, "update_failed", error.message);
      return json(200, { ok: true, banned: b.action === "ban" });
    }
    default:
      return fail(400, "bad_action", "Unbekannte Aktion.");
  }
});
