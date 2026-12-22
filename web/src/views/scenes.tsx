// Kiel by Night · Szenenkarten (nur Storyteller): Karten je Session oder im Vorrat, Import aus JSON mit Vorschau, NPC-Verknüpfung zur ST-Karte
import { useEffect, useRef, useState } from "preact/hooks";
import type { TargetedEvent } from "preact";
import { draftKey, go, sb } from "../core.ts";
import { guard, toast } from "../lib.ts";
import { SCENE_FORMAT, STATUS, matchNpc, parseScenes } from "../scenes_logic.ts";
import type { Figure, FileNpc, FileScene } from "../scenes_logic.ts";
import { canonicalize, groupThreads, threadKey } from "../threads_logic.ts";
import type { Thread } from "../threads_logic.ts";
import type { Row } from "../types.ts";
import { ConfirmButton, Empty, Field, Fold, StBadge, useDraft } from "../ui.tsx";

export type SceneNpc = Row<"scene_npcs">;
export type Scene = Omit<Row<"scenes">, "outcomes" | "threads"> & { outcomes: string[]; threads: string[]; npcs: SceneNpc[] };
export type BoardMode = "pool" | "assigned" | "all";
type Chronicle = Pick<Row<"chronicles">, "id" | "title" | "sort">;
type NewNpc = FileNpc & { notion_id?: string };
type NewScene = Omit<FileScene, "npcs" | "order" | "idx"> & { chronicle_id?: string | null; npcs: NewNpc[] };

// ---------- NPCs der ST-Karte (Tabelle st_figures, nur Storyteller) ----------
let npcCache: Figure[] | null = null;
export function resetNpcCache(): void { npcCache = null; }
async function loadNpcs(): Promise<Figure[]> {
  if (npcCache) return npcCache;
  let list: Figure[] = [];
  try {
    const { data, error } = await sb.from("st_figures").select("id, name, label").is("archived_at", null).order("name");
    if (error) throw error;
    list = data;
  } catch (_) { toast("Figuren der ST-Karte nicht erreichbar: Namen werden ohne Verknüpfung gespeichert.", true); }
  return npcCache = list;
}

// ---------- Daten ----------
const byCreated = (a: { created_at: string }, b: { created_at: string }) => Date.parse(a.created_at) - Date.parse(b.created_at);
export const withNpcs = (sc: Row<"scenes">, npcs: SceneNpc[] | null): Scene => ({ ...sc, outcomes: (sc.outcomes || []) as string[], threads: (sc.threads || []) as string[], npcs: (npcs || []).filter(x => x.scene_id === sc.id).sort(byCreated) });
// session: nur diese Session. mode: "pool" (ohne Session), "assigned" (mit Session), sonst alle.
async function loadScenes({ session, mode }: { session?: number | null; mode?: BoardMode }): Promise<Scene[]> {
  const q = sb.from("scenes").select("*");
  const [s, n] = await Promise.all([session != null ? q.eq("session_number", session) : q, sb.from("scene_npcs").select("*")]);
  if (s.error || n.error) throw s.error || n.error;
  return s.data.filter(x => mode === "pool" ? x.session_number == null : mode === "assigned" ? x.session_number != null : true)
    .sort((a, b) => ((a.session_number ?? 0) - (b.session_number ?? 0)) || (a.position - b.position) || byCreated(a, b)).map(sc => withNpcs(sc, n.data));
}
// bekannte Session-Nummern (aus Sessions, Zusatzangaben, Notizen und Szenen), neueste zuerst
export async function loadSessionNumbers(): Promise<number[]> {
  const [se, si, no, sc] = await Promise.all([sb.from("sessions").select("number"), sb.from("session_info").select("session_number"), sb.from("session_notes").select("session_number"), sb.from("scenes").select("session_number")]);
  const all = [...(se.data || []).map(x => x.number), ...[si, no, sc].flatMap(r => (r.data || []).map(x => x.session_number))];
  return [...new Set(all.filter((v): v is number => Number.isInteger(v)))].sort((a, b) => b - a);
}
// Chroniken (id, Titel) und die Chronik je Session aus den Zusatzangaben
async function loadChronicles(): Promise<{ list: Chronicle[]; bySession: Record<number, string> }> {
  const [c, i] = await Promise.all([sb.from("chronicles").select("id, title, sort").order("sort"), sb.from("session_info").select("session_number, chronicle_id")]);
  const bySession: Record<number, string> = {};
  for (const x of i.data || []) if (x.chronicle_id) bySession[x.session_number] = x.chronicle_id;
  return { list: c.data || [], bySession };
}
// höchste Position im Ziel (Session oder Vorrat), damit neue Karten hinten landen
async function maxPosition(session: number | null): Promise<number> {
  const { data, error } = await sb.from("scenes").select("session_number, position");
  if (error) throw error;
  return data.filter(x => (x.session_number ?? null) === session).reduce((m, x) => Math.max(m, x.position || 0), 0);
}
async function insertScene(session: number | null, { npcs, chronicle_id, title, place, mood, goal, antagonist, outcomes, threads, body, details }: NewScene, position: number): Promise<void> {
  const row = await guard(sb.from("scenes").insert({ session_number: session, chronicle_id: chronicle_id || null, position, title, place, mood, goal, antagonist, outcomes, threads, body, details }).select("id").single());
  if (npcs.length) await guard(sb.from("scene_npcs").insert(npcs.map(n => ({ scene_id: row.id, notion_id: n.notion_id || "", name: n.name, motivation: n.motivation || "" }))));
}
async function savePositions(order: Scene[]): Promise<void> {
  for (const [k, sc] of order.entries()) if (sc.position !== k + 1) await guard(sb.from("scenes").update({ position: k + 1 }).eq("id", sc.id));
}
// "Kommt vor in" für die ST-Karte: alle Szenen, in denen die Figur verknüpft ist (Spalte notion_id = st_figures.id)
export async function sceneMentions(figureId: string) {
  const [n, s] = await Promise.all([sb.from("scene_npcs").select("*").eq("notion_id", figureId), sb.from("scenes").select("id, session_number, position, title")]);
  if (n.error || s.error) return [];
  return n.data.flatMap(npc => { const scene = s.data.find(y => y.id === npc.scene_id); return scene ? [{ npc, scene }] : []; })
    .sort((a, b) => ((b.scene.session_number ?? 0) - (a.scene.session_number ?? 0)) || (a.scene.position - b.scene.position));
}

// ---------- Inhalt einer Szene (Karte und Spielabend) ----------
function NpcChip({ npc }: { npc: SceneNpc }) {
  return npc.notion_id
    ? <button class="chip" type="button" title="Auf der ST-Karte zeigen" onClick={() => go("st", { tab: "map", focus: npc.notion_id })}>{npc.name}</button>
    : <span class="chip" title="Nicht mit der ST-Karte verknüpft" style="cursor:default;border-style:dashed">{npc.name}</span>;
}
// Fäden stehen oben: am Tisch zählt zuerst, woran die Szene hängt
export function SceneBody({ scene: sc, open }: { scene: Scene; open?: boolean }) {
  const facts = ([["Ort", sc.place], ["Stimmung", sc.mood], ["Ziel", sc.goal], ["Gegenspieler", sc.antagonist]] as const).filter(([, v]) => v);
  return <>
    {sc.threads.length > 0 && <div class="chips" data-threads-top="1"><span class="eyebrow" style="align-self:center">Fäden</span>{sc.threads.map(t => <StBadge>{t}</StBadge>)}</div>}
    {facts.length > 0 && <dl class="kv">{facts.map(([k, v]) => <><dt>{k}</dt><dd>{v}</dd></>)}</dl>}
    {sc.npcs.length > 0 && <div><h4 class="eyebrow" style="margin:0 0 6px">NPCs und Motivation</h4>
      <div class="conn">{sc.npcs.map(n => <div class="c" key={n.id}><NpcChip npc={n} />{n.motivation && <div class="muted">{n.motivation}</div>}</div>)}</div></div>}
    {sc.outcomes.length > 0 && <div><h4 class="eyebrow" style="margin:0 0 6px">Mögliche Ausgänge</h4><ul style="margin:0;padding-left:20px">{sc.outcomes.map(o => <li>{o}</li>)}</ul></div>}
    {sc.body && <div class="pre">{sc.body}</div>}
    {sc.details && <details open={open}><summary class="muted" style="cursor:pointer">Weitere Details und Infos</summary><div class="pre" style="margin-top:6px">{sc.details}</div></details>}</>;
}
export const StatusBadge = ({ status }: { status: string }) => <span class={status === "open" ? "badge" : "badge st"}>{STATUS[status]}</span>;

// ---------- Karte ----------
const POOL = "pool", NEW = "new";
// Szene einer Session zuordnen, in eine andere verschieben oder in den Vorrat zurücklegen
function MoveRow({ scene: sc, nums, refresh }: { scene: Scene; nums: number[]; refresh: () => Promise<void> }) {
  const pool = sc.session_number == null, next = (nums[0] || 0) + 1, [to, setTo] = useState(pool ? "" : String(sc.session_number));
  const relocate = async () => {
    if (to === "") { toast("Bitte eine Session wählen.", true); return; }
    const target = to === POOL ? null : to === NEW ? next : Number(to);
    if ((sc.session_number ?? null) === target) { toast("Die Szene liegt dort schon."); return; }
    const position = (await maxPosition(target)) + 1;
    await guard(sb.from("scenes").update({ session_number: target, position }).eq("id", sc.id), target == null ? "In den Vorrat gelegt." : "Session " + target + " zugeordnet.");
    await refresh();
  };
  return <div class="row" style="align-items:center"><div class="field" style="flex:1 1 180px">
    <select aria-label={pool ? "Session zuordnen" : "Verschieben nach"} value={to} onChange={e => setTo(e.currentTarget.value)}>
      {pool ? <option value="">Session wählen …</option> : <option value={POOL}>Vorrat (keine Session)</option>}
      {nums.map(n => <option key={n} value={String(n)}>{"Session " + n}</option>)}
      <option value={NEW}>{"Session " + next + " (neu)"}</option></select></div>
    <button class="btn small" type="button" onClick={relocate}>{pool ? "Zuordnen" : "Verschieben"}</button></div>;
}
interface CardProps { scene: Scene; i: number; list: Scene[]; nums: number[]; numbered: boolean; sortable: boolean; chronicle: string; drag: { current: string | null }; onEdit: () => void; refresh: () => Promise<void> }
function SceneCard({ scene: sc, i, list, nums, numbered, sortable, chronicle, drag, onEdit, refresh }: CardProps) {
  const [over, setOver] = useState(false);
  const reorder = async (from: number, to: number) => { const order = list.slice(), [x] = order.splice(from, 1); order.splice(to, 0, x!); await savePositions(order); await refresh(); };
  const setStatus = async (status: string) => { await guard(sb.from("scenes").update({ status }).eq("id", sc.id)); await refresh(); };
  // Kopie mit allen Feldern und NPCs, offen, hinten an derselben Stelle (Session oder Vorrat)
  const duplicate = async () => {
    const home = sc.session_number ?? null;
    await insertScene(home, { ...sc, title: (sc.title + " (Kopie)").slice(0, 200) }, (await maxPosition(home)) + 1);
    toast("Kopie angelegt."); await refresh();
  };
  // Reihenfolge per Ziehen am Griff (Maus). Die Pfeile bleiben für Tastatur und Handy.
  const drop = !sortable ? {} : {
    onDragOver: (ev: DragEvent) => { if (drag.current && drag.current !== sc.id) { ev.preventDefault(); setOver(true); } },
    onDragLeave: () => setOver(false),
    onDrop: async (ev: DragEvent) => { ev.preventDefault(); setOver(false); const from = list.findIndex(x => x.id === drag.current); drag.current = null; if (from >= 0 && from !== i) await reorder(from, i); },
  };
  return <details class={"panel" + (over ? " drop" : "")} open={list.length === 1} data-scene={sc.id} {...drop}>
    <summary class="scene-sum" style="cursor:pointer">{sortable && list.length > 1 && <span class="grip" draggable title="Ziehen, um die Reihenfolge zu ändern" aria-hidden="true"
      onDragStart={ev => { ev.dataTransfer!.setData("text/plain", "kbn-scene:" + sc.id); ev.dataTransfer!.effectAllowed = "move"; drag.current = sc.id; }}>⠿</span>}
      <strong>{(numbered ? (i + 1) + ". " : "") + sc.title}</strong>{" "}<StatusBadge status={sc.status} />
      {!numbered && sc.session_number != null && <span class="badge">{"Session " + sc.session_number}</span>}{chronicle && <StBadge>{chronicle}</StBadge>}{sc.place && <span class="muted">{" · " + sc.place}</span>}</summary>
    <div class="stack" style="margin-top:10px"><SceneBody scene={sc} /><MoveRow scene={sc} nums={nums} refresh={refresh} />
      <div class="row"><div class="toggle wrap" role="group" aria-label="Status der Szene">{Object.entries(STATUS).map(([k, l]) => <button key={k} type="button" aria-pressed={sc.status === k} onClick={() => setStatus(k)}>{l}</button>)}</div>
        {sortable && <><button class="btn small" type="button" aria-label="Szene nach oben" disabled={i === 0} onClick={() => reorder(i, i - 1)}>↑</button>
          <button class="btn small" type="button" aria-label="Szene nach unten" disabled={i === list.length - 1} onClick={() => reorder(i, i + 1)}>↓</button></>}
        <button class="btn small" type="button" onClick={onEdit}>Bearbeiten</button>
        <button class="btn small" type="button" data-duplicate={sc.id} onClick={duplicate}>Duplizieren</button>
        <ConfirmButton label="Löschen" onYes={async () => { await guard(sb.from("scenes").delete().eq("id", sc.id), "Gelöscht."); await refresh(); }} /></div></div></details>;
}

// ---------- Bearbeiten und Neu ----------
function ChronicleSelect({ id, value, chronicles, onPick }: { id: string; value: string; chronicles: Chronicle[]; onPick: (id: string) => void }) {
  return <select id={id} value={value} onChange={e => onPick(e.currentTarget.value)}><option value="">— ohne Chronik —</option>{chronicles.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>;
}
// Vorhandene Fäden als Vorschlag unter dem Feld (ein Klick hängt an), beim Speichern übernimmt die Szene deren Schreibweise
async function knownThreads(): Promise<Thread[]> { const { data } = await sb.from("scenes").select("id, threads"); return groupThreads((data || []).map(x => ({ ...x, threads: (x.threads || []) as string[] }))); }
function ThreadHints({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [groups, setGroups] = useState<Thread[]>([]);
  useEffect(() => { knownThreads().then(setGroups).catch(() => {}); }, []);
  const add = (t: string) => { const cur = value.split(",").map(x => x.trim()).filter(Boolean); if (!cur.some(x => threadKey(x) === threadKey(t))) onChange([...cur, t].join(", ")); };
  return <div class="chips" data-thread-hints="1" style="margin-top:-4px">{groups.length > 0 && <><span class="eyebrow" style="align-self:center">Vorhandene Fäden</span>
    {[...groups].sort((a, b) => b.scenes.length - a.scenes.length || a.title.localeCompare(b.title, "de")).slice(0, 30).map(g => <button key={g.key} class="chip" type="button" title="Faden hinzufügen" onClick={() => add(g.title)}>{"+ " + g.title}</button>)}</>}</div>;
}
type NpcRow = [name: string, motivation: string, figureId: string];
const FIELDS = { title: "sc-title", place: "sc-place", mood: "sc-mood", goal: "sc-goal", antagonist: "sc-ant", outcomes: "sc-out", threads: "sc-thr", body: "sc-body", details: "sc-det", npcs: "sc-npcs" } as const;
function SceneForm({ scene, home, chronicles, chronicle, onDone, onCancel }: { scene: Scene | null; home: number | null; chronicles: Chronicle[]; chronicle: string; onDone: () => Promise<void>; onCancel: () => void }) {
  const sc = useRef(scene).current, [chron, setChron] = useState(sc ? sc.chronicle_id || "" : chronicle);
  // Der Entwurf sichert die Textfelder und die NPC-Zeilen (als JSON), nicht die Chronik
  const draft = useDraft<Record<typeof FIELDS[keyof typeof FIELDS], string>>(draftKey("scene", sc?.id || "new:" + (home == null ? "pool" : home)), {
    "sc-title": sc?.title || "", "sc-place": sc?.place || "", "sc-mood": sc?.mood || "", "sc-goal": sc?.goal || "", "sc-ant": sc?.antagonist || "",
    "sc-out": (sc?.outcomes || []).join("\n"), "sc-thr": (sc?.threads || []).join(", "), "sc-body": sc?.body || "", "sc-det": sc?.details || "",
    "sc-npcs": JSON.stringify((sc?.npcs || []).map((n): NpcRow => [n.name || "", n.motivation || "", n.notion_id || ""])),
  });
  const v = draft.values, rows: NpcRow[] = (() => { try { return JSON.parse(v["sc-npcs"]); } catch (_) { return []; } })(), setRows = (r: NpcRow[]) => draft.set("sc-npcs", JSON.stringify(r));
  const setCell = (k: number, col: 0 | 1) => (e: TargetedEvent<HTMLInputElement>) => { const text = e.currentTarget.value; setRows(rows.map((r, n): NpcRow => n !== k ? r : col ? [r[0], text, r[2]] : [text, r[1], r[2]])); };
  const line = (id: keyof typeof v, label: string) => <Field label={label} id={id}><input type="text" id={id} {...draft.bind(id)} /></Field>;
  const area = (id: keyof typeof v, label: string) => <Field label={label} id={id}><textarea id={id} {...draft.bind(id)} /></Field>;
  const save = async () => {
    const title = v["sc-title"].trim(); if (!title) { toast("Bitte einen Titel eintragen.", true); return; }
    const figures = await loadNpcs();
    const npcs = rows.map(([name, motivation, id]) => ({ name: name.trim(), motivation: motivation.trim(), notion_id: id || matchNpc(name, figures)?.id || "" })).filter(n => n.name);
    const fields = { title, place: v["sc-place"].trim(), mood: v["sc-mood"].trim(), goal: v["sc-goal"].trim(), antagonist: v["sc-ant"].trim(), outcomes: v["sc-out"].split("\n").map(x => x.trim()).filter(Boolean),
      threads: canonicalize(v["sc-thr"].split(","), await knownThreads()), body: v["sc-body"], details: v["sc-det"], chronicle_id: chron || null };
    if (sc) {
      await guard(sb.from("scenes").update(fields).eq("id", sc.id));
      await guard(sb.from("scene_npcs").delete().eq("scene_id", sc.id));
      if (npcs.length) await guard(sb.from("scene_npcs").insert(npcs.map(n => ({ scene_id: sc.id, ...n }))));
      toast("Gespeichert.");
    } else { await insertScene(home, { ...fields, npcs }, (await maxPosition(home)) + 1); toast("Szene angelegt."); }
    draft.clear(); await onDone();
  };
  return <Fold title={sc ? "Szene bearbeiten" : "Neue Szene"} class="panel stack">{draft.notice}
    {line("sc-title", "Titel")}<Field label="Chronik" id="sc-chron"><ChronicleSelect id="sc-chron" value={chron} chronicles={chronicles} onPick={setChron} /></Field>
    {line("sc-place", "Ort")}{line("sc-mood", "Grundstimmung")}{line("sc-goal", "Ziel")}{line("sc-ant", "Gegenspieler")}
    <div><h4 class="eyebrow" style="margin:0 0 6px">NPCs und Motivation</h4><div class="stack">{rows.map((r, k) => <div class="row" key={k}>
      <div class="field"><input type="text" aria-label="NPC-Name" placeholder="Name" value={r[0]} onInput={setCell(k, 0)} /></div>
      <div class="field" style="flex:2 1 220px"><input type="text" aria-label="Motivation" placeholder="Motivation in dieser Szene" value={r[1]} onInput={setCell(k, 1)} /></div>
      <button class="btn small" type="button" aria-label="NPC entfernen" onClick={() => setRows(rows.filter((_, n) => n !== k))}>×</button></div>)}</div>
      <button class="btn small" type="button" style="margin-top:8px" onClick={() => setRows([...rows, ["", "", ""]])}>NPC hinzufügen</button></div>
    {area("sc-out", "Mögliche Ausgänge (eine Zeile je Ausgang)")}{line("sc-thr", "Fäden (durch Komma getrennt)")}<ThreadHints value={v["sc-thr"]} onChange={t => draft.set("sc-thr", t)} />
    {area("sc-body", "Ablauf")}{area("sc-det", "Weitere Details und Infos")}
    <div class="row form-actions"><button class="btn primary" type="button" onClick={save}>Speichern</button><button class="btn" type="button" onClick={() => { draft.clear(); onCancel(); }}>Abbrechen</button></div></Fold>;
}

// ---------- Import ----------
interface ImportNpc extends FileNpc { notion_id: string; matched: string; exact: boolean }
interface ImportItem { scene: FileScene; include: boolean; dup: boolean; npcs: ImportNpc[] }
interface Preview { session: number | null; items: ImportItem[]; chronicleName: string; chronicleMissing: boolean }
function ImportPanel({ home, chronicles, chronicle, onDone, onClose }: { home: number | null; chronicles: Chronicle[]; chronicle: string; onDone: (close: boolean) => Promise<void>; onClose: () => void }) {
  const [errors, setErrors] = useState<string[] | null>(null), [tooBig, setTooBig] = useState(false), [prev, setPrev] = useState<Preview | null>(null), [chron, setChron] = useState(""), [figures, setFigures] = useState<Figure[]>([]), [busy, setBusy] = useState(false);
  const here = home != null;
  const read = async (f: File | undefined) => {
    setErrors(null); setTooBig(false); setPrev(null); if (!f) return;
    if (f.size > 2 * 1024 * 1024) { setTooBig(true); return; }
    const { errors, data } = parseScenes(await f.text());
    if (!data) { setErrors(errors); return; }
    const figs = await loadNpcs(), existing = new Set((await loadScenes(here ? { session: home } : { mode: "pool" })).map(s => s.title.trim().toLowerCase()));
    const wanted = data.chronicle.toLowerCase(), hit = wanted ? chronicles.find(c => c.title.trim().toLowerCase() === wanted) : undefined;
    setFigures(figs); setChron(hit ? hit.id : chronicle);
    setPrev({ session: data.session, chronicleName: data.chronicle, chronicleMissing: !!wanted && !hit, items: data.scenes.map(scene => {
      const dup = existing.has(scene.title.toLowerCase());
      return { scene, include: !dup, dup, npcs: scene.npcs.map(n => { const m = matchNpc(n.name, figs); return { ...n, notion_id: m?.id || "", matched: m?.name || "", exact: !!m?.exact }; }) };
    }) });
  };
  const setItem = (k: number, patch: Partial<ImportItem>) => setPrev(p => p && { ...p, items: p.items.map((it, n) => n === k ? { ...it, ...patch } : it) });
  const link = (k: number, i: number, id: string) => setItem(k, { npcs: prev!.items[k]!.npcs.map((n, x) => x === i ? { ...n, notion_id: id, matched: figures.find(f => f.id === id)?.name || "", exact: !!id } : n) });
  const todo = prev ? prev.items.filter(x => x.include) : [], unlinked = todo.reduce((a, x) => a + x.npcs.filter(n => !n.notion_id).length, 0);
  const run = async () => {
    setBusy(true);
    try {
      let pos = await maxPosition(home);
      for (const it of todo) await insertScene(home, { ...it.scene, npcs: it.npcs, chronicle_id: chron || null }, ++pos);
      toast(todo.length + (todo.length === 1 ? " Szene importiert." : " Szenen importiert.")); await onDone(true);
    } catch (_) { toast("Import abgebrochen. Bereits angelegte Szenen bleiben bestehen.", true); await onDone(false); }
  };
  const where = !prev || prev.session == null ? "" : !here ? " Die Datei nennt Session " + prev.session + ", die Szenen kommen trotzdem in den Vorrat und lassen sich dort zuordnen."
    : prev.session !== home ? " Achtung: Die Datei gehört zu Session " + prev.session + ", importiert wird in Session " + home + "." : "";
  return <Fold title="Szenen importieren" class="panel stack">
    <p class="muted">{"Datei im Format " + SCENE_FORMAT + " (JSON). " + (here ? "Die Szenen kommen in diese Session. " : "Die Szenen kommen in den Vorrat. ") + "Vorhandene Szenen bleiben unverändert, neue werden angehängt."}</p>
    <Field label="Datei wählen" id="sc-file"><input type="file" id="sc-file" accept=".json,application/json" aria-label="Szenen-Datei" onChange={e => read(e.currentTarget.files?.[0])} /></Field>
    <div class="stack">
      {tooBig && <div class="notice bad">Die Datei ist zu groß (höchstens 2 MB).</div>}
      {errors && <div class="notice bad"><strong>Import nicht möglich. Es wurde nichts gespeichert.</strong><ul style="margin:6px 0 0;padding-left:20px">{errors.slice(0, 12).map(e => <li>{e}</li>)}</ul></div>}
      {prev && <><Field label="Chronik für alle importierten Szenen" id="sc-imp-chron"><ChronicleSelect id="sc-imp-chron" value={chron} chronicles={chronicles} onPick={setChron} /></Field>
        {prev.chronicleMissing && <div class="notice">{"Die Datei nennt die Chronik „" + prev.chronicleName + "“. Eine Chronik mit diesem Titel gibt es nicht. Wähle oben eine Chronik oder importiere ohne."}</div>}
        <div role="status" class="notice">{"Vorschau: " + prev.items.length + " Szenen in der Datei, " + todo.length + " werden importiert." + where}</div>
        {prev.items.map((it, k) => <div class="panel stack" key={k} data-import={String(k)}>
          <label class="row" style="align-items:center;gap:8px"><input type="checkbox" checked={it.include} style="width:auto" aria-label={"Szene importieren: " + it.scene.title} onChange={e => setItem(k, { include: e.currentTarget.checked })} />
            <strong>{it.scene.title}</strong>{it.dup && <StBadge>Titel gibt es schon</StBadge>}</label>
          {(it.scene.place || it.scene.mood) && <div class="muted">{[it.scene.place, it.scene.mood].filter(Boolean).join(" · ")}</div>}
          {it.npcs.length > 0 && <div class="conn">{it.npcs.map((n, i) => <div class="c" key={i}><strong>{n.name}</strong>{n.motivation && <span class="muted">{" · " + n.motivation}</span>}{" "}
            {n.notion_id ? <span class="badge">{(n.exact ? "verknüpft: " : "ähnlich: ") + n.matched}</span> : <StBadge>nicht verknüpft</StBadge>}{" "}
            {figures.length > 0 && <select aria-label={"Verknüpfung für " + n.name} value={n.notion_id} onChange={e => link(k, i, e.currentTarget.value)}><option value="">— nicht verknüpfen —</option>
              {[...figures].sort((a, b) => a.name.localeCompare(b.name, "de")).map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>}</div>)}</div>}</div>)}
        {unlinked > 0 && <div class="notice">{unlinked + " NPC(s) sind nicht mit der ST-Karte verknüpft. Sie werden trotzdem mit Namen gespeichert und lassen sich später beim Bearbeiten verknüpfen."}</div>}
        <div class="row"><button class="btn primary" type="button" disabled={!todo.length || busy} onClick={run}>{todo.length === 1 ? "1 Szene importieren" : todo.length + " Szenen importieren"}</button></div></>}</div>
    <div class="row"><button class="btn" type="button" onClick={onClose}>Schließen</button></div></Fold>;
}

// ---------- Szenenkarten-Brett ----------
// session: Szenen dieser Session; ohne session der Vorrat (home = null), mode wählt dann, was der Tab Szenen zeigt.
interface BoardProps { session?: number; mode?: BoardMode; title?: string; text?: string; empty?: string; query?: string; chronicle?: string }
interface BoardData { scenes: Scene[]; nums: number[]; chronicles: Chronicle[]; bySession: Record<number, string> }
export function SceneBoard({ session, mode, title = "Szenenkarten", text = "Vorbereitung für diese Session. Spieler sehen nichts davon.", empty = "Noch keine Szenenkarten für diese Session.", query = "", chronicle: filter = "" }: BoardProps) {
  const home = session ?? null, [data, setData] = useState<BoardData | null>(null), [failed, setFailed] = useState(false), drag = useRef<string | null>(null);
  const [panel, setPanel] = useState<{ edit: Scene | null } | { import: number } | null>(null), [rev, setRev] = useState(0); // offener Editor (null = neue Szene) oder Import
  const collapse = () => setRev(n => n + 1), show = (p: typeof panel) => { setPanel(p); collapse(); }; // nach jeder Aktion stehen die Karten wieder zugeklappt da
  const refresh = async () => {
    try { const [scenes, nums, c] = await Promise.all([loadScenes({ session, mode }), loadSessionNumbers(), loadChronicles()]); setData({ scenes, nums, chronicles: c.list, bySession: c.bySession }); collapse(); }
    catch (_) { setFailed(true); }
  };
  useEffect(() => { refresh(); }, []);
  if (failed) return <section class="panel stack" aria-labelledby="scenes-h"><div class="notice bad">Szenenkarten konnten nicht geladen werden.</div></section>;
  if (!data) return <section class="panel stack" aria-labelledby="scenes-h" />;
  const { scenes, nums, chronicles } = data, q = query.trim().toLowerCase();
  // Vorbelegung für neue und importierte Szenen: Chronik der Session, sonst der aktive Filter
  const preset = (home != null && data.bySession[home]) || (filter && filter !== "none" ? filter : "");
  const list = scenes.filter(sc => !filter || (filter === "none" ? !sc.chronicle_id : sc.chronicle_id === filter))
    .filter(sc => !q || [sc.title, sc.place, sc.mood, sc.goal, sc.antagonist, sc.body, sc.details, ...sc.threads, ...sc.npcs.map(n => n.name)].join(" ").toLowerCase().includes(q));
  const close = () => show(null);
  return <section class="panel stack" aria-labelledby="scenes-h">
    <div class="row" style="align-items:center"><div style="flex:1 1 200px"><StBadge>Nur Storyteller</StBadge><h3 id="scenes-h" style="margin-top:4px">{title}</h3><p class="muted">{text}</p></div>
      <button class="btn" type="button" onClick={() => show({ import: Date.now() })}>Szenen importieren</button><button class="btn" type="button" onClick={() => show({ edit: null })}>Neue Szene</button></div>
    {panel && ("import" in panel
      ? <ImportPanel key={panel.import} home={home} chronicles={chronicles} chronicle={preset} onClose={close} onDone={async ok => { setPanel(ok ? null : { import: Date.now() }); await refresh(); }} />
      : <SceneForm key={panel.edit?.id || NEW} scene={panel.edit} home={home} chronicles={chronicles} chronicle={preset} onCancel={close} onDone={async () => { close(); await refresh(); }} />)}
    {list.length ? list.map((sc, i) => <SceneCard key={sc.id + ":" + rev} scene={sc} i={i} list={list} nums={nums} numbered={home != null} sortable={mode !== "all" && mode !== "assigned" && !q}
      chronicle={chronicles.find(c => c.id === sc.chronicle_id)?.title || ""} drag={drag} onEdit={() => show({ edit: sc })} refresh={refresh} />) : <Empty>{q ? "Keine Szene passt zur Suche." : empty}</Empty>}</section>;
}
