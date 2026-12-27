// Kiel by Night · Schnellleiste am Charakterbogen: Hunger, Rouse Check, Willpower und Health mit einem Tipp.
// Reine Funktionen ohne DOM (tests/quick_test.mjs). Regeln: V5 Grundregelwerk S. 211 (Rouse Check, Hunger 5),
// S. 123 bis 130 (Schaden auf dem Tracker: oberflächlich füllt ein leeres Kästchen, bei vollem Tracker wird ein oberflächliches schwer).

type Track = number[] | null | undefined;
export type DamageKind = "sup" | "agg";
export interface Counts { agg: number; sup: number; len: number }
export interface Vitals { hunger: number; health: number[]; wp: number[] }

// Tracker: Liste aus 0 (leer), 1 (oberflächlich), 2 (schwer), Länge len. Rückgabe sortiert wie auf dem Papierbogen: schwer, oberflächlich, leer.
export function counts(track: Track, len: number): Counts {
  const t = (Array.isArray(track) ? track : []).slice(0, len);
  let agg = 0, sup = 0; for (const v of t) { if ((v | 0) === 2) agg++; else if ((v | 0) === 1) sup++; }
  return { agg, sup, len };
}
function build({ agg, sup, len }: Counts): number[] { return Array.from({ length: len }, (_, i) => i < agg ? 2 : i < agg + sup ? 1 : 0); }

// Schaden eintragen. kind "sup" (oberflächlich) oder "agg" (schwer). Ein voller Tracker wandelt Oberflächliches in Schweres.
// Halbieren von oberflächlichem Schaden (V5) macht die Person selbst: ein Tipp = ein Kästchen.
export function damage(track: Track, len: number, kind: DamageKind): { track: number[]; full: boolean } {
  const c = counts(track, len);
  if (len <= 0) return { track: [], full: true };
  const empty = len - c.agg - c.sup;
  if (kind === "agg") { if (empty > 0) c.agg++; else if (c.sup > 0) { c.sup--; c.agg++; } }
  else { if (empty > 0) c.sup++; else if (c.sup > 0) { c.sup--; c.agg++; } }
  return { track: build(c), full: c.agg >= len };
}

// Weiterer Schaden möglich? Nein, sobald jedes Kästchen schwer ist (Tod bzw. Torpor, V5 Grundregelwerk S. 223).
export function canDamage(track: Track, len: number): boolean { return len > 0 && counts(track, len).agg < len; }

// Ein oberflächliches Kästchen heilen (Willpower und Health heilen). Schweres bleibt.
export function heal(track: Track, len: number): number[] {
  const c = counts(track, len); if (c.sup > 0) c.sup--;
  return build(c);
}

// Ein schweres Kästchen heilen (V5: ein Level Aggravated je Nacht, bei Vampiren nach 3 Rouse Checks, Health; Willpower: 1 Punkt für das Verfolgen der Ambition). Das Kästchen wird frei.
export function healAgg(track: Track, len: number): number[] {
  const c = counts(track, len); if (c.agg > 0) c.agg--;
  return build(c);
}
export const canHeal = (track: Track, len: number, kind?: DamageKind): boolean => { const c = counts(track, len); return kind === "agg" ? c.agg > 0 : c.sup > 0; };

export const clampHunger = (n: number | string | null | undefined): number => Math.max(0, Math.min(5, Math.floor(Number(n)) || 0));

// Rouse Check: 6+ = Hunger bleibt, sonst +1. Bei Hunger 5 kein freiwilliger Rouse (blocked), Hunger steigt nie über 5.
export function rouse(hunger: number, die: number): { blocked: boolean; ok: boolean; hunger: number } {
  const h0 = clampHunger(hunger);
  if (h0 >= 5) return { blocked: true, ok: false, hunger: 5 };
  const ok = die >= 6;
  return { blocked: false, ok, hunger: ok ? h0 : h0 + 1 };
}

// Blood Surge: Bonus auf den nächsten Wurf nach einem Rouse Check. Die Höhe steht nur hier.
// true = Regelwert je Blood Potency (V5 Corebook S. 216: BP 1-2 +1, 3-4 +2, 5-6 +3, 7-8 +4, 9-10 +5; BP 0 keiner; Roland: Corebook gilt); false = pauschal +1.
export const SURGE_NACH_BLOOD_POTENCY = true;
export function surgeBonus(bp: number): number {
  if (!SURGE_NACH_BLOOD_POTENCY) return 1;
  const b = Math.max(0, Math.min(10, Math.floor(Number(bp)) || 0));
  return b === 0 ? 0 : Math.ceil(b / 2);
}

// Rückgängig: nur die Felder, die die Leiste ändert
export const snapshot = (s: Vitals): Vitals => ({ hunger: s.hunger, health: (s.health || []).slice(), wp: (s.wp || []).slice() });
export function restore(s: Vitals, snap: Vitals): void { s.hunger = snap.hunger; s.health = snap.health.slice(); s.wp = snap.wp.slice(); }

// Zustand kurz als Text, z. B. "Willpower 3/5 · Health 6/7 · Hunger 2"
export function summary(s: Vitals, hmax: number, wmax: number): string {
  const h = counts(s.health, hmax), w = counts(s.wp, wmax);
  return "Hunger " + clampHunger(s.hunger) + " · Willpower " + (wmax - w.agg - w.sup) + "/" + wmax + " · Health " + (hmax - h.agg - h.sup) + "/" + hmax;
}

// V5: Die Fortitude-Kraft Resilience addiert die Fortitude-Punkte zur Health-Leiste (Health = Stamina + 3 + Fortitude)
export const resilienceBonus = (s: { disc?: { name: string; lvl: number; powers?: string }[] }): number => {
  const f = (s.disc || []).find(d => String(d.name || "").trim().toLowerCase() === "fortitude");
  return f && /resilience/i.test(f.powers || "") ? Math.max(0, Number(f.lvl) || 0) : 0;
};
