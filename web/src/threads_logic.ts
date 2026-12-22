// Kiel by Night · Fäden der Szenen: Schreibweisen zusammenfassen, ähnliche finden, umbenennen. Reine Funktionen (tests/threads_test.mjs).

type HasThreads = { id?: string; threads?: string[] | null };
export interface Thread<S extends HasThreads = HasThreads> { key: string; title: string; variants: string[]; scenes: S[] }

// Schlüssel eines Fadens: klein, Umlaute ausgeschrieben, ohne Anführungszeichen und Satzzeichen am Ende, Leerraum zusammengefasst.
// "Der „Brief“ " und "der brief." sind derselbe Faden.
export function threadKey(t: string | null | undefined): string {
  return String(t || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/["„“”‚‘’'«»]/g, "").replace(/\s+/g, " ").trim().replace(/[.!?:;,]+$/, "").trim();
}

// Fäden über alle Szenen. Je Faden: key, title (häufigste Schreibweise, bei Gleichstand die erste), variants (alle Schreibweisen), scenes.
export function groupThreads<S extends HasThreads>(scenes: S[] | null | undefined): Thread<S>[] {
  const map = new Map<string, { key: string; counts: Map<string, number>; scenes: S[] }>();
  for (const sc of scenes || []) for (const raw of sc.threads || []) {
    const t = String(raw || "").trim(), k = threadKey(t); if (!k) continue;
    let g = map.get(k); if (!g) map.set(k, g = { key: k, counts: new Map(), scenes: [] });
    g.counts.set(t, (g.counts.get(t) || 0) + 1); if (!g.scenes.includes(sc)) g.scenes.push(sc);
  }
  return [...map.values()].map(g => {
    let title = "", best = 0; for (const [t, n] of g.counts) if (n > best) { title = t; best = n; }
    return { key: g.key, title, variants: [...g.counts.keys()], scenes: g.scenes };
  });
}

// Editierabstand (Levenshtein), für Tippfehler
export function distance(a: string, b: string): number {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

// Paare ähnlicher Fäden (vermutlich Tippfehler): Abstand 1 ab 4 Zeichen, Abstand 2 ab 8 Zeichen. Ziel ist der Faden mit mehr Szenen.
export function similarPairs<S extends HasThreads>(groups: Thread<S>[]): { from: Thread<S>; to: Thread<S> }[] {
  const out: { from: Thread<S>; to: Thread<S> }[] = [];
  for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
    const a = groups[i], b = groups[j], len = Math.min(a.key.length, b.key.length), d = distance(a.key, b.key);
    if ((d === 1 && len >= 4) || (d === 2 && len >= 8)) out.push(a.scenes.length >= b.scenes.length ? { from: b, to: a } : { from: a, to: b });
  }
  return out;
}

// Eingetippte Fäden auf vorhandene Schreibweisen bringen und Doppelte entfernen. known: Ergebnis von groupThreads().
export function canonicalize(list: string[] | null | undefined, known: Pick<Thread, "key" | "title">[] | null | undefined): string[] {
  const byKey = new Map((known || []).map(g => [g.key, g.title])), seen = new Set<string>(), out: string[] = [];
  for (const raw of list || []) {
    const t = String(raw || "").trim(), k = threadKey(t); if (!k || seen.has(k)) continue;
    seen.add(k); out.push(byKey.get(k) || t);
  }
  return out;
}

// Umbenennen oder Zusammenführen: alle Fäden mit einem Schlüssel aus fromKeys werden zu "to". Liefert nur die geänderten Szenen { id, threads }.
export function renameInScenes(scenes: (HasThreads & { id: string })[] | null | undefined, fromKeys: string[], to: string): { id: string; threads: string[] }[] {
  const keys = new Set(fromKeys), out: { id: string; threads: string[] }[] = [];
  for (const sc of scenes || []) {
    const old = sc.threads || [];
    if (!old.some(t => keys.has(threadKey(t)))) continue;
    const next = canonicalize(old.map(t => keys.has(threadKey(t)) ? to : t), []);
    if (JSON.stringify(next) !== JSON.stringify(old)) out.push({ id: sc.id, threads: next });
  }
  return out;
}
