// Kiel by Night · Dokumente an Karten-Elementen: Liste und Verknüpfen im Detailfeld der Spielerkarte und der Storytellerkarte
// scope "wiki": node_key = ID der Wiki-Seite (Bilder erscheinen groß unter dem Text, Dokumente als Liste).
// scope "player": node_key = Knoten-ID der Spielerkarte. scope "st": node_key = Notion-ID des NPC (nur Storyteller).
import { h, toast, guard, errMsg, ask } from "../lib.js";
import { sb, S, go } from "../core.js";
import { portraitImg } from "./characters.js";

const IMG_TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
const IMG_MAX = 20 * 1024 * 1024;
const safeName = n => n.normalize("NFKD").replace(/[^\w.\-]+/g, "_").replace(/_+/g, "_").slice(-80) || "bild";

// Bild direkt am Karteneintrag hochladen: legt ein Dokument (Ordner „Karten-Bilder“) an und verknüpft es.
// Auf der Storytellerkarte ist das Dokument ein ST-Entwurf, damit Spieler es nicht über die Dokumentenliste sehen.
async function uploadImage(file, scope, key, label) {
  if (file.size > IMG_MAX) throw new Error("Bild ist zu groß (max. 20 MB).");
  const type = file.type || IMG_TYPES[(file.name.split(".").pop() || "").toLowerCase()] || "";
  if (!Object.values(IMG_TYPES).includes(type)) throw new Error("Bitte ein Bild wählen (PNG, JPG, WebP oder GIF).");
  const path = `${S.user.id}/${crypto.randomUUID()}-${safeName(file.name)}`;
  const up = await sb.storage.from("documents").upload(path, file, { contentType: type, upsert: false });
  if (up.error) throw up.error;
  const ins = await sb.from("documents").insert({ title: (label ? label + " · " : "") + file.name.replace(/\.[^.]+$/, ""), description: "", storage_path: path, file_name: file.name, content_type: type, size_bytes: file.size, draft: scope === "st", folder: "Karten-Bilder", tags: [] }).select("id").single();
  if (ins.error || !ins.data) { await sb.storage.from("documents").remove([path]); throw ins.error || new Error("Dokument konnte nicht angelegt werden."); }
  const lk = await sb.from("document_links").insert({ document_id: ins.data.id, scope, node_key: key, label: label || "" });
  if (lk.error) throw lk.error;
}

export function docLinksBox(scope, key, label, canEdit, opts) {
  const large = !opts || opts.large !== false; // Vorschau in natürlichem Seitenverhältnis (seit 1.77.5), nicht mehr quadratisch zugeschnitten
  const box = h("div", { class: "stack", style: "width:100%", "data-doclinks": scope });
  async function draw() {
    const [l, d] = await Promise.all([sb.from("document_links").select("*").eq("scope", scope).eq("node_key", key), sb.from("documents").select("id, title, draft, storage_path, content_type")]);
    if (l.error || d.error) { box.replaceChildren(); return; }
    const docs = new Map(d.data.map(x => [x.id, x]));
    const linked = l.data.filter(x => docs.has(x.document_id)).sort((a, b) => docs.get(a.document_id).title.localeCompare(docs.get(b.document_id).title, "de"));
    const free = d.data.filter(x => !linked.some(y => y.document_id === x.id)).sort((a, b) => a.title.localeCompare(b.title, "de"));
    const sel = h("select", { "aria-label": "Dokument verknüpfen" }, h("option", { value: "" }, "Dokument wählen …"), ...free.map(x => h("option", { value: x.id }, x.title + (x.draft ? " (Entwurf)" : ""))));
    box.replaceChildren(
      linked.length || canEdit ? h("h4", { class: "eyebrow", style: "margin:0" }, "Dokumente (" + linked.length + ")") : null,
      // Bilder unter den verknüpften Dokumenten erscheinen als Vorschau (z. B. ein Porträt der Person oder ein Foto des Ortes)
      h("div", { class: "row doc-thumbs" + (large ? " doc-figures" : "") }, ...linked.map(x => docs.get(x.document_id)).filter(d => /^image\//.test(d.content_type || "")).map(d => portraitImg({ path: d.storage_path }, large ? "doc-thumb doc-thumb-large" : "doc-thumb"))),
      ...linked.map(x => { const t = docs.get(x.document_id).title; return h("div", { class: "conn" }, h("div", { class: "c" },
        h("button", { class: "linkbtn", type: "button", title: "Im Bereich Dokumente zeigen", onclick: () => go("docs", { focus: x.document_id }) }, t),
        canEdit ? h("button", { class: "btn small", type: "button", style: "margin-left:8px", "aria-label": "Verknüpfung lösen: " + t, onclick: async () => { if (!(await ask("Verknüpfung lösen?", "Das Dokument bleibt erhalten, ist aber nicht mehr hier verknüpft.", "Ja, lösen"))) return; await guard(sb.from("document_links").delete().eq("id", x.id), "Verknüpfung gelöst."); await draw(); } }, "×") : null)); }),
      canEdit ? h("div", { class: "row", style: "align-items:center" },
        h("label", { class: "btn small", style: "cursor:pointer", "data-img-upload": scope }, "Bild hinzufügen",
          h("input", { type: "file", accept: Object.values(IMG_TYPES).join(","), hidden: true, "aria-label": "Bild hinzufügen", onchange: async e => {
            const f = e.target.files && e.target.files[0]; if (!f) return;
            try { await uploadImage(f, scope, key, label); toast("Bild hinzugefügt."); } catch (er) { toast(errMsg(er), true); }
            e.target.value = ""; await draw();
          } }))) : null,
      canEdit && free.length ? h("div", { class: "row", style: "align-items:center" }, h("div", { class: "field", style: "flex:1 1 180px" }, sel),
        h("button", { class: "btn small", type: "button", onclick: async () => {
          if (!sel.value) { toast("Bitte ein Dokument wählen.", true); return; }
          await guard(sb.from("document_links").insert({ document_id: sel.value, scope, node_key: key, label: label || "" }), "Verknüpft.");
          await draw();
        } }, "Verknüpfen")) : null);
  }
  draw().catch(() => {});
  return box;
}
