// Kiel by Night · Schnellleiste am Charakterbogen: Hunger, Rouse Check, Willpower und Health mit einem Tipp.
// Reine Funktionen ohne DOM (tests/quick_test.mjs). Regeln: V5 Grundregelwerk S. 211 (Rouse Check, Hunger 5),
// S. 123 bis 130 (Schaden auf dem Tracker: oberflächlich füllt ein leeres Kästchen, bei vollem Tracker wird ein oberflächliches schwer).

// Tracker: Liste aus 0 (leer), 1 (oberflächlich), 2 (schwer), Länge len. Rückgabe sortiert wie auf dem Papierbogen: schwer, oberflächlich, leer.
export function counts(track, len) {
  const t = (Array.isArray(track) ? track : []).slice(0, len);
  let agg = 0, sup = 0; for (const v of t) { if ((v | 0) === 2) agg++; else if ((v | 0) === 1) sup++; }
  return { agg, sup, len };
}
function build({ agg, sup, len }) { return Array.from({ length: len }, (_, i) => i < agg ? 2 : i < agg + sup ? 1 : 0); }

// Schaden eintragen. kind "sup" (oberflächlich) oder "agg" (schwer). Ein voller Tracker wandelt Oberflächliches in Schweres.
// Halbieren von oberflächlichem Schaden (V5) macht die Person selbst: ein Tipp = ein Kästchen.
export function damage(track, len, kind) {
  const c = counts(track, len);
  if (len <= 0) return { track: [], full: true };
  const empty = len - c.agg - c.sup;
  if (kind === "agg") { if (empty > 0) c.agg++; else if (c.sup > 0) { c.sup--; c.agg++; } }
  else { if (empty > 0) c.sup++; else if (c.sup > 0) { c.sup--; c.agg++; } }
  return { track: build(c), full: c.agg >= len };
}

// Weiterer Schaden möglich? Nein, sobald jedes Kästchen schwer ist (Tod bzw. Torpor, V5 Grundregelwerk S. 223).
export function canDamage(track, len) { return len > 0 && counts(track, len).agg < len; }

// Ein oberflächliches Kästchen heilen (Willpower und Health heilen). Schweres bleibt.
export function heal(track, len) {
  const c = counts(track, len); if (c.sup > 0) c.sup--;
  return build(c);
}

// Ein schweres Kästchen heilen (V5: ein Level Aggravated je Nacht, bei Vampiren nach 3 Rouse Checks, Health; Willpower: 1 Punkt für das Verfolgen der Ambition). Das Kästchen wird frei.
export function healAgg(track, len) {
  const c = counts(track, len); if (c.agg > 0) c.agg--;
  return build(c);
}
export const canHeal = (track, len, kind) => { const c = counts(track, len); return kind === "agg" ? c.agg > 0 : c.sup > 0; };

export const clampHunger = n => Math.max(0, Math.min(5, Math.floor(Number(n)) || 0));

// Rouse Check: 6+ = Hunger bleibt, sonst +1. Bei Hunger 5 kein freiwilliger Rouse (blocked), Hunger steigt nie über 5.
export function rouse(hunger, die) {
  const h0 = clampHunger(hunger);
  if (h0 >= 5) return { blocked: true, ok: false, hunger: 5 };
  const ok = die >= 6;
  return { blocked: false, ok, hunger: ok ? h0 : h0 + 1 };
}

// Rückgängig: nur die Felder, die die Leiste ändert
export const snapshot = s => ({ hunger: s.hunger, health: (s.health || []).slice(), wp: (s.wp || []).slice() });
export function restore(s, snap) { s.hunger = snap.hunger; s.health = snap.health.slice(); s.wp = snap.wp.slice(); }

// Zustand kurz als Text, z. B. "Willpower 3/5 · Health 6/7 · Hunger 2"
export function summary(s, hmax, wmax) {
  const h = counts(s.health, hmax), w = counts(s.wp, wmax);
  return "Hunger " + clampHunger(s.hunger) + " · Willpower " + (wmax - w.agg - w.sup) + "/" + wmax + " · Health " + (hmax - h.agg - h.sup) + "/" + hmax;
}
