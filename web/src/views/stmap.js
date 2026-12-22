// Kiel by Night · ST-Karte: Figuren und Beziehungen aus der Website-Datenbank (st_figures, st_relations), direkt bearbeitbar.
// Der Abgleich mit dem Brain steht im Feld darunter (stsync.js). Reine Logik: ../stmap_logic.ts
import { h, toast, errMsg } from "../lib.ts";
import { sb, go } from "../core.ts";
import { MapView, normType, normSect } from "./map.js";
import { savePositions, loadPositions } from "./playermap.js";
import { sceneMentions, resetNpcCache } from "./scenes.tsx";
import { docLinksBox } from "./doclinks.tsx";
import { ST_CLUSTER_LAYOUT } from "./stlayout.js";
import { syncPanel } from "./stsync.js";
import { buildGraph, figureSet, relationSet, NODE_FIELDS, WESEN } from "../stmap_logic.ts";

const H = { normType, normSect };
const ok = r => { if (r.error) throw r.error; return r.data; };

export function stMap(root, focus) {
  let view = { nodes: new Map(), edges: new Map() }, reloadMap = async () => {};
  const panel = syncPanel({ onSynced: () => reloadMap(), restore: async (table, id) => { ok(await sb.from(table).update({ archived_at: null }).eq("id", id)); panel.schedule(); await reloadMap(); } });
  // Schreiben: Fehler als Hinweis zeigen und weiterreichen (das Formular bleibt offen), danach den Abgleich vormerken
  const write = (fn, msg) => async (...a) => {
    try { const r = await fn(...a); if (r === false) { toast("Nichts geändert."); return; } resetNpcCache(); toast(msg); panel.schedule(); return r; }
    catch (e) { toast(errMsg(e), true); throw e; }
  };
  const patch = (table, set, id) => Object.keys(set).length ? sb.from(table).update(set).eq("id", id).select("id").then(r => { if (!ok(r).length) throw new Error("Der Eintrag wurde nicht gefunden."); }) : Promise.resolve(false);
  const archive = (table, id) => patch(table, { archived_at: new Date().toISOString() }, id);

  const src = {
    editable: true, freeLayout: true, sects: true, legend: true, exportName: "storytellerkarte", focus: focus || null,
    types: WESEN, nodeFields: NODE_FIELDS, descLabel: "Notizen", deleteLabel: "Archivieren",
    canEditNode: n => !!n.raw, canDeleteNode: n => !!n.raw,
    noDeleteText: "Dieser Eintrag (Ort, Organisation) ist keine Figur. Er verschwindet, wenn keine Verbindung ihn mehr nennt.",
    presetLayouts: [{ label: "Cluster-Anordnung", title: "Stellt die gespeicherte Gruppen-Anordnung wieder her (Figuren nach Beziehungen gruppiert)", positions: ST_CLUSTER_LAYOUT }],
    async load() {
      let figures, relations, state, log;
      try {
        const r = await Promise.all([sb.from("st_figures").select("*").order("name"), sb.from("st_relations").select("*").order("id"), sb.from("st_sync_state").select("*").eq("id", 1).maybeSingle(), sb.from("st_sync_log").select("*").order("at", { ascending: false }).limit(30)]);
        [figures, relations, state, log] = r.map(ok);
      } catch (e) { throw new Error("Figuren und Beziehungen konnten nicht geladen werden: " + errMsg(e)); }
      const positions = await loadPositions("st");
      view = buildGraph(figures, relations, H);
      panel.set({ figures, relations, state, log });
      return { ...view, positions };
    },
    watch(onChange) { reloadMap = async () => onChange(); return () => { reloadMap = async () => {}; }; }, // offenes Formular bleibt stehen (MapView)
    savePositions: list => savePositions("st", list),
    addNode: write(async b => ok(await sb.from("st_figures").insert(figureSet(b, null, H)).select("id").single()).id, "Angelegt."),
    updateNode: write((id, b) => patch("st_figures", figureSet(b, view.nodes.get(id).raw, H), id), "Gespeichert."),
    deleteNode: write(id => archive("st_figures", id), "Archiviert, samt ihren Verbindungen. Zurückholen: Archiv unter der Karte."),
    addEdge: write(async b => { ok(await sb.from("st_relations").insert(relationSet(b, null, view.nodes))); }, "Verbindung angelegt."),
    updateEdge: write((id, b) => patch("st_relations", relationSet(b, view.edges.get(id), view.nodes), id), "Gespeichert."),
    deleteEdge: write(id => archive("st_relations", id), "Verbindung archiviert."),
    metaRows: n => {
      const r = n.raw; if (!r) return [];
      return [["Clan", r.clan], ["Sekte", r.sect || r.clan_sect], ["Status", r.status], ["Kategorie", r.category], ["Rang", r.rank], ["Fraktion", r.faction !== "-" ? r.faction : ""], ["Map-Label", r.label]].filter(([, v]) => v);
    },
    nodeExtras: (n) => [
      n.raw ? mentionsBox(n.raw.id) : null,
      n.raw ? docLinksBox("st", n.raw.id, n.label, true) : null,
      h("button", { class: "btn small", type: "button", onclick: async () => {
        try { await ensurePlayerNode(n); toast("„" + n.label + "“ steht auf der Spielerkarte."); } catch (e) { toast("Fehler: " + (e.message || e), true); }
      } }, "Auf Spielerkarte"),
      // Enthüllen in einem Schritt: wählen, welche Angaben die Spieler sehen sollen
      n.raw ? h("button", { class: "btn small", type: "button", onclick: () => revealDialog(n) }, "Mit Angaben …") : null,
    ].filter(Boolean),
    edgeExtras: (e, id, nodes) => [h("button", { class: "btn small", type: "button", onclick: async () => {
      try {
        const a = await ensurePlayerNode(nodes.get(e.from)), b = await ensurePlayerNode(nodes.get(e.to));
        const { data: ex, error } = await sb.from("player_map_edges").select("id").or(`and(from_node.eq.${a},to_node.eq.${b}),and(from_node.eq.${b},to_node.eq.${a})`);
        if (error) throw error;
        if (ex.length) { toast("Diese Verbindung gibt es auf der Spielerkarte schon."); return; }
        // bewusst ohne Beschriftung und Beschreibung
        const { error: e2 } = await sb.from("player_map_edges").insert({ from_node: a, to_node: b, label: "", description: "", direction: e.direction });
        if (e2) throw e2;
        toast("Verbindung auf die Spielerkarte geschoben.");
      } catch (err) { toast("Fehler: " + (err.message || err), true); }
    } }, "Auf Spielerkarte")],
  };
  MapView(root, src);
  root.append(panel.el);
}

// "Kommt vor in": Szenen, in denen dieser NPC verknüpft ist (mit Motivation der jeweiligen Szene)
function mentionsBox(figureId) {
  const box = h("div", { class: "stack", style: "width:100%", "data-mentions": "1" });
  sceneMentions(figureId).then(list => {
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
  const opts = [["type", "Typ", n.type], ["sect", "Sekte", n.sect], ["description", "Beschreibung (deine Notizen)", n.description]].filter(([, , v]) => v);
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

// Nur der Name. Typ (Kindred, Sterblicher, …) bleibt leer: Die Spieler tragen ihn selbst ein, weil er nicht immer offensichtlich ist. Keine Beschreibung, keine Tags.
async function ensurePlayerNode(n) {
  const { data, error } = await sb.from("player_map_nodes").select("id, label");
  if (error) throw error;
  const hit = data.find(d => d.label.toLowerCase() === n.label.toLowerCase());
  if (hit) return hit.id;
  const { data: r, error: e2 } = await sb.from("player_map_nodes").insert({ label: n.label, type: "", tags: n.pc ? ["Spielercharakter"] : [], description: "", is_pc: !!n.pc }).select("id").single();
  if (e2) throw e2;
  return r.id;
}
