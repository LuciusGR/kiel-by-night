// Kiel by Night · Änderungen an der ST-Karte vormerken (Tabelle st_map_changes) und ins Brain übernehmen (automatisch per Knopf, oder als Stapel kopiert).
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
// Änderung an einem bestehenden Eintrag: diff = nur die abweichenden Eigenschaften (gegen den Stand im Brain). Leerer Unterschied = Vormerkung entfällt.
export async function queueUpdate(kind, target, label, diff, before) {
  const ex = ok(await sb.from(T).select("id").eq("status", "pending").eq("kind", kind).eq("target", target));
  if (!Object.keys(diff).length) { if (ex.length) ok(await sb.from(T).delete().in("id", ex.map(x => x.id))); return null; }
  if (ex.length) { ok(await sb.from(T).update({ payload: diff, target_label: label || "" }).eq("id", ex[0].id)); return ex[0].id; }
  return ok(await sb.from(T).insert({ kind, target, target_label: label || "", payload: diff, before }).select("id").single()).id;
}
// Löschen vormerken (im Brain wird archiviert). Offene Änderungen an demselben Eintrag entfallen.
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

// Ins Brain übernehmen: startet über die Function brain-apply den Workflow „Brain-Übernahme“ im Brain-Repo und fragt dann ab,
// bis die Vormerkungen übernommen sind. Gibt { applied, open } zurück (open = Vormerkungen, die nach der Wartezeit noch offen sind).
export const POLL_MS = 4000, POLL_MAX = 30;
export async function startApply() {
  const { data, error } = await sb.functions.invoke("brain-apply", { body: {} });
  if (error) {
    let detail = ""; try { const j = await error.context?.json?.(); detail = j?.message || j?.error || ""; } catch (_) {}
    throw new Error("Übernahme konnte nicht gestartet werden" + (detail ? ": " + detail : "."));
  }
  if (data && data.ok === false) throw new Error(data.message || "Übernahme konnte nicht gestartet werden.");
}

// Feld unter der Karte. onApplied: Karte danach frisch aus dem Brain laden.
export function changesPanel({ onChange, onApplied }) {
  const root = h("div", { class: "panel stack", "data-changes": "1", style: "margin-top:14px" });
  let rows = [], applied = [];
  const note = (text, bad) => toast(text, !!bad);
  const run = async (fn, okMsg) => { try { await fn(); if (okMsg) note(okMsg); await onChange(); } catch (e) { note(errMsg(e), true); } };
  const batch = () => buildBatch(rows, new Date().toISOString());
  let waiting = false;
  async function applyNow() {
    if (waiting) return;
    waiting = true; draw();
    try {
      const n0 = rows.length;
      await startApply();
      note("Übernahme gestartet. Das Brain setzt die Änderungen um, das dauert etwa eine Minute.");
      let left = n0;
      for (let i = 0; i < POLL_MAX; i++) {
        await new Promise(r => setTimeout(r, POLL_MS));
        left = (await loadChanges()).length;
        if (left === 0) break;
      }
      await onChange();
      if (left === 0) { await onApplied(); note("Ins Brain übernommen, Karte neu geladen."); }
      else if (left < n0) { await onApplied(); note((n0 - left) + " übernommen, " + left + " offen (Hinweis an der Änderung).", true); }
      else note("Noch nichts übernommen. Der Workflow „Brain-Übernahme“ läuft noch oder hat einen Konflikt gemeldet (Hinweis an der Änderung).", true);
    } catch (e) { note(errMsg(e), true); }
    waiting = false; draw();
  }

  function item(c) {
    const d = describe(c);
    return h("div", { class: "conn", "data-change": c.id, "data-kind": c.kind }, h("div", { class: "c" },
      h("strong", {}, d.title),
      ...d.lines.map(l => h("div", { class: "muted pre", style: "font-size:.9rem" }, l)),
      c.note ? h("div", { class: "pre", "data-change-note": "1", style: "font-size:.9rem;color:var(--warn,#c0792b)" }, "Brain: " + c.note) : null,
      h("div", { class: "row", style: "margin-top:4px" }, h("span", { class: "muted", style: "font-size:.82rem" }, fmtDateTime(c.created_at)),
        confirmBtn("Verwerfen", () => run(() => discard(c), "Vormerkung verworfen.")))));
  }

  function draw() {
    const n = rows.length;
    root.replaceChildren(
      h("h3", {}, "Änderungen fürs Brain" + (n ? " (" + n + ")" : "")),
      h("p", { class: "muted expl" }, "Hier sammelt sich, was du auf der Karte geändert hast. Das Brain bleibt unberührt, bis du „Ins Brain übernehmen“ drückst: Der Workflow im Brain-Repo setzt die Änderungen in den Seiten um (Konflikte bleiben mit Hinweis offen) und lädt die Karte danach neu. Notlösung ohne Workflow: „Stapel kopieren“, im Chat einfügen, danach „Als übernommen markieren“."),
      n ? h("div", { class: "conn", "data-changes-list": "1" }, ...rows.map(item)) : h("p", { class: "muted", "data-changes-empty": "1" }, "Keine offenen Änderungen. Im Modus „Bearbeitung“ vorgemerkte Änderungen erscheinen hier."),
      n ? h("div", { class: "row" },
        h("button", { class: "btn primary", type: "button", "data-act": "apply", disabled: waiting || undefined, onclick: applyNow }, waiting ? "Übernahme läuft …" : "Ins Brain übernehmen"),
        h("button", { class: "btn", type: "button", "data-act": "copy", onclick: async () => {
          const text = batchText(batch());
          try { await navigator.clipboard.writeText(text); note("Stapel kopiert (" + n + " Schritte). Jetzt im Chat einfügen."); }
          catch (_) { download("brain-stapel_" + stamp() + ".json", JSON.stringify(batch(), null, 1), "application/json"); note("Zwischenablage gesperrt: Stapel als Datei heruntergeladen.", true); }
        } }, "Stapel kopieren"),
        h("button", { class: "btn", type: "button", "data-act": "download", onclick: () => download("brain-stapel_" + stamp() + ".json", JSON.stringify(batch(), null, 1), "application/json") }, "Als Datei laden"),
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
