// Kiel by Night · Wiki: Kategorien, Tags, Verweise per [[Seitentitel]]
// Alle legen Kategorien an, nur der ST benennt um oder löscht. "ST-Notizen" (st_only) sieht nur der ST (RLS).
import type { RefObject } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { S, authorName, deleteWithUndo, draftKey, saveChecked, sb, setRoute } from "../core.ts";
import { ask, fmtDate, fmtDateTime, guard, revealOnNarrow, splitTags, toast } from "../lib.ts";
import type { Row } from "../types.ts";
import { ConfirmButton, Empty, Field, Fold, Head, MoreItem, MoreMenu, Skeleton, StBadge, registerPage, useDraft, useLoad, useTables } from "../ui.tsx";
import { backlinksOf, headingsOf } from "../wiki_logic.ts";
import { Formatted, WikiLink, forgetWikiTitles } from "../wikilinks.tsx";
import { DocLinks } from "./doclinks.tsx";

type Page = Row<"wiki_pages">;
type Category = Row<"wiki_categories">;
interface Wiki { cats: Category[]; pages: Page[] }
type OpenPage = (id: string) => void;
const NARROW = 1000;   // darunter steht der Artikel unter den Listen

async function loadWiki(): Promise<Wiki | null> {
  const [c, p] = await Promise.all([sb.from("wiki_categories").select("*").order("sort").order("name"), sb.from("wiki_pages").select("*")]);
  if (c.error || p.error) { toast("Wiki konnte nicht geladen werden.", true); return null; }
  forgetWikiTitles(); return { cats: c.data, pages: p.data };
}

function Body({ text, pages, onOpen, bodyRef }: { text: string; pages: Page[]; onOpen: OpenPage; bodyRef?: RefObject<HTMLDivElement | null> }) {
  return <div class="body pre" ref={bodyRef}><Formatted text={text} link={t => {
    const p = pages.find(x => x.title.toLowerCase() === t.toLowerCase());
    return <WikiLink title={t} onOpen={p ? () => onOpen(p.id) : null} />;
  }} /></div>;
}

// ---------- Kategorien ----------
function NewCategory({ sort, onDone, onCancel }: { sort: number; onDone: (id: string) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState("");
  const create = async () => {
    const n = name.trim(); if (!n) return;
    await onDone((await guard(sb.from("wiki_categories").insert({ name: n, sort, created_by: S.user.id }).select("id").single(), "Kategorie angelegt.")).id);
  };
  return <div class="row"><input type="text" id="newcat" placeholder="Neue Kategorie" value={name} onInput={e => setName(e.currentTarget.value)} />
    <button class="btn small primary" type="button" onClick={create}>Anlegen</button><button class="btn small" type="button" onClick={onCancel}>Abbrechen</button></div>;
}
function CategoryAdmin({ cat, used, reload, onClose }: { cat: Category; used: boolean; reload: () => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(cat.name);
  return <div class="panel" data-cat-admin="1"><div class="stack"><div class="row"><strong class="muted">Kategorie verwalten</strong><button class="btn small" type="button" style="margin-left:auto" onClick={onClose}>Schließen</button></div>
    <Field label="Name" id="cat-rename"><input type="text" id="cat-rename" value={name} onInput={e => setName(e.currentTarget.value)} /></Field>
    <div class="row"><button class="btn small" type="button" onClick={async () => { await guard(sb.from("wiki_categories").update({ name: name.trim() || cat.name }).eq("id", cat.id), "Umbenannt."); await reload(); }}>Umbenennen</button>
      {used ? <span class="muted" style="font-size:.84rem">Löschen erst, wenn die Kategorie leer ist.</span>
        : <ConfirmButton label="Löschen" onYes={async () => { await guard(sb.from("wiki_categories").delete().eq("id", cat.id), "Gelöscht."); await reload(); }} />}</div></div></div>;
}

// ---------- Artikel ----------
// Inhalt: ab drei Zwischenüberschriften eine Gliederung über dem Text, ein Klick springt zur Überschrift
function Toc({ text, bodyRef }: { text: string; bodyRef: RefObject<HTMLDivElement | null> }) {
  const hs = headingsOf(text); if (hs.length < 3) return null;
  const jump = (i: number) => bodyRef.current?.querySelectorAll(".fmt-h")[i]?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return <details class="wiki-toc" data-toc="1" open><summary class="eyebrow">Inhalt</summary>
    <ol>{hs.map((x, i) => <li class={"toc-l" + x.level}><button class="linkbtn" type="button" onClick={() => jump(i)}>{x.text}</button></li>)}</ol></details>;
}
// Verlinkt von: alle Seiten, deren Text [[Titel dieser Seite]] enthält (nur Seiten, die man lesen darf)
function Backlinks({ page, pages, onOpen }: { page: Page; pages: Page[]; onOpen: OpenPage }) {
  const list = backlinksOf(pages, page);
  return <div class="backlinks" data-backlinks="1"><span class="eyebrow">Verlinkt von</span>
    {list.length ? <div class="row">{list.map(x => <button key={x.id} class="btn small" type="button" onClick={() => onOpen(x.id)}>{x.title + (S.isST && x.st_only ? " · versteckt" : "")}</button>)}</div>
      : <p class="muted" style="margin:4px 0 0">{"Keine andere Seite verweist hierher. Verweise setzt du mit [[" + page.title + "]]."}</p>}</div>;
}
// Verlauf: frühere Stände der Seite (Tabelle wiki_page_versions, geschrieben vom Datenbank-Trigger). Fehlt die Tabelle, bleibt der Block leer.
type Version = Row<"wiki_page_versions">;
function VersionRow({ v, pages, onOpen, onRestore }: { v: Version; pages: Page[]; onOpen: OpenPage; onRestore: () => void }) {
  const [shown, setShown] = useState(false);
  return <div class="hit" data-version={v.id}><div class="row" style="align-items:center">
    <span style="flex:1 1 200px">{"Stand vom " + fmtDateTime(v.saved_at) + (v.saved_by ? " · " + authorName(v.saved_by) : "")}{S.isST && v.st_only && <StBadge style="margin-left:6px">nur für dich</StBadge>}</span>
    <button class="btn small" type="button" onClick={() => setShown(!shown)}>{shown ? "Schließen" : "Ansehen"}</button><button class="btn small" type="button" onClick={onRestore}>Wiederherstellen</button></div>
    <div class="panel" hidden={!shown}><strong>{v.title}</strong><Body text={v.body} pages={pages} onOpen={onOpen} /></div></div>;
}
function History({ page, pages, onOpen, reload }: { page: Page; pages: Page[]; onOpen: OpenPage; reload: () => Promise<void> }) {
  const [list, setList] = useState<Version[]>([]);
  useEffect(() => { let gone = false; sb.from("wiki_page_versions").select("*").eq("page_id", page.id).order("saved_at", { ascending: false }).then(({ data }) => { if (!gone && data) setList(data.slice().sort((a, b) => Date.parse(b.saved_at) - Date.parse(a.saved_at))); }); return () => { gone = true; }; }, [page.updated_at]);
  const restore = async (v: Version) => {
    if (!(await ask("Stand wiederherstellen", "Titel, Text und Tags dieser Seite werden auf den Stand vom " + fmtDateTime(v.saved_at) + " zurückgesetzt. Der jetzige Stand bleibt im Verlauf erhalten.", "Wiederherstellen"))) return;
    if (await saveChecked("wiki_pages", page, { title: v.title, body: v.body, tags: v.tags || [] }, "Wiederhergestellt.")) await reload();
  };
  return <div data-history={page.id}>{list.length > 0 && <details class="history" style="margin-top:14px"><summary class="muted" style="cursor:pointer">{"Verlauf (" + list.length + ")"}</summary>
    <div class="stack" style="margin-top:8px">{list.map(v => <VersionRow key={v.id} v={v} pages={pages} onOpen={onOpen} onRestore={() => restore(v)} />)}</div></details>}</div>;
}
function Article({ page: p, wiki, onOpen, onEdit, reload }: { page: Page; wiki: Wiki; onOpen: OpenPage; onEdit: () => void; reload: () => Promise<void> }) {
  const body = useRef<HTMLDivElement>(null), c = wiki.cats.find(x => x.id === p.category_id);
  const flip = async (patch: Partial<Pick<Page, "st_only" | "kanonisch">>, msg: string) => { await guard(sb.from("wiki_pages").update(patch).eq("id", p.id), msg); await reload(); };
  return <article class="article">
    <div class="row" style="justify-content:space-between">
      <span class="eyebrow">{(c ? (c.st_only ? c.name + " · nur für dich" : c.name) : "Ohne Kategorie") + (p.st_only ? " · versteckt" : "") + (S.isST && !p.kanonisch ? " · nicht kanonisch" : "")}</span>
      <div class="row">
        {S.isST && <button class="btn small" type="button" onClick={() => flip({ st_only: !p.st_only }, p.st_only ? "Für alle Mitglieder sichtbar." : "Nur für dich sichtbar.")}>{p.st_only ? "Für alle sichtbar machen" : "Nur für ST sichtbar"}</button>}
        {S.isST && <button class="btn small" type="button" onClick={() => flip({ kanonisch: !p.kanonisch }, p.kanonisch ? "Als nicht kanonisch markiert." : "Als kanonisch bestätigt.")}>{p.kanonisch ? "Als nicht kanonisch markieren" : "Als kanonisch bestätigen"}</button>}
        <button class="btn small" type="button" onClick={onEdit}>Bearbeiten</button></div></div>
    <h2 style="margin-top:6px">{p.title}</h2>
    {(p.tags || []).length > 0 && <div class="chips" style="margin-top:8px">{p.tags.map(t => <span key={t} class="chip">{"#" + t}</span>)}</div>}
    <Toc text={p.body} bodyRef={body} />
    <Body text={p.body} pages={wiki.pages} onOpen={onOpen} bodyRef={body} />
    <DocLinks scope="wiki" nodeKey={p.id} label={p.title} canEdit />
    <Backlinks page={p} pages={wiki.pages} onOpen={onOpen} />
    <p class="muted" style="margin-top:16px;font-size:.86rem">{"Zuletzt geändert " + fmtDate(p.updated_at) + (p.updated_by ? " von " + authorName(p.updated_by) : "")}</p>
    <History page={p} pages={wiki.pages} onOpen={onOpen} reload={reload} /></article>;
}

// ---------- Editor ----------
// Der Editor behält den Stand, mit dem er geöffnet wurde: Nur so erkennt saveChecked, dass inzwischen jemand anderes gespeichert hat.
function PageForm({ page, cat, cats, onSaved, onCancel, onDeleted, reload }: { page: Page | undefined; cat: string | null; cats: Category[]; onSaved: (id: string, cat: string) => Promise<void>; onCancel: () => void; onDeleted: () => Promise<void>; reload: () => Promise<void> }) {
  const p = useRef(page).current;
  const draft = useDraft(draftKey("wiki", p ? p.id : "new"), { title: p?.title ?? "", tags: (p?.tags || []).join(", "), body: p?.body ?? "" });
  const [category, setCategory] = useState(p ? p.category_id : cat || ""), [hidden, setHidden] = useState(!!p?.st_only);
  const save = async () => {
    const { title, tags, body } = draft.values;
    if (!title.trim()) { toast("Bitte einen Titel eintragen.", true); return; }
    const data = { title: title.trim(), tags: splitTags(tags), body, category_id: category, ...(S.isST ? { st_only: hidden } : {}) };
    let id = p?.id;
    if (p) { if (!(await saveChecked("wiki_pages", p, data, "Gespeichert."))) return; }
    else id = (await guard(sb.from("wiki_pages").insert({ ...data, created_by: S.user.id, updated_by: S.user.id }).select("id").single(), "Seite angelegt.")).id;
    draft.clear(); await onSaved(id!, category);
  };
  return <Fold class="panel stack" title={p ? "Seite bearbeiten" : "Neue Seite"}>{draft.notice}
    <Field label="Titel" id="wp-title"><input type="text" id="wp-title" {...draft.bind("title")} /></Field>
    <Field label="Kategorie" id="wp-cat"><select id="wp-cat" value={category} onChange={e => setCategory(e.currentTarget.value)}>{cats.map(c => <option key={c.id} value={c.id}>{c.name + (c.st_only ? " (versteckt)" : "")}</option>)}</select></Field>
    <Field label="Tags" id="wp-tags"><input type="text" id="wp-tags" placeholder="durch Komma getrennt" {...draft.bind("tags")} /></Field>
    <Field label="Text" id="wp-body"><textarea id="wp-body" style="min-height:280px" {...draft.bind("body")} />
      <span class="muted fmt-hint">{"Formatierung: **fett**, *kursiv*, [[Seitentitel]], Zeilenanfang „# “ für eine Zwischenüberschrift, „- “ für einen Aufzählungspunkt. Ein \\ davor zeigt das Zeichen selbst, z. B. \\*."}</span></Field>
    {S.isST && <label class="row" style="align-items:center;gap:8px"><input type="checkbox" id="wp-hidden" style="width:auto" checked={hidden} onChange={e => setHidden(e.currentTarget.checked)} />Nur für den ST sichtbar (Spieler sehen die Seite nicht)</label>}
    <div class="row"><button class="btn primary" type="button" onClick={save}>Speichern</button>
      <button class="btn" type="button" onClick={() => { draft.clear(); onCancel(); }}>Abbrechen</button>
      {p && (S.isST || p.created_by === S.user.id) && <ConfirmButton label="Löschen" onYes={async () => { await deleteWithUndo("wiki_pages", p, reload); draft.clear(); await onDeleted(); }} />}</div></Fold>;
}

// ---------- Bereich ----------
// Kategorien als Akkordeon: Antippen klappt die Einträge darunter auf; Suche, Neue Seite und Verwalten stehen darüber und darunter
const route = (id: string | null, push = false) => setRoute(id ? { page: id } : null, push, "wiki");

function WikiView() {
  const [wiki, setWiki] = useState<Wiki>({ cats: [], pages: [] }), [stale, setStale] = useState(false);
  const [picked, setCat] = useState<string | null>((S.arg?.cat as string) || null), [cur, setCur] = useState<string | null>((S.arg?.page as string) || null), [edit, setEdit] = useState(false);
  const [q, setQ] = useState(""), [tag, setTag] = useState<string | null>(null), [adding, setAdding] = useState(false), [admin, setAdmin] = useState(false), detail = useRef<HTMLDivElement>(null), entries = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), [openCat, setOpenCat] = useState<string | null>((S.arg?.cat as string) || null);
  const reload = async () => { const w = await loadWiki(); if (w) setWiki(w); };
  const reveal = () => revealOnNarrow(detail.current, NARROW);
  // Kategorie antippen: Einträge klappen darunter auf (die offene Kategorie klappt zu), die Kategorie springt nach oben ins Bild
  const pickCat = (id: string) => {
    if (openCat === id && !q) { setOpenCat(null); requestAnimationFrame(() => requestAnimationFrame(() => { const h = entries.current?.querySelector<HTMLElement>(`[data-cat="${id}"]`); if (h && h.getBoundingClientRect().top < 0) h.scrollIntoView({ block: "start", behavior: "auto" }); })); return; }   // aus dem Scrollen heraus zugeklappt: Kategorie bleibt im Bild
    setCat(id); setOpenCat(id); setCur(null); setEdit(false); setTag(null); route(null);
    requestAnimationFrame(() => requestAnimationFrame(() => { const h = entries.current?.querySelector(`[data-cat="${id}"]`); if (h && matchMedia("(max-width:" + NARROW + "px)").matches) h.scrollIntoView({ block: "start", behavior: "auto" }); }));
  };
  const ready = useLoad(async () => {
    const w = await loadWiki(); if (!w) return; setWiki(w);
    // Aufruf über die Adresse (#wiki/<Seite>): die Kategorie der Seite wählen
    if (!cur) { if (!openCat && !matchMedia("(max-width:" + NARROW + "px)").matches && w.cats[0]) setOpenCat(w.cats[0].id); return; }   // breit: erste Kategorie offen, am Handy bleiben alle zu
    const p = w.pages.find(x => x.id === cur); if (p) { setCat(p.category_id); setOpenCat(p.category_id); } else { setCur(null); route(null); }
  });
  // Höhe der festen Suchleiste: die Kopfzeile der offenen Kategorie steht direkt darunter (CSS-Variable --wiki-sh)
  useEffect(() => {
    const el = bar.current, nav = el?.parentElement; if (!el || !nav) return;
    const set = () => nav.style.setProperty("--wiki-sh", Math.floor(el.getBoundingClientRect().height) + "px"); set();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(set) : null; ro?.observe(el); return () => ro?.disconnect();
  }, [ready]);
  useEffect(() => { if (ready && cur) reveal(); }, [ready]); // erst jetzt steht der Artikel im Dokument
  // Live: geänderte oder neue Seiten anderer erscheinen ohne Neuladen, außer während du selbst schreibst
  useTables("kbn-wiki", ["wiki_pages"], async () => {
    const sig = (pages: Page[]) => JSON.stringify(pages.map(p => [p.id, p.updated_at, p.category_id]));
    const w = await loadWiki(); if (!w || sig(w.pages) === sig(wiki.pages)) return;
    setWiki(w); setStale(edit);
  });
  const { cats, pages } = wiki, cat = cats.some(c => c.id === picked) ? picked : cats[0]?.id ?? null, category = cats.find(c => c.id === cat);
  // Auswahl einer Seite: Adresse nachführen (Zurück-Taste, Link auf die Seite) und am Handy zum Artikel scrollen
  const open = (id: string) => { const p = pages.find(x => x.id === id); setCur(id); setEdit(false); if (p) { setCat(p.category_id); setOpenCat(p.category_id); } route(id, true); reveal(); };

  const inCat = pages.filter(p => p.category_id === cat), tags = [...new Set(inCat.flatMap(p => p.tags || []))].sort((a, b) => a.localeCompare(b, "de"));
  const match = (p: Page, c: string) => (!q || (p.title + " " + p.body).toLowerCase().includes(q.toLowerCase())) && (!tag || c !== cat || (p.tags || []).includes(tag));
  const listOf = (c: string) => pages.filter(p => p.category_id === c && match(p, c)).sort((a, b) => a.title.localeCompare(b.title, "de"));
  const anyHit = cats.some(c => listOf(c.id).length > 0);
  const page = pages.find(x => x.id === cur);
  return <>
    <Head title="Wiki" text="Gemeinsames Wissen der Gruppe. Verweise auf andere Seiten mit [[Seitentitel]]." />
    <div class={"wiki-grid" + (ready && !edit && !page ? " no-detail" : "")}>{!ready ? <><div class="stack"><Skeleton rows={4} /></div><div ref={detail} /></> : <>
      <div class="stack wiki-nav">
        <div class="wiki-search" ref={bar} style="display:flex;gap:8px;align-items:center"><input type="search" id="wiki-search" placeholder="Im Wiki suchen" value={q} style="flex:1;min-width:0" onInput={e => setQ(e.currentTarget.value)} />
          <MoreMenu><MoreItem icon="folder" onClick={() => setAdding(true)}>Kategorie hinzufügen</MoreItem>{S.isST && category && <MoreItem icon="gear" onClick={() => setAdmin(true)}>Kategorie verwalten</MoreItem>}</MoreMenu></div>
        <button class="btn primary" type="button" disabled={!cat} onClick={() => { setCur(null); setEdit(true); route(null); reveal(); }}>Neue Seite</button>
        <div class="cat-list wiki-acc-list" ref={entries}>{cats.map(c => {
          const items = listOf(c.id), total = pages.filter(p => p.category_id === c.id).length, isOpen = q ? items.length > 0 : openCat === c.id;
          if (q && !items.length) return null;
          return <div key={c.id} class={"wiki-acc" + (isOpen ? " open" : "") + (total === 0 ? " zero" : "")} data-cat={c.id}>
            <button type="button" class="wiki-acc-h" aria-expanded={isOpen} aria-current={cat === c.id} onClick={() => pickCat(c.id)}>
              <span>{c.name}{c.st_only && <StBadge style="margin-left:6px">versteckt</StBadge>}</span><span class="muted mono">{q ? items.length : total}</span></button>
            {isOpen && <div class="wiki-acc-b">
              {c.id === cat && tags.length > 0 && <details class="wiki-tags"><summary class="muted">{"Tags" + (tag ? " · #" + tag : "")}{tag && <button type="button" class="linkbtn" onClick={e => { e.preventDefault(); setTag(null); }}>Alle zeigen</button>}</summary>
                <div class="chips">{tags.map(t => <button key={t} type="button" class="chip" aria-pressed={!tag || tag === t} onClick={() => setTag(tag === t ? null : t)}>{"#" + t}</button>)}</div></details>}
              {items.length ? <div class="list">{items.map(p => <button key={p.id} type="button" aria-current={cur === p.id} onClick={() => open(p.id)}><span>{p.title}</span>
                {S.isST && p.st_only && <StBadge style="margin-left:6px">versteckt</StBadge>}{S.isST && !p.kanonisch && <StBadge style="margin-left:6px">nicht kanonisch</StBadge>}</button>)}</div> : <Empty>Keine Seiten.</Empty>}</div>}</div>; })}
          {q && !anyHit && <Empty>Keine Seiten.</Empty>}</div>
        {(adding || (admin && S.isST && category)) && <div class="wiki-manage stack">
          {adding && <NewCategory sort={cats.filter(c => !c.st_only).length + 1} onDone={async id => { await reload(); setCat(id); setOpenCat(id); setAdding(false); }} onCancel={() => setAdding(false)} />}
          {admin && S.isST && category && <CategoryAdmin key={category.id + category.name} cat={category} used={inCat.length > 0} reload={reload} onClose={() => setAdmin(false)} />}</div>}</div>
      <div class="wiki-main"><div class="notice live-hint" aria-live="polite" hidden={!stale} style="margin-bottom:12px">Das Wiki wurde von anderen geändert. Nach dem Speichern oder Abbrechen siehst du den neuen Stand.</div>
      <div ref={detail} hidden={!edit && !page}>{edit ? <PageForm key={cur || "new"} page={page} cat={cat} cats={cats} reload={reload} onCancel={() => setEdit(false)} onSaved={async (id, c) => { route(id); await reload(); setCur(id); setCat(c); setEdit(false); setStale(false); }}
          onDeleted={async () => { route(null); await reload(); setCur(null); setEdit(false); }} />
        : page ? <Article key={page.id} page={page} wiki={wiki} onOpen={open} onEdit={() => setEdit(true)} reload={reload} />
        : <Empty>{category?.st_only ? "Versteckte Notizen nur für dich. Spieler sehen diese Kategorie nicht." : "Seite aus der Liste auswählen oder eine neue anlegen."}</Empty>}</div></div></>}</div></>;
}
registerPage("wiki", WikiView);
