// Kiel by Night · Storyteller, Gruppe: Mitglieder, Rollen, Konten, Zuordnung der Charaktere, XP-Übersicht und Sicherung
import { useState } from "preact/hooks";
import { S, charOf, go, loadChars, loadProfiles, personName, sb } from "../core.ts";
import type { Character, Profile } from "../core.ts";
import { errMsg, guard, toast } from "../lib.ts";
import { normSheet } from "../sheet.ts";
import type { Update } from "../types.ts";
import { ConfirmButton, Field, Fold, useFields, useLoad } from "../ui.tsx";
import { OwnerSelect, VisibilityToggle } from "./sheetparts.tsx";
import { BackupPanel, RestorePanel } from "./stbackup.tsx";
import { ErrorsPanel } from "./sterrors.tsx";

// Konto-Aktionen über die Edge Function account-admin (seit 1.64.0): Der Service-Schlüssel bleibt auf dem Server.
// Ist die Function nicht erreichbar, bleibt der alte Weg: Konto im Dashboard anlegen, Profil per UID eintragen.
interface Account { id: string; username: string; banned?: boolean }
async function account(body: { action: "list" | "create" | "set_password" | "ban" | "unban"; [k: string]: string }): Promise<{ users?: Account[] }> {
  const { data, error } = await sb.functions.invoke("account-admin", { body });
  if (error) {
    let detail = "";
    try { const j = await error.context.json(); detail = j.message || j.error || ""; } catch (_) {}
    throw new Error(detail || "Die Kontoverwaltung ist nicht erreichbar (Edge Function account-admin deployen).");
  }
  return data;
}
type Reload = () => Promise<void>;
const Roles = () => <><option value="player">Spieler</option><option value="st">Storyteller</option></>;
const Kinds = () => <><option value="basic">Basic</option><option value="optional">Optional</option></>;

function AccountCell({ p, a, reload }: { p: Profile; a: Account | undefined; reload: Reload }) {
  const [password, setPassword] = useState("");
  if (!a) return <div class="field" data-acct={p.id}><label>Konto</label><div class="muted" style="padding:7px 0">kein Anmeldekonto</div></div>;
  const act = async (run: () => Promise<unknown>, done: string) => { try { await run(); toast(done); setPassword(""); await reload(); } catch (e) { toast(errMsg(e), true); } };
  const change = () => { if (password.length < 8) { toast("Das Passwort braucht mindestens 8 Zeichen.", true); return; } return act(() => account({ action: "set_password", id: p.id, password }), "Passwort gesetzt."); };
  return <div class="field" data-acct={p.id} style="flex:1 1 300px"><label>{"Konto: " + a.username + (a.banned ? " · gesperrt" : "")}</label>
    <div class="row" style="gap:6px;align-items:center">
      <input type="password" autocomplete="new-password" minLength={8} maxLength={72} placeholder="Neues Passwort" aria-label={"Neues Passwort für " + (p.display_name || a.username)} style="max-width:170px" value={password} onInput={e => setPassword(e.currentTarget.value)} />
      <button class="btn small" type="button" data-act="pw" onClick={change}>Passwort setzen</button>
      {p.id === S.user.id ? null : a.banned ? <button class="btn small" type="button" data-act="unban" onClick={() => act(() => account({ action: "unban", id: p.id }), "Konto entsperrt.")}>Entsperren</button>
        : <ConfirmButton label="Sperren" onYes={() => act(() => account({ action: "ban", id: p.id }), "Konto gesperrt.")} />}</div></div>;
}

function MemberRow({ p, accounts, reload }: { p: Profile; accounts: Map<string, Account> | null; reload: Reload }) {
  const self = p.id === S.user.id, c = charOf(p.id), f = useFields({ name: p.display_name || "", role: p.role === "st" ? "st" : "player", kind: p.player_kind === "optional" ? "optional" : "basic" }), v = f.values, [hidden, setHidden] = useState(!!p.hidden);
  const save = async () => {
    const patch: Update<"profiles"> = {}, name = v.name.trim();
    if (name !== (p.display_name || "")) patch.display_name = name;
    if (!self && v.role !== p.role) patch.role = v.role;
    if (!self && hidden !== !!p.hidden) patch.hidden = hidden;
    if (p.role !== "st" && v.kind !== (p.player_kind || "basic")) patch.player_kind = v.kind;
    if (!Object.keys(patch).length) { toast("Nichts geändert."); return; }
    await guard(sb.from("profiles").update(patch).eq("id", p.id), "Gespeichert."); f.set({ name });
    await reload();
  };
  return <div class="row" data-profile={p.id} style="align-items:flex-end">
    <Field label={"Anzeigename" + (self ? " (du)" : "")}><input type="text" aria-label="Anzeigename" {...f.bind("name")} /></Field>
    <Field label="Rolle" style="flex:0 1 170px"><select aria-label="Rolle" disabled={self} title={self ? "Die eigene Rolle lässt sich nicht ändern" : undefined} {...f.bind("role")}><Roles /></select></Field>
    <Field label="Spielerart" style="flex:0 1 140px"><select aria-label="Spielerart" data-kind={p.id} disabled={p.role === "st"} title="Optionale Spieler sehen nur Sessions, zu denen du sie hinzufügst" {...f.bind("kind")}><Kinds /></select></Field>
    <div class="field" style="flex:0 1 150px"><label title="Testkonto: Person und alle Inhalte sind für andere Spieler unsichtbar. Du siehst alles.">Für Spieler unsichtbar</label>
      <div style="padding:7px 0"><input type="checkbox" aria-label="Für Spieler unsichtbar" checked={hidden} data-hidden={p.id} style="width:auto" disabled={self} onChange={e => setHidden(e.currentTarget.checked)} /></div></div>
    <Field label="Charakter"><div style="padding:7px 0"><div class={c ? "" : "muted"}>{c ? c.name : "keiner zugeordnet"}</div>{c && <VisibilityToggle key={c.id} c={c} />}</div></Field>
    {accounts && <AccountCell p={p} a={accounts.get(p.id)} reload={reload} />}
    <button class="btn" type="button" onClick={save}>Speichern</button></div>;
}

function AssignRow({ c, reload }: { c: Character; reload: Reload }) {
  const [owner, setOwner] = useState(c.owner_id || "");
  const save = async () => {
    if ((owner || null) === (c.owner_id || null)) { toast("Nichts geändert."); return; }
    await guard(sb.from("characters").update({ owner_id: owner || null }).eq("id", c.id), "Zuordnung gespeichert."); await reload();
  };
  return <div class="row" data-assign={c.id} style="align-items:flex-end">
    <Field label={c.clan || "Clan offen"}><button class="linkbtn" type="button" onClick={() => go("chars", { id: c.id })}>{c.name || "Unbenannt"}</button></Field>
    <div class="field" style="flex:0 1 260px"><OwnerSelect id={"assign-" + c.id} aria-label={"Spieler für " + (c.name || "Unbenannt")} value={owner} onPick={setOwner} /></div>
    <button class="btn" type="button" onClick={save}>Zuordnung speichern</button></div>;
}

const NO_ACCOUNT = { user: "", name: "", password: "", role: "player", kind: "basic" };
function NewAccount({ reload }: { reload: Reload }) {
  const f = useFields(NO_ACCOUNT), v = f.values;
  const create = async () => {
    const username = v.user.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) { toast("Benutzername: 3 bis 32 Zeichen, nur a–z, 0–9, Punkt, Bindestrich, Unterstrich.", true); return; }
    if (!v.name.trim()) { toast("Bitte einen Anzeigenamen eintragen.", true); return; }
    if (v.password.length < 8) { toast("Das Passwort braucht mindestens 8 Zeichen.", true); return; }
    try { await account({ action: "create", username, password: v.password, display_name: v.name.trim(), role: v.role, player_kind: v.kind }); } catch (e) { toast(errMsg(e), true); return; }
    toast("Konto angelegt. Benutzername: " + username); f.set(NO_ACCOUNT); await reload();
  };
  return <Fold class="panel stack" data-admin="newaccount" style="margin-top:14px" title="Konto anlegen">
    <p class="muted expl">Legt Anmeldekonto und Profil in einem Schritt an. Die Person meldet sich mit dem Benutzernamen und dem Passwort an und kann es danach selbst ändern. „Sperren“ verhindert die Anmeldung; Inhalte bleiben erhalten. Konten löschen geht hier bewusst nicht.</p>
    <div class="row" style="align-items:flex-end">
      <Field label="Benutzername" id="na-user"><input type="text" id="na-user" placeholder="z. B. anna" autocomplete="off" spellcheck={false} maxLength={32} {...f.bind("user")} /></Field>
      <Field label="Anzeigename" id="na-name"><input type="text" id="na-name" placeholder="Anzeigename" maxLength={60} {...f.bind("name")} /></Field>
      <Field label="Startpasswort (mind. 8 Zeichen)" id="na-pw"><input type="password" id="na-pw" autocomplete="new-password" minLength={8} maxLength={72} {...f.bind("password")} /></Field>
      <Field label="Rolle" id="na-role" style="flex:0 1 150px"><select id="na-role" {...f.bind("role")}><Roles /></select></Field>
      <Field label="Spielerart" id="na-kind" style="flex:0 1 130px"><select id="na-kind" disabled={v.role === "st"} {...f.bind("kind")}><Kinds /></select></Field>
      <button class="btn primary" type="button" onClick={create}>Konto anlegen</button></div></Fold>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, NO_PROFILE = { uid: "", name: "", role: "player" };
function NewProfile({ reload }: { reload: Reload }) {
  const f = useFields(NO_PROFILE), v = f.values;
  const create = async () => {
    const id = v.uid.trim().toLowerCase();
    if (!UUID.test(id)) { toast("Die User-ID hat nicht die Form einer UID (36 Zeichen mit Bindestrichen).", true); return; }
    if (!v.name.trim()) { toast("Bitte einen Anzeigenamen eintragen.", true); return; }
    if (S.profiles.has(id)) { toast("Für dieses Konto gibt es schon ein Profil.", true); return; }
    const { error } = await sb.from("profiles").insert({ id, display_name: v.name.trim(), role: v.role });
    if (error) { toast(error.code === "23503" ? "Zu dieser User-ID gibt es kein Konto. UID im Supabase-Dashboard prüfen." : errMsg(error), true); return; }
    toast("Profil angelegt."); f.set(NO_PROFILE); await reload();
  };
  return <details class="panel" data-admin="newprofile"><summary class="muted" style="cursor:pointer">Profil für ein neues Konto anlegen</summary><div class="stack" style="margin-top:10px">
    <p class="muted expl">Das Konto (Benutzername und Passwort) legst du zuerst im Supabase-Dashboard an: Authentication, Users, „Add user“ mit „Auto Confirm User“, Adresse benutzername@kbn.invalid. Trage danach die dort angezeigte User-ID (UID) hier ein. Erst mit Profil ist die Person Mitglied.</p>
    <div class="row"><Field label="User-ID (UID)" id="np-uid" style="flex:2 1 300px"><input type="text" id="np-uid" placeholder="36 Zeichen, z. B. 1a2b3c4d-0000-4000-8000-123456789abc" autocomplete="off" spellcheck={false} {...f.bind("uid")} /></Field>
      <Field label="Anzeigename" id="np-name"><input type="text" id="np-name" placeholder="Vorname" {...f.bind("name")} /></Field>
      <Field label="Rolle" id="np-role" style="flex:0 1 170px"><select id="np-role" {...f.bind("role")}><Roles /></select></Field>
      <button class="btn primary" type="button" onClick={create}>Profil anlegen</button></div>
    <p class="muted expl">Profile löschen geht hier bewusst nicht: Mit einem Profil verschwinden alle Notizen und Dokumente der Person.</p></div></details>;
}

// XP-Übersicht (seit 1.32.0): je freigegebenem Charakter XP gesamt, ausgegeben, frei, die letzten XP-Einträge und
// Änderungen am Bogen der letzten 14 Tage (aus sheet.history). Nur Anzeige, ändern im Bogen oder mit "XP vergeben".
function XpOverview() {
  const since = Date.now() - 14 * 864e5;
  return <Fold class="panel stack" data-admin="xp-overview" style="margin-top:14px" title="XP-Übersicht">
    {S.chars.length ? <div class="table-wrap"><table class="xp-table"><thead><tr>{["Charakter", "Spieler", "gesamt", "ausgegeben", "frei", "Letzte XP-Einträge", "Änderungen (14 Tage)"].map(t => <th key={t} scope="col">{t}</th>)}</tr></thead>
      <tbody>{S.chars.map(c => {
        const s = normSheet(c.sheet), free = s.xpTotal - s.xpSpent, recent = s.history.filter(e => Date.parse(e.d) >= since).reduce((n, e) => n + (e.ch || []).length, 0);
        return <tr key={c.id} data-xp-row={c.id}><td><button class="linkbtn" type="button" onClick={() => go("chars", { id: c.id })}>{c.name || "Unbenannt"}</button></td><td>{c.owner_id ? personName(c.owner_id) : "—"}</td>
          <td class="mono">{s.xpTotal}</td><td class="mono">{s.xpSpent}</td><td class="mono" style={free < 0 ? "color:var(--bad)" : undefined}>{free}</td>
          <td>{s.xplog.slice(-3).reverse().map(x => (x.n > 0 ? "+" : "") + x.n + (x.t ? " " + x.t : "")).join(" · ") || "—"}</td><td class="mono">{recent}</td></tr>;
      })}</tbody></table></div> : <p class="muted">Noch keine Charaktere.</p>}
    <p class="muted" style="font-size:.84rem;margin:0">Frei unter null heißt: mehr ausgegeben als erhalten. Die Änderungen stehen im Bogen unter „Änderungen am Bogen“.</p></Fold>;
}

export function StGroup() {
  const [data, setData] = useState<{ accounts: Map<string, Account> | null } | null>(null);   // accounts: null, wenn die Function nicht erreichbar ist
  const load = async () => {
    try { await loadProfiles(); await loadChars(); } catch (_) { setData(null); return; }
    let accounts: Map<string, Account> | null = null;
    try { accounts = new Map((await account({ action: "list" })).users!.map(x => [x.id, x])); } catch (_) {}
    setData({ accounts });
  };
  if (!useLoad(load)) return null;
  if (!data) return <div class="notice bad">Profile konnten nicht geladen werden.</div>;
  const people = [...S.profiles.values()].sort((a, b) => (a.role === "st" ? 0 : 1) - (b.role === "st" ? 0 : 1) || String(a.display_name).localeCompare(String(b.display_name), "de"));
  return <>
    <Fold class="panel stack" style="margin-bottom:14px" title="Mitglieder">
      <p class="muted expl">Den Charakter einer Person ordnest du im Bogen unter „Verwaltung“ zu. Der Schalter „In der Liste sichtbar“ blendet einen Charakter für die Spieler aus. Ein Charakter ohne zugeordnete Person steht in keiner Liste.</p>
      {people.map(p => <MemberRow key={p.id} p={p} accounts={data.accounts} reload={load} />)}
      <div class="stack" data-admin="assign" style="margin-top:14px"><h4>Charaktere zuordnen</h4>
        <p class="muted expl">Wähle für jeden Charakter, zu welcher Person er gehört. „Ohne Spieler“ nimmt ihn aus allen Listen, nur du siehst ihn dann.</p>
        {[...S.chars, ...S.pending.filter(c => c.status === "submitted")].map(c => <AssignRow key={c.id} c={c} reload={load} />)}</div></Fold>
    {data.accounts ? <NewAccount reload={load} /> : <div class="notice">Die Kontoverwaltung (Edge Function account-admin) ist nicht erreichbar. Konten legst du solange im Supabase-Dashboard an.</div>}
    <NewProfile reload={load} /><XpOverview /><BackupPanel /><RestorePanel /><ErrorsPanel /></>;
}
