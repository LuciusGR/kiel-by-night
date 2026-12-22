// Kiel by Night · Regelkarte im Spielabend: Suche und Aufbereitung der V5-Regelseiten aus dem Brain. Reine Funktionen ohne DOM (tests/rules_test.mjs).
// Eine Seite: { slug, titel, kategorie, quellen: [string], stand, status, text } (Markdown aus dem Brain, Verweise als [[slug]] oder [[slug|Text]]).

// Klein, ohne Akzente und Umlautpunkte, ß als ss: „Willenskraft“ findet man auch als „willenskraft“ oder „Willenskraft“ ohne Umlaut-Sorgen.
export const norm = s => String(s ?? "").toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const tokens = q => norm(q).split(/[^a-z0-9]+/).filter(t => t.length >= 2);

// Verweis [[slug]] oder [[slug|Text]] → { slug, label }. Ohne Text steht der Titel der Zielseite (byslug), sonst der Slug.
export function parseLink(raw, bySlug) {
  const [slug, ...rest] = String(raw).split("|"), s = slug.trim(), alias = rest.join("|").trim();
  return { slug: s, label: alias || (bySlug && bySlug.get(s) && bySlug.get(s).titel) || s };
}

// Ein Text ohne Markdown-Zeichen für Vorschau und Suche
export function plain(text) {
  return String(text ?? "").replace(/\[\[([^\]|\n]+)\|([^\]\n]+)\]\]/g, "$2").replace(/\[\[([^\]\n]+)\]\]/g, "$1")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/(^|\s)\*([^*\s][^*\n]*?)\*/g, "$1$2").replace(/^#{1,6}\s+/gm, "").replace(/\|/g, " ").replace(/^[-: ]{3,}$/gm, " ").replace(/\s+/g, " ").trim();
}

// Ein Ausschnitt um die erste Fundstelle eines Suchworts (≈ len Zeichen)
export function snippet(text, toks, len = 150) {
  const p = plain(text), n = norm(p);
  let at = -1;
  for (const t of toks) { const i = n.indexOf(t); if (i >= 0 && (at < 0 || i < at)) at = i; }
  if (at < 0) return p.slice(0, len) + (p.length > len ? " …" : "");
  const from = Math.max(0, at - 40), to = Math.min(p.length, from + len);
  return (from > 0 ? "… " : "") + p.slice(from, to) + (to < p.length ? " …" : "");
}

// Alle Suchwörter müssen vorkommen (Titel, Kategorie, Quellen oder Text). Treffer im Titel zählen am meisten, danach Überschriften, dann der Text.
// Gibt höchstens limit Treffer zurück: [{ page, score, snippet }], beste zuerst, bei gleicher Punktzahl nach Titel.
export function searchRules(pages, query, limit = 12) {
  const toks = tokens(query);
  if (!toks.length) return [];
  const out = [];
  for (const page of pages) {
    const title = norm(page.titel), cat = norm(page.kategorie), src = norm((page.quellen || []).join(" ")), body = norm(plain(page.text));
    const heads = norm((String(page.text).match(/^#{1,6}\s+.+$/gm) || []).join(" "));
    let score = 0, ok = true;
    for (const t of toks) {
      let s = 0;
      if (title === t) s += 60; else if (title.startsWith(t)) s += 30; else if (title.includes(t)) s += 20;
      if (heads.includes(t)) s += 8;
      if (cat.includes(t)) s += 3;
      if (src.includes(t)) s += 2;
      const hits = body.split(t).length - 1;
      if (hits) s += Math.min(hits, 10);
      if (!s) { ok = false; break; }
      score += s;
    }
    if (ok) out.push({ page, score, snippet: snippet(page.text, toks) });
  }
  return out.sort((a, b) => b.score - a.score || a.page.titel.localeCompare(b.page.titel, "de")).slice(0, limit);
}

// Quellenzeile für die Anzeige: Buch und Seite wie im Brain (z. B. „V5 Grundregelwerk S. 120“), sonst ein Hinweis
export const sourceLine = page => (page.quellen && page.quellen.length) ? page.quellen.join(" · ") : "Quelle nicht angegeben";

// Markdown-Text in Blöcke: { t: "h", level, text } | { t: "table", head: [..], rows: [[..]] } | { t: "text", text }
// Tabellen: Zeilen, die mit | beginnen; die zweite Zeile (---) trennt die Kopfzeile. Alles andere bleibt Text mit Überschriften und Listen für formatInto.
export function blocks(text) {
  const lines = String(text ?? "").replace(/\r\n/g, "\n").split("\n"), out = [];
  let buf = [];
  const flush = () => { const t = buf.join("\n").replace(/^\n+|\n+$/g, ""); if (t) out.push({ t: "text", text: t }); buf = []; };
  const cells = l => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, "|"));
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\|/.test(lines[i])) {
      flush(); const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
      i--;
      const sep = rows.length > 1 && rows[1].every(c => /^:?-{2,}:?$/.test(c));
      out.push({ t: "table", head: sep ? rows[0] : null, rows: sep ? rows.slice(2) : rows });
    } else buf.push(lines[i]);
  }
  flush();
  return out;
}
