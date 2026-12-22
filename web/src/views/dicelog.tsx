// Kiel by Night · Gemeinsames Würfelprotokoll: Alle Mitglieder sehen jeden Wurf live (wer, Pool, Hunger, Würfel, Ergebnis,
// Messy/Bestial). Der ST kann Würfe anfordern und selbst für NPCs würfeln. Das Ergebnis berechnet die Datenbank (Trigger) nach.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { S, go, loadChars, personName, sb } from "../core.ts";
import { dieCaption, rollAnimation, symbolFor, symbolSvg } from "../dice_anim.ts";
import type { DieKind, RollKind } from "../dice_anim.ts";
import { isOpenResult, rollPool, verdictText } from "../dice.ts";
import type { Roll } from "../dice.ts";
import { ask, errMsg, fmtDateTime, guard, toast } from "../lib.ts";
import { ATTR, SKILLS, normSheet } from "../sheet.ts";
import type { Row, Sheet } from "../types.ts";
import { Empty, Field, Fold, Head, StBadge, registerPage, useFields, useLoad, useTables } from "../ui.tsx";

export type RollRow = Row<"dice_rolls">;
export type RollRequest = Row<"dice_requests">;
const LIMIT = 100;

// ---------- Schreiben und Laden ----------
export interface RollMeta { kind?: RollKind; label?: string; who?: string; characterId?: string | null; difficulty?: number; requestId?: string | null }
// Ein Wurf in das Protokoll schreiben. Fehler melden, den Wurf selbst nie verhindern (er steht ja schon am Bildschirm).
export async function postRoll({ roll, kind = "pool", label = "", who = "", characterId = null, difficulty = 0, requestId = null }: RollMeta & { roll: Roll }): Promise<boolean> {
  rollAnimation(roll, { difficulty, kind }); // zeigt den schon feststehenden Wurf als Vollbild-Animation (ohne Zahlen)
  const pool = roll.normal.length + roll.hunger.length;
  const { error } = await sb.from("dice_rolls").insert({ character_id: characterId, who, kind, label, pool, hunger: roll.hunger.length,
    normal_dice: roll.normal, hunger_dice: roll.hunger, difficulty, request_id: requestId });
  if (error) { toast("Der Wurf steht nicht im Protokoll: " + errMsg(error), true); return false; }
  return true;
}
// Offene Anforderungen: für diesen Charakter (oder für alle) und noch ohne eigenen Wurf
export async function openRequests(characterId: string): Promise<RollRequest[]> {
  const [rq, rl] = await Promise.all([sb.from("dice_requests").select("*").order("created_at", { ascending: false }), sb.from("dice_rolls").select("id, user_id, request_id").not("request_id", "is", null)]);
  if (rq.error || rl.error) return [];
  const mine = new Set(rl.data.filter(r => r.user_id === S.user.id).map(r => r.request_id)), any = new Set(rl.data.map(r => r.request_id));
  return rq.data.filter(r => (r.character_id == null || r.character_id === characterId) && !(r.character_id == null ? mine.has(r.id) : any.has(r.id)));
}

// ---------- Anzeige eines Wurfs ----------
// Ein Würfel im Protokoll: statt der Zahl das gewürfelte Symbol (wie auf dem 3D-Würfel), die Beschriftung nennt es in Worten.
export function Die({ v, kind, marked }: { v: number; kind: DieKind; marked?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null), cap = dieCaption(kind, v), sym = symbolFor(kind, v);
  // Nur feste Zeichnungen aus dice_anim.ts; als SVG-Dokument geparst statt per HTML-Einfügen (U158, seit 1.71.0)
  useLayoutEffect(() => {
    const svg = symbolSvg(sym);
    ref.current!.replaceChildren(...(svg ? [document.importNode(new DOMParser().parseFromString(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '), "image/svg+xml").documentElement, true)] : []));
  }, [sym]);
  return <span ref={ref} class={"die " + kind + (v >= 6 ? " hit" : "") + (v === 10 ? " ten" : "") + (kind === "hunger" && v === 1 ? " one" : "") + (marked ? " re" : "")} title={cap} role="img" aria-label={cap} data-sym={sym} />;
}
export function DiceRow({ roll, marked = [] }: { roll: Roll; marked?: number[] }) {
  return <div class="dice-row">{roll.normal.map((v, i) => <Die key={"n" + i} v={v} kind="normal" marked={marked.includes(i)} />)}{roll.hunger.map((v, i) => <Die key={"h" + i} v={v} kind="hunger" />)}</div>;
}

// Regelseiten im Wiki zu den Urteilen (Titel in der Datenbank; fehlt eine Seite, erscheint kein Link)
const RULE = { win: "Regel: Würfelergebnisse und Konsequenzen", crit: "Regel: Erfolg, Critical und Messy Critical", fail: "Regel: Fehlschlag, Totaler Fehlschlag und Bestial Failure", rouse: "Regel: Rouse Check", will: "Regel: Willenskraft" };
const ruleIds = new Map<string, string>();
type Judged = { kind?: string; bestial?: boolean; messy?: boolean; critical?: boolean; win?: boolean };
function ruleTitle(r: Judged): string {
  if (r.kind === "rouse") return RULE.rouse;
  if (r.bestial) return RULE.fail; if (r.messy || r.critical) return RULE.crit; return r.win ? RULE.win : RULE.fail;
}
export async function loadRuleLinks(): Promise<void> {
  if (ruleIds.size) return;
  try { const { data } = await sb.from("wiki_pages").select("id, title").in("title", Object.values(RULE)); for (const p of data || []) ruleIds.set(p.title, p.id); } catch (_) { /* ohne Seiten kein Link */ }
}
// Link zur passenden Regelseite im Wiki, wenn sie bekannt ist (loadRuleLinks() vorher aufrufen)
export function RuleLink({ result }: { result: Judged }) {
  const title = ruleTitle(result), id = ruleIds.get(title);
  return id ? <div><button class="linkbtn" type="button" data-rule-link="1" title="Regelseite im Wiki öffnen" onClick={() => go("wiki", { page: id })}>{title}</button></div> : null;
}

const hits = (n: number) => n + (n === 1 ? " Erfolg" : " Erfolge");
function RollCard({ r }: { r: RollRow }) {
  const flag = r.bestial ? "bestial" : r.messy ? "messy" : r.critical ? "crit" : r.win ? "win" : "fail", rouse = r.kind === "rouse";
  return <article class={"panel stack roll roll-" + flag} data-roll={r.id} data-roll-flag={flag} style="gap:8px">
    <div class="row" style="align-items:baseline;justify-content:space-between;gap:6px 14px">
      <strong data-roll-who="1">{r.who || personName(r.user_id)}</strong><span class="muted mono" style="font-size:.82rem">{fmtDateTime(r.created_at)}</span></div>
    <div class="muted" style="font-size:.9rem">{(r.label ? r.label + " · " : "") + (rouse ? "Rouse Check" : "Pool " + r.pool + " · Hunger " + r.hunger) + (r.kind === "reroll" ? " (Willenskraft-Neuwurf)" : "") + (r.difficulty ? " · Schwierigkeit " + r.difficulty : "")}</div>
    <DiceRow roll={{ normal: r.normal_dice, hunger: r.hunger_dice }} />
    <div><strong data-roll-verdict="1">{rouse ? (r.win ? "Hunger bleibt" : "Hunger steigt") : verdictText(r)}</strong>{rouse || isOpenResult(r) ? null : " · " + hits(r.successes)}</div>
    <RuleLink result={r} />
  </article>;
}

// Kurzes Protokoll der Gruppe für den Charakterbogen (UX-Review V2: Spieler haben keinen eigenen Reiter „Würfel“ mehr).
// Zeigt die letzten Würfe live, „Ganzes Protokoll“ öffnet den Bereich Würfel.
export function RollLogPanel({ limit = 8 }: { limit?: number }) {
  const [rolls, setRolls] = useState<RollRow[] | "error" | null>(null), [open] = useState(() => !matchMedia("(max-width:600px)").matches);
  const load = async () => {
    try {
      await loadRuleLinks();
      const { data, error } = await sb.from("dice_rolls").select("*").order("created_at", { ascending: false }).limit(limit);
      if (error) throw error; setRolls(data);
    } catch (_) { setRolls("error"); }
  };
  useLayoutEffect(() => { load(); }, []);
  useTables("kbn-sheet-dice", ["dice_rolls"], load);
  return <details class="panel stack no-print roll-log-panel" data-sec="Protokoll" open={open}>
    <summary class="eyebrow" style="cursor:pointer">Würfelprotokoll der Gruppe</summary>
    <div class="stack" data-sheet-rolllog="1" aria-live="polite">
      {rolls === "error" ? <div class="muted">Das Würfelprotokoll konnte nicht geladen werden.</div> : rolls && <>
        {rolls.length ? rolls.map(r => <RollCard key={r.id} r={r} />) : <div class="muted">Noch kein Wurf. Sobald jemand würfelt, steht er hier für alle.</div>}
        <div><button class="btn small" type="button" onClick={() => go("dice")}>Ganzes Protokoll</button></div></>}
    </div></details>;
}

// ---------- Bereich Würfel ----------
function DicePage() {
  const [rolls, setRolls] = useState<RollRow[]>([]), [reqs, setReqs] = useState<RollRequest[]>([]), [error, setError] = useState("");
  const load = async () => {
    await loadRuleLinks();
    const [rl, rq] = await Promise.all([sb.from("dice_rolls").select("*").order("created_at", { ascending: false }).limit(LIMIT), sb.from("dice_requests").select("*").order("created_at", { ascending: false })]);
    if (rl.error) { setError("Das Würfelprotokoll konnte nicht geladen werden: " + errMsg(rl.error)); return; }
    setError(""); setRolls(rl.data); setReqs(rq.data || []);
  };
  const ready = useLoad(async () => { await loadChars().catch(() => {}); await load(); });
  useTables("kbn-dice", ["dice_rolls", "dice_requests"], load);
  const chars = S.chars.concat(S.pending), mineChar = chars.filter(c => c.owner_id === S.user.id).map(c => c.id);
  const done = (r: RollRequest) => rolls.some(x => x.request_id === r.id && (r.character_id != null || x.user_id === S.user.id));
  // Spieler sehen nur Anforderungen für sich: für alle oder für den eigenen Charakter
  const shown = reqs.filter(r => !done(r) && (S.isST || r.character_id == null || mineChar.includes(r.character_id)));
  const takeBack = async (r: RollRequest) => { await guard(sb.from("dice_requests").delete().eq("id", r.id), "Anforderung zurückgenommen."); await load(); };
  const clearLog = async () => {
    if (!(await ask("Würfelprotokoll leeren?", "Alle Würfe werden für alle endgültig gelöscht.", "Leeren"))) return;
    await guard(sb.from("dice_rolls").delete().gte("pool", 0), "Protokoll geleert."); await load();
  };
  return <>
    <Head title="Würfelprotokoll" text={"Alle Würfe der Gruppe, live. Gewürfelt wird im Charakterbogen (Abschnitt Würfeln)" + (S.isST ? " oder unten für NPCs." : ".")} />
    {ready && <>
      {/* Würfelaktionen stehen oben, das Protokoll darunter (Rolands Wunsch 20.12.2026, nimmt UX-Review D1 zurück) */}
      {S.isST && <StTools after={load} />}
      <div class="stack" data-dice-requests="1">
        {shown.length ? <h3>Angeforderte Würfe</h3> : null}
        {shown.map(r => <div key={r.id} class="panel row" data-dice-request={r.id} style="align-items:center;justify-content:space-between">
          <div><strong>{r.label}</strong><span class="muted">{" · " + (r.character_id ? chars.find(c => c.id === r.character_id)?.name || "Charakter" : "alle") + (r.difficulty ? " · Schwierigkeit " + r.difficulty : "")}</span></div>
          <div class="row">{S.isST ? <button class="btn small" type="button" onClick={() => takeBack(r)}>Zurücknehmen</button>
            : <button class="btn primary small" type="button" onClick={() => go("chars", { id: r.character_id || mineChar[0] })}>Zum Charakterbogen</button>}</div>
        </div>)}
      </div>
      <h3 style="margin-top:22px">Protokoll</h3>
      <div class="stack" data-dice-log="1" aria-live="polite">
        {error ? <div class="notice bad">{error}</div> : <>
          {rolls.length ? rolls.map(r => <RollCard key={r.id} r={r} />) : <Empty>Noch kein Wurf. Sobald jemand würfelt, steht er hier für alle.</Empty>}
          {S.isST && rolls.length ? <div><button class="btn small danger" type="button" onClick={clearLog}>Protokoll leeren</button></div> : null}</>}
      </div></>}
  </>;
}
registerPage("dice", DicePage);

// ---------- Nur ST: Wurf anfordern und für NPCs würfeln ----------
const attrs = ATTR.flatMap(([, l]) => l), skills = SKILLS.flatMap(([, l]) => l);
const NARROW = "flex:1 1 5rem", WIDE = "flex:1 1 7.5rem", FULL = "max-width:100%";
const int = (v: string) => Math.floor(Number(v)) || 0;
const atLeast0 = (v: string) => Math.max(0, int(v));
const sheetOf = (id: string): Sheet | null => { const c = S.chars.find(x => x.id === id); return c ? normSheet(c.sheet) : null; };
// Wert zu einer Auswahl "s:Fertigkeit" oder "a:Attribut"
export const partValue = (s: Sheet, v: string): number => !v ? 0 : (v[0] === "s" ? s.skills[v.slice(2)]?.v : s.attr[v.slice(2)]) || 0;

function StTools({ after }: { after: () => Promise<void> }) {
  return <Fold class="panel stack" data-st-dice="1" level={4} headClass="eyebrow" headStyle="margin:0" title="Wurf anfordern"
    before={<StBadge class="badge st fold-keep" style="align-self:flex-start">Nur Storyteller</StBadge>}>
    <RequestRoll after={after} /><SimpleRoll after={after} /><ComplexRoll after={after} />
  </Fold>;
}

// Teilpools wie am Charakterbogen: Attribut und Fertigkeit aus der Auswahl, je mit eigenem Wert (bei einem Charakter aus dem Bogen vorbelegt, änderbar)
const NO_REQUEST = { attr: "", va: "", skill: "", vs: "", mod: "0", label: "", diff: "" };
export function RequestRoll({ after }: { after: () => Promise<void> }) {
  const f = useFields({ who: "", ...NO_REQUEST }), v = f.values, mod = Math.max(-10, Math.min(10, int(v.mod)));
  const choose = (patch: Partial<typeof v>) => {
    const n = { ...v, ...patch }, sh = sheetOf(n.who);
    if (sh) { n.va = n.attr ? String(sh.attr[n.attr] || 0) : ""; n.vs = n.skill ? String(partValue(sh, n.skill)) : ""; } else { if (!n.attr) n.va = ""; if (!n.skill) n.vs = ""; }
    f.set(n);
  };
  const part = (name: string, val: string) => name + (val !== "" ? " (" + atLeast0(val) + ")" : "");
  const send = async () => {
    const parts = [v.attr && part(v.attr, v.va), v.skill && part(v.skill.slice(2), v.vs)].filter(Boolean), text = v.label.trim();
    const base = parts.join(" + ") + (parts.length && mod ? " " + (mod > 0 ? "+" : "−") + Math.abs(mod) : ""), label = (base + (parts.length && text ? " · " : "") + text).slice(0, 120);
    if (!label) { toast("Bitte Attribut oder Fertigkeit wählen oder eintragen, worauf gewürfelt werden soll.", true); return; }
    await guard(sb.from("dice_requests").insert({ character_id: v.who || null, label, difficulty: atLeast0(v.diff) }), "Wurf angefordert.");
    f.set(NO_REQUEST); await after();
  };
  const pool = Math.max(1, (v.attr ? Number(v.va) || 0 : 0) + (v.skill ? Number(v.vs) || 0 : 0) + mod);
  return <div class="row" style="align-items:flex-end">
    <Field label="Für" id="dreq-who"><select id="dreq-who" aria-label="Für wen" value={v.who} onChange={e => choose({ who: e.currentTarget.value })}><option value="">Alle</option>{S.chars.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
    <Field label="Attribut" id="dreq-attr"><select id="dreq-attr" aria-label="Attribut" value={v.attr} onChange={e => choose({ attr: e.currentTarget.value })}><option value="">— ohne —</option>{attrs.map(n => <option key={n} value={n}>{n}</option>)}</select></Field>
    <Field label="Wert" id="dreq-va" style={NARROW}><input id="dreq-va" type="number" min={0} max={10} placeholder="Wert" style={FULL} {...f.bind("va")} /></Field>
    <Field label="Fertigkeit" id="dreq-skill"><select id="dreq-skill" aria-label="Fertigkeit" value={v.skill} onChange={e => choose({ skill: e.currentTarget.value })}><option value="">— ohne —</option>
      <optgroup label="Fertigkeiten">{skills.map(n => <option key={n} value={"s:" + n}>{n}</option>)}</optgroup><optgroup label="Zweites Attribut">{attrs.map(n => <option key={n} value={"a:" + n}>{n}</option>)}</optgroup></select></Field>
    <Field label="Wert" id="dreq-vs" style={NARROW}><input id="dreq-vs" type="number" min={0} max={10} placeholder="Wert" style={FULL} {...f.bind("vs")} /></Field>
    <Field label="Modifikator" id="dreq-mod" style={WIDE}><input id="dreq-mod" type="number" min={-10} max={10} style={FULL} {...f.bind("mod")} /></Field>
    <Field label="Zusatztext" id="dreq-label"><input id="dreq-label" type="text" maxlength={80} placeholder="optional, z. B. Wahrnehmung" {...f.bind("label")} /></Field>
    <Field label="Schwierigkeit" id="dreq-diff" style={WIDE}><input id="dreq-diff" type="number" min={0} max={20} placeholder="offen" style={FULL} {...f.bind("diff")} /></Field>
    <button class="btn primary" type="button" onClick={send}>Anfordern</button><span class="muted" data-dreq-pool="1">{v.attr || v.skill ? "Pool " + pool : ""}</span>
  </div>;
}

function SimpleRoll({ after }: { after: () => Promise<void> }) {
  const f = useFields({ who: "", pool: "5", hunger: "0", diff: "" }), v = f.values;
  const roll = async () => {
    const pool = Math.max(1, Math.min(30, int(v.pool) || 1)), hunger = Math.max(0, Math.min(5, int(v.hunger), pool));
    await postRoll({ roll: rollPool(pool, hunger), who: v.who.trim() || "NPC (Storyteller)", difficulty: atLeast0(v.diff) }); await after();
  };
  return <><h4 class="eyebrow" style="margin:10px 0 0">Einfacher Wurf (nur Pool und Schwierigkeit)</h4>
    <div class="row" style="align-items:flex-end">
      <Field label="Wer" id="npc-label"><input id="npc-label" type="text" maxlength={80} placeholder="z. B. Balthasar" {...f.bind("who")} /></Field>
      <Field label="Pool" id="npc-pool" style={WIDE}><input id="npc-pool" type="number" min={1} max={30} style={FULL} {...f.bind("pool")} /></Field>
      <Field label="Hunger" id="npc-hunger" style={WIDE}><input id="npc-hunger" type="number" min={0} max={5} style={FULL} {...f.bind("hunger")} /></Field>
      <Field label="Schwierigkeit" id="npc-diff" style={WIDE}><input id="npc-diff" type="number" min={0} max={20} placeholder="offen" style={FULL} {...f.bind("diff")} /></Field>
      <button class="btn" type="button" onClick={roll}>Würfeln</button>
    </div></>;
}

// Wurf mit Attribut, Fertigkeit und Disziplin für NPC (Werte von Hand) oder einen Charakter (Werte und Hunger aus dem Bogen, änderbar).
// Pool = Attribut + Fertigkeit + Disziplin + Modifikator, wie am Charakterbogen. Läuft ohne Datenbankänderung über postRoll().
function ComplexRoll({ after }: { after: () => Promise<void> }) {
  const f = useFields({ who: "", name: "", attr: attrs[0], va: "3", skill: "", vb: "0", disc: "", vd: "0", mod: "0", hunger: "0", diff: "" }), v = f.values;
  const choose = (patch: Partial<typeof v>) => { // Werte aus dem Bogen übernehmen (bleiben änderbar)
    const n = { ...v, ...patch }, s = sheetOf(n.who);
    if (s) {
      n.va = String(s.attr[n.attr] || 0); n.vb = String(n.skill ? s.skills[n.skill]?.v || 0 : 0); n.hunger = String(Math.min(5, s.hunger || 0));
      const d = s.disc.find(x => x.name && x.name.toLowerCase() === n.disc.trim().toLowerCase()); if (d) n.vd = String(d.lvl || 0);
    }
    f.set(n);
  };
  const pool = Math.max(1, (Number(v.va) || 0) + (v.skill ? Number(v.vb) || 0 : 0) + (v.disc.trim() ? Number(v.vd) || 0 : 0) + int(v.mod)), char = S.chars.find(x => x.id === v.who);
  const roll = async () => {
    await postRoll({ roll: rollPool(pool, Math.min(5, atLeast0(v.hunger), pool)), who: char ? char.name : v.name.trim() || "NPC (Storyteller)", characterId: char ? char.id : null,
      label: [v.attr, v.skill, v.disc.trim()].filter(Boolean).join(" + "), difficulty: atLeast0(v.diff) });
    await after();
  };
  const num = (label: string, id: string, name: "va" | "vb" | "vd" | "mod" | "hunger" | "diff", min: number, max: number, style: string, placeholder?: string) =>
    <Field label={label} id={id} style={style}><input id={id} type="number" min={min} max={max} style={FULL} placeholder={placeholder} {...f.bind(name)} /></Field>;
  return <div class="stack" data-cx-dice="1" style="gap:8px"><h4 class="eyebrow" style="margin:10px 0 0">Wurf mit Attribut, Fertigkeit und Disziplin</h4>
    <div class="row" style="align-items:flex-end">
      <Field label="Wer" id="cx-who"><select id="cx-who" aria-label="Wer" value={v.who} onChange={e => choose({ who: e.currentTarget.value })}><option value="">NPC (Werte von Hand)</option>{S.chars.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <Field label="Name (NPC)" id="cx-name"><input id="cx-name" type="text" maxlength={80} placeholder="Name des NPC" disabled={!!char} {...f.bind("name")} /></Field></div>
    <div class="row" style="align-items:flex-end">
      <Field label="Attribut" id="cx-attr"><select id="cx-attr" aria-label="Attribut" value={v.attr} onChange={e => choose({ attr: e.currentTarget.value })}>{attrs.map(n => <option key={n} value={n}>{n}</option>)}</select></Field>
      {num("Wert", "cx-va", "va", 0, 5, NARROW)}
      <Field label="Fertigkeit" id="cx-skill"><select id="cx-skill" aria-label="Fertigkeit" value={v.skill} onChange={e => choose({ skill: e.currentTarget.value })}><option value="">— ohne —</option>{skills.map(n => <option key={n} value={n}>{n}</option>)}</select></Field>
      {num("Wert", "cx-vb", "vb", 0, 5, NARROW)}
      <Field label="Disziplin" id="cx-disc"><input id="cx-disc" type="text" maxlength={40} placeholder="z. B. Potence" aria-label="Disziplin" value={v.disc} onInput={e => choose({ disc: e.currentTarget.value })} /></Field>
      {num("Wert", "cx-vd", "vd", 0, 5, NARROW)}</div>
    <div class="row" style="align-items:flex-end">
      {num("Modifikator", "cx-mod", "mod", -10, 10, WIDE)}{num("Hunger", "cx-hunger", "hunger", 0, 5, WIDE)}{num("Schwierigkeit", "cx-diff", "diff", 0, 20, WIDE, "offen")}
      <button class="btn primary" type="button" onClick={roll}>Probe werfen</button><span class="muted" data-cx-pool="1">{"Pool " + pool + " · davon " + Math.min(atLeast0(v.hunger), pool) + " Hunger-Würfel"}</span></div>
  </div>;
}
