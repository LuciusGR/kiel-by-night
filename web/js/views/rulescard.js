// Kiel by Night · Regelkarte im Spielabend (nur Storyteller): V5-Regeln aus dem Brain nachschlagen, Suche über alle Regelseiten, Quelle mit Buch und Seite.
// Die Seiten liefert die Edge Function brain-proxy (Body { part: "rules" }, Quelle: Brain-Repo, Schema 1.7.0) und werden erst beim ersten Suchen geladen (rund 1 MB).
import { h } from "../lib.js";
import { sb } from "../core.js";
import { formatInto } from "../wikilinks.js";
import { searchRules, sourceLine, blocks, parseLink } from "../rules_logic.js";

const CHIPS = ["Hunger", "Rouse Check", "Frenzy", "Willenskraft", "Kampf", "Disziplin"];
let loaded = null; // { pages, bySlug, fetched_at } je Seitenaufruf der Website, nicht dauerhaft gespeichert

async function loadRules() {
  if (loaded) return loaded;
  const { data, error } = await sb.functions.invoke("brain-proxy", { body: { part: "rules" } });
  if (error) {
    let detail = ""; try { const j = await error.context.json(); detail = j.message || j.error || ""; } catch (_) {}
    throw new Error("Regeln konnten nicht gelesen werden" + (detail ? ": " + detail : ".") + " (Edge Function brain-proxy; Workflow „Brain-Cache“ im Brain-Repo muss gelaufen sein)");
  }
  const pages = data.rules || [];
  loaded = { pages, bySlug: new Map(pages.map(p => [p.slug, p])), fetched_at: data.fetched_at };
  return loaded;
}

export function rulesCard() {
  const box = h("div", { class: "panel stack", "data-play-rules": "1" });
  const input = h("input", { type: "search", id: "rules-q", placeholder: "z. B. Hunger, Frenzy, Rouse", autocomplete: "off", "aria-describedby": "rules-hint" });
  const out = h("div", { class: "rules-out", "aria-live": "polite" });
  const stack = []; // geöffnete Seiten (Zurück-Knopf)
  let state = null;  // Fehlertext, falls das Laden scheiterte
  let timer = null;

  function link(raw) {
    const { slug, label } = parseLink(raw, loaded && loaded.bySlug);
    return loaded && loaded.bySlug.has(slug)
      ? h("button", { class: "wlink", type: "button", "data-rules-link": slug, title: "Regelseite öffnen", onclick: () => open(slug) }, label)
      : h("span", { class: "wlink missing", title: "Seite nicht in der Regelkarte" }, label);
  }
  function body(text) {
    return blocks(text).map(b => b.t === "table"
      ? h("div", { class: "table-wrap" }, h("table", { class: "rules-table" },
        b.head ? h("thead", {}, h("tr", {}, ...b.head.map(c => h("th", { scope: "col" }, inline(c))))) : null,
        h("tbody", {}, ...b.rows.map(r => h("tr", {}, ...r.map(c => h("td", {}, inline(c))))))))
      : (() => { const d = h("div", { class: "pre" }); formatInto(d, b.text, link); return d; })());
  }
  function inline(text) { const s = h("span"); formatInto(s, text, link); return s; }

  function open(slug) {
    const p = loaded.bySlug.get(slug); if (!p) return;
    if (stack[stack.length - 1] !== slug) stack.push(slug);
    drawPage(p);
  }
  function drawPage(p) {
    out.replaceChildren(h("article", { class: "stack", "data-rules-page": p.slug },
      h("div", { class: "row", style: "align-items:center;justify-content:space-between" },
        h("button", { class: "btn small", type: "button", "data-rules-back": "1", onclick: () => { stack.pop(); const prev = stack[stack.length - 1]; if (prev) drawPage(loaded.bySlug.get(prev)); else draw(); } }, "← Zurück"),
        h("span", { class: "badge" }, p.kategorie)),
      h("h4", { style: "margin:0;font-size:1.25rem" }, p.titel),
      h("p", { class: "muted", style: "margin:0;font-size:.86rem", "data-rules-source": "1" }, "Quelle: " + sourceLine(p) + (p.status === "entwurf" ? " · Entwurf im Brain, noch nicht geprüft" : "")),
      h("div", { class: "rules-body stack" }, ...body(p.text))));
  }
  function draw() {
    const q = input.value.trim();
    if (state) { out.replaceChildren(h("div", { class: "notice bad", role: "alert" }, state)); return; }
    if (!loaded) { out.replaceChildren(h("p", { class: "muted" }, "Lädt …")); return; }
    if (!q) { out.replaceChildren(h("p", { class: "muted", style: "margin:0" }, loaded.pages.length + " Regelseiten. Suchwort eintippen oder ein Stichwort antippen.")); return; }
    const hits = searchRules(loaded.pages, q);
    out.replaceChildren(hits.length ? h("ul", { class: "rules-hits", style: "list-style:none;margin:0;padding:0" }, ...hits.map(x => h("li", {},
      h("button", { class: "rules-hit", type: "button", "data-rules-hit": x.page.slug, onclick: () => { stack.length = 0; open(x.page.slug); } },
        h("strong", {}, x.page.titel), h("span", { class: "muted" }, " · " + x.page.kategorie), h("span", { class: "muted rules-src" }, sourceLine(x.page)), h("span", { class: "rules-snip" }, x.snippet)))))
      : h("p", { class: "muted", "data-rules-none": "1" }, "Nichts gefunden für „" + q + "“. Anderes Wort oder weniger Wörter versuchen."));
  }
  let pending = null;
  function ensure() {
    if (loaded || state) return Promise.resolve();
    if (!pending) { draw(); pending = loadRules().catch(e => { state = e.message; }).then(draw); }
    return pending;
  }
  function run() { stack.length = 0; draw(); }
  input.addEventListener("focus", ensure);
  input.addEventListener("input", async () => { await ensure(); clearTimeout(timer); timer = setTimeout(run, 120); });
  input.addEventListener("keydown", e => { if (e.key === "Enter") { clearTimeout(timer); ensure().then(run); } });

  box.append(h("h3", {}, "Regelkarte"),
    h("div", { class: "field" }, h("label", { for: "rules-q" }, "V5-Regeln nachschlagen"), input),
    h("div", { class: "chips", role: "group", "aria-label": "Häufige Stichworte" }, ...CHIPS.map(c => h("button", { class: "chip", type: "button", "data-rules-chip": c, onclick: async () => { input.value = c; await ensure(); run(); } }, c))),
    out,
    h("p", { class: "muted expl", id: "rules-hint", style: "font-size:.84rem;margin:0" }, "Nur für dich. Die Seiten stammen aus dem Brain, jede mit Buch und Seite."));
  return box;
}
