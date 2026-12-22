// Kiel by Night · Charakter-Creator: führt Schritt für Schritt durch die V5-Erschaffung (Grundregelwerk, Kapitel "Character Creation")
// Die Eingaben stehen in characters.creation, der Bogen (characters.sheet) wird daraus bei jeder Änderung neu abgeleitet.
// Entwürfe sieht nur die Person selbst. Zum Einreichen wechselt status auf "submitted", der Storyteller gibt frei (siehe characters.js).
import { h, toast, errMsg, ask, onHide } from "../lib.ts";
import { sb, S, go, registerView, onCleanup, loadChars, statusOf } from "../core.ts";
import { dotsUI } from "./characters.js";
import {
  ERAS, SECTS, ATTR_DIST, SKILL_DISTS, FREE_SPEC_SKILLS, DISCIPLINES, AMALGAM, RITUALS_L1, CEREMONIES_L1, FORMULAE_L1, CLANS, CLAN_VARIANTS, CAITIFF, THIN, OTHER_CLAN,
  CLAN_CHOICES, CLAN_NOTES, PREDATORS, ADVANTAGES, LORESHEETS, PATHS, THIN_MERITS, THIN_FLAWS,
} from "../rules_v5.ts";
import {
  STEPS, ATTRS, SKILL_LIST, DEFAULT_NAME, defaultCreation, normCreation, buildSheet, validate, isThin, eraOf, predOf, gensFor, allowedDisciplines,
  finalDisciplines, predatorDisc, predatorDiscs, predatorMerits, requiredSpecs, clanName, advBlock, hasThinMerit,
  checkAttrChange, checkSkillChange, checkAdvAdd, pathVisible,
} from "../creator_logic.ts";

// Neuen Entwurf anlegen (Besitzer = angemeldete Person). Liefert die Id.
export async function newDraft() {
  const { data, error } = await sb.from("characters").insert({ name: DEFAULT_NAME, clan: "", owner_id: S.user.id, status: "draft", sheet: {}, creation: defaultCreation(), sort: 100 }).select("id").single();
  if (error) { toast(errMsg(error), true); throw error; }
  return data.id;
}

// Eigenen Entwurf endgültig löschen (nach Rückfrage). Liefert true, wenn er gelöscht wurde.
export async function deleteDraft(c) {
  if (!(await ask("Entwurf löschen?", "Der Entwurf „" + (c.name || "Unbenannt") + "“ wird endgültig gelöscht.", "Löschen"))) return false;
  const { data, error } = await sb.from("characters").delete().eq("id", c.id).select("id");
  if (error) { toast(errMsg(error), true); return false; }
  if (!data || !data.length) { toast("Der Entwurf konnte nicht gelöscht werden.", true); return false; }
  toast("Entwurf gelöscht."); await loadChars(); return true;
}

const GER_ATTR = { Strength: "Stärke", Dexterity: "Geschick", Stamina: "Widerstand", Charisma: "Charisma", Manipulation: "Manipulation", Composure: "Fassung", Intelligence: "Intelligenz", Wits: "Auffassung", Resolve: "Entschlossenheit" };
const ATTR_GROUPS = [["Körperlich", ["Strength", "Dexterity", "Stamina"]], ["Sozial", ["Charisma", "Manipulation", "Composure"]], ["Geistig", ["Intelligence", "Wits", "Resolve"]]];
const SKILL_GROUPS = [["Körperlich", ["Athletics", "Brawl", "Craft", "Drive", "Firearms", "Larceny", "Melee", "Stealth", "Survival"]],
  ["Sozial", ["Animal Ken", "Etiquette", "Insight", "Intimidation", "Leadership", "Performance", "Persuasion", "Streetwise", "Subterfuge"]],
  ["Geistig", ["Academics", "Awareness", "Finance", "Investigation", "Medicine", "Occult", "Politics", "Science", "Technology"]]];
const CONVICTION_IDEAS = ["Du sollst nicht töten", "Töte nur die Unwürdigen", "Schütze die Unschuldigen", "Halte immer dein Wort", "Niemand darf mich kontrollieren", "Setze Kinder nie Gewalt aus", "Die Schuldigen müssen bestraft werden", "Gehorche der Autorität"];

const dotsText = n => "•".repeat(n);

registerView("create", async m => {
  const id = S.arg && S.arg.id;
  if (!id) { go("chars", null, { replace: true }); return; }
  const { data: row, error } = await sb.from("characters").select("*").eq("id", id).maybeSingle();
  if (error) { m.append(h("div", { class: "notice bad" }, errMsg(error))); return; }
  const back = h("button", { class: "linkbtn", type: "button", onclick: () => go("chars") }, "← Alle Charaktere");
  if (!row || row.owner_id !== S.user.id) { m.append(h("p", {}, back), h("div", { class: "empty", style: "margin-top:12px" }, "Diesen Entwurf gibt es nicht oder er gehört dir nicht.")); return; }
  if (statusOf(row) !== "draft") { go("chars", { id }, { replace: true }); return; }

  const cr = normCreation(row.creation);
  if (!cr.name && row.name && row.name !== DEFAULT_NAME) cr.name = row.name;
  let step = Math.max(0, Math.min(STEPS.length - 1, cr.step | 0));
  let timer = null, pending = false;
  const stateEl = h("span", { class: "save-state", role: "status" }, "");
  const title = h("h2", {}, cr.name || "Neuer Charakter");
  const nav = h("nav", { class: "sheet-nav no-swipe creator-nav", "aria-label": "Schritte der Erschaffung" });
  const hint = h("div", {}), body = h("div", { class: "sheet creator-body", "data-step": "" }), foot = h("div", { class: "row creator-foot" });

  // ---------- Speichern ----------
  async function flush() {
    clearTimeout(timer); timer = null;
    if (!pending) return;
    pending = false; stateEl.textContent = "Speichert …";
    cr.step = step;
    const b = buildSheet(cr);
    const { error: e } = await sb.from("characters").update({ name: b.name, clan: b.clan, sheet: b.sheet, creation: cr }).eq("id", id);
    if (e) { pending = true; stateEl.textContent = "Nicht gespeichert"; toast(errMsg(e), true); return; }
    stateEl.textContent = "Gespeichert";
  }
  const save = () => { pending = true; stateEl.textContent = "Ungespeichert …"; clearTimeout(timer); timer = setTimeout(flush, 700); title.textContent = cr.name || "Neuer Charakter"; paintNav(); };
  onCleanup(() => { if (pending) flush(); });
  const beforeUnload = e => { if (pending) { flush(); e.preventDefault(); } };
  window.addEventListener("beforeunload", beforeUnload); onCleanup(() => window.removeEventListener("beforeunload", beforeUnload));
  onCleanup(onHide(() => { if (pending) flush(); }));

  // ---------- Bausteine ----------
  // Beschriftung: Eingabefeld per "for", Knopfgruppen per aria-labelledby
  const field = (label, input, id2, hintText) => {
    const direct = input.id === id2 || (input.querySelector && input.querySelector("#" + id2));
    const lab = h("label", { for: direct ? id2 : null, id: direct ? null : "lbl-" + id2 }, label);
    if (!direct) { input.setAttribute("role", "group"); input.setAttribute("aria-labelledby", "lbl-" + id2); }
    return h("div", { class: "field" }, lab, input, hintText ? h("span", { class: "muted", style: "font-size:.84rem" }, hintText) : null);
  };
  const text = (key, o = cr, ph = "") => h("input", { type: "text", id: "cr-" + key, value: o[key] || "", placeholder: ph, oninput: e => { o[key] = e.target.value; save(); } });
  const area = (key, ph = "", o = cr, rows) => h("textarea", { id: "cr-" + key, placeholder: ph, rows: rows || 3, oninput: e => { o[key] = e.target.value; save(); } }, o[key] || "");
  const select = (id2, opts, value, onchange) => { const s = h("select", { id: id2, onchange: e => onchange(e.target.value) }, ...opts.map(([v, l]) => h("option", { value: v, selected: v === value ? true : null }, l))); return s; };
  const choose = (opts, value, onpick, cls) => h("div", { class: "toggle wrap " + (cls || ""), role: "group" }, ...opts.map(([v, l, dis]) => h("button", { type: "button", "aria-pressed": String(v === value), disabled: dis ? true : null, "data-v": v, onclick: () => onpick(v) }, l)));
  const set = fn => { fn(); save(); draw(); };
  // Sofortprüfung: Hinweis zeigen, Änderung verwerfen und die Anzeige auf den alten Stand zurücksetzen
  const block = msg => { toast(msg, true); draw(); };
  const info = (...kids) => h("div", { class: "notice" }, ...kids);
  const rule = (t) => h("p", { class: "muted", style: "font-size:.88rem" }, t);
  // Zähler "Soll / Ist" je Punktwert
  const counter = (dist, values) => {
    const have = {}; for (const [pts] of dist) have[pts] = 0; for (const v of values) if (v in have) have[v]++;
    return h("div", { class: "counter", "data-counter": "1" }, ...dist.map(([pts, n]) => h("span", { class: "chip" + (have[pts] === n ? " done" : have[pts] > n ? " over" : ""), "data-pts": pts, "aria-label": n + " mal " + pts + " Punkte, gewählt " + have[pts] },
      dotsText(pts) + " × " + n + " : " + have[pts])));
  };
  // Eine Kraft je Punkt: Auswahl für die Stufen von..bis
  const powerSelects = (name, from, to) => {
    const out = [];
    for (let lvl = from; lvl <= to; lvl++) {
      const list = (DISCIPLINES[name] || [])[lvl - 1] || [];
      out.push(field(name + ", Stufe " + lvl, select("cr-pw-" + name.replace(/\W/g, "") + lvl, [["", "— Kraft wählen —"], ...list.map(p => { const am = AMALGAM[name + "|" + p]; return [p, p + (am ? " (" + [am.amalgam ? "Amalgam: " + am.amalgam[0] + " " + am.amalgam[1] : "", am.pre ? "setzt " + am.pre.join(", ") + " voraus" : "", am.preAny ? "setzt " + am.preAny[1].join(" oder ") + " voraus" : ""].filter(Boolean).join("; ") + ")" : "")]; })], (cr.powers[name] || [])[lvl - 1] || "", v => { cr.powers[name] = [...(cr.powers[name] || [])]; cr.powers[name][lvl - 1] = v; set(() => {}); }), "cr-pw-" + name.replace(/\W/g, "") + lvl));
    }
    return out;
  };
  const ritualField = () => field("Ritual der Stufe 1 (gratis zu Blood Sorcery)", h("div", {}, h("input", { type: "text", id: "cr-ritual", list: "cr-rituals", value: cr.ritual, placeholder: "z. B. Blood Walk", oninput: e => { cr.ritual = e.target.value; save(); } }),
    h("datalist", { id: "cr-rituals" }, ...RITUALS_L1.map(r => h("option", { value: r })))), "cr-ritual");
  const ceremonyField = () => field("Zeremonie der Stufe 1 (gratis zu Oblivion, optional)", select("cr-ceremony", [["", "— keine —"], ...CEREMONIES_L1.map(x => [x.name, x.name + " (setzt " + x.pre + " voraus)"])], cr.ceremony, v => set(() => { cr.ceremony = v; })), "cr-ceremony");

  // ---------- Schritte ----------
  const steps = [
    // 0 Konzept
    () => [
      rule("Ein Charakter beginnt mit einer Geschichte. Wer warst du im Leben, was hast du getan, wann und wo wurdest du Embraced? Das Konzept ist ein „Pitch“ in einem Satz, etwa „Gerichtsmedizinerin mit Hang zu Verschwörungen“. Es sollte zur Gruppe und zur Chronik passen (Grundregelwerk, Core Concept)."),
      h("div", { class: "row" }, field("Name des Charakters", text("name"), "cr-name"), field("Name im Leben (falls anders)", text("mortalName"), "cr-mortalName")),
      field("Konzept (ein Satz)", text("concept", cr, "z. B. Klinikärztin, die nachts nicht schlafen kann"), "cr-concept"),
      field("Menschliches Leben", area("life", "Beruf, Herkunft, Familie, prägende Ereignisse"), "cr-life"),
      field("Embrace", area("embrace", "Wann, wo und durch wen wurdest du Embraced?"), "cr-embrace"),
    ],
    // 1 Clan und Alter
    () => {
      const cl = CLANS[cr.clan], thin = isThin(cr);
      const pickClan = v => set(() => {
        cr.clan = v; cr.discNames = ["", ""]; cr.baneVariant = false;
        if (v === THIN) { cr.era = "childe"; cr.gen = "14"; cr.predator = { id: "", spec: 0, disc: "", alt: 0, alt2: 0, split: [] }; cr.baneVariant = false; }
        else if (!gensFor(cr).some(g => g[0] === String(cr.gen))) cr.gen = gensFor(cr)[0] ? gensFor(cr)[0][0] : "12";
      });
      const era = eraOf(cr);
      return [
        rule("Dein Clan bestimmt deine Disziplinen, deine Bane und deine Compulsion. Zur Wahl stehen die sieben Clans des Grundregelwerks, die sieben Clans des Players Guide (Banu Haqim, Hecata, Lasombra, Ministry, Ravnos, Salubri, Tzimisce), Caitiff (clanlos) und Thin-Blood. Blutlinien trägst du unter „Anderer Clan“ selbst ein."),
        field("Clan", choose(CLAN_CHOICES.map(c => [c, c]), cr.clan, pickClan, "clans"), "cr-clan"),
        cl ? info(h("strong", {}, cr.clan + ": "), cl.blurb, h("br"), h("span", { class: "muted" }, "Disziplinen: " + cl.discs.join(", ")), h("br"), h("span", {}, "Bane: " + cl.bane), h("br"), h("span", {}, "Compulsion: " + cl.compulsion)) : null,
        CLAN_NOTES[cr.clan] ? info(CLAN_NOTES[cr.clan]) : null,
        CLAN_VARIANTS[cr.clan] ? h("div", { class: "notice", "data-bane-variant": "1" }, h("label", { class: "row", style: "gap:8px;align-items:flex-start" }, h("input", { type: "checkbox", id: "cr-baneVariant", checked: cr.baneVariant ? true : null, onchange: e => set(() => { cr.baneVariant = e.target.checked; }) }),
          h("span", {}, h("strong", {}, "Bane-Variante (optional, Players Guide S. 56): "), CLAN_VARIANTS[cr.clan], h("br"), h("span", { class: "muted" }, "Sie ersetzt die Standard-Bane, wenn der Storyteller zustimmt. Mit dem Nachteil Twice-Cursed trägst du beide.")))) : null,
        cr.clan === OTHER_CLAN ? field("Name des Clans", text("otherClan", cr, "z. B. Lasombra"), "cr-otherClan") : null,
        h("div", { class: "row" }, field("Erzeuger (Sire)", text("sire", cr, "Name, Clan, Embrace-Jahr"), "cr-sire"), field("Sekte", select("cr-sect", [["", "— wählen —"], ...SECTS.map(x => [x, x])], cr.sect, v => { cr.sect = v; set(() => { const p0 = PREDATORS.find(x => x.id === cr.predator.id); if (v !== "Sabbat" && p0 && p0.sabbat) cr.predator = { id: "", spec: 0, disc: "", alt: 0, alt2: 0, split: [] }; if (v !== "Sabbat") { cr.path = ""; cr.convictions.forEach(x => { x.path = false; }); } }); }), "cr-sect")),
        h("h4", {}, "Alter und Generation"),
        thin ? info("Thin-Bloods sind Childer der 14. bis 16. Generation (Blood Potency 0).") : field("Altersstufe", choose(ERAS.map(e => [e.id, e.label]), cr.era, v => set(() => { cr.era = v; if (!gensFor(cr).some(g => g[0] === String(cr.gen))) cr.gen = gensFor(cr)[0][0]; })), "cr-era"),
        rule(era.text + " Alle Charaktere der Gruppe sollten dieselbe Generation haben. Das klärt ihr mit dem Storyteller."),
        field("Generation", select("cr-gen", gensFor(cr).map(g => [g[0], g[0] + ". Generation (Blood Potency " + g[1] + ")"]), String(cr.gen), v => set(() => { cr.gen = v; })), "cr-gen"),
      ];
    },
    // 2 Attribute
    () => [
      rule("Wähle ein Attribut mit 4 Punkten, drei mit 3, vier mit 2 und eines mit 1. Health = Stamina + 3, Willpower = Composure + Resolve."),
      counter(ATTR_DIST, Object.values(cr.attr)),
      h("div", { class: "grid3" }, ...ATTR_GROUPS.map(([g, l]) => h("div", {}, h("h4", {}, g), ...l.map(a => h("div", { class: "trait" }, h("span", { class: "name" }, a, h("span", { class: "muted" }, " · " + GER_ATTR[a])),
        dotsUI(cr.attr[a], 4, true, v => { const nv = Math.max(1, v), bad = checkAttrChange(cr.attr, a, nv); if (bad) return block(bad); set(() => { cr.attr[a] = nv; }); }, a)))))),
      h("p", { class: "mono muted" }, "Health " + (cr.attr.Stamina + 3) + " · Willpower " + (cr.attr.Composure + cr.attr.Resolve)),
    ],
    // 3 Fertigkeiten
    () => {
      const sd = SKILL_DISTS.find(d => d.id === cr.skillDist) || SKILL_DISTS[1], req = requiredSpecs(cr);
      return [
        rule("Wähle eine Verteilung (Quick Skills Assignment). Danach sortierst du die Punkte auf die Fertigkeiten, die dein Leben geprägt haben. Academics, Craft, Performance und Science bekommen mit dem ersten Punkt eine kostenlose Spezialisierung, dazu kommt eine weitere freie Spezialisierung auf einer beliebigen Fertigkeit."),
        field("Verteilung", choose(SKILL_DISTS.map(d => [d.id, d.label]), cr.skillDist, v => set(() => { cr.skillDist = v; })), "cr-skilldist", sd.text),
        counter(sd.dist, SKILL_LIST.map(k => cr.skills[k].v | 0)),
        h("p", { class: "muted", style: "font-size:.88rem" }, "Spezialisierung nötig: " + (req.length ? req.join(", ") : "noch keine der vier Fertigkeiten hat Punkte") + " · und eine weitere frei wählbare. Der Jäger-Typ in Schritt 6 fügt später eine weitere hinzu."),
        h("div", { class: "grid3" }, ...SKILL_GROUPS.map(([g, l]) => h("div", {}, h("h4", {}, g), ...l.map(k => { const v = cr.skills[k].v | 0; return h("div", { class: "skill" }, h("span", { class: "name" }, k + (FREE_SPEC_SKILLS.includes(k) ? " *" : "")),
          dotsUI(v, 4, true, nv => { const bad = checkSkillChange(cr, k, nv); if (bad) return block(bad); set(() => { cr.skills[k].v = nv; }); }, k),
          h("input", { class: "spec", type: "text", id: "cr-spec-" + k.replace(/\s/g, ""), placeholder: v ? "Spezialisierung" : "", disabled: v ? null : true, value: cr.skills[k].spec || "", "aria-label": "Spezialisierung " + k, oninput: e => { cr.skills[k].spec = e.target.value; save(); } })); })))),
        rule("* Gratis-Spezialisierung bei mindestens einem Punkt."),
      ];
    },
    // 4 Disziplinen
    () => {
      if (isThin(cr)) return [info("Thin-Bloods haben keine eigenen Disziplinen. Sie nutzen zeitweise Disziplinen aus der Resonanz ihrer Opfer und können Thin-Blood Alchemy lernen. Stattdessen wählst du in Schritt 8 Thin-Blood-Vorteile und -Nachteile.")];
      const other = cr.clan === OTHER_CLAN, allowed = allowedDisciplines(cr);
      if (!cr.clan) return [info("Wähle zuerst in Schritt 2 deinen Clan.")];
      const discPick = (i, label) => other
        ? field(label, h("input", { type: "text", id: "cr-disc" + i, value: cr.discNames[i], placeholder: "Name der Disziplin", oninput: e => { cr.discNames[i] = e.target.value; save(); } }), "cr-disc" + i)
        : field(label, select("cr-disc" + i, [["", "— Disziplin wählen —"], ...allowed.map(d => [d, d])], cr.discNames[i], v => { if (v && v === cr.discNames[1 - i]) return block("Nicht möglich: Die beiden Disziplinen müssen verschieden sein (" + v + " ist schon gewählt)."); set(() => { cr.discNames[i] = v; }); }), "cr-disc" + i);
      const out = [
        rule(cr.clan === CAITIFF ? "Als Caitiff wählst du zwei beliebige Disziplinen: zwei Punkte in der einen, einen in der anderen." : other ? "Trage zwei Disziplinen deines Clans ein: zwei Punkte in der ersten, einen in der zweiten. Der Storyteller prüft sie." : "Wähle zwei der drei Clan-Disziplinen von " + cr.clan + ": zwei Punkte in der einen, einen in der anderen. Für jeden Punkt wählst du eine Kraft."),
        h("div", { class: "row" }, discPick(0, "Disziplin mit 2 Punkten"), discPick(1, "Disziplin mit 1 Punkt")),
      ];
      [[0, 2], [1, 1]].forEach(([i, lvl]) => {
        const name = cr.discNames[i]; if (!name) return;
        if (other) out.push(field("Kräfte von " + name + " (eine je Punkt)", h("input", { type: "text", id: "cr-pt" + i, value: cr.powersText[name] || "", placeholder: "z. B. Shadow Cast, Binding Fetter", oninput: e => { cr.powersText[name] = e.target.value; save(); } }), "cr-pt" + i));
        else out.push(h("div", { class: "row" }, ...powerSelects(name, 1, lvl)));
      });
      if (cr.discNames.includes("Blood Sorcery")) out.push(ritualField());
      if (cr.discNames.includes("Oblivion")) out.push(ceremonyField());
      return out;
    },
    // 5 Jäger-Typ
    () => {
      if (isThin(cr)) return [info("Thin-Bloods und frische Kindred wählen keinen Jäger-Typ, sie finden ihre Art zu jagen noch.")];
      const p = predOf(cr), cn = clanName(cr);
      const avail = pr => !((pr.noClan || []).includes(cn));
      const out = [rule("Der Jäger-Typ beschreibt, wie du dich nährst. Er bringt eine Spezialisierung, einen Punkt in einer Disziplin und feste Vorteile oder Nachteile mit. Diese zählen nicht gegen dein Budget aus Schritt 8."),
        field("Jäger-Typ", choose(PREDATORS.map(pr => [pr.id, pr.name, !avail(pr) || (pr.sabbat && cr.sect !== "Sabbat")]), cr.predator.id, v => set(() => { cr.predator = { id: v, spec: 0, disc: "", alt: 0, alt2: 0, split: [] }; })), "cr-pred", "Typen mit „(Sabbat)“ gibt es nur für Sabbat-Charaktere (Sekte in Schritt 2). Players Guide und The Black Hand ergänzen das Grundregelwerk.")];
      if (!p) return out;
      out.push(info(h("strong", {}, p.name + ": "), p.text, p.src ? h("span", { class: "muted" }, " (" + p.src + ")") : null));
      out.push(field("Spezialisierung", choose(p.specs.map(([sk, sp], i) => [String(i), sk + " (" + sp + ")"]), String(cr.predator.spec), v => set(() => { cr.predator.spec = Number(v); })), "cr-pspec", "Hast du die Fertigkeit nicht, bekommst du dort einen Punkt."));
      out.push(field("Ein Punkt in einer Disziplin", choose(p.discs.map(d => [d, d, !!(p.only && p.only[d] && !p.only[d].includes(cn))]), cr.predator.disc, v => set(() => { cr.predator.disc = v; })), "cr-pdisc", (p.only ? "Blood Sorcery nur für " + Object.values(p.only)[0].join(" oder ") + ". " : "") + (p.fixed ? "Dazu kommt fest ein Punkt in " + p.fixed + "." : "")));
      for (const pd of predatorDiscs(cr)) {
        const fin = finalDisciplines(cr).find(d => d.name === pd), base = pd === cr.discNames[0] ? 2 : pd === cr.discNames[1] ? 1 : 0;
        if (fin && fin.lvl > base) out.push(h("div", { class: "row" }, ...powerSelects(pd, base + 1, fin.lvl)));
        if (pd === "Blood Sorcery" && !cr.discNames.includes("Blood Sorcery")) out.push(ritualField());
        if (pd === "Oblivion" && !cr.discNames.includes("Oblivion")) out.push(ceremonyField());
      }
      const altLabel = (g) => g.map(x => x.name + " " + dotsText(x.dots)).join(", ");
      if (p.alts) out.push(field(p.alts[0].some(x => x.kind === "Nachteil") ? "Nachteil (eine Möglichkeit)" : "Eine Möglichkeit wählen", choose(p.alts.map((g, i) => [String(i), altLabel(g)]), String(cr.predator.alt), v => set(() => { cr.predator.alt = Number(v); })), "cr-palt"));
      if (p.alts2) out.push(field("Haven-Nachteil (eine Möglichkeit)", choose(p.alts2.map((g, i) => [String(i), altLabel(g)]), String(cr.predator.alt2), v => set(() => { cr.predator.alt2 = Number(v); })), "cr-palt2"));
      (p.splits || []).forEach((sp, i) => {
        const a = Math.max(0, Math.min(sp.total, Number((cr.predator.split || [])[i] ?? Math.ceil(sp.total / 2)) | 0));
        out.push(field(sp.parts[0] + " / " + sp.parts[1] + " (" + sp.total + " Punkte)", h("div", { class: "row", style: "align-items:center" },
          select("cr-psplit" + i, Array.from({ length: sp.total + 1 }, (_, k) => [String(k), sp.parts[0] + " " + k + " · " + sp.parts[1] + " " + (sp.total - k)]), String(a), v => set(() => { cr.predator.split = [...(cr.predator.split || [])]; cr.predator.split[i] = Number(v); }))), "cr-psplit" + i));
      });
      const eff = [];
      if (p.hum) eff.push((p.hum > 0 ? "+" : "") + p.hum + " Humanity");
      if (p.bp) eff.push("+" + p.bp + " Blood Potency");
      if (p.fixed) eff.push("+1 " + p.fixed);
      for (const g of predatorMerits(cr)) eff.push(g.name + " " + dotsText(g.dots) + (g.kind === "Nachteil" ? " (Nachteil)" : ""));
      out.push(h("p", { class: "muted", "data-pred-effects": "1" }, "Festgelegt durch den Jäger-Typ: " + (eff.length ? eff.join(" · ") : "nichts weiter") + "."));
      return out;
    },
    // 6 Überzeugungen
    () => [
      rule("Convictions sind deine Grundsätze aus dem Leben, oft mit „nie“ oder „immer“. Zu jeder Conviction gehört ein Touchstone, ein lebender Mensch, der sie verkörpert. Eine bis drei Convictions, gleich viele Touchstones. Deine Humanity beginnt bei " + buildSheet(cr).sheet.humanity + " (7, angepasst durch Alter und Jäger-Typ)."),
      cr.sect === "Sabbat" && pathVisible(S.isST) ? h("div", { class: "panel stack", "data-path": "1" }, h("h4", {}, "Path of Enlightenment (Sabbat)"),
        rule("Sabbat-Vampire folgen einem Path of Enlightenment (The Black Hand S. 14 bis 23). Mindestens eine Conviction gehört zum Pfad. Statt eines lebenden Touchstones trägst du dafür ein Ritual oder eine Person ein, die dein Ritual (Touchstone Ritae) trägt. Humanity bleibt bei 7 (Alter und Jäger-Typ angepasst)."),
        field("Path", select("cr-path", [["", "— kein Pfad (Humanity) —"], ...PATHS.map(x => [x, x])], cr.path, v => set(() => { cr.path = v; if (!v) cr.convictions.forEach(x => { x.path = false; }); })), "cr-path")) : null,
      ...cr.convictions.map((cv, i) => h("div", { class: "panel stack", "data-conviction": String(i) }, h("h4", {}, "Conviction " + (i + 1)),
        cr.sect === "Sabbat" && cr.path && pathVisible(S.isST) ? h("label", { class: "row", style: "gap:8px;align-items:center" }, h("input", { type: "checkbox", id: "cr-cvpath" + i, checked: cv.path ? true : null, onchange: e => set(() => { cv.path = e.target.checked; }) }), h("span", {}, "Pfad-Conviction (gehört zu " + cr.path + ")")) : null,
        field("Conviction", h("input", { type: "text", id: "cr-cv" + i, list: "cr-cvlist", value: cv.text, placeholder: "z. B. Töte nie Unschuldige", oninput: e => { cv.text = e.target.value; save(); } }), "cr-cv" + i),
        h("div", { class: "row" }, field("Touchstone (lebender Mensch)", h("input", { type: "text", id: "cr-ts" + i, value: cv.touchstone, placeholder: "Name", oninput: e => { cv.touchstone = e.target.value; save(); } }), "cr-ts" + i),
          field("Wer ist das?", h("input", { type: "text", id: "cr-tn" + i, value: cv.note, placeholder: "z. B. meine Schwester, Krankenschwester", oninput: e => { cv.note = e.target.value; save(); } }), "cr-tn" + i)),
        cr.convictions.length > 1 ? h("div", {}, h("button", { class: "btn small", type: "button", onclick: () => set(() => cr.convictions.splice(i, 1)) }, "Entfernen")) : null)),
      h("datalist", { id: "cr-cvlist" }, ...CONVICTION_IDEAS.map(x => h("option", { value: x }))),
      cr.convictions.length < 3 ? h("div", {}, h("button", { class: "btn small", type: "button", "data-add-conviction": "1", onclick: () => set(() => cr.convictions.push({ text: "", touchstone: "", note: "", path: false })) }, "Weitere Conviction")) : null,
      h("h4", {}, "Ambition und Desire"),
      rule("Die Ambition ist ein langfristiges, messbares Ziel („Chicago von der Camarilla befreien“, nicht „Frieden auf der Welt“). Das Desire ist ein kurzfristiger Wunsch mit Bezug zu etwas oder jemandem aus deiner Welt, und wechselt von Session zu Session."),
      field("Ambition", area("ambition", "Dein Lebensziel, so konkret, dass man es erreichen kann", cr, 2), "cr-ambition"),
      field("Desire", area("desire", "Was willst du jetzt?", cr, 2), "cr-desire"),
    ],
    // 7 Vorteile
    () => {
      const v = validate(cr), b = v.budget, thin = isThin(cr);
      const reg = cr.adv.map((a, i) => ({ a, i })).filter(x => !x.a.tb);
      const out = [rule("Vorteile (Merits) und Hintergründe (Backgrounds) kosten Punkte, Nachteile (Flaws) geben dir Ausgleich. Sie sollten für dich als Vampir etwas bedeuten. Die Liste enthält die Einträge des Grundregelwerks und des Players Guide (Master List), Caitiff-Vorteile (nur für Caitiff), Ritae (nur Sabbat) und 58 Loresheets (nur eine pro Charakter). Was fehlt, trägst du als eigenen Eintrag ein. Der Storyteller prüft.")];
      out.push(h("div", { class: "counter", "data-budget": "1" },
        h("span", { class: "chip" + (b.advSpent === b.adv ? " done" : b.advSpent > b.adv ? " over" : "") }, "Vorteile & Hintergründe: " + b.advSpent + " / " + b.adv),
        h("span", { class: "chip" + (b.flawTaken === b.flaw ? " done" : b.flawTaken > b.flaw ? " over" : "") }, "Nachteile: " + b.flawTaken + " / " + b.flaw)));
      if (thin) {
        const has = nme => cr.adv.some(a => a.tb && a.name === nme);
        const flip = (nme, kind) => { if (!has(nme) && cr.adv.filter(a => a.tb && a.kind === kind).length >= 3) return toast("Nicht möglich: Höchstens 3 Thin-Blood-" + (kind === "Vorteil" ? "Vorteile" : "Nachteile") + " erlaubt.", true); set(() => { const k = cr.adv.findIndex(a => a.tb && a.name === nme); if (k >= 0) cr.adv.splice(k, 1); else cr.adv.push({ kind, name: nme, dots: 0, tb: true, note: "" }); }); };
        out.push(h("h4", {}, "Thin-Blood-Vorteile (1 bis 3)"), h("div", { class: "toggle wrap" }, ...THIN_MERITS.map(n => h("button", { type: "button", "aria-pressed": String(has(n)), "data-tb": n, onclick: () => flip(n, "Vorteil") }, n))),
          h("h4", {}, "Thin-Blood-Nachteile (genau so viele)"), h("div", { class: "toggle wrap" }, ...THIN_FLAWS.map(n => h("button", { type: "button", "aria-pressed": String(has(n)), "data-tb": n, onclick: () => flip(n, "Nachteil") }, n))));
        if (hasThinMerit(cr, "Thin-blood Alchemist")) out.push(field("Formel der Stufe 1 (Thin-Blood Alchemy, gratis)", select("cr-formula", [["", "— Formel wählen —"], ...FORMULAE_L1.map(x => [x, x])], cr.formula, v => set(() => { cr.formula = v; })), "cr-formula"));
        if (hasThinMerit(cr, "Discipline Affinity")) {
          out.push(field("Disziplin (Discipline Affinity, ein Punkt)", select("cr-thindisc", [["", "— Disziplin wählen —"], ...Object.keys(DISCIPLINES).map(x => [x, x])], cr.thinDisc, v => set(() => { cr.thinDisc = v; })), "cr-thindisc"));
          if (cr.thinDisc) out.push(h("div", { class: "row" }, ...powerSelects(cr.thinDisc, 1, 1)));
        }
      }
      // Auswahl aus der Liste
      let kind = "Hintergrund", pick = null, dots = 1;
      const kindSel = h("select", { id: "cr-advkind", "aria-label": "Art" }, ...[["Hintergrund", "Hintergründe"], ["Vorteil", "Vorteile"], ["Nachteil", "Nachteile"], ["Loresheet", "Loresheets"]].map(([k, l]) => h("option", { value: k }, l)));
      const nameSel = h("select", { id: "cr-advname", "aria-label": "Eintrag" }), dotSel = h("select", { id: "cr-advdots", "aria-label": "Punkte" });
      const inKind = (a, k) => k === "Loresheet" ? a.group === "Loresheet" : a.kind === k && a.group !== "Loresheet";
      const fillNames = () => { kind = kindSel.value; nameSel.replaceChildren(...ADVANTAGES.filter(a => inKind(a, kind) && !advBlock(cr, a)).map(a => h("option", { value: a.name }, a.name.replace(/^Loresheet: /, "")))); fillDots(); };
      const pickNote = h("p", { class: "muted", style: "font-size:.86rem", "data-adv-note": "1" });
      const fillDots = () => { pick = ADVANTAGES.find(a => a.name === nameSel.value && inKind(a, kind)); const [lo, hi] = pick ? pick.dots : [1, 5]; dotSel.replaceChildren(...Array.from({ length: hi - lo + 1 }, (_, k) => h("option", { value: lo + k }, dotsText(lo + k)))); pickNote.textContent = pick && pick.note ? pick.note : ""; };
      kindSel.addEventListener("change", fillNames); nameSel.addEventListener("change", fillDots); fillNames();
      out.push(h("h4", {}, "Aus der Liste hinzufügen"),
        h("div", { class: "row", style: "align-items:flex-end" }, field("Art", kindSel, "cr-advkind"), field("Eintrag", nameSel, "cr-advname"), field("Punkte", dotSel, "cr-advdots"),
          h("button", { class: "btn", type: "button", "data-add-adv": "1", onclick: () => { if (!nameSel.value) return; const e = { kind: pick ? pick.kind : kindSel.value, name: nameSel.value, dots: Number(dotSel.value), note: "" }, bad = checkAdvAdd(cr, e); if (bad) return toast(bad, true); set(() => { cr.adv.push(e); }); } }, "Hinzufügen")),
        pickNote);
      // eigener Eintrag
      const cName = h("input", { type: "text", id: "cr-cadvname", placeholder: "Name des Eintrags" }), cKind = h("select", { id: "cr-cadvkind", "aria-label": "Art des eigenen Eintrags" }, ...["Vorteil", "Hintergrund", "Nachteil"].map(k => h("option", { value: k }, k)));
      const cDots = h("select", { id: "cr-cadvdots", "aria-label": "Punkte des eigenen Eintrags" }, ...[1, 2, 3, 4, 5].map(n => h("option", { value: n }, dotsText(n))));
      out.push(h("details", { class: "panel" }, h("summary", { class: "muted", style: "cursor:pointer" }, "Eigener Eintrag (Blutlinie, Loresheet oder Eintrag aus einem anderen Band)"),
        h("div", { class: "row", style: "align-items:flex-end;margin-top:10px" }, field("Name", cName, "cr-cadvname"), field("Art", cKind, "cr-cadvkind"), field("Punkte", cDots, "cr-cadvdots"),
          h("button", { class: "btn", type: "button", "data-add-custom": "1", onclick: () => { if (!cName.value.trim()) { toast("Bitte einen Namen eintragen.", true); return; } const e = { kind: cKind.value, name: cName.value.trim(), dots: Number(cDots.value), note: "" }, bad = checkAdvAdd(cr, e); if (bad) { toast(bad, true); return; } set(() => cr.adv.push(e)); } }, "Hinzufügen"))));
      // Liste
      const row = ({ a, i }) => h("div", { class: "disc merit", "data-adv": String(i) },
        h("span", { class: "name" }, h("span", { class: "badge" }, a.kind), " " + a.name), h("span", { class: "dots-static", "aria-label": a.dots + " Punkte" }, dotsText(a.dots) || "–"),
        h("button", { class: "btn small", type: "button", "aria-label": a.name + " entfernen", onclick: () => set(() => cr.adv.splice(i, 1)) }, "✕"),
        h("textarea", { id: "cr-advnote" + i, placeholder: "Genauere Beschreibung (wer, was, warum)", rows: 2, "aria-label": "Beschreibung zu " + a.name, oninput: e => { a.note = e.target.value; save(); } }, a.note || ""));
      out.push(h("h4", {}, "Deine Einträge"), reg.length ? h("div", { class: "stack" }, ...reg.map(row)) : h("p", { class: "muted" }, "Noch keine Einträge."));
      const pm = predatorMerits(cr);
      if (pm.length) out.push(h("h4", {}, "Aus dem Jäger-Typ (zählt nicht gegen das Budget)"), h("p", { class: "muted", "data-pred-merits": "1" }, pm.map(x => x.name + " " + dotsText(x.dots) + (x.kind === "Nachteil" ? " (Nachteil)" : "")).join(" · ")));
      return out;
    },
    // 8 Prüfen
    () => {
      const v = validate(cr), b = buildSheet(cr), s = b.sheet, errs = v.problems.filter(p => p.level === "err"), warns = v.problems.filter(p => p.level === "warn");
      const list = (arr, cls) => arr.length ? h("ul", { class: "check-list" }, ...arr.map(p => h("li", { class: cls }, h("span", { class: "badge" + (cls === "err" ? " st" : "") }, cls === "err" ? "Fehler" : "Hinweis"), " ", p.text, " ",
        h("button", { class: "linkbtn", type: "button", onclick: () => goStep(p.step) }, "→ Schritt " + (p.step + 1) + " (" + STEPS[p.step] + ")")))) : null;
      const sumRow = (k, val) => h("div", { class: "row", style: "gap:8px" }, h("strong", { style: "min-width:150px" }, k), h("span", {}, val || "–"));
      const out = [
        field("Weiteres für den Storyteller (optional)", area("notes", "Hintergrundgeschichte, Wünsche an die Chronik, Fragen", cr, 4), "cr-notes"),
        h("div", { class: "panel stack", "data-summary": "1" }, h("h4", {}, "Zusammenfassung"),
          sumRow("Name", b.name), sumRow("Konzept", s.concept), sumRow("Clan", b.clan + (cr.sire ? " · Sire: " + cr.sire : "")), sumRow("Generation", s.generation + " · Blood Potency " + s.bp + " · Humanity " + s.humanity + (s.xpTotal ? " · " + s.xpTotal + " XP zu vergeben" : "")),
          sumRow("Attribute", ATTRS.map(a => a + " " + cr.attr[a]).join(", ")),
          sumRow("Fertigkeiten", SKILL_LIST.filter(k => s.skills[k].v).map(k => k + " " + s.skills[k].v + (s.skills[k].spec ? " (" + s.skills[k].spec + ")" : "")).join(", ")),
          sumRow("Disziplinen", s.disc.map(d => d.name + " " + d.lvl + (d.powers ? " (" + d.powers + ")" : "")).join(" · ")),
          sumRow("Jäger-Typ", s.predator),
          sumRow("Vorteile", s.merits.filter(x => x.kind !== "Nachteil").map(x => x.name + " " + (dotsText(x.dots) || "–")).join(", ")), sumRow("Nachteile", s.merits.filter(x => x.kind === "Nachteil").map(x => x.name + " " + (dotsText(x.dots) || "–")).join(", ")),
          sumRow("Ambition", s.ambition), sumRow("Convictions", s.touchstones.replace(/\n\n/g, " · ").replace(/\n/g, " → "))),
        errs.length ? h("div", { class: "notice bad", "data-check": "err" }, h("strong", {}, errs.length + (errs.length === 1 ? " Punkt muss" : " Punkte müssen") + " noch behoben werden, bevor du einreichen kannst:")) : h("div", { class: "notice", "data-check": "ok" }, "Alle Pflichtangaben stimmen mit den Regeln überein."),
        list(errs, "err"), warns.length ? h("h4", {}, "Hinweise (kein Hindernis)") : null, list(warns, "warn"),
      ];
      if (row.st_feedback) out.unshift(h("div", { class: "notice bad", "data-feedback": "1" }, h("strong", {}, "Rückmeldung des Storytellers: "), row.st_feedback));
      const submit = h("button", { class: "btn primary", type: "button", "data-submit": "1", disabled: errs.length ? true : null, onclick: async () => {
        if (!(await ask("Charakter einreichen?", "Der Storyteller prüft „" + (b.name) + "“ und gibt ihn frei. Bis dahin ist der Bogen für dich gesperrt (du kannst ihn zurückziehen). In der Liste der Gruppe erscheint er erst nach der Freischaltung.", "Einreichen"))) return;
        await flush();
        const { error: e } = await sb.from("characters").update({ status: "submitted" }).eq("id", id);
        if (e) { toast(errMsg(e), true); return; }
        toast("Eingereicht. Der Storyteller prüft deinen Charakter."); await loadChars(); go("chars", { id }, { replace: true });
      } }, "Zur Prüfung einreichen");
      out.push(h("div", { class: "row" }, submit));
      return out;
    },
  ];

  // ---------- Zeichnen ----------
  function paintNav() {
    const v = validate(cr);
    nav.replaceChildren(...STEPS.map((t, i) => h("button", { class: "chip step" + (i === step ? " cur" : ""), type: "button", "aria-current": i === step ? "step" : null, "data-step-btn": String(i), "data-state": v.steps[i], onclick: () => goStep(i) },
      h("span", { class: "mono" }, v.steps[i] === "ok" && i !== step ? "✓" : String(i + 1)), " " + t)));
  }
  function paintHint() {
    const v = validate(cr), mine = v.problems.filter(p => p.step === step);
    hint.replaceChildren(...(row.st_feedback && step !== 8 ? [h("div", { class: "notice bad", "data-feedback": "1" }, h("strong", {}, "Rückmeldung des Storytellers: "), row.st_feedback)] : []),
      ...(mine.length && step !== 8 ? [h("p", { class: "eyebrow", style: "margin:8px 0 0" }, "Noch offen in diesem Schritt"), h("ul", { class: "check-list", "data-step-problems": "1" }, ...mine.map(p => h("li", { class: p.level }, h("span", { class: "badge" + (p.level === "err" ? " st" : "") }, p.level === "err" ? "Fehler" : "Hinweis"), " ", p.text)))] : []));
  }
  function draw() {
    const pos = window.scrollY;
    body.setAttribute("data-step", String(step));
    body.replaceChildren(h("h3", {}, "Schritt " + (step + 1) + " von " + STEPS.length + ": " + STEPS[step]), hint, ...steps[step]());
    paintNav(); paintHint();
    foot.replaceChildren(
      h("button", { class: "btn", type: "button", "data-prev": "1", disabled: step === 0 ? true : null, onclick: () => goStep(step - 1) }, "← Zurück"),
      step < STEPS.length - 1 ? h("button", { class: "btn primary", type: "button", "data-next": "1", onclick: () => goStep(step + 1) }, "Weiter →") : null,
      h("button", { class: "btn", type: "button", "data-save-close": "1", onclick: async () => { await flush(); toast("Entwurf gespeichert."); go("chars"); } }, "Speichern und schließen"));
    window.scrollTo(0, pos);
  }
  function goStep(i) { step = Math.max(0, Math.min(STEPS.length - 1, i)); cr.step = step; pending = true; clearTimeout(timer); timer = setTimeout(flush, 700); draw(); window.scrollTo(0, 0); }

  m.append(h("div", { class: "head" }, h("div", {}, back, title, h("p", {}, "Charakter-Creator nach V5: Du wirst Schritt für Schritt durch die Erschaffung geführt. Nur du siehst diesen Entwurf, bis du ihn einreichst und der Storyteller ihn freigibt.")),
    h("div", { class: "row" }, h("span", { class: "badge", "data-status": "draft" }, "Entwurf"), stateEl,
      h("button", { class: "btn danger", type: "button", "data-discard": "1", onclick: async () => {
        const was = pending; pending = false; clearTimeout(timer);
        if (await deleteDraft({ id, name: cr.name || row.name })) go("chars", null, { replace: true });
        else if (was) { pending = true; timer = setTimeout(flush, 700); }
      } }, "Entwurf löschen"))), nav, body, foot);
  draw();
});
