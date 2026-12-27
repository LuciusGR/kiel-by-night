// Kiel by Night · Die neun Schritte des Charakter-Creators (Rahmen, Speichern und Einreichen: views/creator.tsx)
import type { ComponentChildren, ComponentType } from "preact";
import { useState } from "preact/hooks";
import { S } from "../core.ts";
import {
  ATTRS, SKILL_LIST, STEPS, advBlock, allowedDisciplines, buildSheet, checkAdvAdd, checkAttrChange, checkSkillChange, clanName, eraOf, finalDisciplines,
  gensFor, hasThinMerit, isThin, pathVisible, predOf, predatorDiscs, predatorMerits, requiredSpecs, validate,
} from "../creator_logic.ts";
import type { Problem } from "../creator_logic.ts";
import { toast } from "../lib.ts";
import {
  ADVANTAGES, AMALGAM, ATTR_DIST, CAITIFF, CEREMONIES_L1, CLANS, CLAN_CHOICES, CLAN_NOTES, CLAN_VARIANTS, DISCIPLINES, ERAS, FORMULAE_L1, FREE_SPEC_SKILLS,
  OTHER_CLAN, PATHS, PREDATORS, RITUALS_L1, SECTS, SKILL_DISTS, THIN, THIN_FLAWS, THIN_MERITS,
} from "../rules_v5.ts";
import type { CatalogEntry, Count, Grant } from "../rules_v5.ts";
import { ATTR, SKILLS } from "../sheet.ts";
import type { Adv, Creation, MeritKind } from "../types.ts";
import { Field, Fold, useFields } from "../ui.tsx";
import { ProblemBadge } from "./sheet.tsx";
import { Dots } from "./sheetparts.tsx";

export interface StepProps {
  cr: Creation;
  save: () => void;                         // Text getippt: speichern
  set: (change: () => void) => void;        // Auswahl geändert: prüfen und speichern
  block: (msg: string) => void;             // Änderung abgelehnt: Meldung zeigen, Anzeige zurücksetzen
  goStep: (i: number) => void; feedback: ComponentChildren; submit: () => void;
}
type TextKey = "name" | "mortalName" | "concept" | "life" | "embrace" | "otherClan" | "sire" | "ambition" | "desire" | "notes" | "ritual";

const GER_ATTR: Record<string, string> = { Strength: "Stärke", Dexterity: "Geschick", Stamina: "Widerstand", Charisma: "Charisma", Manipulation: "Manipulation", Composure: "Fassung", Intelligence: "Intelligenz", Wits: "Auffassung", Resolve: "Entschlossenheit" };
const CONVICTION_IDEAS = ["Du sollst nicht töten", "Töte nur die Unwürdigen", "Schütze die Unschuldigen", "Halte immer dein Wort", "Niemand darf mich kontrollieren", "Setze Kinder nie Gewalt aus", "Die Schuldigen müssen bestraft werden", "Gehorche der Autorität"];
const NO_PREDATOR = { id: "", spec: 0, disc: "", alt: 0, alt2: 0, split: [] as number[] };
const dotsText = (n: number) => "•".repeat(n);

// ---------- Bausteine ----------
const Rule = ({ children }: { children: ComponentChildren }) => <p class="muted" style="font-size:.88rem">{children}</p>;
const Info = ({ children }: { children: ComponentChildren }) => <div class="notice">{children}</div>;
const Hint = ({ text }: { text?: string }) => text ? <span class="muted" style="font-size:.84rem">{text}</span> : null;
function Text({ p, k, label, ph = "" }: { p: StepProps; k: TextKey; label: string; ph?: string }) {
  return <Field label={label} id={"cr-" + k}><input type="text" id={"cr-" + k} value={p.cr[k]} placeholder={ph} onInput={e => { p.cr[k] = e.currentTarget.value; p.save(); }} /></Field>;
}
function Area({ p, k, label, ph = "", rows = 3 }: { p: StepProps; k: TextKey; label: string; ph?: string; rows?: number }) {
  return <Field label={label} id={"cr-" + k}><textarea id={"cr-" + k} value={p.cr[k]} placeholder={ph} rows={rows} onInput={e => { p.cr[k] = e.currentTarget.value; p.save(); }} /></Field>;
}
type Option = readonly [value: string, label: string, disabled?: boolean];
const same = (l: readonly string[]): Option[] => l.map(x => [x, x]);
function Pick({ label, id, options, value, onPick }: { label: string; id: string; options: readonly Option[]; value: string; onPick: (v: string) => void }) {
  return <Field label={label} id={id}><select id={id} value={value} onChange={e => onPick(e.currentTarget.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>;
}
// Auswahl aus Knöpfen, beschriftet per aria-labelledby
function Choice({ label, id, options, value, onPick, hint, class: cls = "" }: { label: string; id: string; options: readonly Option[]; value: string; onPick: (v: string) => void; hint?: string; class?: string }) {
  return <div class="field"><label id={"lbl-" + id}>{label}</label>
    <div class={"toggle wrap " + cls} role="group" aria-labelledby={"lbl-" + id}>{options.map(([v, l, off]) => <button key={v} type="button" aria-pressed={v === value} disabled={!!off} data-v={v} onClick={() => onPick(v)}>{l}</button>)}</div><Hint text={hint} /></div>;
}
// Zähler "Soll / Ist" je Punktwert
function Counter({ dist, values }: { dist: readonly Count[]; values: number[] }) {
  return <div class="counter" data-counter="1">{dist.map(([pts, n]) => { const have = values.filter(v => v === pts).length;
    return <span key={pts} class={"chip" + (have === n ? " done" : have > n ? " over" : "")} data-pts={pts} aria-label={n + " mal " + pts + " Punkte, gewählt " + have}>{dotsText(pts) + " × " + n + " : " + have}</span>; })}</div>;
}
// Eine Kraft je Punkt: Auswahl für die Stufen from..to
function Powers({ p, name, from, to }: { p: StepProps; name: string; from: number; to: number }) {
  const { cr, set } = p, needs = (power: string) => {
    const a = AMALGAM[name + "|" + power]; if (!a) return "";
    return " (" + [a.amalgam ? "Amalgam: " + a.amalgam[0] + " " + a.amalgam[1] : "", a.pre ? "setzt " + a.pre.join(", ") + " voraus" : "", a.preAny ? "setzt " + a.preAny[1].join(" oder ") + " voraus" : ""].filter(Boolean).join("; ") + ")";
  };
  return <div class="row">{Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).map(lvl => <Pick key={lvl} label={name + ", Stufe " + lvl} id={"cr-pw-" + name.replace(/\W/g, "") + lvl} value={(cr.powers[name] || [])[lvl - 1] || ""}
    options={[["", "— Kraft wählen —"], ...((DISCIPLINES[name] || [])[lvl - 1] || []).map((x): Option => [x, x + needs(x)])]}
    onPick={v => set(() => { const l = [...(cr.powers[name] || [])]; l[lvl - 1] = v; cr.powers[name] = l; })} />)}</div>;
}
function Ritual({ p }: { p: StepProps }) {
  return <Field label="Ritual der Stufe 1 (gratis zu Blood Sorcery)" id="cr-ritual"><div><input type="text" id="cr-ritual" list="cr-rituals" value={p.cr.ritual} placeholder="z. B. Blood Walk" onInput={e => { p.cr.ritual = e.currentTarget.value; p.save(); }} />
    <datalist id="cr-rituals">{RITUALS_L1.map(r => <option key={r} value={r} />)}</datalist></div></Field>;
}
function Ceremony({ p: { cr, set } }: { p: StepProps }) {
  return <Pick label="Zeremonie der Stufe 1 (gratis zu Oblivion, optional)" id="cr-ceremony" value={cr.ceremony} options={[["", "— keine —"], ...CEREMONIES_L1.map((x): Option => [x.name, x.name + " (setzt " + x.pre + " voraus)"])]} onPick={v => set(() => { cr.ceremony = v; })} />;
}

// ---------- 1 Konzept ----------
const Concept = (p: StepProps) => <>
  <Rule>Ein Charakter beginnt mit einer Geschichte. Wer warst du im Leben, was hast du getan, wann und wo wurdest du Embraced? Das Konzept ist ein „Pitch“ in einem Satz, etwa „Gerichtsmedizinerin mit Hang zu Verschwörungen“. Es sollte zur Gruppe und zur Chronik passen (Grundregelwerk, Core Concept).</Rule>
  <div class="row"><Text p={p} k="name" label="Name des Charakters" /><Text p={p} k="mortalName" label="Name im Leben (falls anders)" /></div>
  <Text p={p} k="concept" label="Konzept (ein Satz)" ph="z. B. Klinikärztin, die nachts nicht schlafen kann" />
  <Area p={p} k="life" label="Menschliches Leben" ph="Beruf, Herkunft, Familie, prägende Ereignisse" />
  <Area p={p} k="embrace" label="Embrace" ph="Wann, wo und durch wen wurdest du Embraced?" />
</>;

// ---------- 2 Clan und Alter ----------
function ClanAge(p: StepProps) {
  const { cr, set } = p, clan = CLANS[cr.clan], thin = isThin(cr), gens = gensFor(cr);
  const keepGen = () => { const g = gensFor(cr); if (!g.some(x => x[0] === String(cr.gen))) cr.gen = g[0] ? g[0][0] : "12"; };
  const pickClan = (v: string) => set(() => {
    cr.clan = v; cr.discNames = ["", ""]; cr.baneVariant = false;
    if (v === THIN) { cr.era = "childe"; cr.gen = "14"; cr.predator = { ...NO_PREDATOR }; } else keepGen();
  });
  const pickSect = (v: string) => set(() => {
    cr.sect = v; if (v === "Sabbat") return;
    if (predOf(cr)?.sabbat) cr.predator = { ...NO_PREDATOR };
    cr.path = ""; cr.convictions.forEach(x => { x.path = false; });
  });
  return <>
    <Rule>Dein Clan bestimmt deine Disziplinen, deine Bane und deine Compulsion. Zur Wahl stehen die sieben Clans des Grundregelwerks, die sieben Clans des Players Guide (Banu Haqim, Hecata, Lasombra, Ministry, Ravnos, Salubri, Tzimisce), Caitiff (clanlos) und Thin-Blood. Blutlinien trägst du unter „Anderer Clan“ selbst ein.</Rule>
    <Choice label="Clan" id="cr-clan" options={same(CLAN_CHOICES)} value={cr.clan} onPick={pickClan} class="clans" />
    {clan && <Info><strong>{cr.clan + ": "}</strong>{clan.blurb}<br /><span class="muted">{"Disziplinen: " + clan.discs.join(", ")}</span><br /><span>{"Bane: " + clan.bane}</span><br /><span>{"Compulsion: " + clan.compulsion}</span></Info>}
    {CLAN_NOTES[cr.clan] ? <Info>{CLAN_NOTES[cr.clan]}</Info> : null}
    {CLAN_VARIANTS[cr.clan] ? <div class="notice" data-bane-variant="1"><label class="row" style="gap:8px;align-items:flex-start"><input type="checkbox" id="cr-baneVariant" checked={!!cr.baneVariant} onChange={e => { const on = e.currentTarget.checked; set(() => { cr.baneVariant = on; }); }} />
      <span><strong>Bane-Variante (optional, Players Guide S. 56): </strong>{CLAN_VARIANTS[cr.clan]}<br /><span class="muted">Sie ersetzt die Standard-Bane, wenn der Storyteller zustimmt. Mit dem Nachteil Twice-Cursed trägst du beide.</span></span></label></div> : null}
    {cr.clan === OTHER_CLAN && <Text p={p} k="otherClan" label="Name des Clans" ph="z. B. Lasombra" />}
    <div class="row"><Text p={p} k="sire" label="Erzeuger (Sire)" ph="Name, Clan, Embrace-Jahr" /><Pick label="Sekte" id="cr-sect" options={[["", "— wählen —"], ...same(SECTS)]} value={cr.sect} onPick={pickSect} /></div>
    <h4>Alter und Generation</h4>
    {thin ? <Info>Thin-Bloods sind Childer der 14. bis 16. Generation (Blood Potency 0).</Info> : <Choice label="Altersstufe" id="cr-era" options={ERAS.map((e): Option => [e.id, e.label])} value={cr.era} onPick={v => set(() => { cr.era = v; keepGen(); })} />}
    <Rule>{eraOf(cr).text + " Alle Charaktere der Gruppe sollten dieselbe Generation haben. Das klärt ihr mit dem Storyteller."}</Rule>
    <Pick label="Generation" id="cr-gen" options={gens.map((g): Option => [g[0], g[0] + ". Generation (Blood Potency " + g[1] + ")"])} value={String(cr.gen)} onPick={v => set(() => { cr.gen = v; })} />
  </>;
}

// ---------- 3 Attribute ----------
function Attributes({ cr, set, block }: StepProps) {
  const pick = (a: string, n: number) => { const v = Math.max(1, n), bad = checkAttrChange(cr.attr, a, v); if (bad) block(bad); else set(() => { cr.attr[a] = v; }); };
  return <>
    <Rule>Wähle ein Attribut mit 4 Punkten, drei mit 3, vier mit 2 und eines mit 1. Health = Stamina + 3 (plus Fortitude-Punkte mit Resilience), Willpower = Composure + Resolve.</Rule>
    <Counter dist={ATTR_DIST} values={Object.values(cr.attr)} />
    <div class="grid3">{ATTR.map(([g, l]) => <div key={g}><h4>{g}</h4>{l.map(a => <div key={a} class="trait"><span class="name">{a}<span class="muted">{" · " + GER_ATTR[a]}</span></span><Dots value={cr.attr[a]} max={4} editable label={a} onPick={v => pick(a, v)} /></div>)}</div>)}</div>
    <p class="mono muted">{"Health " + (cr.attr.Stamina + 3) + " (ohne Resilience) · Willpower " + (cr.attr.Composure + cr.attr.Resolve)}</p>
  </>;
}

// ---------- 4 Fertigkeiten ----------
function Skills({ cr, save, set, block }: StepProps) {
  const sd = SKILL_DISTS.find(d => d.id === cr.skillDist) || SKILL_DISTS[1], req = requiredSpecs(cr);
  const pick = (k: string, v: number) => { const bad = checkSkillChange(cr, k, v); if (bad) block(bad); else set(() => { cr.skills[k].v = v; }); };
  return <>
    <Rule>Wähle eine Verteilung (Quick Skills Assignment). Danach sortierst du die Punkte auf die Fertigkeiten, die dein Leben geprägt haben. Academics, Craft, Performance und Science bekommen mit dem ersten Punkt eine kostenlose Spezialisierung, dazu kommt eine weitere freie Spezialisierung auf einer beliebigen Fertigkeit.</Rule>
    <Choice label="Verteilung" id="cr-skilldist" options={SKILL_DISTS.map((d): Option => [d.id, d.label])} value={cr.skillDist} onPick={v => set(() => { cr.skillDist = v; })} hint={sd.text} />
    <Counter dist={sd.dist} values={SKILL_LIST.map(k => cr.skills[k].v | 0)} />
    <Rule>{"Spezialisierung nötig: " + (req.length ? req.join(", ") : "noch keine der vier Fertigkeiten hat Punkte") + " · und eine weitere frei wählbare. Der Jäger-Typ in Schritt 6 fügt später eine weitere hinzu."}</Rule>
    <div class="grid3">{SKILLS.map(([g, l]) => <div key={g}><h4>{g}</h4>{l.map(k => { const sk = cr.skills[k], v = sk.v | 0; return <div key={k} class="skill"><span class="name">{k + (FREE_SPEC_SKILLS.includes(k) ? " *" : "")}</span>
      <Dots value={v} max={4} editable label={k} onPick={n => pick(k, n)} />
      <input class="spec" type="text" id={"cr-spec-" + k.replace(/\s/g, "")} placeholder={v ? "Spezialisierung" : ""} disabled={!v} value={sk.spec || ""} aria-label={"Spezialisierung " + k} onInput={e => { sk.spec = e.currentTarget.value; save(); }} /></div>; })}</div>)}</div>
    <Rule>* Gratis-Spezialisierung bei mindestens einem Punkt.</Rule>
  </>;
}

// ---------- 5 Disziplinen ----------
function Disciplines(p: StepProps) {
  const { cr, save, set, block } = p, other = cr.clan === OTHER_CLAN;
  if (isThin(cr)) return <Info>Thin-Bloods haben keine eigenen Disziplinen. Sie nutzen zeitweise Disziplinen aus der Resonanz ihrer Opfer und können Thin-Blood Alchemy lernen. Stattdessen wählst du in Schritt 8 Thin-Blood-Vorteile und -Nachteile.</Info>;
  if (!cr.clan) return <Info>Wähle zuerst in Schritt 2 deinen Clan.</Info>;
  const pick = (i: number, v: string) => { if (v && v === cr.discNames[1 - i]) block("Nicht möglich: Die beiden Disziplinen müssen verschieden sein (" + v + " ist schon gewählt)."); else set(() => { cr.discNames[i] = v; }); };
  const disc = (i: number, label: string) => { const id = "cr-disc" + i; return other
    ? <Field label={label} id={id}><input type="text" id={id} value={cr.discNames[i]} placeholder="Name der Disziplin" onInput={e => { cr.discNames[i] = e.currentTarget.value; save(); }} /></Field>
    : <Pick label={label} id={id} options={[["", "— Disziplin wählen —"], ...same(allowedDisciplines(cr))]} value={cr.discNames[i]} onPick={v => pick(i, v)} />; };
  return <>
    <Rule>{cr.clan === CAITIFF ? "Als Caitiff wählst du zwei beliebige Disziplinen: zwei Punkte in der einen, einen in der anderen." : other ? "Trage zwei Disziplinen deines Clans ein: zwei Punkte in der ersten, einen in der zweiten. Der Storyteller prüft sie." : "Wähle zwei der drei Clan-Disziplinen von " + cr.clan + ": zwei Punkte in der einen, einen in der anderen. Für jeden Punkt wählst du eine Kraft."}</Rule>
    <div class="row">{disc(0, "Disziplin mit 2 Punkten")}{disc(1, "Disziplin mit 1 Punkt")}</div>
    {[2, 1].map((lvl, i) => { const name = cr.discNames[i]; return !name ? null : other
      ? <Field key={i} label={"Kräfte von " + name + " (eine je Punkt)"} id={"cr-pt" + i}><input type="text" id={"cr-pt" + i} value={cr.powersText[name] || ""} placeholder="z. B. Shadow Cast, Binding Fetter" onInput={e => { cr.powersText[name] = e.currentTarget.value; save(); }} /></Field>
      : <Powers key={i} p={p} name={name} from={1} to={lvl} />; })}
    {cr.discNames.includes("Blood Sorcery") && <Ritual p={p} />}
    {cr.discNames.includes("Oblivion") && <Ceremony p={p} />}
  </>;
}

// ---------- 6 Jäger-Typ ----------
function Hunt(p: StepProps) {
  const { cr, set } = p;
  if (isThin(cr)) return <Info>Thin-Bloods und frische Kindred wählen keinen Jäger-Typ, sie finden ihre Art zu jagen noch.</Info>;
  const pr = predOf(cr), clan = clanName(cr), grants = (g: Grant[]) => g.map(x => x.name + " " + dotsText(x.dots)).join(", ");
  const alternatives = (l: Grant[][]) => l.map((g, i): Option => [String(i), grants(g)]);
  const head = <><Rule>Der Jäger-Typ beschreibt, wie du dich nährst. Er bringt eine Spezialisierung, einen Punkt in einer Disziplin und feste Vorteile oder Nachteile mit. Diese zählen nicht gegen dein Budget aus Schritt 8.</Rule>
    <Choice label="Jäger-Typ" id="cr-pred" options={PREDATORS.map((x): Option => [x.id, x.name, (x.noClan || []).includes(clan) || (!!x.sabbat && cr.sect !== "Sabbat")])} value={cr.predator.id} onPick={id => set(() => { cr.predator = { ...NO_PREDATOR, split: [], id }; })}
      hint="Typen mit „(Sabbat)“ gibt es nur für Sabbat-Charaktere (Sekte in Schritt 2). Players Guide und The Black Hand ergänzen das Grundregelwerk." /></>;
  if (!pr) return head;
  const split = (i: number, total: number) => Math.max(0, Math.min(total, Number((cr.predator.split || [])[i] ?? Math.ceil(total / 2)) | 0));
  const effects = [pr.hum ? (pr.hum > 0 ? "+" : "") + pr.hum + " Humanity" : "", pr.bp ? "+" + pr.bp + " Blood Potency" : "", pr.fixed ? "+1 " + pr.fixed : "",
    ...predatorMerits(cr).map(g => g.name + " " + dotsText(g.dots) + (g.kind === "Nachteil" ? " (Nachteil)" : ""))].filter(Boolean);
  return <>{head}
    <Info><strong>{pr.name + ": "}</strong>{pr.text}{pr.src ? <span class="muted">{" (" + pr.src + ")"}</span> : null}</Info>
    <Choice label="Spezialisierung" id="cr-pspec" options={pr.specs.map(([sk, sp], i): Option => [String(i), sk + " (" + sp + ")"])} value={String(cr.predator.spec)} onPick={v => set(() => { cr.predator.spec = Number(v); })} hint="Hast du die Fertigkeit nicht, bekommst du dort einen Punkt." />
    <Choice label="Ein Punkt in einer Disziplin" id="cr-pdisc" options={pr.discs.map((d): Option => [d, d, !!(pr.only && pr.only[d] && !pr.only[d].includes(clan))])} value={cr.predator.disc} onPick={v => set(() => { cr.predator.disc = v; })}
      hint={(pr.only ? "Blood Sorcery nur für " + Object.values(pr.only)[0].join(" oder ") + ". " : "") + (pr.fixed ? "Dazu kommt fest ein Punkt in " + pr.fixed + "." : "")} />
    {predatorDiscs(cr).map(d => { const lvl = finalDisciplines(cr).find(x => x.name === d)?.lvl || 0, base = d === cr.discNames[0] ? 2 : d === cr.discNames[1] ? 1 : 0; return <>
      {lvl > base && <Powers key={d} p={p} name={d} from={base + 1} to={lvl} />}
      {d === "Blood Sorcery" && !cr.discNames.includes(d) && <Ritual p={p} />}
      {d === "Oblivion" && !cr.discNames.includes(d) && <Ceremony p={p} />}</>; })}
    {pr.alts && <Choice label={pr.alts[0].some(x => x.kind === "Nachteil") ? "Nachteil (eine Möglichkeit)" : "Eine Möglichkeit wählen"} id="cr-palt" options={alternatives(pr.alts)} value={String(cr.predator.alt)} onPick={v => set(() => { cr.predator.alt = Number(v); })} />}
    {pr.alts2 && <Choice label="Haven-Nachteil (eine Möglichkeit)" id="cr-palt2" options={alternatives(pr.alts2)} value={String(cr.predator.alt2)} onPick={v => set(() => { cr.predator.alt2 = Number(v); })} />}
    {(pr.splits || []).map((sp, i) => { const id = "cr-psplit" + i; return <Field key={i} label={sp.parts[0] + " / " + sp.parts[1] + " (" + sp.total + " Punkte)"} id={id}><div class="row" style="align-items:center">
      <select id={id} value={String(split(i, sp.total))} onChange={e => { const v = Number(e.currentTarget.value); set(() => { const l = [...(cr.predator.split || [])]; l[i] = v; cr.predator.split = l; }); }}>
        {Array.from({ length: sp.total + 1 }, (_, k) => <option key={k} value={k}>{sp.parts[0] + " " + k + " · " + sp.parts[1] + " " + (sp.total - k)}</option>)}</select></div></Field>; })}
    <p class="muted" data-pred-effects="1">{"Festgelegt durch den Jäger-Typ: " + (effects.length ? effects.join(" · ") : "nichts weiter") + "."}</p>
  </>;
}

// ---------- 7 Überzeugungen ----------
function Convictions(p: StepProps) {
  const { cr, save, set } = p, sabbat = cr.sect === "Sabbat" && pathVisible(S.isST);
  return <>
    <Rule>{"Convictions sind deine Grundsätze aus dem Leben, oft mit „nie“ oder „immer“. Zu jeder Conviction gehört ein Touchstone, ein lebender Mensch, der sie verkörpert. Eine bis drei Convictions, gleich viele Touchstones. Deine Humanity beginnt bei " + buildSheet(cr).sheet.humanity + " (7, angepasst durch Alter und Jäger-Typ)."}</Rule>
    {sabbat && <Fold class="panel stack" data-path="1" level={4} title="Path of Enlightenment (Sabbat)">
      <Rule>Sabbat-Vampire folgen einem Path of Enlightenment (The Black Hand S. 14 bis 23). Mindestens eine Conviction gehört zum Pfad. Statt eines lebenden Touchstones trägst du dafür ein Ritual oder eine Person ein, die dein Ritual (Touchstone Ritae) trägt. Humanity bleibt bei 7 (Alter und Jäger-Typ angepasst).</Rule>
      <Pick label="Path" id="cr-path" options={[["", "— kein Pfad (Humanity) —"], ...same(PATHS)]} value={cr.path} onPick={v => set(() => { cr.path = v; if (!v) cr.convictions.forEach(x => { x.path = false; }); })} /></Fold>}
    {cr.convictions.map((cv, i) => { const input = (label: string, id: string, k: "text" | "touchstone" | "note", ph: string, list?: string) =>
      <Field label={label} id={id}><input type="text" id={id} list={list} value={cv[k]} placeholder={ph} onInput={e => { cv[k] = e.currentTarget.value; save(); }} /></Field>;
    return <Fold key={i} class="panel stack" data-conviction={i} level={4} title={"Conviction " + (i + 1)}>
      {sabbat && cr.path ? <label class="row" style="gap:8px;align-items:center"><input type="checkbox" id={"cr-cvpath" + i} checked={!!cv.path} onChange={e => { const on = e.currentTarget.checked; set(() => { cv.path = on; }); }} /><span>{"Pfad-Conviction (gehört zu " + cr.path + ")"}</span></label> : null}
      {input("Conviction", "cr-cv" + i, "text", "z. B. Töte nie Unschuldige", "cr-cvlist")}
      <div class="row">{input("Touchstone (lebender Mensch)", "cr-ts" + i, "touchstone", "Name")}{input("Wer ist das?", "cr-tn" + i, "note", "z. B. meine Schwester, Krankenschwester")}</div>
      {cr.convictions.length > 1 && <div><button class="btn small" type="button" onClick={() => set(() => { cr.convictions.splice(i, 1); })}>Entfernen</button></div>}</Fold>; })}
    <datalist id="cr-cvlist">{CONVICTION_IDEAS.map(x => <option key={x} value={x} />)}</datalist>
    {cr.convictions.length < 3 && <div><button class="btn small" type="button" data-add-conviction="1" onClick={() => set(() => { cr.convictions.push({ text: "", touchstone: "", note: "", path: false }); })}>Weitere Conviction</button></div>}
    <h4>Ambition und Desire</h4>
    <Rule>Die Ambition ist ein langfristiges, messbares Ziel („Chicago von der Camarilla befreien“, nicht „Frieden auf der Welt“). Das Desire ist ein kurzfristiger Wunsch mit Bezug zu etwas oder jemandem aus deiner Welt, und wechselt von Session zu Session.</Rule>
    <Area p={p} k="ambition" label="Ambition" ph="Dein Lebensziel, so konkret, dass man es erreichen kann" rows={2} />
    <Area p={p} k="desire" label="Desire" ph="Was willst du jetzt?" rows={2} />
  </>;
}

// ---------- 8 Vorteile ----------
function Advantages(p: StepProps) {
  const { cr, save, set } = p, b = validate(cr).budget, own = cr.adv.map((a, i) => ({ a, i })).filter(x => !x.a.tb), fromHunt = predatorMerits(cr);
  const chip = (label: string, have: number, max: number) => <span class={"chip" + (have === max ? " done" : have > max ? " over" : "")}>{label + ": " + have + " / " + max}</span>;
  const add = (e: Adv) => { const bad = checkAdvAdd(cr, e); if (bad) { toast(bad, true); return; } set(() => { cr.adv.push(e); }); };
  return <>
    <Rule>Vorteile (Merits) und Hintergründe (Backgrounds) kosten Punkte, Nachteile (Flaws) geben dir Ausgleich. Sie sollten für dich als Vampir etwas bedeuten. Die Liste enthält die Einträge des Grundregelwerks und des Players Guide (Master List), Caitiff-Vorteile (nur für Caitiff), Ritae (nur Sabbat) und 58 Loresheets (nur eine pro Charakter). Was fehlt, trägst du als eigenen Eintrag ein. Der Storyteller prüft.</Rule>
    <div class="counter" data-budget="1">{chip("Vorteile & Hintergründe", b.advSpent, b.adv)}{chip("Nachteile", b.flawTaken, b.flaw)}</div>
    {isThin(cr) && <ThinBlood {...p} />}
    <h4>Aus der Liste hinzufügen</h4>
    <AddFromList key={"l" + cr.adv.length} cr={cr} add={add} />
    <AddCustom key={"c" + cr.adv.length} add={add} />
    <h4>Deine Einträge</h4>
    {own.length ? <div class="stack">{own.map(({ a, i }) => <div key={i} class="disc merit" data-adv={i}>
      <span class="name"><span class="badge">{a.kind}</span>{" " + a.name}</span><span class="dots-static" aria-label={a.dots + " Punkte"}>{dotsText(a.dots) || "–"}</span>
      <button class="btn small" type="button" aria-label={a.name + " entfernen"} onClick={() => set(() => { cr.adv.splice(i, 1); })}>✕</button>
      <textarea id={"cr-advnote" + i} placeholder="Genauere Beschreibung (wer, was, warum)" rows={2} aria-label={"Beschreibung zu " + a.name} value={a.note || ""} onInput={e => { a.note = e.currentTarget.value; save(); }} /></div>)}</div> : <p class="muted">Noch keine Einträge.</p>}
    {fromHunt.length ? <><h4>Aus dem Jäger-Typ (zählt nicht gegen das Budget)</h4><p class="muted" data-pred-merits="1">{fromHunt.map(x => x.name + " " + dotsText(x.dots) + (x.kind === "Nachteil" ? " (Nachteil)" : "")).join(" · ")}</p></> : null}
  </>;
}
function ThinBlood(p: StepProps) {
  const { cr, set } = p, has = (name: string) => cr.adv.some(a => a.tb && a.name === name);
  const flip = (name: string, kind: MeritKind) => {
    if (!has(name) && cr.adv.filter(a => a.tb && a.kind === kind).length >= 3) { toast("Nicht möglich: Höchstens 3 Thin-Blood-" + (kind === "Vorteil" ? "Vorteile" : "Nachteile") + " erlaubt.", true); return; }
    set(() => { const k = cr.adv.findIndex(a => a.tb && a.name === name); if (k >= 0) cr.adv.splice(k, 1); else cr.adv.push({ kind, name, dots: 0, tb: true, note: "" }); });
  };
  const list = (names: readonly string[], kind: MeritKind) => <div class="toggle wrap">{names.map(n => <button key={n} type="button" aria-pressed={has(n)} data-tb={n} onClick={() => flip(n, kind)}>{n}</button>)}</div>;
  return <><h4>Thin-Blood-Vorteile (1 bis 3)</h4>{list(THIN_MERITS, "Vorteil")}<h4>Thin-Blood-Nachteile (genau so viele)</h4>{list(THIN_FLAWS, "Nachteil")}
    {hasThinMerit(cr, "Thin-blood Alchemist") && <Pick label="Formel der Stufe 1 (Thin-Blood Alchemy, gratis)" id="cr-formula" options={[["", "— Formel wählen —"], ...same(FORMULAE_L1)]} value={cr.formula} onPick={v => set(() => { cr.formula = v; })} />}
    {hasThinMerit(cr, "Discipline Affinity") && <><Pick label="Disziplin (Discipline Affinity, ein Punkt)" id="cr-thindisc" options={[["", "— Disziplin wählen —"], ...same(Object.keys(DISCIPLINES))]} value={cr.thinDisc} onPick={v => set(() => { cr.thinDisc = v; })} />
      {cr.thinDisc ? <Powers p={p} name={cr.thinDisc} from={1} to={1} /> : null}</>}</>;
}
const LIST_KINDS = [["Hintergrund", "Hintergründe"], ["Vorteil", "Vorteile"], ["Nachteil", "Nachteile"], ["Loresheet", "Loresheets"]] as const;
const inKind = (a: CatalogEntry, kind: string) => kind === "Loresheet" ? a.group === "Loresheet" : a.kind === kind && a.group !== "Loresheet";
function AddFromList({ cr, add }: { cr: Creation; add: (e: Adv) => void }) {
  const [kind, setKind] = useState("Hintergrund"), [name, setName] = useState(""), [dots, setDots] = useState(0);
  const entries = ADVANTAGES.filter(a => inKind(a, kind) && !advBlock(cr, a)), pick = entries.find(a => a.name === name) || entries[0], [lo, hi] = pick ? pick.dots : [1, 5], value = dots || lo;
  return <><div class="row" style="align-items:flex-end">
    <Field label="Art" id="cr-advkind"><select id="cr-advkind" aria-label="Art" value={kind} onChange={e => { setKind(e.currentTarget.value); setName(""); setDots(0); }}>{LIST_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
    <Field label="Eintrag" id="cr-advname"><select id="cr-advname" aria-label="Eintrag" value={pick?.name} onChange={e => { setName(e.currentTarget.value); setDots(0); }}>{entries.map(a => <option key={a.name} value={a.name}>{a.name.replace(/^Loresheet: /, "")}</option>)}</select></Field>
    <Field label="Punkte" id="cr-advdots"><select id="cr-advdots" aria-label="Punkte" value={value} onChange={e => setDots(Number(e.currentTarget.value))}>{Array.from({ length: hi - lo + 1 }, (_, k) => <option key={lo + k} value={lo + k}>{dotsText(lo + k)}</option>)}</select></Field>
    <button class="btn" type="button" data-add-adv="1" onClick={() => { if (pick) add({ kind: pick.kind, name: pick.name, dots: value, note: "" }); }}>Hinzufügen</button></div>
    <p class="muted" style="font-size:.86rem" data-adv-note="1">{pick?.note || ""}</p></>;
}
function AddCustom({ add }: { add: (e: Adv) => void }) {
  const f = useFields({ name: "", kind: "Vorteil", dots: "1" }), v = f.values;
  const submit = () => { if (!v.name.trim()) { toast("Bitte einen Namen eintragen.", true); return; } add({ kind: v.kind as MeritKind, name: v.name.trim(), dots: Number(v.dots), note: "" }); };
  return <details class="panel"><summary class="muted" style="cursor:pointer">Eigener Eintrag (Blutlinie, Loresheet oder Eintrag aus einem anderen Band)</summary>
    <div class="row" style="align-items:flex-end;margin-top:10px"><Field label="Name" id="cr-cadvname"><input type="text" id="cr-cadvname" placeholder="Name des Eintrags" {...f.bind("name")} /></Field>
      <Field label="Art" id="cr-cadvkind"><select id="cr-cadvkind" aria-label="Art des eigenen Eintrags" {...f.bind("kind")}>{["Vorteil", "Hintergrund", "Nachteil"].map(k => <option key={k} value={k}>{k}</option>)}</select></Field>
      <Field label="Punkte" id="cr-cadvdots"><select id="cr-cadvdots" aria-label="Punkte des eigenen Eintrags" {...f.bind("dots")}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{dotsText(n)}</option>)}</select></Field>
      <button class="btn" type="button" data-add-custom="1" onClick={submit}>Hinzufügen</button></div></details>;
}

// ---------- 9 Prüfen ----------
function Review(p: StepProps) {
  const { cr } = p, { problems } = validate(cr), { name, clan, sheet: s } = buildSheet(cr), errs = problems.filter(x => x.level === "err"), warns = problems.filter(x => x.level === "warn");
  const list = (l: Problem[]) => l.length ? <ul class="check-list">{l.map((x, i) => <li key={i} class={x.level}><ProblemBadge level={x.level} /> {x.text} <button class="linkbtn" type="button" onClick={() => p.goStep(x.step)}>{"→ Schritt " + (x.step + 1) + " (" + STEPS[x.step] + ")"}</button></li>)}</ul> : null;
  const line = (label: string, text?: string) => <div class="row" style="gap:8px"><strong style="min-width:150px">{label}</strong><span>{text || "–"}</span></div>;
  const merits = (flaw: boolean) => (s.merits || []).filter(x => (x.kind === "Nachteil") === flaw).map(x => x.name + " " + (dotsText(x.dots) || "–")).join(", ");
  const skills = s.skills || {};
  return <>
    {p.feedback}
    <Area p={p} k="notes" label="Weiteres für den Storyteller (optional)" ph="Hintergrundgeschichte, Wünsche an die Chronik, Fragen" rows={4} />
    <Fold class="panel stack" data-summary="1" level={4} title="Zusammenfassung">
      {line("Name", name)}{line("Konzept", s.concept)}{line("Clan", clan + (cr.sire ? " · Sire: " + cr.sire : ""))}
      {line("Generation", s.generation + " · Blood Potency " + s.bp + " · Humanity " + s.humanity + (s.xpTotal ? " · " + s.xpTotal + " XP zu vergeben" : ""))}
      {line("Attribute", ATTRS.map(a => a + " " + cr.attr[a]).join(", "))}
      {line("Fertigkeiten", SKILL_LIST.filter(k => skills[k].v).map(k => k + " " + skills[k].v + (skills[k].spec ? " (" + skills[k].spec + ")" : "")).join(", "))}
      {line("Disziplinen", (s.disc || []).map(d => d.name + " " + d.lvl + (d.powers ? " (" + d.powers + ")" : "")).join(" · "))}
      {line("Jäger-Typ", s.predator)}{line("Vorteile", merits(false))}{line("Nachteile", merits(true))}
      {line("Ambition", s.ambition)}{line("Convictions", (s.touchstones || "").replace(/\n\n/g, " · ").replace(/\n/g, " → "))}</Fold>
    {errs.length ? <div class="notice bad" data-check="err"><strong>{errs.length + (errs.length === 1 ? " Punkt muss" : " Punkte müssen") + " noch behoben werden, bevor du einreichen kannst:"}</strong></div> : <div class="notice" data-check="ok">Alle Pflichtangaben stimmen mit den Regeln überein.</div>}
    {list(errs)}{warns.length ? <h4>Hinweise (kein Hindernis)</h4> : null}{list(warns)}
    <div class="row"><button class="btn primary" type="button" data-submit="1" disabled={!!errs.length} onClick={p.submit}>Zur Prüfung einreichen</button></div>
  </>;
}

export const STEP_VIEWS: ComponentType<StepProps>[] = [Concept, ClanAge, Attributes, Skills, Disciplines, Hunt, Convictions, Advantages, Review];
