// Kiel by Night · Suche über alle Bereiche. Gesucht wird auf dem Server (Funktion public.search_all, Volltext mit deutschen
// Wortstämmen und Wortanfängen). Sie läuft mit den Rechten des Kontos (RLS): gefunden wird nur, was das Konto auch sehen darf.
import { h, head, plainLinks } from "../lib.js";
import { sb, S, go, registerView, setRoute } from "../core.js";

const norm = s => String(s || "").toLowerCase();
// Ausschnitt um den ersten Treffer, Treffer hervorgehoben
function snippet(text, words) {
  text = plainLinks(text).replace(/\s+/g, " ").trim();
  if (!text) return null;
  const low = text.toLowerCase(); let at = -1;
  for (const w of words) { const i = low.indexOf(w); if (i >= 0 && (at < 0 || i < at)) at = i; }
  const from = Math.max(0, (at < 0 ? 0 : at) - 50), part = text.slice(from, from + 170);
  const out = h("div", { class: "muted hit-text" }, from > 0 ? "… " : "");
  const lowPart = part.toLowerCase(); let i = 0;
  while (i < part.length) {
    let best = -1, len = 0;
    for (const w of words) { const k = lowPart.indexOf(w, i); if (k >= 0 && (best < 0 || k < best)) { best = k; len = w.length; } }
    if (best < 0) { out.append(part.slice(i)); break; }
    out.append(part.slice(i, best), h("mark", {}, part.slice(best, best + len)));
    i = best + len;
  }
  if (from + 170 < text.length) out.append(" …");
  return out;
}

const PER_GROUP = 40;
// Sprungziel je Trefferart; r = Zeile der Funktion (grp, ref, ref_num)
const OPEN = {
  "Charaktere": r => () => go("chars", { id: r.ref }),
  "Sessions": r => () => go("sessions", { session: r.ref_num }),
  "Session-Notizen": r => () => go("sessions", { session: r.ref_num }),
  "Wiki": r => () => go("wiki", { page: r.ref }),
  "Dokumente": r => () => go("docs", { focus: r.ref }),
  "Spielerkarte": r => () => go("map", { focus: r.ref }),
  "Private Notizen": r => () => S.isST ? go("st", { tab: "private" }) : go("private", { id: r.ref }),
  "ST-Karte": r => () => go("st", { tab: "map", focus: r.ref }),
  "Szenen": r => () => r.ref_num == null ? go("scenes") : go("sessions", { session: r.ref_num }),
};

registerView("search", async m => {
  const route = (arg, push) => setRoute(arg, push, "search");
  let q = (S.arg && S.arg.q) || "", timer = null, seq = 0;
  const input = h("input", { type: "search", id: "search-q", value: q, placeholder: "Name, Ort, Stichwort …", autocomplete: "off", "aria-label": "Suchbegriff" });
  const out = h("div", { class: "stack", "aria-live": "polite" });
  m.append(head("Suche", "Durchsucht Charaktere, Sessions, Notizen, Wiki, Dokumente und die Spielerkarte" + (S.isST ? ", als Storyteller auch Szenen und die ST-Karte" : "") + ". Du findest nur, was du auch sehen darfst."),
    h("div", { class: "field", style: "max-width:520px;margin-bottom:16px" }, input), out);

  const say = (text, cls = "empty") => out.replaceChildren(h("div", { class: cls }, text));

  async function run() {
    const mine = ++seq, term = q.trim(), words = norm(term).split(/\s+/).filter(Boolean);
    if (term.length < 2) { say("Mindestens zwei Zeichen eingeben. Mehrere Wörter müssen alle vorkommen."); return; }
    const { data, error } = await sb.rpc("search_all", { q: term, per_group: PER_GROUP });
    if (mine !== seq) return; // eine neuere Eingabe ist schon unterwegs
    if (error) { say("Die Suche ist gerade nicht erreichbar. Bitte später noch einmal versuchen."); return; }
    const rows = data || [];
    if (!rows.length) { say("Nichts gefunden für „" + term + "“."); return; }
    const groups = new Map(); // Reihenfolge der Gruppen bestimmt der Server
    for (const r of rows) { if (!groups.has(r.grp)) groups.set(r.grp, { total: Number(r.total) || 0, list: [] }); groups.get(r.grp).list.push(r); }
    const hits = [...groups.values()].reduce((n, g) => n + g.total, 0);
    out.replaceChildren(h("p", { class: "muted", "data-hits": String(hits) }, hits + " Treffer"),
      ...[...groups].map(([g, { total, list }]) => h("section", { class: "panel stack", "data-group": g },
        h("h3", {}, g + " ", h("span", { class: "muted mono", style: "font-size:.9rem" }, String(total))),
        ...list.map(r => h("div", { class: "hit" },
          h("button", { class: "linkbtn", type: "button", onclick: (OPEN[g] || (() => () => {}))(r) }, r.title), r.sub ? h("span", { class: "muted" }, " · " + r.sub) : null,
          snippet(r.snippet, words))),
        total > list.length ? h("p", { class: "muted" }, "Weitere " + (total - list.length) + " Treffer, bitte genauer suchen.") : null)));
  }

  input.addEventListener("input", () => { q = input.value; clearTimeout(timer); timer = setTimeout(() => { route(q.trim() ? { q: q.trim() } : null); run(); }, 250); });
  say("Wird gesucht …", "muted");
  await run();
  if (!matchMedia("(pointer:coarse)").matches) input.focus(); // am Handy keine Tastatur ungefragt öffnen
});
