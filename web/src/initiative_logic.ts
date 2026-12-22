// Kiel by Night · Initiative-Reihenfolge für Konflikte im Spielabend. Reine Funktionen ohne DOM (tests/initiative_test.mjs).
// Regeln: V5 Grundregelwerk S. 300 (Advanced Conflict, alternative Initiative; Angabe aus dem Brain, Seite `erweiterter-konflikt-koerperlich`, Status Entwurf):
// Wert = Composure + Awareness, kein Wurf, der Wert bleibt konstant. Höchster Wert zuerst. Gleichstand: SC vor SPC, dann Vampire vor Sterblichen,
// dann höhere Composure, dann Würfel (hier: ein beim Anlegen gewürfelter Wert `tie`). Wer passt, rückt ans Ende der Runde; spätere Passer stehen vor früheren Passern.
// Eintrag: { id, name, sc: Bool (Spielercharakter), vamp: Bool, comp, aw, tie, acted: Bool, pass: 0 | Nummer des Passens in dieser Runde }

export interface InitEntry { id: string; name: string; sc: boolean; vamp: boolean; comp: number; aw: number; tie: number; acted: boolean; pass: number }
export type InitInput = { id?: string; name: string; sc?: boolean; vamp?: boolean; comp: number | string; aw: number | string; tie?: number };

export const initValue = (e: Pick<InitEntry, "comp" | "aw">): number => (Number(e.comp) || 0) + (Number(e.aw) || 0);

export function order(list: InitEntry[]): InitEntry[] {
  return list.slice().sort((a, b) => {
    const pa = a.pass > 0, pb = b.pass > 0;
    if (pa !== pb) return pa ? 1 : -1;
    if (pa && pb) return b.pass - a.pass;
    return initValue(b) - initValue(a) || (b.sc ? 1 : 0) - (a.sc ? 1 : 0) || (b.vamp ? 1 : 0) - (a.vamp ? 1 : 0) || (Number(b.comp) || 0) - (Number(a.comp) || 0) || (b.tie || 0) - (a.tie || 0);
  });
}

// Wer ist dran: der erste in der Reihenfolge, der in dieser Runde noch nicht gehandelt hat. null, wenn die Runde durch ist.
export function active(list: InitEntry[]): string | null { const e = order(list).find(x => !x.acted); return e ? e.id : null; }

export function finish(list: InitEntry[], id: string): InitEntry[] { const e = list.find(x => x.id === id); if (e) e.acted = true; return list; }

// Passen: nur wer noch nicht gehandelt hat; die laufende Nummer bestimmt die Stellung unter den Passern.
export function pass(list: InitEntry[], id: string): InitEntry[] {
  const e = list.find(x => x.id === id); if (!e || e.acted) return list;
  e.pass = Math.max(0, ...list.map(x => x.pass | 0)) + 1; return list;
}

// Neue Runde: alle haben wieder nicht gehandelt, Passen gilt nicht mehr.
export function nextRound(list: InitEntry[]): InitEntry[] { for (const e of list) { e.acted = false; e.pass = 0; } return list; }

export function add(list: InitEntry[], { id, name, sc, vamp, comp, aw, tie }: InitInput): { error?: string; list?: InitEntry[] } {
  const n = String(name || "").trim(); if (!n) return { error: "Bitte einen Namen eintragen." };
  const c = Math.floor(Number(comp)), a = Math.floor(Number(aw));
  if (!(c >= 0 && c <= 10) || !(a >= 0 && a <= 10)) return { error: "Composure und Awareness 0 bis 10." };
  const key = id || "n:" + n.toLowerCase(); if (list.some(x => x.id === key)) return { error: "Steht schon in der Reihenfolge." };
  list.push({ id: key, name: n, sc: !!sc, vamp: !!vamp, comp: c, aw: a, tie: tie == null ? Math.random() : tie, acted: false, pass: 0 }); return { list };
}
