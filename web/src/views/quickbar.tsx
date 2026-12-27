// Kiel by Night · Schnellleiste am Charakterbogen: Hunger, Rouse, Willpower und Health mit einem Tipp, auch in der Ansicht.
// Jede Aktion merkt sich den Stand davor; "Rückgängig" nimmt die letzte zurück (bis zu 20). Ein Rouse-Wurf bleibt im Würfelprotokoll stehen.
import { useRef, useState } from "preact/hooks";
import type { Character } from "../core.ts";
import { d10 } from "../dice.ts";
import { canDamage, canHeal, clampHunger, damage, heal, healAgg, resilienceBonus, restore, rouse, snapshot, summary, surgeBonus } from "../quick_logic.ts";
import type { DamageKind, Vitals } from "../quick_logic.ts";
import type { Sheet } from "../types.ts";
import { postRoll } from "./dicelog.tsx";
import type { ChecksActions } from "./checks.tsx";
import type { DiceActions } from "./dicepanel.tsx";
import { Boxes } from "./pccard.tsx";
import { trackText } from "./sheetparts.tsx";

export const wpMax = (s: Sheet) => (s.attr.Composure || 0) + (s.attr.Resolve || 0), hpMax = (s: Sheet) => (s.attr.Stamina || 0) + 3 + resilienceBonus(s);

// Aktionen an Hunger, Willpower und Health mit Rückgängig-Verlauf. save schreibt den Bogen und zeichnet neu.
export function useQuickActions(sheet: Sheet, save: () => void) {
  const surge = useRef({ v: 0 }).current;   // Pool-Bonus für den nächsten Wurf (nicht im Bogen gespeichert)
  const undo = useRef<{ label: string; snap: Vitals; surge: number; hs?: { humanity: number; stains: number } }[]>([]).current;
  // withHumanity: Humanity und Stains gehören zu dieser Aktion (Remorse) und kommen beim Rückgängig mit zurück
  const act = (label: string, change: () => void, withHumanity = false) => { undo.push({ label, snap: snapshot(sheet), surge: surge.v, hs: withHumanity ? { humanity: sheet.humanity, stains: sheet.stains } : undefined }); if (undo.length > 20) undo.shift(); change(); save(); };
  const dice: DiceActions = {
    rouse: v => { const r = rouse(sheet.hunger, v); if (!r.blocked) act("Rouse Check", () => { sheet.hunger = r.hunger; surge.v = surgeBonus(sheet.bp); }); return r; },
    get surge() { return surge.v; },
    useSurge: () => { surge.v = 0; },
    dropSurge: () => { surge.v = 0; },
    spendWp: () => { if (canDamage(sheet.wp, wpMax(sheet))) act("Willpower ausgegeben", () => { sheet.wp = damage(sheet.wp, wpMax(sheet), "sup").track; }); },
  };
  const checks: ChecksActions = { remorse: (humanity, stains) => act("Remorse", () => { sheet.humanity = humanity; sheet.stains = stains; }, true) };
  return { act, dice, checks, last: undo.at(-1), back: () => { const u = undo.pop(); if (!u) return null; restore(sheet, u.snap); surge.v = u.surge; if (u.hs) { sheet.humanity = u.hs.humanity; sheet.stains = u.hs.stains; } save(); return u.label; } };
}

export function QuickBar({ s, c, actions }: { s: Sheet; c: Character; actions: ReturnType<typeof useQuickActions> }) {
  const [msg, setMsg] = useState("");
  const step = (label: string, change: () => void) => { setMsg(label); actions.act(label, change); };
  const doRouse = () => {
    if (clampHunger(s.hunger) >= 5) { setMsg("Hunger 5: kein freiwilliger Rouse Check. Ein erzwungener Check (z. B. Aufwachen) führt zum Hunger-Frenzy-Test, Schwierigkeit 4 (V5 Grundregelwerk S. 211)."); return; }
    const v = d10(); postRoll({ roll: { normal: [v], hunger: [] }, kind: "rouse", who: c.name || "", characterId: c.id });
    const r = actions.dice.rouse(v); setMsg("Rouse Check: " + v + (r.ok ? " · Hunger bleibt bei " + r.hunger : " · Hunger steigt auf " + r.hunger) + (actions.dice.surge ? " · nächster Wurf: +" + actions.dice.surge + " Würfel (Blood Surge, im Würfelbereich abwählbar)" : ""));
  };
  const undo = () => { const label = actions.back(); if (label) setMsg("Zurückgenommen: " + label + (label === "Rouse Check" || label === "Remorse" ? " (der Wurf bleibt im Würfelprotokoll)" : "")); };
  const hunger = (d: 1 | -1) => { const t = "Hunger " + (d > 0 ? "+1" : "−1"); return <button class="btn small" type="button" aria-label={t} onClick={() => step(t, () => { s.hunger = clampHunger(s.hunger + d); })}>{d > 0 ? "+1" : "−1"}</button>; };
  // Schaden nur, solange ein Kästchen nicht schwer ist; sonst Knopf gesperrt und kein Eintrag im Rückgängig-Verlauf
  const track = (key: "wp" | "health", name: string, max: number, sup: { label: string; aria: string; act: string }, tipSup: string, tipAgg: string) => {
    const full = !canDamage(s[key], max);
    const hurt = (label: string, aria: string, text: string, kind: DamageKind) => <button class="btn small" type="button" aria-label={aria} disabled={full} title={full ? "Alle Kästchen sind schwer beschädigt" : undefined}
      onClick={() => step(text, () => { s[key] = damage(s[key], max, kind).track; })}>{label}</button>;
    const cure = (label: string, aria: string, text: string, kind: DamageKind, tip: string) => { const can = canHeal(s[key], max, kind); return <button class="btn small" type="button" aria-label={aria} disabled={!can} title={can ? tip : "Nichts zu heilen"}
      onClick={() => step(text, () => { s[key] = (kind === "agg" ? healAgg : heal)(s[key], max); })}>{label}</button>; };
    // Kästchen wie in der Übersicht: oberflächlich = Querstrich, schwer = gefüllt mit Kreuz (V5 Grundregelwerk S. 123-130)
    return <div class="quick-group"><span class="eyebrow">{name}</span><Boxes n={max} cls={i => (s[key][i] | 0) ? "s" + (s[key][i] | 0) : ""} role="img" data-quick-boxes={name} aria-label={name + ": " + trackText(s[key], max)} />
      {hurt(sup.label, sup.aria, sup.act, "sup")}{hurt("schwer", name + " schwerer Schaden", name + " schwer", "agg")}
      {cure("heilen", name + " 1 oberflächlich heilen", name + " geheilt", "sup", tipSup)}{cure("schwer heilen", name + " 1 schweren Schaden heilen", name + " schwer geheilt", "agg", tipAgg)}</div>;
  };
  const wm = wpMax(s), hm = hpMax(s), wpFull = !canDamage(s.wp, wm), hpFull = !canDamage(s.health, hm), h = clampHunger(s.hunger);
  return <div class="panel quickbar no-print" data-quickbar="1">
    <div class="row" style="align-items:center;justify-content:space-between"><h4 style="margin:0">Schnellleiste</h4><span class="sr-only" data-quick-state="1">{summary(s, hm, wm)}</span></div>
    <div class="quick-groups">
      <div class="quick-group"><span class="eyebrow">Hunger</span><Boxes n={5} cls={i => i < h ? "hunger" : ""} role="img" data-quick-boxes="Hunger" aria-label={"Hunger: " + h} />{hunger(-1)}{hunger(1)}
        <button class="btn small primary" type="button" aria-label="Rouse Check würfeln und Hunger eintragen" onClick={doRouse}>Rouse</button></div>
      {track("wp", "Willpower", wm, { label: "ausgeben", aria: "Willpower ausgeben (oberflächlich)", act: "Willpower ausgegeben" }, "Ein oberflächliches Kästchen heilen", "Ein schweres Kästchen heilen (V5: am Sitzungsende für das Verfolgen der Ambition)")}
      {track("health", "Health", hm, { label: "oberfl.", aria: "Health oberflächlicher Schaden", act: "Health oberflächlich" }, "Ein oberflächliches Kästchen heilen (Vampir: 1 Rouse Check)", "Ein schweres Kästchen heilen (Vampir: ein Level je Nacht nach 3 Rouse Checks, V5 Grundregelwerk S. 218)")}
    </div>
    <div class="row" style="align-items:center"><button class="btn small" type="button" data-quick-undo="1" disabled={!actions.last} onClick={undo}>{actions.last ? "Rückgängig: " + actions.last.label : "Rückgängig"}</button>
      <span class="muted" role="status" data-quick-msg="1" style="font-size:.86rem">{msg}</span></div>
    {wpFull || hpFull ? <p class="muted" role="status" data-quick-full="1" style="font-size:.84rem;margin:0">{(wpFull && hpFull ? "Willpower und Health" : wpFull ? "Willpower" : "Health") + ": alle Kästchen sind schwer beschädigt, weiterer Schaden ist nicht möglich."}</p> : null}
    <details class="quick-help" data-quick-help="1"><summary class="muted" style="font-size:.84rem;cursor:pointer">? Erklärung der Kästchen und des Heilens</summary>
      <p class="muted" style="font-size:.8rem;margin:6px 0 0">Kästchen: Querstrich = oberflächlicher Schaden, gefüllt mit Kreuz = schwerer Schaden. Ein Tipp = ein Kästchen. Oberflächlichen Schaden halbierst du vorher selbst. Voller Tracker: oberflächlich wird schwer. „Heilen“ nimmt ein oberflächliches Kästchen weg, „schwer heilen“ ein schweres (Vampire: ein Level je Nacht nach 3 Rouse Checks, V5 Grundregelwerk S. 218; die Rouse Checks würfelst du selbst).</p></details>
  </div>;
}
