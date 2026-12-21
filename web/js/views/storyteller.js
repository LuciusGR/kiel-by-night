// Kiel by Night · Storyteller-Bereich: ST-Karte aus Notion (über Edge Function notion-proxy) + private Spielernotizen
import { h, toast, errMsg, head, guard, confirmBtn, fmtDate, fmtDateTime, ask } from "../lib.js";
import { sb, S, go, registerView, personName, charOf, loadProfiles, loadChars, saveChecked, deleteWithUndo } from "../core.js";
import { normSheet, visibilityToggle, ownerSelect } from "./characters.js";
import { richText } from "../wikilinks.js";
import { stTabs } from "./sttabs.js";
import { download, stamp } from "../export.js";
import { MapView, normType, normSect, SEKTEN } from "./map.js";
import { savePositions, loadPositions } from "./playermap.js";
import { sceneMentions } from "./scenes.js";
import { docLinksBox } from "./doclinks.js";
import { ST_CLUSTER_LAYOUT } from "./stlayout.js";
import { splitPipes, brToNl, npcValues, npcBefore, diffProps, relValues, relDiff, overlay, WESEN, STATUS, KATEGORIE, CLANS } from "../mapchanges_logic.js";
import { changesPanel, loadChanges, queueCreate, replaceCreate, queueUpdate, queueDelete, discard } from "./mapchanges.js";

registerView("st", async m => {
  if (!S.isST) { m.append(h("div", { class: "notice bad" }, "Dieser Bereich ist nur für den Storyteller.")); return; }
  const tab = (S.arg && S.arg.tab) || "map";
  const tg = stTabs(tab);
  const body = h("div", {});
  const sub = { map: "Nur für dich sichtbar. Die Karte liest aus dem Brain (NPCs, Beziehungen); „Aus dem Brain neu laden“ holt den aktuellen Stand.", private: "Nur für dich sichtbar: die privaten Notizen der Spieler, zum Lesen, Ändern und Löschen.", group: "Nur für dich sichtbar: Mitglieder, Rollen, Konten und die Sicherung." };
  m.append(head("Storyteller", sub[tab] || sub.map, tg), body);
  if (tab === "private") return stPrivate(body);
  if (tab === "group") return stGroup(body);
  // Karte mit Puffer: Änderungen gehen in die Tabelle st_map_changes und von dort als Stapel nach Notion
  let api = null, src = null;
  const panel = changesPanel({ onChange: () => api && api.refresh(), onApplied: async () => { await src.reload(); await api.refresh(); } });
  src = notionSource(S.arg && S.arg.focus, panel);
  api = MapView(body, src);
  body.append(panel.el);
});

// Private Notizen aller Spieler: lesen, ändern, löschen (Rechte seit Migration st_admin_v1_1)
async function stPrivate(root) {
  let data = [], editing = null;
  async function load() {
    const r = await sb.from("private_notes").select("*").order("updated_at", { ascending: false });
    if (r.error) { root.replaceChildren(h("div", { class: "notice bad" }, "Private Notizen konnten nicht geladen werden.")); return false; }
    data = r.data; return true;
  }
  function note(x) {
    if (editing !== x.id) return h("details", { "data-note": x.id }, h("summary", { style: "cursor:pointer" }, (x.title || "Ohne Titel") + " · " + fmtDate(x.updated_at)),
      richText(x.body, { style: "margin-top:6px" }),
      h("div", { style: "margin-top:8px" }, h("button", { class: "btn small", type: "button", onclick: () => { editing = x.id; draw(); } }, "Bearbeiten")));
    const t = h("input", { type: "text", id: "pn-title", value: x.title || "" }), b = h("textarea", { id: "pn-body" }, x.body || "");
    return h("div", { class: "panel stack", "data-note-edit": x.id },
      h("div", { class: "notice" }, "Du änderst als Storyteller eine private Notiz. Die Person sieht die Änderung."),
      h("div", { class: "field" }, h("label", { for: "pn-title" }, "Titel"), t), h("div", { class: "field" }, h("label", { for: "pn-body" }, "Text"), b),
      h("div", { class: "row" },
        h("button", { class: "btn primary", type: "button", onclick: async () => { if (!(await saveChecked("private_notes", x, { title: t.value, body: b.value }, "Gespeichert."))) return; editing = null; if (await load()) draw(); } }, "Speichern"),
        h("button", { class: "btn", type: "button", onclick: () => { editing = null; draw(); } }, "Abbrechen"),
        confirmBtn("Löschen", async () => { await deleteWithUndo("private_notes", x, async () => { if (await load()) draw(); }); editing = null; if (await load()) draw(); })));
  }
  function draw() {
    const players = [...S.profiles.values()].filter(p => p.role !== "st");
    if (!players.length) { root.replaceChildren(h("div", { class: "empty" }, "Noch keine Spielerkonten.")); return; }
    root.replaceChildren(...players.map(p => {
      const c = charOf(p.id), mine = data.filter(n => n.owner_id === p.id);
      return h("div", { class: "panel stack", style: "margin-bottom:14px" },
        h("h3", {}, (c ? c.name : personName(p.id)) + " ", h("span", { class: "muted", style: "font-size:1rem" }, personName(p.id))),
        ...(mine.length ? mine.map(note) : [h("p", { class: "muted" }, "Keine privaten Notizen.")]));
    }));
  }
  if (await load()) draw();
}

// Konto-Aktionen über die Edge Function account-admin (seit 1.64.0): Der Service-Schlüssel bleibt auf dem Server.
async function acct(body) {
  const { data, error } = await sb.functions.invoke("account-admin", { body });
  if (error) {
    let detail = "";
    try { const j = await error.context.json(); detail = j.message || j.error || ""; } catch (_) {}
    throw new Error(detail || "Die Kontoverwaltung ist nicht erreichbar (Edge Function account-admin deployen).");
  }
  return data;
}

// Gruppe: Anzeigenamen und Rollen pflegen, Konten anlegen, sperren, Passwörter setzen (Edge Function account-admin, seit 1.64.0).
// Ist die Function nicht erreichbar, bleibt der alte Weg: Konto im Dashboard anlegen, Profil per UID eintragen.
async function stGroup(root) {
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let profOpen = false; // aufgeklappter Abschnitt bleibt nach dem Speichern offen
  async function draw() {
    try { await loadProfiles(); await loadChars(); } catch (_) { root.replaceChildren(h("div", { class: "notice bad" }, "Profile konnten nicht geladen werden.")); return; }
    let accts = null; // id -> { username, banned, last_sign_in_at }; null, wenn die Function nicht erreichbar ist
    try { accts = new Map((await acct({ action: "list" })).users.map(x => [x.id, x])); } catch (_) { accts = null; }
    const people = [...S.profiles.values()].sort((a, b) => (a.role === "st" ? 0 : 1) - (b.role === "st" ? 0 : 1) || String(a.display_name).localeCompare(String(b.display_name), "de"));
    const row = p => {
      const self = p.id === S.user.id, c = charOf(p.id);
      const name = h("input", { type: "text", value: p.display_name || "", "aria-label": "Anzeigename" });
      const role = h("select", { "aria-label": "Rolle", disabled: self ? true : null, title: self ? "Die eigene Rolle lässt sich nicht ändern" : null },
        h("option", { value: "player", selected: p.role !== "st" ? true : null }, "Spieler"), h("option", { value: "st", selected: p.role === "st" ? true : null }, "Storyteller"));
      const kind = h("select", { "aria-label": "Spielerart", "data-kind": p.id, disabled: p.role === "st" ? true : null, title: "Optionale Spieler sehen nur Sessions, zu denen du sie hinzufügst" },
        h("option", { value: "basic", selected: p.player_kind !== "optional" ? true : null }, "Basic"), h("option", { value: "optional", selected: p.player_kind === "optional" ? true : null }, "Optional"));
      const hid = h("input", { type: "checkbox", checked: p.hidden ? true : null, "data-hidden": p.id, style: "width:auto", disabled: self ? true : null });
      return h("div", { class: "row", "data-profile": p.id, style: "align-items:flex-end" },
        h("div", { class: "field" }, h("label", {}, "Anzeigename" + (self ? " (du)" : "")), name),
        h("div", { class: "field", style: "flex:0 1 170px" }, h("label", {}, "Rolle"), role),
        h("div", { class: "field", style: "flex:0 1 140px" }, h("label", {}, "Spielerart"), kind),
        h("div", { class: "field", style: "flex:0 1 150px" }, h("label", { title: "Testkonto: Person und alle Inhalte sind für andere Spieler unsichtbar. Du siehst alles." }, "Für Spieler unsichtbar"), h("div", { style: "padding:7px 0" }, hid)),
        h("div", { class: "field" }, h("label", {}, "Charakter"), h("div", { style: "padding:7px 0" }, h("div", { class: c ? "" : "muted" }, c ? c.name : "keiner zugeordnet"), c ? visibilityToggle(c) : null)),
        accts ? acctCell(p, self, accts.get(p.id)) : null,
        h("button", { class: "btn", type: "button", onclick: async () => {
          const patch = {};
          if (name.value.trim() !== (p.display_name || "")) patch.display_name = name.value.trim();
          if (!self && role.value !== p.role) patch.role = role.value;
          if (!self && hid.checked !== !!p.hidden) patch.hidden = hid.checked;
          if (p.role !== "st" && kind.value !== (p.player_kind || "basic")) patch.player_kind = kind.value;
          if (!Object.keys(patch).length) { toast("Nichts geändert."); return; }
          await guard(sb.from("profiles").update(patch).eq("id", p.id), "Gespeichert.");
          await draw();
        } }, "Speichern"));
    };
    const acctCell = (p, self, a) => {
      if (!a) return h("div", { class: "field", "data-acct": p.id }, h("label", {}, "Konto"), h("div", { class: "muted", style: "padding:7px 0" }, "kein Anmeldekonto"));
      const pw = h("input", { type: "password", autocomplete: "new-password", minlength: "8", maxlength: "72", placeholder: "Neues Passwort", "aria-label": "Neues Passwort für " + (p.display_name || a.username), style: "max-width:170px" });
      const act = (fn, ok) => async () => { try { await fn(); toast(ok); await draw(); } catch (e) { toast(errMsg(e), true); } };
      return h("div", { class: "field", "data-acct": p.id, style: "flex:1 1 300px" }, h("label", {}, "Konto: " + a.username + (a.banned ? " · gesperrt" : "")),
        h("div", { class: "row", style: "gap:6px;align-items:center" }, pw,
          h("button", { class: "btn small", type: "button", "data-act": "pw", onclick: () => { if (pw.value.length < 8) { toast("Das Passwort braucht mindestens 8 Zeichen.", true); return; } act(() => acct({ action: "set_password", id: p.id, password: pw.value }), "Passwort gesetzt.")(); } }, "Passwort setzen"),
          self ? null : a.banned
            ? h("button", { class: "btn small", type: "button", "data-act": "unban", onclick: act(() => acct({ action: "unban", id: p.id }), "Konto entsperrt.") }, "Entsperren")
            : confirmBtn("Sperren", act(() => acct({ action: "ban", id: p.id }), "Konto gesperrt."))));
    };
    const cu = h("input", { type: "text", id: "na-user", placeholder: "z. B. anna", autocomplete: "off", spellcheck: "false", maxlength: "32" });
    const cn = h("input", { type: "text", id: "na-name", placeholder: "Anzeigename", maxlength: "60" });
    const cp = h("input", { type: "password", id: "na-pw", autocomplete: "new-password", minlength: "8", maxlength: "72" });
    const cr = h("select", { id: "na-role" }, h("option", { value: "player" }, "Spieler"), h("option", { value: "st" }, "Storyteller"));
    const ck = h("select", { id: "na-kind" }, h("option", { value: "basic" }, "Basic"), h("option", { value: "optional" }, "Optional"));
    cr.addEventListener("change", () => { ck.disabled = cr.value === "st"; });
    const uid = h("input", { type: "text", id: "np-uid", placeholder: "36 Zeichen, z. B. 1a2b3c4d-0000-4000-8000-123456789abc", autocomplete: "off", spellcheck: "false" });
    const nn = h("input", { type: "text", id: "np-name", placeholder: "Vorname" });
    const nr = h("select", { id: "np-role" }, h("option", { value: "player" }, "Spieler"), h("option", { value: "st" }, "Storyteller"));
    root.replaceChildren(
      h("div", { class: "panel stack", style: "margin-bottom:14px" }, h("h3", {}, "Mitglieder"),
        h("p", { class: "muted expl" }, "Den Charakter einer Person ordnest du im Bogen unter „Verwaltung“ zu. Der Schalter „In der Liste sichtbar“ blendet einen Charakter für die Spieler aus. Ein Charakter ohne zugeordnete Person steht in keiner Liste."), ...people.map(row),
        h("div", { class: "stack", "data-admin": "assign", style: "margin-top:14px" }, h("h4", {}, "Charaktere zuordnen"),
          h("p", { class: "muted expl" }, "Wähle für jeden Charakter, zu welcher Person er gehört. „Ohne Spieler“ nimmt ihn aus allen Listen, nur du siehst ihn dann."),
          ...[...S.chars, ...S.pending.filter(c => c.status === "submitted")].map(c => {
            const sel = ownerSelect("assign-" + c.id, c.owner_id); sel.setAttribute("aria-label", "Spieler für " + (c.name || "Unbenannt"));
            return h("div", { class: "row", "data-assign": c.id, style: "align-items:flex-end" },
              h("div", { class: "field" }, h("label", {}, (c.clan || "Clan offen")), h("button", { class: "linkbtn", type: "button", onclick: () => go("chars", { id: c.id }) }, c.name || "Unbenannt")),
              h("div", { class: "field", style: "flex:0 1 260px" }, sel),
              h("button", { class: "btn", type: "button", onclick: async () => {
                if ((sel.value || null) === (c.owner_id || null)) { toast("Nichts geändert."); return; }
                await guard(sb.from("characters").update({ owner_id: sel.value || null }).eq("id", c.id), "Zuordnung gespeichert.");
                await draw();
              } }, "Zuordnung speichern"));
          }))),
      accts ? h("div", { class: "panel stack", "data-admin": "newaccount", style: "margin-top:14px" }, h("h3", {}, "Konto anlegen"),
        h("p", { class: "muted expl" }, "Legt Anmeldekonto und Profil in einem Schritt an. Die Person meldet sich mit dem Benutzernamen und dem Passwort an und kann es danach selbst ändern. „Sperren“ verhindert die Anmeldung; Inhalte bleiben erhalten. Konten löschen geht hier bewusst nicht."),
        h("div", { class: "row", style: "align-items:flex-end" },
          h("div", { class: "field" }, h("label", { for: "na-user" }, "Benutzername"), cu), h("div", { class: "field" }, h("label", { for: "na-name" }, "Anzeigename"), cn),
          h("div", { class: "field" }, h("label", { for: "na-pw" }, "Startpasswort (mind. 8 Zeichen)"), cp),
          h("div", { class: "field", style: "flex:0 1 150px" }, h("label", { for: "na-role" }, "Rolle"), cr), h("div", { class: "field", style: "flex:0 1 130px" }, h("label", { for: "na-kind" }, "Spielerart"), ck),
          h("button", { class: "btn primary", type: "button", onclick: async () => {
            const username = cu.value.trim().toLowerCase();
            if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) { toast("Benutzername: 3 bis 32 Zeichen, nur a–z, 0–9, Punkt, Bindestrich, Unterstrich.", true); return; }
            if (!cn.value.trim()) { toast("Bitte einen Anzeigenamen eintragen.", true); return; }
            if (cp.value.length < 8) { toast("Das Passwort braucht mindestens 8 Zeichen.", true); return; }
            try { await acct({ action: "create", username, password: cp.value, display_name: cn.value.trim(), role: cr.value, player_kind: ck.value }); } catch (e) { toast(errMsg(e), true); return; }
            toast("Konto angelegt. Benutzername: " + username); await draw();
          } }, "Konto anlegen"))) : h("div", { class: "notice" }, "Die Kontoverwaltung (Edge Function account-admin) ist nicht erreichbar. Konten legst du solange im Supabase-Dashboard an."),
      h("details", { class: "panel", "data-admin": "newprofile", open: profOpen ? true : null, ontoggle: ev => { profOpen = ev.target.open; } }, h("summary", { class: "muted", style: "cursor:pointer" }, "Profil für ein neues Konto anlegen"), h("div", { class: "stack", style: "margin-top:10px" },
        h("p", { class: "muted expl" }, "Das Konto (Benutzername und Passwort) legst du zuerst im Supabase-Dashboard an: Authentication, Users, „Add user“ mit „Auto Confirm User“, Adresse benutzername@kbn.invalid. Trage danach die dort angezeigte User-ID (UID) hier ein. Erst mit Profil ist die Person Mitglied."),
        h("div", { class: "row" }, h("div", { class: "field", style: "flex:2 1 300px" }, h("label", { for: "np-uid" }, "User-ID (UID)"), uid), h("div", { class: "field" }, h("label", { for: "np-name" }, "Anzeigename"), nn), h("div", { class: "field", style: "flex:0 1 170px" }, h("label", { for: "np-role" }, "Rolle"), nr),
          h("button", { class: "btn primary", type: "button", onclick: async () => {
            const id = uid.value.trim().toLowerCase();
            if (!UUID.test(id)) { toast("Die User-ID hat nicht die Form einer UID (36 Zeichen mit Bindestrichen).", true); return; }
            if (!nn.value.trim()) { toast("Bitte einen Anzeigenamen eintragen.", true); return; }
            if (S.profiles.has(id)) { toast("Für dieses Konto gibt es schon ein Profil.", true); return; }
            const { error } = await sb.from("profiles").insert({ id, display_name: nn.value.trim(), role: nr.value });
            if (error) { toast(error.code === "23503" ? "Zu dieser User-ID gibt es kein Konto. UID im Supabase-Dashboard prüfen." : errMsg(error), true); return; }
            toast("Profil angelegt."); await draw();
          } }, "Profil anlegen")),
        h("p", { class: "muted expl" }, "Profile löschen geht hier bewusst nicht: Mit einem Profil verschwinden alle Notizen und Dokumente der Person."))),
      h("div", { class: "panel stack", "data-admin": "backup", style: "margin-top:14px" }, h("h3", {}, "Sicherung"),
        h("p", { class: "muted expl" }, "Lädt alle Inhalte der Seite als eine JSON-Datei herunter: Profile, Bögen, Sessions, Notizen (auch private), Wiki, Karten, Chroniken, Szenen und die Liste der Dokumente. Die hochgeladenen Dateien selbst sind nicht enthalten. Die Datei enthält alles, was nur du sehen darfst: sicher aufbewahren. Zurückspielen geht im Block „Sicherung wiederherstellen“ darunter."),
        h("div", {}, h("button", { class: "btn", type: "button", onclick: backup }, "Sicherung herunterladen"))));
    root.insertBefore(xpOverview(), root.querySelector('[data-admin="backup"]'));
    root.append(restoreBox());
  }
  await draw();
}

// XP-Übersicht (seit 1.32.0): je freigegebenem Charakter XP gesamt, ausgegeben, frei, die letzten XP-Einträge und
// Änderungen am Bogen der letzten 14 Tage (aus sheet.history). Nur Anzeige, ändern im Bogen oder mit "XP vergeben".
function xpOverview() {
  const box = h("div", { class: "panel stack", "data-admin": "xp-overview", style: "margin-top:14px" }, h("h3", {}, "XP-Übersicht"), h("p", { class: "muted" }, "Wird geladen …"));
  loadChars().then(() => {
    const since = Date.now() - 14 * 864e5;
    const rows = S.chars.map(c => { const s = normSheet(c.sheet); return { c, s, free: s.xpTotal - s.xpSpent, recent: s.history.filter(e => Date.parse(e.d) >= since).reduce((n, e) => n + (e.ch || []).length, 0) }; });
    box.replaceChildren(h("h3", {}, "XP-Übersicht"),
      rows.length ? h("div", { class: "table-wrap" }, h("table", { class: "xp-table" },
        h("thead", {}, h("tr", {}, ...["Charakter", "Spieler", "gesamt", "ausgegeben", "frei", "Letzte XP-Einträge", "Änderungen (14 Tage)"].map(t => h("th", { scope: "col" }, t)))),
        h("tbody", {}, ...rows.map(({ c, s, free, recent }) => h("tr", { "data-xp-row": c.id },
          h("td", {}, h("button", { class: "linkbtn", type: "button", onclick: () => go("chars", { id: c.id }) }, c.name || "Unbenannt")),
          h("td", {}, c.owner_id ? personName(c.owner_id) : "—"),
          h("td", { class: "mono" }, String(s.xpTotal)), h("td", { class: "mono" }, String(s.xpSpent)),
          h("td", { class: "mono", style: free < 0 ? "color:var(--bad)" : null }, String(free)),
          h("td", {}, s.xplog.slice(-3).reverse().map(x => (x.n > 0 ? "+" : "") + x.n + (x.t ? " " + x.t : "")).join(" · ") || "—"),
          h("td", { class: "mono" }, String(recent))))))) : h("p", { class: "muted" }, "Noch keine Charaktere."),
      h("p", { class: "muted", style: "font-size:.84rem;margin:0" }, "Frei unter null heißt: mehr ausgegeben als erhalten. Die Änderungen stehen im Bogen unter „Änderungen am Bogen“."));
  }).catch(() => box.replaceChildren(h("h3", {}, "XP-Übersicht"), h("div", { class: "notice bad" }, "Charaktere konnten nicht geladen werden.")));
  return box;
}

// Sicherung: alles, was der ST lesen darf, als eine JSON-Datei. Zurückspielen: restoreBox() (seit 1.65.0)
const BACKUP_TABLES = ["profiles", "characters", "sessions", "session_info", "session_notes", "private_notes", "wiki_categories", "wiki_pages", "documents", "document_links",
  "player_map_nodes", "player_map_edges", "map_positions", "chronicles", "chapters", "scenes", "scene_npcs", "session_rsvps", "session_attendees"];
async function backup() {
  const out = { format: "kbn-backup/1", created_at: new Date().toISOString(), tables: {}, missing: [] };
  for (const t of BACKUP_TABLES) { const { data, error } = await sb.from(t).select("*"); if (error) out.missing.push(t); else out.tables[t] = data; }
  download("kiel-by-night_sicherung_" + stamp() + ".json", JSON.stringify(out, null, 1), "application/json");
  toast(out.missing.length ? "Sicherung geladen, ohne: " + out.missing.join(", ") : "Sicherung heruntergeladen (" + Object.values(out.tables).reduce((a, r) => a + r.length, 0) + " Einträge).", !!out.missing.length);
}

// Sicherung wiederherstellen (seit 1.65.0): Datei wählen, Trockenlauf (Standard) mit Vorschau, erst dann einspielen.
// Die Datenbankfunktion restore_backup() führt auch den Trockenlauf wirklich aus und rollt ihn zurück, die Vorschau
// zeigt also nur, was auch gelingt. Nur Einfügen und Überschreiben, nichts wird gelöscht. Konten (profiles) und Dateien sind nie dabei.
export function backupPreview(data) {
  // Aus der Antwort von restore_backup() eine Tabellenzeile je Tabelle bauen (rein, ohne Netz)
  const rows = Object.entries((data && data.tables) || {}).map(([t, r]) => ({ t, inFile: r.in_file, nw: r.new, chg: r.changed, same: r.same, ex: r.examples || [] }));
  return { rows, newTotal: rows.reduce((a, r) => a + r.nw, 0), changedTotal: rows.reduce((a, r) => a + r.chg, 0), skipped: (data && data.skipped) || [] };
}
function restoreBox() {
  const out = h("div", { class: "stack", "data-restore": "out" });
  const file = h("input", { type: "file", id: "restore-file", accept: ".json,application/json" });
  let backupData = null;
  async function run(apply) {
    const { data, error } = await sb.rpc("restore_backup", { p_data: backupData, p_apply: apply });
    if (error) { out.replaceChildren(h("div", { class: "notice bad", "data-restore": "error" }, (apply ? "Nichts wurde geändert. " : "") + "Fehler: " + ((error && error.message) || "unbekannter Fehler"))); return null; }
    return data;
  }
  function show(data) {
    const pv = backupPreview(data);
    const body = pv.rows.filter(r => r.inFile > 0);
    out.replaceChildren(
      h("p", { "data-restore": "summary" }, `Trockenlauf: ${pv.newTotal} Einträge wären neu, ${pv.changedTotal} würden überschrieben. Es wurde nichts geändert.`),
      body.length ? h("div", { class: "table-wrap" }, h("table", {},
        h("thead", {}, h("tr", {}, ...["Tabelle", "in Datei", "neu", "überschrieben", "unverändert", "Beispiele"].map(t => h("th", { scope: "col" }, t)))),
        h("tbody", {}, ...body.map(r => h("tr", { "data-restore-row": r.t },
          h("td", { class: "mono" }, r.t), h("td", { class: "mono" }, String(r.inFile)), h("td", { class: "mono" }, String(r.nw)), h("td", { class: "mono" }, String(r.chg)), h("td", { class: "mono" }, String(r.same)),
          h("td", {}, r.ex.map(e => e.art + ": " + e.name).join(" · ") + (r.nw + r.chg > r.ex.length ? " …" : ""))))))) : h("p", { class: "muted" }, "Die Datei enthält keine Einträge."),
      h("p", { class: "muted", style: "font-size:.84rem;margin:0" }, "Gelöscht wird nichts: Einträge, die nur im Stand der Seite stehen, bleiben. „Überschrieben“ heißt: gleicher Schlüssel, anderer Inhalt; der Stand der Seite wird durch den der Datei ersetzt."
        + (pv.skipped.length ? " In der Datei fehlen: " + pv.skipped.join(", ") + "." : "")),
      pv.newTotal + pv.changedTotal ? h("div", {}, h("button", { class: "btn danger", type: "button", "data-restore": "apply", onclick: async () => {
        if (!await ask("Sicherung jetzt einspielen?", `${pv.newTotal} neue Einträge werden angelegt, ${pv.changedTotal} bestehende überschrieben. Das lässt sich nicht rückgängig machen. Lade vorher eine frische Sicherung herunter, wenn du den jetzigen Stand behalten willst.`, "Jetzt einspielen")) return;
        const r = await run(true); if (!r) return;
        const p2 = backupPreview(r);
        out.replaceChildren(h("div", { class: "notice", "data-restore": "done" }, `Wiederhergestellt: ${p2.newTotal} neu, ${p2.changedTotal} überschrieben.`));
        toast("Sicherung eingespielt."); file.value = ""; backupData = null;
      } }, "Jetzt einspielen")) : h("p", { class: "muted" }, "Der Stand der Seite entspricht schon der Datei. Nichts zu tun."));
  }
  file.addEventListener("change", async () => {
    out.replaceChildren(); backupData = null;
    const f = file.files && file.files[0]; if (!f) return;
    let d;
    try { d = JSON.parse(await f.text()); } catch { out.replaceChildren(h("div", { class: "notice bad" }, "Die Datei ist kein gültiges JSON.")); return; }
    if (!d || d.format !== "kbn-backup/1" || !d.tables || typeof d.tables !== "object") { out.replaceChildren(h("div", { class: "notice bad" }, "Das ist keine Sicherung dieser Seite (Format kbn-backup/1 erwartet).")); return; }
    backupData = d;
    out.replaceChildren(h("p", { class: "muted" }, "Trockenlauf läuft …"));
    const r = await run(false); if (r) show(r);
  });
  return h("div", { class: "panel stack", "data-admin": "restore", style: "margin-top:14px" }, h("h3", {}, "Sicherung wiederherstellen"),
    h("p", { class: "muted expl" }, "Wähle eine Sicherungsdatei (Format kbn-backup/1). Zuerst gibt es einen Trockenlauf: Er prüft alles wirklich durch und zeigt, was neu wäre und was überschrieben würde, ändert aber nichts. Erst der Knopf darunter spielt ein. Konten und Rollen (Profile) und hochgeladene Dateien werden nie aus der Datei verändert."),
    h("div", { class: "field" }, h("label", { for: "restore-file" }, "Sicherungsdatei"), file), out);
}

// ---------- Notion → Graph ----------
const DIR = { gerichtet: "directed", wechselseitig: "mutual", ungerichtet: "undirected" };
// Umlaute in Notion-Texten bewusst NICHT korrigieren (splitPipes, brToNl stehen in mapchanges_logic.js)

export function buildGraph(payload) {
  const nodes = new Map(), byLabel = new Map();
  for (const r of payload.npcs || []) {
    if (!r.id) continue;
    const tags = splitPipes(r.tags);
    const n = {
      label: r.name || r.label || "?", alt: r.label || "", type: normType(r.wesen), cat: r.kategorie || "", tags,
      description: brToNl(r.notes), dead: r.status === "Tot", pc: tags.includes("Player Character"),
      sect: normSect(r.sekte), raw: r,
    };
    nodes.set(r.id, n);
    if (n.alt) byLabel.set(n.alt.toLowerCase(), r.id);
    byLabel.set(n.label.toLowerCase(), r.id);
  }
  const endpoint = (ids, label) => {
    const u = (ids || [])[0]; if (u && nodes.has(u)) return u;
    const l = String(label || "").trim(); if (!l) return null;
    const k = byLabel.get(l.toLowerCase()); if (k) return k;
    const pid = "lbl:" + l;
    if (!nodes.has(pid)) nodes.set(pid, { label: l, type: "Ohne NPC-Eintrag", tags: [], sect: "", description: "Kommt nur als Endpunkt in „Beziehungen“ vor (Ort, Organisation oder fehlender NPC-Eintrag).", raw: null });
    return pid;
  };
  const edges = new Map();
  for (const r of payload.rels || []) {
    const from = endpoint(r.vonIds, r.von), to = endpoint(r.nachIds, r.nach);
    if (!from || !to || from === to) continue;
    const title = String(r.title || ""); const ci = title.indexOf(": ");
    edges.set(r.id || ("e" + edges.size), { from, to, label: ci >= 0 ? title.slice(ci + 2) : "", description: brToNl(r.beschreibung), direction: DIR[r.richtung] || "directed" });
  }
  return { nodes, edges };
}

// Wert aus dem Unterschied herausgreifen (nur die geänderten Schlüssel merken)
const pick = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]));
// Zusatzfelder des Formulars (Notion-Eigenschaften, die die Karte nicht selbst zeigt)
const NODE_FIELDS = [
  { key: "Status", label: "Status", options: STATUS, get: n => (n.raw || {}).status },
  { key: "Kategorie", label: "Kategorie", options: KATEGORIE, get: n => (n.raw || {}).kategorie },
  { key: "Clan", label: "Clan", options: CLANS, get: n => (n.raw || {}).clan },
  { key: "Generation/Rang", label: "Generation / Rang", get: n => (n.raw || {}).rank },
  { key: "Fraktion", label: "Fraktion", get: n => (n.raw || {}).fraktion },
  { key: "Map-Label", label: "Map-Label (Kurzname auf der Karte)", get: n => (n.raw || {}).label },
];

function notionSource(focus, panel) {
  let force = false, meta = null, payload = null, base = null, view = null, npcRaw = new Map(), relRaw = new Map();
  // Schreibzugriffe auf den Puffer: Fehler als Hinweis zeigen, dann weiterreichen (die Karte bleibt im Formular)
  const NOCHANGE = { msg: "Keine Änderung gegenüber dem Brain." };
  const buffered = (fn, msg) => async (...a) => { try { const r = await fn(...a); toast(r && r.msg ? r.msg : msg); return r && r.msg ? undefined : r; } catch (e) { toast(errMsg(e), true); throw e; } };
  async function fetchBrain() {
    const { data, error } = await sb.functions.invoke("brain-proxy", { body: { refresh: force } });
    force = false;
    if (error) {
      let detail = "";
      try { const j = await error.context.json(); detail = j.message || j.error || ""; } catch (_) {}
      throw new Error("Brain-Daten konnten nicht gelesen werden" + (detail ? ": " + detail : ".") + " (Edge Function brain-proxy; falls leer: Workflow „Brain-Cache“ im Brain-Repo starten)");
    }
    if (data.warning) toast("Hinweis Brain: " + String(data.warning).slice(0, 200), true);
    meta = { fetched_at: data.fetched_at, source: data.source };
    return data;
  }
  return {
    // Bearbeitbar über den Puffer (Tabelle st_map_changes): nichts geht direkt nach Notion
    editable: true, freeLayout: true, sects: true, legend: true, exportName: "storytellerkarte", focus: focus || null,
    types: WESEN, nodeFields: NODE_FIELDS, descLabel: "Notizen", deleteLabel: "Zum Löschen vormerken",
    formNote: "Die Änderung wird nur vorgemerkt. Sie geht erst als Stapel ins Brain, wenn du ihn übergibst (Feld unter der Karte).",
    canEditNode: n => n.pending === "new" || !!(n.raw && n.raw.id),
    canDeleteNode: n => n.pending === "new" || !!(n.raw && n.raw.id),
    noDeleteText: "Dieser Eintrag (Ort, Organisation) hat keine NPC-Seite im Brain und lässt sich hier nicht ändern.",
    presetLayouts: [{ label: "Cluster-Anordnung", title: "Stellt die gespeicherte Gruppen-Anordnung wieder her (Figuren nach Beziehungen gruppiert)", positions: ST_CLUSTER_LAYOUT }],
    reloadLabel: "Aus dem Brain neu laden",
    reload: async () => { force = true; },
    statusText: () => meta ? "Stand " + fmtDateTime(meta.fetched_at) + (meta.source === "cache" ? " (Cache)" : " (frisch)") : "",
    async load() {
      if (force || !payload) payload = await fetchBrain();
      let changes = [];
      try { changes = await loadChanges(); } catch (e) { toast("Änderungspuffer nicht verfügbar: " + errMsg(e), true); }
      const positions = await loadPositions("st");
      base = buildGraph(payload);
      npcRaw = new Map(payload.npcs.map(r => [r.id, r])); relRaw = new Map(payload.rels.map(r => [r.id, r]));
      view = overlay(base, changes, { normType, normSect });
      await panel.set(changes);
      return { nodes: view.nodes, edges: view.edges, positions };
    },
    savePositions: list => savePositions("st", list),
    addNode: buffered(async b => { const v = npcValues(b); return "new:" + (await queueCreate("npc_create", v["Name"], v)).id; }, "Vorgemerkt: neuer NPC."),
    updateNode: buffered(async (id, b) => {
      const v = npcValues(b);
      if (id.startsWith("new:")) return replaceCreate(id.slice(4), v["Name"], v);
      const r = npcRaw.get(id), before = npcBefore(r), diff = diffProps(before, v);
      await queueUpdate("npc_update", id, r.name, diff, pick(before, Object.keys(diff)));
      if (!Object.keys(diff).length) return NOCHANGE;
    }, "Vorgemerkt."),
    deleteNode: buffered(async id => {
      if (id.startsWith("new:")) return discard({ id: id.slice(4), kind: "npc_create" });
      await queueDelete("npc_delete", id, npcRaw.get(id).name);
    }, "Zum Löschen vorgemerkt."),
    addEdge: buffered(async b => { const v = relValues(view.nodes, b); await queueCreate("rel_create", v["Beziehung"], v); }, "Vorgemerkt: neue Beziehung."),
    updateEdge: buffered(async (id, b) => {
      if (id.startsWith("new:")) { const v = relValues(view.nodes, b); return replaceCreate(id.slice(4), v["Beziehung"], v); }
      const r = relRaw.get(id), { diff, before } = relDiff(r, base.edges.get(id), view.nodes, b);
      await queueUpdate("rel_update", id, r.title, diff, pick(before, Object.keys(diff)));
      if (!Object.keys(diff).length) return NOCHANGE;
    }, "Vorgemerkt."),
    deleteEdge: buffered(async id => {
      if (id.startsWith("new:")) return discard({ id: id.slice(4), kind: "rel_create" });
      await queueDelete("rel_delete", id, relRaw.get(id).title);
    }, "Zum Löschen vorgemerkt."),
    metaRows: n => {
      const r = n.raw; if (!r) return [];
      return [["Clan", r.clan], ["Sekte", r.sekte || r.clanSekte], ["Status", r.status], ["Kategorie", r.kategorie], ["Rang", r.rank], ["Fraktion", r.fraktion && r.fraktion !== "-" ? r.fraktion : ""], ["Map-Label", r.label]].filter(([, v]) => v);
    },
    nodeExtras: (n) => [
      n.raw && n.raw.id ? mentionsBox(n.raw.id) : null,
      n.raw && n.raw.id ? docLinksBox("st", n.raw.id, n.label, true) : null,
      n.raw && /^https:\/\//.test(n.raw.url || "") ? h("a", { class: "btn small", href: n.raw.url, target: "_blank", rel: "noopener" }, "Quelle öffnen") : null,
      n.pending === "new" ? null : h("button", { class: "btn small", type: "button", onclick: async () => {
        try { await ensurePlayerNode(n); toast("„" + n.label + "“ steht auf der Spielerkarte."); } catch (e) { toast("Fehler: " + (e.message || e), true); }
      } }, "Auf Spielerkarte"),
      // Enthüllen in einem Schritt: wählen, welche Angaben die Spieler sehen sollen
      n.raw && n.raw.id ? h("button", { class: "btn small", type: "button", onclick: () => revealDialog(n) }, "Mit Angaben …") : null,
      n.pending ? undoBtn(n, "npc_create") : null,
    ].filter(Boolean),
    edgeExtras: (e, id, nodes) => [e.pending === "new" ? null : h("button", { class: "btn small", type: "button", onclick: async () => {
      try {
        const a = await ensurePlayerNode(nodes.get(e.from)), b = await ensurePlayerNode(nodes.get(e.to));
        const { data: ex, error } = await sb.from("player_map_edges").select("id").or(`and(from_node.eq.${a},to_node.eq.${b}),and(from_node.eq.${b},to_node.eq.${a})`);
        if (error) throw error;
        if (ex.length) { toast("Diese Verbindung gibt es auf der Spielerkarte schon."); return; }
        // bewusst ohne Beschriftung und Beschreibung (Übergabe Abschnitt 4: "ohne Beschreibung")
        const { error: e2 } = await sb.from("player_map_edges").insert({ from_node: a, to_node: b, label: "", description: "", direction: e.direction });
        if (e2) throw e2;
        toast("Verbindung auf die Spielerkarte geschoben.");
      } catch (err) { toast("Fehler: " + (err.message || err), true); }
    } }, "Auf Spielerkarte"), e.pending ? undoBtn(e, "rel_create") : null].filter(Boolean),
  };
  // Vormerkung zu diesem Eintrag zurücknehmen (die Karte zeigt wieder den Notion-Stand)
  function undoBtn(x, createKind) {
    return h("button", { class: "btn small", type: "button", "data-undo": "1", onclick: async () => {
      try { await discard({ id: x.changeId, kind: x.pending === "new" ? createKind : "x" }); toast("Vormerkung zurückgenommen."); await panel.changed(); } catch (err) { toast(errMsg(err), true); }
    } }, "Vormerkung zurücknehmen");
  }
}

// "Kommt vor in": Szenen, in denen dieser NPC verknüpft ist (mit Motivation der jeweiligen Szene)
function mentionsBox(notionId) {
  const box = h("div", { class: "stack", style: "width:100%", "data-mentions": "1" });
  sceneMentions(notionId).then(list => {
    if (!list.length) return;
    box.append(h("h4", { class: "eyebrow", style: "margin:0" }, "Kommt vor in (" + list.length + ")"),
      ...list.map(x => h("div", { class: "conn" }, h("div", { class: "c" },
        h("button", { class: "linkbtn", type: "button", onclick: () => x.scene.session_number == null ? go("scenes") : go("sessions", { session: x.scene.session_number }) }, (x.scene.session_number == null ? "Vorrat" : "Session " + x.scene.session_number) + " · " + x.scene.title),
        x.npc.motivation ? h("div", { class: "muted" }, x.npc.motivation) : null))));
  }).catch(() => {});
  return box;
}

// Dialog: Knoten mit ausgewählten Angaben auf die Spielerkarte bringen. Besteht der Knoten schon, werden nur die gewählten Angaben überschrieben.
function revealDialog(n) {
  const sect = SEKTEN.find(x => x === String(n.raw.sekte || "").replace("Unabhaengig", "Unabhängig")) || "";
  const opts = [["type", "Typ", n.type], ["sect", "Sekte", sect], ["description", "Beschreibung (deine Notizen aus dem Brain)", n.description]].filter(([, , v]) => v);
  const boxes = opts.map(([k, l, v]) => ({ k, v, el: h("input", { type: "checkbox", style: "width:auto", "data-reveal": k }), l }));
  const dlg = h("dialog", { "data-reveal-dialog": "1" }, h("div", { class: "stack" }, h("h3", {}, "„" + n.label + "“ auf die Spielerkarte"),
    h("p", { class: "muted expl" }, "Der Name wird immer übertragen. Hake an, was die Spieler zusätzlich sehen sollen. Nichts angehakt heißt: nur der Name."),
    ...boxes.map(b => h("label", { class: "row", style: "align-items:flex-start;gap:8px" }, b.el, h("span", {}, h("strong", {}, b.l + ": "), String(b.v).slice(0, 200) + (String(b.v).length > 200 ? " …" : "")))),
    !boxes.length ? h("p", { class: "muted" }, "Zu diesem Eintrag gibt es keine weiteren Angaben.") : null,
    h("div", { class: "row" }, h("button", { class: "btn primary", type: "button", onclick: async () => {
      const extra = Object.fromEntries(boxes.filter(b => b.el.checked).map(b => [b.k, b.v]));
      try {
        const id = await ensurePlayerNode(n);
        if (Object.keys(extra).length) { const { error } = await sb.from("player_map_nodes").update(extra).eq("id", id); if (error) throw error; }
        toast("„" + n.label + "“ steht auf der Spielerkarte" + (Object.keys(extra).length ? " (mit " + boxes.filter(b => b.el.checked).map(b => b.l.split(" ")[0]).join(", ") + ")." : "."));
        dlg.close(); dlg.remove();
      } catch (e) { toast("Fehler: " + (e.message || e), true); }
    } }, "Übertragen"), h("button", { class: "btn", type: "button", onclick: () => { dlg.close(); dlg.remove(); } }, "Abbrechen"))));
  document.body.append(dlg); dlg.showModal();
}

// Nur der Name. Typ (Kindred, Sterblicher, …) bleibt leer: Die Spieler tragen ihn selbst ein, weil er nicht immer offensichtlich ist. Keine Beschreibung, keine Notion-Tags.
async function ensurePlayerNode(n) {
  const { data, error } = await sb.from("player_map_nodes").select("id, label");
  if (error) throw error;
  const hit = data.find(d => d.label.toLowerCase() === n.label.toLowerCase());
  if (hit) return hit.id;
  const { data: r, error: e2 } = await sb.from("player_map_nodes").insert({ label: n.label, type: "", tags: n.pc ? ["Spielercharakter"] : [], description: "", is_pc: !!n.pc }).select("id").single();
  if (e2) throw e2;
  return r.id;
}
