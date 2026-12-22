// Kiel by Night · XP-Abbuchung am Charakterbogen (reine Funktionen, tests/xp_test.mjs)
// Regeln: V5 Grundregelwerk S. 130 und S. 151 (Kostentabelle), Players Guide S. 65, Forbidden Religions S. 85 (Vorteile).
// Das Brain hält sie in wiki/regeln/erfahrung-und-verbesserung.md und xp-und-neue-vorteile.md.
//
// Modell: Der Bogen trägt eine Bezugslinie `xpBase` (Stand der letzten Buchung). Alles, was über der Linie liegt, ist eine offene
// Buchung. Sie kostet XP und wird erst mit "Übernehmen" von "XP ausgegeben" abgezogen. Unter die Linie senken geht nicht
// (V5 kennt keine Rückerstattung). `xpFree: true` am Bogen schaltet das alles ab (ST-Schalter, freie Bearbeitung).
import { CLANS } from "./rules_v5.ts";
import type { Sheet, XpBase } from "./types.ts";

// Bögen kommen auch unvollständig aus der Datenbank (ältere Stände); XP-Felder dürfen dort Text sein
type AnySheet = Partial<Sheet>;
export interface Booking { items: { label: string; cost: number }[]; total: number; problems: string[] }

const n = (x: unknown) => Number(x) || 0;
const key = (s: unknown) => String(s || "").trim().toLowerCase();

export const COST = { attr: 5, skill: 3, spec: 3, clan: 5, other: 7, caitiff: 6, alchemy: 5, merit: 3, bp: 10 };

// Bezugslinie aus dem Bogen. Nachteile (Flaws) kosten und erstatten nichts und stehen deshalb nicht darin.
export function baseOf(s: AnySheet): XpBase {
  const b: XpBase = { attr: {}, skills: {}, disc: {}, merits: {}, bp: n(s.bp) };
  for (const [k, v] of Object.entries(s.attr || {})) b.attr[k] = n(v);
  for (const [k, v] of Object.entries(s.skills || {})) b.skills[k] = { v: n(v && v.v), spec: String((v && v.spec) || "").trim() };
  for (const d of s.disc || []) { const k = key(d.name); if (k) b.disc[k] = { n: String(d.name).trim(), lvl: Math.max(n(d.lvl), b.disc[k] ? b.disc[k].lvl : 0) }; }
  for (const m of s.merits || []) { const k = key(m.name); if (k && m.kind !== "Nachteil") b.merits[k] = { n: String(m.name).trim(), dots: Math.max(n(m.dots), b.merits[k] ? b.merits[k].dots : 0) }; }
  return b;
}
export const hasBase = (s: AnySheet | null | undefined): boolean => !!(s && s.xpBase && s.xpBase.attr);

// XP je neue Stufe einer Disziplin (Grundregelwerk S. 151, Players Guide S. 65, S. 124)
export function discMult(clan: string | null | undefined, name: string): number {
  const c = String(clan || "").trim(), k = key(name);
  if (c === "Caitiff") return COST.caitiff;
  if (c === "Thin-Blood" && /alchem/.test(k)) return COST.alchemy;
  const info = CLANS[c];
  if (info && info.discs.some(d => key(d) === k)) return COST.clan;
  return COST.other;
}
const sum = (from: number, to: number, mult: number) => { let t = 0; for (let l = from + 1; l <= to; l++) t += l * mult; return t; };

// Offene Buchung: { items: [{ label, cost }], total, problems: [Text] }. problems = Werte unter der Bezugslinie (nicht erlaubt).
export function pending(s: AnySheet, clan: string | null | undefined, base?: XpBase): Booking {
  base = base || s.xpBase;
  const items: Booking["items"] = [], problems: string[] = [];
  if (!base || !base.attr) return { items, total: 0, problems };
  const add = (label: string, cost: number) => items.push({ label, cost });
  for (const [k, v] of Object.entries(s.attr || {})) {
    const b = n((base.attr || {})[k]), c = n(v);
    if (c > b) add(k + " " + b + " → " + c, sum(b, c, COST.attr)); else if (c < b) problems.push(k + " " + b + " → " + c);
  }
  for (const [k, v] of Object.entries(s.skills || {})) {
    const bs = (base.skills || {})[k] || { v: 0, spec: "" }, c = n(v && v.v), spec = String((v && v.spec) || "").trim();
    if (c > n(bs.v)) add(k + " " + n(bs.v) + " → " + c, sum(n(bs.v), c, COST.skill)); else if (c < n(bs.v)) problems.push(k + " " + n(bs.v) + " → " + c);
    if (spec && !bs.spec) add(k + ": Spezialisierung „" + spec + "“", COST.spec);
    else if (!spec && bs.spec) problems.push(k + ": Spezialisierung entfernt");
  }
  const cur = baseOf(s);
  for (const [k, d] of Object.entries(cur.disc)) {
    const b = n((base.disc || {})[k]?.lvl);
    if (d.lvl > b) { const m = discMult(clan, d.n); add(d.n + " " + b + " → " + d.lvl + " (je Stufe ×" + m + ")", sum(b, d.lvl, m)); }
  }
  for (const [k, b] of Object.entries(base.disc || {})) if (n(cur.disc[k]?.lvl) < n(b.lvl)) problems.push(b.n + " " + n(b.lvl) + " → " + n(cur.disc[k]?.lvl));
  for (const [k, m] of Object.entries(cur.merits)) {
    const b = n((base.merits || {})[k]?.dots);
    if (m.dots > b) add(m.n + " " + b + " → " + m.dots + " (3 je Punkt)", (m.dots - b) * COST.merit);
  }
  for (const [k, b] of Object.entries(base.merits || {})) if (n(cur.merits[k]?.dots) < n(b.dots)) problems.push(b.n + " " + n(b.dots) + " → " + n(cur.merits[k]?.dots));
  if (cur.bp > n(base.bp)) add("Blood Potency " + n(base.bp) + " → " + cur.bp, sum(n(base.bp), cur.bp, COST.bp));
  else if (cur.bp < n(base.bp)) problems.push("Blood Potency " + n(base.bp) + " → " + cur.bp);
  return { items, total: items.reduce((a, x) => a + x.cost, 0), problems };
}

export const xpFree = (s: AnySheet): number => n(s.xpTotal) - n(s.xpSpent);
// Darf die Buchung übernommen werden? Nie ins Negative, nie mit Werten unter der Linie.
export function canBook(s: AnySheet, p: Booking): boolean { return p.problems.length === 0 && p.total <= xpFree(s); }

// Buchung übernehmen: zieht die Summe von "XP frei" ab (XP ausgegeben steigt), schreibt den Verlauf und setzt die Linie neu.
export function book(s: Sheet, p: Booking, now = new Date().toISOString().slice(0, 10)): boolean {
  if (!canBook(s, p)) return false;
  if (p.total > 0) { s.xpSpent = n(s.xpSpent) + p.total; s.xplog.push({ d: now, t: "Steigerung: " + p.items.map(x => x.label.replace(/ \(je Stufe.*\)| \(3 je Punkt\)/, "")).join(", ").slice(0, 300), n: -p.total }); }
  s.xpBase = baseOf(s);
  return true;
}

// Alles über der Linie verwerfen: Werte zurück auf den Stand der Linie
export function revert(s: Sheet, base?: XpBase): void {
  base = base || s.xpBase;
  if (!base || !base.attr) return;
  for (const [k, v] of Object.entries(base.attr)) s.attr[k] = v;
  for (const [k, v] of Object.entries(base.skills)) s.skills[k] = { ...(s.skills[k] || {}), v: v.v, spec: v.spec };
  const back = <E extends { name: string; kind?: string }, B extends { n: string }>(list: E[], bmap: Record<string, B>, reset: (e: E, b: B) => E, create: (b: B) => E): E[] => {
    const out: E[] = [];
    for (const e of list) { const k = key(e.name); if (!k || e.kind === "Nachteil") { out.push(e); continue; } if (bmap[k]) out.push(reset(e, bmap[k])); }   // Neue Einträge fallen weg
    for (const [k, b] of Object.entries(bmap)) if (!list.some(e => key(e.name) === k && e.kind !== "Nachteil")) out.push(create(b));
    return out;
  };
  s.disc = back(s.disc || [], base.disc, (e, b) => ({ ...e, lvl: n(b.lvl) }), b => ({ name: b.n, lvl: n(b.lvl), powers: "" }));
  s.merits = back(s.merits || [], base.merits, (e, b) => ({ ...e, dots: n(b.dots) }), b => ({ name: b.n, dots: n(b.dots), kind: "Vorteil" }));
  s.bp = n(base.bp);
}

// Vorab-Prüfung für einen Klick: würde die Änderung den Rahmen sprengen? Gibt einen Hinweistext zurück oder "".
export function blockReason(s: AnySheet, clan: string | null | undefined): string {
  if (!hasBase(s)) return "";
  const p = pending(s, clan);
  if (p.problems.length) return "Senken unter den gebuchten Stand ist nicht möglich (V5 erstattet keine XP): " + p.problems[0] + ".";
  if (p.total > xpFree(s)) return "Nicht genug XP: offene Buchung " + p.total + ", frei " + xpFree(s) + ".";
  return "";
}
