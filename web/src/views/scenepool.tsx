// Kiel by Night · Tab Szenen (nur Storyteller): Szenenkarten sammeln, ohne sie vorab einer Session zuzuordnen
import { useEffect, useRef, useState } from "preact/hooks";
import { S, go, sb } from "../core.ts";
import { ask, guard, toast } from "../lib.ts";
import { STATUS } from "../scenes_logic.ts";
import { groupThreads, renameInScenes, similarPairs } from "../threads_logic.ts";
import type { Thread } from "../threads_logic.ts";
import type { Row } from "../types.ts";
import { Empty, Head, Toggle, registerPage, useLoad } from "../ui.tsx";
import { SceneBoard, resetNpcCache } from "./scenes.tsx";
import type { BoardMode } from "./scenes.tsx";
import { StTabs } from "./sttabs.tsx";

type Mode = BoardMode | "threads";
const MODES: [Mode, string][] = [["pool", "Vorrat"], ["assigned", "Zugeordnet"], ["all", "Alle"], ["threads", "Fäden"]];
const TEXTS: Record<BoardMode, { title: string; text: string; empty: string }> = {
  pool: { title: "Vorrat", text: "Szenen ohne feste Session. Ordne sie einer Session zu, sobald du weißt, wann du sie spielst.", empty: "Der Vorrat ist leer. Lege mit „Neue Szene“ oder „Szenen importieren“ Karten an." },
  assigned: { title: "Zugeordnete Szenen", text: "Szenen, die schon in einer Session liegen. Du kannst sie verschieben oder in den Vorrat zurücklegen.", empty: "Noch keine Szene ist einer Session zugeordnet." },
  all: { title: "Alle Szenen", text: "Vorrat und zugeordnete Szenen zusammen, nach Session sortiert.", empty: "Noch keine Szenenkarten." },
};

function Pool({ mode }: { mode: BoardMode }) {
  const [query, setQuery] = useState(""), [chronicle, setChronicle] = useState(""), [chronicles, setChronicles] = useState<Pick<Row<"chronicles">, "id" | "title">[]>([]);
  useLoad(async () => setChronicles((await sb.from("chronicles").select("id, title, sort").order("sort")).data || []));
  return <><div class="map-tools"><input type="search" id="scene-search" placeholder="Szenen durchsuchen …" aria-label="Szenen durchsuchen" value={query} onInput={e => setQuery(e.currentTarget.value)} />
    <select id="scene-chron" aria-label="Nach Chronik filtern" value={chronicle} onChange={e => setChronicle(e.currentTarget.value)}><option value="">Alle Chroniken</option><option value="none">Ohne Chronik</option>
      {chronicles.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
    <SceneBoard mode={mode} {...TEXTS[mode]} query={query} chronicle={chronicle} /></>;
}

// ---------- Fäden ----------
// Jeder Faden mit den Szenen, in denen er vorkommt. Offen ist ein Faden, solange eine seiner Szenen noch offen ist.
// Schreibweisen, die sich nur in Groß/Klein, Umlauten, Anführungszeichen oder Satzzeichen unterscheiden, sind ein Faden (threads_logic.ts).
// Umbenennen, Schreibweisen vereinheitlichen und ähnliche Fäden (Tippfehler) zusammenführen ändert die Szenen.
type ThreadScene = Pick<Row<"scenes">, "id" | "title" | "session_number" | "position" | "status"> & { threads: string[] };
type Rename = (keys: string[], to: string, msg: string) => Promise<void>;
function ThreadPanel({ thread: t, open, rename }: { thread: Thread<ThreadScene>; open: boolean; rename: Rename }) {
  const [name, setName] = useState(t.title), [editing, setEditing] = useState(false), input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (editing) input.current?.focus(); }, [editing]);
  return <div class="panel stack" data-thread={t.title}>
    <div class="row" style="align-items:baseline"><strong>{t.title}</strong><span class={open ? "badge st" : "badge"}>{open ? "offen" : "erledigt"}</span><span class="muted">{t.scenes.length + (t.scenes.length === 1 ? " Szene" : " Szenen")}</span>
      <button class="btn small" type="button" onClick={() => setEditing(!editing)}>Umbenennen</button></div>
    {t.variants.length > 1 && <div class="row" style="align-items:center" data-thread-variants="1"><span class="muted">{"Auch geschrieben: " + t.variants.filter(v => v !== t.title).map(v => "„" + v + "“").join(", ")}</span>
      <button class="btn small" type="button" onClick={() => rename([t.key], t.title, "Schreibweise vereinheitlicht")}>{"Überall „" + t.title + "“ schreiben"}</button></div>}
    <div class="row" hidden={!editing} data-thread-rename="1"><input type="text" ref={input} aria-label={"Neuer Name für " + t.title} style="max-width:320px" value={name} onInput={e => setName(e.currentTarget.value)} />
      <button class="btn small primary" type="button" onClick={() => rename([t.key], name, "Umbenannt")}>Übernehmen</button><button class="btn small" type="button" onClick={() => setEditing(false)}>Abbrechen</button></div>
    <div class="conn">{[...t.scenes].sort((a, b) => (a.session_number ?? 1e9) - (b.session_number ?? 1e9) || a.position - b.position).map(s => <div class="c" key={s.id}>
      <button class="linkbtn" type="button" onClick={() => s.session_number == null ? go("scenes") : go("sessions", { session: s.session_number })}>{(s.session_number == null ? "Vorrat" : "Session " + s.session_number) + " · " + s.title}</button>{" "}
      <span class="muted">{STATUS[s.status]}</span></div>)}</div></div>;
}
function Threads() {
  const [scenes, setScenes] = useState<ThreadScene[]>([]), [failed, setFailed] = useState(false), [rev, setRev] = useState(0);
  const load = async () => {
    const { data, error } = await sb.from("scenes").select("id, title, session_number, position, status, threads");
    if (error) setFailed(true); else { setScenes(data.map(x => ({ ...x, threads: (x.threads || []) as string[] }))); setRev(n => n + 1); }
  };
  const ready = useLoad(load);
  const rename: Rename = async (keys, name, msg) => {
    const to = name.trim(); if (!to) { toast("Bitte einen Namen eintragen.", true); return; }
    const changes = renameInScenes(scenes, keys, to);
    for (const c of changes) await guard(sb.from("scenes").update({ threads: c.threads }).eq("id", c.id));
    toast(msg + " (" + changes.length + (changes.length === 1 ? " Szene" : " Szenen") + " geändert)."); await load();
  };
  if (!ready) return null;
  if (failed) return <div class="stack" data-threads="1"><div class="notice bad">Fäden konnten nicht geladen werden.</div></div>;
  const list = groupThreads(scenes).map(t => ({ ...t, open: t.scenes.some(s => s.status === "open" || s.status === "postponed") })).sort((a, b) => (a.open ? 0 : 1) - (b.open ? 0 : 1) || a.title.localeCompare(b.title, "de"));
  if (!list.length) return <div class="stack" data-threads="1"><Empty>Noch keine Fäden. Trage sie im Feld „Fäden“ einer Szene ein (durch Komma getrennt).</Empty></div>;
  const open = list.filter(t => t.open).length, pairs = similarPairs(list);
  return <div class="stack" data-threads="1">
    <p class="muted">{open + " offen, " + (list.length - open) + " erledigt. Ein Faden gilt als erledigt, wenn alle seine Szenen gespielt oder übersprungen sind. Groß/Klein, Umlaute und Anführungszeichen zählen nicht als eigener Faden."}</p>
    {pairs.length > 0 && <div class="notice" data-thread-similar="1"><strong>Ähnliche Fäden, vielleicht Tippfehler:</strong>{pairs.map(({ from, to }) => <div class="row" style="align-items:center;margin-top:6px">
      <span>{"„" + from.title + "“ (" + from.scenes.length + ") und „" + to.title + "“ (" + to.scenes.length + ")"}</span>
      <button class="btn small" type="button" onClick={async () => { if (await ask("Fäden zusammenführen", "Alle Szenen mit „" + from.title + "“ bekommen stattdessen „" + to.title + "“.", "Zusammenführen")) await rename([from.key], to.title, "Zusammengeführt"); }}>{"Zu „" + to.title + "“ zusammenführen"}</button></div>)}</div>}
    {list.map(t => <ThreadPanel key={t.key + ":" + rev} thread={t} open={t.open} rename={rename} />)}</div>;
}

function Scenes() {
  useState(resetNpcCache);
  if (!S.isST) return <div class="notice bad">Dieser Bereich ist nur für den Storyteller.</div>;
  const mode = MODES.find(([k]) => k === S.arg?.mode)?.[0] || "pool";
  return <><Head title="Szenen" text="Hier sammelst du Szenenkarten, ohne dafür Sessions im Voraus planen zu müssen. Nur du siehst sie."><StTabs active="scenes" /></Head>
    <div style="margin-bottom:14px"><Toggle label="Szenen anzeigen" options={MODES} value={mode} onPick={k => go("scenes", { mode: k })} /></div>
    {mode === "threads" ? <Threads /> : <Pool mode={mode} />}</>;
}
registerPage("scenes", Scenes);
