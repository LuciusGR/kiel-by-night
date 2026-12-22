// Kiel by Night · Schlichte Formatierung und Verweise [[Seitentitel]] (Wiki, Session-Notizen, Zusammenfassungen, private Notizen)
import { render } from "preact";
import type { ComponentChildren, JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import { sb, go } from "./core.ts";

let cache: Map<string, string> | null = null, loadedAt = 0;
export function forgetWikiTitles(): void { cache = null; }
// Titel → Seite. RLS blendet versteckte Seiten für Spieler aus, ein Verweis darauf erscheint dann als "existiert noch nicht".
export async function wikiTitles(): Promise<Map<string, string>> {
  if (cache && Date.now() - loadedAt < 60000) return cache;
  const { data, error } = await sb.from("wiki_pages").select("id, title");
  if (error) return cache || new Map();
  cache = new Map(data.map(p => [String(p.title).toLowerCase(), p.id])); loadedAt = Date.now();
  return cache;
}

// ---------- Schlichte Formatierung ----------
// Zeilenumbrüche bleiben, wie sie getippt wurden. Zusätzlich:
//   **fett**, *kursiv*, [[Seitentitel]] im Text
//   Zeilen mit "# ", "## " oder "### " am Anfang sind Zwischenüberschriften, Zeilen mit "- " oder "* " Aufzählungspunkte
//   Ein Rückstrich davor hebt die Wirkung auf (seit 1.32.0): \*so\* bleibt mit Sternchen, \# am Zeilenanfang bleibt Raute, \[[ bleibt Text.
//   Die Zeichen werden dafür vor dem Deuten durch Platzhalter aus dem privaten Unicode-Bereich ersetzt und danach zurückgesetzt.
const ESC: Record<string, string> = { "*": "\uE001", "#": "\uE002", "[": "\uE003", "-": "\uE004", "\\": "\uE005" };
const UNESC = Object.fromEntries(Object.entries(ESC).map(([k, v]) => [v, k]));
const escapeMarks = (line: string) => line.replace(/\\([*#[\-\\])/g, (_, c: string) => ESC[c]);
const unescapeMarks = (s: string) => s.replace(/[\uE001-\uE005]/g, c => UNESC[c]);
const INLINE = /\[\[([^\]\n]+)\]\]|\*\*([^*\n]+)\*\*|\*([^*\s][^*\n]*?)\*/g;
export type LinkFor = (title: string) => ComponentChildren;   // liefert die Darstellung eines Verweises
function inline(line: string, link: LinkFor): ComponentChildren[] {
  const out: ComponentChildren[] = []; let i = 0;
  for (const m of line.matchAll(INLINE)) {
    if (m.index > i) out.push(unescapeMarks(line.slice(i, m.index)));
    out.push(m[1] != null ? link(unescapeMarks(m[1].trim())) : m[2] != null ? <strong>{unescapeMarks(m[2])}</strong> : <em>{unescapeMarks(m[3])}</em>);
    i = m.index + m[0].length;
  }
  if (i < line.length) out.push(unescapeMarks(line.slice(i)));
  return out;
}
// Text mit Formatierung; link bestimmt, wie Verweise aussehen
export function Formatted({ text, link }: { text: string | null | undefined; link: LinkFor }) {
  const lines = String(text || "").split("\n").map(escapeMarks);
  return <>{lines.map((line, n) => {
    const hd = /^(#{1,3})\s+(.+)$/.exec(line), li = /^[-*]\s+(.+)$/.exec(line);
    if (hd) return <span class={"fmt-h fmt-h" + hd[1].length} role="heading" aria-level={hd[1].length + 3}>{inline(hd[2], link)}</span>;
    if (li) return <span class="fmt-li">{inline(li[1], link)}</span>;
    return <>{inline(line, link)}{n < lines.length - 1 ? "\n" : null}</>;
  })}</>;
}
export const WikiLink = ({ title, onOpen, hint }: { title: string; onOpen: (() => void) | null; hint?: string }) => onOpen
  ? <button class="wlink" type="button" title={hint} onClick={onOpen}>{title}</button>
  : <span class="wlink missing" title="Seite existiert noch nicht">{title}</span>;

// Text mit Formatierung und Verweisen. Er steht sofort da (Verweise zunächst als Text), die Links folgen nach dem Laden der Titel.
export function RichText({ text, class: cls = "pre", ...rest }: Omit<JSX.IntrinsicElements["div"], "children"> & { text: string | null | undefined }) {
  const [titles, setTitles] = useState<Map<string, string> | null>(null), linked = !!text && text.includes("[[");
  useEffect(() => { if (!linked) return; let gone = false; wikiTitles().then(t => { if (!gone) setTitles(t); }).catch(() => {}); return () => { gone = true; }; }, [text]);
  return <div class={cls} {...rest}><Formatted text={text} link={t => {
    if (!titles) return t;
    const id = titles.get(t.toLowerCase());
    return <WikiLink title={t} hint="Wiki-Seite öffnen" onOpen={id ? () => go("wiki", { page: id }) : null} />;
  }} /></div>;
}
// Übergang für noch nicht umgestellte Bereiche
export function richText(text: string | null | undefined, attrs?: JSX.IntrinsicElements["div"]): HTMLElement {
  const box = document.createElement("div"); render(<RichText {...attrs} text={text} />, box);
  return box.firstElementChild as HTMLElement;
}
