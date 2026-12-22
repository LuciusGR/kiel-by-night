// Kiel by Night · Feld „Abgleich mit dem Brain“ unter der ST-Karte (nur Storyteller).
// Die Karte speichert sofort in st_figures und st_relations. Der Abgleich mit dem Brain läuft im Brain-Repo (Workflow „ST-Karte abgleichen“);
// die Website stößt ihn nur an (Edge Function brain-apply): kurz nach der letzten Änderung, beim Verlassen der Karte oder per Knopf.
import { h, toast, errMsg, fmtDateTime, onHide } from "../lib.ts";
import { sb, onCleanup } from "../core.ts";
import { relationName, openCount } from "../stmap_logic.ts";

export const WAIT_MS = 90000, POLL_MS = 4000, POLL_MAX = 45;

async function startSync() {
  const { data, error } = await sb.functions.invoke("brain-apply", { body: {} });
  let detail = (data && data.ok === false && data.message) || "";
  if (error) try { const j = await error.context?.json?.(); detail = j?.message || j?.error || ""; } catch (_) {}
  if (error || detail) throw new Error("Abgleich konnte nicht gestartet werden" + (detail ? ": " + detail : "."));
}
const lastAt = async () => { const { data, error } = await sb.from("st_sync_state").select("last_at").eq("id", 1).maybeSingle(); if (error) throw error; return data ? data.last_at : null; };

// onSynced: Karte neu laden · restore(tabelle, id): Eintrag aus dem Archiv zurückholen
export function syncPanel({ onSynced, restore }) {
  const root = h("div", { class: "panel stack", "data-stsync": "1", style: "margin-top:14px" });
  let d = { figures: [], relations: [], state: null, log: [] }, running = false, problem = "", timer = null, alive = true, open = {};
  const pending = () => openCount(d.figures, d.relations, d.state);

  async function run(byHand) {
    clearTimeout(timer); timer = null;
    if (running) return;
    running = true; problem = ""; draw();
    try {
      const before = d.state ? d.state.last_at : null;
      await startSync();
      if (byHand) toast("Abgleich gestartet, das dauert etwa eine Minute.");
      let done = false;
      for (let i = 0; i < POLL_MAX && alive && !done; i++) { await new Promise(r => setTimeout(r, POLL_MS)); done = (await lastAt()) !== before; }
      if (!alive) return;
      if (done) { if (byHand) toast("Abgeglichen."); await onSynced(); }
      else problem = "Der Abgleich hat sich noch nicht zurückgemeldet. Protokoll: Workflow „ST-Karte abgleichen“ im Brain-Repo.";
    } catch (e) { problem = errMsg(e); if (byHand) toast(problem, true); }
    finally { running = false; if (alive) draw(); }
  }
  // Nach einer Änderung: warten, bis eine Weile nichts mehr kommt, dann einmal abgleichen
  const schedule = (ms = WAIT_MS) => { clearTimeout(timer); timer = setTimeout(() => run(false), ms); };
  onCleanup(onHide(() => { if (timer) run(false); }));
  onCleanup(() => { alive = false; if (timer && !running) startSync().catch(() => {}); clearTimeout(timer); });

  const section = (key, title, items) => items.length ? h("details", { "data-stsync-list": key, open: open[key] ? true : null, ontoggle: ev => { open[key] = ev.target.open; } },
    h("summary", { class: "muted", style: "cursor:pointer" }, title + " (" + items.length + ")"), h("div", { class: "conn", style: "margin-top:8px" }, ...items)) : null;
  const short = v => { const s = String(v || ""); return s ? (s.length > 200 ? s.slice(0, 200) + " …" : s) : "(leer)"; };
  const archived = (table, r, title) => h("div", { class: "c", "data-archived": r.id }, h("span", {}, title), " ", h("span", { class: "muted" }, fmtDateTime(r.archived_at)), " ",
    h("button", { class: "linkbtn", type: "button", onclick: async () => { try { await restore(table, r.id); toast("Wiederhergestellt."); } catch (e) { toast(errMsg(e), true); } } }, "wiederherstellen"));

  function draw() {
    const n = pending(), warn = ((d.state || {}).summary || {}).warnungen || [];
    root.replaceChildren(h("h3", {}, "Abgleich mit dem Brain"),
      h("p", { class: "muted expl" }, "Änderungen auf der Karte sind sofort gespeichert. Ins Brain gehen sie kurz nach der letzten Änderung von selbst, Änderungen im Brain kommen genauso hierher. Wurde dasselbe Feld auf beiden Seiten geändert, gilt die neuere Änderung; der andere Wert steht unten."),
      h("div", { class: "row", style: "align-items:center" },
        h("button", { class: "btn", type: "button", "data-act": "sync", disabled: running || undefined, onclick: () => run(true) }, running ? "Abgleich läuft …" : "Jetzt abgleichen"),
        h("span", { class: "muted", role: "status", "data-stsync-status": "1" }, (d.state ? "Letzter Abgleich: " + fmtDateTime(d.state.last_at) : "Noch nie abgeglichen") + (n ? " · " + n + (n === 1 ? " Änderung" : " Änderungen") + " noch nicht im Brain" : " · alles im Brain"))),
      problem ? h("div", { class: "notice bad", "data-stsync-problem": "1" }, problem) : null,
      warn.length ? h("div", { class: "notice", "data-stsync-warn": "1" }, h("strong", {}, "Hinweise des letzten Abgleichs"), h("ul", { style: "margin:6px 0 0;padding-left:20px" }, ...warn.map(w => h("li", {}, w)))) : null,
      section("log", "Überschriebene Werte", d.log.map(l => h("div", { class: "c" }, h("strong", {}, (l.label || l.target) + " · " + l.field), " ", h("span", { class: "muted" }, fmtDateTime(l.at) + ", übernommen aus: " + (l.winner === "brain" ? "Brain" : "Website")),
        h("div", { class: "pre muted", style: "font-size:.9rem" }, "Überschrieben: " + short(l.lost_value)), h("div", { class: "pre muted", style: "font-size:.9rem" }, "Gilt jetzt: " + short(l.won_value))))),
      section("archive", "Archiv", [...d.figures.filter(f => f.archived_at).map(f => archived("st_figures", f, f.name)),
        ...d.relations.filter(r => r.archived_at && !r.archived_with).map(r => archived("st_relations", r, relationName(r, d.figures)))]));
  }
  draw();
  let first = true;
  return {
    el: root, schedule,
    set(next) { d = next; draw(); if (first) { first = false; if (pending() && !running) schedule(5000); } }, // beim letzten Mal liegen geblieben
  };
}
