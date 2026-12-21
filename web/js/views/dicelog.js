// Kiel by Night · Gemeinsames Würfelprotokoll: Alle Mitglieder sehen jeden Wurf live (wer, Pool, Hunger, Würfel, Ergebnis,
// Messy/Bestial). Der ST kann Würfe anfordern und selbst für NPCs würfeln. Das Ergebnis berechnet die Datenbank (Trigger) nach.
import { h, head, toast, guard, errMsg, fmtDateTime, ask } from "../lib.js";
import { sb, S, registerView, loadChars, personName, watchTables, go } from "../core.js";
import { rollPool, evaluate, verdictText, isOpenResult } from "../dice.js";
import { rollAnimation, symbolFor, symbolSvg, dieCaption } from "../dice_anim.js";
import { ATTR, SKILLS, normSheet } from "./characters.js"; // Zyklus ist gewollt: nur Zugriff zur Laufzeit, nie beim Laden

const LIMIT = 100;

// Ein Wurf in das Protokoll schreiben. Fehler melden, den Wurf selbst nie verhindern (er steht ja schon am Bildschirm).
export async function postRoll({ roll, kind = "pool", label = "", who = "", characterId = null, difficulty = 0, requestId = null }) {
  rollAnimation(roll, { difficulty, kind }); // zeigt den schon feststehenden Wurf als Vollbild-Animation (ohne Zahlen)
  const pool = roll.normal.length + roll.hunger.length;
  const { error } = await sb.from("dice_rolls").insert({ character_id: characterId, who, kind, label, pool, hunger: roll.hunger.length,
    normal_dice: roll.normal, hunger_dice: roll.hunger, difficulty, request_id: requestId });
  if (error) { toast("Der Wurf steht nicht im Protokoll: " + errMsg(error), true); return false; }
  return true;
}

// Offene Anforderungen: für diesen Charakter (oder für alle) und noch ohne eigenen Wurf
export async function openRequests(characterId) {
  const [rq, rl] = await Promise.all([sb.from("dice_requests").select("*").order("created_at", { ascending: false }), sb.from("dice_rolls").select("id, user_id, request_id").not("request_id", "is", null)]);
  if (rq.error || rl.error) return [];
  const mine = new Set((rl.data || []).filter(r => r.user_id === S.user.id).map(r => r.request_id)), any = new Set((rl.data || []).map(r => r.request_id));
  return (rq.data || []).filter(r => (r.character_id == null || r.character_id === characterId) && !(r.character_id == null ? mine.has(r.id) : any.has(r.id)));
}

const KIND = { pool: "", reroll: " (Willenskraft-Neuwurf)", rouse: " (Rouse Check)" };
// Ein Würfel im Protokoll: statt der Zahl das gewürfelte Symbol (wie auf dem 3D-Würfel), die Beschriftung nennt es in Worten.
export const die = (v, cls, extra = "") => {
  const cap = dieCaption(cls, v), el = h("span", { class: "die " + cls + (v >= 6 ? " hit" : "") + (v === 10 ? " ten" : "") + (cls === "hunger" && v === 1 ? " one" : "") + extra, title: cap, role: "img", "aria-label": cap, "data-sym": symbolFor(cls, v) });
  // Nur feste Zeichnungen aus dice_anim.js; als SVG-Dokument geparst statt per HTML-Einfügen (U158, seit 1.71.0)
  const svg = symbolSvg(symbolFor(cls, v));
  if (svg) el.append(document.importNode(new DOMParser().parseFromString(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '), "image/svg+xml").documentElement, true));
  return el;
};

// Regelseiten im Wiki zu den Urteilen (Titel in der Datenbank; fehlt eine Seite, erscheint kein Link)
const RULE = { win: "Regel: Würfelergebnisse und Konsequenzen", crit: "Regel: Erfolg, Critical und Messy Critical", fail: "Regel: Fehlschlag, Totaler Fehlschlag und Bestial Failure", rouse: "Regel: Rouse Check", will: "Regel: Willenskraft" };
const ruleIds = new Map();
export function ruleTitle(r) {
  if (r.kind === "rouse") return RULE.rouse;
  if (r.bestial) return RULE.fail; if (r.messy || r.critical) return RULE.crit; return r.win ? RULE.win : RULE.fail;
}
export async function loadRuleLinks() {
  if (ruleIds.size) return;
  try { const { data } = await sb.from("wiki_pages").select("id, title").in("title", Object.values(RULE)); for (const p of data || []) ruleIds.set(p.title, p.id); } catch (_) { /* ohne Seiten kein Link */ }
}
// Link zur passenden Regelseite im Wiki, wenn sie bekannt ist (loadRuleLinks() vorher aufrufen)
export function ruleLink(r) {
  const title = ruleTitle(r), id = ruleIds.get(title);
  return id ? h("div", {}, h("button", { class: "linkbtn", type: "button", "data-rule-link": "1", title: "Regelseite im Wiki öffnen", onclick: () => go("wiki", { page: id }) }, title)) : null;
}

export function rollCard(r) {
  const flag = r.bestial ? "bestial" : r.messy ? "messy" : r.critical ? "crit" : r.win ? "win" : "fail";
  const head1 = h("div", { class: "row", style: "align-items:baseline;justify-content:space-between;gap:6px 14px" },
    h("strong", { "data-roll-who": "1" }, r.who || personName(r.user_id)),
    h("span", { class: "muted mono", style: "font-size:.82rem" }, fmtDateTime(r.created_at)));
  return h("article", { class: "panel stack roll roll-" + flag, "data-roll": r.id, "data-roll-flag": flag, style: "gap:8px" },
    head1,
    h("div", { class: "muted", style: "font-size:.9rem" }, (r.label ? r.label + " · " : "") + (r.kind === "rouse" ? "Rouse Check" : "Pool " + r.pool + " · Hunger " + r.hunger) + (KIND[r.kind] && r.kind !== "rouse" ? KIND[r.kind] : "") + (r.difficulty ? " · Schwierigkeit " + r.difficulty : "")),
    h("div", { class: "dice-row" }, ...r.normal_dice.map(v => die(v, "normal")), ...r.hunger_dice.map(v => die(v, "hunger"))),
    h("div", {}, h("strong", { "data-roll-verdict": "1" }, r.kind === "rouse" ? (r.win ? "Rouse Check bestanden" : "Rouse Check misslungen") : verdictText(r)),
      r.kind === "rouse" || isOpenResult(r) ? null : " · " + r.successes + (r.successes === 1 ? " Erfolg" : " Erfolge")),
    ruleLink(r));
}

// Kurzes Protokoll der Gruppe für den Charakterbogen (UX-Review V2: Spieler haben keinen eigenen Reiter „Würfel“ mehr).
// Zeigt die letzten Würfe live, „Ganzes Protokoll“ öffnet den Bereich Würfel.
export function rollLogPanel(limit = 8) {
  const box = h("div", { class: "stack", "data-sheet-rolllog": "1", "aria-live": "polite" });
  const panel = h("details", { class: "panel stack no-print roll-log-panel", "data-sec": "Protokoll", open: matchMedia("(max-width:600px)").matches ? null : true },
    h("summary", { class: "eyebrow", style: "cursor:pointer" }, "Würfelprotokoll der Gruppe"), box);
  async function load() {
    try {
      await loadRuleLinks();
      const { data, error } = await sb.from("dice_rolls").select("*").order("created_at", { ascending: false }).limit(limit);
      if (error) throw error;
      box.replaceChildren(...((data || []).length ? data.map(rollCard) : [h("div", { class: "muted" }, "Noch kein Wurf. Sobald jemand würfelt, steht er hier für alle.")]),
        h("div", {}, h("button", { class: "btn small", type: "button", onclick: () => go("dice") }, "Ganzes Protokoll")));
    } catch (_) { box.replaceChildren(h("div", { class: "muted" }, "Das Würfelprotokoll konnte nicht geladen werden.")); }
  }
  load(); watchTables("kbn-sheet-dice", ["dice_rolls"], load);
  return panel;
}

registerView("dice", async m => {
  m.append(head("Würfelprotokoll", "Alle Würfe der Gruppe, live. Gewürfelt wird im Charakterbogen (Abschnitt Würfeln)" + (S.isST ? " oder unten für NPCs." : ".")));
  await loadChars().catch(() => {});
  const reqBox = h("div", { class: "stack", "data-dice-requests": "1" }), logBox = h("div", { class: "stack", "data-dice-log": "1", "aria-live": "polite" });
  const stBox = S.isST ? stTools(() => draw()) : null;
  // Würfelaktionen stehen oben, das Protokoll darunter (Rolands Wunsch 20.12.2026, nimmt UX-Review D1 zurück)
  m.append(stBox, reqBox, h("h3", { style: "margin-top:22px" }, "Protokoll"), logBox);

  async function draw() {
    await loadRuleLinks();
    const [rl, rq] = await Promise.all([sb.from("dice_rolls").select("*").order("created_at", { ascending: false }).limit(LIMIT), sb.from("dice_requests").select("*").order("created_at", { ascending: false })]);
    if (rl.error) { logBox.replaceChildren(h("div", { class: "notice bad" }, "Das Würfelprotokoll konnte nicht geladen werden: " + errMsg(rl.error))); return; }
    const rolls = rl.data || [], reqs = rq.data || [];
    const charName = id => (S.chars.concat(S.pending).find(c => c.id === id) || {}).name || "Charakter";
    const done = r => r.character_id == null ? rolls.some(x => x.request_id === r.id && x.user_id === S.user.id) : rolls.some(x => x.request_id === r.id);
    const open = reqs.filter(r => !done(r));
    // Spieler sehen nur Anforderungen für sich: für alle oder für den eigenen Charakter
    const mineChar = new Set(S.chars.concat(S.pending).filter(c => c.owner_id === S.user.id).map(c => c.id));
    const shown = S.isST ? open : open.filter(r => r.character_id == null || mineChar.has(r.character_id));
    reqBox.replaceChildren(...(shown.length ? [h("h3", {}, "Angeforderte Würfe")] : []), ...shown.map(r => h("div", { class: "panel row", "data-dice-request": r.id, style: "align-items:center;justify-content:space-between" },
      h("div", {}, h("strong", {}, r.label), h("span", { class: "muted" }, " · " + (r.character_id ? charName(r.character_id) : "alle") + (r.difficulty ? " · Schwierigkeit " + r.difficulty : ""))),
      h("div", { class: "row" },
        !S.isST ? h("button", { class: "btn primary small", type: "button", onclick: () => go("chars", { id: r.character_id || [...mineChar][0] }) }, "Zum Charakterbogen") : null,
        S.isST ? h("button", { class: "btn small", type: "button", onclick: async () => { await guard(sb.from("dice_requests").delete().eq("id", r.id), "Anforderung zurückgenommen."); await draw(); } }, "Zurücknehmen") : null))));
    logBox.replaceChildren(...(rolls.length ? rolls.map(rollCard) : [h("div", { class: "empty" }, "Noch kein Wurf. Sobald jemand würfelt, steht er hier für alle.")]),
      S.isST && rolls.length ? h("div", {}, h("button", { class: "btn small danger", type: "button", onclick: async () => {
        if (!(await ask("Würfelprotokoll leeren?", "Alle Würfe werden für alle endgültig gelöscht.", "Leeren"))) return;
        await guard(sb.from("dice_rolls").delete().gte("pool", 0), "Protokoll geleert."); await draw(); } }, "Protokoll leeren")) : null);
  }
  await draw();
  watchTables("kbn-dice", ["dice_rolls", "dice_requests"], draw);
});

// Nur ST: Wurf anfordern und für NPCs würfeln
function stTools(after) {
  const who = h("select", { id: "dreq-who", "aria-label": "Für wen" }, h("option", { value: "" }, "Alle"), ...S.chars.map(c => h("option", { value: c.id }, c.name)));
  // Teilpools wie am Charakterbogen: Attribut und Fertigkeit aus der Auswahl, je mit eigenem Wert (bei einem Charakter aus dem Bogen vorbelegt, änderbar)
  const attrs = ATTR.flatMap(([, l]) => l), skills = SKILLS.flatMap(([, l]) => l);
  const ra = h("select", { id: "dreq-attr", "aria-label": "Attribut" }, h("option", { value: "" }, "— ohne —"), ...attrs.map(n => h("option", { value: n }, n)));
  const rs = h("select", { id: "dreq-skill", "aria-label": "Fertigkeit" }, h("option", { value: "" }, "— ohne —"), h("optgroup", { label: "Fertigkeiten" }, ...skills.map(n => h("option", { value: "s:" + n }, n))), h("optgroup", { label: "Zweites Attribut" }, ...attrs.map(n => h("option", { value: "a:" + n }, n))));
  const rva = h("input", { id: "dreq-va", type: "number", min: 0, max: 10, placeholder: "Wert", style: "max-width:100%" }), rvs = h("input", { id: "dreq-vs", type: "number", min: 0, max: 10, placeholder: "Wert", style: "max-width:100%" });
  const rmod = h("input", { id: "dreq-mod", type: "number", min: -10, max: 10, value: 0, style: "max-width:100%" });
  const label = h("input", { id: "dreq-label", type: "text", maxlength: 80, placeholder: "optional, z. B. Wahrnehmung" }), diff = h("input", { id: "dreq-diff", type: "number", min: 0, max: 20, placeholder: "offen", style: "max-width:100%" });
  const poolHint = h("span", { class: "mono", "data-dreq-pool": "1" });
  const sheetOf = () => { const c = S.chars.find(x => x.id === who.value); return c ? normSheet(c.sheet) : null; };
  const modVal = () => Math.max(-10, Math.min(10, Math.floor(Number(rmod.value)) || 0));
  const paintReq = () => { const t = Math.max(1, (Number(rva.value) || 0) * (ra.value ? 1 : 0) + (Number(rvs.value) || 0) * (rs.value ? 1 : 0) + modVal()); poolHint.textContent = ra.value || rs.value ? "Pool " + t : ""; };
  const prefill = () => { const sh = sheetOf(); if (sh) { rva.value = ra.value ? sh.attr[ra.value] || 0 : ""; const v = rs.value; rvs.value = !v ? "" : v[0] === "s" ? (sh.skills[v.slice(2)] || {}).v || 0 : sh.attr[v.slice(2)] || 0; } else { if (!ra.value) rva.value = ""; if (!rs.value) rvs.value = ""; } paintReq(); };
  for (const el of [who, ra, rs]) el.addEventListener("change", prefill); for (const el of [rva, rvs, rmod]) el.addEventListener("input", paintReq);
  const part = (name, v) => name + (v !== "" && v != null ? " (" + Math.max(0, Math.floor(Number(v)) || 0) + ")" : "");
  const send = async () => {
    const parts = [ra.value ? part(ra.value, rva.value) : null, rs.value ? part(rs.value.slice(2), rvs.value) : null].filter(Boolean);
    const text = label.value.trim(), mv = modVal(), base = parts.join(" + ") + (parts.length && mv ? " " + (mv > 0 ? "+" : "−") + Math.abs(mv) : ""), lab = (base + (parts.length && text ? " · " : "") + text).slice(0, 120);
    if (!lab) { toast("Bitte Attribut oder Fertigkeit wählen oder eintragen, worauf gewürfelt werden soll.", true); return; }
    await guard(sb.from("dice_requests").insert({ character_id: who.value || null, label: lab, difficulty: Math.max(0, Math.floor(Number(diff.value)) || 0) }), "Wurf angefordert.");
    label.value = ""; diff.value = ""; ra.value = ""; rs.value = ""; rva.value = ""; rvs.value = ""; rmod.value = 0; paintReq(); await after();
  };
  const nl = h("input", { id: "npc-label", type: "text", maxlength: 80, placeholder: "z. B. Aniq" }), np = h("input", { id: "npc-pool", type: "number", min: 1, max: 30, value: 5, style: "max-width:100%" }), nh = h("input", { id: "npc-hunger", type: "number", min: 0, max: 5, value: 0, style: "max-width:100%" }), nd = h("input", { id: "npc-diff", type: "number", min: 0, max: 20, placeholder: "offen", style: "max-width:100%" });
  const npc = async () => {
    const pool = Math.max(1, Math.min(30, Math.floor(Number(np.value)) || 1)), hunger = Math.max(0, Math.min(5, Math.floor(Number(nh.value)) || 0, pool)), difficulty = Math.max(0, Math.floor(Number(nd.value)) || 0);
    await postRoll({ roll: rollPool(pool, hunger), kind: "pool", who: nl.value.trim() || "NPC (Storyteller)", difficulty }); await after();
  };
  return h("div", { class: "panel stack", "data-st-dice": "1" }, h("span", { class: "badge st", style: "align-self:flex-start" }, "Nur Storyteller"),
    h("h4", { class: "eyebrow", style: "margin:0" }, "Wurf anfordern"),
    h("div", { class: "row", style: "align-items:flex-end" }, h("div", { class: "field" }, h("label", { for: "dreq-who" }, "Für"), who),
      h("div", { class: "field" }, h("label", { for: "dreq-attr" }, "Attribut"), ra), h("div", { class: "field", style: "flex:1 1 5rem" }, h("label", { for: "dreq-va" }, "Wert"), rva),
      h("div", { class: "field" }, h("label", { for: "dreq-skill" }, "Fertigkeit"), rs), h("div", { class: "field", style: "flex:1 1 5rem" }, h("label", { for: "dreq-vs" }, "Wert"), rvs),
      h("div", { class: "field", style: "flex:1 1 7.5rem" }, h("label", { for: "dreq-mod" }, "Modifikator"), rmod),
      h("div", { class: "field" }, h("label", { for: "dreq-label" }, "Zusatztext"), label), h("div", { class: "field", style: "flex:1 1 7.5rem" }, h("label", { for: "dreq-diff" }, "Schwierigkeit"), diff),
      h("button", { class: "btn primary", type: "button", onclick: send }, "Anfordern"), poolHint),
    h("h4", { class: "eyebrow", style: "margin:10px 0 0" }, "Einfacher Wurf (nur Pool und Schwierigkeit)"),
    h("div", { class: "row", style: "align-items:flex-end" }, h("div", { class: "field" }, h("label", { for: "npc-label" }, "Wer"), nl), h("div", { class: "field", style: "flex:1 1 7.5rem" }, h("label", { for: "npc-pool" }, "Pool"), np),
      h("div", { class: "field", style: "flex:1 1 7.5rem" }, h("label", { for: "npc-hunger" }, "Hunger"), nh), h("div", { class: "field", style: "flex:1 1 7.5rem" }, h("label", { for: "npc-diff" }, "Schwierigkeit"), nd),
      h("button", { class: "btn", type: "button", onclick: npc }, "Würfeln")),
    complexRoll(after));
}

// Wurf mit Attribut, Fertigkeit und Disziplin für NPC (Werte von Hand) oder einen Charakter (Werte und Hunger aus dem Bogen, änderbar).
// Pool = Attribut + Fertigkeit + Disziplin + Modifikator, wie am Charakterbogen. Läuft ohne Datenbankänderung über postRoll().
function complexRoll(after) {
  const attrs = ATTR.flatMap(([, l]) => l), skills = SKILLS.flatMap(([, l]) => l);
  const num = (id, v, min, max) => h("input", { id, type: "number", min, max, value: v, style: "max-width:100%" });
  const who = h("select", { id: "cx-who", "aria-label": "Wer" }, h("option", { value: "" }, "NPC (Werte von Hand)"), ...S.chars.map(c => h("option", { value: c.id }, c.name)));
  const name = h("input", { id: "cx-name", type: "text", maxlength: 80, placeholder: "Name des NPC" });
  const a = h("select", { id: "cx-attr", "aria-label": "Attribut" }, ...attrs.map(n => h("option", { value: n }, n)));
  const b = h("select", { id: "cx-skill", "aria-label": "Fertigkeit" }, h("option", { value: "" }, "— ohne —"), ...skills.map(n => h("option", { value: n }, n)));
  const d = h("input", { id: "cx-disc", type: "text", maxlength: 40, placeholder: "z. B. Potence", "aria-label": "Disziplin" });
  const va = num("cx-va", 3, 0, 5), vb = num("cx-vb", 0, 0, 5), vd = num("cx-vd", 0, 0, 5), mod = num("cx-mod", 0, -10, 10), hun = num("cx-hunger", 0, 0, 5), diff = num("cx-diff", "", 0, 20);
  diff.placeholder = "offen";
  const poolEl = h("span", { class: "mono", "data-cx-pool": "1" });
  const sheet = () => { const c = S.chars.find(x => x.id === who.value); return c ? normSheet(c.sheet) : null; };
  const pool = () => Math.max(1, (Number(va.value) || 0) + (b.value ? Number(vb.value) || 0 : 0) + (d.value.trim() ? Number(vd.value) || 0 : 0) + (Math.floor(Number(mod.value)) || 0));
  const paint = () => { const p = pool(); poolEl.textContent = "Pool " + p + " · davon " + Math.min(Math.max(0, Math.floor(Number(hun.value)) || 0), p) + " Hunger-Würfel"; };
  const fill = () => { // Werte aus dem Bogen übernehmen (bleiben änderbar)
    const s = sheet(); name.disabled = !!s; if (!s) { paint(); return; }
    va.value = s.attr[a.value] || 0; vb.value = b.value ? (s.skills[b.value] || {}).v || 0 : 0; hun.value = Math.min(5, s.hunger || 0);
    const ds = s.disc.find(x => x.name && x.name.toLowerCase() === d.value.trim().toLowerCase()); if (ds) vd.value = ds.lvl || 0; paint(); };
  who.addEventListener("change", fill); for (const el of [a, b, d]) el.addEventListener("input", fill); for (const el of [va, vb, vd, mod, hun]) el.addEventListener("input", paint);
  paint();
  const go1 = async () => {
    const p = pool(), hunger = Math.max(0, Math.min(5, Math.floor(Number(hun.value)) || 0, p)), difficulty = Math.max(0, Math.floor(Number(diff.value)) || 0), c = S.chars.find(x => x.id === who.value);
    const label = [a.value, b.value, d.value.trim()].filter(Boolean).join(" + ");
    await postRoll({ roll: rollPool(p, hunger), kind: "pool", who: c ? c.name : name.value.trim() || "NPC (Storyteller)", characterId: c ? c.id : null, label, difficulty }); await after();
  };
  const f = (l, id, el, st) => h("div", { class: "field", style: st || "" }, h("label", { for: id }, l), el);
  return h("div", { class: "stack", "data-cx-dice": "1", style: "gap:8px" }, h("h4", { class: "eyebrow", style: "margin:10px 0 0" }, "Wurf mit Attribut, Fertigkeit und Disziplin"),
    h("div", { class: "row", style: "align-items:flex-end" }, f("Wer", "cx-who", who), f("Name (NPC)", "cx-name", name)),
    h("div", { class: "row", style: "align-items:flex-end" }, f("Attribut", "cx-attr", a), f("Wert", "cx-va", va, "flex:1 1 5rem"), f("Fertigkeit", "cx-skill", b), f("Wert", "cx-vb", vb, "flex:1 1 5rem"), f("Disziplin", "cx-disc", d), f("Wert", "cx-vd", vd, "flex:1 1 5rem")),
    h("div", { class: "row", style: "align-items:flex-end" }, f("Modifikator", "cx-mod", mod, "flex:1 1 7.5rem"), f("Hunger", "cx-hunger", hun, "flex:1 1 7.5rem"), f("Schwierigkeit", "cx-diff", diff, "flex:1 1 7.5rem"),
      h("button", { class: "btn primary", type: "button", onclick: go1 }, "Probe werfen"), poolEl));
}
