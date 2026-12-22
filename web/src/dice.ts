// Kiel by Night · Würfeln nach V5 (Corebook: Würfelpool, Hunger-Würfel, kritische Erfolge, Messy Critical, Bestial Failure)
// Reine Funktionen ohne DOM, damit sie sich in Node testen lassen (tests/dice_test.mjs).

export type Rand = () => number;                                             // liefert einen Würfelwert (Tests geben eigene Werte vor)
export interface Roll { normal: number[]; hunger: number[] }
export interface Verdict { successes: number; critical: boolean; messy: boolean; bestial: boolean; difficulty?: number | null; win?: boolean | null; totalFailure?: boolean; margin?: number | null }

// Ein W10 (1 bis 10) aus dem Zufallsgenerator des Browsers, ohne Schieflage (Werte ab 250 werden verworfen)
export function d10(rand?: Rand): number {
  if (rand) return rand();
  const b = new Uint8Array(1);
  for (;;) { crypto.getRandomValues(b); if (b[0] < 250) return (b[0] % 10) + 1; }
}

// pool = Zahl aller Würfel, hunger = Hunger des Charakters. Hunger-Würfel ersetzen normale Würfel, nie mehr als der Pool.
export function rollPool(pool: number, hunger: number, rand?: Rand): Roll {
  pool = Math.max(1, Math.min(30, Math.floor(pool) || 1)); // ein Pool unter 1 würfelt immer noch einen Würfel
  const h = Math.max(0, Math.min(5, Math.floor(hunger) || 0, pool));
  return { normal: Array.from({ length: pool - h }, () => d10(rand)), hunger: Array.from({ length: h }, () => d10(rand)) };
}

// Auswertung: Erfolg ab 6, je Paar Zehnen zwei Zusatzerfolge. difficulty 0 = keine Schwierigkeit angegeben.
export function evaluate(roll: Roll, difficulty = 0) {
  const all = [...roll.normal, ...roll.hunger];
  const base = all.filter(v => v >= 6).length, tens = all.filter(v => v === 10).length, pairs = Math.floor(tens / 2);
  const successes = base + pairs * 2;
  const win = difficulty > 0 ? successes >= difficulty : successes > 0;
  const critical = pairs > 0 && win;
  return {
    successes, critical, win,
    margin: difficulty > 0 ? successes - difficulty : null,
    messy: critical && roll.hunger.includes(10),          // kritischer Erfolg mit einer Hunger-Zehn
    bestial: !win && roll.hunger.includes(1),             // Fehlschlag mit einer Hunger-Eins
    totalFailure: successes === 0,
  };
}

// Willenskraft: bis zu drei normale Würfel neu würfeln (nie Hunger-Würfel). Gewählt werden zuerst Fehlschläge.
export function rerollWillpower(roll: Roll, rand?: Rand): { roll: Roll; rerolled: number[] } {
  const idx = roll.normal.map((v, i) => [v, i]).filter(([v]) => v < 6).slice(0, 3).map(([, i]) => i);
  const normal = roll.normal.slice();
  for (const i of idx) normal[i] = d10(rand);
  return { roll: { normal, hunger: roll.hunger.slice() }, rerolled: idx };
}

// Ohne gesetzte Schwierigkeit gibt es kein „Erfolg“ oder „Fehlschlag“, nur die Zahl der Erfolge. Kritisch, Messy und Bestial
// beschreiben die Würfel selbst und bleiben. d: Schwierigkeit (Standard: die der Zeile aus dice_rolls, sonst 0).
export function isOpenResult(r: Verdict, d: number = r.difficulty || 0): boolean { return !(d > 0) && !r.bestial && !r.messy && !r.critical; }

// Urteil als Text, für Würfelbogen, gemeinsames Protokoll und Animation. r: Ergebnis von evaluate() oder eine Zeile aus dice_rolls.
export function verdictText(r: Verdict, d: number = r.difficulty || 0): string {
  if (isOpenResult(r, d)) return r.successes > 0 ? r.successes + (r.successes === 1 ? " Erfolg" : " Erfolge") : "Keine Erfolge";
  return r.bestial ? "Bestialischer Fehlschlag" : r.messy ? "Messy Critical" : r.critical ? "Kritischer Erfolg" : r.win ? "Erfolg" : (r.totalFailure || r.successes === 0) ? "Totaler Fehlschlag" : "Fehlschlag";
}
