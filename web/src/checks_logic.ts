// Kiel by Night · Frenzy-Widerstand und Remorse am Charakterbogen. Reine Funktionen ohne DOM (tests/checks_test.mjs).
// Regeln: V5 Grundregelwerk S. 219 bis 220 (Frenzy), S. 240 bis 241 (Remorse, Humanity). Beide Würfe laufen ohne Hunger-Würfel.
import { counts } from "./quick_logic.ts";

export interface Trigger { name: string; diff: number }
export interface FrenzyKind { id: "fury" | "hunger" | "terror"; name: string; triggers: Trigger[] }

// Auslöser mit Schwierigkeit (V5 S. 220). „Eigene Schwierigkeit“ setzt der Storyteller selbst.
export const FRENZY_KINDS: FrenzyKind[] = [
  { id: "fury", name: "Wutraserei", triggers: [
    { name: "Freund getötet", diff: 2 }, { name: "Liebhaber oder Touchstone verletzt", diff: 3 }, { name: "Liebhaber oder Touchstone getötet", diff: 4 },
    { name: "Körperliche Provokation oder Belästigung", diff: 2 }, { name: "Von einem „Unterlegenen“ beleidigt", diff: 2 }, { name: "Öffentliche Demütigung", diff: 2 }] },
  { id: "hunger", name: "Hungerraserei", triggers: [
    { name: "Offene Wunde oder überwältigender Blutgeruch (Hunger 4+)", diff: 2 }, { name: "Blut schmecken (Hunger 4+)", diff: 3 }, { name: "Rouse Check misslingt bei Hunger 5", diff: 4 }] },
  { id: "terror", name: "Angstraserei (Rötschreck)", triggers: [
    { name: "Lagerfeuer", diff: 2 }, { name: "Im brennenden Gebäude", diff: 3 }, { name: "Selbst brennen", diff: 2 },
    { name: "Verdecktes Sonnenlicht (Fenster u. ä.)", diff: 3 }, { name: "Direktem Sonnenlicht voll ausgesetzt", diff: 4 }] },
];

// Aktuelle Willenskraft: Maximum minus alle beschädigten Kästchen
export const wpCurrent = (wp: number[] | null | undefined, max: number): number => { const c = counts(wp, max); return Math.max(0, max - c.agg - c.sup); };

// Frenzy-Widerstand: aktuelle Willenskraft + Humanity / 3 (abgerundet), mindestens ein Würfel
export const frenzyBonus = (humanity: number): number => Math.floor(Math.max(0, Math.min(10, Math.floor(humanity) || 0)) / 3);
export const frenzyPool = (wpNow: number, humanity: number): number => Math.max(1, Math.max(0, Math.floor(wpNow) || 0) + frenzyBonus(humanity));

// Ausgang: ok = widerstanden (Erfolge ≥ Schwierigkeit), critical = ohne Rundenverlust
export function frenzyOutcome(successes: number, critical: boolean, difficulty: number): { win: boolean; text: string } {
  const win = successes >= Math.max(1, difficulty);
  if (!win) return { win, text: "Raserei: Das Biest übernimmt. Der Storyteller führt oder du spielst sie aus („Ride the Wave“)." };
  return { win, text: critical ? "Widerstanden, ohne eine Runde zu verlieren." : "Widerstanden. Das Unterdrücken kostet eine Runde." };
}

// Remorse (am Sitzungsende, wenn Stains da sind): so viele Würfel wie freie, unmarkierte Kästchen, mindestens 1
export const remorseDice = (humanity: number, stains: number): number => Math.max(1, 10 - Math.max(0, humanity | 0) - Math.max(0, stains | 0));

// Folgen: mindestens ein Erfolg = Humanity bleibt; sonst Humanity −1. Stains sind danach in jedem Fall weg.
export function applyRemorse(humanity: number, success: boolean): { humanity: number; stains: number } {
  return { humanity: success ? humanity : Math.max(0, humanity - 1), stains: 0 };
}
