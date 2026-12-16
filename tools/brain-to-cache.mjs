#!/usr/bin/env node
// Kiel by Night · Brain → notion_cache (v1.0)
// Liest NPCs (wiki/figuren/*.md) und Beziehungen (wiki/beziehungen/*.md, Tabellen "Von | Typ | Nach | Notiz")
// aus einem Checkout des privaten Repos vtm-brain und erzeugt die Nutzlast, die die Edge Function
// notion-proxy aus public.notion_cache liefert: { npcs: [...], rels: [...] } (gleiche Form wie bei Notion).
//
// Aufruf:  node tools/brain-to-cache.mjs <brain-ordner> [--out .brain-out] [--old-cache alt.json]
//   --old-cache  Datei mit der bisherigen Nutzlast (npcs/rels aus Notion). Passt der Name oder das Map-Label,
//                bleibt die alte Notion-ID erhalten, damit scene_npcs.notion_id, document_links und
//                map_positions gültig bleiben. Ohne Treffer: id = "brain-<slug>".
// Ausgabe: <out>/brain-cache.json und <out>/brain-cache.sql (Upsert in notion_cache, id = 1).
// Es wird nichts in die Datenbank geschrieben. Die Ausgabe enthält Storyteller-Inhalte: nicht committen
// (.brain-out/ steht in .gitignore).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

// ---------- Hilfen (reine Funktionen, vom Test genutzt) ----------
export function parseFrontmatter(src) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(src);
  if (!m) return { fm: {}, body: src };
  const fm = {}, lines = m[1].split(/\r?\n/);
  const unq = (x) => { x = x.trim(); return /^".*"$/.test(x) ? x.slice(1, -1).replace(/\\"/g, '"') : /^'.*'$/.test(x) ? x.slice(1, -1) : x; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const k = /^([A-Za-z_][\w]*):\s*(.*)$/.exec(line);
    if (!k) continue;
    if (k[2].trim() === "" && /^\s+-\s/.test(lines[i + 1] || "")) { // YAML-Liste (z. B. map_tags)
      const items = [];
      while (/^\s+-\s/.test(lines[i + 1] || "")) items.push(unq(lines[++i].replace(/^\s+-\s+/, "")));
      fm[k[1]] = items;
      continue;
    }
    let v = k[2].trim();
    if (/^".*"$/.test(v)) v = v.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    else if (/^'.*'$/.test(v)) v = v.slice(1, -1);
    fm[k[1]] = v;
  }
  return { fm, body: m[2] };
}

export const wikiLink = (s) => { const m = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/.exec(s || ""); return m ? { slug: m[1].trim(), alias: (m[2] || "").trim() } : null; };

// Sekte aus dem Freitext clan_sekte ableiten (Notion hatte ein eigenes Feld, das Brain nicht).
export function deriveSekte(text) {
  const t = String(text || "");
  if (/second inquisition|zweite inquisition/i.test(t)) return "Second Inquisition";
  if (/sabbat/i.test(t)) return "Sabbat";
  if (/anarch/i.test(t)) return "Anarch";
  if (/camarilla/i.test(t)) return "Camarilla";
  if (/unabh(ä|ae)ngig/i.test(t)) return "Unabhaengig";
  return "";
}
const CLANS = ["Ventrue", "Toreador", "Tremere", "Nosferatu", "Gangrel", "Brujah", "Malkavian", "Lasombra", "Tzimisce", "Hecata", "Ministry", "Banu Haqim", "Thin-Blood"];
export function deriveClan(fmClan, clanSekte) {
  const t = (fmClan || "") + " " + (clanSekte || "");
  return CLANS.find((c) => new RegExp("\\b" + c + "\\b", "i").test(t)) || "";
}

// Notizen = Abschnitt "Kurzprofil", sonst die ersten Zeilen des Textes.
export function notesFrom(body, nameOf = (x) => x) {
  const m = /^##\s+Kurzprofil\s*\r?\n([\s\S]*?)(?=^##\s|\s*$(?![\s\S]))/m.exec(body);
  const t = (m ? m[1] : body.replace(/^#\s.*$/m, "")).trim();
  return t.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, (_, x) => nameOf(x)).replace(/\r?\n/g, "<br>").slice(0, 2000);
}

// Kantenende: Wikilink oder reiner Text (Knoten ohne Seite, z. B. "Garou (kein Knoten mit Seite)", "Koterie").
function endpoint(cell) {
  const l = wikiLink(cell);
  if (l) return l;
  const text = String(cell || "").replace(/\s*\(kein Knoten mit Seite\)\s*$/i, "").trim();
  return text && !/^-+$/.test(text) ? { slug: "~" + text, alias: text } : null;
}

export function parseEdges(md) {
  const out = [];
  let cols = null;
  for (const line of md.split(/\r?\n/)) {
    if (!line.startsWith("|")) { cols = null; continue; }
    const cells = line.replace(/^\||\|\s*$/g, "").split("|").map((c) => c.trim());
    if (cells[0] === "Von" && cells[2] === "Nach") { cols = cells; continue; }
    if (!cols || /^-+$/.test(cells[0].replace(/[:\s]/g, ""))) continue;
    const von = endpoint(cells[0]), nach = endpoint(cells[2]);
    if (!von || !nach) continue;
    const t = cells[1];
    out.push({ von, nach, richtung: /wechselseitig/i.test(t) ? "wechselseitig" : /ungerichtet/i.test(t) ? "ungerichtet" : "gerichtet", beschreibung: cells[3] || "" });
  }
  return out;
}

const pretty = (slug) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9äöüß]+/g, " ").trim();
const hash = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 12);

export function build(brainDir, oldCache) {
  const wiki = path.join(brainDir, "wiki");
  const ls = (d) => (fs.existsSync(path.join(wiki, d)) ? fs.readdirSync(path.join(wiki, d)).filter((f) => f.endsWith(".md")).sort() : []);
  const old = new Map();
  for (const n of oldCache?.npcs ?? []) { for (const k of [n.name, n.label]) if (k) old.set(norm(k), n.id); }

  const npcs = [], bySlug = new Map(), titles = new Map(), warnings = [], names = new Map();
  for (const f of ls("figuren")) names.set(f.replace(/\.md$/, ""), parseFrontmatter(fs.readFileSync(path.join(wiki, "figuren", f), "utf8")).fm.titel);
  const nameOf = (x) => names.get(x) || pretty(x);
  for (const f of ls("figuren")) {
    const slug = f.replace(/\.md$/, "");
    const { fm, body } = parseFrontmatter(fs.readFileSync(path.join(wiki, "figuren", f), "utf8"));
    const name = fm.titel || pretty(slug), label = fm.map_label || name;
    const id = old.get(norm(label)) || old.get(norm(name)) || "brain-" + slug;
    const n = { slug, id, url: "", name, label, tags: Array.isArray(fm.map_tags) ? fm.map_tags.join("|") : "", notes: notesFrom(body, nameOf), fraktion: fm.fraktion || "", rank: fm.generation_rang || "",
      clan: deriveClan(fm.clan, fm.clan_sekte), clanSekte: fm.clan_sekte || "", sekte: deriveSekte(fm.clan_sekte), status: fm.status || "", kategorie: ["Kernfigur", "Nebenfigur", "Statist"].includes(fm.kategorie_chronik) ? fm.kategorie_chronik : "", wesen: fm.wesen || "" };
    npcs.push(n); bySlug.set(slug, n);
  }
  for (const d of ["orte", "organisationen"]) for (const f of ls(d)) {
    const { fm } = parseFrontmatter(fs.readFileSync(path.join(wiki, d, f), "utf8"));
    titles.set(f.replace(/\.md$/, ""), fm.titel || pretty(f.replace(/\.md$/, "")));
  }

  const rels = [], seen = new Map();
  for (const f of ls("beziehungen")) for (const e of parseEdges(fs.readFileSync(path.join(wiki, "beziehungen", f), "utf8"))) {
    const side = (l) => { const n = bySlug.get(l.slug); return n ? { text: n.label || n.name, ids: [n.id] } : { text: l.alias || titles.get(l.slug) || pretty(l.slug), ids: [] }; };
    const a = side(e.von), b = side(e.nach);
    const key = [e.von.slug, e.nach.slug, e.richtung, e.beschreibung].join("\u0000");
    if (seen.has(key)) { warnings.push(`Doppelte Kante übersprungen: ${a.text} → ${b.text} (${f})`); continue; }
    seen.set(key, 1);
    rels.push({ id: "brain-e-" + hash(key), title: `${a.text} → ${b.text}${e.beschreibung ? ": " + e.beschreibung : ""}`, von: a.text, nach: b.text, vonIds: a.ids, nachIds: b.ids, beschreibung: e.beschreibung, richtung: e.richtung });
  }
  return { payload: { npcs, rels }, warnings };
}

export const toSql = (payload, at = new Date().toISOString()) =>
  `-- Kiel by Night: notion_cache aus dem Brain befüllen (erzeugt von tools/brain-to-cache.mjs). Enthält ST-Inhalte, nicht committen.\n` +
  `insert into public.notion_cache (id, payload, fetched_at) values (1, $kbn$${JSON.stringify(payload)}$kbn$::jsonb, '${at}')\n` +
  `on conflict (id) do update set payload = excluded.payload, fetched_at = excluded.fetched_at;\n`;


// Kompakter Import in public.brain_cache (nicht in notion_cache). Die alten Notion-IDs werden in der Datenbank
// über Name/Map-Label gegen notion_cache zugeordnet, damit nichts von Hand kopiert werden muss.
export function toCompactSql(payload, at = new Date().toISOString()) {
  const slugOf = new Map(payload.npcs.map((n) => [n.id, n.slug]));
  const npcs = payload.npcs.map((n) => [n.slug, n.name, n.label, n.notes, n.fraktion, n.rank, n.clan, n.clanSekte, n.sekte, n.status, n.kategorie, n.wesen, n.tags]);
  const ref = (text, ids) => (ids[0] ? "n:" + slugOf.get(ids[0]) : "t:" + text);
  const rels = payload.rels.map((r) => [r.id.replace("brain-e-", ""), ref(r.von, r.vonIds), ref(r.nach, r.nachIds), r.beschreibung, r.richtung]);
  const nz = `regexp_replace(lower(%s), '[^a-z0-9äöüß]+', ' ', 'g')`;
  const stage = (k, v) => `create table if not exists public.brain_stage (k text primary key, v jsonb not null);\nalter table public.brain_stage enable row level security;\ninsert into public.brain_stage values ('${k}', $kbn$${JSON.stringify(v)}$kbn$::jsonb) on conflict (k) do update set v = excluded.v;\n`;
  const final = `-- Kiel by Night: brain_cache aus brain_stage befüllen (brain_stage bleibt als Zwischenablage, nur service_role).
with src as (select (select v from public.brain_stage where k = 'n') n, (select v from public.brain_stage where k = 'r') r),
old as (select o->>'id' id, ${nz.replace("%s", "trim(o->>'name')")} k1, ${nz.replace("%s", "trim(o->>'label')")} k2 from public.notion_cache c, jsonb_array_elements(c.payload->'npcs') o),
np as (select e->>0 slug, e->>1 name, e->>2 label, e, coalesce((select id from old where k1 in (${nz.replace("%s", "e->>2")}, ${nz.replace("%s", "e->>1")}) or (k2 <> '' and k2 in (${nz.replace("%s", "e->>2")}, ${nz.replace("%s", "e->>1")})) limit 1), 'brain-' || (e->>0)) id from src, jsonb_array_elements(src.n) e),
nj as (select jsonb_agg(jsonb_build_object('id', id, 'url', '', 'name', name, 'label', label, 'tags', coalesce(e->>12, ''), 'notes', e->>3, 'fraktion', e->>4, 'rank', e->>5, 'clan', e->>6, 'clanSekte', e->>7, 'sekte', e->>8, 'status', e->>9, 'kategorie', e->>10, 'wesen', e->>11)) a from np),
rr as (select r.e->>0 rid, r.e->>3 beschr, r.e->>4 richt, r.e->>1 a, r.e->>2 b from src, jsonb_array_elements(src.r) r(e)),
rs as (select rid, beschr, richt,
  coalesce(x.label, substr(a, 3)) von, coalesce(y.label, substr(b, 3)) nach, x.id vid, y.id nid
  from rr left join np x on a = 'n:' || x.slug left join np y on b = 'n:' || y.slug),
rj as (select jsonb_agg(jsonb_build_object('id', 'brain-e-' || rid, 'title', von || ' → ' || nach || case when beschr <> '' then ': ' || beschr else '' end, 'von', von, 'nach', nach,
  'vonIds', case when vid is null then '[]'::jsonb else jsonb_build_array(vid) end, 'nachIds', case when nid is null then '[]'::jsonb else jsonb_build_array(nid) end, 'beschreibung', beschr, 'richtung', richt)) a from rs)
insert into public.brain_cache (id, payload, fetched_at) select 1, jsonb_build_object('npcs', nj.a, 'rels', rj.a), '${at}' from nj, rj
on conflict (id) do update set payload = excluded.payload, fetched_at = excluded.fetched_at;
`;
  return { npcs: stage('n', npcs), rels: stage('r', rels), final };
}

// ---------- Aufruf ----------
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const dir = a.find((x, i) => !x.startsWith("--") && !a[i - 1]?.startsWith("--"));
  if (!dir) { console.error("Aufruf: node tools/brain-to-cache.mjs <brain-ordner> [--out .brain-out] [--old-cache alt.json]"); process.exit(2); }
  const oc = opt("--old-cache"), out = opt("--out", ".brain-out");
  const { payload, warnings } = build(dir, oc ? JSON.parse(fs.readFileSync(oc, "utf8")) : null);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "brain-cache.json"), JSON.stringify(payload, null, 1));
  fs.writeFileSync(path.join(out, "brain-cache.sql"), toSql(payload));
  { const c = toCompactSql(payload); for (const k of ["npcs", "rels", "final"]) fs.writeFileSync(path.join(out, `brain-stage-${k}.sql`), c[k]); }
  const kept = payload.npcs.filter((n) => !n.id.startsWith("brain-")).length;
  console.log(`NPCs: ${payload.npcs.length} (alte Notion-ID behalten: ${kept}), Kanten: ${payload.rels.length}, Kanten ohne NPC-Ende: ${payload.rels.filter((r) => !r.vonIds.length || !r.nachIds.length).length}`);
  warnings.forEach((w) => console.log("Hinweis: " + w));
  console.log(`Geschrieben: ${out}/brain-cache.json, ${out}/brain-cache.sql`);
}
