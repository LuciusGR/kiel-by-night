// Kiel by Night · Anleitung: zeigt docs/Benutzerhandbuch.md live aus dem GitHub-Repository
// Die Seite enthält keinen Anleitungstext. Sie lädt das Handbuch bei jedem Aufruf von GitHub (main) und baut es
// aus Markdown als Elemente auf (HTML wird nie geparst, keine Fremdbibliothek). Die letzte geladene Fassung liegt als Rückfall im Browser.
import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import { fmtDateTime, store } from "../lib.ts";
import { Head, registerPage, useLoad } from "../ui.tsx";

const MANUAL = "https://raw.githubusercontent.com/LuciusGR/kiel-by-night/main/docs/Benutzerhandbuch.md";
const CACHE_KEY = "kbn-manual";

// ---------- Markdown → Elemente ----------
const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>]*[^\s<>.,;:!?)"'“”„])/g;
const Link = ({ href, children }: { href: string; children: ComponentChildren }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

// Nur http(s)-Adressen werden zu Links. Relative Pfade (Verweise auf andere Dateien im Repository) und alles andere
// (javascript:, data:, #…) bleiben Text, damit die Anleitung nicht auf das Repository verweist.
function inline(text: string): ComponentChildren[] {
  const out: ComponentChildren[] = []; let i = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > i) out.push(text.slice(i, m.index));
    const [all, code, bold, label, target, url] = m;
    out.push(code != null ? <code>{code}</code> : bold != null ? <strong>{inline(bold)}</strong> : url != null ? <Link href={url}>{url}</Link> : /^https?:\/\//i.test(target) ? <Link href={target}>{inline(label)}</Link> : label);
    i = m.index + all.length;
  }
  if (i < text.length) out.push(text.slice(i));
  return out;
}

const RE_HEAD = /^(#{1,6})\s+(.*?)\s*#*\s*$/, RE_ITEM = /^(\s*)([-*+]|\d+\.)\s+(.*)$/, RE_FENCE = /^```/, RE_HR = /^\s*([-*_])(\s*\1){2,}\s*$/;
const RE_SEP = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const isTableLine = (l: string) => /^\s*\|/.test(l);
const isBlockStart = (l: string) => RE_HEAD.test(l) || RE_ITEM.test(l) || RE_FENCE.test(l) || RE_HR.test(l) || isTableLine(l) || /^>/.test(l);
const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());

// Aufzählung mit Verschachtelung über die Einrückung
interface Item { indent: number; ordered: boolean; start: number; text: string }
interface ListTree { indent: number; ordered: boolean; start: number; items: { text: string; sub: ListTree[] }[] }
function listTree(items: Item[]): ListTree {
  const list = (it: Item): ListTree => ({ indent: it.indent, ordered: it.ordered, start: it.start, items: [] });
  const root = list(items[0]), stack = [root];
  for (const it of items) {
    while (stack.length > 1 && it.indent < stack[stack.length - 1].indent) stack.pop();
    let top = stack[stack.length - 1]; const last = top.items[top.items.length - 1];
    if (it.indent > top.indent && last) { top = list(it); last.sub.push(top); stack.push(top); }
    top.items.push({ text: it.text, sub: [] });
  }
  return root;
}
function List({ list, root }: { list: ListTree; root?: boolean }) {
  const kids = list.items.map(x => <li>{inline(x.text)}{x.sub.map(s => <List list={s} />)}</li>);
  return list.ordered ? <ol start={root && list.start > 1 ? list.start : undefined}>{kids}</ol> : <ul>{kids}</ul>;
}

// Liefert die Elemente des Dokuments und die Gliederung (Überschriften der Ebene 2, auf der Seite h3)
function parseMarkdown(md: string): { nodes: ComponentChildren[]; toc: string[] } {
  const lines = md.replace(/\r\n?/g, "\n").split("\n"), nodes: ComponentChildren[] = [], toc: string[] = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const hm = RE_HEAD.exec(line);
    if (hm) {
      i++;
      if (hm[1].length === 1) continue; // Titel der Datei: die Seite hat ihre eigene Kopfzeile
      const H = hm[1].length === 2 ? "h3" : hm[1].length === 3 ? "h4" : "h5";
      if (H === "h3") toc.push(hm[2].replace(/[`*]/g, ""));
      nodes.push(<H>{inline(hm[2])}</H>);
    } else if (RE_FENCE.test(line)) {
      const buf: string[] = [];
      for (i++; i < lines.length && !RE_FENCE.test(lines[i]); i++) buf.push(lines[i]);
      i++; nodes.push(<pre><code>{buf.join("\n")}</code></pre>);
    } else if (RE_HR.test(line)) { nodes.push(<hr />); i++; }
    else if (isTableLine(line) && i + 1 < lines.length && RE_SEP.test(lines[i + 1])) {
      const rows: string[][] = [];
      for (i += 2; i < lines.length && isTableLine(lines[i]); i++) rows.push(cells(lines[i]));
      nodes.push(<div class="table-wrap"><table><thead><tr>{cells(line).map(c => <th>{inline(c)}</th>)}</tr></thead><tbody>{rows.map(r => <tr>{r.map(c => <td>{inline(c)}</td>)}</tr>)}</tbody></table></div>);
    } else if (/^>/.test(line)) {
      const buf: string[] = [];
      for (; i < lines.length && /^>/.test(lines[i]); i++) buf.push(lines[i].replace(/^>\s?/, ""));
      nodes.push(<blockquote><p>{inline(buf.join(" "))}</p></blockquote>);
    } else if (RE_ITEM.test(line)) {
      const items: Item[] = [];
      for (; i < lines.length; i++) {
        const l = lines[i], im = RE_ITEM.exec(l);
        if (im) items.push({ indent: im[1].replace(/\t/g, "  ").length, ordered: /\d/.test(im[2]), start: parseInt(im[2], 10) || 1, text: im[3] });
        else if (l.trim() && /^\s+\S/.test(l) && !RE_HR.test(l)) items[items.length - 1].text += " " + l.trim(); // Fortsetzungszeile
        else break;
      }
      nodes.push(<List list={listTree(items)} root />);
    } else {
      const buf: string[] = [];
      for (; i < lines.length && lines[i].trim() && !(buf.length && isBlockStart(lines[i])); i++) buf.push(lines[i].trim());
      nodes.push(<p>{inline(buf.join(" "))}</p>);
    }
  }
  return { nodes, toc };
}

// ---------- Laden ----------
type Manual = { text: string; cachedAt?: number } | { error: Error };
function readCache(): { at: number; text: string } | null {
  try { const c = JSON.parse(store(CACHE_KEY) || "null"); return c && typeof c.text === "string" ? c : null; } catch (_) { return null; }
}
async function loadManual(): Promise<Manual> {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(MANUAL, { cache: "no-cache", signal: ctl.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const text = await r.text();
    if (!/^#\s/m.test(text)) throw new Error("Datei ist kein Handbuch");
    store(CACHE_KEY, JSON.stringify({ at: Date.now(), text }));
    return { text };
  } catch (e) {
    const c = readCache();
    return c ? { text: c.text, cachedAt: c.at } : { error: e as Error };
  } finally { clearTimeout(timer); }
}

// ---------- Ansicht ----------
function ManualView() {
  const [manual, setManual] = useState<Manual | null>(null), [busy, setBusy] = useState(true), article = useRef<HTMLElement>(null);
  const load = async () => { setBusy(true); setManual(await loadManual()); setBusy(false); };
  useLoad(load);
  const doc = manual && "text" in manual ? parseMarkdown(manual.text) : null;
  return <>
    <Head title="Anleitung" text="Das Benutzerhandbuch der Seite. Es wird live aus dem Repository geladen und ist deshalb immer auf dem neuesten Stand."><button class="btn small" type="button" disabled={busy} onClick={load}>Neu laden</button></Head>
    <div>{!manual ? <div class="muted">Anleitung wird geladen …</div>
      : "error" in manual ? <div class="notice bad">{"Die Anleitung konnte nicht geladen werden (" + (manual.error.name === "AbortError" ? "Zeitüberschreitung" : manual.error.message) + "). Bitte „Neu laden“ drücken oder später noch einmal versuchen."}</div>
      : doc && <>{manual.cachedAt && <div class="notice" style="margin-bottom:14px">{"Die Anleitung lässt sich gerade nicht aktuell laden. Angezeigt wird die Fassung vom " + fmtDateTime(manual.cachedAt) + "."}</div>}
        <div class="split">{doc.toc.length ? <details class="panel toc" open={window.innerWidth > 860}><summary>Inhalt</summary>
          <div class="list">{doc.toc.map((t, i) => <button type="button" onClick={() => article.current?.querySelectorAll("h3")[i]?.scrollIntoView({ behavior: "smooth", block: "start" })}><span>{t}</span></button>)}</div></details> : <div />}
          <article class="article manual-body" ref={article}>{doc.nodes}</article></div></>}</div></>;
}
registerPage("manual", ManualView);
