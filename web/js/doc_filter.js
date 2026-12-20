// Kiel by Night · Ordner und Tags der Dokumente (seit 1.61.0), reine Logik ohne Oberfläche.
// Ordner ist ein einzelner Name, Tags eine Liste; beides frei wählbar. Der Filterwert "\u0000" bedeutet "ohne Ordner".
export const NO_FOLDER = "\u0000";
export const parseTags = txt => { const seen = new Set(), out = []; for (const raw of String(txt || "").split(",")) { const t = raw.trim().replace(/\s+/g, " ").slice(0, 30); if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t); } } return out.slice(0, 12); };
export const docMatches = (x, flt) => (!flt.folder || (flt.folder === NO_FOLDER ? !x.folder : x.folder === flt.folder)) && flt.tags.every(t => (x.tags || []).some(y => y.toLowerCase() === t.toLowerCase()));
