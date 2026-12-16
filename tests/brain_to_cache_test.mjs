// Kiel by Night · Test der Brain-Konvertierung (tools/brain-to-cache.mjs). Aufruf: node tests/brain_to_cache_test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build, parseEdges, deriveSekte, deriveClan, toSql } from "../tools/brain-to-cache.mjs";

let n = 0; const t = (name, fn) => { try { fn(); n++; console.log("ok  " + name); } catch (e) { console.log("FAIL " + name + ": " + e.message); process.exitCode = 1; } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "brain-"));
const w = (rel, s) => { fs.mkdirSync(path.dirname(path.join(dir, "wiki", rel)), { recursive: true }); fs.writeFileSync(path.join(dir, "wiki", rel), s); };
w("figuren/aniq.md", `---\ntitel: "Aniq"\nwesen: Kindred\nstatus: Aktiv\nmap_label: "Aniq"\nkategorie_chronik: Kernfigur\nclan_sekte: "Ventrue / Camarilla"\nclan: Ventrue\nmap_tags:\n  - Cam\n  - "Taste: Moon"\nfraktion: Hof\n---\n\n# Aniq\n\n## Kurzprofil\nPrinz, Freund von [[mara]] und [[hafenamt|dem Amt]].\n\n## Aussehen\nGroß.\n`);
w("figuren/mara.md", `---\ntitel: "Mara"\nwesen: Ghoul\nstatus: Aktiv\nmap_label: "Mara (Ghul)"\nkategorie_chronik: Nebenfigur\nclan_sekte: "Ghoul, Sekte Sabbat"\n---\n\n# Mara\nText ohne Kurzprofil.\n`);
w("orte/hafenamt.md", `---\ntitel: "Hafenamt Kiel"\n---\n# Hafenamt\n`);
w("beziehungen/x.md", `Text\n\n| Von | Typ | Nach | Notiz |\n|---|---|---|---|\n| [[aniq]] | → gerichtet | [[mara]] | Herr |\n| [[mara]] | ↔ wechselseitig | [[aniq]] |  |\n| [[aniq]] | — ungerichtet | [[hafenamt]] | |\n| [[aniq]] | → gerichtet | [[mara]] | Herr |\n| Koterie | → gerichtet | Garou (kein Knoten mit Seite) | Krieg |\n\n| Name | Clan |\n|---|---|\n| [[aniq]] | Ventrue |\n`);

t("Hilfen: Sekte, Clan", () => { assert.equal(deriveSekte("Ghoul, Sekte Sabbat"), "Sabbat"); assert.equal(deriveSekte("Sterblich"), ""); assert.equal(deriveClan("", "Lasombra (Domitor)"), "Lasombra"); });
t("parseEdges: nur Kanten-Tabellen, Richtung aus Typ", () => { const e = parseEdges(fs.readFileSync(path.join(dir, "wiki/beziehungen/x.md"), "utf8")); assert.equal(e.length, 5); assert.deepEqual(e.map((x) => x.richtung), ["gerichtet", "wechselseitig", "ungerichtet", "gerichtet", "gerichtet"]); assert.equal(e[4].nach.alias, "Garou"); });
t("build: Form wie Notion, Kurzprofil als Notizen, Links aufgelöst", () => {
  const { payload } = build(dir, null), a = payload.npcs.find((x) => x.name === "Aniq");
  assert.equal(payload.npcs.length, 2); assert.equal(a.id, "brain-aniq"); assert.equal(a.sekte, "Camarilla"); assert.equal(a.kategorie, "Kernfigur"); assert.equal(a.tags, "Cam|Taste: Moon"); assert.equal(a.fraktion, "Hof"); assert.equal(payload.npcs[1].tags, "");
  assert.equal(a.notes, "Prinz, Freund von Mara und hafenamt.".replace("hafenamt", "dem Amt")); assert.match(payload.npcs[1].notes, /Text ohne Kurzprofil/);
});
t("build: Kanten, Orte ohne ID, Dublette übersprungen", () => {
  const { payload, warnings } = build(dir, null);
  assert.equal(payload.rels.length, 4); assert.equal(warnings.length, 1);
  const r = payload.rels[0]; assert.deepEqual([r.von, r.nach, r.vonIds, r.nachIds, r.beschreibung, r.title], ["Aniq", "Mara (Ghul)", ["brain-aniq"], ["brain-mara"], "Herr", "Aniq → Mara (Ghul): Herr"]);
  const o = payload.rels[2]; assert.deepEqual([o.nach, o.nachIds], ["Hafenamt Kiel", []]);
});
t("build: alte Notion-ID bleibt über Name oder Map-Label erhalten", () => {
  const { payload } = build(dir, { npcs: [{ id: "n1", name: "Aniq", label: "" }, { id: "n2", name: "Andere", label: "Mara (Ghul)" }] });
  assert.deepEqual(payload.npcs.map((x) => x.id), ["n1", "n2"]); assert.deepEqual(payload.rels[0].vonIds, ["n1"]);
});
t("toSql: Upsert id 1, Payload als Dollar-Quote", () => { const s = toSql({ npcs: [], rels: [] }, "2026-12-16T00:00:00Z"); assert.match(s, /on conflict \(id\) do update/); assert.match(s, /\$kbn\$\{"npcs":\[\],"rels":\[\]\}\$kbn\$::jsonb/); });
console.log(n + " Fälle bestanden");
