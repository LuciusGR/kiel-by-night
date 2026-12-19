// Kiel by Night · Änderungsprotokoll des Charakterbogens: was sich an steigerbaren Werten geändert hat, wer, wann.
// Reine Funktionen (tests/sheet_history_test.mjs). Hunger, Health, Willpower und Texte zählen nicht (ändern sich am Abend ständig).
// Das Protokoll liegt im Bogen selbst (sheet.history: Liste { d: ISO-Zeit, by: Konto-ID, ch: [Text] }), keine eigene Tabelle.

const NUM = [["humanity", "Humanity"], ["stains", "Stains"], ["bp", "Blood Potency"], ["xpTotal", "XP gesamt"], ["xpSpent", "XP ausgegeben"]];
const v = x => Number(x) || 0;

// Unterschiede zwischen zwei Bögen (nach normSheet) als lesbare Zeilen, z. B. "Dexterity 2 → 3", "Auspex neu (1)", "Vorteil Ressourcen entfernt"
export function sheetDiff(a, b) {
  a = a || {}; b = b || {};
  const out = [];
  const keys = (x, y) => [...new Set([...Object.keys(x || {}), ...Object.keys(y || {})])];
  for (const k of keys(a.attr, b.attr)) if (v((a.attr || {})[k]) !== v((b.attr || {})[k])) out.push(k + " " + v((a.attr || {})[k]) + " → " + v((b.attr || {})[k]));
  for (const k of keys(a.skills, b.skills)) {
    const x = (a.skills || {})[k] || {}, y = (b.skills || {})[k] || {};
    if (v(x.v) !== v(y.v)) out.push(k + " " + v(x.v) + " → " + v(y.v));
    if ((x.spec || "").trim() !== (y.spec || "").trim() && (y.spec || "").trim()) out.push(k + ": Spezialisierung „" + y.spec.trim() + "“");
  }
  const named = list => { const m = new Map(); for (const e of list || []) { const n = String(e.name || "").trim(); if (n) m.set(n.toLowerCase(), { n, lvl: v(e.lvl ?? e.dots), kind: e.kind }); } return m; };
  const diffNamed = (la, lb, label) => {
    const A = named(la), B = named(lb);
    for (const [k, y] of B) { const x = A.get(k); const L = label(y); if (!x) out.push(L + y.n + " neu (" + y.lvl + ")"); else if (x.lvl !== y.lvl) out.push(L + y.n + " " + x.lvl + " → " + y.lvl); }
    for (const [k, x] of A) if (!B.has(k)) out.push(label(x) + x.n + " entfernt");
  };
  diffNamed(a.disc, b.disc, () => "");
  diffNamed(a.merits, b.merits, e => (e.kind || "Vorteil") + " ");
  for (const [k, label] of NUM) if (v(a[k]) !== v(b[k])) out.push(label + " " + v(a[k]) + " → " + v(b[k]));
  return out;
}

// Neuen Eintrag anhängen. Gleiche Person binnen 15 Minuten: in den letzten Eintrag einfügen (ein Abend am Bogen = ein Eintrag).
// Zeilen zum selben Wert werden zusammengezogen ("Dexterity 2 → 3" und "Dexterity 3 → 4" ergibt "Dexterity 2 → 4"). Höchstens max Einträge.
export function addHistory(history, changes, by, now = new Date().toISOString(), max = 200) {
  const list = Array.isArray(history) ? history.map(e => ({ ...e, ch: (e.ch || []).slice() })) : [];
  if (!changes || !changes.length) return list;
  const last = list[list.length - 1];
  if (last && last.by === by && Date.parse(now) - Date.parse(last.d) < 15 * 60000) { last.ch = merge(last.ch, changes); last.d = now; if (!last.ch.length) list.pop(); }
  else list.push({ d: now, by, ch: changes.slice() });
  return list.slice(-max);
}
const ARROW = /^(.*) (-?\d+) → (-?\d+)$/;
function merge(old, add) {
  const out = old.slice();
  for (const c of add) {
    const m = ARROW.exec(c), i = m ? out.findIndex(o => { const n = ARROW.exec(o); return n && n[1] === m[1]; }) : -1;
    if (i < 0) { if (!out.includes(c)) out.push(c); continue; }
    const from = ARROW.exec(out[i])[2];
    if (from === m[3]) out.splice(i, 1); else out[i] = m[1] + " " + from + " → " + m[3];
  }
  return out;
}
