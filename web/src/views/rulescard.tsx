// Kiel by Night · Regelkarte im Spielabend (nur Storyteller): V5-Regeln aus dem Brain nachschlagen, Suche über alle Regelseiten, Quelle mit Buch und Seite.
// Die Seiten stehen in der Tabelle brain_cache (nur Storyteller; der Workflow „Brain-Cache“ im Brain-Repo füllt sie) und werden erst beim ersten Suchen geladen (rund 1 MB).
import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import { sb } from "../core.ts";
import { blocks, parseLink, searchRules, sourceLine } from "../rules_logic.ts";
import type { RulePage } from "../types.ts";
import { Field, Fold } from "../ui.tsx";
import { Formatted } from "../wikilinks.tsx";

const CHIPS = ["Hunger", "Rouse Check", "Frenzy", "Willenskraft", "Kampf", "Disziplin"];
interface Rules { pages: RulePage[]; bySlug: Map<string, RulePage> }
let loaded: Rules | null = null; // je Seitenaufruf der Website, nicht dauerhaft gespeichert

async function loadRules(): Promise<Rules> {
  const { data, error } = await sb.from("brain_cache").select("rules:payload->rules").eq("id", 1).maybeSingle();
  const pages = ((data && data.rules) || []) as unknown as RulePage[];
  if (error || !pages.length) throw new Error("Regeln konnten nicht gelesen werden" + (error ? ": " + error.message : ": Es sind noch keine da.") + " (Workflow „Brain-Cache“ im Brain-Repo muss gelaufen sein)");
  return { pages, bySlug: new Map(pages.map(p => [p.slug, p])) };
}

function RulesPage({ page, rules, onOpen, onBack }: { page: RulePage; rules: Rules; onOpen: (slug: string) => void; onBack: () => void }) {
  const link = (raw: string): ComponentChildren => {
    const { slug, label } = parseLink(raw, rules.bySlug);
    return rules.bySlug.has(slug) ? <button class="wlink" type="button" data-rules-link={slug} title="Regelseite öffnen" onClick={() => onOpen(slug)}>{label}</button>
      : <span class="wlink missing" title="Seite nicht in der Regelkarte">{label}</span>;
  };
  const Cell = ({ text }: { text: string }) => <span><Formatted text={text} link={link} /></span>;
  return <article class="stack" data-rules-page={page.slug}>
    <div class="row" style="align-items:center;justify-content:space-between">
      <button class="btn small" type="button" data-rules-back="1" onClick={onBack}>← Zurück</button><span class="badge">{page.kategorie}</span></div>
    <h4 style="margin:0;font-size:1.25rem">{page.titel}</h4>
    <p class="muted" style="margin:0;font-size:.86rem" data-rules-source="1">{"Quelle: " + sourceLine(page) + (page.status === "entwurf" ? " · Entwurf im Brain, noch nicht geprüft" : "")}</p>
    <div class="rules-body stack">{blocks(page.text).map(b => b.t === "table"
      ? <div class="table-wrap"><table class="rules-table">
        {b.head && <thead><tr>{b.head.map(c => <th scope="col"><Cell text={c} /></th>)}</tr></thead>}
        <tbody>{b.rows.map(r => <tr>{r.map(c => <td><Cell text={c} /></td>)}</tr>)}</tbody></table></div>
      : <div class="pre"><Formatted text={b.text} link={link} /></div>)}</div>
  </article>;
}

export function RulesCard() {
  const [text, setText] = useState(""), [query, setQuery] = useState(""), [stack, setStack] = useState<string[]>([]); // stack: geöffnete Seiten (Zurück-Knopf)
  const [phase, setPhase] = useState<"idle" | "loading" | "ready">(loaded ? "ready" : "idle"), [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), pending = useRef<Promise<void> | null>(null);
  const ensure = (): Promise<void> => {
    if (loaded || error) return Promise.resolve();
    if (!pending.current) { setPhase("loading"); pending.current = loadRules().then(r => { loaded = r; }, (e: Error) => setError(e.message)).then(() => setPhase("ready")); }
    return pending.current;
  };
  const run = (q: string) => { setStack([]); setQuery(q.trim()); };
  const open = (slug: string) => setStack(s => s[s.length - 1] === slug ? s : [...s, slug]);

  let body: ComponentChildren = null;
  const page = loaded?.bySlug.get(stack[stack.length - 1]);
  if (error) body = <div class="notice bad" role="alert">{error}</div>;
  else if (loaded && page) body = <RulesPage page={page} rules={loaded} onOpen={slug => { if (loaded?.bySlug.has(slug)) open(slug); }} onBack={() => setStack(s => s.slice(0, -1))} />;
  else if (!loaded) body = phase === "idle" ? null : <p class="muted">Lädt …</p>;
  else if (!query) body = phase === "idle" ? null : <p class="muted" style="margin:0">{loaded.pages.length + " Regelseiten. Suchwort eintippen oder ein Stichwort antippen."}</p>;
  else {
    const hits = searchRules(loaded.pages, query);
    body = hits.length ? <ul class="rules-hits" style="list-style:none;margin:0;padding:0">{hits.map(x => <li key={x.page.slug}>
      <button class="rules-hit" type="button" data-rules-hit={x.page.slug} onClick={() => setStack([x.page.slug])}>
        <strong>{x.page.titel}</strong><span class="muted">{" · " + x.page.kategorie}</span><span class="muted rules-src">{sourceLine(x.page)}</span><span class="rules-snip">{x.snippet}</span></button></li>)}</ul>
      : <p class="muted" data-rules-none="1">{"Nichts gefunden für „" + query + "“. Anderes Wort oder weniger Wörter versuchen."}</p>;
  }
  return <Fold title="Regelkarte" class="panel stack" data-play-rules="1">
    <Field label="V5-Regeln nachschlagen" id="rules-q">
      <input type="search" id="rules-q" placeholder="z. B. Hunger, Frenzy, Rouse" autocomplete="off" aria-describedby="rules-hint" value={text} onFocus={ensure}
        onInput={async e => { const q = e.currentTarget.value; setText(q); await ensure(); clearTimeout(timer.current); timer.current = setTimeout(() => run(q), 120); }}
        onKeyDown={e => { if (e.key === "Enter") { const q = e.currentTarget.value; clearTimeout(timer.current); ensure().then(() => run(q)); } }} /></Field>
    <div class="chips" role="group" aria-label="Häufige Stichworte">{CHIPS.map(c => <button key={c} class="chip" type="button" data-rules-chip={c} onClick={async () => { setText(c); await ensure(); run(c); }}>{c}</button>)}</div>
    <div class="rules-out" aria-live="polite">{body}</div>
    <p class="muted expl" id="rules-hint" style="font-size:.84rem;margin:0">Nur für dich. Die Seiten stammen aus dem Brain, jede mit Buch und Seite.</p>
  </Fold>;
}
