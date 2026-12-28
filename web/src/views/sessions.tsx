// Kiel by Night · Session-Notizen: eine Seite pro Session, jede Person schreibt ihren eigenen Abschnitt
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { S, authorName, deleteWithUndo, draftKey, go, personName, saveChecked, sb, setRoute } from "../core.ts";
import { drafts, fmtDate, guard, plainLinks, toast } from "../lib.ts";
import { notifySession } from "../push.ts";
import type { Row } from "../types.ts";
import { Carousel } from "../carousel.tsx";
import { ConfirmButton, Empty, Field, Fold, Head, Skeleton, StBadge, Toggle, registerPage, useDraft, useLoad, useTables } from "../ui.tsx";
import { RichText } from "../wikilinks.tsx";
import { SceneBoard, resetNpcCache } from "./scenes.tsx";

type Note = Row<"session_notes">;
type Session = Row<"sessions">;
type Info = Row<"session_info">;
interface Data { notes: Note[]; meta: Map<number, Session>; info: Map<number, Info>; chronicles: Row<"chronicles">[]; chapters: Row<"chapters">[]; attendees: Row<"session_attendees">[]; stNotes: Map<number, string> }
const EMPTY: Data = { notes: [], meta: new Map(), info: new Map(), chronicles: [], chapters: [], attendees: [], stNotes: new Map() };

async function loadAll(): Promise<Data | null> {
  const [n, s, i, c, k, at] = await Promise.all([sb.from("session_notes").select("*").order("created_at"), sb.from("sessions").select("*"), sb.from("session_info").select("*"), sb.from("chronicles").select("*"), sb.from("chapters").select("*"), sb.from("session_attendees").select("*")]);
  // Private ST-Zusammenfassung: Die Datenbank liefert sie nur dem ST; Spieler fragen gar nicht erst.
  const st = S.isST ? await sb.from("session_st_notes").select("*") : null;
  if (n.error || s.error) { toast("Sessions konnten nicht geladen werden.", true); return null; }
  return { notes: n.data, meta: new Map(s.data.map(x => [x.number, x])), info: new Map((i.data || []).map(x => [x.session_number, x])), chronicles: c.data || [], chapters: k.data || [], attendees: at.data || [], stNotes: new Map((st?.data || []).map(x => [x.session_number, x.body])) };
}
const numbersOf = (d: Data) => [...new Set([...d.notes.map(n => n.session_number), ...d.meta.keys(), ...d.info.keys()])].sort((a, b) => b - a);
const signature = (d: Data) => JSON.stringify([d.notes.map(n => [n.id, n.updated_at]), [...d.meta], [...d.info], [...d.stNotes]]);
// Entwürfe: ungespeicherter Text einer Notiz bleibt im Browser liegen (useDraft)
const noteKey = (id: string | null, session: number) => id ? draftKey("note", id) : draftKey("note", "new", session);
const hasDraft = (d: Data, num: number) => drafts.has(noteKey(null, num)) || d.notes.some(x => x.session_number === num && drafts.has(noteKey(x.id, num)));

// ---------- Notiz schreiben ----------
interface NoteFormProps { note: Note | null; session: number; reload: () => Promise<void>; onSaved: (session: number) => Promise<void>; onClose: () => void }
function NoteForm({ note, session, reload, onSaved, onClose }: NoteFormProps) {
  const n = useRef(note).current, draft = useDraft(noteKey(n?.id || null, session), { body: n?.body || "" }), [number, setNumber] = useState(String(session));
  const save = async () => {
    const session_number = Number(number);
    if (!Number.isInteger(session_number) || session_number < 1) { toast("Bitte eine Session-Nummer eintragen.", true); return; }
    if (n) { if (!(await saveChecked("session_notes", n, { session_number, body: draft.values.body }, "Gespeichert."))) return; }
    else await guard(sb.from("session_notes").insert({ session_number, body: draft.values.body }), "Notiz angelegt.");
    draft.clear(); await onSaved(session_number);
  };
  const box = useRef<HTMLDivElement>(null);
  // Neues oder geöffnetes Formular ins Bild holen und das Textfeld aktivieren (am Handy lag es sonst außerhalb des Bildschirms)
  useEffect(() => { const el = box.current; if (!el) return; el.scrollIntoView({ block: "center", behavior: "auto" }); el.querySelector<HTMLTextAreaElement>("textarea")?.focus({ preventScroll: true }); }, []);
  return <div class="panel stack" style="margin-top:12px" ref={box}>
    {n && n.author_id !== S.user.id && <div class="notice">{"Du bearbeitest als Storyteller den Abschnitt von " + authorName(n.author_id) + " (" + personName(n.author_id) + ")."}</div>}{draft.notice}
    <div class="row"><Field label="Session Nr." id="note-session" style="flex:0 1 120px"><input type="number" id="note-session" min={1} value={number} onInput={e => setNumber(e.currentTarget.value)} /></Field></div>
    <Field label="Notiz" id="note-body"><textarea id="note-body" placeholder="Was ist passiert? Wer war dabei? Was ist offen?" {...draft.bind("body")} />
      <span class="muted fmt-hint">Formatierung: **fett**, *kursiv*, [[Wiki-Seite]], Zeilenanfang „# “ für eine Zwischenüberschrift, „- “ für einen Aufzählungspunkt. Ein \ davor zeigt das Zeichen selbst, z. B. \*.</span></Field>
    <div class="row form-actions"><button class="btn primary" type="button" onClick={save}>Speichern</button><button class="btn" type="button" onClick={() => { draft.clear(); onClose(); }}>Abbrechen</button>
      {n && <ConfirmButton label="Löschen" onYes={async () => { await deleteWithUndo("session_notes", n, reload); draft.clear(); onClose(); await reload(); }} />}</div></div>;
}

// ---------- Notiz lesen ----------
// Ein Abschnitt (Notiz einer Person) ist eine aufklappbare Zeile, anfangs zu. In der Zeile stehen Autor, Datum und der Anfang des Textes.
// Welche Abschnitte offen sind, hält unfolded fest, solange man im Bereich bleibt.
function Entry({ note: n, title, unfolded, onEdit }: { note: Note; title?: string; unfolded: Set<string>; onEdit: () => void }) {
  const first = plainLinks((n.body || "").split("\n").find(l => l.trim())).replace(/^#+\s*|^[-*]\s+/, "").slice(0, 90), draft = drafts.has(noteKey(n.id, n.session_number));
  return <details class="entry" data-note={n.id} open={unfolded.has(n.id)} onToggle={e => { if (e.currentTarget.open) unfolded.add(n.id); else unfolded.delete(n.id); }}>
    <summary class="by"><strong>{title || authorName(n.author_id)}</strong><span class="muted">{(title ? "" : personName(n.author_id) + " · ") + fmtDate(n.updated_at)}</span>
      {draft && <span class="badge">Entwurf</span>}{first && <span class="muted entry-preview">{first}</span>}</summary>
    <div class="entry-body"><RichText text={n.body} style="margin-top:6px" />
      {(n.author_id === S.user.id || S.isST) && <div style="margin-top:10px"><button class="btn small" type="button" onClick={() => { unfolded.add(n.id); onEdit(); }}>{draft ? "Entwurf fortsetzen" : "Bearbeiten"}</button></div>}</div></details>;
}

// ---------- Angaben zur Session ----------
function MetaForm({ num, meta, fresh, reload }: { num: number; meta: Session | undefined; fresh: boolean; reload: () => Promise<void> }) {
  const [title, setTitle] = useState(meta?.title || ""), [date, setDate] = useState(meta?.play_date || ""), [onOv, setOnOv] = useState(!!meta?.on_overview), [notify, setNotify] = useState(true);
  const save = async () => {
    const changed = date && date !== (meta?.play_date || null);
    await guard(sb.from("sessions").upsert({ number: num, title: title.trim(), play_date: date || null, updated_by: S.user.id, ...(S.isST ? { on_overview: onOv } : {}) }), "Gespeichert.");
    // Meldung nur, wenn der ST ein neues oder geändertes Datum setzt und das Häkchen gesetzt lässt
    if (S.isST && notify && changed) { const r = await notifySession(num); toast(r?.sent ? "Push an " + r.sent + " Gerät(e) gesendet." : r?.error ? "Push nicht gesendet: " + r.error : "Kein Gerät hat Push angemeldet."); }
    await reload();
  };
  return <details data-meta="1" open={fresh}><summary class="muted" style="cursor:pointer">{[meta?.play_date ? fmtDate(meta.play_date) : "Datum offen", meta?.title || "ohne Titel", meta?.on_overview ? "auf der Übersicht" : ""].filter(Boolean).join(" · ") + " — Titel und Datum ändern"}</summary>
    <div class="row" style="margin-top:8px"><Field label="Titel" id="sess-title"><input type="text" id="sess-title" placeholder="Titel der Session" value={title} onInput={e => setTitle(e.currentTarget.value)} /></Field>
      <Field label="Spieldatum" id="sess-date" style="flex:0 1 170px"><input type="date" id="sess-date" value={date} onInput={e => setDate(e.currentTarget.value)} /></Field>
      {S.isST && <label class="muted" style="align-self:end"><input type="checkbox" id="sess-ov" checked={onOv} onChange={e => setOnOv(e.currentTarget.checked)} /> Auf der Übersicht anzeigen</label>}
      {S.isST && <label class="muted" style="align-self:end"><input type="checkbox" id="sess-push" checked={notify} onChange={e => setNotify(e.currentTarget.checked)} /> Spieler per Push informieren</label>}
      <button class="btn" type="button" onClick={save}>Speichern</button></div></details>;
}
// Chronik, Kapitel, Ingame-Datum und Zusammenfassung: alle lesen, nur der ST schreibt
function InfoView({ info: i, data }: { info: Info | undefined; data: Data }) {
  const chronicle = data.chronicles.find(c => c.id === i?.chronicle_id), chapter = data.chapters.find(k => k.id === i?.chapter_id);
  const where = [chronicle && chronicle.title + (chapter ? " · Kapitel " + chapter.number + (chapter.title ? " " + chapter.title : "") : ""), i?.ingame_date && "Ingame: " + i.ingame_date].filter(Boolean).join(" · ");
  return <div class="stack" style="margin-top:10px">{where && <div class="muted" data-info="where">{where}</div>}
    {i?.summary && <div><h3 class="eyebrow" style="margin:0 0 4px">Zusammenfassung</h3><RichText text={i.summary} data-info="summary" /></div>}</div>;
}
function InfoForm({ num, info: i, data, reload }: { num: number; info: Info | undefined; data: Data; reload: () => Promise<void> }) {
  const [chron, setChron] = useState(i?.chronicle_id || ""), [chap, setChap] = useState(i?.chapter_id || ""), [ingame, setIngame] = useState(i?.ingame_date || ""), [summary, setSummary] = useState(i?.summary || "");
  const save = async () => {
    await guard(sb.from("session_info").upsert({ session_number: num, chronicle_id: chron || null, chapter_id: chron ? chap || null : null, ingame_date: ingame.trim(), summary }), "Gespeichert.");
    await reload();
  };
  return <details data-info="edit"><summary class="muted" style="cursor:pointer">Chronik, Kapitel und Zusammenfassung — bearbeiten (nur Storyteller)</summary>
    <div class="stack" style="margin-top:8px"><div class="row">
      <Field label="Chronik" id="si-chron"><select id="si-chron" value={chron} onChange={e => { setChron(e.currentTarget.value); setChap(e.currentTarget.value === i?.chronicle_id ? i.chapter_id || "" : ""); }}><option value="">— keine Chronik —</option>{data.chronicles.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
      <Field label="Kapitel" id="si-chap"><select id="si-chap" value={chap} onChange={e => setChap(e.currentTarget.value)}><option value="">— kein Kapitel —</option>
        {data.chapters.filter(k => k.chronicle_id === chron).sort((a, b) => a.number - b.number).map(k => <option key={k.id} value={k.id}>{"Kapitel " + k.number + (k.title ? " · " + k.title : "")}</option>)}</select></Field></div>
      <Field label="Ingame-Datum" id="si-ingame"><input type="text" id="si-ingame" placeholder="z. B. Nacht vom 11. auf den 12. März" value={ingame} onInput={e => setIngame(e.currentTarget.value)} /></Field>
      <Field label="Zusammenfassung (sichtbar für alle)" id="si-summary"><textarea id="si-summary" placeholder="Was ist geschehen? Alle Spieler lesen das." value={summary} onInput={e => setSummary(e.currentTarget.value)} /></Field>
      <div><button class="btn" type="button" onClick={save}>Speichern</button></div></div></details>;
}
// Private ST-Zusammenfassung: eigene Tabelle session_st_notes, nur der ST kann sie lesen und schreiben (Datenbankregel)
function StSummary({ num, body, reload }: { num: number; body: string; reload: () => Promise<void> }) {
  const [text, setText] = useState(body);
  const save = async () => { await guard(sb.from("session_st_notes").upsert({ session_number: num, body: text }), "Gespeichert."); await reload(); };
  return <div class="panel stack" data-stsum={String(num)} style="margin-top:16px">
    <h3 class="eyebrow" style="margin:0">Meine Zusammenfassung <StBadge>Nur Storyteller</StBadge></h3>
    <Field label="Private Zusammenfassung dieser Session" id={"stsum-" + num}><textarea id={"stsum-" + num} placeholder="Nur für dich: Hintergründe, offene Fäden, was die Spieler nicht wissen. Spieler sehen und erhalten das nicht." value={text} onInput={e => setText(e.currentTarget.value)} /></Field>
    <div><button class="btn" type="button" onClick={save} disabled={text === body}>Zusammenfassung sichern</button></div></div>;
}
// Optionale Spieler je Session hinzufügen oder herausnehmen (nur ST)
function Attendees({ num, data, reload }: { num: number; data: Data; reload: () => Promise<void> }) {
  const optional = [...S.profiles.values()].filter(p => p.role !== "st" && p.player_kind === "optional"); if (!optional.length) return null;
  const set = async (id: string, on: boolean) => {
    if (on) await guard(sb.from("session_attendees").insert({ session_number: num, user_id: id }), personName(id) + " hinzugefügt.");
    else await guard(sb.from("session_attendees").delete().eq("session_number", num).eq("user_id", id), personName(id) + " herausgenommen.");
    await reload();
  };
  return <Fold title="Optionale Spieler in dieser Session" level={4} headStyle="margin:0" class="panel stack" data-attendees={String(num)} style="margin-top:16px">
    <p class="muted expl" style="margin:0">Optionale Spieler sehen eine geplante Session (Datum nach heute oder ohne Datum) nur, wenn du sie hier hinzufügst. Vergangene Sessions und Basic-Spieler sehen alles.</p>
    {optional.map(p => <label key={p.id} class="row" style="gap:8px;align-items:center"><input type="checkbox" data-attendee={p.id} checked={data.attendees.some(a => a.session_number === num && a.user_id === p.id)} onChange={e => set(p.id, e.currentTarget.checked)} />{personName(p.id)}</label>)}</Fold>;
}
// Nur ST: Session samt Notizen und Zusatzangaben löschen, Szenenkarten wandern in den Vorrat
function DeleteSession({ num, notes, onDeleted }: { num: number; notes: number; onDeleted: () => Promise<void> }) {
  return <div class="panel" style="margin-top:16px">
    <p class="muted">{"Löscht Session " + num + " mit " + notes + (notes === 1 ? " Notiz" : " Notizen") + " und den Zusatzangaben (Titel, Datum, Chronik, Zusammenfassungen). Szenenkarten bleiben erhalten und landen im Vorrat."}</p>
    <ConfirmButton label="Session löschen" onYes={async () => {
      await guard(sb.from("scenes").update({ session_number: null }).eq("session_number", num));
      await guard(sb.from("session_notes").delete().eq("session_number", num));
      await guard(sb.from("session_info").delete().eq("session_number", num));
      await guard(sb.from("session_st_notes").delete().eq("session_number", num));
      await guard(sb.from("sessions").delete().eq("number", num), "Session " + num + " gelöscht.");
      await onDeleted();
    }} /></div>;
}

// ---------- Bereich ----------
interface Editing { id: string | null; session: number }
function Sessions() {
  useState(resetNpcCache);
  const me = S.user.id, jump = S.arg?.session != null, box = useRef<HTMLDivElement>(null), unfolded = useRef(new Set<string>()).current;
  const [data, setData] = useState(EMPTY), [mine, setMine] = useState(!!S.arg?.mine), [cur, setCur] = useState<number | null>(jump ? Number(S.arg!.session) : null);
  const [fresh, setFresh] = useState<number | null>(null);           // frisch angelegte Session: Titel und Datum gleich zum Ausfüllen offen
  const [editing, setEditing] = useState<Editing | null>(null), [stale, setStale] = useState(false), [scrollTo, setScrollTo] = useState<number | null>(null);
  const list = numbersOf(data);
  // Karussell: eine Karte je Session. Ein Tipp auf die mittlere Karte öffnet die Session (opened), „Zurück“ führt zum Karussell.
  const [opened, setOpened] = useState(jump);
  const reload = async () => { const d = await loadAll(); if (d) setData(d); };
  // Ohne Wunsch in der Adresse ist die neueste Session offen
  const ready = useLoad(async () => { const d = await loadAll(); if (!d) return; setData(d); if (!jump) setCur(numbersOf(d)[0] ?? null); else setScrollTo(cur); });
  useEffect(() => { if (ready && !mine && list.length) setRoute(opened && cur != null ? { session: cur } : null, false, "sessions"); }, [ready, mine, cur, data, opened]);
  // An den Anfang der geöffneten Session springen: Die zuvor offene Session darüber klappt zu, der Inhalt rutscht nach oben,
  // und ohne diesen Sprung stünde man mitten im oder am Ende des neuen Eintrags.
  useLayoutEffect(() => {
    if (scrollTo == null || !ready) return;
    const frame = requestAnimationFrame(() => { box.current?.querySelector(`.ses-bar`)?.scrollIntoView({ block: "start" }); setScrollTo(null); });
    return () => cancelAnimationFrame(frame);
  }, [scrollTo, ready]);
  // Live: Änderungen anderer erscheinen ohne Neuladen. Ist gerade ein Editor offen oder ein Feld in Arbeit, kommt nur ein Hinweis.
  useTables("kbn-sessions", ["session_notes", "sessions", "session_info", "session_attendees"], async () => {
    const d = await loadAll(); if (!d || signature(d) === signature(data)) return;
    const a = document.activeElement; if (editing || (a && box.current?.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) setStale(true); else setData(d);
  });

  const open = (num: number) => { setCur(num); setEditing(null); setOpened(true); setScrollTo(num); };
  const newSession = async () => {
    const next = (list[0] || 0) + 1;
    await guard(sb.from("sessions").insert({ number: next, title: "", play_date: null, updated_by: me }), "Session " + next + " angelegt.");
    await reload(); setFresh(next); setMine(false); open(next);
  };
  const newNote = () => { const num = cur ?? list[0] ?? 1; setEditing({ id: null, session: num }); setMine(false); setCur(num); setOpened(true); };
  const edit = (n: Note) => { setEditing({ id: n.id, session: n.session_number }); setMine(false); setCur(n.session_number); setOpened(true); };
  const form = (note: Note | null, session: number) => <NoteForm key={note?.id || "new" + session} note={note} session={session} reload={reload} onClose={() => setEditing(null)} onSaved={async num => { await reload(); setEditing(null); setCur(num); }} />;

  const body = (num: number) => {
    // eigene Abschnitte zuerst, dann die anderen in Reihenfolge des Anlegens
    const notes = data.notes.filter(x => x.session_number === num).sort((a, b) => (a.author_id === me ? 0 : 1) - (b.author_id === me ? 0 : 1) || Date.parse(a.created_at) - Date.parse(b.created_at)), info = data.info.get(num), meta = data.meta.get(num);
    // Nach dem Speichern stehen die Formulare mit dem neuen Stand wieder zugeklappt da (key)
    return <><div class="article"><h2 class="sr-only">{"Session " + num}</h2>
        <MetaForm key={"m" + JSON.stringify(meta)} num={num} meta={meta} fresh={num === fresh} reload={reload} />
        {S.isST ? <div class="stack"><InfoView info={info} data={data} /><InfoForm key={"i" + JSON.stringify(info)} num={num} info={info} data={data} reload={reload} />
          <StSummary key={"s" + num + (data.stNotes.get(num) || "")} num={num} body={data.stNotes.get(num) || ""} reload={reload} /></div> : <InfoView info={info} data={data} />}
        {notes.map(n => editing?.id === n.id ? form(n, n.session_number) : <Entry key={n.id} note={n} unfolded={unfolded} onEdit={() => edit(n)} />)}
        {!notes.length && <p class="muted" style="margin-top:12px">Zu dieser Session gibt es noch keine Notizen.</p>}
        {editing ? !editing.id && form(null, editing.session)
          : <div style="margin-top:14px"><button class="btn" type="button" onClick={() => setEditing({ id: null, session: num })}>{drafts.has(noteKey(null, num)) ? "Entwurf fortsetzen" : notes.some(x => x.author_id === me) ? "Weiteren Abschnitt schreiben" : "Eigenen Abschnitt schreiben"}</button></div>}</div>
      {S.isST && <><Attendees num={num} data={data} reload={reload} /><div style="margin-top:16px"><SceneBoard session={num} /></div>
        <DeleteSession num={num} notes={notes.length} onDeleted={async () => { const d = await loadAll(); setEditing(null); setFresh(null); if (d) { setData(d); setCur(numbersOf(d)[0] ?? null); setOpened(false); } }} /></>}</>;
  };
  const own = data.notes.filter(n => n.author_id === me).sort((a, b) => (b.session_number - a.session_number) || (Date.parse(b.updated_at) - Date.parse(a.updated_at)));
  const asc = [...list].reverse(), idx = cur != null ? asc.indexOf(cur) : -1;
  const title = (n: number) => "Session " + n + (data.meta.get(n)?.title ? " · " + data.meta.get(n)!.title : "");
  const today = new Date().toISOString().slice(0, 10);
  const noSummary = (n: number) => !data.info.get(n)?.summary && (data.notes.some(x => x.session_number === n) || (!!data.meta.get(n)?.play_date && data.meta.get(n)!.play_date! <= today));
  // Karte: Nummer, Titel, Datum, Anfang der Zusammenfassung, Hinweise
  const card = (num: number) => {
    const count = data.notes.filter(x => x.session_number === num).length, meta = data.meta.get(num), sum = (data.info.get(num)?.summary || "").replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2").trim();
    return <><span class="car-no">{"Session " + num}</span>
      <strong class="car-title">{meta?.title || "ohne Titel"}</strong>
      <span class="muted car-date">{meta?.play_date ? fmtDate(meta.play_date) : "Datum offen"}</span>
      <p class="car-sum">{sum || "Noch keine Zusammenfassung."}</p>
      <span class="car-meta"><span class="badge">{count + (count === 1 ? " Notiz" : " Notizen")}</span>
        <span class="badge" data-draft="1" title="In diesem Browser liegt ungespeicherter Text" hidden={!hasDraft(data, num)}>Entwurf</span>
        {S.isST && noSummary(num) && <StBadge data-nosummary="1" title="Nur du siehst diesen Hinweis">Zusammenfassung fehlt</StBadge>}</span>
      <button class="btn primary car-open" type="button" data-car-open={String(num)}>Öffnen</button></>;
  };
  // Weit springen: nächste ältere Session mit Eigenschaft (rundum)
  const jumpTo = (f: (n: number) => boolean) => () => { for (let k = 1; k <= asc.length; k++) { const n = asc[(idx - k + asc.length) % asc.length]; if (f(n)) { setCur(n); return; } } };
  const withDraft = asc.some(n => hasDraft(data, n)), withoutSum = S.isST && asc.some(noSummary);
  const carouselView = idx < 0 ? null : <>
    <div class="car-head"><span class="muted mono car-pos" aria-live="polite" data-car-pos="1">{title(cur!)}</span><span class="muted mono">{(idx + 1) + " / " + asc.length}</span></div>
    <Carousel count={asc.length} index={idx} onIndex={i => { if (asc[i] != null && asc[i] !== cur) setCur(asc[i]); }} onOpen={i => open(asc[i])} card={i => card(asc[i])} label="Sessions" />
    <div class="car-nav no-swipe">
      <button class="btn" type="button" data-pager-prev="1" aria-label="Ältere Session" disabled={idx <= 0} onClick={() => setCur(asc[idx - 1])}>‹</button>
      <input class="car-range" type="range" min={1} max={asc.length} value={idx + 1} aria-label="Zeitleiste: zu einer Session springen" onInput={e => setCur(asc[Number(e.currentTarget.value) - 1])} />
      <button class="btn" type="button" data-pager-next="1" aria-label="Neuere Session" disabled={idx >= asc.length - 1} onClick={() => setCur(asc[idx + 1])}>›</button></div>
    <div class="car-chips">
      {idx < asc.length - 1 && <button class="btn small" type="button" data-car-newest="1" onClick={() => setCur(asc[asc.length - 1])}>Neueste</button>}
      {withDraft && <button class="btn small" type="button" onClick={jumpTo(n => hasDraft(data, n))}>Mit Entwurf</button>}
      {withoutSum && <button class="btn small" type="button" onClick={jumpTo(noSummary)}>Ohne Zusammenfassung</button>}
      <label class="car-pick"><span>Springe zu</span><select value={String(cur)} onChange={e => setCur(Number(e.currentTarget.value))}>{[...asc].reverse().map(n => <option key={n} value={String(n)}>{title(n)}</option>)}</select></label></div></>;
  const openView = idx < 0 ? null : <>
    <div class="ses-bar" data-ses-bar="1">
      <button class="btn" type="button" data-ses-back="1" onClick={() => setOpened(false)}>‹ Zurück</button>
      <strong class="ses-bar-title">{title(cur!)}</strong>
      <button class="btn" type="button" data-pager-prev="1" aria-label="Ältere Session" disabled={idx <= 0} onClick={() => open(asc[idx - 1])}>‹</button>
      <button class="btn" type="button" data-pager-next="1" aria-label="Neuere Session" disabled={idx >= asc.length - 1} onClick={() => open(asc[idx + 1])}>›</button></div>
    <div class="panel session-item" key={cur} data-session={String(cur)}>{body(cur!)}</div></>;
  return <><Head title="Sessions" text="Jede Person schreibt ihren eigenen Abschnitt, alle können mitlesen.">
      <Toggle label="Ansicht" options={[["all", "Alle"], ["mine", "Nur meine"]]} value={mine ? "mine" : "all"} onPick={k => setMine(k === "mine")} />
      <button class="btn" type="button" data-to-chronicles="1" onClick={() => go("chronicles")}>Chroniken</button>
      {!S.isOptional && <button class="btn primary" type="button" onClick={newSession}>Neue Session</button>}<button class="btn" type="button" onClick={newNote}>Neue Notiz</button></Head>
    <div class="notice live-hint" aria-live="polite" hidden={!stale}>Es gibt neue Änderungen von anderen. <button class="btn small" type="button" onClick={async () => { setStale(false); await reload(); }}>Jetzt laden</button></div>
    <div class="stack sessions-list" ref={box}>{!ready ? <Skeleton rows={4} /> : mine
      ? <div class="article"><h3>Meine Notizen</h3>{own.length ? own.map(n => <Entry key={n.id} note={n} title={"Session " + n.session_number} unfolded={unfolded} onEdit={() => edit(n)} />) : <p class="muted" style="margin-top:10px">Du hast noch keine Notizen geschrieben.</p>}</div>
      : <>{!list.length && <Empty>Noch keine Sessions. Lege mit „Neue Notiz“ die erste an.</Empty>}{editing && !editing.id && !list.includes(editing.session) && form(null, editing.session)}{opened ? openView : carouselView}</>}</div></>;
}
registerPage("sessions", Sessions);
