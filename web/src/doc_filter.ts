// Kiel by Night · Ordner und Tags der Dokumente (seit 1.63.0), reine Logik ohne Oberfläche.
// Ordner ist ein einzelner Name, Tags eine Liste; beides frei wählbar. Der Filterwert "\u0000" bedeutet "ohne Ordner".
export const NO_FOLDER = "\u0000";
export const parseTags = (txt: string | null | undefined): string[] => { const seen = new Set<string>(), out: string[] = []; for (const raw of String(txt || "").split(",")) { const t = raw.trim().replace(/\s+/g, " ").slice(0, 30); if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t); } } return out.slice(0, 12); };
export const docMatches = (x: { folder?: string | null; tags?: string[] | null }, flt: { folder: string; tags: string[] }): boolean => (!flt.folder || (flt.folder === NO_FOLDER ? !x.folder : x.folder === flt.folder)) && flt.tags.every(t => (x.tags || []).some(y => y.toLowerCase() === t.toLowerCase()));
// Tag-Vorschläge beim Tippen (seit 1.118.0): Das Fragment nach dem letzten Komma wird gegen die vorhandenen Tags geprüft.
// Schon eingetragene Tags (ohne Groß-/Kleinschreibung) werden nicht noch einmal angeboten; Treffer am Wortanfang kommen zuerst.
export const tagSuggestions = (txt: string, all: string[], max = 6): string[] => {
  const cut = txt.lastIndexOf(","), frag = txt.slice(cut + 1).trim().toLowerCase();
  const used = new Set(txt.slice(0, cut + 1).split(",").map(t => t.trim().toLowerCase()).filter(Boolean));
  const free = all.filter(t => !used.has(t.toLowerCase()) && t.toLowerCase() !== frag);
  const hits = frag ? free.filter(t => t.toLowerCase().includes(frag)) : free;
  return [...hits.filter(t => t.toLowerCase().startsWith(frag)), ...hits.filter(t => !t.toLowerCase().startsWith(frag))].slice(0, max);
};
// Ersetzt das Fragment nach dem letzten Komma durch den gewählten Tag und hängt ", " an, damit gleich der nächste getippt werden kann.
export const applyTag = (txt: string, tag: string): string => { const cut = txt.lastIndexOf(","); return (cut < 0 ? "" : txt.slice(0, cut + 1).replace(/\s*$/, " ")) + tag + ", "; };
// Ordner ist ein einzelner Name: das ganze Feld ist das Fragment, kein Komma-Verfahren.
export const folderSuggestions = (txt: string, all: string[], max = 6): string[] => {
  const frag = txt.trim().toLowerCase(), hits = all.filter(t => t.toLowerCase() !== frag && (!frag || t.toLowerCase().includes(frag)));
  return [...hits.filter(t => t.toLowerCase().startsWith(frag)), ...hits.filter(t => !t.toLowerCase().startsWith(frag))].slice(0, max);
};
