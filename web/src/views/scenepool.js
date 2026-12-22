// Kiel by Night · Tab Szenen (nur Storyteller): Szenenkarten sammeln, ohne sie vorab einer Session zuzuordnen
import { h, head, toast, guard, ask } from "../lib.ts";
import { groupThreads, similarPairs, renameInScenes } from "../threads_logic.ts";
import { S, sb, go, registerView } from "../core.ts";
import { sceneBoard, resetNpcCache, STATUS } from "./scenes.js";
import { stTabs } from "./sttabs.tsx";

const MODES = [["pool", "Vorrat"], ["assigned", "Zugeordnet"], ["all", "Alle"], ["threads", "Fäden"]];

registerView("scenes", async m => {
  if (!S.isST) { m.append(h("div", { class: "notice bad" }, "Dieser Bereich ist nur für den Storyteller.")); return; }
  resetNpcCache();
  const mode = MODES.some(([k]) => k === (S.arg && S.arg.mode)) ? S.arg.mode : "pool";
  const tg = h("div", { class: "toggle", role: "group", "aria-label": "Szenen anzeigen" },
    ...MODES.map(([k, l]) => h("button", { type: "button", "aria-pressed": String(mode === k), onclick: () => go("scenes", { mode: k }) }, l)));
  const headEl = head("Szenen", "Hier sammelst du Szenenkarten, ohne dafür Sessions im Voraus planen zu müssen. Nur du siehst sie.", stTabs("scenes"));
  if (mode === "threads") { m.append(headEl, h("div", { style: "margin-bottom:14px" }, tg), await threadsView()); return; }
  const search = h("input", { type: "search", id: "scene-search", placeholder: "Szenen durchsuchen …", "aria-label": "Szenen durchsuchen" });
  const board = sceneBoard({
    session: null, mode,
    title: { pool: "Vorrat", assigned: "Zugeordnete Szenen", all: "Alle Szenen" }[mode],
    text: { pool: "Szenen ohne feste Session. Ordne sie einer Session zu, sobald du weißt, wann du sie spielst.", assigned: "Szenen, die schon in einer Session liegen. Du kannst sie verschieben oder in den Vorrat zurücklegen.", all: "Vorrat und zugeordnete Szenen zusammen, nach Session sortiert." }[mode],
    empty: { pool: "Der Vorrat ist leer. Lege mit „Neue Szene“ oder „Szenen importieren“ Karten an.", assigned: "Noch keine Szene ist einer Session zugeordnet.", all: "Noch keine Szenenkarten." }[mode],
  });
  search.addEventListener("input", () => board.setQuery(search.value));
  const { data: chr } = await sb.from("chronicles").select("id, title, sort").order("sort");
  const chron = h("select", { id: "scene-chron", "aria-label": "Nach Chronik filtern" }, h("option", { value: "" }, "Alle Chroniken"), h("option", { value: "none" }, "Ohne Chronik"), ...(chr || []).map(c => h("option", { value: c.id }, c.title)));
  chron.addEventListener("change", () => board.setChronicle(chron.value));
  m.append(headEl, h("div", { style: "margin-bottom:14px" }, tg), h("div", { class: "map-tools" }, search, chron), board);
});

// Fäden über alle Szenen: jeder Faden mit den Szenen, in denen er vorkommt. Offen ist ein Faden, solange eine seiner Szenen noch offen ist.
// Schreibweisen, die sich nur in Groß/Klein, Umlauten, Anführungszeichen oder Satzzeichen unterscheiden, sind ein Faden (threads_logic.js).
// Seit 1.32.0: umbenennen, Schreibweisen vereinheitlichen und ähnliche Fäden (Tippfehler) zusammenführen; das ändert die Szenen.
async function threadsView() {
  const box = h("div", { class: "stack", "data-threads": "1" });
  async function rename(scenes, fromKeys, to, msg) {
    to = String(to || "").trim(); if (!to) { toast("Bitte einen Namen eintragen.", true); return; }
    const changes = renameInScenes(scenes, fromKeys, to);
    for (const c of changes) await guard(sb.from("scenes").update({ threads: c.threads }).eq("id", c.id));
    toast(msg + " (" + changes.length + (changes.length === 1 ? " Szene" : " Szenen") + " geändert)."); await draw();
  }
  async function draw() {
    const { data, error } = await sb.from("scenes").select("id, title, session_number, position, status, threads");
    if (error) { box.replaceChildren(h("div", { class: "notice bad" }, "Fäden konnten nicht geladen werden.")); return; }
    const list = groupThreads(data).map(t => ({ ...t, open: t.scenes.some(s => s.status === "open" || s.status === "postponed") })).sort((a, b) => (a.open ? 0 : 1) - (b.open ? 0 : 1) || a.title.localeCompare(b.title, "de"));
    if (!list.length) { box.replaceChildren(h("div", { class: "empty" }, "Noch keine Fäden. Trage sie im Feld „Fäden“ einer Szene ein (durch Komma getrennt).")); return; }
    const where = s => s.session_number == null ? "Vorrat" : "Session " + s.session_number;
    const pairs = similarPairs(list);
    box.replaceChildren(h("p", { class: "muted" }, list.filter(t => t.open).length + " offen, " + list.filter(t => !t.open).length + " erledigt. Ein Faden gilt als erledigt, wenn alle seine Szenen gespielt oder übersprungen sind. Groß/Klein, Umlaute und Anführungszeichen zählen nicht als eigener Faden."),
      pairs.length ? h("div", { class: "notice", "data-thread-similar": "1" }, h("strong", {}, "Ähnliche Fäden, vielleicht Tippfehler:"),
        ...pairs.map(pr => h("div", { class: "row", style: "align-items:center;margin-top:6px" }, h("span", {}, "„" + pr.from.title + "“ (" + pr.from.scenes.length + ") und „" + pr.to.title + "“ (" + pr.to.scenes.length + ")"),
          h("button", { class: "btn small", type: "button", onclick: async () => { if (await ask("Fäden zusammenführen", "Alle Szenen mit „" + pr.from.title + "“ bekommen stattdessen „" + pr.to.title + "“.", "Zusammenführen")) await rename(data, [pr.from.key], pr.to.title, "Zusammengeführt"); } }, "Zu „" + pr.to.title + "“ zusammenführen")))) : null,
      ...list.map(t => {
        const input = h("input", { type: "text", value: t.title, "aria-label": "Neuer Name für " + t.title, style: "max-width:320px" });
        const form = h("div", { class: "row", hidden: true, "data-thread-rename": "1" }, input,
          h("button", { class: "btn small primary", type: "button", onclick: () => rename(data, [t.key], input.value, "Umbenannt") }, "Übernehmen"),
          h("button", { class: "btn small", type: "button", onclick: () => { form.hidden = true; } }, "Abbrechen"));
        return h("div", { class: "panel stack", "data-thread": t.title },
          h("div", { class: "row", style: "align-items:baseline" }, h("strong", {}, t.title), h("span", { class: t.open ? "badge st" : "badge" }, t.open ? "offen" : "erledigt"), h("span", { class: "muted" }, t.scenes.length + (t.scenes.length === 1 ? " Szene" : " Szenen")),
            h("button", { class: "btn small", type: "button", onclick: () => { form.hidden = !form.hidden; if (!form.hidden) input.focus(); } }, "Umbenennen")),
          t.variants.length > 1 ? h("div", { class: "row", style: "align-items:center", "data-thread-variants": "1" }, h("span", { class: "muted" }, "Auch geschrieben: " + t.variants.filter(v => v !== t.title).map(v => "„" + v + "“").join(", ")),
            h("button", { class: "btn small", type: "button", onclick: () => rename(data, [t.key], t.title, "Schreibweise vereinheitlicht") }, "Überall „" + t.title + "“ schreiben")) : null,
          form,
          h("div", { class: "conn" }, ...t.scenes.slice().sort((a, b) => (a.session_number ?? 1e9) - (b.session_number ?? 1e9) || a.position - b.position).map(s => h("div", { class: "c" },
            h("button", { class: "linkbtn", type: "button", onclick: () => s.session_number == null ? go("scenes") : go("sessions", { session: s.session_number }) }, where(s) + " · " + s.title), " ", h("span", { class: "muted" }, STATUS[s.status])))));
      }));
  }
  await draw();
  return box;
}
