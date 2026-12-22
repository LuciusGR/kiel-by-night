// Kiel by Night · Dokumente an Karten-Elementen: Liste und Verknüpfen im Detailfeld der Spielerkarte und der Storytellerkarte
// scope "wiki": node_key = ID der Wiki-Seite (Bilder erscheinen groß unter dem Text, Dokumente als Liste).
// scope "player": node_key = Knoten-ID der Spielerkarte. scope "st": node_key = st_figures.id (nur Storyteller).
import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import { mount } from "../bridge.tsx";
import { go, sb } from "../core.ts";
import { ask, errMsg, guard, toast } from "../lib.ts";
import { IMAGE_TYPES, MAX_BYTES, typeOf, uploadDocument } from "../storage.ts";
import type { Row } from "../types.ts";
import { StoredImage } from "./pccard.tsx";

export type LinkScope = "wiki" | "player" | "st";
type Doc = Pick<Row<"documents">, "id" | "title" | "draft" | "storage_path" | "content_type">;

// Bild direkt am Karteneintrag hochladen: legt ein Dokument (Ordner „Karten-Bilder“) an und verknüpft es.
// Auf der Storytellerkarte ist das Dokument ein ST-Entwurf, damit Spieler es nicht über die Dokumentenliste sehen.
async function uploadImage(file: File, scope: LinkScope, nodeKey: string, label: string) {
  if (file.size > MAX_BYTES) throw new Error("Bild ist zu groß (max. 20 MB).");
  const type = typeOf(file, IMAGE_TYPES);
  if (!Object.values(IMAGE_TYPES).includes(type)) throw new Error("Bitte ein Bild wählen (PNG, JPG, WebP oder GIF).");
  const id = await uploadDocument(file, type, { title: (label ? label + " · " : "") + file.name.replace(/\.[^.]+$/, ""), description: "", draft: scope === "st", folder: "Karten-Bilder", tags: [] }, "bild");
  const { error } = await sb.from("document_links").insert({ document_id: id, scope, node_key: nodeKey, label });
  if (error) throw error;
}

// Verknüpfung nach Rückfrage lösen, das Dokument bleibt. Liefert false, wenn abgebrochen wurde.
export async function unlinkDocument(id: string): Promise<boolean> {
  if (!(await ask("Verknüpfung lösen?", "Das Dokument bleibt erhalten, ist aber nicht mehr hier verknüpft.", "Ja, lösen"))) return false;
  await guard(sb.from("document_links").delete().eq("id", id), "Verknüpfung gelöst."); return true;
}

export function DocLinks({ scope, nodeKey, label = "", canEdit }: { scope: LinkScope; nodeKey: string; label?: string; canEdit: boolean }) {
  const [state, setState] = useState<{ linked: { id: string; doc: Doc }[]; free: Doc[] } | null>(null), [pick, setPick] = useState("");
  const load = async () => {
    const [l, d] = await Promise.all([sb.from("document_links").select("*").eq("scope", scope).eq("node_key", nodeKey), sb.from("documents").select("id, title, draft, storage_path, content_type")]);
    if (l.error || d.error) { setState(null); return; }
    const docs = new Map(d.data.map(x => [x.id, x])), byTitle = (a: Doc, b: Doc) => a.title.localeCompare(b.title, "de");
    const linked = l.data.flatMap(x => { const doc = docs.get(x.document_id); return doc ? [{ id: x.id, doc }] : []; }).sort((a, b) => byTitle(a.doc, b.doc));
    setState({ linked, free: d.data.filter(x => !linked.some(y => y.doc.id === x.id)).sort(byTitle) }); setPick("");
  };
  useEffect(() => { load().catch(() => {}); }, [scope, nodeKey]);
  const upload = async (input: HTMLInputElement) => {
    const f = input.files && input.files[0]; if (!f) return;
    try { await uploadImage(f, scope, nodeKey, label); toast("Bild hinzugefügt."); } catch (e) { toast(errMsg(e), true); }
    input.value = ""; await load();
  };
  const link = async () => {
    if (!pick) { toast("Bitte ein Dokument wählen.", true); return; }
    await guard(sb.from("document_links").insert({ document_id: pick, scope, node_key: nodeKey, label }), "Verknüpft."); await load();
  };
  return <div class="stack" style="width:100%" data-doclinks={scope}>{state && <>
    {(state.linked.length > 0 || canEdit) && <h4 class="eyebrow" style="margin:0">{"Dokumente (" + state.linked.length + ")"}</h4>}
    {/* Bilder unter den verknüpften Dokumenten erscheinen als Vorschau (z. B. ein Porträt der Person oder ein Foto des Ortes) */}
    <div class="row doc-thumbs doc-figures">{state.linked.filter(x => /^image\//.test(x.doc.content_type || "")).map(x => <StoredImage key={x.id} path={x.doc.storage_path} class="doc-thumb doc-thumb-large" />)}</div>
    {state.linked.map(({ id, doc }) => <div key={id} class="conn"><div class="c">
      <button class="linkbtn" type="button" title="Im Bereich Dokumente zeigen" onClick={() => go("docs", { focus: doc.id })}>{doc.title}</button>
      {canEdit && <button class="btn small" type="button" style="margin-left:8px" aria-label={"Verknüpfung lösen: " + doc.title} onClick={async () => { if (await unlinkDocument(id)) await load(); }}>×</button>}</div></div>)}
    {canEdit && <div class="row" style="align-items:center"><label class="btn small" style="cursor:pointer" data-img-upload={scope}>Bild hinzufügen
      <input type="file" accept={Object.values(IMAGE_TYPES).join(",")} hidden aria-label="Bild hinzufügen" onChange={e => upload(e.currentTarget)} /></label></div>}
    {canEdit && state.free.length > 0 && <div class="row" style="align-items:center"><div class="field" style="flex:1 1 180px">
      <select aria-label="Dokument verknüpfen" value={pick} onChange={e => setPick(e.currentTarget.value)}><option value="">Dokument wählen …</option>
        {state.free.map(x => <option key={x.id} value={x.id}>{x.title + (x.draft ? " (Entwurf)" : "")}</option>)}</select></div>
      <button class="btn small" type="button" onClick={link}>Verknüpfen</button></div>}
  </>}</div>;
}
// Übergang für die Karten
export const docLinksBox = (scope: LinkScope, nodeKey: string, label: string, canEdit: boolean) => mount(h(DocLinks, { scope, nodeKey, label, canEdit }));
