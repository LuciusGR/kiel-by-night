// Kiel by Night · Charakterbögen (V5, Trait-Namen nach Corebook)
import { h, toast, errMsg, head, guard, confirmBtn, fmtDate, fmtDateTime, onHide, ask } from "../lib.js";
import { rollPool, evaluate, rerollWillpower, d10, verdictText, isOpenResult } from "../dice.ts";
import { die, postRoll, openRequests, ruleLink, loadRuleLinks, rollLogPanel } from "./dicelog.js";
import { sb, S, go, registerView, onCleanup, personName, loadChars, statusOf, isHidden, setLeaveGuard } from "../core.js";
import { baseOf, hasBase, pending as xpPending, canBook, book as xpBook, revert as xpRevert, xpFree as xpFreeOf } from "../xp_logic.ts";
import { validate, normCreation } from "../creator_logic.ts";
import { sheetDiff, addHistory } from "../sheet_history.ts";
import { sheetToFile, parseSheetFile, sheetFileName } from "../sheet_file.ts";
import { download } from "../export.ts";
import { damage, heal, canDamage, healAgg, canHeal, rouse as rouseHunger, clampHunger, snapshot, restore, summary, counts } from "../quick_logic.ts";
import { newDraft, deleteDraft } from "./creator.js";

export const ATTR = [["Körperlich", ["Strength", "Dexterity", "Stamina"]], ["Sozial", ["Charisma", "Manipulation", "Composure"]], ["Geistig", ["Intelligence", "Wits", "Resolve"]]];
export const SKILLS = [["Körperlich", ["Athletics", "Brawl", "Craft", "Drive", "Firearms", "Larceny", "Melee", "Stealth", "Survival"]],
  ["Sozial", ["Animal Ken", "Etiquette", "Insight", "Intimidation", "Leadership", "Performance", "Persuasion", "Streetwise", "Subterfuge"]],
  ["Geistig", ["Academics", "Awareness", "Finance", "Investigation", "Medicine", "Occult", "Politics", "Science", "Technology"]]];

export function normSheet(s) {
  s = JSON.parse(JSON.stringify(s || {}));
  s.attr = s.attr || {}; for (const [, l] of ATTR) for (const a of l) if (s.attr[a] == null) s.attr[a] = 1;
  s.skills = s.skills || {}; for (const [, l] of SKILLS) for (const k of l) if (!s.skills[k]) s.skills[k] = { v: 0, spec: "" };
  s.disc = Array.isArray(s.disc) ? s.disc : [];
  s.merits = Array.isArray(s.merits) ? s.merits : [];   // { name, kind: Vorteil | Hintergrund | Nachteil, dots, note? }
  s.xplog = Array.isArray(s.xplog) ? s.xplog : [];
  s.history = Array.isArray(s.history) ? s.history : [];
  s.goals = Array.isArray(s.goals) ? s.goals : [];      // { t, kind: Ambition | Desire | Ziel, done, d: erledigt am } (seit 1.32.0)  // { d, by, ch: [Text] }: Änderungsprotokoll (sheet_history.js, seit 1.32.0)      // { d: Datum, t: Grund, n: Betrag (positiv erhalten, negativ ausgegeben) }
  s.portrait = s.portrait && s.portrait.path ? s.portrait : null; // { id, path }: ein Bild aus dem Bereich Dokumente
  s.health = Array.isArray(s.health) ? s.health : []; s.wp = Array.isArray(s.wp) ? s.wp : [];
  const humMissing = s.humanity == null || s.humanity === "";
  for (const k of ["hunger", "humanity", "stains", "bp", "xpTotal", "xpSpent"]) s[k] = Number(s[k] || 0);
  if (humMissing) s.humanity = 7;
  for (const k of ["concept", "ambition", "desire", "predator", "sire", "generation", "resonance", "touchstones", "advantages", "notes"]) s[k] = s[k] || "";
  return s;
}

export const canEdit = c => S.isST || (c.owner_id && c.owner_id === S.user.id);

// Clans des Grundregelwerks und der Ergänzungen, als Vorschlag (freie Eingabe bleibt möglich)
export const CLANS = ["Banu Haqim", "Brujah", "Gangrel", "Hecata", "Lasombra", "Malkavian", "Ministry", "Nosferatu", "Ravnos", "Salubri", "Toreador", "Tremere", "Tzimisce", "Ventrue", "Caitiff", "Thin-Blood"];

// Porträt: Bild aus dem Bereich Dokumente (signierte Adresse, eine Stunde gültig). Fehlt die Datei, bleibt der Platz leer.
export function portraitImg(p, cls) {
  if (!p || !p.path) return null;
  const img = h("img", { class: cls, alt: "", hidden: true, onerror: () => img.remove(), onload: () => { img.hidden = false; } });
  sb.storage.from("documents").createSignedUrl(p.path, 3600).then(r => { if (r.data && /^https?:/.test(r.data.signedUrl || "")) img.src = r.data.signedUrl; else img.remove(); }).catch(() => img.remove());
  return img;
}

function staticBoxes(n, cls) { const b = h("span", { class: "boxes" }); for (let i = 0; i < n; i++) b.append(h("span", { class: cls(i) })); return b; }

export function pcCard(c) {
  const sh = normSheet(c.sheet);
  const hmax = (sh.attr.Stamina || 1) + 3, wmax = (sh.attr.Composure || 0) + (sh.attr.Resolve || 0);
  const free = (track, max) => { const k = counts(track, max); return max - k.agg - k.sup; };
  return h("button", { class: "pc", type: "button", onclick: () => go("chars", { id: c.id }) },
    h("span", { class: "eyebrow" }, [c.clan || "Clan offen", c.owner_id ? personName(c.owner_id) : "ohne Spieler"].join(" · "), isHidden(c) ? " " : null, isHidden(c) ? h("span", { class: "badge st", "data-hidden-badge": "1" }, S.isST ? "ausgeblendet" : "für andere ausgeblendet") : null),
    h("div", { class: "pc-title" }, portraitImg(sh.portrait, "avatar"), h("h3", {}, c.name || "Unbenannt")),
    h("div", { class: "row", style: "gap:16px" },
      h("div", {}, h("div", { class: "eyebrow" }, "Hunger"), staticBoxes(5, i => i < sh.hunger ? "hunger" : "")),
      h("div", {}, h("div", { class: "eyebrow", title: "Health " + free(sh.health, hmax) + " von " + hmax }, "Health"), staticBoxes(hmax, i => { const v = (sh.health || [])[i] | 0; return v ? "s" + v : ""; })),
      wmax ? h("div", {}, h("div", { class: "eyebrow", title: "Willpower " + free(sh.wp, wmax) + " von " + wmax }, "Willpower"), staticBoxes(wmax, i => { const v = (sh.wp || [])[i] | 0; return v ? "s" + v : ""; })) : null));
}

const STATUS_LABEL = { draft: "Entwurf", submitted: "Zur Prüfung eingereicht", approved: "Freigegeben" };
// Karte für einen Charakter, der noch nicht freigegeben ist (Entwurf oder eingereicht)
function pendingCard(c) {
  const mine = c.owner_id === S.user.id, st = statusOf(c);
  const open = () => mine ? go("create", { id: c.id }) : go("chars", { id: c.id });
  const sub = st === "submitted" ? (mine ? "Wartet auf die Freischaltung durch den Storyteller." : "Wartet auf deine Prüfung.")
    : c.st_feedback ? "Der Storyteller hat dir eine Rückmeldung geschrieben." : "Noch in Arbeit, nur du siehst ihn.";
  const card = h("button", { class: "pc", type: "button", "data-pending": c.id, "data-status": st, onclick: open },
    h("span", { class: "eyebrow" }, [c.clan || "Clan offen", c.owner_id ? personName(c.owner_id) : "ohne Spieler"].join(" · ")),
    h("div", { class: "pc-title" }, h("h3", {}, c.name || "Unbenannt")),
    h("div", { class: "row", style: "gap:8px;align-items:center" }, h("span", { class: st === "submitted" ? "badge st" : "badge" }, STATUS_LABEL[st]), h("span", { class: "muted", style: "font-size:.86rem" }, sub)),
    h("span", { class: "muted", style: "font-size:.86rem" }, mine ? (st === "draft" ? "Weiter bearbeiten →" : "Ansehen →") : "Prüfen →"));
  // Eigene Entwürfe lassen sich direkt in der Liste löschen (nur Status Entwurf, so erlaubt es auch die Policy characters_delete)
  if (!(mine && st === "draft")) return card;
  return h("div", { class: "pc-wrap" }, card, h("button", { class: "btn small danger", type: "button", "data-delete-draft": c.id, onclick: async () => { if (await deleteDraft(c)) go("chars", null, { replace: true }); } }, "Entwurf löschen"));
}
// Storyteller: ein Charakter erscheint in der Liste oder bleibt dort ausgeblendet (Spalte visible).
// Der Schalter steht seit 1.47.0 im Bereich Storyteller, Gruppe, neben dem zugeordneten Charakter.
export function visibilityToggle(c) {
  const box = h("input", { type: "checkbox", id: "vis-" + c.id, "data-vis": c.id, checked: isHidden(c) ? null : true, style: "width:auto" });
  box.addEventListener("change", async () => {
    box.disabled = true;
    try {
      await guard(sb.from("characters").update({ visible: box.checked }).eq("id", c.id), box.checked ? "„" + c.name + "“ ist in der Liste sichtbar." : "„" + c.name + "“ ist für die Spieler ausgeblendet.");
      c.visible = box.checked;
    } catch (_) { box.checked = !box.checked; }
    box.disabled = false;
  });
  return h("label", { class: "vis", for: "vis-" + c.id }, box, h("span", {}, "In der Liste sichtbar"));
}

registerView("chars", async m => {
  if (S.arg && S.arg.id) return viewSheet(m, S.arg.id);
  await loadChars();
  const newBox = h("div", { style: "margin-bottom:16px" });
  m.append(head("Charaktere", S.isST ? "Freigegebene Bögen sind für die Gruppe sichtbar, ausgeblendete nur für dich und die jeweilige Person. Eingereichte Charaktere prüfst und gibst du hier frei." : "Freigegebene Bögen sind für die Gruppe sichtbar. Bearbeiten können die jeweilige Person und der Storyteller. Mit dem Creator erstellst du einen neuen Charakter, den nur du siehst, bis der Storyteller ihn freigibt.",
    S.isST ? h("button", { class: "btn", type: "button", onclick: () => newBox.replaceChildren(xpForm(() => newBox.replaceChildren())) }, "XP vergeben") : null,
    S.isST ? h("button", { class: "btn", type: "button", onclick: () => newBox.replaceChildren(newCharForm(() => newBox.replaceChildren())) }, "Leeren Charakter anlegen") : null,
    h("button", { class: "btn primary", type: "button", "data-create": "1", onclick: async ev => { ev.currentTarget.disabled = true; try { const id = await newDraft(); go("create", { id }); } catch (_) { ev.target.disabled = false; } } }, "Charakter erstellen")), newBox);
  const mine = S.pending.filter(c => c.owner_id === S.user.id);
  const review = S.isST ? S.pending.filter(c => c.status === "submitted" && c.owner_id !== S.user.id) : [];
  if (review.length) m.append(h("section", { class: "stack", "data-section": "review", style: "margin-bottom:22px" }, h("h3", {}, "Zur Prüfung eingereicht ", h("span", { class: "badge st" }, String(review.length))), h("div", { class: "cards" }, ...review.map(pendingCard))));
  if (mine.length) m.append(h("section", { class: "stack", "data-section": "mine", style: "margin-bottom:22px" }, h("h3", {}, "Meine Charaktere in Arbeit"), h("div", { class: "cards" }, ...mine.map(pendingCard))));
  const cards = h("div", { class: "cards" });
  // Ohne zugeordnete Person steht ein Charakter in keiner Liste (seit 1.47.0); der Storyteller findet ihn unter Storyteller, Gruppe.
  const listed = S.chars.filter(c => c.owner_id);
  for (const c of listed) cards.append(h("div", { class: "pc-wrap" + (S.isST && isHidden(c) ? " is-hidden" : "") }, pcCard(c)));
  if (!listed.length) cards.append(h("div", { class: "empty" }, "Noch keine freigegebenen Charaktere."));
  if (mine.length || review.length) m.append(h("h3", {}, "Freigegebene Charaktere"));
  m.append(cards);
});

// ---------- Verwaltung (nur Storyteller): anlegen, Spieler zuordnen, löschen ----------
export function ownerSelect(id, current) {
  const people = [...S.profiles.values()].sort((a, b) => String(a.display_name).localeCompare(String(b.display_name), "de"));
  return h("select", { id }, h("option", { value: "" }, "— ohne Spieler —"),
    ...people.map(p => h("option", { value: p.id, selected: p.id === current ? true : null }, (p.display_name || "Ohne Namen") + (p.role === "st" ? " (Storyteller)" : ""))));
}
function newCharForm(close) {
  const name = h("input", { type: "text", id: "nc-name", placeholder: "Name des Charakters" }), clan = h("input", { type: "text", id: "nc-clan", placeholder: "z. B. Toreador" });
  const owner = ownerSelect("nc-owner", null);
  return h("div", { class: "panel stack", "data-admin": "newchar" }, h("span", { class: "badge st", style: "align-self:flex-start" }, "Nur Storyteller"), h("h3", {}, "Neuer Charakter"),
    h("div", { class: "row" }, h("div", { class: "field" }, h("label", { for: "nc-name" }, "Name"), name), h("div", { class: "field" }, h("label", { for: "nc-clan" }, "Clan"), clan), h("div", { class: "field" }, h("label", { for: "nc-owner" }, "Spieler"), owner)),
    h("div", { class: "row" },
      h("button", { class: "btn primary", type: "button", onclick: async () => {
        if (!name.value.trim()) { toast("Bitte einen Namen eintragen.", true); return; }
        const sort = S.chars.reduce((mx, c) => Math.max(mx, c.sort || 0), 0) + 1;
        const r = await guard(sb.from("characters").insert({ name: name.value.trim(), clan: clan.value.trim(), owner_id: owner.value || null, sheet: {}, sort }).select("id").single(), "Charakter angelegt.");
        await loadChars(); go("chars", { id: r.id });
      } }, "Anlegen"),
      h("button", { class: "btn", type: "button", onclick: close }, "Abbrechen")));
}
// XP an mehrere Charaktere vergeben: erhöht "XP gesamt" und schreibt einen Eintrag in den XP-Verlauf des Bogens
function xpForm(close) {
  const amount = h("input", { type: "number", id: "xp-amount", min: 1, max: 99, value: 1, style: "max-width:110px" }), reason = h("input", { type: "text", id: "xp-reason", placeholder: "z. B. Session 12" });
  const boxes = S.chars.map(c => ({ c, el: h("input", { type: "checkbox", checked: c.owner_id ? true : null, style: "width:auto", "data-xp-char": c.id }) }));
  return h("div", { class: "panel stack", "data-admin": "xp" }, h("span", { class: "badge st", style: "align-self:flex-start" }, "Nur Storyteller"), h("h3", {}, "XP vergeben"),
    h("div", { class: "row" }, h("div", { class: "field", style: "flex:0 1 120px" }, h("label", { for: "xp-amount" }, "XP je Charakter"), amount), h("div", { class: "field" }, h("label", { for: "xp-reason" }, "Grund (steht im XP-Verlauf)"), reason)),
    h("div", { class: "row", style: "align-items:center" }, ...boxes.map(b => h("label", { class: "row", style: "align-items:center;gap:6px" }, b.el, b.c.name))),
    h("div", { class: "row" },
      h("button", { class: "btn primary", type: "button", onclick: async () => {
        const n = Math.floor(Number(amount.value)); const picked = boxes.filter(b => b.el.checked);
        if (!(n >= 1 && n <= 99)) { toast("Bitte 1 bis 99 XP eintragen.", true); return; }
        if (!picked.length) { toast("Bitte mindestens einen Charakter wählen.", true); return; }
        for (const { c } of picked) {
          // frisch laden, damit keine Änderung des Spielers überschrieben wird
          const cur = await guard(sb.from("characters").select("*").eq("id", c.id).maybeSingle());
          if (!cur) continue;
          const sheet = normSheet(cur.sheet); sheet.history = addHistory(sheet.history, ["XP gesamt " + sheet.xpTotal + " → " + (sheet.xpTotal + n)], S.user.id); sheet.xpTotal += n; sheet.xplog.push({ d: new Date().toISOString().slice(0, 10), t: reason.value.trim() || "vom Storyteller", n });
          await guard(sb.from("characters").update({ sheet }).eq("id", c.id));
        }
        toast(n + " XP an " + picked.length + (picked.length === 1 ? " Charakter" : " Charaktere") + " vergeben."); await loadChars(); go("chars", null, { replace: true });
      } }, "Vergeben"),
      h("button", { class: "btn", type: "button", onclick: close }, "Abbrechen")));
}
function charAdmin(c) {
  const owner = ownerSelect("ca-owner", c.owner_id);
  return h("details", { class: "panel", "data-admin": "char", style: "margin-top:18px" }, h("summary", { class: "muted", style: "cursor:pointer" }, "Verwaltung (nur Storyteller)"),
    h("div", { class: "stack", style: "margin-top:10px" },
      h("div", { class: "row" }, h("div", { class: "field", style: "flex:0 1 320px" }, h("label", { for: "ca-owner" }, "Gehört zu Spieler"), owner),
        h("button", { class: "btn", type: "button", onclick: async () => { await guard(sb.from("characters").update({ owner_id: owner.value || null }).eq("id", c.id), "Zuordnung gespeichert."); await loadChars(); go("chars", { id: c.id }, { replace: true }); } }, "Zuordnung speichern")),
      h("p", { class: "muted expl" }, "Löschen entfernt den Bogen endgültig. Notizen und Kartenknoten der Person bleiben erhalten."),
      h("div", {}, confirmBtn("Charakter löschen", async () => { await guard(sb.from("characters").delete().eq("id", c.id), "Charakter gelöscht."); await loadChars(); go("chars", null, { replace: true }); }))));
}

// Eingereichter Charakter: Der Storyteller prüft, gibt frei oder schickt mit Rückmeldung zurück. Der Besitzer kann zurückziehen.
function reviewBox(c) {
  const mine = c.owner_id === S.user.id;
  const cr = c.creation && c.creation.v ? normCreation(c.creation) : null, v = cr ? validate(cr) : null;
  const wrapBox = h("div", { class: "panel stack", "data-review": c.id, style: "margin-bottom:16px" });
  const done = async (msg) => { toast(msg); await loadChars(); go("chars", null, { replace: true }); };
  if (S.isST) {
    const fb = h("textarea", { id: "review-feedback", placeholder: "Rückmeldung an die Person: was soll geändert werden?", style: "min-height:90px" });
    const errs = v ? v.problems.filter(p => p.level === "err") : [], warns = v ? v.problems.filter(p => p.level === "warn") : [];
    wrapBox.append(h("span", { class: "badge st", style: "align-self:flex-start" }, "Zur Prüfung eingereicht"),
      h("h3", {}, "Freischaltung von „" + (c.name || "Unbenannt") + "“"),
      h("p", { class: "muted" }, personName(c.owner_id) + (c.submitted_at ? " hat den Charakter am " + fmtDate(c.submitted_at) + " eingereicht." : " hat den Charakter eingereicht.") + " Erst nach der Freischaltung erscheint er in der Liste."),
      v ? h("div", { class: "notice " + (errs.length ? "bad" : ""), "data-check": errs.length ? "err" : "ok" },
        errs.length ? "Die Regelprüfung des Creators meldet " + errs.length + " Fehler" + (warns.length ? " und " + warns.length + " Hinweise" : "") + "."
          : warns.length ? "Die Regelprüfung des Creators ist bestanden, mit " + warns.length + (warns.length === 1 ? " Hinweis." : " Hinweisen.") : "Die Regelprüfung des Creators ist ohne Beanstandung bestanden.")
        : h("p", { class: "muted" }, "Dieser Charakter stammt nicht aus dem Creator, es gibt keine Regelprüfung."),
      ...(v && (errs.length || warns.length) ? [h("ul", { class: "check-list" }, ...[...errs, ...warns].map(p => h("li", { class: p.level }, h("span", { class: "badge" + (p.level === "err" ? " st" : "") }, p.level === "err" ? "Fehler" : "Hinweis"), " ", p.text)))] : []),
      h("div", { class: "field" }, h("label", { for: "review-feedback" }, "Rückmeldung (optional bei Freischaltung, sinnvoll beim Zurückgeben)"), fb),
      h("div", { class: "row" },
        h("button", { class: "btn primary", type: "button", "data-approve": "1", onclick: async () => { await guard(sb.from("characters").update({ status: "approved", visible: true, st_feedback: "" }).eq("id", c.id)); await done("„" + c.name + "“ ist freigegeben und steht in der Liste."); } }, "Freischalten"),
        h("button", { class: "btn", type: "button", "data-return": "1", onclick: async () => { if (!fb.value.trim()) { toast("Bitte eine Rückmeldung schreiben, damit die Person weiß, was zu ändern ist.", true); return; }
          await guard(sb.rpc("return_character", { p_id: c.id, p_feedback: fb.value.trim() })); await done("Zurück an " + personName(c.owner_id) + " geschickt."); } }, "Zurück an den Spieler")));
  } else if (mine) {
    wrapBox.append(h("span", { class: "badge st", style: "align-self:flex-start" }, "Zur Prüfung eingereicht"), h("h3", {}, "Wartet auf die Freischaltung"),
      h("p", { class: "muted" }, "Der Storyteller prüft deinen Charakter. Bis dahin siehst nur du ihn, er ist gesperrt. Willst du noch etwas ändern, ziehe ihn zurück."),
      h("div", {}, h("button", { class: "btn", type: "button", "data-withdraw": "1", onclick: async () => { await guard(sb.from("characters").update({ status: "draft" }).eq("id", c.id)); toast("Zurückgezogen, du kannst weiter bearbeiten."); await loadChars(); go("create", { id: c.id }, { replace: true }); } }, "Zurückziehen und weiter bearbeiten")));
  }
  return wrapBox;
}

async function viewSheet(m, id) {
  const { data: c, error } = await sb.from("characters").select("*").eq("id", id).maybeSingle();
  if (error) { m.append(h("div", { class: "notice bad" }, errMsg(error))); return; }
  if (!c) { m.append(h("p", {}, h("button", { class: "linkbtn", type: "button", onclick: () => go("chars") }, "← Alle Charaktere")), h("div", { class: "empty", style: "margin-top:12px" }, "Dieser Bogen existiert nicht.")); return; }
  const cst = statusOf(c);
  // Entwürfe bearbeitet der Besitzer nur im Creator
  if (cst === "draft") { if (c.owner_id === S.user.id) { go("create", { id: c.id }, { replace: true }); return; } m.append(h("div", { class: "empty" }, "Dieser Charakter ist noch ein Entwurf.")); return; }
  // Eingereichte Bögen sind für den Besitzer gesperrt (Datenbank und Oberfläche), der Storyteller darf weiter ändern
  const editable = canEdit(c) && !(cst === "submitted" && !S.isST);
  const data = { name: c.name, clan: c.clan };
  const sheet = normSheet(c.sheet);
  if (!hasBase(sheet)) sheet.xpBase = baseOf(sheet);   // XP-Bezugslinie (seit 1.78.0): Stand, ab dem Steigerungen XP kosten
  let timer = null, pending = false, stamp = c.updated_at, conflict = false;
  let base = JSON.parse(JSON.stringify(sheet));   // Stand der letzten Speicherung, für das Änderungsprotokoll
  const conflictBox = h("div", {});
  const stateEl = h("span", { class: "save-state", role: "status" }, "");
  const title = h("h2", {}, c.name || "Unbenannt");
  const wrap = h("div", {}), quickWrap = h("div", { class: "sheet-slot" }), diceWrap = h("div", { class: "sheet-slot", style: "margin:0 0 18px" }); // Würfeln steht außerhalb des Bogens: Es bleibt auch in der Ansicht bedienbar und ändert nichts
  // Zwei Modi: Ansicht (Standard, alles gesperrt) und Bearbeitung. Wer den Bogen nicht ändern darf, sieht nur die Ansicht.
  let mode = "view";
  const isEdit = () => editable && mode === "edit";
  const hint = () => !editable ? (cst === "submitted" ? "Eingereicht und gesperrt, bis der Storyteller entschieden hat." : "Nur Lesen. Bearbeiten können die Person selbst und der Storyteller.")
    : mode === "edit" ? "Bearbeitung: Änderungen werden automatisch gespeichert." : "Ansicht: Bearbeiten ist gesperrt. Zum Ändern oben auf „Bearbeitung“ umschalten.";
  const hintEl = h("p", {}, hint());
  // Bogen als Datei (seit 1.32.0): alle, die ihn sehen, laden ihn herunter; wer ihn ändern darf, lädt eine Datei als neuen Stand (mit Rückfrage).
  // Name, Porträt und Änderungsprotokoll bleiben; der Clan kommt aus der Datei, wenn der Bogen noch keinen hat.
  const fileInput = h("input", { type: "file", accept: "application/json,.json", hidden: true, "aria-label": "Bogen-Datei wählen", "data-sheet-import": "1", onchange: async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
    let got; try { got = parseSheetFile(await f.text()); } catch (err) { toast(err.message, true); return; }
    if (!(await ask("Bogen aus Datei laden", "Alle Werte dieses Bogens werden durch die Datei" + (got.name ? " „" + got.name + "“" : "") + " ersetzt. Name, Porträt und Änderungsprotokoll bleiben. Die Änderung steht danach im Protokoll.", "Ersetzen"))) return;
    const keep = { history: sheet.history, portrait: sheet.portrait };
    const next = normSheet(got.sheet); for (const k of Object.keys(sheet)) delete sheet[k]; Object.assign(sheet, next, keep);
    if (!data.clan && got.clan) data.clan = got.clan;
    save(); draw(); toast("Bogen geladen. Er wird gespeichert.");
  } });
  const fileBox = h("span", { class: "row", style: "gap:6px" },
    h("button", { class: "btn small", type: "button", "data-sheet-export": "1", onclick: () => download(sheetFileName(data.name), sheetToFile(data, sheet), "application/json") }, "Als Datei"),
    editable ? h("button", { class: "btn small", type: "button", onclick: () => fileInput.click() }, "Aus Datei laden") : null, fileInput);
  const bView = h("button", { type: "button", onclick: () => setMode("view") }, "Ansicht"), bEdit = h("button", { type: "button", onclick: () => setMode("edit") }, "Bearbeitung");
  const modeToggle = editable ? h("div", { class: "toggle", role: "group", "aria-label": "Modus" }, bView, bEdit) : null;
  const paintMode = () => { bView.setAttribute("aria-pressed", String(mode === "view")); bEdit.setAttribute("aria-pressed", String(mode === "edit")); hintEl.textContent = hint(); };
  function setMode(next) { if (next === mode) return; if (next === "view" && pending) flush(); mode = next; paintMode(); draw(); }
  paintMode();
  m.append(h("div", { class: "head" }, h("div", {},
    h("button", { class: "linkbtn", type: "button", onclick: () => go("chars") }, "← Alle Charaktere"), title,
    hintEl), h("div", { class: "row" }, modeToggle, fileBox, stateEl)), cst === "submitted" ? reviewBox(c) : null, sectionNav(m), conflictBox, diceWrap, rollLogPanel(), quickWrap, wrap);

  // Speichern mit Schutz vor gleichzeitigem Bearbeiten: Geschrieben wird nur, wenn der Bogen seit dem Laden unverändert ist
  // (Vergleich über updated_at). Sonst erscheint ein Hinweis mit "Neu laden" und "Überschreiben".
  async function flush(force) {
    clearTimeout(timer); timer = null;
    if (!pending && !force) return;
    if (conflict && !force) return;
    pending = false;
    stateEl.textContent = "Speichert …";
    const ch = sheetDiff(base, sheet); if (ch.length) sheet.history = addHistory(sheet.history, ch, S.user.id);
    let q = sb.from("characters").update({ name: data.name || "", clan: data.clan || "", sheet }).eq("id", id);
    if (!force && stamp) q = q.eq("updated_at", stamp);
    const { data: rows, error } = await q.select("updated_at");
    if (error) { stateEl.textContent = "Nicht gespeichert"; toast(errMsg(error), true); return; }
    if (!rows || !rows.length) {
      conflict = true; pending = true; stateEl.textContent = "Nicht gespeichert";
      conflictBox.replaceChildren(h("div", { class: "notice bad", role: "alert", "data-conflict": "1", style: "margin-bottom:14px" },
        "Dieser Bogen wurde inzwischen von jemand anderem geändert. Deine letzte Änderung ist noch nicht gespeichert. ",
        h("span", { class: "row", style: "margin-top:8px" },
          h("button", { class: "btn small", type: "button", onclick: () => { pending = false; go("chars", { id }, { replace: true }); } }, "Neu laden (meine Änderung verwerfen)"),
          h("button", { class: "btn small danger", type: "button", onclick: async () => { conflict = false; conflictBox.replaceChildren(); await flush(true); } }, "Mit meinem Stand überschreiben"))));
      return;
    }
    stamp = rows[0].updated_at; base = JSON.parse(JSON.stringify(sheet));
    if (ch.length) { const old = wrap.querySelector("[data-sheet-history]"); if (old) { const nu = historyPanel(sheet); nu.open = old.open; old.replaceWith(nu); } }
    stateEl.textContent = "Gespeichert";
    const local = S.chars.find(x => x.id === id); if (local) Object.assign(local, { name: data.name, clan: data.clan, sheet: JSON.parse(JSON.stringify(sheet)) });
  }
  const save = () => { pending = true; stateEl.textContent = "Ungespeichert …"; clearTimeout(timer); timer = setTimeout(flush, 800); };
  onCleanup(() => { if (pending) flush(); });
  window.addEventListener("beforeunload", flushOnUnload);
  onCleanup(() => window.removeEventListener("beforeunload", flushOnUnload));
  onCleanup(onHide(() => { if (pending) flush(); }));   // Tab zu oder App gewechselt: sofort speichern, nicht erst nach 800 ms
  function flushOnUnload(e) { if (pending) { flush(); e.preventDefault(); } }

  // Schnellleiste: Hunger, Rouse, Willpower und Health mit einem Tipp, auch in der Ansicht (für alle, die den Bogen ändern dürfen).
  // Jede Aktion merkt sich den Stand davor; "Rückgängig" nimmt die letzte zurück (bis zu 20). Ein Rouse-Wurf bleibt im Würfelprotokoll stehen.
  const undo = [], quick = { msg: "" };
  const act = (label, fn) => { undo.push({ label, snap: snapshot(sheet) }); if (undo.length > 20) undo.shift(); fn(); save(); drawSheet(); };
  const apply = editable ? {
    rouse: v => { const r = rouseHunger(sheet.hunger, v); if (!r.blocked) act("Rouse Check", () => { sheet.hunger = r.hunger; }); return r; },
    spendWp: () => { if (canDamage(sheet.wp, wmaxOf())) act("Willpower ausgegeben", () => { sheet.wp = damage(sheet.wp, wmaxOf(), "sup").track; }); },
  } : null;
  const wmaxOf = () => (sheet.attr.Composure || 0) + (sheet.attr.Resolve || 0), hmaxOf = () => (sheet.attr.Stamina || 0) + 3;
  function quickBar() {
    const b = (label, aria, fn, extra) => h("button", { class: "btn small" + (extra || ""), type: "button", "aria-label": aria, onclick: fn }, label);
    const doRouse = () => {
      if (clampHunger(sheet.hunger) >= 5) { quick.msg = "Hunger 5: kein freiwilliger Rouse Check. Ein erzwungener Check (z. B. Aufwachen) führt zum Hunger-Frenzy-Test, Schwierigkeit 4 (V5 Grundregelwerk S. 211)."; drawSheet(); return; }
      const v = d10(); postRoll({ roll: { normal: [v], hunger: [] }, kind: "rouse", who: c.name || "", characterId: c.id });
      const r = apply.rouse(v); quick.msg = "Rouse Check: " + v + (r.ok ? " · Hunger bleibt bei " + r.hunger : " · Hunger steigt auf " + r.hunger); drawSheet();
    };
    const step = (label, fn) => () => { quick.msg = label; act(label, fn); };
    // Schaden nur, solange ein Kästchen nicht schwer ist; sonst Knopf gesperrt und kein Eintrag im Rückgängig-Verlauf
    const heal1 = (label, aria, can, actLabel, fn, tip) => h("button", { class: "btn small", type: "button", "aria-label": aria, disabled: can ? null : true, title: can ? tip : "Nichts zu heilen", onclick: step(actLabel, fn) }, label);
    const wpFull = !canDamage(sheet.wp, wmaxOf()), hpFull = !canDamage(sheet.health, hmaxOf());
    const dmg = (label, aria, full, actLabel, fn) => h("button", { class: "btn small", type: "button", "aria-label": aria, disabled: full ? true : null, title: full ? "Alle Kästchen sind schwer beschädigt" : null, onclick: step(actLabel, fn) }, label);
    // Kästchen wie in der Übersicht: oberflächlich = Querstrich, schwer = gefüllt mit Kreuz (V5 Grundregelwerk S. 123-130)
    const trk = (arr, len, label) => h("span", { class: "boxes", role: "img", "data-quick-boxes": label, "aria-label": label + ": " + trackText(arr, len) }, ...Array.from({ length: len }, (_, i) => h("span", { class: (arr[i] | 0) ? "s" + (arr[i] | 0) : "" })));
    const last = undo[undo.length - 1];
    return h("div", { class: "panel quickbar no-print", "data-quickbar": "1" },
      h("div", { class: "row", style: "align-items:center;justify-content:space-between" }, h("h4", { style: "margin:0" }, "Schnellleiste"), h("span", { class: "sr-only", "data-quick-state": "1" }, summary(sheet, hmaxOf(), wmaxOf()))),
      h("div", { class: "quick-groups" },
        h("div", { class: "quick-group" }, h("span", { class: "eyebrow" }, "Hunger"), h("span", { class: "boxes", role: "img", "data-quick-boxes": "Hunger", "aria-label": "Hunger: " + clampHunger(sheet.hunger) }, ...Array.from({ length: 5 }, (_, i) => h("span", { class: i < clampHunger(sheet.hunger) ? "hunger" : "" }))),
          b("−1", "Hunger −1", step("Hunger −1", () => { sheet.hunger = clampHunger(sheet.hunger - 1); })),
          b("+1", "Hunger +1", step("Hunger +1", () => { sheet.hunger = clampHunger(sheet.hunger + 1); })),
          b("Rouse", "Rouse Check würfeln und Hunger eintragen", doRouse, " primary")),
        h("div", { class: "quick-group" }, h("span", { class: "eyebrow" }, "Willpower"), trk(sheet.wp, wmaxOf(), "Willpower"),
          dmg("ausgeben", "Willpower ausgeben (oberflächlich)", wpFull, "Willpower ausgegeben", () => { sheet.wp = damage(sheet.wp, wmaxOf(), "sup").track; }),
          dmg("schwer", "Willpower schwerer Schaden", wpFull, "Willpower schwer", () => { sheet.wp = damage(sheet.wp, wmaxOf(), "agg").track; }),
          heal1("heilen", "Willpower 1 oberflächlich heilen", canHeal(sheet.wp, wmaxOf(), "sup"), "Willpower geheilt", () => { sheet.wp = heal(sheet.wp, wmaxOf()); }, "Ein oberflächliches Kästchen heilen"),
          heal1("schwer heilen", "Willpower 1 schweren Schaden heilen", canHeal(sheet.wp, wmaxOf(), "agg"), "Willpower schwer geheilt", () => { sheet.wp = healAgg(sheet.wp, wmaxOf()); }, "Ein schweres Kästchen heilen (V5: am Sitzungsende für das Verfolgen der Ambition)")),
        h("div", { class: "quick-group" }, h("span", { class: "eyebrow" }, "Health"), trk(sheet.health, hmaxOf(), "Health"),
          dmg("oberfl.", "Health oberflächlicher Schaden", hpFull, "Health oberflächlich", () => { sheet.health = damage(sheet.health, hmaxOf(), "sup").track; }),
          dmg("schwer", "Health schwerer Schaden", hpFull, "Health schwer", () => { sheet.health = damage(sheet.health, hmaxOf(), "agg").track; }),
          heal1("heilen", "Health 1 oberflächlich heilen", canHeal(sheet.health, hmaxOf(), "sup"), "Health geheilt", () => { sheet.health = heal(sheet.health, hmaxOf()); }, "Ein oberflächliches Kästchen heilen (Vampir: 1 Rouse Check)"),
          heal1("schwer heilen", "Health 1 schweren Schaden heilen", canHeal(sheet.health, hmaxOf(), "agg"), "Health schwer geheilt", () => { sheet.health = healAgg(sheet.health, hmaxOf()); }, "Ein schweres Kästchen heilen (Vampir: ein Level je Nacht nach 3 Rouse Checks, V5 Grundregelwerk S. 218)"))),
      h("div", { class: "row", style: "align-items:center" },
        h("button", { class: "btn small", type: "button", "data-quick-undo": "1", disabled: last ? null : true, onclick: () => { const u = undo.pop(); if (!u) return; restore(sheet, u.snap); quick.msg = "Zurückgenommen: " + u.label + (u.label === "Rouse Check" ? " (der Wurf bleibt im Würfelprotokoll)" : ""); save(); drawSheet(); } }, last ? "Rückgängig: " + last.label : "Rückgängig"),
        h("span", { class: "muted", role: "status", "data-quick-msg": "1", style: "font-size:.86rem" }, quick.msg)),
      wpFull || hpFull ? h("p", { class: "muted", role: "status", "data-quick-full": "1", style: "font-size:.84rem;margin:0" }, (wpFull && hpFull ? "Willpower und Health" : wpFull ? "Willpower" : "Health") + ": alle Kästchen sind schwer beschädigt, weiterer Schaden ist nicht möglich.") : null,
      h("details", { class: "quick-help", "data-quick-help": "1" }, h("summary", { class: "muted", style: "font-size:.84rem;cursor:pointer" }, "? Erklärung der Kästchen und des Heilens"), h("p", { class: "muted", style: "font-size:.8rem;margin:6px 0 0" }, "Kästchen: Querstrich = oberflächlicher Schaden, gefüllt mit Kreuz = schwerer Schaden. Ein Tipp = ein Kästchen. Oberflächlichen Schaden halbierst du vorher selbst. Voller Tracker: oberflächlich wird schwer. „Heilen“ nimmt ein oberflächliches Kästchen weg, „schwer heilen“ ein schweres (Vampire: ein Level je Nacht nach 3 Rouse Checks, V5 Grundregelwerk S. 218; die Rouse Checks würfelst du selbst).")));
  }
  // XP-Abbuchung (seit 1.78.0): offene Steigerungen kosten XP und werden mit "Übernehmen" gebucht. Der ST schaltet das je Bogen ab (sheet.xpFree).
  const xpOn = () => !sheet.xpFree;
  const xpCtl = {
    on: xpOn, clan: () => data.clan, st: S.isST,
    book: () => { const p = xpPending(sheet, data.clan); if (!xpBook(sheet, p)) { toast("Nicht gebucht: nicht genug XP oder Werte unter dem gebuchten Stand.", true); return false; } sheet.history = addHistory(sheet.history, ["XP ausgegeben " + (sheet.xpSpent - p.total) + " → " + sheet.xpSpent], S.user.id); save(); draw(); toast(p.total + " XP gebucht."); return true; },
    discard: () => { xpRevert(sheet); sheet.xpBase = baseOf(sheet); save(); draw(); },
    setFree: on => { sheet.xpFree = on; sheet.xpBase = baseOf(sheet); sheet.history = addHistory(sheet.history, [on ? "Freie Bearbeitung ohne XP eingeschaltet" : "Freie Bearbeitung ohne XP ausgeschaltet"], S.user.id); save(); draw(); },
  };
  if (editable) {
    setLeaveGuard((view, arg, opts) => {
      if (!xpOn()) return true;
      const p = xpPending(sheet, data.clan); if (!p.items.length && !p.problems.length) return true;
      const leave = () => go(view, arg, { ...(opts || {}), force: true });
      const dlg = h("dialog", { "data-xp-leave": "1" }, h("div", { class: "stack" }, h("h3", {}, "Offene XP-Buchung"),
        h("p", {}, "Am Bogen sind Steigerungen nicht gebucht. Übernehmen zieht " + p.total + " XP ab (frei: " + xpFreeOf(sheet) + "), Verwerfen stellt den gebuchten Stand wieder her."),
        h("ul", { class: "check-list" }, ...p.items.map(x => h("li", {}, x.label + " · " + x.cost + " XP")), ...p.problems.map(x => h("li", { class: "err" }, x + " (nicht erlaubt)"))),
        !canBook(sheet, p) ? h("div", { class: "notice bad" }, p.problems.length ? "Werte unter dem gebuchten Stand lassen sich nicht übernehmen." : "Nicht genug XP für diese Buchung.") : null,
        h("div", { class: "row" },
          h("button", { class: "btn primary", type: "button", "data-xp-leave-book": "1", disabled: canBook(sheet, p) ? null : true, onclick: () => { if (xpCtl.book()) { dlg.close(); dlg.remove(); leave(); } } }, "Übernehmen und verlassen"),
          h("button", { class: "btn danger", type: "button", "data-xp-leave-discard": "1", onclick: () => { xpRevert(sheet); sheet.xpBase = baseOf(sheet); save(); dlg.close(); dlg.remove(); leave(); } }, "Verwerfen und verlassen"),
          h("button", { class: "btn", type: "button", "data-xp-leave-stay": "1", onclick: () => { dlg.close(); dlg.remove(); } }, "Hier bleiben"))));
      document.body.append(dlg); dlg.showModal(); return false;
    });
  }
  const drawSheet = () => { title.textContent = data.name || "Unbenannt"; wrap.replaceChildren(sheetUI(data, sheet, isEdit(), save, draw, xpCtl)); quickWrap.replaceChildren(editable ? fold(quickBar(), "Schnellleiste") : ""); };
  const draw = () => { drawSheet(); diceWrap.replaceChildren(S.isST || c.owner_id === S.user.id ? dicePanel(sheet, c, apply) : ""); };   // gewürfelt wird nur für eigene Charaktere (der ST für alle)
  wrap.addEventListener("pick-portrait", async () => {
    // Porträt wählen: ein Bild aus dem Bereich Dokumente (dort hochladen, hier auswählen)
    const { data: docs } = await sb.from("documents").select("id, title, storage_path, content_type, draft");
    const imgs = (docs || []).filter(d => /^image\//.test(d.content_type || "") && !d.draft);
    const sel = h("select", { id: "portrait-doc" }, h("option", { value: "" }, "— kein Bild —"), ...imgs.map(d => h("option", { value: d.id, selected: sheet.portrait && sheet.portrait.id === d.id ? true : null }, d.title)));
    const dlg = h("dialog", {}, h("div", { class: "stack" }, h("h3", {}, "Porträt wählen"),
      h("p", { class: "muted expl" }, imgs.length ? "Bilder aus dem Bereich Dokumente. Ein neues Bild lädst du dort hoch." : "Im Bereich Dokumente liegt noch kein Bild. Lade dort eines hoch und wähle es dann hier aus."),
      h("div", { class: "field" }, h("label", { for: "portrait-doc" }, "Bild"), sel),
      h("div", { class: "row" }, h("button", { class: "btn primary", type: "button", onclick: () => { const d = imgs.find(x => x.id === sel.value); sheet.portrait = d ? { id: d.id, path: d.storage_path } : null; save(); draw(); dlg.close(); dlg.remove(); } }, "Übernehmen"),
        h("button", { class: "btn", type: "button", onclick: () => { dlg.close(); dlg.remove(); } }, "Abbrechen"))));
    document.body.append(dlg); dlg.showModal();
  });
  draw();
  if (S.isST) m.append(charAdmin(c));
}

export function dotsUI(val, max, editable, set, label) {
  const d = h("span", { class: "dots", "aria-disabled": editable ? null : "true" });
  for (let i = 0; i < max; i++) d.append(h("button", { type: "button", class: i < val ? "on" : "", "aria-label": (label ? label + ": " : "") + (i + 1) + " Punkte", disabled: editable ? null : true, onclick: () => set(val === i + 1 ? i : i + 1) }));
  return d;
}
const STATES = ["leer", "oberflächlich", "schwer"];
function trackText(arr, len) { const a = Array.from({ length: len }, (_, i) => arr[i] | 0); const n = v => a.filter(x => x === v).length; return n(2) + " schwer, " + n(1) + " oberflächlich, " + n(0) + " frei"; }
function trackUI(arr, len, editable, set, label) {
  const b = h("span", { class: "boxes" });
  for (let i = 0; i < len; i++) {
    const v = arr[i] | 0;
    b.append(h("button", { type: "button", class: v ? "s" + v : "", title: STATES[v], "aria-label": label + " Kästchen " + (i + 1) + ": " + STATES[v], disabled: editable ? null : true,
      onclick: () => { const a = arr.slice(0, len); while (a.length < len) a.push(0); a[i] = ((a[i] | 0) + 1) % 3; set(a); } }));
  }
  return b;
}

const meritOpen = new WeakSet();   // aufgeklappte Beschreibungen der Vorteile (nur Anzeige, nicht im Bogen gespeichert)
function sheetUI(data, s, ed, save, redraw, xp) {
  xp = xp || { on: () => false, st: true, clan: () => "" };
  const saveRaw = save; let xpRefresh = () => {}; save = () => { saveRaw(); xpRefresh(); };
  const txt = (label, key, obj = s, ph = "") => { const id = "f-" + key; return h("div", { class: "field" }, h("label", { for: id }, label), h("input", { type: "text", id, value: obj[key] || "", placeholder: ph, disabled: ed ? null : true, oninput: e => { obj[key] = e.target.value; save(); } })); };
  const area = (label, key, ph) => { const id = "f-" + key; return h("div", { class: "field" }, h("label", { for: id }, label), h("textarea", { id, placeholder: ph || "", disabled: ed ? null : true, oninput: e => { s[key] = e.target.value; save(); } }, s[key])); };
  const set = fn => {
    if (!xp.on()) { fn(); save(); redraw(); return; }
    // XP an: Eine Änderung, die unter den gebuchten Stand fällt oder mehr kostet als frei ist, wird zurückgenommen.
    const before = JSON.stringify(s), p0 = xpPending(s, xp.clan());
    fn();
    const p1 = xpPending(s, xp.clan());
    const tooMuch = p1.total > p0.total && p1.total > xpFreeOf(s), lower = p1.problems.length > p0.problems.length;
    if (tooMuch || lower) {
      const b = JSON.parse(before); for (const k of Object.keys(s)) delete s[k]; Object.assign(s, b);
      toast(lower ? "Senken unter den gebuchten Stand ist nicht möglich (V5 erstattet keine XP). Der ST kann die Bearbeitung freischalten." : "Nicht genug XP: offene Buchung " + p1.total + ", frei " + xpFreeOf(s) + ".", true);
      redraw(); return;
    }
    save(); redraw();
  };
  const hmax = (s.attr.Stamina || 0) + 3, wmax = (s.attr.Composure || 0) + (s.attr.Resolve || 0);
  const out = h("div", { class: "sheet" });
  // Feste Statusleiste (UX-Review C2): Hunger, Willpower, Health bleiben beim Scrollen sichtbar, eine Darstellung für den Zustand am Tisch
  { const hm = (s.attr.Stamina || 0) + 3, wm = (s.attr.Composure || 0) + (s.attr.Resolve || 0), fr = (t, m) => { const k = counts(t, m); return m - k.agg - k.sup; };
    out.append(h("div", { class: "status-strip no-print", "data-status-strip": "1", role: "group", "aria-label": "Zustand" },
      h("span", {}, h("span", { class: "eyebrow" }, "Hunger"), staticBoxes(5, i => i < s.hunger ? "hunger" : "")),
      wm ? h("span", {}, h("span", { class: "eyebrow", "aria-label": "Willpower " + fr(s.wp, wm) + " von " + wm }, "Willpower"), staticBoxes(wm, i => { const v = (s.wp || [])[i] | 0; return v ? "s" + v : ""; })) : null,
      h("span", {}, h("span", { class: "eyebrow", "aria-label": "Health " + fr(s.health, hm) + " von " + hm }, "Health"), staticBoxes(hm, i => { const v = (s.health || [])[i] | 0; return v ? "s" + v : ""; })))); }
  const clanField = txt("Clan", "clan", data); clanField.querySelector("input").setAttribute("list", "clan-list");
  out.append(h("datalist", { id: "clan-list" }, ...CLANS.map(c => h("option", { value: c }))));
  out.append(h("div", { class: "panel stack", "data-sec": "Kopf" },
    s.portrait || ed ? h("div", { class: "row", style: "align-items:center" }, portraitImg(s.portrait, "portrait"),
      ed ? h("button", { class: "btn small", type: "button", onclick: () => out.dispatchEvent(new CustomEvent("pick-portrait", { bubbles: true })) }, s.portrait ? "Porträt ändern" : "Porträt wählen") : null) : null,
    h("div", { class: "row" }, txt("Name", "name", data), clanField, txt("Konzept", "concept"), txt("Prädator-Typ", "predator")),
    h("div", { class: "row" }, txt("Ambition", "ambition"), txt("Desire", "desire"), txt("Erzeuger (Sire)", "sire"), txt("Generation", "generation"))));
  const attrs = h("div", { class: "grid3" });
  for (const [g, l] of ATTR) attrs.append(h("div", {}, h("h4", {}, g), ...l.map(a => h("div", { class: "trait" }, h("span", { class: "name" }, a), dotsUI(s.attr[a], 5, ed, v => set(() => s.attr[a] = v), a)))));
  out.append(h("div", { class: "panel", "data-sec": "Attribute" }, h("h4", {}, "Attribute"), attrs));
  const sk = h("div", { class: "grid3" });
  for (const [g, l] of SKILLS) sk.append(h("div", {}, h("h4", {}, g), ...l.map(k => h("div", { class: "skill" }, h("span", { class: "name" }, k), dotsUI(s.skills[k].v, 5, ed, v => set(() => s.skills[k].v = v), k),
    h("input", { class: "spec", type: "text", id: "spec-" + k.replace(/\s/g, ""), placeholder: "Spezialisierung", value: s.skills[k].spec || "", disabled: ed ? null : true, "aria-label": "Spezialisierung " + k, oninput: e => { s.skills[k].spec = e.target.value; save(); } })))));
  out.append(h("div", { class: "panel", "data-sec": "Fertigkeiten" }, h("h4", {}, "Fertigkeiten"), sk));
  const hum = h("span", { class: "boxes" });
  for (let i = 0; i < 10; i++) hum.append(h("button", { type: "button", class: i < s.humanity ? "hum" : (i >= 10 - s.stains ? "stain" : ""), "aria-label": "Humanity " + (i + 1), disabled: ed ? null : true, onclick: () => set(() => s.humanity = (s.humanity === i + 1 ? i : i + 1)) }));
  const hung = h("span", { class: "boxes" });
  for (let i = 0; i < 5; i++) hung.append(h("button", { type: "button", class: i < s.hunger ? "hunger" : "", "aria-label": "Hunger " + (i + 1), disabled: ed ? null : true, onclick: () => set(() => s.hunger = (s.hunger === i + 1 ? i : i + 1)) }));
  // Zahlenfelder zeichnen den Bogen nicht neu (sonst gehen Fokus und Eingabe im nächsten Feld verloren)
  const xpLock = xp.on() && !xp.st;   // Mit XP-Abbuchung stellen nur ST die XP-Summen ein
  const xpText = () => "XP frei: " + (s.xpTotal - s.xpSpent), xpFree = h("div", { class: "mono muted" }, xpText());
  const num = (label, key, min, max, locked) => { const id = "n-" + key; return h("div", { class: "field", style: "flex:0 1 110px" }, h("label", { for: id }, label), h("input", { type: "number", id, min, max, value: s[key], disabled: ed && !locked ? null : true, onchange: e => { e.target.value = s[key]; }, oninput: e => { s[key] = Math.max(min, Math.min(max, Number(e.target.value) || 0)); xpFree.textContent = xpText(); save(); } })); };
  out.append(h("div", { class: "panel", "data-sec": "Zustand" }, h("div", { class: "grid3 zs-groups" },
    h("div", { class: "stack zs-group" }, h("h4", { "data-max": String(hmax) }, "Health"), trackUI(s.health, hmax, ed, a => set(() => s.health = a), "Health"), h("h4", { "data-max": String(wmax) }, "Willpower"), trackUI(s.wp, wmax, ed, a => set(() => s.wp = a), "Willpower"), h("p", { class: "muted expl", style: "font-size:.82rem" }, "Klick: leer → oberflächlich → schwer. Health = Stamina + 3, Willpower = Composure + Resolve.")),
    h("div", { class: "stack zs-group" }, h("h4", { "data-humanity": String(s.humanity), "data-stains": String(s.stains) }, "Humanity · Stains"), hum,
      h("div", { class: "row" }, h("button", { class: "btn small", type: "button", disabled: ed ? null : true, onclick: () => set(() => s.stains = Math.max(0, s.stains - 1)) }, "Stain −"), h("button", { class: "btn small", type: "button", disabled: ed ? null : true, onclick: () => set(() => s.stains = Math.min(10, s.stains + 1)) }, "Stain +")),
      h("h4", {}, "Hunger"), hung),
    h("div", { class: "stack zs-group" }, h("div", { class: "row" }, num("Blood Potency", "bp", 0, 10)), txt("Resonanz", "resonance")))));
  const discs = h("div", {});
  s.disc.forEach((d, i) => {
    discs.append(h("div", { class: "disc" },
      h("input", { type: "text", id: "disc-" + i, value: d.name || "", placeholder: "Disziplin", disabled: ed ? null : true, "aria-label": "Disziplin", oninput: e => { d.name = e.target.value; save(); } }),
      dotsUI(d.lvl || 0, 5, ed, v => set(() => d.lvl = v), d.name || "Disziplin"),
      ed ? h("button", { class: "btn small", type: "button", "aria-label": "Disziplin entfernen", onclick: () => set(() => s.disc.splice(i, 1)) }, "✕") : h("span"),
      h("textarea", { id: "discp-" + i, placeholder: "Kräfte, z. B. Awe, Lingering Kiss", disabled: ed ? null : true, oninput: e => { d.powers = e.target.value; save(); } }, d.powers || "")));
  });
  out.append(h("div", { class: "panel", "data-sec": "Disziplinen" }, h("h4", {}, "Disziplinen"), discs, ed ? h("button", { class: "btn small", type: "button", onclick: () => set(() => s.disc.push({ name: "", lvl: 1, powers: "" })) }, "Disziplin hinzufügen") : null));
  // Vorteile, Hintergründe und Nachteile: je eine eigene Kachel mit Einträgen und Punkten (Daten weiter in s.merits, Feld "kind"; das Freitextfeld darunter bleibt für Altes und Ergänzungen)
  const KINDS = [["Vorteil", "Vorteile", "z. B. Ressourcen"], ["Hintergrund", "Hintergründe", "z. B. Kontakte"], ["Nachteil", "Nachteile", "z. B. Verfolgt"]];
  const kindOf = mt => KINDS.some(k => k[0] === mt.kind) ? mt.kind : "Vorteil";
  const noteEls = [];   // alle Freitextblöcke, für den Knopf "Alle auf-/zuklappen"
  const syncToggle = () => { toggleAll.textContent = noteEls.every(x => x.el.open) ? "Alle zuklappen" : "Alle aufklappen"; };
  const toggleAll = h("button", { class: "btn small", type: "button", "data-merit-toggle": "1", onclick: () => { const open = !noteEls.every(x => x.el.open); noteEls.forEach(x => { x.el.open = open; if (open) meritOpen.add(x.mt); else meritOpen.delete(x.mt); }); syncToggle(); } });
  // aufklappbarer Freitext je Eintrag (Beschreibung, Regelbezug): standardmäßig zu, jeder Block klappt einzeln auf
  const noteBlock = (mt, i, kind) => {
    const el = h("details", { class: "merit-note", open: meritOpen.has(mt) ? true : null, ontoggle: e => { if (e.target.open) meritOpen.add(mt); else meritOpen.delete(mt); syncToggle(); } },
      h("summary", {}, "Beschreibung / Regelbezug"),
      h("textarea", { id: "meritn-" + i, placeholder: "Genauere Beschreibung, Regelbezug (z. B. Buchseite)", "aria-label": "Beschreibung zu " + (mt.name || kind), disabled: ed ? null : true, oninput: e => { mt.note = e.target.value; save(); } }, mt.note || ""));
    noteEls.push({ el, mt }); return el;
  };
  const meritGrid = h("div", { class: "grid3" }, ...KINDS.map(([kind, title, ph]) => {
    const rows = s.merits.map((mt, i) => ({ mt, i })).filter(x => kindOf(x.mt) === kind);
    const total = rows.reduce((acc, x) => acc + (x.mt.dots || 0), 0);
    return h("div", { class: "panel stack", "data-kind": kind }, h("h4", {}, title + (rows.length ? " · " + total : "")),
      rows.length ? h("div", {}, ...rows.map(({ mt, i }) => h("div", { class: "disc merit" },
        h("input", { type: "text", id: "merit-" + i, value: mt.name || "", placeholder: "Name, " + ph, disabled: ed ? null : true, "aria-label": kind, oninput: e => { mt.name = e.target.value; save(); } }),
        dotsUI(mt.dots || 0, 5, ed, v => set(() => mt.dots = v), mt.name || kind),
        ed ? h("button", { class: "btn small", type: "button", "aria-label": kind + " entfernen", onclick: () => set(() => s.merits.splice(i, 1)) }, "✕") : h("span"),
        (ed || mt.note) ? noteBlock(mt, i, kind) : null))) : (ed ? null : h("p", { class: "muted" }, "Noch keine Einträge.")),
      ed ? h("div", {}, h("button", { class: "btn small", type: "button", onclick: () => set(() => s.merits.push({ name: "", kind, dots: 1 })) }, kind + " hinzufügen")) : null);
  }));
  syncToggle();
  out.append(h("div", { class: "stack", "data-sec": "Vorteile" }, noteEls.length ? h("div", {}, toggleAll) : null, meritGrid));
  // Ziele und Vorhaben (seit 1.32.0): Ambition, Desire oder eigenes Ziel, mit Erledigt-Haken und Datum. Offene erscheinen in der Übersicht.
  const GOAL_KINDS = ["Desire", "Ambition", "Ziel"];
  const goalText = h("input", { type: "text", id: "goal-text", placeholder: "z. B. Den Brief zurückholen", maxlength: 200 });
  const goalKind = h("select", { id: "goal-kind", "aria-label": "Art des Ziels" }, ...GOAL_KINDS.map(k => h("option", { value: k }, k)));
  const goalsSorted = s.goals.map((g, i) => ({ g, i })).sort((a, b) => (a.g.done ? 1 : 0) - (b.g.done ? 1 : 0));
  out.append(h("div", { class: "panel stack", "data-sec": "Ziele", "data-goals": String(s.goals.filter(g => !g.done).length) }, h("h4", {}, "Ziele und Vorhaben"),
    s.goals.length ? h("div", { class: "stack", style: "gap:6px" }, ...goalsSorted.map(({ g, i }) => h("div", { class: "goal row" + (g.done ? " done" : ""), style: "align-items:center;gap:8px", "data-goal": String(i) },
      h("input", { type: "checkbox", checked: g.done ? true : null, disabled: ed ? null : true, style: "width:auto", "aria-label": "Erledigt: " + (g.t || "Ziel"), onchange: e => set(() => { g.done = e.target.checked; g.d = g.done ? new Date().toISOString().slice(0, 10) : ""; }) }),
      h("span", { class: "badge" }, g.kind || "Ziel"), h("span", { class: "goal-t", style: "flex:1 1 200px" }, g.t || ""),
      g.done && g.d ? h("span", { class: "mono muted", style: "font-size:.84rem" }, "erledigt " + fmtDate(g.d)) : null,
      ed ? h("button", { class: "btn small", type: "button", "aria-label": "Ziel entfernen", onclick: () => set(() => s.goals.splice(i, 1)) }, "✕") : null)))
      : h("p", { class: "muted" }, "Noch keine Ziele. Desires gelten meist für eine Nacht, Ambitionen für die ganze Chronik."),
    ed ? h("div", { class: "row" }, h("div", { class: "field" }, h("label", { for: "goal-text" }, "Neues Ziel"), goalText), h("div", { class: "field", style: "flex:0 1 150px" }, h("label", { for: "goal-kind" }, "Art"), goalKind),
      h("button", { class: "btn small", type: "button", style: "align-self:flex-end", onclick: () => { const t = goalText.value.trim(); if (!t) { toast("Bitte ein Ziel eintragen.", true); return; } set(() => s.goals.push({ t: t.slice(0, 200), kind: goalKind.value, done: false, d: "" })); } }, "Hinzufügen")) : null));
  // XP-Verlauf: jeder Eintrag verändert "XP gesamt" (erhalten) oder "XP ausgegeben"
  const xpAmount = h("input", { type: "number", id: "xl-amount", min: 1, max: 999, value: 1, style: "max-width:100px" }), xpText2 = h("input", { type: "text", id: "xl-text", placeholder: "wofür, z. B. Auspex 2" });
  const xpKind = h("select", { id: "xl-kind", "aria-label": "Art des Eintrags" }, h("option", { value: "spent" }, "ausgegeben"), h("option", { value: "gained" }, "erhalten"));
  out.append(h("div", { class: "panel stack", "data-sec": "XP" }, h("h4", {}, "XP-Verlauf"),
    h("div", { class: "row" }, num("XP gesamt", "xpTotal", 0, 9999, xpLock), num("XP ausgegeben", "xpSpent", 0, 9999, xpLock)), xpFree,
    s.xplog.length ? h("div", { class: "xplog" }, ...s.xplog.slice().reverse().map((x, ri) => { const i = s.xplog.length - 1 - ri; return h("div", { class: "xprow" },
      h("span", { class: "mono muted" }, x.d ? fmtDate(x.d) : ""), h("span", { class: "mono", style: "text-align:right;color:" + (x.n < 0 ? "var(--bad)" : "var(--ok)") }, (x.n > 0 ? "+" : "") + x.n), h("span", {}, x.t || ""),
      ed && !xpLock ? h("button", { class: "btn small", type: "button", "aria-label": "XP-Eintrag entfernen", onclick: () => set(() => { if (x.n > 0) s.xpTotal = Math.max(0, s.xpTotal - x.n); else s.xpSpent = Math.max(0, s.xpSpent + x.n); s.xplog.splice(i, 1); }) }, "✕") : h("span")); }))
      : h("p", { class: "muted" }, "Noch keine Einträge. Jeder Eintrag rechnet XP gesamt oder XP ausgegeben mit."),
    ed && !xpLock ? h("div", { class: "row" }, h("div", { class: "field", style: "flex:0 1 100px" }, h("label", { for: "xl-amount" }, "XP"), xpAmount), h("div", { class: "field", style: "flex:0 1 150px" }, h("label", { for: "xl-kind" }, "Art"), xpKind), h("div", { class: "field" }, h("label", { for: "xl-text" }, "Wofür"), xpText2),
      h("button", { class: "btn small", type: "button", onclick: () => { const n = Math.floor(Number(xpAmount.value)); if (!(n >= 1 && n <= 999)) { toast("Bitte 1 bis 999 XP eintragen.", true); return; }
        set(() => { const gained = xpKind.value === "gained"; if (gained) s.xpTotal += n; else s.xpSpent += n; s.xplog.push({ d: new Date().toISOString().slice(0, 10), t: xpText2.value.trim(), n: gained ? n : -n }); }); } }, "Eintragen")) : null));
  // XP-Buchung (seit 1.78.0): offene Steigerungen mit Kosten, Übernehmen und Verwerfen; der ST schaltet sie je Bogen ab
  const xpPanel = () => {
    if (!xp.on()) return h("div", { class: "panel stack", "data-xp-pending": "free" }, h("span", { class: "badge st", style: "align-self:flex-start" }, "Freie Bearbeitung"),
      h("p", { class: "muted expl", style: "margin:0" }, "Der Storyteller hat die Bearbeitung ohne XP freigegeben. Änderungen kosten nichts und werden nicht gebucht."),
      xp.st ? h("div", {}, h("button", { class: "btn small", type: "button", "data-xp-free": "off", disabled: ed ? null : true, onclick: () => xp.setFree(false) }, "XP-Abbuchung wieder einschalten")) : null);
    const p = xpPending(s, xp.clan()), ok = canBook(s, p), none = !p.items.length && !p.problems.length;
    if (none) return h("div", { "data-xp-pending": "none", class: xp.st ? "row" : null, style: xp.st ? "align-items:center;gap:10px" : null },
      xp.st ? h("button", { class: "btn small", type: "button", "data-xp-free": "on", disabled: ed ? null : true, onclick: () => xp.setFree(true) }, "Freie Bearbeitung ohne XP einschalten") : null,
      xp.st ? h("span", { class: "muted", style: "font-size:.84rem" }, "Sonst kostet jede Steigerung XP (frei: " + xpFreeOf(s) + ").") : null);
    return h("div", { class: "panel stack", "data-xp-pending": "open" },
      h("div", { class: "row", style: "align-items:center;justify-content:space-between" }, h("h4", { style: "margin:0" }, "Offene XP-Buchung"), h("span", { class: "mono muted", "data-xp-free-count": "1" }, "XP frei: " + xpFreeOf(s))),
      h("div", { class: "stack", style: "gap:6px" },
          h("ul", { class: "check-list" }, ...p.items.map(x => h("li", { "data-xp-item": "1" }, x.label + " · ", h("strong", {}, x.cost + " XP"))), ...p.problems.map(x => h("li", { class: "err" }, x + " (unter dem gebuchten Stand, nicht erlaubt)"))),
          h("div", { class: "mono" }, "Summe " + p.total + " XP · danach frei " + (xpFreeOf(s) - p.total)),
          !ok ? h("div", { class: "notice bad", role: "alert", "data-xp-blocked": "1" }, p.problems.length ? "Werte unter dem gebuchten Stand lassen sich nicht buchen. Verwerfen stellt ihn wieder her." : "Nicht genug XP. Verwerfen oder weniger steigern.") : null,
          ed ? h("div", { class: "row" },
            h("button", { class: "btn primary small", type: "button", "data-xp-book": "1", disabled: ok && p.items.length ? null : true, onclick: () => xp.book() }, "Übernehmen (" + p.total + " XP abbuchen)"),
            h("button", { class: "btn small", type: "button", "data-xp-discard": "1", onclick: () => xp.discard() }, "Verwerfen")) : null),
      xp.st ? h("div", {}, h("button", { class: "btn small", type: "button", "data-xp-free": "on", disabled: ed ? null : true, onclick: () => xp.setFree(true) }, "Freie Bearbeitung ohne XP einschalten")) : null);
  };
  let xpNode = xpPanel(); xpRefresh = () => { const nu = xpPanel(); xpNode.replaceWith(nu); xpNode = nu; };
  out.insertBefore(xpNode, out.querySelector('[data-sec="Kopf"]'));
  out.append(historyPanel(s));
  out.append(h("div", { class: "grid3", "data-sec": "Notizen" }, area("Touchstones & Convictions", "touchstones"), area("Weitere Vorteile & Nachteile (Freitext)", "advantages", "Backgrounds, Merits, Flaws"), area("Notizen", "notes")));
  for (const el of [...out.children]) { const n = el.dataset && el.dataset.sec; if (n && el.tagName !== "DETAILS") { const next = el.nextSibling; out.insertBefore(fold(el, n), next); } }   // jeder Block aufklappbar
  return out;
}

// Aufklappbare Blöcke des Bogens (seit 1.46.0). Der Zustand bleibt pro Block beim Neuzeichnen und beim Wechsel des Bogens erhalten.
// Handy (bis 600 px): beim ersten Öffnen nur Würfeln, Schnellleiste und Zustand offen, der Rest zu (1.59.0). Die Wahl bleibt je Gerät (localStorage "kbn-fold").
const FOLD_PHONE_CLOSED = ["Kopf", "Attribute", "Fertigkeiten", "Disziplinen", "Vorteile", "XP", "Ziele", "Notizen"];
function loadFoldClosed() {
  try { const v = JSON.parse(localStorage.getItem("kbn-fold") || "null"); if (Array.isArray(v)) return new Set(v); } catch (_) {}
  return new Set(matchMedia("(max-width:600px)").matches ? FOLD_PHONE_CLOSED : []);
}
const foldClosed = loadFoldClosed();
const FOLD_LABEL = { Kopf: "Kopf und Basisdaten", XP: "XP", Ziele: "Ziele und Vorhaben" };
function fold(el, name) {
  el.removeAttribute("data-sec");
  const d = h("details", { class: "sec-fold", "data-sec": name, "data-goals": el.getAttribute("data-goals"), open: foldClosed.has(name) ? null : true, ontoggle: e => { if (e.target !== d) return; if (d.open) foldClosed.delete(name); else foldClosed.add(name); try { localStorage.setItem("kbn-fold", JSON.stringify([...foldClosed])); } catch (_) {} } },
    h("summary", { class: "eyebrow", style: "cursor:pointer" }, FOLD_LABEL[name] || name), el);
  return d;
}

// Änderungsprotokoll: wer hat wann steigerbare Werte geändert (Attribute, Fertigkeiten, Disziplinen, Vorteile, Humanity, XP). Neueste oben.
function historyPanel(s) {
  const list = s.history.slice().reverse();
  return h("details", { class: "panel history-panel", "data-sec": "Änderungen", "data-sheet-history": String(list.length) },
    h("summary", {}, h("h4", { style: "display:inline;margin:0" }, "Änderungen am Bogen"), h("span", { class: "muted", style: "margin-left:8px" }, list.length ? "(" + list.length + ")" : "(noch keine)")),
    list.length ? h("div", { class: "stack", style: "margin-top:8px;gap:8px" }, ...list.map(e => h("div", { class: "hist-entry" },
      h("div", { class: "mono muted", style: "font-size:.84rem" }, fmtDateTime(e.d) + " · " + (S.profiles.get(e.by)?.role === "st" ? "Storyteller" : personName(e.by))),
      h("ul", { style: "margin:2px 0 0;padding-left:20px" }, ...(e.ch || []).map(t => h("li", {}, t))))))
      : h("p", { class: "muted expl", style: "margin:8px 0 0" }, "Hier erscheint, wer Attribute, Fertigkeiten, Disziplinen, Vorteile, Humanity oder XP geändert hat. Hunger, Health und Willpower stehen nicht im Protokoll."));
}

// Sprungmarken zu den Abschnitten des Bogens (am Handy ist der Bogen lang)
const SECTIONS = ["Würfeln", "Schnellleiste", "Kopf", "Attribute", "Fertigkeiten", "Zustand", "Disziplinen", "Vorteile", "XP", "Notizen"];
function sectionNav(root) {
  return h("nav", { class: "sheet-nav no-swipe", "aria-label": "Abschnitte des Bogens" }, ...SECTIONS.map(n => h("button", { class: "chip", type: "button", onclick: () => {
    const el = root.querySelector('[data-sec="' + n + '"]'); if (el && el.tagName === "DETAILS") el.open = true;   // Sprung öffnet den Block
    if (el) el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  } }, n)));
}

// Würfeln: Pool aus Attribut + Fertigkeit + Disziplin (Fertigkeit und Disziplin je optional) + Modifikator, Hunger-Würfel aus dem Bogen. Ändert den Bogen nicht.
// apply (nur wer den Bogen ändern darf): Rouse und Willenskraft-Neuwurf tragen Hunger und Willpower in den Bogen ein.
let diceOpen = true;   // Würfelbereich ein- oder ausgeklappt (bleibt beim Neuzeichnen erhalten)
function dicePanel(s, c, apply) {
  loadRuleLinks();
  const attrs = ATTR.flatMap(([, l]) => l), skills = SKILLS.flatMap(([, l]) => l);
  const a = h("select", { id: "dice-attr", "aria-label": "Attribut" }, ...attrs.map(n => h("option", { value: n }, n + " (" + (s.attr[n] || 0) + ")")));
  const b = h("select", { id: "dice-skill", "aria-label": "Fertigkeit" }, h("option", { value: "" }, "— ohne —"),
    h("optgroup", { label: "Fertigkeiten" }, ...skills.map(n => h("option", { value: "s:" + n }, n + " (" + (s.skills[n].v || 0) + ")"))),
    h("optgroup", { label: "Zweites Attribut" }, ...attrs.map(n => h("option", { value: "a:" + n }, n + " (" + (s.attr[n] || 0) + ")"))));
  const discs = s.disc.filter(d => d.name);
  const dsel = h("select", { id: "dice-disc", "aria-label": "Disziplin" }, h("option", { value: "" }, "— ohne —"), ...discs.map(d => h("option", { value: d.name }, d.name + " (" + (d.lvl || 0) + ")")));
  const mod = h("input", { type: "number", id: "dice-mod", value: 0, min: -10, max: 10, style: "max-width:90px" }), diff = h("input", { type: "number", id: "dice-diff", value: "", min: 0, max: 20, placeholder: "offen", style: "max-width:90px" });
  const reqSel = h("select", { id: "dice-req", "aria-label": "Anforderung des Storytellers" }, h("option", { value: "" }, "— frei würfeln —")), reqs = new Map();
  openRequests(c.id).then(list => { for (const r of list) { reqs.set(r.id, r); reqSel.append(h("option", { value: r.id }, r.label + (r.difficulty ? " (Schwierigkeit " + r.difficulty + ")" : ""))); } if (list.length) reqWrap.hidden = false; }).catch(() => {});
  const reqWrap = h("div", { class: "field", hidden: true, "data-dice-reqwrap": "1" }, h("label", { for: "dice-req" }, "Angefordert vom Storyteller"), reqSel);
  reqSel.addEventListener("change", () => { const r = reqs.get(reqSel.value); if (r && r.difficulty) diff.value = r.difficulty; });
  const meta = () => { const r = reqs.get(reqSel.value); return { who: c.name || "", characterId: c.id, requestId: r ? r.id : null, label: r ? r.label : "", difficulty: Math.max(0, Math.floor(Number(diff.value)) || 0) }; };
  const poolEl = h("span", { class: "muted", "data-dice-pool": "1" }), out = h("div", { class: "stack", "aria-live": "polite", "data-dice-out": "1" });
  const second = () => { const v = b.value; if (!v) return 0; const n = v.slice(2); return v[0] === "s" ? (s.skills[n].v || 0) : (s.attr[n] || 0); };
  const third = () => dsel.value ? ((discs.find(d => d.name === dsel.value) || {}).lvl || 0) : 0;
  const pool = () => Math.max(1, (s.attr[a.value] || 0) + second() + third() + (Math.floor(Number(mod.value)) || 0));
  const paintPool = () => { const p = pool(); poolEl.textContent = "Pool " + p + " · davon " + Math.min(s.hunger, p) + " Hunger-Würfel"; };
  for (const el of [a, b, dsel, mod]) el.addEventListener("input", paintPool);
  let last = null, usedWp = false;
  const dice = (vals, cls, marked) => vals.map((v, i) => die(v, cls, marked && marked.includes(i) ? " re" : ""));
  function show(roll, marked) {
    const d = Math.max(0, Math.floor(Number(diff.value)) || 0), r = evaluate(roll, d);
    const verdict = verdictText(r, d);
    out.replaceChildren(
      h("div", { class: "dice-row" }, ...dice(roll.normal, "normal", marked), ...dice(roll.hunger, "hunger")),
      h("div", {}, h("strong", { "data-dice-verdict": "1" }, verdict), (isOpenResult(r, d) ? "" : " · " + r.successes + (r.successes === 1 ? " Erfolg" : " Erfolge")) + (d ? " gegen Schwierigkeit " + d + " (Differenz " + (r.margin >= 0 ? "+" : "") + r.margin + ")" : "")),
      r.win && !r.critical && !r.messy ? null : ruleLink(r), // der allgemeine Link „Würfelergebnisse und Konsequenzen“ entfällt im Bogen
      r.messy ? h("p", { class: "muted" }, "Eine Hunger-Zehn ist Teil des kritischen Erfolgs: Das Tier bestimmt, wie der Erfolg aussieht.") : null,
      r.bestial ? h("p", { class: "muted" }, "Fehlschlag mit einer Hunger-Eins: Das Tier bricht durch (Compulsion).") : null,
      !usedWp && roll.normal.some(v => v < 6) ? h("div", {}, h("button", { class: "btn small", type: "button", onclick: () => { const x = rerollWillpower(last); last = x.roll; usedWp = true; show(last, x.rerolled); postRoll({ roll: last, kind: "reroll", ...meta() }); if (apply) apply.spendWp(); } }, "Willenskraft: bis zu drei normale Würfel neu"), h("span", { class: "muted", style: "margin-left:8px;font-size:.86rem" }, apply ? "kostet 1 Willpower (oberflächlich), wird im Bogen eingetragen" : "kostet 1 Willpower (oberflächlich)")) : null);
  }
  paintPool();
  return h("details", { class: "panel stack no-print dice-panel", "data-sec": "Würfeln", open: diceOpen ? true : null, ontoggle: e => { diceOpen = e.target.open; } }, h("summary", { class: "eyebrow", style: "cursor:pointer" }, "Würfeln"),
    h("div", { class: "row" }, h("div", { class: "field" }, h("label", { for: "dice-attr" }, "Attribut"), a), h("div", { class: "field" }, h("label", { for: "dice-skill" }, "Fertigkeit"), b), h("div", { class: "field" }, h("label", { for: "dice-disc" }, "Disziplin"), dsel),
      h("div", { class: "field", style: "flex:0 1 90px" }, h("label", { for: "dice-mod" }, "Modifikator"), mod), h("div", { class: "field", style: "flex:0 1 90px" }, h("label", { for: "dice-diff" }, "Schwierigkeit"), diff)), reqWrap,
    h("div", {}, poolEl),
    h("div", { class: "row", style: "align-items:center" }, h("button", { class: "btn primary", type: "button", onclick: () => { last = rollPool(pool(), s.hunger); usedWp = false; show(last); postRoll({ roll: last, ...meta() }).then(() => { if (reqSel.value) { reqs.delete(reqSel.value); reqSel.querySelector("option:checked").remove(); reqSel.value = ""; if (!reqs.size) reqWrap.hidden = true; } }); } }, "Würfeln"),
      h("button", { class: "btn", type: "button", onclick: () => { const v = d10(); postRoll({ roll: { normal: [v], hunger: [] }, kind: "rouse", who: c.name || "", characterId: c.id }); const r = apply ? apply.rouse(v) : null;
        const tail = v >= 6 ? (r ? " · Hunger " + r.hunger : "") : !apply ? " · Hunger steigt um 1" : r.blocked ? " · Hunger 5: Hunger-Frenzy-Test, Schwierigkeit 4 (V5 S. 211)" : " · Hunger jetzt " + r.hunger + " (im Bogen eingetragen)";
        out.replaceChildren(h("div", { class: "dice-row" }, die(v, "hunger")), h("div", {}, h("strong", { "data-dice-verdict": "1" }, v >= 6 ? "Hunger bleibt" : "Hunger steigt"), tail), ruleLink({ kind: "rouse" })); paintPool(); } }, "Rouse Check")),
    out);
}
