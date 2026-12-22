// Kiel by Night · Spielabend (nur Storyteller): die Szenen einer Session der Reihe nach, die Coterie im Blick, Notizen nur für den ST
import { useEffect, useState } from "preact/hooks";
import { S, draftKey, go, loadChars, personName, sb, setRoute } from "../core.ts";
import type { Character } from "../core.ts";
import { active, add, finish, initValue, nextRound, order, pass } from "../initiative_logic.ts";
import type { InitEntry } from "../initiative_logic.ts";
import { guard, store, toast } from "../lib.ts";
import { addMinutes, dawnLevel, durationText, minutesUntil, validTime } from "../night_clock.ts";
import { counts, damage, heal } from "../quick_logic.ts";
import { STATUS } from "../scenes_logic.ts";
import { normSheet } from "../sheet.ts";
import type { Row, Sheet } from "../types.ts";
import { Empty, Field, Fold, Head, StBadge, registerPage, useDraft, useLoad, useRedraw, useTables } from "../ui.tsx";
import { RequestRoll } from "./dicelog.tsx";
import { RulesCard } from "./rulescard.tsx";
import { SceneBody, StatusBadge, loadSessionNumbers, withNpcs } from "./scenes.tsx";
import type { Scene } from "./scenes.tsx";
import { StTabs } from "./sttabs.tsx";

// Zustand, der je Session im Browser des ST liegt (Nachtuhr, Gegner, Initiative). null im Speicher heißt: nichts ablegen.
function useStored<T>(key: string, read: (raw: unknown) => T, write: (v: T) => unknown): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => { let raw: unknown = null; try { raw = JSON.parse(store(key) || "null"); } catch (_) { /* unlesbar: von vorn */ } return read(raw); });
  return [value, v => { const keep = write(v); store(key, keep == null ? null : JSON.stringify(keep)); setValue(v); }];
}
const small = "font-size:.84rem;margin:0";

// ---------- Szenen ----------
function Scenes({ num, scenes, setScenes }: { num: number; scenes: Scene[]; setScenes: (s: Scene[]) => void }) {
  const [cur, setCur] = useState(() => Math.max(0, scenes.findIndex(x => x.status === "open"))), sc = scenes[cur], last = cur === scenes.length - 1;
  if (!sc) return <><Empty>Diese Session hat noch keine Szenenkarten. Lege sie in der Session oder unter „Szenen“ an und ordne sie zu.</Empty><div><button class="btn" type="button" onClick={() => go("sessions", { session: num })}>{"Zur Session " + num}</button></div></>;
  const setStatus = async (status: string, advance: boolean) => {
    await guard(sb.from("scenes").update({ status }).eq("id", sc.id));
    setScenes(scenes.map(x => x === sc ? { ...x, status } : x)); if (advance && !last) setCur(cur + 1);
  };
  return <><div class="chips" role="group" aria-label="Szenen dieser Session">{scenes.map((x, i) => <button key={x.id} class="chip" type="button" aria-pressed={i === cur} data-play-chip={x.id} title={STATUS[x.status]} onClick={() => setCur(i)}>{(i + 1) + ". " + x.title + (x.status === "open" ? "" : " ✓")}</button>)}</div>
    <Fold key={sc.id} as="section" role="article" title={sc.title} headStyle="font-size:1.8rem" class="panel stack" data-play-scene={sc.id}
      before={<div class="row fold-keep" style="align-items:baseline;justify-content:space-between"><span class="eyebrow">{"Szene " + (cur + 1) + " von " + scenes.length}</span><StatusBadge status={sc.status} /></div>}>
      <SceneBody scene={sc} open />
      <div class="row"><button class="btn" type="button" disabled={cur === 0} onClick={() => setCur(cur - 1)}>← Vorige</button>
        <button class="btn primary" type="button" onClick={() => setStatus("played", true)}>{last ? "Gespielt" : "Gespielt, weiter →"}</button>
        <button class="btn" type="button" onClick={() => setStatus("skipped", true)}>Übersprungen</button><button class="btn" type="button" onClick={() => setStatus("postponed", true)}>Verschoben</button>
        {sc.status !== "open" && <button class="btn" type="button" onClick={() => setStatus("open", false)}>Wieder offen</button>}</div></Fold></>;
}

// ---------- Coterie: Hunger, Health, Willpower direkt ändern ----------
const range = (n: number) => Array.from({ length: Math.max(0, n) }, (_, i) => i);
const cycle = (track: number[], len: number, i: number) => range(len).map(k => k === i ? ((track[k]! | 0) + 1) % 3 : track[k]! | 0);
function CharTracks({ c, reload }: { c: Character; reload: () => Promise<void> }) {
  const s = normSheet(c.sheet), hmax = (s.attr.Stamina || 0) + 3, wmax = (s.attr.Composure || 0) + (s.attr.Resolve || 0);
  // Eine Änderung lädt den Bogen frisch, ändert nur das eine Feld und speichert: so geht keine Eingabe des Spielers verloren
  const patch = async (fn: (s: Sheet) => void) => {
    const row = await guard(sb.from("characters").select("*").eq("id", c.id).maybeSingle()); if (!row) return;
    const sheet = normSheet(row.sheet); fn(sheet);
    await guard(sb.from("characters").update({ sheet: sheet as unknown as Row<"characters">["sheet"] }).eq("id", c.id)); await reload();
  };
  const track = (key: "health" | "wp", len: number, label: string) => <><span class="eyebrow">{label}</span><span class="boxes">{range(len).map(i => <button key={i} type="button" class={s[key][i] ? "s" + s[key][i] : ""} aria-label={c.name + ": " + label + " Kästchen " + (i + 1)} onClick={() => patch(sh => { sh[key] = cycle(sh[key], len, i); })} />)}</span></>;
  return <div class="play-char" data-play-char={c.id}><button class="linkbtn" type="button" style="font-weight:700" onClick={() => go("chars", { id: c.id })}>{c.name}</button><span class="muted">{" " + [c.clan, c.owner_id ? personName(c.owner_id) : ""].filter(Boolean).join(" · ")}</span>
    <div class="play-tracks"><span class="eyebrow">Hunger</span><span class="boxes">{range(5).map(i => <button key={i} type="button" class={i < s.hunger ? "hunger" : ""} aria-label={c.name + ": Hunger " + (i + 1)} onClick={() => patch(sh => { sh.hunger = sh.hunger === i + 1 ? i : i + 1; })} />)}</span>
      {track("health", hmax, "Health")}{track("wp", wmax, "Willpower")}
      <span class="eyebrow">Humanity</span><span class="boxes" role="img" aria-label={"Humanity " + s.humanity + (s.stains ? ", " + s.stains + " Stains" : "")}>{range(10).map(i => <span key={i} class={i < s.humanity ? "hum" : i >= 10 - (s.stains || 0) ? "stain" : ""} />)}</span></div></div>;
}
function Coterie() {
  const redraw = useRedraw(), reload = async () => { await loadChars(); redraw(); };
  useEffect(() => { const tick = setInterval(() => { reload().catch(() => {}); }, 30000); return () => clearInterval(tick); }, []);
  useTables("kbn-play", ["characters"], reload);
  return <div class="panel stack" data-play-coterie="1"><div class="row" style="align-items:baseline;justify-content:space-between"><h3>Coterie</h3><button class="btn small" type="button" onClick={reload}>Aktualisieren</button></div>
    {S.chars.map(c => <CharTracks key={c.id} c={c} reload={reload} />)}
    <p class="muted expl" style="font-size:.84rem">Klick ändert den Bogen sofort: Hunger setzen, Health und Willpower leer → oberflächlich → schwer.</p></div>;
}

// ---------- Nachtuhr: Uhrzeit im Spiel und Zeit bis Sonnenaufgang ----------
function Clock({ num }: { num: number }) {
  const [clock, setClock] = useStored("kbn-clock:" + num, raw => (raw as { now: string; sunrise: string } | null) || { now: "21:00", sunrise: "08:30" }, v => v);
  const left = minutesUntil(clock.now, clock.sunrise), level = dawnLevel(left);
  const time = (id: string, label: string, key: "now" | "sunrise") => <Field label={label} id={id} style="flex:0 1 120px"><input type="time" id={id} value={clock[key]} onChange={e => { if (validTime(e.currentTarget.value)) setClock({ ...clock, [key]: e.currentTarget.value }); }} /></Field>;
  return <Fold title="Nachtuhr" class="panel stack" data-play-clock="1">
    <div class="row" style="align-items:baseline;gap:6px 14px"><span class="clock-now mono" data-clock-now={clock.now}>{clock.now}</span>
      <span class={"badge" + (level ? " st" : "")} data-clock-left={String(left)}>{level === "dawn" ? "Sonnenaufgang in " + durationText(left) + "!" : "noch " + durationText(left) + " bis Sonnenaufgang"}</span></div>
    <div class="row">{[-10, 10, 30, 60].map(m => <button key={m} class="btn small" type="button" onClick={() => setClock({ ...clock, now: addMinutes(clock.now, m) || clock.now })}>{(m > 0 ? "+" : "") + (m >= 60 ? m / 60 + " h" : m + " min")}</button>)}</div>
    <div class="row">{time("clock-now", "Uhrzeit im Spiel", "now")}{time("clock-sun", "Sonnenaufgang", "sunrise")}</div>
    <p class="muted" style={small}>Nur für dich, in diesem Browser je Session gespeichert. Kiel im Dezember: Sonnenaufgang gegen 08:30.</p></Fold>;
}

// ---------- Gegner im Kampf: NPCs mit Health-Tracker ----------
// Schaden wie am Bogen (quick_logic.ts): oberflächlich füllt ein leeres Kästchen, voller Tracker wandelt in schwer.
interface Foe { name: string; hp: number; track: number[] }
function Foes({ num }: { num: number }) {
  const [foes, setFoes] = useStored<Foe[]>("kbn-foes:" + num, raw => Array.isArray(raw) ? raw : [], v => v.length ? v : null), [name, setName] = useState(""), [hp, setHp] = useState("5");
  const addFoe = () => {
    const n = name.trim(), m = Math.floor(Number(hp));
    if (!n) { toast("Bitte einen Namen eintragen.", true); return; } if (!(m >= 1 && m <= 20)) { toast("Health 1 bis 20.", true); return; }
    setFoes([...foes, { name: n, hp: m, track: [] }]); setName(""); setHp("5");
  };
  return <Fold title="Gegner im Kampf" class="panel stack" data-play-foes="1">{foes.map((f, i) => {
      const c = counts(f.track, f.hp), out = c.agg >= f.hp, left = f.hp - c.agg - c.sup, set = (track: number[]) => setFoes(foes.map((x, k) => k === i ? { ...x, track } : x));
      return <div key={i} class="foe stack" style="gap:4px" data-foe={String(i)}>
        <div class="row" style="align-items:center;justify-content:space-between"><strong>{f.name}</strong><span class={"mono" + (out ? " badge st" : "")} data-foe-left={String(left)}>{out ? "ausgeschaltet" : left + "/" + f.hp}</span></div>
        <span class="boxes">{range(f.hp).map(k => <span key={k} class={f.track[k] ? "s" + f.track[k] : ""} />)}</span>
        <div class="row" style="gap:6px"><button class="btn small" type="button" aria-label={f.name + ": oberflächlicher Schaden"} onClick={() => set(damage(f.track, f.hp, "sup").track)}>oberfl.</button>
          <button class="btn small" type="button" aria-label={f.name + ": schwerer Schaden"} onClick={() => set(damage(f.track, f.hp, "agg").track)}>schwer</button>
          <button class="btn small" type="button" aria-label={f.name + ": heilen"} onClick={() => set(heal(f.track, f.hp))}>heilen</button>
          <button class="btn small" type="button" aria-label={f.name + " entfernen"} onClick={() => setFoes(foes.filter((_, k) => k !== i))}>✕</button></div></div>;
    })}
    <div class="row"><Field label="Name" id="foe-name"><input type="text" id="foe-name" placeholder="z. B. Ghul am Tor" maxlength={60} value={name} onInput={e => setName(e.currentTarget.value)} /></Field>
      <Field label="Health" id="foe-hp" style="flex:0 1 90px"><input type="number" id="foe-hp" min={1} max={20} style="max-width:80px" value={hp} onInput={e => setHp(e.currentTarget.value)} /></Field>
      <button class="btn small" type="button" style="align-self:flex-end" onClick={addFoe}>Hinzufügen</button></div>
    {foes.length > 0 && <button class="linkbtn" type="button" style="align-self:flex-start" onClick={() => setFoes([])}>Alle entfernen</button>}
    <p class="muted" style={small}>Ein Tipp = ein Kästchen, oberflächlichen Schaden vorher halbieren. Nur für dich, je Session in diesem Browser.</p></Fold>;
}

// ---------- Initiative-Reihenfolge: V5 Grundregelwerk S. 300, Wert = Composure + Awareness ----------
interface Ini { round: number; list: InitEntry[] }
const NEW_ENTRY = { name: "", comp: "2", aw: "2", sc: false, vamp: false };
function Initiative({ num }: { num: number }) {
  const [ini, setIni] = useStored<Ini>("kbn-init:" + num, raw => { const x = raw as Ini | null; return x && Array.isArray(x.list) ? { round: x.round | 0 || 1, list: x.list } : { round: 1, list: [] }; }, v => v.list.length ? v : null), [entry, setEntry] = useState(NEW_ENTRY);
  // Die Regelfunktionen ändern die Liste, deshalb auf einer Kopie
  const change = (fn: (x: Ini) => void) => { const x = structuredClone(ini); fn(x); setIni(x); };
  const cur = active(ini.list), rows = order(ini.list), set = (patch: Partial<typeof NEW_ENTRY>) => setEntry({ ...entry, ...patch });
  const addEntry = () => { const x = structuredClone(ini), r = add(x.list, entry); if (r.error) { toast(r.error, true); return; } setIni(x); setEntry(NEW_ENTRY); };
  const value = (id: string, label: string, key: "comp" | "aw") => <Field label={label} id={id} style="flex:0 1 80px"><input type="number" id={id} min={0} max={10} style="max-width:64px" value={entry[key]} onInput={e => set({ [key]: e.currentTarget.value })} /></Field>;
  return <div class="panel stack" data-play-init="1"><div class="row" style="align-items:baseline;justify-content:space-between"><h3>Initiative</h3><span class="badge" data-init-round={String(ini.round)}>{"Runde " + ini.round}</span></div>
    {rows.length ? <ol class="stack" style="gap:4px;margin:0;padding-left:22px">{rows.map(e => <li key={e.id} data-init={e.id} aria-current={e.id === cur ? "step" : undefined} style={e.acted ? "opacity:.55" : ""}>
      <div class="row" style="align-items:center;justify-content:space-between;gap:6px"><span><strong>{e.name}</strong><span class="muted">{" " + (e.sc ? "SC" : "SPC") + (e.vamp ? " · Vampir" : "") + " · " + e.comp + "+" + e.aw + " = "}</span><span class="mono" data-init-value={String(initValue(e))}>{initValue(e)}</span>
          {!!e.pass && <span class="badge">passt</span>}{e.id === cur && <StBadge>am Zug</StBadge>}</span>
        <span class="row" style="gap:4px"><button class="btn small" type="button" disabled={e.acted} aria-label={e.name + ": hat gehandelt"} onClick={() => change(x => finish(x.list, e.id))}>Fertig</button>
          <button class="btn small" type="button" disabled={e.acted} aria-label={e.name + ": passt"} onClick={() => change(x => pass(x.list, e.id))}>Passen</button>
          <button class="btn small" type="button" aria-label={e.name + " aus der Reihenfolge entfernen"} onClick={() => change(x => { x.list = x.list.filter(y => y.id !== e.id); })}>✕</button></span></div></li>)}</ol> : <p class="muted" style="margin:0">Noch niemand in der Reihenfolge.</p>}
    <div class="row"><button class="btn small primary" type="button" disabled={!ini.list.length} onClick={() => change(x => { nextRound(x.list); x.round++; })}>{cur == null && ini.list.length ? "Nächste Runde" : "Runde beenden"}</button>
      <button class="btn small" type="button" onClick={() => change(x => { for (const c of S.chars) { const s = normSheet(c.sheet); add(x.list, { id: "c:" + c.id, name: c.name, sc: true, vamp: true, comp: s.attr.Composure || 0, aw: s.skills.Awareness?.v || 0 }); } })}>Coterie übernehmen</button>
      {ini.list.length > 0 && <button class="linkbtn" type="button" onClick={() => setIni({ round: 1, list: [] })}>Alles zurücksetzen</button>}</div>
    <div class="row"><Field label="Name" id="init-name"><input type="text" id="init-name" placeholder="z. B. Ghul am Tor" maxlength={60} value={entry.name} onInput={e => set({ name: e.currentTarget.value })} /></Field>{value("init-comp", "Composure", "comp")}{value("init-aw", "Awareness", "aw")}</div>
    <div class="row" style="align-items:center"><label class="row" style="gap:4px"><input type="checkbox" id="init-sc" checked={entry.sc} onChange={e => set({ sc: e.currentTarget.checked })} />Spielercharakter</label><label class="row" style="gap:4px"><input type="checkbox" id="init-vamp" checked={entry.vamp} onChange={e => set({ vamp: e.currentTarget.checked })} />Vampir</label>
      <button class="btn small" type="button" onClick={addEntry}>Hinzufügen</button></div>
    <p class="muted" style={small}>Alternative Initiative, V5 Grundregelwerk S. 300: Wert = Composure + Awareness, kein Wurf. Höchster Wert zuerst; bei Gleichstand SC vor SPC, Vampir vor Sterblichem, höhere Composure, dann Würfel. Wer passt, rückt ans Ende (spätere Passer vor früheren). Nur für dich, je Session in diesem Browser.</p></div>;
}

// ---------- Notizen nur für den ST (private Notiz "Spielabend · Session N") ----------
type Note = Row<"private_notes">;
const noteTitle = (num: number) => "Spielabend · Session " + num;
function NoteForm({ num, note }: { num: number; note: Note | null }) {
  const [row, setRow] = useState(note), [saved, setSaved] = useState(false), draft = useDraft(draftKey("play", num), { body: note?.body || "" }), { body } = draft.values;
  const save = async () => {
    if (row) await guard(sb.from("private_notes").update({ body }).eq("id", row.id)); else setRow(await guard(sb.from("private_notes").insert({ title: noteTitle(num), body }).select("*").single()));
    draft.clear(); setSaved(true); toast("Notiz gespeichert.");
  };
  return <Fold title="Meine Notizen" class="panel stack" data-play-note="1">{draft.notice}
    <Field label="Nur für dich sichtbar" id="play-note"><textarea id="play-note" placeholder="Was ist passiert, was muss ich mir merken? Nur du siehst das." {...draft.bind("body")} /></Field>
    <div class="row" style="align-items:center"><button class="btn" type="button" onClick={save}>Speichern</button><span class="save-state" role="status">{saved ? "Gespeichert" : ""}</span></div></Fold>;
}

// Wurf anfordern, ohne den Spielabend zu verlassen (seit 1.102.0, dasselbe Formular wie im Würfelprotokoll)
const RequestFold = () => <Fold title="Wurf anfordern" closed class="panel stack" data-play-request="1"><RequestRoll after={async () => {}} /></Fold>;

// ---------- Bereich ----------
interface Data { nums: number[]; num: number | null; titles: Map<number, string>; scenes: Scene[]; note: Note | null }
async function load(): Promise<Data> {
  const [nums, sessions] = await Promise.all([loadSessionNumbers(), sb.from("sessions").select("number, title, play_date")]), titles = new Map((sessions.data || []).map(x => [x.number, x.title]));
  const wanted = Number(S.arg?.session), num = S.arg?.session != null && nums.includes(wanted) ? wanted : nums[0] ?? null;
  if (num == null) return { nums, num, titles, scenes: [], note: null };
  setRoute({ session: num }, false, "play");
  const [s, n, p] = await Promise.all([sb.from("scenes").select("*").eq("session_number", num), sb.from("scene_npcs").select("*"), sb.from("private_notes").select("*").eq("owner_id", S.user.id).eq("title", noteTitle(num)), loadChars()]);
  if (s.error) toast("Szenen konnten nicht geladen werden.", true);
  return { nums, num, titles, scenes: (s.data || []).sort((a, b) => a.position - b.position).map(x => withNpcs(x, n.data)), note: p.data?.[0] || null };
}
function Evening() {
  const [data, setData] = useState<Data | null>(null);
  useLoad(async () => setData(await load()));
  const num = data?.num;
  return <><Head title="Spielabend" text="Die Szenen der Session der Reihe nach, daneben Hunger und Schaden der Coterie. Nur du siehst diesen Bereich."><StTabs active="play" /></Head>
    {data && (num == null ? <Empty>Noch keine Session. Lege im Bereich Sessions eine an und ordne ihr Szenen zu.</Empty> : <>
      <Field label="Session" id="play-session" style="max-width:420px;margin-bottom:14px"><select id="play-session" aria-label="Session" value={String(num)} onChange={e => go("play", { session: Number(e.currentTarget.value) })}>{data.nums.map(n => <option key={n} value={String(n)}>{"Session " + n + (data.titles.get(n) ? " · " + data.titles.get(n) : "")}</option>)}</select></Field>
      <div class="play-grid"><div class="stack play-main" style="min-width:0"><Scenes num={num} scenes={data.scenes} setScenes={scenes => setData({ ...data, scenes })} /></div>
        <aside class="stack play-side"><RequestFold /><Clock num={num} /><Coterie /><Initiative num={num} /><div data-play-rulewrap="1"><RulesCard /></div><Foes num={num} /><NoteForm num={num} note={data.note} /></aside></div></>)}</>;
}
registerPage("play", () => S.isST ? <Evening /> : <div class="notice bad">Dieser Bereich ist nur für den Storyteller.</div>);
