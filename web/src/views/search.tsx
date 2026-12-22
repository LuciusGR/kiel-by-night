// Kiel by Night · Suche über alle Bereiche. Gesucht wird auf dem Server (Funktion public.search_all, Volltext mit deutschen
// Wortstämmen und Wortanfängen). Sie läuft mit den Rechten des Kontos (RLS): gefunden wird nur, was das Konto auch sehen darf.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { S, go, sb, setRoute } from "../core.ts";
import type { Database } from "../db.types.ts";
import { plainLinks } from "../lib.ts";
import { Empty, Fold, Head, registerPage, useLoad } from "../ui.tsx";

type Hit = Database["public"]["Functions"]["search_all"]["Returns"][number];

// Ausschnitt um den ersten Treffer, Treffer hervorgehoben
function Snippet({ text, words }: { text: string | null; words: string[] }) {
  const t = plainLinks(text).replace(/\s+/g, " ").trim(); if (!t) return null;
  const low = t.toLowerCase(), first = words.map(w => low.indexOf(w)).filter(i => i >= 0);
  const from = Math.max(0, (first.length ? Math.min(...first) : 0) - 50), part = t.slice(from, from + 170), lowPart = part.toLowerCase();
  const out: ComponentChildren[] = [];
  for (let i = 0; i < part.length;) {
    let best = -1, len = 0;
    for (const w of words) { const k = lowPart.indexOf(w, i); if (k >= 0 && (best < 0 || k < best)) { best = k; len = w.length; } }
    if (best < 0) { out.push(part.slice(i)); break; }
    out.push(part.slice(i, best), <mark>{part.slice(best, best + len)}</mark>); i = best + len;
  }
  return <div class="muted hit-text">{from > 0 ? "… " : ""}{out}{from + 170 < t.length ? " …" : ""}</div>;
}

const PER_GROUP = 40;
// Sprungziel je Trefferart
const OPEN: Record<string, (r: Hit) => void> = {
  "Charaktere": r => go("chars", { id: r.ref }),
  "Sessions": r => go("sessions", { session: r.ref_num }),
  "Session-Notizen": r => go("sessions", { session: r.ref_num }),
  "Wiki": r => go("wiki", { page: r.ref }),
  "Dokumente": r => go("docs", { focus: r.ref }),
  "Spielerkarte": r => go("map", { focus: r.ref }),
  "Private Notizen": r => S.isST ? go("st", { tab: "private" }) : go("private", { id: r.ref }),
  "ST-Karte": r => go("st", { tab: "map", focus: r.ref }),
  "Szenen": r => r.ref_num == null ? go("scenes") : go("sessions", { session: r.ref_num }),
};

type Result = { note: string; class?: string } | { words: string[]; groups: [string, { total: number; list: Hit[] }][] };
async function search(q: string): Promise<Result> {
  const term = q.trim();
  if (term.length < 2) return { note: "Mindestens zwei Zeichen eingeben. Mehrere Wörter müssen alle vorkommen." };
  const { data, error } = await sb.rpc("search_all", { q: term, per_group: PER_GROUP });
  if (error) return { note: "Die Suche ist gerade nicht erreichbar. Bitte später noch einmal versuchen." };
  if (!data || !data.length) return { note: "Nichts gefunden für „" + term + "“." };
  const groups = new Map<string, { total: number; list: Hit[] }>(); // Reihenfolge der Gruppen bestimmt der Server
  for (const r of data) { const g = groups.get(r.grp); if (g) g.list.push(r); else groups.set(r.grp, { total: Number(r.total) || 0, list: [r] }); }
  return { words: term.toLowerCase().split(/\s+/).filter(Boolean), groups: [...groups] };
}

function Search() {
  const [q, setQ] = useState(String(S.arg?.q || "")), [result, setResult] = useState<Result>({ note: "Wird gesucht …", class: "muted" });
  const input = useRef<HTMLInputElement>(null), timer = useRef(0), seq = useRef(0);
  const run = async (term: string) => { const mine = ++seq.current, r = await search(term); if (mine === seq.current) setResult(r); }; // sonst ist eine neuere Eingabe schon unterwegs
  const ready = useLoad(() => run(q));
  useEffect(() => { if (ready && !matchMedia("(pointer:coarse)").matches) input.current?.focus(); }, [ready]); // am Handy keine Tastatur ungefragt öffnen
  useEffect(() => () => clearTimeout(timer.current), []);
  const type = (value: string) => {
    setQ(value); clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setRoute(value.trim() ? { q: value.trim() } : null, false, "search"); run(value); }, 250);
  };
  const hits = "groups" in result ? result.groups.reduce((n, [, g]) => n + g.total, 0) : 0;
  return <>
    <Head title="Suche" text={"Durchsucht Charaktere, Sessions, Notizen, Wiki, Dokumente und die Spielerkarte" + (S.isST ? ", als Storyteller auch Szenen und die ST-Karte" : "") + ". Du findest nur, was du auch sehen darfst."} />
    <div class="field" style="max-width:520px;margin-bottom:16px"><input type="search" id="search-q" ref={input} value={q} placeholder="Name, Ort, Stichwort …" autocomplete="off" aria-label="Suchbegriff" onInput={e => type(e.currentTarget.value)} /></div>
    <div class="stack" aria-live="polite">{"note" in result ? (result.class ? <div class={result.class}>{result.note}</div> : <Empty>{result.note}</Empty>) : <>
      <p class="muted" data-hits={String(hits)}>{hits + " Treffer"}</p>
      {result.groups.map(([g, { total, list }]) => <Fold as="section" key={g} class="panel stack" data-group={g} name={g + " " + total} title={<>{g + " "}<span class="muted mono" style="font-size:.9rem">{total}</span></>}>
        {list.map(r => <div class="hit"><button class="linkbtn" type="button" onClick={() => OPEN[g]?.(r)}>{r.title}</button>{r.sub && <span class="muted">{" · " + r.sub}</span>}<Snippet text={r.snippet} words={result.words} /></div>)}
        {total > list.length && <p class="muted">{"Weitere " + (total - list.length) + " Treffer, bitte genauer suchen."}</p>}</Fold>)}</>}</div></>;
}
registerPage("search", Search);
