// Kiel by Night · Charakterbogen: die Abschnitte (Kopf, Attribute, Fertigkeiten, Zustand, Disziplinen, Vorteile, Ziele, XP, Notizen, Änderungen).
// Der Bogen (s) ist ein veränderliches Objekt: Eingaben schreiben hinein und rufen save() auf, das speichert und neu zeichnet (views/sheet.tsx).
import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import { S, personName } from "../core.ts";
import { fmtDate, fmtDateTime, toast } from "../lib.ts";
import { counts, resilienceBonus } from "../quick_logic.ts";
import { ATTR, CLANS, SKILLS } from "../sheet.ts";
import type { Goal, Merit, Sheet, SheetText } from "../types.ts";
import { Field, Fold, StBadge, useFields, useScrollHints } from "../ui.tsx";
import { canBook, pending, xpFree } from "../xp_logic.ts";
import { Boxes, StoredImage, damageClass } from "./pccard.tsx";
import { Dots, Track } from "./sheetparts.tsx";

export interface XpActions { on: boolean; book: () => boolean; discard: () => void; setFree: (on: boolean) => void }
export interface SheetFormProps {
  data: { name: string; clan: string }; s: Sheet; ed: boolean;
  save: () => void;                        // Eingabe übernommen: speichern und neu zeichnen
  set: (change: () => void) => void;       // Wert ändern, mit XP-Prüfung
  xp: XpActions; pickPortrait: () => void;
}
const today = () => new Date().toISOString().slice(0, 10);

// ---------- Aufklappbare Blöcke (seit 1.46.0) ----------
// Handy (bis 600 px): beim ersten Öffnen nur Würfeln, Schnellleiste und Zustand offen, der Rest zu (1.59.0). Die Wahl bleibt je Gerät:
// localStorage "kbn-sheet-fold", Liste der zugeklappten Blöcke. Bis 1.91.0 lag sie unter "kbn-fold", das auch die Kacheln benutzen.
const KEY = "kbn-sheet-fold", PHONE_CLOSED = ["Kopf", "Attribute", "Fertigkeiten", "Disziplinen", "Vorteile", "XP", "Ziele", "Notizen"];
function loadClosed(): Set<string> {
  for (const k of [KEY, "kbn-fold"]) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); if (Array.isArray(v)) return new Set(v); } catch (_) { /* unlesbar: Vorgabe */ } }
  return new Set(matchMedia("(max-width:600px)").matches ? PHONE_CLOSED : []);
}
let closed: Set<string> | null = null;
export function Block({ name, label, goals, children }: { name: string; label?: string; goals?: number; children: ComponentChildren }) {
  closed ??= loadClosed(); const set = closed;
  const [open, setOpen] = useState(!set.has(name));
  const flip = (now: boolean) => {
    if (now === !set.has(name)) return; if (now) set.delete(name); else set.add(name); setOpen(now);
    try { localStorage.setItem(KEY, JSON.stringify([...set])); } catch (_) { /* privater Modus */ }
  };
  return <details class="sec-fold" data-sec={name} data-goals={goals} open={open} onToggle={e => flip(e.currentTarget.open)}><summary class="eyebrow" style="cursor:pointer">{label || name}</summary>{children}</details>;
}
// Sprungmarken zu den Abschnitten des Bogens (am Handy ist der Bogen lang)
const SECTIONS = ["Würfeln", "Schnellleiste", "Kopf", "Attribute", "Fertigkeiten", "Zustand", "Disziplinen", "Vorteile", "XP", "Notizen"];
export function SectionNav() {
  const ref = useRef<HTMLElement>(null); useScrollHints(ref);
  const jump = (n: string) => {
    const el = document.querySelector<HTMLElement>('#main [data-sec="' + n + '"]'); if (!el) return;
    if (el instanceof HTMLDetailsElement) el.open = true;   // Sprung öffnet den Block
    el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return <nav ref={ref} class="sheet-nav no-swipe" aria-label="Abschnitte des Bogens">{SECTIONS.map(n => <button key={n} class="chip" type="button" onClick={() => jump(n)}>{n}</button>)}</nav>;
}

// ---------- Eingaben ----------
function NumField({ label, id, value, min, max, disabled, onPick }: { label: string; id: string; value: number; min: number; max: number; disabled: boolean; onPick: (n: number) => void }) {
  // Rohtext, solange getippt wird. Danach, und wenn sich der Wert anders ändert (XP-Buchung), steht der geprüfte Wert da.
  const [typed, setTyped] = useState<string | null>(null), check = (t: string) => Math.max(min, Math.min(max, Number(t) || 0));
  return <Field label={label} id={id} style="flex:0 1 110px"><input type="number" id={id} min={min} max={max} disabled={disabled} value={typed !== null && check(typed) === value ? typed : value}
    onInput={e => { setTyped(e.currentTarget.value); onPick(check(e.currentTarget.value)); }} onChange={() => setTyped(null)} /></Field>;
}

// ---------- Bogen ----------
export function SheetForm(p: SheetFormProps) {
  const { data, s, ed, save, set } = p, off = !ed;
  const text = (label: string, key: SheetText, ph = "") => <Field label={label} id={"f-" + key}><input type="text" id={"f-" + key} value={s[key]} placeholder={ph} disabled={off} onInput={e => { s[key] = e.currentTarget.value; save(); }} /></Field>;
  const area = (label: string, key: SheetText, ph = "") => <Field label={label} id={"f-" + key}><textarea id={"f-" + key} value={s[key]} placeholder={ph} disabled={off} onInput={e => { s[key] = e.currentTarget.value; save(); }} /></Field>;
  return <div class="sheet">
    <StatusStrip s={s} />
    <datalist id="clan-list">{CLANS.map(c => <option key={c} value={c} />)}</datalist>
    <XpPanel {...p} />
    <Block name="Kopf" label="Kopf und Basisdaten"><div class="panel stack">
      {s.portrait || ed ? <div class="row" style="align-items:center"><StoredImage path={s.portrait?.path} class="portrait" />
        {ed && <button class="btn small" type="button" onClick={p.pickPortrait}>{s.portrait ? "Porträt ändern" : "Porträt wählen"}</button>}</div> : null}
      <div class="row">
        <Field label="Name" id="f-name"><input type="text" id="f-name" value={data.name} disabled={off} onInput={e => { data.name = e.currentTarget.value; save(); }} /></Field>
        <Field label="Clan" id="f-clan"><input type="text" id="f-clan" list="clan-list" value={data.clan} disabled={off} onInput={e => { data.clan = e.currentTarget.value; save(); }} /></Field>
        {text("Konzept", "concept")}{text("Prädator-Typ", "predator")}</div>
      <div class="row">{text("Ambition", "ambition")}{text("Desire", "desire")}{text("Erzeuger (Sire)", "sire")}{text("Generation", "generation")}</div></div></Block>
    <Block name="Attribute"><Fold level={4} title="Attribute"><div class="grid3">{ATTR.map(([g, l]) => <div key={g}><h4>{g}</h4>
      {l.map(a => <div key={a} class="trait"><span class="name">{a}</span><Dots value={s.attr[a]} max={5} editable={ed} label={a} onPick={v => set(() => { s.attr[a] = v; })} /></div>)}</div>)}</div></Fold></Block>
    <Block name="Fertigkeiten"><Fold level={4} title="Fertigkeiten"><div class="grid3">{SKILLS.map(([g, l]) => <div key={g}><h4>{g}</h4>
      {l.map(k => <div key={k} class="skill"><span class="name">{k}</span><Dots value={s.skills[k].v} max={5} editable={ed} label={k} onPick={v => set(() => { s.skills[k].v = v; })} />
        <input class="spec" type="text" id={"spec-" + k.replace(/\s/g, "")} placeholder="Spezialisierung" value={s.skills[k].spec || ""} disabled={off} aria-label={"Spezialisierung " + k} onInput={e => { s.skills[k].spec = e.currentTarget.value; save(); }} /></div>)}</div>)}</div></Fold></Block>
    <Condition {...p} resonance={text("Resonanz", "resonance")} />
    <Block name="Disziplinen"><Fold level={4} title="Disziplinen">
      <div>{s.disc.map((d, i) => <div key={i} class="disc">
        <input type="text" id={"disc-" + i} value={d.name || ""} placeholder="Disziplin" disabled={off} aria-label="Disziplin" onInput={e => { d.name = e.currentTarget.value; save(); }} />
        <Dots value={d.lvl || 0} max={5} editable={ed} label={d.name || "Disziplin"} onPick={v => set(() => { d.lvl = v; })} />
        {ed ? <button class="btn small" type="button" aria-label="Disziplin entfernen" onClick={() => set(() => { s.disc.splice(i, 1); })}>✕</button> : <span />}
        <textarea id={"discp-" + i} placeholder="Kräfte, z. B. Awe, Lingering Kiss" disabled={off} value={d.powers || ""} onInput={e => { d.powers = e.currentTarget.value; save(); }} /></div>)}</div>
      {ed && <button class="btn small" type="button" onClick={() => set(() => { s.disc.push({ name: "", lvl: 1, powers: "" }); })}>Disziplin hinzufügen</button>}</Fold></Block>
    <Merits {...p} />
    <Goals {...p} />
    <XpLog {...p} />
    <History s={s} />
    <Block name="Notizen"><div class="grid3">{area("Touchstones & Convictions", "touchstones")}{area("Weitere Vorteile & Nachteile (Freitext)", "advantages", "Backgrounds, Merits, Flaws")}{area("Notizen", "notes")}</div></Block>
  </div>;
}

// Feste Statusleiste (UX-Review C2): Hunger, Willpower, Health bleiben beim Scrollen sichtbar, eine Darstellung für den Zustand am Tisch
function StatusStrip({ s }: { s: Sheet }) {
  const hm = (s.attr.Stamina || 0) + 3 + resilienceBonus(s), wm = (s.attr.Composure || 0) + (s.attr.Resolve || 0);
  const item = (name: string, track: number[], max: number) => { const k = counts(track, max); return <span><span class="eyebrow" aria-label={name + " " + (max - k.agg - k.sup) + " von " + max}>{name}</span><Boxes n={max} cls={damageClass(track)} /></span>; };
  return <div class="status-strip no-print" data-status-strip="1" role="group" aria-label="Zustand">
    <span><span class="eyebrow">Hunger</span><Boxes n={5} cls={i => i < s.hunger ? "hunger" : ""} /></span>
    {wm ? item("Willpower", s.wp, wm) : null}{item("Health", s.health, hm)}</div>;
}

const steps = (n: number) => Array.from({ length: n }, (_, i) => i);
function Condition({ s, ed, save, set, resonance }: SheetFormProps & { resonance: ComponentChildren }) {
  const hmax = (s.attr.Stamina || 0) + 3 + resilienceBonus(s), wmax = (s.attr.Composure || 0) + (s.attr.Resolve || 0);
  return <Block name="Zustand"><div class="panel"><div class="grid3 zs-groups">
    <div class="stack zs-group"><h4 data-max={hmax}>Health</h4><Track track={s.health} len={hmax} editable={ed} label="Health" onChange={a => set(() => { s.health = a; })} />
      <h4 data-max={wmax}>Willpower</h4><Track track={s.wp} len={wmax} editable={ed} label="Willpower" onChange={a => set(() => { s.wp = a; })} />
      <p class="muted expl" style="font-size:.82rem">Klick: leer → oberflächlich → schwer. Health = Stamina + 3 (+ Fortitude-Punkte, wenn „Resilience“ bei den Kräften steht), Willpower = Composure + Resolve.</p></div>
    <div class="stack zs-group"><h4 data-humanity={s.humanity} data-stains={s.stains}>Humanity · Stains</h4>
      <span class="boxes">{steps(10).map(i => <button key={i} type="button" class={i < s.humanity ? "hum" : i >= 10 - s.stains ? "stain" : ""} aria-label={i < s.humanity ? "Humanity " + (i + 1) : "Stain " + (10 - i)} disabled={!ed} onClick={() => set(() => { if (i < s.humanity) { s.humanity = s.humanity === i + 1 ? i : i + 1; s.stains = Math.min(s.stains, 10 - s.humanity); } else { const n = 10 - i; s.stains = s.stains === n ? n - 1 : n; } })} />)}</span>
      <div class="row"><button class="btn small" type="button" disabled={!ed} onClick={() => set(() => { s.stains = Math.max(0, s.stains - 1); })}>Stain −</button><button class="btn small" type="button" disabled={!ed} onClick={() => set(() => { s.stains = Math.min(10 - s.humanity, s.stains + 1); })}>Stain +</button></div>
      <h4>Hunger</h4><span class="boxes">{steps(5).map(i => <button key={i} type="button" class={i < s.hunger ? "hunger" : ""} aria-label={"Hunger " + (i + 1)} disabled={!ed} onClick={() => set(() => { s.hunger = s.hunger === i + 1 ? i : i + 1; })} />)}</span></div>
    <div class="stack zs-group"><div class="row"><NumField label="Blood Potency" id="n-bp" value={s.bp} min={0} max={10} disabled={!ed} onPick={n => { s.bp = n; save(); }} /></div>{resonance}</div>
  </div></div></Block>;
}

// Vorteile, Hintergründe und Nachteile: je eine eigene Kachel mit Einträgen und Punkten (Daten in s.merits, Feld "kind"; das Freitextfeld in den Notizen bleibt für Altes und Ergänzungen)
const KINDS = [["Vorteil", "Vorteile", "z. B. Ressourcen"], ["Hintergrund", "Hintergründe", "z. B. Kontakte"], ["Nachteil", "Nachteile", "z. B. Verfolgt"]] as const;
const kindOf = (m: Merit) => KINDS.some(k => k[0] === m.kind) ? m.kind : "Vorteil";
const noteOpen = new WeakSet<Merit>();   // aufgeklappte Beschreibungen (nur Anzeige, nicht im Bogen gespeichert)
function Merits({ s, ed, save, set }: SheetFormProps) {
  const [, redraw] = useState({}), withNote = s.merits.filter(m => ed || m.note), allOpen = withNote.every(m => noteOpen.has(m));
  const flip = (m: Merit, open: boolean) => { if (open === noteOpen.has(m)) return; if (open) noteOpen.add(m); else noteOpen.delete(m); redraw({}); };
  // Freitext je Eintrag (Beschreibung, Regelbezug): standardmäßig zu, jeder Block klappt einzeln auf
  const note = (m: Merit, i: number, kind: string) => <details class="merit-note" open={noteOpen.has(m)} onToggle={e => flip(m, e.currentTarget.open)}><summary>Beschreibung / Regelbezug</summary>
    <textarea id={"meritn-" + i} placeholder="Genauere Beschreibung, Regelbezug (z. B. Buchseite)" aria-label={"Beschreibung zu " + (m.name || kind)} disabled={!ed} value={m.note || ""} onInput={e => { m.note = e.currentTarget.value; save(); }} /></details>;
  return <Block name="Vorteile"><div class="stack">
    {withNote.length ? <div><button class="btn small" type="button" data-merit-toggle="1" onClick={() => withNote.forEach(m => flip(m, !allOpen))}>{allOpen ? "Alle zuklappen" : "Alle aufklappen"}</button></div> : null}
    <div class="grid3">{KINDS.map(([kind, title, ph]) => {
      const rows = s.merits.map((m, i) => ({ m, i })).filter(x => kindOf(x.m) === kind), total = rows.reduce((n, x) => n + (x.m.dots || 0), 0);
      return <Fold key={kind} class="panel stack" data-kind={kind} level={4} name={title} title={title + (rows.length ? " · " + total : "")}>
        {rows.length ? <div>{rows.map(({ m, i }) => <div key={i} class="disc merit">
          <input type="text" id={"merit-" + i} value={m.name || ""} placeholder={"Name, " + ph} disabled={!ed} aria-label={kind} onInput={e => { m.name = e.currentTarget.value; save(); }} />
          <Dots value={m.dots || 0} max={5} editable={ed} label={m.name || kind} onPick={v => set(() => { m.dots = v; })} />
          {ed ? <button class="btn small" type="button" aria-label={kind + " entfernen"} onClick={() => set(() => { s.merits.splice(i, 1); })}>✕</button> : <span />}
          {ed || m.note ? note(m, i, kind) : null}</div>)}</div> : ed ? null : <p class="muted">Noch keine Einträge.</p>}
        {ed && <div><button class="btn small" type="button" onClick={() => set(() => { s.merits.push({ name: "", kind, dots: 1 }); })}>{kind + " hinzufügen"}</button></div>}
      </Fold>;
    })}</div></div></Block>;
}

// Ziele und Vorhaben (seit 1.32.0): Ambition, Desire oder eigenes Ziel, mit Erledigt-Haken und Datum. Offene erscheinen in der Übersicht.
function Goals({ s, ed, set }: SheetFormProps) {
  const f = useFields({ text: "", kind: "Desire" });
  const sorted = s.goals.map((g, i) => ({ g, i })).sort((a, b) => (a.g.done ? 1 : 0) - (b.g.done ? 1 : 0));
  const check = (g: Goal, done: boolean) => set(() => { g.done = done; g.d = done ? today() : ""; });
  const add = () => {
    const t = f.values.text.trim(); if (!t) { toast("Bitte ein Ziel eintragen.", true); return; }
    set(() => { s.goals.push({ t: t.slice(0, 200), kind: f.values.kind, done: false, d: "" }); }); f.set({ text: "", kind: "Desire" });
  };
  return <Block name="Ziele" label="Ziele und Vorhaben" goals={s.goals.filter(g => !g.done).length}><Fold level={4} class="panel stack" title="Ziele und Vorhaben">
    {s.goals.length ? <div class="stack" style="gap:6px">{sorted.map(({ g, i }) => <div key={i} class={"goal row" + (g.done ? " done" : "")} style="align-items:center;gap:8px" data-goal={i}>
      <input type="checkbox" checked={!!g.done} disabled={!ed} style="width:auto" aria-label={"Erledigt: " + (g.t || "Ziel")} onChange={e => check(g, e.currentTarget.checked)} />
      <span class="badge">{g.kind || "Ziel"}</span><span class="goal-t" style="flex:1 1 200px">{g.t || ""}</span>
      {g.done && g.d ? <span class="mono muted" style="font-size:.84rem">{"erledigt " + fmtDate(g.d)}</span> : null}
      {ed && <button class="btn small" type="button" aria-label="Ziel entfernen" onClick={() => set(() => { s.goals.splice(i, 1); })}>✕</button>}</div>)}</div>
      : <p class="muted">Noch keine Ziele. Desires gelten meist für eine Nacht, Ambitionen für die ganze Chronik.</p>}
    {ed && <div class="row"><Field label="Neues Ziel" id="goal-text"><input type="text" id="goal-text" placeholder="z. B. Den Brief zurückholen" maxlength={200} {...f.bind("text")} /></Field>
      <Field label="Art" id="goal-kind" style="flex:0 1 150px"><select id="goal-kind" aria-label="Art des Ziels" {...f.bind("kind")}>{["Desire", "Ambition", "Ziel"].map(k => <option key={k} value={k}>{k}</option>)}</select></Field>
      <button class="btn small" type="button" style="align-self:flex-end" onClick={add}>Hinzufügen</button></div>}
  </Fold></Block>;
}

// ---------- XP ----------
// XP-Verlauf: jeder Eintrag verändert "XP gesamt" (erhalten) oder "XP ausgegeben". Mit XP-Abbuchung stellen nur ST die XP-Summen ein.
function XpLog({ s, ed, save, set, xp }: SheetFormProps) {
  const f = useFields({ amount: "1", kind: "spent", text: "" }), lock = xp.on && !S.isST, last = s.xplog.length - 1;
  const remove = (i: number) => set(() => { const x = s.xplog[i]; if (x.n > 0) s.xpTotal = Math.max(0, s.xpTotal - x.n); else s.xpSpent = Math.max(0, s.xpSpent + x.n); s.xplog.splice(i, 1); });
  const add = () => {
    const n = Math.floor(Number(f.values.amount)), gained = f.values.kind === "gained"; if (!(n >= 1 && n <= 999)) { toast("Bitte 1 bis 999 XP eintragen.", true); return; }
    set(() => { if (gained) s.xpTotal += n; else s.xpSpent += n; s.xplog.push({ d: today(), t: f.values.text.trim(), n: gained ? n : -n }); }); f.set({ amount: "1", kind: "spent", text: "" });
  };
  return <Block name="XP"><Fold level={4} class="panel stack" title="XP-Verlauf">
    <div class="row"><NumField label="XP gesamt" id="n-xpTotal" value={s.xpTotal} min={0} max={9999} disabled={!ed || lock} onPick={n => { s.xpTotal = n; save(); }} /><NumField label="XP ausgegeben" id="n-xpSpent" value={s.xpSpent} min={0} max={9999} disabled={!ed || lock} onPick={n => { s.xpSpent = n; save(); }} /></div>
    <div class="mono muted">{"XP frei: " + (s.xpTotal - s.xpSpent)}</div>
    {s.xplog.length ? <div class="xplog">{s.xplog.slice().reverse().map((x, ri) => <div key={last - ri} class="xprow"><span class="mono muted">{x.d ? fmtDate(x.d) : ""}</span>
      <span class="mono" style={"text-align:right;color:" + (x.n < 0 ? "var(--bad)" : "var(--ok)")}>{(x.n > 0 ? "+" : "") + x.n}</span><span>{x.t || ""}</span>
      {ed && !lock ? <button class="btn small" type="button" aria-label="XP-Eintrag entfernen" onClick={() => remove(last - ri)}>✕</button> : <span />}</div>)}</div>
      : <p class="muted">Noch keine Einträge. Jeder Eintrag rechnet XP gesamt oder XP ausgegeben mit.</p>}
    {ed && !lock && <div class="row"><Field label="XP" id="xl-amount" style="flex:0 1 100px"><input type="number" id="xl-amount" min={1} max={999} style="max-width:100px" {...f.bind("amount")} /></Field>
      <Field label="Art" id="xl-kind" style="flex:0 1 150px"><select id="xl-kind" aria-label="Art des Eintrags" {...f.bind("kind")}><option value="spent">ausgegeben</option><option value="gained">erhalten</option></select></Field>
      <Field label="Wofür" id="xl-text"><input type="text" id="xl-text" placeholder="wofür, z. B. Auspex 2" {...f.bind("text")} /></Field><button class="btn small" type="button" onClick={add}>Eintragen</button></div>}
  </Fold></Block>;
}

// XP-Buchung (seit 1.78.0): offene Steigerungen mit Kosten, Übernehmen und Verwerfen; der ST schaltet sie je Bogen ab
function XpPanel({ data, s, ed, xp }: SheetFormProps) {
  const freeOn = <button class="btn small" type="button" data-xp-free="on" disabled={!ed} onClick={() => xp.setFree(true)}>Freie Bearbeitung ohne XP einschalten</button>;
  if (!xp.on) return <div class="panel stack" data-xp-pending="free"><StBadge style="align-self:flex-start">Freie Bearbeitung</StBadge>
    <p class="muted expl" style="margin:0">Der Storyteller hat die Bearbeitung ohne XP freigegeben. Änderungen kosten nichts und werden nicht gebucht.</p>
    {S.isST && <div><button class="btn small" type="button" data-xp-free="off" disabled={!ed} onClick={() => xp.setFree(false)}>XP-Abbuchung wieder einschalten</button></div>}</div>;
  const p = pending(s, data.clan), ok = canBook(s, p), free = xpFree(s);
  if (!p.items.length && !p.problems.length) return <div data-xp-pending="none" class={S.isST ? "row" : undefined} style={S.isST ? "align-items:center;gap:10px" : undefined}>
    {S.isST && <>{freeOn}<span class="muted" style="font-size:.84rem">{"Sonst kostet jede Steigerung XP (frei: " + free + ")."}</span></>}</div>;
  return <div class="panel stack" data-xp-pending="open">
    <div class="row" style="align-items:center;justify-content:space-between"><h4 style="margin:0">Offene XP-Buchung</h4><span class="mono muted" data-xp-free-count="1">{"XP frei: " + free}</span></div>
    <div class="stack" style="gap:6px">
      <ul class="check-list">{p.items.map((x, i) => <li key={"i" + i} data-xp-item="1">{x.label} · <strong>{x.cost} XP</strong></li>)}{p.problems.map((x, i) => <li key={"p" + i} class="err">{x} (unter dem gebuchten Stand, nicht erlaubt)</li>)}</ul>
      <div class="mono">{"Summe " + p.total + " XP · danach frei " + (free - p.total)}</div>
      {!ok && <div class="notice bad" role="alert" data-xp-blocked="1">{p.problems.length ? "Werte unter dem gebuchten Stand lassen sich nicht buchen. Verwerfen stellt ihn wieder her." : "Nicht genug XP. Verwerfen oder weniger steigern."}</div>}
      {ed && <div class="row"><button class="btn primary small" type="button" data-xp-book="1" disabled={!ok || !p.items.length} onClick={xp.book}>{"Übernehmen (" + p.total + " XP abbuchen)"}</button><button class="btn small" type="button" data-xp-discard="1" onClick={xp.discard}>Verwerfen</button></div>}</div>
    {S.isST && <div>{freeOn}</div>}</div>;
}

// Änderungsprotokoll: wer hat wann steigerbare Werte geändert (Attribute, Fertigkeiten, Disziplinen, Vorteile, Humanity, XP). Neueste oben.
function History({ s }: { s: Sheet }) {
  const list = s.history.slice().reverse();
  return <details class="panel history-panel" data-sec="Änderungen" data-sheet-history={list.length}>
    <summary><h4 style="display:inline;margin:0">Änderungen am Bogen</h4><span class="muted" style="margin-left:8px">{list.length ? "(" + list.length + ")" : "(noch keine)"}</span></summary>
    {list.length ? <div class="stack" style="margin-top:8px;gap:8px">{list.map((e, i) => <div key={list.length - i} class="hist-entry">
      <div class="mono muted" style="font-size:.84rem">{fmtDateTime(e.d) + " · " + (S.profiles.get(e.by || "")?.role === "st" ? "Storyteller" : personName(e.by))}</div>
      <ul style="margin:2px 0 0;padding-left:20px">{(e.ch || []).map((t, k) => <li key={k}>{t}</li>)}</ul></div>)}</div>
      : <p class="muted expl" style="margin:8px 0 0">Hier erscheint, wer Attribute, Fertigkeiten, Disziplinen, Vorteile, Humanity oder XP geändert hat. Hunger, Health und Willpower stehen nicht im Protokoll.</p>}
  </details>;
}
