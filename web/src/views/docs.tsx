// Kiel by Night · Dokumente (Supabase Storage, privater Bucket "documents")
// Alle laden hoch, Spieler löschen nur eigene Dateien. ST-Entwürfe sind für Spieler unsichtbar (RLS + Storage-Policy).
import { useEffect, useRef, useState } from "preact/hooks";
import { S, authorName, go, sb } from "../core.ts";
import { NO_FOLDER, applyTag, docMatches, folderSuggestions, parseTags, tagSuggestions } from "../doc_filter.ts";
import { errMsg, fmtDate, guard, toast } from "../lib.ts";
import { pdfJs } from "../pdf.ts";
import { BUCKET, FILE_TYPES, MAX_BYTES, typeOf, uploadDocument } from "../storage.ts";
import type { Row } from "../types.ts";
import { ConfirmButton, Empty, Field, Fold, Head, Skeleton, StBadge, registerPage, useLoad } from "../ui.tsx";
import { unlinkDocument } from "./doclinks.tsx";

type Doc = Row<"documents"> & { thumb: string | null };
interface Filter { folder: string; tags: string[] }
interface DocsData { docs: Doc[]; links: Row<"document_links">[]; nodes: Map<string, string>; pages: Map<string, string> }
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const byName = (a: string, b: string) => a.localeCompare(b, "de");

async function loadDocs(): Promise<DocsData | null> {
  const { data, error } = await sb.from("documents").select("*").order("created_at", { ascending: false });
  if (error) { toast(errMsg(error), true); return null; }
  // Verknüpfungen mit Knoten der Karten (Spielerkarte für alle, Storytellerkarte nur ST); fehlen sie noch, bleibt die Liste leer
  const [lk, pn, wp] = await Promise.all([sb.from("document_links").select("*"), sb.from("player_map_nodes").select("id, label"), sb.from("wiki_pages").select("id, title")]);
  // Vorschaubilder: signierte URLs (1 h), nur für Bilder und PDF
  const paths = data.filter(x => x.content_type.startsWith("image/") || x.content_type === "application/pdf").map(x => x.storage_path);
  const urls = paths.length ? (await sb.storage.from(BUCKET).createSignedUrls(paths, 3600)).data || [] : [], byPath = new Map(urls.map(u => [u.path, u.signedUrl]));
  return { docs: data.map(x => ({ ...x, thumb: byPath.get(x.storage_path) || null })), links: (lk.data || []).filter(l => l.scope !== "st" || S.isST),
    nodes: new Map((pn.data || []).map(x => [x.id, x.label])), pages: new Map((wp.data || []).map(x => [x.id, x.title])) };
}

// ---------- Hochladen ----------
// Bild vor dem Hochladen drehen (seit 1.32.0): Vorschau mit "Drehen", gedreht wird beim Hochladen im Browser (Canvas).
// Nur JPEG, PNG und WEBP; GIF bliebe sonst ohne Animation. Handyfotos liegen oft quer.
const ROTATABLE = ["image/jpeg", "image/png", "image/webp"];
async function rotated(file: File, deg: number): Promise<File> {
  if (!deg || !ROTATABLE.includes(file.type)) return file;
  const bmp = await createImageBitmap(file), side = deg === 90 || deg === 270;
  const cv = document.createElement("canvas"); cv.width = side ? bmp.height : bmp.width; cv.height = side ? bmp.width : bmp.height;
  const cx = cv.getContext("2d")!; cx.translate(cv.width / 2, cv.height / 2); cx.rotate(deg * Math.PI / 180); cx.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
  const blob = await new Promise<Blob | null>(res => cv.toBlob(res, file.type, 0.92));
  return blob ? new File([blob], file.name, { type: file.type }) : file;
}
// Feld mit Vervollständigung: beim Tippen erscheinen vorhandene Tags (Wort nach dem letzten Komma) oder, mit single, vorhandene Ordner (ganzes Feld).
function TagInput({ id, value, all, onChange, placeholder, single, maxlength }: { id: string; value: string; all: string[]; onChange: (v: string) => void; placeholder?: string; single?: boolean; maxlength?: number }) {
  const [open, setOpen] = useState(false), [hi, setHi] = useState(-1), list = open ? (single ? folderSuggestions(value, all) : tagSuggestions(value, all)) : [];
  const pick = (t: string) => { onChange(single ? t : applyTag(value, t)); setHi(-1); setOpen(!single); };
  const key = (e: KeyboardEvent) => {
    if (!list.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((hi + 1) % list.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((hi - 1 + list.length) % list.length); }
    else if (e.key === "Enter" && hi >= 0) { e.preventDefault(); pick(list[hi]); }
    else if (e.key === "Escape") setOpen(false);
  };
  return <div class="tag-input"><input type="text" id={id} placeholder={placeholder} autocomplete="off" maxlength={maxlength} role="combobox" aria-expanded={list.length > 0} aria-controls={id + "-list"} value={value}
    onInput={e => { onChange(e.currentTarget.value); setOpen(true); setHi(-1); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={key} />
    {list.length > 0 && <ul class="tag-suggest" id={id + "-list"} role="listbox" data-tag-suggest="1">{list.map((t, i) =>
      <li key={t} role="option" aria-selected={i === hi} class={i === hi ? "on" : ""} data-tag-option={t} data-tag-kind={single ? "folder" : "tag"} onPointerDown={e => { e.preventDefault(); pick(t); }}>{(single ? "" : "#") + t}</li>)}</ul>}</div>;
}
const NEW = { title: "", description: "", folder: "", tags: "", draft: false };
function Upload({ folders, allTags, onDone }: { folders: string[]; allTags: string[]; onDone: () => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null), [f, setF] = useState(NEW), [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null), [deg, setDeg] = useState(0);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const text = (k: "title" | "description" | "folder" | "tags") => ({ value: f[k], onInput: (e: { currentTarget: HTMLInputElement }) => setF({ ...f, [k]: e.currentTarget.value }) });
  const pick = () => { const file = input.current?.files?.[0]; setDeg(0); setPreview(file && ROTATABLE.includes(file.type) ? URL.createObjectURL(file) : null); };
  const upload = async () => {
    const file = input.current?.files?.[0];
    if (!file) { toast("Bitte eine Datei wählen.", true); return; }
    if (file.size > MAX_BYTES) { toast("Datei ist zu groß (max. 20 MB).", true); return; }
    const type = typeOf(file, FILE_TYPES);
    if (!Object.values(FILE_TYPES).includes(type)) { toast("Dateityp wird nicht unterstützt (PDF, Bild, Text).", true); return; }
    setBusy(true);
    try {
      await uploadDocument(await rotated(file, deg).catch(() => file), type, { title: f.title.trim() || file.name, description: f.description.trim(), draft: S.isST && f.draft, folder: f.folder.trim().slice(0, 60), tags: parseTags(f.tags) });
      toast("Hochgeladen."); if (input.current) input.current.value = ""; setF({ ...NEW, draft: f.draft }); setPreview(null); setDeg(0);
      await onDone();
    } catch (e) { toast(errMsg(e), true); }
    setBusy(false);
  };
  return <Fold title="Neues Dokument" closed class="panel stack" style="margin-bottom:20px" data-upload="1">
    <div class="row"><Field label="Datei (PDF, Bild, Text · max. 20 MB)" id="up-file"><input type="file" id="up-file" ref={input} accept={Object.values(FILE_TYPES).join(",")} onChange={pick} /></Field>
      <Field label="Titel" id="up-title"><input type="text" id="up-title" placeholder="Titel" {...text("title")} /></Field>
      <Field label="Beschreibung" id="up-desc"><input type="text" id="up-desc" placeholder="Kurzbeschreibung (optional)" {...text("description")} /></Field></div>
    <div class="row"><Field label="Ordner (optional)" id="up-folder"><TagInput id="up-folder" placeholder="z. B. Handouts" single maxlength={60} all={folders} value={f.folder} onChange={v => setF({ ...f, folder: v })} /></Field>
      <Field label="Tags (optional)" id="up-tags"><TagInput id="up-tags" placeholder="Tags, mit Komma getrennt" all={allTags} value={f.tags} onChange={v => setF({ ...f, tags: v })} /></Field></div>
    <div class="row" hidden={!preview} style="align-items:center"><div class="up-preview-wrap"><img alt="Vorschau" class="up-preview" data-up-preview="1" src={preview || undefined} style={{ transform: deg ? "rotate(" + deg + "deg)" : "" }} /></div>
      <button class="btn small" type="button" data-rotate="1" onClick={() => setDeg((deg + 90) % 360)}>{deg ? "Drehen ↻ (" + deg + "°)" : "Drehen ↻"}</button></div>
    <div class="row" style="align-items:center"><button class="btn primary" type="button" disabled={busy} onClick={upload}>{busy ? "Lädt hoch …" : "Hochladen"}</button>
      {S.isST && <label for="up-draft" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="up-draft" checked={f.draft} onChange={e => setF({ ...f, draft: e.currentTarget.checked })} />Als ST-Entwurf (für Spieler unsichtbar)</label>}</div>
  </Fold>;
}

// ---------- Filterleiste: Ordner (Alle, je Ordner, ohne Ordner) und Tags (mehrere gelten zusammen) ----------
function FilterBar({ docs, folders, tags, flt, onFilter }: { docs: Doc[]; folders: string[]; tags: string[]; flt: Filter; onFilter: (f: Filter) => void }) {
  const Chip = ({ label, on, to, ...rest }: { label: string; on: boolean; to: Filter } & Record<`data-${string}`, string>) => <button class={"chip linkbtn" + (on ? " active" : "")} type="button" aria-pressed={on} {...rest} onClick={() => onFilter(to)}>{label}</button>;
  const count = (folder: string) => docs.filter(x => docMatches(x, { folder, tags: flt.tags })).length;
  return <div class="stack docfilter" data-doc-filter="1" style="margin-bottom:14px">
    {folders.length > 0 && <div class="chips" role="group" aria-label="Ordner">
      <Chip label={"Alle (" + count("") + ")"} on={!flt.folder} to={{ ...flt, folder: "" }} data-f="all" />
      {folders.map(f => <Chip key={f} label={"📁 " + f + " (" + count(f) + ")"} on={flt.folder === f} to={{ ...flt, folder: f }} data-f={f} />)}
      {docs.some(x => !x.folder) && <Chip label={"Ohne Ordner (" + count(NO_FOLDER) + ")"} on={flt.folder === NO_FOLDER} to={{ ...flt, folder: NO_FOLDER }} data-f="none" />}</div>}
    {tags.length > 0 && <div class="chips" role="group" aria-label="Tags">
      {tags.map(t => { const on = flt.tags.some(y => same(y, t)); return <Chip key={t} label={"#" + t} on={on} to={{ ...flt, tags: on ? flt.tags.filter(y => !same(y, t)) : [...flt.tags, t] }} data-t={t} />; })}
      {(flt.tags.length > 0 || flt.folder) && <button class="btn small" type="button" data-filter-reset="1" onClick={() => onFilter({ folder: "", tags: [] })}>Filter zurücksetzen</button>}</div>}
  </div>;
}

// ---------- Vorschau ----------
// PDF-Vorschau (seit 1.58.0): erste Seite per pdf.js (pdf.ts) auf eine Leinwand, sobald die Karte ins Bild kommt; schlägt das fehl, bleibt die Marke „PDF“.
async function drawPdf(url: string, cv: HTMLCanvasElement) {
  const lib = await pdfJs(), pdf = await lib.getDocument({ url }).promise, page = await pdf.getPage(1);
  const base = page.getViewport({ scale: 1 }), scale = Math.min(2, 480 / base.width), vp = page.getViewport({ scale });
  cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
  await page.render({ canvasContext: cv.getContext("2d")!, viewport: vp }).promise;
  pdf.destroy();
}
function Thumb({ doc: x }: { doc: Doc }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), [drawn, setDrawn] = useState(false);
  const pdf = x.content_type === "application/pdf" ? x.thumb : null;
  useEffect(() => {
    if (!pdf || !box.current || drawn) return;
    const seen = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; seen.disconnect(); if (canvas.current) drawPdf(pdf, canvas.current).then(() => setDrawn(true), () => { /* Marke bleibt */ }); }, { rootMargin: "200px" });
    seen.observe(box.current); return () => seen.disconnect();
  }, [pdf]);
  return <div class={"thumb" + (drawn ? " has-pdf" : "")} ref={box}>
    {x.content_type.startsWith("image/") && x.thumb ? <img src={x.thumb} alt={x.title} loading="lazy" /> : drawn ? null : <span class="ext">{(x.file_name.split(".").pop() || "Datei").toUpperCase()}</span>}
    {pdf && <canvas class="pdf-preview" data-pdf-preview={drawn ? "1" : undefined} aria-label="Vorschau der ersten Seite" style={drawn ? "" : "display:none"} ref={canvas} />}</div>;
}

// ---------- Karte eines Dokuments ----------
async function openDoc(x: Doc) {
  const w = window.open("about:blank", "_blank"); // vor dem await öffnen, sonst blockt der Popup-Blocker
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(x.storage_path, 3600);
  if (error || !data) { if (w) w.close(); toast(errMsg(error || {}), true); return; }
  if (w) { w.opener = null; w.location.href = data.signedUrl; } else location.href = data.signedUrl;
}
// Titel und Beschreibung nachträglich ändern (Uploader und ST; die Datei selbst bleibt unverändert)
function EditDoc({ doc, allTags, folders, onSaved, onCancel }: { doc: Doc; allTags: string[]; folders: string[]; onSaved: () => Promise<void>; onCancel: () => void }) {
  const [f, setF] = useState({ title: doc.title, description: doc.description || "", folder: doc.folder || "", tags: (doc.tags || []).join(", ") });
  const text = (k: keyof typeof f) => ({ value: f[k], onInput: (e: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) => setF({ ...f, [k]: e.currentTarget.value }) });
  const save = async () => {
    const title = f.title.trim(); if (!title) { toast("Bitte einen Titel eintragen.", true); return; }
    await guard(sb.from("documents").update({ title, description: f.description.trim(), folder: f.folder.trim().slice(0, 60), tags: parseTags(f.tags) }).eq("id", doc.id), "Gespeichert.");
    await onSaved();
  };
  return <div class="doc"><div class="meta stack">
    <Field label="Titel" id="doc-title"><input type="text" id="doc-title" {...text("title")} /></Field>
    <Field label="Beschreibung" id="doc-desc"><textarea id="doc-desc" style="min-height:70px" {...text("description")} /></Field>
    <Field label="Ordner" id="doc-folder"><TagInput id="doc-folder" single maxlength={60} all={folders} value={f.folder} onChange={v => setF({ ...f, folder: v })} /></Field>
    <Field label="Tags (mit Komma getrennt)" id="doc-tags"><TagInput id="doc-tags" all={allTags} value={f.tags} onChange={v => setF({ ...f, tags: v })} /></Field>
    <div class="actions"><button class="btn small primary" type="button" onClick={save}>Speichern</button><button class="btn small" type="button" onClick={onCancel}>Abbrechen</button></div></div></div>;
}
// Karten-Elemente und Wiki-Seiten, mit denen das Dokument verknüpft ist: Klick springt dorthin
function LinkChips({ doc, data, reload }: { doc: Doc; data: DocsData; reload: () => Promise<void> }) {
  const mine = data.links.filter(l => l.document_id === doc.id);
  if (!mine.length) return null;
  return <div class="chips" data-doc-links="1">{mine.map(l => {
    const target = l.scope === "st" ? { prefix: "ST: ", title: "Auf der Storytellerkarte zeigen", name: l.label, open: () => go("st", { tab: "map", focus: l.node_key }) }
      : l.scope === "wiki" ? { prefix: "Wiki: ", title: "Wiki-Seite öffnen", name: data.pages.get(l.node_key), open: () => go("wiki", { page: l.node_key }) }
      : { prefix: "", title: "Auf der Spielerkarte zeigen", name: data.nodes.get(l.node_key), open: () => go("map", { focus: l.node_key }) }, name = target.name || l.label || "Knoten";
    return <span key={l.id} class="chip" style="cursor:default"><button class="linkbtn" type="button" title={target.title} onClick={target.open}>{target.prefix + name}</button>
      <button class="linkbtn" type="button" style="margin-left:6px" aria-label={"Verknüpfung lösen: " + name} onClick={async () => { if (await unlinkDocument(l.id)) await reload(); }}>×</button></span>;
  })}</div>;
}
function DocCard({ doc: x, data, flt, onFilter, onEdit, reload }: { doc: Doc; data: DocsData; flt: Filter; onFilter: (f: Filter) => void; onEdit: () => void; reload: () => Promise<void> }) {
  const mineOrSt = S.isST || x.uploader_id === S.user.id, tags = x.tags || [];
  const release = async () => { await guard(sb.from("documents").update({ draft: false }).eq("id", x.id), "Für Spieler freigegeben."); await reload(); };
  const remove = async () => {
    await guard(sb.from("documents").delete().eq("id", x.id), "Gelöscht.");
    const r = await sb.storage.from(BUCKET).remove([x.storage_path]);
    if (r.error) toast("Datei blieb im Speicher: " + errMsg(r.error), true);
    await reload();
  };
  return <div class="doc" data-doc={x.id}><Thumb doc={x} />
    <div class="meta"><strong>{x.title}</strong>{x.description && <span class="muted" style="font-size:.9rem">{x.description}</span>}
      <span class="muted" style="font-size:.82rem">{fmtDate(x.created_at) + " · " + authorName(x.uploader_id) + (x.size_bytes ? " · " + Math.max(1, Math.round(x.size_bytes / 1024)) + " KB" : "")}</span>
      {(x.folder || tags.length > 0) && <div class="chips" data-doc-tags="1">
        {x.folder && <button class="chip linkbtn" type="button" data-folder={x.folder} title="Nur diesen Ordner zeigen" onClick={() => onFilter({ ...flt, folder: x.folder })}>{"📁 " + x.folder}</button>}
        {tags.map(t => <button key={t} class="chip linkbtn" type="button" data-tag={t} title="Nach diesem Tag filtern" onClick={() => onFilter({ ...flt, tags: flt.tags.includes(t) ? flt.tags : [...flt.tags, t] })}>{"#" + t}</button>)}</div>}
      <LinkChips doc={x} data={data} reload={reload} />
      <div class="actions"><button class="btn small" type="button" onClick={() => openDoc(x)}>Öffnen</button>
        {mineOrSt && (S.isST || !x.draft) && <button class="btn small" type="button" onClick={onEdit}>Bearbeiten</button>}
        {x.draft && S.isST && <button class="btn small primary" type="button" onClick={release}>Freigeben</button>}
        {mineOrSt && <ConfirmButton label="Löschen" onYes={remove} />}</div></div></div>;
}

function Docs() {
  const [data, setData] = useState<DocsData | null>(null), [flt, setFlt] = useState<Filter>({ folder: "", tags: [] }), [editing, setEditing] = useState<string | null>(null), grid = useRef<HTMLDivElement>(null);
  const reload = async () => { const d = await loadDocs(); if (d) setData(d); };
  const ready = useLoad(reload);
  // Sprung von der Karte: Dokument anzeigen und hervorheben
  useEffect(() => {
    const el = ready && S.arg?.focus && grid.current?.parentElement?.querySelector<HTMLElement>('[data-doc="' + S.arg.focus + '"]');
    if (el) { el.scrollIntoView({ block: "start" }); el.style.outline = "2px solid var(--sea)"; }
  }, [ready]);
  const docs = data?.docs || [], visible = S.isST ? docs : docs.filter(x => !x.draft);
  const folders = [...new Set(visible.map(x => x.folder).filter(Boolean))].sort(byName), tags = [...new Map(visible.flatMap(x => x.tags || []).map(t => [t.toLowerCase(), t])).values()].sort(byName);
  // Nicht mehr vorhandene Ordner und Tags fallen aus dem Filter
  const active: Filter = { folder: flt.folder === NO_FOLDER || folders.includes(flt.folder) ? flt.folder : "", tags: flt.tags.filter(t => tags.some(y => same(y, t))) };
  const cards = (list: Doc[]) => data && list.map(x => editing === x.id ? <EditDoc key={x.id} doc={x} allTags={tags} folders={folders} onSaved={async () => { setEditing(null); await reload(); }} onCancel={() => setEditing(null)} />
    : <DocCard key={x.id} doc={x} data={data} flt={active} onFilter={setFlt} onEdit={() => setEditing(x.id)} reload={reload} />);
  const hits = docs.filter(x => docMatches(x, active)), shared = hits.filter(x => !x.draft), drafts = hits.filter(x => x.draft);
  return <>
    <Head title="Dokumente" text="Handouts, Karten, Bilder und Recherchen. Alle laden hoch, gelöscht wird nur, was man selbst hochgeladen hat." />
    <Upload folders={folders} allTags={tags} onDone={reload} />
    <FilterBar docs={visible} folders={folders} tags={tags} flt={active} onFilter={setFlt} />
    {ready && S.isST && drafts.length > 0 && <div data-drafts="1"><h3 style="margin:0 0 12px">ST-Entwürfe <StBadge>versteckt</StBadge></h3><div class="docs">{cards(drafts)}</div></div>}
    <div class="docs" ref={grid} style={ready && S.isST && drafts.length ? "margin-top:28px" : undefined}>{!ready ? <Skeleton rows={6} tiles /> : (shared.length ? cards(shared) : <Empty>{active.folder || active.tags.length ? "Keine Dokumente mit diesem Filter." : "Noch keine Dokumente."}</Empty>)}</div>
    <div>{ready && S.isST && !drafts.length && <><h3 style="margin:28px 0 12px">ST-Entwürfe <StBadge>versteckt</StBadge></h3>
      <Empty>Keine Entwürfe. Beim Hochladen „Als ST-Entwurf“ anhaken.</Empty></>}</div></>;
}
registerPage("docs", Docs);
