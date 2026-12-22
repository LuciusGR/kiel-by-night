// Kiel by Night · Charakter-Creator, Logik ohne Oberfläche (V5-Erschaffung nach Grundregelwerk)
// Der Creator speichert die Eingaben der Schritte (`creation`). Aus ihnen wird der Bogen (`sheet`) jedes Mal neu abgeleitet
// (buildSheet) und gegen die Regeln geprüft (validate). Beides sind reine Funktionen und lassen sich ohne Browser testen.
import {
  ERAS, ATTR_DIST, SKILL_DISTS, FREE_SPEC_SKILLS, DISCIPLINES, AMALGAM, CEREMONIES_L1, FORMULAE_L1, CLANS, CLAN_VARIANTS, CAITIFF, THIN, OTHER_CLAN,
  PREDATORS, ADVANTAGES, THIN_MERITS, THIN_FLAWS, PATHS, BUDGET,
} from "./rules_v5.ts";
import type { CatalogEntry, Era, Predator } from "./rules_v5.ts";
import type { Creation, Disc, Merit, Sheet } from "./types.ts";

export interface FinalDisc { name: string; lvl: number; alch?: boolean; thin?: boolean }
export interface Problem { step: number; level: "err" | "warn"; text: string }
export type StepState = "ok" | "warn" | "err";
export interface Budget { adv: number; advSpent: number; flaw: number; flawTaken: number }
export interface Validation { problems: Problem[]; steps: StepState[]; ok: boolean; budget: Budget }

export const STEPS = ["Konzept", "Clan & Alter", "Attribute", "Fertigkeiten", "Disziplinen", "Jagd", "Überzeugungen", "Vorteile", "Prüfen"];
export const ATTRS = ["Strength", "Dexterity", "Stamina", "Charisma", "Manipulation", "Composure", "Intelligence", "Wits", "Resolve"];
export const SKILL_LIST = ["Athletics", "Brawl", "Craft", "Drive", "Firearms", "Larceny", "Melee", "Stealth", "Survival",
  "Animal Ken", "Etiquette", "Insight", "Intimidation", "Leadership", "Performance", "Persuasion", "Streetwise", "Subterfuge",
  "Academics", "Awareness", "Finance", "Investigation", "Medicine", "Occult", "Politics", "Science", "Technology"];
export const DEFAULT_NAME = "Neuer Charakter";

export function defaultCreation(): Creation {
  const attr: Creation["attr"] = {}; for (const a of ATTRS) attr[a] = 1;
  const skills: Creation["skills"] = {}; for (const k of SKILL_LIST) skills[k] = { v: 0, spec: "" };
  return {
    v: 1, step: 0,
    name: "", concept: "", mortalName: "", life: "", embrace: "",
    clan: "", otherClan: "", sire: "", sect: "", era: "neonate", gen: "12",
    attr, skillDist: "balanced", skills,
    discNames: ["", ""], powers: {}, powersText: {}, ritual: "", ceremony: "", formula: "", thinDisc: "", baneVariant: false,
    predator: { id: "", spec: 0, disc: "", alt: 0, alt2: 0, split: [] },
    path: "", convictions: [{ text: "", touchstone: "", note: "", path: false }], ambition: "", desire: "",
    adv: [], notes: "",
  };
}
// Gespeicherte Eingaben auffüllen (ältere Stände, fehlende Felder)
export function normCreation(raw: unknown): Creation {
  const d = defaultCreation(), c: Partial<Creation> = raw && typeof raw === "object" ? JSON.parse(JSON.stringify(raw)) : {};
  const o: Creation = { ...d, ...c };
  o.attr = { ...d.attr, ...(c.attr || {}) };
  o.skills = {}; for (const k of SKILL_LIST) o.skills[k] = { ...d.skills[k], ...(c.skills || {})[k] };
  o.predator = { ...d.predator, ...(c.predator || {}) };
  o.discNames = Array.isArray(c.discNames) ? [c.discNames[0] || "", c.discNames[1] || ""] : ["", ""];
  o.powers = c.powers && typeof c.powers === "object" ? c.powers : {};
  o.powersText = c.powersText && typeof c.powersText === "object" ? c.powersText : {};
  o.convictions = Array.isArray(c.convictions) && c.convictions.length ? c.convictions.slice(0, 3).map(x => ({ ...d.convictions[0], ...x })) : d.convictions;
  o.adv = Array.isArray(c.adv) ? c.adv : [];
  return o;
}

// ---------- Hilfen ----------
export const isThin = (c: Creation): boolean => c.clan === THIN;
export const clanName = (c: Creation): string => c.clan === OTHER_CLAN ? (c.otherClan || "").trim() : c.clan;
export const eraOf = (c: Creation): Era => ERAS.find(e => e.id === c.era) || ERAS[1];
export const predOf = (c: Creation): Predator | null => PREDATORS.find(p => p.id === c.predator.id) || null;
export const bpOf = (c: Creation): number => { const g = eraOf(c).gens.find(x => x[0] === String(c.gen)); return g ? g[1] : 0; };
// Wählbare Generationen: Thin-Bloods nur 14 bis 16, alle anderen nur Generationen mit Blood Potency ab 1
export function gensFor(c: Creation): [string, number][] { const e = eraOf(c); return e.gens.filter(g => isThin(c) ? g[1] === 0 : g[1] > 0); }
// Disziplinen, aus denen gewählt werden darf
export function allowedDisciplines(c: Creation): string[] {
  if (isThin(c)) return [];
  if (c.clan === CAITIFF) return Object.keys(DISCIPLINES);
  if (CLANS[c.clan]) return CLANS[c.clan].discs;
  return [];
}
// Dots des Jäger-Typs: Disziplin, auf die der zusätzliche Punkt fällt
export function predatorDisc(c: Creation): string { const p = predOf(c); return p && c.predator.disc && p.discs.includes(c.predator.disc) ? c.predator.disc : ""; }
// Alle Predator-Punkte in Disziplinen: fester Punkt (Sabbat) und gewählter Punkt
export function predatorDiscs(c: Creation): string[] { const p = predOf(c); if (!p || isThin(c)) return []; const l: string[] = []; if (p.fixed) l.push(p.fixed); const d = predatorDisc(c); if (d) l.push(d); return l; }
export const ALCHEMY = "Thin-Blood Alchemy";
export const hasThinMerit = (c: Creation, name: string): boolean => c.adv.some(a => a.tb && a.name === name && a.kind !== "Nachteil");
// Endgültige Disziplin-Stufen: [{name, lvl, alch?, thin?}]
export function finalDisciplines(c: Creation): FinalDisc[] {
  const out: FinalDisc[] = [];
  if (!isThin(c)) {
    if (c.discNames[0]) out.push({ name: c.discNames[0], lvl: 2 });
    if (c.discNames[1] && c.discNames[1] !== c.discNames[0]) out.push({ name: c.discNames[1], lvl: 1 });
  } else { // Thin-Bloods: nur über Vorteile
    if (hasThinMerit(c, "Discipline Affinity") && c.thinDisc) out.push({ name: c.thinDisc, lvl: 1, thin: true });
    if (hasThinMerit(c, "Thin-blood Alchemist")) out.push({ name: ALCHEMY, lvl: 1, alch: true });
  }
  for (const pd of predatorDiscs(c)) { const x = out.find(d => d.name === pd); if (x) x.lvl += 1; else out.push({ name: pd, lvl: 1 }); }
  return out;
}
// Sperrgrund eines Katalogeintrags für diesen Charakter (leer = erlaubt)
export function advBlock(c: Creation, cat: CatalogEntry | null | undefined): string {
  if (!cat) return "";
  if (cat.only && clanName(c) !== cat.only) return "nur " + cat.only;
  if (cat.sabbat && c.sect !== "Sabbat") return "nur Sabbat";
  return "";
}
const powerAt = (c: Creation, name: string, lvl: number): string => (c.powers[name] || [])[lvl - 1] || "";
export const countDots = (obj: number[], vals: number[]): Record<number, number> => { const n: Record<number, number> = {}; for (const v of vals) n[v] = 0; for (const x of obj) if (x in n) n[x]++; return n; };

// Pflicht-Spezialisierungen: Fertigkeiten, die eine Gratis-Spezialisierung bekommen
export const requiredSpecs = (c: Creation): string[] => FREE_SPEC_SKILLS.filter(k => (c.skills[k]?.v ?? 0) > 0);

// Einträge des Jäger-Typs als Vorteile/Nachteile (ohne Punkte aus dem Budget)
export function predatorMerits(c: Creation): Merit[] {
  const p = predOf(c); if (!p) return [];
  const out: Merit[] = [], src = "Jäger-Typ " + p.name;
  for (const g of p.grants || []) out.push({ kind: g.kind, name: g.name, dots: g.dots, note: src });
  if (p.alts) for (const g of p.alts[Math.max(0, Math.min(p.alts.length - 1, c.predator.alt | 0))] || []) out.push({ kind: g.kind, name: g.name, dots: g.dots, note: src });
  if (p.alts2) for (const g of p.alts2[Math.max(0, Math.min(p.alts2.length - 1, c.predator.alt2 | 0))] || []) out.push({ kind: g.kind, name: g.name, dots: g.dots, note: src });
  (p.splits || []).forEach((s, i) => {
    const a = Math.max(0, Math.min(s.total, Number((c.predator.split || [])[i] ?? Math.ceil(s.total / 2)) | 0)), b = s.total - a;
    if (a) out.push({ kind: s.kind, name: s.parts[0], dots: a, note: src });
    if (b) out.push({ kind: s.kind, name: s.parts[1], dots: b, note: src });
  });
  return out;
}

// ---------- Sofortprüfung bei der Eingabe ----------
// Pfade der Erleuchtung (Path of Enlightenment) sehen vorerst nur Storyteller. Auf true setzen, sobald Sabbat-Charaktere gebaut werden.
export const PATH_FOR_PLAYERS = false;
export const pathVisible = (isST?: boolean): boolean => !!isST || PATH_FOR_PLAYERS;

const dotsTxt = (n: number) => "•".repeat(n);
// Zählt, wie oft ein Punktwert unter den Werten vorkommt (ohne den Eintrag `skip`)
const countOthers = (vals: number[], v: number) => vals.filter(x => x === v).length;
// Prüft, ob ein Attribut auf den neuen Wert gesetzt werden darf. Liefert "" (erlaubt) oder den Hinweis, warum nicht.
export function checkAttrChange(attr: Record<string, number>, name: string, v: number): string {
  if (v < 1 || v > 4) return "Attribute liegen zwischen 1 und 4 Punkten.";
  if (v === 1) return "";
  const dist = ATTR_DIST.find(d => d[0] === v); if (!dist) return "";
  const others = Object.entries(attr).filter(([k]) => k !== name).map(([, x]) => x), have = countOthers(others, v);
  if (have >= dist[1]) {
    const who = Object.entries(attr).filter(([k, x]) => k !== name && x === v).map(([k]) => k).join(", ");
    return "Nicht möglich: " + (dist[1] === 1 ? "Nur ein Attribut darf " : "Höchstens " + dist[1] + " Attribute dürfen ") + v + " Punkte haben (" + dotsTxt(v) + "), vergeben ist es schon an " + who + ". Senke dort zuerst einen Punkt.";
  }
  return "";
}
// Dasselbe für Fertigkeiten, abhängig von der gewählten Verteilung
export function checkSkillChange(c: Creation, name: string, v: number): string {
  if (v < 0 || v > 4) return "Fertigkeiten liegen zwischen 0 und 4 Punkten.";
  if (v === 0) return "";
  const sd = SKILL_DISTS.find(d => d.id === c.skillDist); if (!sd) return "Wähle zuerst eine Verteilung der Fertigkeiten.";
  const dist = sd.dist.find(d => d[0] === v);
  if (!dist) return "Nicht möglich: In der Verteilung „" + sd.label + "“ gibt es keine Fertigkeit mit " + v + " Punkten (" + sd.text + ")";
  const others = SKILL_LIST.filter(k => k !== name).map(k => c.skills[k].v | 0);
  if (countOthers(others, v) >= dist[1]) return "Nicht möglich: In der Verteilung „" + sd.label + "“ " + (dist[1] === 1 ? "darf nur eine Fertigkeit " : "dürfen höchstens " + dist[1] + " Fertigkeiten ") + v + " Punkte haben (" + dotsTxt(v) + "). Senke zuerst eine andere.";
  return "";
}
// Prüft, ob ein Vorteil, Hintergrund oder Nachteil das Budget sprengt. `e` = { kind, name, dots }
export function checkAdvAdd(raw: unknown, e: { kind: string; name: string; dots: number }): string {
  const c = normCreation(raw), b = validate(c).budget, d = e.dots | 0;
  if (e.kind === "Nachteil") { if (b.flawTaken + d > b.flaw) return "Nicht möglich: Nachteile haben höchstens " + b.flaw + " Punkte, mit „" + e.name + "“ wären es " + (b.flawTaken + d) + "."; }
  else if (b.advSpent + d > b.adv) return "Nicht möglich: Vorteile und Hintergründe haben höchstens " + b.adv + " Punkte, mit „" + e.name + "“ wären es " + (b.advSpent + d) + ".";
  return "";
}

// ---------- Bogen ableiten ----------
export function buildSheet(raw: unknown): { name: string; clan: string; sheet: Partial<Sheet> } {
  const c = normCreation(raw), era = eraOf(c), p = predOf(c), sheet: Partial<Sheet> & Pick<Sheet, "skills"> = { skills: {} };
  sheet.attr = { ...c.attr };
  for (const k of SKILL_LIST) sheet.skills[k] = { v: c.skills[k].v | 0, spec: c.skills[k].spec || "" };
  // Jäger-Typ: eine Spezialisierung; fehlt die Fertigkeit, gibt es dafür einen Punkt
  if (p && p.specs[c.predator.spec]) {
    const [sk, sp] = p.specs[c.predator.spec], s = sheet.skills[sk];
    if (s) { if (!s.v) s.v = 1; s.spec = s.spec ? s.spec + ", " + sp : sp; }
  }
  sheet.disc = finalDisciplines(c).map((d): Disc => {
    let powers: string;
    if (d.alch) powers = c.formula ? "Formula: " + c.formula : "";
    else if (c.clan === OTHER_CLAN) powers = (c.powersText[d.name] || "").trim();
    else { const l: string[] = []; for (let i = 1; i <= d.lvl; i++) l.push(powerAt(c, d.name, i)); powers = l.filter(Boolean).join(", "); }
    if (d.name === "Blood Sorcery" && c.ritual) powers += (powers ? "; " : "") + "Ritual: " + c.ritual;
    if (d.name === "Oblivion" && c.ceremony) powers += (powers ? "; " : "") + "Ceremony: " + c.ceremony;
    return { name: d.name, lvl: d.lvl, powers };
  });
  sheet.merits = [...predatorMerits(c), ...c.adv.map(a => ({ kind: a.kind, name: a.name, dots: a.dots | 0, note: a.note || "" }))];
  sheet.humanity = Math.max(0, Math.min(10, 7 + era.hum + (p ? p.hum : 0)));
  sheet.bp = bpOf(c) + (p ? p.bp : 0);
  sheet.hunger = 1;
  sheet.xpTotal = era.xp; sheet.xpSpent = 0;
  sheet.concept = c.concept.trim(); sheet.predator = p ? p.name : ""; sheet.sire = c.sire.trim();
  sheet.generation = c.gen + ". Generation"; sheet.ambition = c.ambition.trim(); sheet.desire = c.desire.trim();
  sheet.touchstones = c.convictions.filter(x => x.text.trim() || x.touchstone.trim())
    .map(x => (x.path ? "Path Conviction: " : "Conviction: ") + x.text.trim() + "\nTouchstone: " + x.touchstone.trim() + (x.note.trim() ? " (" + x.note.trim() + ")" : "")).join("\n\n");
  const notes: string[] = [];
  if (c.mortalName.trim()) notes.push("Name im Leben: " + c.mortalName.trim());
  if (c.sect) notes.push("Sekte: " + c.sect);
  if (c.sect === "Sabbat" && c.path) notes.push("Path of Enlightenment: " + c.path);
  if (c.baneVariant && CLAN_VARIANTS[clanName(c)]) notes.push("Bane-Variante (mit Zustimmung des Storytellers): " + CLAN_VARIANTS[clanName(c)]);
  if (c.life.trim()) notes.push("Menschliches Leben: " + c.life.trim());
  if (c.embrace.trim()) notes.push("Embrace: " + c.embrace.trim());
  if (c.notes.trim()) notes.push(c.notes.trim());
  sheet.notes = notes.join("\n\n");
  sheet.advantages = "";
  return { name: (c.name || "").trim() || DEFAULT_NAME, clan: clanName(c), sheet };
}

// ---------- Regelprüfung ----------
// Liefert { problems: [{ step, level: "err" | "warn", text }], steps: ["ok" | "warn" | "err" ...], ok }
export function validate(raw: unknown): Validation {
  const c = normCreation(raw), era = eraOf(c), p = predOf(c), thin = isThin(c), P: Problem[] = [];
  const err = (step: number, text: string) => P.push({ step, level: "err", text }), warn = (step: number, text: string) => P.push({ step, level: "warn", text });

  // 0 Konzept
  if (!c.name.trim() || c.name.trim() === DEFAULT_NAME) err(0, "Dem Charakter fehlt ein Name.");
  if (!c.concept.trim()) err(0, "Das Konzept fehlt (ein Satz, der den Charakter beschreibt).");

  // 1 Clan und Alter
  if (!c.clan) err(1, "Es ist noch kein Clan gewählt.");
  else if (c.clan === OTHER_CLAN && !c.otherClan.trim()) err(1, "Trage den Namen des Clans ein.");
  if (!gensFor(c).some(g => g[0] === String(c.gen))) err(1, thin ? "Thin-Bloods sind 14., 15. oder 16. Generation. Wähle die Altersstufe „Childe“." : "Die Generation passt nicht zur Altersstufe.");
  if (!c.sire.trim()) warn(1, "Kein Erzeuger (Sire) eingetragen. Der Storyteller kann einen NSC vorschlagen.");
  if (!c.sect) warn(1, "Keine Sekte gewählt.");

  // 2 Attribute
  const av = Object.values(c.attr);
  if (av.some(v => v < 1 || v > 4)) err(2, "Attribute liegen zwischen 1 und 4 Punkten.");
  const ac = countDots(av, ATTR_DIST.map(d => d[0]));
  for (const [pts, n] of ATTR_DIST) if (ac[pts] !== n) err(2, "Attribute: " + n + " × " + pts + " Punkte nötig, gewählt sind " + ac[pts] + ".");

  // 3 Fertigkeiten
  const sd = SKILL_DISTS.find(d => d.id === c.skillDist);
  if (!sd) err(3, "Es ist noch keine Verteilung der Fertigkeiten gewählt.");
  else {
    const sv = SKILL_LIST.map(k => c.skills[k].v | 0);
    if (sv.some(v => v < 0 || v > 4)) err(3, "Fertigkeiten liegen zwischen 0 und 4 Punkten.");
    const sc = countDots(sv, sd.dist.map(d => d[0]));
    for (const [pts, n] of sd.dist) if (sc[pts] !== n) err(3, "Fertigkeiten (" + sd.label + "): " + n + " × " + pts + " Punkte nötig, gewählt sind " + sc[pts] + ".");
    if (sv.some(v => ![0, ...sd.dist.map(d => d[0])].includes(v))) err(3, "Es gibt Fertigkeiten mit Punktwerten, die in dieser Verteilung nicht vorkommen.");
  }
  const reqSpecs = requiredSpecs(c);
  for (const k of reqSpecs) if (!c.skills[k].spec.trim()) err(3, "Gratis-Spezialisierung für " + k + " fehlt.");
  const withSpec = SKILL_LIST.filter(k => (c.skills[k].v | 0) > 0 && c.skills[k].spec.trim()).length;
  if (withSpec < reqSpecs.length + 1 && reqSpecs.every(k => c.skills[k].spec.trim())) err(3, "Eine weitere freie Spezialisierung auf einer beliebigen Fertigkeit fehlt.");

  // 4 Disziplinen
  if (!thin) {
    const [d1, d2] = c.discNames;
    const other = c.clan === OTHER_CLAN;
    if (!d1 || !d2) err(4, "Wähle zwei Disziplinen (zwei Punkte in der ersten, ein Punkt in der zweiten).");
    else if (d1 === d2) err(4, "Die beiden Disziplinen müssen verschieden sein.");
    else if (!other) {
      const ok = allowedDisciplines(c);
      for (const d of [d1, d2]) if (!ok.includes(d)) err(4, d + " gehört nicht zu den wählbaren Disziplinen deines Clans.");
    }
  }
  const fin = finalDisciplines(c);
  if (c.clan === OTHER_CLAN) { for (const d of fin) if (!d.alch && !(c.powersText[d.name] || "").trim()) err(d.thin ? 7 : 4, "Trage die Kräfte für " + d.name + " ein (eine je Punkt).") }
  else for (const d of fin) {
    if (d.alch) continue;
    for (let i = 1; i <= d.lvl; i++) {
      const pw = powerAt(c, d.name, i), list = (DISCIPLINES[d.name] || [])[i - 1] || [];
      const base = d.name === c.discNames[0] ? 2 : d.name === c.discNames[1] ? 1 : 0; // ab dieser Stufe kommt der Punkt aus dem Jäger-Typ
      const stp = d.thin ? 7 : i > base ? 5 : 4;
      if (!pw) err(stp, d.name + ": Kraft für Stufe " + i + " fehlt.");
      else if (!list.includes(pw)) err(stp, d.name + ": „" + pw + "“ ist keine Kraft der Stufe " + i + ".");
      else {
        const am = AMALGAM[d.name + "|" + pw];
        if (am) {
          const { amalgam, preAny } = am;
          if (amalgam && !fin.some(x => x.name === amalgam[0] && x.lvl >= amalgam[1])) err(stp, pw + " ist eine Amalgam-Kraft und braucht " + amalgam[0] + " " + amalgam[1] + " (Punkt in der zweiten Disziplin).");
          const have = (c.powers[d.name] || []).slice(0, d.lvl);
          for (const pre of am.pre || []) if (!have.includes(pre)) err(stp, pw + " setzt die Kraft „" + pre + "“ voraus.");
          if (preAny) { const o = fin.find(x => x.name === preAny[0]); if (!o || !(c.powers[o.name] || []).slice(0, o.lvl).some(q => preAny[1].includes(q))) err(stp, pw + " setzt eine dieser Kräfte voraus: " + preAny[1].join(" oder ") + " (" + preAny[0] + ")."); }
        }
      }
    }
  }
  if (fin.some(d => d.name === "Blood Sorcery") && !c.ritual.trim()) err(4, "Blood Sorcery bringt ein Ritual der Stufe 1 gratis. Wähle eines.");
  if (c.ceremony) {
    const cer = CEREMONIES_L1.find(x => x.name === c.ceremony), ob = fin.find(d => d.name === "Oblivion");
    if (!cer) err(4, "„" + c.ceremony + "“ ist keine Zeremonie der Stufe 1.");
    else if (!ob || !(c.powers.Oblivion || []).slice(0, ob.lvl).includes(cer.pre)) err(4, cer.name + " setzt die Oblivion-Kraft „" + cer.pre + "“ voraus.");
  } else {
    const ob = fin.find(d => d.name === "Oblivion");
    if (ob && (c.powers.Oblivion || []).slice(0, ob.lvl).some(q => CEREMONIES_L1.some(x => x.pre === q))) warn(4, "Mit deinen Oblivion-Kräften darfst du eine Zeremonie der Stufe 1 gratis wählen.");
  }
  if (thin && hasThinMerit(c, "Thin-blood Alchemist") && !FORMULAE_L1.includes(c.formula)) err(7, "Thin-blood Alchemist bringt eine Formel der Stufe 1 gratis. Wähle eine.");
  if (thin && hasThinMerit(c, "Discipline Affinity") && !(c.thinDisc && DISCIPLINES[c.thinDisc])) err(7, "Discipline Affinity bringt einen Punkt in einer Disziplin. Wähle die Disziplin und ihre Kraft.");

  // 5 Jäger-Typ
  if (thin && p) err(5, "Thin-Bloods wählen keinen Jäger-Typ. Entferne die Auswahl.");
  else if (!p) { if (!thin) err(5, "Der Jäger-Typ fehlt (er bestimmt, wie du jagst)."); }
  else {
    if ((p.noClan || []).includes(clanName(c))) err(5, p.name + " ist für " + clanName(c) + " gesperrt.");
    if (p.sabbat && c.sect !== "Sabbat") err(5, p.name + " gibt es nur für Sabbat-Charaktere (Sekte in Schritt 2).");
    if (p.maxBp != null && bpOf(c) > p.maxBp) err(5, p.name + " geht nicht ab Blood Potency 3.");
    if (!p.specs[c.predator.spec]) err(5, "Wähle die Spezialisierung des Jäger-Typs.");
    if (!predatorDisc(c)) err(5, "Wähle die Disziplin, die einen zusätzlichen Punkt bekommt.");
    else if (p.only && p.only[c.predator.disc] && !p.only[c.predator.disc].includes(clanName(c))) err(5, c.predator.disc + " darf mit diesem Jäger-Typ nur " + p.only[c.predator.disc].join(" oder ") + " wählen.");
    if (p.alts && !p.alts[c.predator.alt]) err(5, "Wähle eine der Möglichkeiten beim Jäger-Typ.");
    if (p.alts2 && !p.alts2[c.predator.alt2]) err(5, "Wähle eine der Möglichkeiten für den Haven-Nachteil.");
  }

  // 6 Überzeugungen
  const cv = c.convictions.filter(x => x.text.trim() || x.touchstone.trim());
  if (!cv.length) err(6, "Mindestens eine Überzeugung (Conviction) mit Touchstone nötig.");
  cv.forEach((x, i) => {
    if (!x.text.trim()) err(6, "Überzeugung " + (i + 1) + " hat keinen Text.");
    if (!x.touchstone.trim()) err(6, "Zu Überzeugung " + (i + 1) + " fehlt der Touchstone (ein lebender Mensch).");
  });
  if (c.path && c.sect !== "Sabbat") err(6, "Paths of Enlightenment gibt es nur in der Sabbat (Sekte in Schritt 2) oder mit Zustimmung des Storytellers.");
  if (c.path && !PATHS.includes(c.path)) err(6, "„" + c.path + "“ ist kein Path of Enlightenment.");
  if (c.path && !cv.some(x => x.path)) err(6, "Bei einem Path of Enlightenment muss mindestens eine Conviction zum Pfad gehören (Haken „Pfad-Conviction“).");
  if (!c.path && cv.some(x => x.path)) err(6, "Eine Pfad-Conviction braucht einen gewählten Path of Enlightenment.");
  if (!c.ambition.trim()) err(6, "Die Ambition fehlt (ein messbares langfristiges Ziel).");
  if (!c.desire.trim()) warn(6, "Noch kein Desire eingetragen (kurzfristiger Wunsch, wechselt von Session zu Session).");

  // 7 Vorteile und Nachteile
  const tb = c.adv.filter(a => a.tb), reg = c.adv.filter(a => !a.tb);
  const spend = reg.filter(a => a.kind !== "Nachteil").reduce((s, a) => s + (a.dots | 0), 0);
  const take = reg.filter(a => a.kind === "Nachteil").reduce((s, a) => s + (a.dots | 0), 0);
  const budA = BUDGET.advantages + era.adv, budF = BUDGET.flaws + era.flaw;
  if (spend > budA) err(7, "Vorteile und Hintergründe: " + spend + " Punkte ausgegeben, erlaubt sind " + budA + ".");
  else if (spend < budA) warn(7, "Noch " + (budA - spend) + " Punkte für Vorteile und Hintergründe übrig.");
  if (take > budF) err(7, "Nachteile: " + take + " Punkte genommen, vorgesehen sind " + budF + ".");
  else if (take < budF) warn(7, "Noch " + (budF - take) + " Punkte Nachteile vorgesehen.");
  for (const a of reg) {
    if (!a.name.trim()) { err(7, "Ein Eintrag hat keinen Namen."); continue; }
    const cat = ADVANTAGES.find(x => x.name === a.name);
    if (cat && (a.dots < cat.dots[0] || a.dots > cat.dots[1])) err(7, a.name + ": " + (cat.dots[0] === cat.dots[1] ? cat.dots[0] : cat.dots[0] + " bis " + cat.dots[1]) + " Punkte erlaubt.");
    if (!(a.dots >= 1 && a.dots <= 5)) err(7, a.name + ": 1 bis 5 Punkte.");
    const blk = advBlock(c, cat); if (blk) err(7, a.name + ": " + blk + ".");
    if (era.id !== "ancilla" && /^(Archaic|Living in the Past)$/.test(a.name)) err(7, a.name + " ist nur für Ancillae.");
    if (a.name === "No Haven" && clanName(c) === "Ravnos") err(7, "Ravnos können No Haven bei der Erschaffung nicht nehmen.");
    if (a.name === "Tempered Will" && fin.some(d => d.name === "Dominate" || d.name === "Presence")) err(7, "Tempered Will: keine Punkte in Dominate oder Presence erlaubt.");
    if (a.name === "Nuit Mode" && bpOf(c) + (p ? p.bp : 0) > 1) err(7, "Nuit Mode gibt es nur bis Blood Potency 1.");
    if (/^(Cobbler|Zeroed)$/.test(a.name) && !reg.some(x => x.name === "Mask" && x.dots >= 2)) err(7, a.name + " setzt Mask 2 voraus.");
    if (a.name === "Twice-Cursed" && !CLAN_VARIANTS[clanName(c)]) err(7, "Twice-Cursed braucht einen Clan mit Bane-Variante.");
    if (clanName(c) === "Ventrue" && /^Iron Gullet/.test(a.name)) err(7, "Iron Gullet ist für Ventrue gesperrt.");
    if (thin && /^(Mawla|Retainers|Status)$/.test(a.name) || thin && /^Bonding/.test(a.name)) err(7, a.name + " können Thin-Bloods bei der Erschaffung nicht kaufen.");
  }
  if (reg.filter(a => /^Loresheet/i.test(a.name)).length > 1) err(7, "Pro Charakter ist nur eine Loresheet erlaubt.");
  if (thin) {
    const tm = tb.filter(a => a.kind !== "Nachteil").length, tf = tb.filter(a => a.kind === "Nachteil").length;
    if (tm < 1 || tm > 3) err(7, "Thin-Bloods wählen 1 bis 3 Thin-Blood-Vorteile (gewählt: " + tm + ").");
    if (tf !== tm) err(7, "Zu jedem Thin-Blood-Vorteil gehört ein Thin-Blood-Nachteil (Vorteile: " + tm + ", Nachteile: " + tf + ").");
    for (const a of tb) if (![...THIN_MERITS, ...THIN_FLAWS].includes(a.name)) err(7, "„" + a.name + "“ ist kein Thin-Blood-Eintrag.");
  } else if (tb.length) err(7, "Thin-Blood-Vorteile und -Nachteile gibt es nur für Thin-Bloods.");

  const steps = STEPS.map((_, i): StepState => { const l = P.filter(x => x.step === i); return l.some(x => x.level === "err") ? "err" : l.length ? "warn" : "ok"; });
  steps[8] = P.some(x => x.level === "err") ? "err" : P.length ? "warn" : "ok";
  return { problems: P, steps, ok: !P.some(x => x.level === "err"), budget: { adv: budA, advSpent: spend, flaw: budF, flawTaken: take } };
}
