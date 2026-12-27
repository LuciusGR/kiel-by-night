// Kiel by Night · Charakterbogen: Aufbau (Attribute, Fertigkeiten), Vorbelegung und wer ihn ändern darf
import { S, sb } from "./core.ts";
import type { Character } from "./core.ts";
import { resilienceBonus } from "./quick_logic.ts";
import type { Merit, Sheet, SheetText } from "./types.ts";

export const ATTR: [string, string[]][] = [["Körperlich", ["Strength", "Dexterity", "Stamina"]], ["Sozial", ["Charisma", "Manipulation", "Composure"]], ["Geistig", ["Intelligence", "Wits", "Resolve"]]];
export const SKILLS: [string, string[]][] = [["Körperlich", ["Athletics", "Brawl", "Craft", "Drive", "Firearms", "Larceny", "Melee", "Stealth", "Survival"]],
  ["Sozial", ["Animal Ken", "Etiquette", "Insight", "Intimidation", "Leadership", "Performance", "Persuasion", "Streetwise", "Subterfuge"]],
  ["Geistig", ["Academics", "Awareness", "Finance", "Investigation", "Medicine", "Occult", "Politics", "Science", "Technology"]]];
// Clans des Grundregelwerks und der Ergänzungen, als Vorschlag (freie Eingabe bleibt möglich)
export const CLANS = ["Banu Haqim", "Brujah", "Gangrel", "Hecata", "Lasombra", "Malkavian", "Ministry", "Nosferatu", "Ravnos", "Salubri", "Toreador", "Tremere", "Tzimisce", "Ventrue", "Caitiff", "Thin-Blood"];

const TEXTS: SheetText[] = ["concept", "ambition", "desire", "predator", "sire", "generation", "resonance", "touchstones", "advantages", "notes"];
const NUMBERS = ["hunger", "humanity", "stains", "bp", "xpTotal", "xpSpent"] as const;
const list = <T>(v: T[] | undefined): T[] => Array.isArray(v) ? v : [];

// Gespeicherten Bogen (JSON, auch ältere Stände) kopieren und fehlende Felder auffüllen
export function normSheet(raw: unknown): Sheet {
  const s = JSON.parse(JSON.stringify(raw || {})) as Sheet & Record<string, unknown>;
  s.attr = s.attr || {}; for (const [, l] of ATTR) for (const a of l) if (s.attr[a] == null) s.attr[a] = 1;
  s.skills = s.skills || {}; for (const [, l] of SKILLS) for (const k of l) if (!s.skills[k]) s.skills[k] = { v: 0, spec: "" };
  s.disc = list(s.disc); s.merits = list<Merit>(s.merits); s.xplog = list(s.xplog); s.history = list(s.history); s.goals = list(s.goals);
  s.portrait = s.portrait && s.portrait.path ? s.portrait : null;
  s.health = list(s.health); s.wp = list(s.wp);
  const humMissing = s.humanity == null || (s.humanity as unknown) === "";
  for (const k of NUMBERS) s[k] = Number(s[k] || 0);
  if (humMissing) s.humanity = 7;
  for (const k of TEXTS) s[k] = s[k] || "";
  return s;
}
// Länge der Kästchenreihen: Health = Stamina + 3 (+ Fortitude-Punkte mit der Kraft Resilience), Willpower = Composure + Resolve
export const healthMax = (s: Sheet): number => (s.attr.Stamina || 1) + 3 + resilienceBonus(s);
export const willMax = (s: Sheet): number => (s.attr.Composure || 0) + (s.attr.Resolve || 0);

export const canEdit = (c: Pick<Character, "owner_id">): boolean => S.isST || (!!c.owner_id && c.owner_id === S.user.id);

// Signierte Adresse eines Bildes aus dem Bereich Dokumente (eine Stunde gültig), null wenn die Datei fehlt
export async function imageUrl(path: string): Promise<string | null> {
  try { const { data } = await sb.storage.from("documents").createSignedUrl(path, 3600); return data && /^https?:/.test(data.signedUrl || "") ? data.signedUrl : null; } catch (_) { return null; }
}
