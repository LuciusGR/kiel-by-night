// Kiel by Night · Gemeinsame Typen: Charakterbogen, Creator, Karten, Datenbankzeilen
// Zeilentypen kommen aus db.types.ts (aus den Migrationen erzeugt). JSON-Spalten sind hier genauer beschrieben, als die Datenbank es kann.
import type { Database } from "./db.types.ts";

type Tables = Database["public"]["Tables"];
export type TableName = keyof Tables;
export type Row<T extends TableName> = Tables[T]["Row"];
export type Insert<T extends TableName> = Tables[T]["Insert"];
export type Update<T extends TableName> = Tables[T]["Update"];

// ---------- Charakterbogen (characters.sheet) ----------
export interface SkillVal { v: number; spec: string }
export interface Disc { name: string; lvl: number; powers?: string }
export type MeritKind = "Vorteil" | "Hintergrund" | "Nachteil";
export interface Merit { kind?: MeritKind | string; name: string; dots: number; note?: string }
export interface HistoryEntry { d: string; by: string | null; ch: string[] }                                 // Änderungsprotokoll (sheet_history.ts)
export interface XpEntry { d: string; t: string; n: number }                                          // n positiv: erhalten, negativ: ausgegeben
export interface Goal { t: string; kind: string; done: boolean; d?: string | null }                          // kind: Ambition | Desire | Ziel
export interface Portrait { id: string; path: string }                                                // ein Bild aus dem Bereich Dokumente
// Bezugslinie der XP-Abbuchung: Stand der letzten Buchung (xp_logic.ts)
export interface XpBase { attr: Record<string, number>; skills: Record<string, SkillVal>; disc: Record<string, { n: string; lvl: number }>; merits: Record<string, { n: string; dots: number }>; bp: number }
export interface Sheet {
  attr: Record<string, number>; skills: Record<string, SkillVal>;
  disc: Disc[]; merits: Merit[]; xplog: XpEntry[]; history: HistoryEntry[]; goals: Goal[]; portrait: Portrait | null;
  health: number[]; wp: number[];                                                                     // Kästchen: 0 leer, 1 oberflächlich, 2 schwer
  hunger: number; humanity: number; stains: number; bp: number; xpTotal: number; xpSpent: number;
  concept: string; ambition: string; desire: string; predator: string; sire: string; generation: string; resonance: string;
  touchstones: string; advantages: string; notes: string;
  xpBase?: XpBase; xpFree?: boolean;
}
export type SheetText = "concept" | "ambition" | "desire" | "predator" | "sire" | "generation" | "resonance" | "touchstones" | "advantages" | "notes";

// ---------- Creator (characters.creation) ----------
export interface Conviction { text: string; touchstone: string; note: string; path: boolean }
export interface Adv { kind: MeritKind; name: string; dots: number; note?: string; tb?: boolean }        // tb: Thin-Blood-Eintrag
export interface Creation {
  v: number; step: number;
  name: string; concept: string; mortalName: string; life: string; embrace: string;
  clan: string; otherClan: string; sire: string; sect: string; era: string; gen: string;
  attr: Record<string, number>; skillDist: string; skills: Record<string, SkillVal>;
  discNames: [string, string] | string[]; powers: Record<string, string[]>; powersText: Record<string, string>; ritual: string; ceremony: string; formula: string; thinDisc: string; baneVariant: boolean;
  predator: { id: string; spec: number; disc: string; alt: number; alt2: number; split: number[] };
  path: string; convictions: Conviction[]; ambition: string; desire: string; adv: Adv[]; notes: string;
}

// ---------- Karten ----------
export type Direction = "directed" | "mutual" | "undirected";
export interface MapNode {
  label: string; type: string; tags: string[]; description: string; sect?: string;
  alt?: string; cat?: string; dead?: boolean; pc?: boolean; raw?: unknown;
}
export interface MapEdge { from: string; to: string; label: string; description: string; direction: Direction; raw?: unknown }
export interface Graph { nodes: Map<string, MapNode>; edges: Map<string, MapEdge> }

// ---------- Regelseiten aus dem Brain (brain_cache.payload.rules) ----------
export interface RulePage { slug: string; titel: string; kategorie: string; quellen?: string[]; stand?: string; status?: string; text: string }
