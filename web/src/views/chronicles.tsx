// Kiel by Night · Chroniken: Chronik → Kapitel → Sessions als Zeitleiste. Der Storyteller pflegt, alle lesen.
// Entwürfe sieht nur der ST (Datenbank-Rechte, nicht nur die Anzeige).
import { useState } from "preact/hooks";
import { S, go, sb } from "../core.ts";
import { fmtDate, guard, store, toast } from "../lib.ts";
import type { Row } from "../types.ts";
import { ConfirmButton, Empty, Field, Fold, Head, MoreMenu, StBadge, Toggle, registerPage, useLoad } from "../ui.tsx";

type Chronicle = Row<"chronicles">;
type Chapter = Row<"chapters">;
interface Session { number: number; title: string; play_date: string | null; info: Row<"session_info"> | null; notes: number }
interface Data { chronicles: Chronicle[]; chapters: Chapter[]; sessions: Session[] }
const STATUS: Record<string, string> = { draft: "Entwurf", running: "Laufend", done: "Abgeschlossen" };
const ORDER: Record<string, number> = { running: 0, draft: 1, done: 2 };

async function loadAll(): Promise<Data> {
  const [c, ch, si, se, no] = await Promise.all([sb.from("chronicles").select("*"), sb.from("chapters").select("*"), sb.from("session_info").select("*"), sb.from("sessions").select("*"), sb.from("session_notes").select("id, session_number")]);
  if (c.error) throw c.error; if (ch.error) throw ch.error; if (si.error) throw si.error; if (se.error) throw se.error; if (no.error) throw no.error;
  const sessions = new Map<number, Session>();
  const ensure = (n: number) => { let s = sessions.get(n); if (!s) sessions.set(n, s = { number: n, title: "", play_date: null, info: null, notes: 0 }); return s; };
  for (const s of se.data) Object.assign(ensure(s.number), { title: s.title || "", play_date: s.play_date });
  for (const i of si.data) ensure(i.session_number).info = i;
  for (const n of no.data) ensure(n.session_number).notes++;
  const rank = (s: string) => ORDER[s] ?? 9;
  return {
    chronicles: [...c.data].sort((a, b) => (rank(a.status) - rank(b.status)) || (a.sort - b.sort) || (Date.parse(a.created_at) - Date.parse(b.created_at))),
    chapters: ch.data, sessions: [...sessions.values()].sort((a, b) => b.number - a.number),
  };
}
const count = (n: number, one: string, many: string) => n + " " + (n === 1 ? one : many);
const chapterName = (k: Chapter) => "Kapitel " + k.number + (k.title ? " · " + k.title : "");
const sessionName = (s: Session) => "Session " + s.number + (s.title ? " · " + s.title : "");
const chaptersOf = (d: Data, id: string) => d.chapters.filter(x => x.chronicle_id === id).sort((a, b) => b.number - a.number);
const StatusBadge = ({ status }: { status: string }) => <span class={status === "done" ? "badge" : "badge st"} style={status === "running" ? "background:var(--sea-soft);color:var(--sea)" : undefined}>{STATUS[status]}</span>;

// Anlegen und Bearbeiten: gleiche Felder, prefix unterscheidet die Kennungen
function ChronicleForm({ chronicle: c, prefix, refresh, onCancel }: { chronicle?: Chronicle; prefix: "ch" | "ce"; refresh: () => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState(c?.title || ""), [text, setText] = useState(c?.description || ""), [status, setStatus] = useState(c?.status || "running"), [date, setDate] = useState(c?.started_on || "");
  const save = async () => {
    if (!title.trim()) { toast("Bitte einen Titel eintragen.", true); return; }
    const row = { title: title.trim(), description: text, status, started_on: date || null };
    if (c) await guard(sb.from("chronicles").update(row).eq("id", c.id), "Gespeichert."); else await guard(sb.from("chronicles").insert(row), "Chronik angelegt.");
    await refresh();
  };
  const id = (k: string) => prefix + "-" + k;
  return <Fold title={c ? "Chronik bearbeiten" : "Neue Chronik"} class="panel stack">
    <Field label="Titel" id={id("title")}><input type="text" id={id("title")} placeholder={c ? undefined : "Titel der Chronik"} value={title} onInput={e => setTitle(e.currentTarget.value)} /></Field>
    <Field label="Beschreibung" id={id("desc")}><textarea id={id("desc")} placeholder={c ? undefined : "Kurzbeschreibung für alle Spieler"} value={text} onInput={e => setText(e.currentTarget.value)} /></Field>
    <div class="row"><Field label="Status (Entwürfe sehen nur Storyteller)" id={id("status")}><select id={id("status")} value={status} onChange={e => setStatus(e.currentTarget.value)}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      <Field label="Beginn" id={id("date")}><input type="date" id={id("date")} value={date} onInput={e => setDate(e.currentTarget.value)} /></Field></div>
    <div class="row"><button class="btn primary" type="button" onClick={save}>Speichern</button><button class="btn" type="button" onClick={onCancel}>Abbrechen</button>
      {c && <ConfirmButton label="Chronik löschen" onYes={async () => { await guard(sb.from("chronicles").delete().eq("id", c.id), "Gelöscht. Die Sessions bleiben erhalten."); go("chronicles"); }} />}</div></Fold>;
}

// ---------- Liste ----------
function ChronicleCard({ chronicle: c, data }: { chronicle: Chronicle; data: Data }) {
  const sessions = data.sessions.filter(s => s.info?.chronicle_id === c.id), chapters = chaptersOf(data, c.id), today = new Date().toISOString().slice(0, 10), latest = chapters[0];
  const next = sessions.filter(s => s.play_date && s.play_date >= today).sort((a, b) => a.play_date!.localeCompare(b.play_date!))[0], open = () => go("chronicles", { id: c.id });
  return <Fold as="section" class="panel stack" data-chronicle={c.id} name={c.title} title={<button class="linkbtn" type="button" style="font:inherit" onClick={open}>{c.title}</button>}
    before={<div class="row fold-keep" style="align-items:center"><StatusBadge status={c.status} /><span class="muted">{[count(sessions.length, "Session", "Sessions"), count(chapters.length, "Kapitel", "Kapitel"), c.started_on ? "seit " + fmtDate(c.started_on) : ""].filter(Boolean).join(" · ")}</span></div>}>
    {c.description && <p class="pre">{c.description}</p>}
    <dl class="kv">{latest && <><dt>Aktuelles Kapitel</dt><dd>{chapterName(latest)}</dd></>}{next && <><dt>Nächste Session</dt><dd>{"Session " + next.number + " · " + fmtDate(next.play_date)}</dd></>}</dl>
    <div><button class="btn" type="button" onClick={open}>Zeitleiste öffnen</button></div></Fold>;
}
function List({ data, refresh }: { data: Data; refresh: () => Promise<void> }) {
  const [adding, setAdding] = useState(false), unassigned = data.sessions.filter(s => !s.info?.chronicle_id).length;
  return <><Head title="Chroniken" text="Geschichten, die ihr gemeinsam erzählt. Jede Chronik hat Kapitel, Sessions und eine Zeitleiste."><button class="btn" type="button" data-to-sessions="1" onClick={() => go("sessions")}>Zu den Sessions</button>
      {S.isST && <button class="btn primary" type="button" onClick={() => setAdding(!adding)}>Neue Chronik</button>}</Head>
    <div class="stack">{adding && <ChronicleForm prefix="ch" refresh={async () => { await refresh(); setAdding(false); }} onCancel={() => setAdding(false)} />}
      {data.chronicles.length ? data.chronicles.map(c => <ChronicleCard key={c.id} chronicle={c} data={data} />) : <Empty>{S.isST ? "Noch keine Chronik. Lege mit „Neue Chronik“ die erste an." : "Noch keine Chronik sichtbar."}</Empty>}
      {S.isST && unassigned > 0 && <div class="notice">{count(unassigned, "Session ist", "Sessions sind") + " noch keiner Chronik zugeordnet. Das geht in der Chronik („Nicht zugeordnete Sessions“) oder in der Session selbst."}</div>}</div></>;
}

// ---------- Zeitleiste einer Chronik ----------
function SessionCard({ session: s }: { session: Session }) {
  return <div class="panel" data-session={String(s.number)}><div class="row" style="align-items:baseline;gap:6px 14px">
      <button class="linkbtn" type="button" style="font-weight:700" onClick={() => go("sessions", { session: s.number })}>{sessionName(s)}</button>
      <span class="muted">{[s.play_date ? "Gespielt " + fmtDate(s.play_date) : "", s.info?.ingame_date ? "Ingame " + s.info.ingame_date : ""].filter(Boolean).join(" · ")}</span></div>
    {s.info?.summary ? <p style="margin-top:4px">{s.info.summary.split("\n")[0]!.slice(0, 160)}</p> : S.isST && <p class="muted" style="margin-top:4px">Noch keine Zusammenfassung.</p>}
    <div class="muted" style="font-size:.86rem;margin-top:4px">{count(s.notes, "Notiz", "Notizen")}</div></div>;
}
function ChapterRow({ chapter: k, refresh }: { chapter: Chapter; refresh: () => Promise<void> }) {
  const [title, setTitle] = useState(k.title);
  return <div class="row" style="align-items:center"><strong style="flex:0 0 90px">{"Kapitel " + k.number}</strong><div class="field"><input type="text" aria-label={"Titel Kapitel " + k.number} value={title} onInput={e => setTitle(e.currentTarget.value)} /></div>
    <button class="btn small" type="button" onClick={async () => { await guard(sb.from("chapters").update({ title: title.trim() }).eq("id", k.id), "Gespeichert."); await refresh(); }}>Speichern</button>
    <ConfirmButton label="Löschen" onYes={async () => { await guard(sb.from("chapters").delete().eq("id", k.id), "Gelöscht. Die Sessions bleiben der Chronik zugeordnet."); await refresh(); }} /></div>;
}
function ChapterManager({ id, chapters, refresh }: { id: string; chapters: Chapter[]; refresh: () => Promise<void> }) {
  const [number, setNumber] = useState(String(chapters.reduce((m, x) => Math.max(m, x.number), 0) + 1)), [title, setTitle] = useState("");
  const add = async () => {
    const no = Number(number); if (!Number.isInteger(no) || no < 1) { toast("Bitte eine Kapitelnummer ab 1 eintragen.", true); return; }
    if (chapters.some(x => x.number === no)) { toast("Diese Kapitelnummer gibt es schon.", true); return; }
    await guard(sb.from("chapters").insert({ chronicle_id: id, number: no, title: title.trim() }), "Kapitel angelegt."); await refresh();
  };
  return <Fold title="Kapitel verwalten" class="panel stack">{[...chapters].reverse().map(k => <ChapterRow key={k.id} chapter={k} refresh={refresh} />)}
    <div class="row"><Field label="Nummer" id="kn-nr" style="flex:0 1 110px"><input type="number" id="kn-nr" min={1} style="max-width:90px" value={number} onInput={e => setNumber(e.currentTarget.value)} /></Field>
      <Field label="Neues Kapitel" id="kn-title"><input type="text" id="kn-title" placeholder="Titel des Kapitels" value={title} onInput={e => setTitle(e.currentTarget.value)} /></Field>
      <button class="btn primary" type="button" onClick={add}>Kapitel anlegen</button></div></Fold>;
}
function Section({ title, sessions, open, id }: { title: string; sessions: Session[]; open: boolean; id: string }) {
  return <details class="panel stack" open={open} data-chapter={id}><summary style="cursor:pointer"><h3 style="display:inline">{title}</h3><span class="muted">{"  " + count(sessions.length, "Session", "Sessions")}</span></summary>
    <div class="stack" style="margin-top:10px">{sessions.length ? sessions.map(s => <SessionCard key={s.number} session={s} />) : <div class="muted">Noch keine Session in diesem Kapitel.</div>}</div></details>;
}
function Detail({ id, data, refresh: reload }: { id: string; data: Data; refresh: () => Promise<void> }) {
  const [editing, setEditing] = useState(false), [managing, setManaging] = useState(false);
  // Reihenfolge der Zeitleiste: neueste zuerst (Standard) oder von Anfang an, zum Nachlesen der Geschichte. Gemerkt je Browser.
  const [order, setOrder] = useState<"desc" | "asc">(store("kbn-timeline") === "asc" ? "asc" : "desc");
  const refresh = async () => { await reload(); setEditing(false); setManaging(false); }, c = data.chronicles.find(x => x.id === id);
  if (!c) return <><div class="notice bad">Diese Chronik gibt es nicht oder sie ist nicht sichtbar.</div><p><button class="btn" type="button" onClick={() => go("chronicles")}>Zu allen Chroniken</button></p></>;
  const dir = <T,>(l: T[]) => order === "asc" ? [...l].reverse() : l, chapters = chaptersOf(data, id), mine = data.sessions.filter(s => s.info?.chronicle_id === id);
  const groups = dir(chapters).map(k => ({ k, sessions: dir(mine.filter(s => s.info?.chapter_id === k.id)) })), loose = dir(mine.filter(s => !chapters.some(k => k.id === s.info?.chapter_id)));
  const unassigned = data.sessions.filter(s => !s.info?.chronicle_id), gaps = mine.filter(s => !s.title || !s.info?.summary).length;
  return <><p><button class="linkbtn" type="button" onClick={() => go("chronicles")}>← Alle Chroniken</button>{" · "}<button class="linkbtn" type="button" onClick={() => go("sessions")}>Sessions</button></p>
    <Head title={c.title} text={c.description}>{S.isST && <MoreMenu title="Chronik"><button class="btn" type="button" onClick={() => setEditing(!editing)}>Chronik bearbeiten</button><button class="btn" type="button" onClick={() => setManaging(!managing)}>Kapitel verwalten</button></MoreMenu>}</Head>
    <div class="stack">
      <div class="row" style="align-items:center"><StatusBadge status={c.status} /><span class="muted">{[count(mine.length, "Session", "Sessions"), chapters.length + " Kapitel", c.started_on ? "seit " + fmtDate(c.started_on) : ""].join(" · ")}</span>
        <Toggle label="Reihenfolge der Zeitleiste" style="margin-left:auto" options={[["desc", "Neueste zuerst"], ["asc", "Von Anfang an"]]} value={order} onPick={v => { store("kbn-timeline", v === "asc" ? v : null); setOrder(v); }} /></div>
      {editing && <ChronicleForm chronicle={c} prefix="ce" refresh={refresh} onCancel={() => setEditing(false)} />}{managing && <ChapterManager id={id} chapters={chapters} refresh={refresh} />}
      {groups.map(({ k, sessions }, n) => <Section key={k.id} id={k.id} title={chapterName(k)} sessions={sessions} open={n === 0} />)}
      {(loose.length > 0 || !chapters.length) && <Section id="loose" title={chapters.length ? "Ohne Kapitel" : "Sessions"} sessions={loose} open={!groups.some(g => g.sessions.length)} />}
      {S.isST && gaps > 0 && <div class="notice" role="status"><StBadge>Nur Storyteller</StBadge>{" Lücken: " + count(gaps, "Session hat", "Sessions haben") + " keinen Titel oder keine Zusammenfassung."}</div>}
      {S.isST && unassigned.length > 0 && <Fold title="Nicht zugeordnete Sessions" class="panel stack" data-unassigned="1" before={<StBadge class="badge st fold-keep">Nur Storyteller</StBadge>}>{unassigned.map(s => <div class="row" key={s.number} style="align-items:center"><span style="flex:1 1 160px">{sessionName(s)}</span>
        <button class="btn small" type="button" onClick={async () => { await guard(sb.from("session_info").upsert({ session_number: s.number, chronicle_id: id }), "Zugeordnet."); await refresh(); }}>Dieser Chronik zuordnen</button></div>)}</Fold>}</div></>;
}

function Chronicles() {
  const [data, setData] = useState<Data | null>(null), [failed, setFailed] = useState(false), id = S.arg?.id as string | undefined;
  const refresh = async () => setData(await loadAll());
  useLoad(async () => { try { await refresh(); } catch (_) { setFailed(true); } });
  if (failed) return <div class="notice bad">Chroniken konnten nicht geladen werden.</div>;
  return data && (id ? <Detail id={id} data={data} refresh={refresh} /> : <List data={data} refresh={refresh} />);
}
registerPage("chronicles", Chronicles);
