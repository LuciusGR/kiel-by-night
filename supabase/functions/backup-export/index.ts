// Kiel by Night · backup-export v2.0 (Vollsicherung, nur lesend)
// Liest Tabellen, Schema und Storage-Dateien vollständig aus, in einer nur-lesenden Verbindung. Abnehmer: Workflow
// `datensicherung.yml` im privaten Repo vtm-brain (täglich). Passwort-Hashes werden nie ausgegeben.
//
//   GET ?op=tables                 Liste aller Tabellen mit Zeilenzahl
//   GET ?op=schema                 Spalten, Policies, Funktionen, Trigger, Indizes, Rechte
//   GET ?op=table&name=public.x    Zeilen als JSON-Liste (auth.users ohne encrypted_password)
//   GET ?op=files                  Liste der Storage-Dateien
//   GET ?op=file&bucket=b&path=p   Datei im Original
// Header: x-export-token: <EXPORT_TOKEN>

import postgres from "npm:postgres@3.4.4";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const DB_URL = Deno.env.get("SUPABASE_DB_URL") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const EXPORT_TOKEN = Deno.env.get("EXPORT_TOKEN") ?? "";
const SCHEMAS = ["public", "auth", "storage", "kbn_admin", "supabase_migrations"];
// flüchtige Anmeldedaten: werden nicht gesichert
const SKIP = new Set(["auth.sessions", "auth.refresh_tokens", "auth.one_time_tokens", "auth.flow_state", "auth.mfa_challenges", "auth.saml_relay_states", "auth.audit_log_entries",
  // enthalten Geheimnisse (Faktoren, Wiederherstellungscodes, Client-Secrets, Token): nicht gesichert
  "auth.mfa_factors", "auth.mfa_recovery_codes", "auth.mfa_recovery_code_sets", "auth.webauthn_credentials", "auth.webauthn_challenges", "auth.oauth_clients", "auth.oauth_authorizations", "auth.oauth_consents", "auth.oauth_client_states", "auth.scim_tokens"]);
const USER_SECRETS = ["encrypted_password", "confirmation_token", "recovery_token", "email_change_token_new", "email_change_token_current", "reauthentication_token", "phone_change_token"];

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
  if (req.method !== "GET") return json(405, { ok: false, error: "Nur GET." });
  if (EXPORT_TOKEN.length < 32) return json(503, { ok: false, error: "EXPORT_TOKEN fehlt." });
  if (!(await sameToken(req.headers.get("x-export-token") ?? "", EXPORT_TOKEN))) return json(401, { ok: false, error: "Nicht erlaubt." });
  const q = new URL(req.url).searchParams;
  const op = q.get("op") ?? "";
  const sql = postgres(DB_URL, { max: 1, prepare: false, connection: { default_transaction_read_only: "on" } });
  try {
    if (op === "tables") {
      const t = await sql`select table_schema s, table_name n from information_schema.tables where table_type='BASE TABLE' and table_schema in ('public','auth','storage','kbn_admin','supabase_migrations') order by 1,2`;
      const out = [];
      for (const r of t) {
        const name = `${r.s}.${r.n}`;
        if (SKIP.has(name)) { out.push({ name, skipped: true }); continue; }
        const c = await sql.unsafe(`select count(*)::int c from "${r.s}"."${r.n}"`);
        out.push({ name, rows: c[0].c });
      }
      return json(200, { ok: true, tables: out });
    }
    if (op === "schema") {
      const cols = await sql`select table_schema, table_name, column_name, ordinal_position, data_type, udt_name, is_nullable, column_default from information_schema.columns where table_schema in ('public','auth','storage','kbn_admin','supabase_migrations') order by 1,2,4`;
      const policies = await sql`select * from pg_policies order by schemaname, tablename, policyname`;
      const fns = await sql`select n.nspname schema, p.proname name, pg_get_functiondef(p.oid) def from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','kbn_admin') and p.prokind in ('f','p') order by 1,2`;
      const triggers = await sql`select n.nspname s, c.relname t, tg.tgname trigger_name, pg_get_triggerdef(tg.oid) def from pg_trigger tg join pg_class c on c.oid=tg.tgrelid join pg_namespace n on n.oid=c.relnamespace where not tg.tgisinternal and n.nspname in ('public','auth','storage','kbn_admin','supabase_migrations') order by 1,2,3`;
      const indexes = await sql`select schemaname, tablename, indexname, indexdef from pg_indexes where schemaname in ('public','auth','storage','kbn_admin','supabase_migrations') order by 1,2,3`;
      const rls = await sql`select n.nspname s, c.relname t, c.relrowsecurity rls, c.relforcerowsecurity forced from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and n.nspname in ('public','auth','storage','kbn_admin','supabase_migrations')`;
      const grants = await sql`select table_schema, table_name, grantee, privilege_type from information_schema.role_table_grants where table_schema in ('public','auth','storage','kbn_admin','supabase_migrations') and grantee in ('anon','authenticated','service_role') order by 1,2,3,4`;
      const buckets = await sql`select * from storage.buckets`;
      const exts = await sql`select extname, extversion from pg_extension order by 1`;
      return json(200, { ok: true, columns: cols, policies, functions: fns, triggers, indexes, rls, grants, buckets, extensions: exts });
    }
    if (op === "table") {
      const name = q.get("name") ?? "";
      const m = name.match(/^([a-z_]+)\.([a-z_0-9]+)$/);
      if (!m || !SCHEMAS.includes(m[1]) || SKIP.has(name)) return json(400, { ok: false, error: "Tabelle nicht erlaubt." });
      const rows = await sql.unsafe(`select to_jsonb(t) j from "${m[1]}"."${m[2]}" t`);
      let list = rows.map((r: any) => r.j);
      if (name === "auth.users") list = list.map((u: any) => { const r = { ...u }; for (const k of USER_SECRETS) delete r[k]; return r; });
      return json(200, { ok: true, name, rows: list });
    }
    const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
    if (op === "files") {
      const f = await sql`select bucket_id, name, (metadata->>'size')::bigint size, metadata->>'mimetype' mimetype, metadata->>'eTag' etag from storage.objects order by 1,2`;
      return json(200, { ok: true, files: f });
    }
    if (op === "file") {
      const { data, error } = await sb.storage.from(q.get("bucket") ?? "").download(q.get("path") ?? "");
      if (error || !data) return json(404, { ok: false, error: error?.message ?? "nicht gefunden" });
      return new Response(data, { status: 200, headers: { "Content-Type": "application/octet-stream" } });
    }
    return json(400, { ok: false, error: "op unbekannt." });
  } catch (e) {
    return json(500, { ok: false, error: String((e as Error)?.message ?? e) });
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {});
  }
});
