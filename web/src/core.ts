// Kiel by Night · Zustand, Supabase-Client, Router
import { render as renderNode } from "preact";
import type { ComponentChild } from "preact";
import { createClient } from "./supabase_client.ts";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.ts";
import { h, toast, errMsg, ask } from "./lib.ts";
import type { Database } from "./db.types.ts";
import type { Insert, Row, TableName, Update } from "./types.ts";

export type Profile = Pick<Row<"profiles">, "id" | "display_name" | "role" | "player_kind" | "hidden">;
export type Character = Row<"characters">;

// Wird die Seite verborgen (Tab zu, App gewechselt, Handy gesperrt), schicken die Ansichten offene Änderungen sofort (onHide in lib.js).
// Diese Anfragen bekommen keepalive, damit der Browser sie auch nach dem Schließen zu Ende führt (Grenze 64 KB, größere gehen normal).
const keepaliveFetch = (input: RequestInfo | URL, init: RequestInit = {}) => {
  const body = init.body, m = (init.method || "GET").toUpperCase();
  const small = typeof body === "string" && body.length < 60000;
  return fetch(input, typeof document !== "undefined" && document.visibilityState === "hidden" && m !== "GET" && small ? { ...init, keepalive: true } : init);
};
export const sb = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  global: { fetch: keepaliveFetch },
});

export interface User { id: string; email?: string }
export type RouteArg = Record<string, string | number | boolean | null | undefined>;
interface State {
  user: User; isST: boolean; isOptional: boolean; profiles: Map<string, Profile>; chars: Character[]; pending: Character[];
  view: string; arg: RouteArg | null; route: string; cleanups: (() => unknown)[]; lastVisit: string | null;
}
export const S: State = {
  user: null as unknown as User,          // auth user
  isST: false,
  profiles: new Map(), // id -> {id, display_name, role}
  chars: [],           // freigegebene Charaktere (status approved), sortiert; ausgeblendete nur für Besitzer und ST (RLS)
  pending: [],         // Entwürfe und eingereichte Charaktere, die der Fall betrifft (eigene; beim ST die eingereichten aller)
  view: "start", arg: null, route: "",
  cleanups: [], isOptional: false,
  lastVisit: null,     // Zeitpunkt des vorigen Besuchs (für „Neu seit deinem letzten Besuch“)
};

// ---------- gemeinsame Daten ----------
export async function loadProfiles() {
  const { data, error } = await sb.from("profiles").select("id, display_name, role, player_kind, hidden");
  if (error) throw error;
  S.profiles = new Map(data.map(p => [p.id, p]));
  const me = S.profiles.get(S.user.id);
  S.isST = !!me && me.role === "st";
  S.isOptional = !!me && me.role !== "st" && me.player_kind === "optional"; // sieht nur Sessions, zu denen der ST sie hinzugefügt hat
}
export async function loadChars() {
  const { data, error } = await sb.from("characters").select("*").order("sort").order("name");
  if (error) throw error;
  // Zeilen ohne status (Datenbank ohne Migration 1.24) gelten als freigegeben
  // Die Datenbank (RLS) liefert fremde Entwürfe und ausgeblendete Charaktere gar nicht erst. Der Filter hier ist ein zweiter Riegel.
  const seen = (c: Character) => S.isST ? statusOf(c) !== "draft" || c.owner_id === S.user.id : c.owner_id === S.user.id || (statusOf(c) === "approved" && !isHidden(c));
  const rows = data.filter(seen);
  S.chars = rows.filter(c => statusOf(c) === "approved");
  S.pending = rows.filter(c => statusOf(c) !== "approved");
}
export const statusOf = (c: Pick<Character, "status">): string => c.status || "approved";
export const isHidden = (c: Pick<Character, "visible">): boolean => c.visible === false;

export function personName(uid: string | null | undefined): string {
  const p = S.profiles.get(uid || "");
  return (p && p.display_name) || (uid === S.user?.id ? "Du" : "Unbekannt");
}
// Schlüssel für Entwürfe: je Konto getrennt
export const draftKey = (...parts: (string | number)[]): string => [S.user ? S.user.id : "anon", ...parts].join(":");
export function charOf(uid: string | null | undefined): Character | null { return S.chars.find(c => c.owner_id === uid) || null; }
// Anzeige "Charakter (Person)" bzw. "Storyteller"
export function authorName(uid: string | null | undefined): string {
  if (!uid) return "";
  const p = S.profiles.get(uid);
  if (p && p.role === "st") return "Storyteller";
  const c = charOf(uid);
  return c ? c.name : personName(uid);
}

// ---------- Router ----------
type ViewFn = (main: HTMLElement) => unknown;
const views: Record<string, ViewFn> = {};
export function registerView(name: string, fn: ViewFn): void { views[name] = fn; }
export function onCleanup<F extends () => unknown>(fn: F): F { S.cleanups.push(fn); return fn; }

let navRenderer = () => {};
export function setNavRenderer(fn: () => void): void { navRenderer = fn; }

// Adressen: "#bereich" oder "#bereich/schlüssel" (Bogen, Wiki-Seite, Session, Chronik …). So funktionieren die
// Zurück-Taste, Neuladen (F5) und Links auf einzelne Einträge. Der Schlüssel ist je Bereich genau ein Feld von S.arg.
const ROUTE_KEY: Record<string, string> = { chars: "id", chronicles: "id", create: "id", wiki: "page", sessions: "session", st: "tab", scenes: "mode", search: "q", private: "id", play: "session" };
export function toHash(view: string, arg?: RouteArg | null): string {
  const k = ROUTE_KEY[view], v = k && arg ? arg[k] : null;
  return "#" + view + (v != null && v !== "" ? "/" + encodeURIComponent(v) : "");
}
export function parseHash(hash: string): { view: string; arg: RouteArg | null } {
  const [view, ...rest] = String(hash || "").replace(/^#/, "").split("/");
  const k = ROUTE_KEY[view]; let val: string | number | null = null;
  try { val = rest.length ? decodeURIComponent(rest.join("/")) : null; } catch (_) {}
  if ((view === "sessions" || view === "play") && val != null) { val = Number(val); if (!Number.isInteger(val) || val < 1) val = null; }
  return { view, arg: k && val != null && val !== "" ? { [k]: val } : null };
}

// Bereich wechseln. Jeder Wechsel legt einen Eintrag im Verlauf an (Zurück-Taste), außer mit { replace: true }.
// Ein Bereich kann das Verlassen abfangen (z. B. offene XP-Buchung am Bogen). Die Prüfung bekommt das Ziel und gibt false zurück,
// wenn sie das Verlassen selbst übernimmt (Dialog); sie ruft go danach mit { force: true } erneut auf.
export interface GoOptions { replace?: boolean; force?: boolean }
type LeaveGuard = (view: string, arg?: RouteArg | null, opts?: GoOptions) => boolean | void;
let leaveGuard: LeaveGuard | null = null;
export function setLeaveGuard(fn: LeaveGuard | null): void { leaveGuard = fn; }
export function go(view: string, arg?: RouteArg | null, opts?: GoOptions): void {
  if (leaveGuard && !(opts && opts.force) && leaveGuard(view, arg, opts) === false) {
    if (S.route && location.hash !== S.route) history.pushState(null, "", S.route);   // Zurück-Taste: Adresse zurücksetzen
    return;
  }
  leaveGuard = null;
  leaveView();
  S.view = view; S.arg = arg || null;
  const hash = toHash(view, S.arg);
  if (location.hash !== hash) history[opts && opts.replace ? "replaceState" : "pushState"](null, "", hash);
  S.route = hash;
  navRenderer();
  render();
  window.scrollTo(0, 0);
}
// Adresse innerhalb eines Bereichs nachführen (z. B. gewählte Wiki-Seite), ohne neu zu zeichnen.
// push = true legt einen Verlaufseintrag an, sonst wird der aktuelle ersetzt.
// view nennt den Bereich, der die Adresse setzt: Ist inzwischen ein anderer Bereich offen (spät fertiges Laden), passiert nichts.
export function setRoute(arg: RouteArg | null, push?: boolean, view?: string): void {
  if (view && view !== S.view) return;
  const hash = toHash(S.view, arg);
  if (location.hash !== hash) history[push ? "pushState" : "replaceState"](null, "", hash);
  S.route = hash;
}
function leaveView(): void {
  for (const f of S.cleanups) { try { f(); } catch (_) {} }
  S.cleanups = [];
}
// Statt eines Bereichs etwas anderes im Inhalt zeigen (Anmeldung, Fehler beim Start)
export function showMain(node: ComponentChild): void {
  const m = document.getElementById("main")!;
  leaveView(); m.replaceChildren(); renderNode(node, m); onCleanup(() => renderNode(null, m));
}
export function render(): void {
  const m = document.getElementById("main")!;
  m.replaceChildren();
  const fn = views[S.view] || views.start;
  const done = startBusy();
  Promise.resolve().then(() => fn(m)).then(done, e => {
    done();
    console.error(e);
    m.append(h("div", { class: "notice bad" }, "Bereich konnte nicht geladen werden: " + ((e && e.message) || e)));
  });
}
// Ladebalken unter der Kopfzeile, solange ein Bereich seine Daten holt (erst nach 150 ms, damit er bei schnellen Wechseln nicht flackert).
// Liefert die Funktion zum Beenden; der Balken verschwindet mit dem letzten offenen Laden.
let busy = 0;
export function startBusy(): () => void {
  const bar = document.getElementById("loadbar"); let open = true; busy++;
  const t = setTimeout(() => bar?.classList.add("on"), 150);
  return () => { if (!open) return; open = false; clearTimeout(t); if (--busy === 0) bar?.classList.remove("on"); };
}

// ---------- Speichern und Löschen mit Netz ----------
// Tabellen mit id und updated_at, deren Einträge mehrere Personen ändern können. Der Client kennt den Tabellennamen erst zur Laufzeit,
// deshalb prüft hier die Signatur, dass Zeile und Änderung zur Tabelle passen.
type EditTable = "wiki_pages" | "private_notes" | "session_notes";
interface AnyTable {
  update(v: object): AnyQuery; insert(v: object): AnyQuery; delete(): AnyQuery; select(c: string): AnyQuery;
}
interface AnyQuery extends PromiseLike<{ data: { id: string }[] | null; error: { message: string; code?: string } | null }> { eq(k: string, v: unknown): AnyQuery; select(c: string): AnyQuery }
const table = (name: TableName) => sb.from(name) as unknown as AnyTable;

// Speichert nur, wenn der Eintrag seit dem Laden unverändert ist (Vergleich über updated_at). Hat inzwischen jemand
// anderes gespeichert, fragt ein Dialog, ob überschrieben werden soll. Liefert true, wenn gespeichert wurde.
export async function saveChecked<T extends EditTable>(name: T, row: { id: string; updated_at?: string }, patch: Update<T>, okMsg?: string): Promise<boolean> {
  let q = table(name).update(patch).eq("id", row.id);
  if (row.updated_at) q = q.eq("updated_at", row.updated_at);
  const first = await q.select("id");
  if (first.error) { toast(errMsg(first.error), true); throw first.error; }
  if (first.data && first.data.length) { if (okMsg) toast(okMsg); return true; }
  const cur = await table(name).select("id, updated_at").eq("id", row.id);
  if (cur.error || !cur.data?.length) { toast("Der Eintrag wurde inzwischen gelöscht oder du darfst ihn nicht ändern. Dein Text bleibt hier stehen.", true); return false; }
  if (!(await ask("Inzwischen geändert", "Jemand anderes hat diesen Eintrag gespeichert, während du geschrieben hast. Überschreibst du, geht dessen Änderung verloren. Mit „Abbrechen“ bleibt dein Text im Editor stehen, du kannst ihn kopieren und die Seite neu laden.", "Mit meinem Text überschreiben"))) return false;
  const second = await table(name).update(patch).eq("id", row.id).select("id");
  if (second.error) { toast(errMsg(second.error), true); throw second.error; }
  if (!second.data || !second.data.length) { toast("Keine Berechtigung für diese Aktion.", true); return false; }
  if (okMsg) toast(okMsg);
  return true;
}
// Löscht einen Eintrag und bietet acht Sekunden lang "Rückgängig" an (legt die Zeile unverändert wieder an).
export async function deleteWithUndo<T extends EditTable>(name: T, row: Row<T> & Insert<T> & { id: string }, after?: () => unknown): Promise<void> {
  const { error } = await table(name).delete().eq("id", row.id);
  if (error) { toast(errMsg(error), true); throw error; }
  toast("Gelöscht.", false, { label: "Rückgängig", run: async () => {
    let r = await table(name).insert(row);
    // Fremde Wiki-Seite (ST hat gelöscht): Anlegen verlangt den eigenen Namen als Ersteller
    if (r.error && "created_by" in row && row.created_by !== S.user.id) r = await table(name).insert({ ...row, created_by: S.user.id });
    if (r.error) { toast("Wiederherstellen ging nicht: " + errMsg(r.error), true); return; }
    toast("Wiederhergestellt."); if (after) await after();
  } });
}

// ---------- Live ----------
// Meldet Änderungen anderer an den genannten Tabellen (Supabase Realtime, gebündelt nach 400 ms). Liefert die Abmeldung;
// ohne Realtime für die Tabelle kommt schlicht nie ein Ereignis.
export function subscribeTables(name: string, tables: TableName[], onChange: () => unknown): () => void {
  let t: ReturnType<typeof setTimeout> | undefined, ch = sb.channel(name);
  const ping = () => { clearTimeout(t); t = setTimeout(() => { Promise.resolve(onChange()).catch(() => {}); }, 400); };
  for (const table of tables) ch = ch.on("postgres_changes", { event: "*", schema: "public", table }, ping);
  ch.subscribe();
  return () => { clearTimeout(t); try { sb.removeChannel(ch); } catch (_) {} };
}
// Wie subscribeTables, abgemeldet wird beim Verlassen des Bereichs
export function watchTables(name: string, tables: TableName[], onChange: () => unknown): void { onCleanup(subscribeTables(name, tables, onChange)); }
