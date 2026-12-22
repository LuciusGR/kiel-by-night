// Kiel by Night · Teile des Charakterbogens, die auch Creator, Spielabend und Storyteller-Bereich nutzen: Punkte, Kästchen, Zuordnung, Sichtbarkeit
import { useState } from "preact/hooks";
import { S, isHidden, sb } from "../core.ts";
import type { Character } from "../core.ts";
import { guard } from "../lib.ts";

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);

// Punktreihe: Ein Klick setzt den Wert, ein Klick auf den letzten vollen Punkt nimmt ihn weg
export function Dots({ value, max, editable, onPick, label }: { value: number; max: number; editable: boolean; onPick: (v: number) => void; label?: string }) {
  return <span class="dots" aria-disabled={editable ? undefined : "true"}>{upTo(max).map(i => <button key={i} type="button" class={i < value ? "on" : ""} disabled={!editable}
    aria-label={(label ? label + ": " : "") + (i + 1) + " Punkte"} onClick={() => onPick(value === i + 1 ? i : i + 1)} />)}</span>;
}

const STATES = ["leer", "oberflächlich", "schwer"];
export function trackText(track: number[], len: number): string {
  const n = (v: number) => upTo(len).filter(i => (track[i] | 0) === v).length;
  return n(2) + " schwer, " + n(1) + " oberflächlich, " + n(0) + " frei";
}
// Kästchen für Health und Willpower: Klick wechselt leer, oberflächlich, schwer
export function Track({ track, len, editable, onChange, label }: { track: number[]; len: number; editable: boolean; onChange: (track: number[]) => void; label: string }) {
  return <span class="boxes">{upTo(len).map(i => {
    const v = track[i] | 0;
    return <button key={i} type="button" class={v ? "s" + v : ""} title={STATES[v]} aria-label={label + " Kästchen " + (i + 1) + ": " + STATES[v]} disabled={!editable}
      onClick={() => onChange(upTo(len).map(k => k === i ? (v + 1) % 3 : track[k] | 0))} />;
  })}</span>;
}

// Auswahl der Person, der ein Charakter gehört
export function OwnerSelect({ value, onPick, ...rest }: { id: string; "aria-label"?: string; value: string; onPick: (id: string) => void }) {
  const people = [...S.profiles.values()].sort((a, b) => String(a.display_name).localeCompare(String(b.display_name), "de"));
  return <select {...rest} value={value} onChange={e => onPick(e.currentTarget.value)}><option value="">— ohne Spieler —</option>
    {people.map(p => <option key={p.id} value={p.id}>{(p.display_name || "Ohne Namen") + (p.role === "st" ? " (Storyteller)" : "")}</option>)}</select>;
}

// Storyteller: ein Charakter erscheint in der Liste oder bleibt dort ausgeblendet (Spalte visible).
// Der Schalter steht seit 1.47.0 im Bereich Storyteller, Gruppe, neben dem zugeordneten Charakter.
export function VisibilityToggle({ c }: { c: Character }) {
  const [on, setOn] = useState(!isHidden(c)), [busy, setBusy] = useState(false);
  const flip = async (next: boolean) => {
    setOn(next); setBusy(true);
    try { await guard(sb.from("characters").update({ visible: next }).eq("id", c.id), next ? "„" + c.name + "“ ist in der Liste sichtbar." : "„" + c.name + "“ ist für die Spieler ausgeblendet."); c.visible = next; }
    catch (_) { setOn(!next); }
    setBusy(false);
  };
  return <label class="vis" for={"vis-" + c.id}><input type="checkbox" id={"vis-" + c.id} data-vis={c.id} checked={on} disabled={busy} style="width:auto" onChange={e => flip(e.currentTarget.checked)} /><span>In der Liste sichtbar</span></label>;
}
