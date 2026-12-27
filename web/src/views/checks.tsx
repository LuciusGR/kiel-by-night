// Kiel by Night · Frenzy-Widerstand und Remorse am Charakterbogen (V5 Grundregelwerk S. 219 bis 220 und 240 bis 241).
// Der Pool kommt aus dem Bogen (Willenskraft, Humanity, Stains), gewürfelt wird ohne Hunger-Würfel und mit Eintrag im Würfelprotokoll.
// Folgen am Bogen (Stains weg, Humanity −1) trägt erst ein Tipp auf „Folgen eintragen“ ein; „Rückgängig“ nimmt sie zurück.
import { useState } from "preact/hooks";
import type { Character } from "../core.ts";
import { applyRemorse, frenzyBonus, frenzyOutcome, frenzyPool, FRENZY_KINDS, remorseDice, wpCurrent } from "../checks_logic.ts";
import { evaluate, rollPool } from "../dice.ts";
import type { Roll } from "../dice.ts";
import type { Sheet } from "../types.ts";
import { Field, useFields } from "../ui.tsx";
import { DiceRow, postRoll } from "./dicelog.tsx";
import { wpMax } from "./quickbar.tsx";
import type { useQuickActions } from "./quickbar.tsx";

export interface ChecksActions { remorse: (humanity: number, stains: number) => void }
type Result = { type: "frenzy"; roll: Roll; difficulty: number; label: string } | { type: "remorse"; roll: Roll; humanity: number; stains: number; applied: boolean };

let keptOpen = false;   // ein- oder ausgeklappt (bleibt beim Wechsel des Bogens erhalten)
export function ChecksPanel({ s, c, actions }: { s: Sheet; c: Character; actions: ReturnType<typeof useQuickActions> | null }) {
  const f = useFields({ kind: FRENZY_KINDS[0].id, trigger: "0", diff: String(FRENZY_KINDS[0].triggers[0].diff) }), v = f.values;
  const [result, setResult] = useState<Result | null>(null), [open, setOpen] = useState(keptOpen), [msg, setMsg] = useState("");
  const kind = FRENZY_KINDS.find(k => k.id === v.kind) || FRENZY_KINDS[0], trig = kind.triggers[Number(v.trigger)];
  const difficulty = Math.max(1, Math.floor(Number(v.diff)) || 1);
  const wpNow = wpCurrent(s.wp, wpMax(s)), fPool = frenzyPool(wpNow, s.humanity), rDice = remorseDice(s.humanity, s.stains);
  const who = c.name || "";
  const pickKind = (id: string) => { const k = FRENZY_KINDS.find(x => x.id === id) || FRENZY_KINDS[0]; f.set({ kind: k.id, trigger: "0", diff: String(k.triggers[0].diff) }); };
  const pickTrigger = (i: string) => { const t = kind.triggers[Number(i)]; f.set({ trigger: i, ...(t ? { diff: String(t.diff) } : {}) }); };
  const frenzy = async () => {
    const roll = rollPool(fPool, 0), label = "Frenzy-Widerstand: " + (trig ? kind.name + ", " + trig.name : kind.name);
    setMsg(""); setResult({ type: "frenzy", roll, difficulty, label });
    await postRoll({ roll, who, characterId: c.id, label, difficulty });
  };
  const remorse = async () => {
    const roll = rollPool(rDice, 0);
    setMsg(""); setResult({ type: "remorse", roll, humanity: s.humanity, stains: s.stains, applied: false });
    await postRoll({ roll, who, characterId: c.id, label: "Remorse" });
  };
  const apply = (r: Extract<Result, { type: "remorse" }>) => {
    const next = applyRemorse(r.humanity, evaluate(r.roll).successes > 0);
    actions?.checks.remorse(next.humanity, next.stains); setResult({ ...r, applied: true });
    setMsg(next.humanity < r.humanity ? "Eingetragen: Stains weg, Humanity " + r.humanity + " → " + next.humanity + "." : "Eingetragen: Stains weg, Humanity bleibt bei " + r.humanity + ".");
  };
  const undo = () => { const l = actions?.back(); if (l) { setMsg("Zurückgenommen: " + l + "."); setResult(r => r && r.type === "remorse" ? { ...r, applied: false } : r); } };
  const canUndo = actions?.last?.label === "Remorse";
  return <details class="panel stack no-print checks-panel" data-sec="Frenzy und Remorse" data-checks="1" open={open} onToggle={e => { keptOpen = e.currentTarget.open; setOpen(keptOpen); }}>
    <summary class="eyebrow" style="cursor:pointer">Frenzy und Remorse</summary>
    <div class="stack" data-check="frenzy">
      <h4 style="margin:0">Frenzy widerstehen</h4>
      <div class="row">
        <Field label="Art" id="chk-kind"><select id="chk-kind" aria-label="Art der Raserei" value={v.kind} onChange={e => pickKind(e.currentTarget.value)}>{FRENZY_KINDS.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}</select></Field>
        <Field label="Auslöser" id="chk-trigger"><select id="chk-trigger" aria-label="Auslöser" value={v.trigger} onChange={e => pickTrigger(e.currentTarget.value)}>
          {kind.triggers.map((t, i) => <option key={i} value={String(i)}>{t.name + " (" + t.diff + ")"}</option>)}<option value="x">Eigene Schwierigkeit</option></select></Field>
        <Field label="Schwierigkeit" id="chk-diff" style="flex:0 1 90px"><input type="number" id="chk-diff" min={1} max={10} style="max-width:90px" {...f.bind("diff")} /></Field>
      </div>
      <div><span class="muted" data-check-pool="frenzy">{"Pool " + fPool + " · Willenskraft aktuell " + wpNow + " + Humanity " + s.humanity + " ÷ 3 = " + frenzyBonus(s.humanity) + " · keine Hunger-Würfel"}</span></div>
      <div><button class="btn primary" type="button" data-check-roll="frenzy" onClick={frenzy}>Frenzy-Widerstand würfeln</button></div>
      {result?.type === "frenzy" && <FrenzyResult r={result} />}
    </div>
    <div class="stack" data-check="remorse">
      <h4 style="margin:0">Remorse</h4>
      <div><span class="muted" data-check-pool="remorse">{s.stains > 0 ? "Pool " + rDice + " · freie Humanity-Kästchen (10 − Humanity " + s.humanity + " − Stains " + s.stains + "), mindestens 1 · keine Hunger-Würfel, kein Willenskraft-Neuwurf" : "Keine Stains: Remorse entfällt (Wurf am Sitzungsende, wenn Stains da sind)."}</span></div>
      <div><button class="btn primary" type="button" data-check-roll="remorse" disabled={s.stains < 1} onClick={remorse}>Remorse würfeln</button></div>
      {result?.type === "remorse" && <RemorseResult r={result} canApply={!!actions} onApply={() => apply(result)} />}
    </div>
    {msg && <div class="row" style="align-items:center"><span role="status" data-check-msg="1">{msg}</span>{canUndo && <button class="btn small" type="button" data-check-undo="1" onClick={undo}>Rückgängig</button>}</div>}
    <p class="muted" style="font-size:.84rem;margin:0">Quelle: V5 Grundregelwerk S. 219 bis 220 (Frenzy), S. 240 bis 241 (Remorse). Dem Wurf folgt nur dann eine Änderung am Bogen, wenn du „Folgen eintragen“ tippst.</p>
  </details>;
}

function FrenzyResult({ r }: { r: Extract<Result, { type: "frenzy" }> }) {
  const e = evaluate(r.roll, r.difficulty), o = frenzyOutcome(e.successes, e.critical, r.difficulty);
  return <div class="stack" aria-live="polite"><DiceRow roll={r.roll} />
    <div><strong data-check-verdict="frenzy">{o.win ? (e.critical ? "Kritischer Erfolg" : "Widerstanden") : "Raserei"}</strong>{" · " + e.successes + (e.successes === 1 ? " Erfolg" : " Erfolge") + " gegen Schwierigkeit " + r.difficulty}</div>
    <p class="muted" style="margin:0">{o.text}</p></div>;
}

function RemorseResult({ r, canApply, onApply }: { r: Extract<Result, { type: "remorse" }>; canApply: boolean; onApply: () => void }) {
  const e = evaluate(r.roll), ok = e.successes > 0, next = applyRemorse(r.humanity, ok);
  return <div class="stack" aria-live="polite"><DiceRow roll={r.roll} />
    <div><strong data-check-verdict="remorse">{ok ? "Reue wirkt" : "Das Biest gewinnt"}</strong>{" · " + e.successes + (e.successes === 1 ? " Erfolg" : " Erfolge")}</div>
    <p class="muted" style="margin:0">{ok ? "Humanity bleibt bei " + r.humanity + ", alle Stains (" + r.stains + ") entfallen." : "Humanity " + r.humanity + " → " + next.humanity + ", alle Stains (" + r.stains + ") entfallen." + (next.humanity === 0 ? " Humanity 0: Wassail, danach Wight (V5 S. 241)." : "")}</p>
    {!r.applied && canApply && <div><button class="btn" type="button" data-check-apply="1" onClick={onApply}>{ok ? "Folgen eintragen: Stains weg" : "Folgen eintragen: Stains weg, Humanity −1"}</button></div>}
    {!canApply && <p class="muted" style="margin:0;font-size:.86rem">Dieser Bogen ist für dich nur lesbar: Folgen trägt der Storyteller ein.</p>}</div>;
}
