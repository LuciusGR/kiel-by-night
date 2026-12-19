// Kiel by Night · Änderungen an der ST-Karte vormerken (Tabelle st_map_changes) und als Stapel nach Notion geben.
// Die Logik (Überlagerung, Unterschiede, Stapel) steht in ../mapchanges_logic.js. Hier: Datenbankzugriff und das Feld unter der Karte.
import { h, toast, errMsg, fmtDateTime, confirmBtn } from "../lib.js";
import { sb } from "../core.js";
import { download, stamp } from "../export.js";
import { describe, buildBatch, batchText } from "../mapchanges_logic.js";

const T = "st_map_changes";
const ok = r => { if (r.error) throw r.error; return r.data; };

export const loadChanges = async () => ok(await sb.from(T).select("*").eq("status", "pending").order("created_at"));
const loadApplied = async () => ok(await sb.from(T).select("*").eq("status", "applied").order("applied_at", { ascending: false }).limit(20));

// Neue Änderung (npc_create, rel_create): liefert die Zeile
export async function queueCreate(kind, label, payload) {
  return ok(await sb.from(T).insert({ kind, target: null, target_label: label || "", payload }).select("*").single());
}
// Bestehende Vormerkung einer neuen Änderung ersetzen (der Formularstand ersetzt den bisherigen)
export async function replaceCreate(id, label, payload) { ok(await sb.from(T).update({ target_label: label || "", payload }).eq("id", id)); }
// Änderung an einem bestehenden Eintrag: diff = nur die abweichenden Eigenschaften (gegen den Notion-Stand). Leerer Unterschied = Vormerkung entfällt.
export async function queueUpdate(kind, target, label, diff, before) {
  const ex = ok(await sb.from(T).select("id").eq("status", "pending").eq("kind", kind).eq("target", target));
  if (!Object.keys(diff).length) { if (ex.length) ok(await sb.from(T).delete().in("id", ex.map(x => x.id))); return null; }
  if (ex.length) { ok(await sb.from(T).update({ payload: diff, target_label: label || "" }).eq("id", ex[0].id)); return ex[0].id; }
  return ok(await sb.from(T).insert({ kind, target, target_label: label || "", payload: diff, before }).select("id").single()).id;
}
// Löschen vormerken (in Notion wird archiviert). Offene Änderungen an demselben Eintrag entfallen.
export async function queueDelete(kind, target, label, before) {
  const upd = kind === "npc_delete" ? "npc_update" : "rel_update";
  ok(await sb.from(T).delete().eq("status", "pending").eq("kind", upd).eq("target", target));
  const ex = ok(await sb.from(T).select("id").eq("status", "pending").eq("kind", kind).eq("target", target));
  if (ex.length) return;
  ok(await sb.from(T).insert({ kind, target, target_label: label || "", payload: {}, before: before || {} }));
}
// Einen noch nicht übernommenen neuen NPC oder eine neue Beziehung verwerfen. Beim NPC entfallen auch neue Beziehungen, die ihn nutzen.
export async function discardCreate(id, kind) {
  ok(await sb.from(T).delete().eq("id", id));
  if (kind !== "npc_create") return;
  const rels = ok(await sb.from(T).select("id, payload").eq("status", "pending").eq("kind", "rel_create"));
  const dead = rels.filter(r => ["Von (NPC)", "Nach (NPC)"].some(k => ((r.payload || {})[k] || []).includes("ref:" + id))).map(r => r.id);
  if (dead.length) ok(await sb.from(T).delete().in("id", dead));
}
export const discard = async c => c.kind === "npc_create" || c.kind === "rel_create" ? discardCreate(c.id, c.kind) : ok(await sb.from(T).delete().eq("id", c.id));

// Feld unter der Karte. onApplied: Karte danach frisch aus Notion laden.
export function changesPanel({ onChange, onApplied }) {
  const root = h("div", { class: "panel stack", "data-changes": "1", style: "margin-top:14px" });
  let rows = [], applied = [];
  const note = (text, bad) => toast(text, !!bad);
  const run = async (fn, okMsg) => { try { await fn(); if (okMsg) note(okMsg); await onChange(); } catch (e) { note(errMsg(e), true); } };
  const batch = () => buildBatch(rows, new Date().toISOString());

  function item(c) {
    const d = describe(c);
    return h("div", { class: "conn", "data-change": c.id, "data-kind": c.kind }, h("div", { class: "c" },
      h("strong", {}, d.title),
      ...d.lines.map(l => h("div", { class: "muted pre", style: "font-size:.9rem" }, l)),
      h("div", { class: "row", style: "margin-top:4px" }, h("span", { class: "muted", style: "font-size:.82rem" }, fmtDateTime(c.created_at)),
        confirmBtn("Verwerfen", () => run(() => discard(c), "Vormerkung verworfen.")))));
  }

  function draw() {
    const n = rows.length;
    root.replaceChildren(
      h("h3", {}, "Änderungen fürs Brain" + (n ? " (" + n + ")" : "")),
      h("p", { class: "muted" }, "Hier sammelt sich, was du auf der Karte geändert hast. Das Brain bleibt unberührt, bis du den Stapel übergibst: „Stapel kopieren“, hier im Chat einfügen, ich übernehme ihn in Notion. Danach „Als übernommen markieren“."),
      n ? h("div", { class: "conn", "data-changes-list": "1" }, ...rows.map(item)) : h("p", { class: "muted", "data-changes-empty": "1" }, "Keine offenen Änderungen. Im Modus „Bearbeitung“ vorgemerkte Änderungen erscheinen hier."),
      n ? h("div", { class: "row" },
        h("button", { class: "btn primary", type: "button", "data-act": "copy", onclick: async () => {
          const text = batchText(batch());
          try { await navigator.clipboard.writeText(text); note("Stapel kopiert (" + n + " Schritte). Jetzt im Chat einfügen."); }
          catch (_) { download("notion-stapel_" + stamp() + ".json", JSON.stringify(batch(), null, 1), "application/json"); note("Zwischenablage gesperrt: Stapel als Datei heruntergeladen.", true); }
        } }, "Stapel kopieren"),
        h("button", { class: "btn", type: "button", "data-act": "download", onclick: () => download("notion-stapel_" + stamp() + ".json", JSON.stringify(batch(), null, 1), "application/json") }, "Als Datei laden"),
        confirmBtn("Als übernommen markieren", () => run(async () => {
          ok(await sb.from(T).update({ status: "applied", applied_at: new Date().toISOString() }).in("id", rows.map(r => r.id)));
          await onApplied();
        }, "Als übernommen markiert, Karte aus dem Brain neu geladen.")),
        confirmBtn("Alle verwerfen", () => run(async () => { ok(await sb.from(T).delete().eq("status", "pending")); }, "Alle Vormerkungen verworfen."))) : null,
      applied.length ? h("details", { "data-changes-applied": "1" }, h("summary", { class: "muted", style: "cursor:pointer" }, "Zuletzt übernommen (" + applied.length + ")"),
        h("div", { class: "conn", style: "margin-top:8px" }, ...applied.map(c => h("div", { class: "c" }, h("span", {}, describe(c).title), " ", h("span", { class: "muted" }, fmtDateTime(c.applied_at)), " ",
          h("button", { class: "linkbtn", type: "button", onclick: () => run(async () => { ok(await sb.from(T).update({ status: "pending", applied_at: null }).eq("id", c.id)); }, "Wieder offen.") }, "wieder öffnen"))))) : null);
  }
  return {
    el: root,
    changed: () => onChange(),
    async set(pending) { rows = pending; try { applied = await loadApplied(); } catch (_) { applied = []; } draw(); },
  };
}
