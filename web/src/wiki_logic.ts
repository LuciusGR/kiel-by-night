// Kiel by Night · Wiki: Verweise und Gliederung einer Seite. Reine Funktionen ohne DOM (tests/wiki_test.mjs).

// Alle Ziele von [[Seitentitel]] in einem Text, klein geschrieben, ohne Doppelte
export function linkTitles(text: string | null | undefined): Set<string> {
  const out = new Set<string>(), re = /(?<!\\)\[\[([^\]\n]+)\]\]/g; let m: RegExpExecArray | null;   // \[[ ist kein Verweis (Rückstrich, seit 1.32.0)
  while ((m = re.exec(String(text || "")))) out.add(m[1].trim().toLowerCase());
  return out;
}

// Seiten, die auf page verweisen (ohne die Seite selbst), nach Titel sortiert. pages: alle lesbaren Seiten (RLS filtert versteckte).
export function backlinksOf<P extends { id: string; title: string; body: string }>(pages: P[], page: P | null | undefined): P[] {
  if (!page) return [];
  const t = String(page.title || "").trim().toLowerCase();
  return pages.filter(p => p.id !== page.id && linkTitles(p.body).has(t)).sort((a, b) => a.title.localeCompare(b.title, "de"));
}

// Zwischenüberschriften ("# ", "## ", "### " am Zeilenanfang) in der Reihenfolge des Textes, mit Ebene 1 bis 3.
// Der Text bleibt ohne Formatierungszeichen: **fett**, *kursiv* und [[Verweis]] werden zu reinem Text.
export function headingsOf(text: string | null | undefined): { level: number; text: string }[] {
  return String(text || "").split("\n").map(l => /^(#{1,3})\s+(.+)$/.exec(l)).filter(m => m !== null)
    .map(m => ({ level: m[1].length, text: m[2].replace(/\[\[([^\]\n]+)\]\]/g, "$1").replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/\*([^*\s][^*\n]*?)\*/g, "$1").trim() }));
}
