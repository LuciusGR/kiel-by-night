// Kiel by Night · Würfeln am Charakterbogen: Pool aus Attribut + Fertigkeit + Disziplin (Fertigkeit und Disziplin je optional) + Modifikator,
// Hunger-Würfel aus dem Bogen. Ändert den Bogen nicht selbst: Rouse und Willenskraft-Neuwurf laufen über actions (nur wer den Bogen ändern darf).
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Character } from "../core.ts";
import { d10, evaluate, isOpenResult, rerollWillpower, rollPool, verdictText } from "../dice.ts";
import type { Roll } from "../dice.ts";
import type { rouse } from "../quick_logic.ts";
import { ATTR, SKILLS } from "../sheet.ts";
import type { Sheet } from "../types.ts";
import { Field, useFields } from "../ui.tsx";
import { DiceRow, RuleLink, loadRuleLinks, openRequests, partValue, postRoll } from "./dicelog.tsx";
import type { RollRequest } from "./dicelog.tsx";

export interface DiceActions { rouse: (die: number) => ReturnType<typeof rouse>; spendWp: () => void; surge: number; useSurge: () => void; dropSurge: () => void }
type Result = { type: "pool"; roll: Roll; marked: number[]; difficulty: number; rerolled: boolean } | { type: "rouse"; die: number; tail: string };
const attrs = ATTR.flatMap(([, l]) => l), skills = SKILLS.flatMap(([, l]) => l);
const SMALL = "flex:0 1 90px", INPUT = "max-width:90px";

let keptOpen = true;   // Würfelbereich ein- oder ausgeklappt (bleibt beim Wechsel des Bogens erhalten)
export function DicePanel({ s, c, actions, floating = false }: { s: Sheet; c: Character; actions: DiceActions | null; floating?: boolean }) {
  const f = useFields({ attr: attrs[0], second: "", disc: "", mod: "0", diff: "", req: "" }), v = f.values;
  const [, setTick] = useState(0), [reqs, setReqs] = useState<RollRequest[]>([]), [result, setResult] = useState<Result | null>(null), [open, setOpen] = useState(keptOpen);
  useEffect(() => { loadRuleLinks(); openRequests(c.id).then(setReqs, () => {}); }, []);
  const discs = s.disc.filter(d => d.name), disc = discs.find(d => d.name === v.disc), req = reqs.find(r => r.id === v.req);
  const difficulty = Math.max(0, Math.floor(Number(v.diff)) || 0);
  const surge = actions?.surge || 0;
  const pool = Math.max(1, (s.attr[v.attr] || 0) + partValue(s, v.second) + (disc?.lvl || 0) + (Math.floor(Number(v.mod)) || 0) + surge);
  const meta = { who: c.name || "", characterId: c.id, requestId: req ? req.id : null, label: req ? req.label : "", difficulty };
  const roll = async () => {
    const r = rollPool(pool, s.hunger); actions?.useSurge(); setResult({ type: "pool", roll: r, marked: [], difficulty, rerolled: false });
    await postRoll({ roll: r, ...meta });
    if (req) { setReqs(l => l.filter(x => x.id !== req.id)); f.set({ req: "" }); }
  };
  const reroll = (last: Roll) => {
    const x = rerollWillpower(last); setResult({ type: "pool", roll: x.roll, marked: x.rerolled, difficulty, rerolled: true });
    postRoll({ roll: x.roll, kind: "reroll", ...meta }); actions?.spendWp();
  };
  const rouseCheck = () => {
    const die = d10(); postRoll({ roll: { normal: [die], hunger: [] }, kind: "rouse", who: c.name || "", characterId: c.id });
    const r = actions?.rouse(die);
    setResult({ type: "rouse", die, tail: die >= 6 ? (r ? " · Hunger " + r.hunger : "") : !r ? " · Hunger steigt um 1" : r.blocked ? " · Hunger 5: Hunger-Frenzy-Test, Schwierigkeit 4 (V5 S. 211)" : " · Hunger jetzt " + r.hunger + " (im Bogen eingetragen)" });
    if (r && !r.blocked && actions?.surge) setResult(x => x && x.type === "rouse" ? { ...x, tail: x.tail + " · nächster Wurf +" + actions.surge + " Würfel (Blood Surge)" } : x);
  };
  const attrOptions = (prefix = "") => attrs.map(n => <option key={n} value={prefix + n}>{n + " (" + (s.attr[n] || 0) + ")"}</option>);
  const body = <>
    <div class="row">
      <Field label="Attribut" id="dice-attr"><select id="dice-attr" aria-label="Attribut" {...f.bind("attr")}>{attrOptions()}</select></Field>
      <Field label="Fertigkeit" id="dice-skill"><select id="dice-skill" aria-label="Fertigkeit" {...f.bind("second")}><option value="">— ohne —</option>
        <optgroup label="Fertigkeiten">{skills.map(n => <option key={n} value={"s:" + n}>{n + " (" + (s.skills[n].v || 0) + ")"}</option>)}</optgroup><optgroup label="Zweites Attribut">{attrOptions("a:")}</optgroup></select></Field>
      <Field label="Disziplin" id="dice-disc"><select id="dice-disc" aria-label="Disziplin" {...f.bind("disc")} value={disc ? v.disc : ""}><option value="">— ohne —</option>{discs.map((d, i) => <option key={i} value={d.name}>{d.name + " (" + (d.lvl || 0) + ")"}</option>)}</select></Field>
      <Field label="Modifikator" id="dice-mod" style={SMALL}><input type="number" id="dice-mod" min={-10} max={10} style={INPUT} {...f.bind("mod")} /></Field>
      <Field label="Schwierigkeit" id="dice-diff" style={SMALL}><input type="number" id="dice-diff" min={0} max={20} placeholder="offen" style={INPUT} {...f.bind("diff")} /></Field>
    </div>
    <Field label="Angefordert vom Storyteller" id="dice-req" hidden={!reqs.length} data-dice-reqwrap="1">
      <select id="dice-req" aria-label="Anforderung des Storytellers" value={v.req} onChange={e => { const r = reqs.find(x => x.id === e.currentTarget.value); f.set({ req: r ? r.id : "", ...(r?.difficulty ? { diff: String(r.difficulty) } : {}) }); }}>
        <option value="">— frei würfeln —</option>{reqs.map(r => <option key={r.id} value={r.id}>{r.label + (r.difficulty ? " (Schwierigkeit " + r.difficulty + ")" : "")}</option>)}</select></Field>
    <div><span class="muted" data-dice-pool="1">{"Pool " + pool + " · davon " + Math.min(s.hunger, pool) + " Hunger-Würfel"}</span>
      {surge > 0 && <span data-dice-surge="1" style="margin-left:8px"><span class="muted">{"inkl. +" + surge + " Blood Surge"}</span> <button class="btn small" type="button" onClick={() => { actions?.dropSurge(); setTick(n => n + 1); }}>Bonus weglassen</button></span>}</div>
    <div class="row" style="align-items:center"><button class="btn primary" type="button" onClick={roll}>Würfeln</button><button class="btn" type="button" onClick={rouseCheck}>Rouse Check</button></div>
    <div class="stack" aria-live="polite" data-dice-out="1">
      {result?.type === "pool" && <PoolResult r={result} canSpend={!!actions} onReroll={() => reroll(result.roll)} />}
      {result?.type === "rouse" && <><DiceRow roll={{ normal: [], hunger: [result.die] }} /><Verdict tail={result.tail}>{result.die >= 6 ? "Hunger bleibt" : "Hunger steigt"}</Verdict><RuleLink result={{ kind: "rouse" }} /></>}
    </div>
  </>;
  if (floating) return <div class="dice-panel stack no-print" data-sec="Würfeln">{body}</div>;
  return <details class="panel stack no-print dice-panel" data-sec="Würfeln" open={open} onToggle={e => { keptOpen = e.currentTarget.open; setOpen(keptOpen); }}>
    <summary class="eyebrow" style="cursor:pointer">Würfeln</summary>{body}
  </details>;
}

const Verdict = ({ children, tail }: { children: ComponentChildren; tail: string }) => <div><strong data-dice-verdict="1">{children}</strong>{tail}</div>;
function PoolResult({ r: { roll, marked, difficulty: d, rerolled }, canSpend, onReroll }: { r: Extract<Result, { type: "pool" }>; canSpend: boolean; onReroll: () => void }) {
  const r = evaluate(roll, d), margin = r.margin ?? 0;
  return <><DiceRow roll={roll} marked={marked} />
    <Verdict tail={(isOpenResult(r, d) ? "" : " · " + r.successes + (r.successes === 1 ? " Erfolg" : " Erfolge")) + (d ? " gegen Schwierigkeit " + d + " (Differenz " + (margin >= 0 ? "+" : "") + margin + ")" : "")}>{verdictText(r, d)}</Verdict>
    {r.win && !r.critical && !r.messy ? null : <RuleLink result={r} />}{/* der allgemeine Link „Würfelergebnisse und Konsequenzen“ entfällt im Bogen */}
    {r.messy && <p class="muted">Eine Hunger-Zehn ist Teil des kritischen Erfolgs: Das Tier bestimmt, wie der Erfolg aussieht.</p>}
    {r.bestial && <p class="muted">Fehlschlag mit einer Hunger-Eins: Das Tier bricht durch (Compulsion).</p>}
    {!rerolled && roll.normal.some(v => v < 6) && <div><button class="btn small" type="button" onClick={onReroll}>Willenskraft: bis zu drei normale Würfel neu</button>
      <span class="muted" style="margin-left:8px;font-size:.86rem">{canSpend ? "kostet 1 Willpower (oberflächlich), wird im Bogen eingetragen" : "kostet 1 Willpower (oberflächlich)"}</span></div>}</>;
}
