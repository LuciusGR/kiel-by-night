// Kiel by Night · Übersicht: nächster Termin, Charakterkarten, letzte Änderungen (mit "neu seit dem letzten Besuch"), für den ST offene Punkte
// "Letzte Änderungen" liest direkt aus den Tabellen. RLS blendet ST-Seiten und Entwürfe für Spieler aus.
import { h, head, fmtShort, fmtDate, fmtDateTime, plainLinks, store, toast, errMsg } from "../lib.js";
import { sessionIcs } from "../ics.js";
import { download } from "../export.js";
import { sb, S, go, registerView, loadChars, authorName, personName } from "../core.js";
import { pcCard, normSheet } from "./characters.js";

const today = () => new Date().toISOString().slice(0, 10);
const WEEKDAY = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
function inDays(date) {
  const d = Math.round((Date.parse(date + "T00:00:00") - Date.parse(today() + "T00:00:00")) / 864e5);
  return d === 0 ? "heute" : d === 1 ? "morgen" : "in " + d + " Tagen";
}

// Nächster Termin: die früheste Session mit Spieldatum ab heute
function nextBox(sessions) {
  const next = sessions.filter(s => s.play_date && s.play_date >= today()).sort((a, b) => a.play_date.localeCompare(b.play_date))[0];
  if (!next) return h("div", { class: "panel next-session", "data-next": "none" }, h("span", { class: "eyebrow" }, "Nächste Session"),
    h("p", { class: "muted" }, S.isST ? "Kein Termin eingetragen. Lege im Bereich Sessions eine neue Session an und trage das Spieldatum ein, dann steht er hier für alle." : "Noch kein Termin eingetragen."));
  const wd = WEEKDAY[new Date(next.play_date + "T12:00:00").getDay()];
  return h("div", { class: "panel next-session", "data-next": String(next.number) }, h("span", { class: "eyebrow" }, "Nächste Session"),
    h("div", { class: "row", style: "align-items:baseline;gap:6px 14px" },
      h("h3", {}, wd + ", " + fmtDate(next.play_date)), h("span", { class: "badge" }, inDays(next.play_date)),
      h("button", { class: "linkbtn", type: "button", onclick: () => go("sessions", { session: next.number }) }, "Session " + next.number + (next.title ? " · " + next.title : "")),
      h("button", { class: "btn small", type: "button", "data-ics": "1", onclick: () => { const url = location.href.split("#")[0] + "#sessions/" + next.number; download("kiel-by-night-session-" + next.number + ".ics", sessionIcs(next, url), "text/calendar;charset=utf-8"); } }, "In den Kalender")),
    rsvpBox(next));
}

// Zu- und Absagen (seit 1.32.0, Tabelle session_rsvps): eigene Antwort mit Anmerkung, darunter alle Antworten und wer noch offen ist.
const RSVP = [["yes", "Zusage"], ["maybe", "Vielleicht"], ["no", "Absage"]];
const RSVP_LABEL = { yes: "kommt", maybe: "vielleicht", no: "kommt nicht" };
function rsvpBox(next) {
  const box = h("div", { class: "rsvp stack", "data-rsvp": String(next.number) });
  async function draw() {
    const [{ data, error }, att] = await Promise.all([sb.from("session_rsvps").select("*").eq("session_number", next.number), sb.from("session_attendees").select("user_id").eq("session_number", next.number)]);
    if (error) { box.replaceChildren(h("p", { class: "muted", style: "margin:0" }, "Zu- und Absagen sind noch nicht eingerichtet.")); return; }
    const mine = data.find(r => r.user_id === S.user.id);
    const note = h("input", { type: "text", id: "rsvp-note", maxlength: 200, placeholder: "Anmerkung, z. B. komme später", "aria-label": "Anmerkung zu deiner Antwort", value: mine ? mine.note : "", style: "max-width:320px" });
    const desires = h("input", { type: "text", id: "rsvp-desires", maxlength: 300, placeholder: "Desires für diese Session (nach der Zu- oder Absage speichern)", "aria-label": "Desires für diese Session", value: mine ? (mine.desires || "") : "", style: "max-width:520px;width:100%" });
    const save = async status => {
      const { error: e } = await sb.from("session_rsvps").upsert({ session_number: next.number, user_id: S.user.id, status, note: note.value.trim().slice(0, 200), ...(S.isST ? {} : { desires: desires.value.trim().slice(0, 300) }), updated_at: new Date().toISOString() }, { onConflict: "session_number,user_id" });
      if (e) { toast(errMsg(e), true); return; } toast("Antwort gespeichert."); await draw();
    };
    note.addEventListener("change", () => { if (mine) save(mine.status); });
    if (!S.isST) desires.addEventListener("change", () => { if (mine) save(mine.status); });
    const by = new Map(data.map(r => [r.user_id, r])), added = new Set((att.error ? [] : att.data).map(a => a.user_id)),
      people = [...S.profiles.values()].filter(p => p.role === "st" || p.player_kind !== "optional" || added.has(p.id)).map(p => p.id); // optionale Spieler zählen nur, wenn hinzugefügt
    const open = people.filter(id => !by.has(id));
    const count = k => data.filter(r => r.status === k).length;
    box.replaceChildren(
      h("div", { class: "row", style: "align-items:center" }, h("span", { class: "eyebrow" }, "Deine Antwort"),
        h("div", { class: "toggle", role: "group", "aria-label": "Deine Antwort" }, ...RSVP.map(([k, l]) => h("button", { type: "button", "aria-pressed": String(!!mine && mine.status === k), "data-rsvp-set": k, onclick: () => save(k) }, l))),
        note,
        mine ? h("button", { class: "linkbtn", type: "button", onclick: async () => { const { error: e } = await sb.from("session_rsvps").delete().eq("session_number", next.number).eq("user_id", S.user.id); if (e) toast(errMsg(e), true); await draw(); } }, "Antwort zurücknehmen") : null),
      S.isST ? null : h("div", { class: "row", style: "align-items:center" }, h("span", { class: "eyebrow" }, "Deine Desires"), desires),
      h("div", { class: "muted", "data-rsvp-count": [count("yes"), count("maybe"), count("no"), open.length].join("/") }, count("yes") + " zugesagt · " + count("maybe") + " vielleicht · " + count("no") + " abgesagt · " + open.length + " offen"),
      data.length || open.length ? h("ul", { class: "rsvp-list" },
        ...data.slice().sort((a, b) => RSVP.findIndex(x => x[0] === a.status) - RSVP.findIndex(x => x[0] === b.status)).map(r => h("li", { "data-rsvp-row": r.status }, h("strong", {}, personName(r.user_id)), " " + RSVP_LABEL[r.status], r.note ? h("span", { class: "muted" }, " · " + r.note) : null, r.desires ? h("div", { class: "muted", "data-rsvp-desires": r.user_id }, "Desires: " + r.desires) : null)),
        ...open.map(id => h("li", { class: "muted", "data-rsvp-row": "open" }, personName(id) + " hat noch nicht geantwortet"))) : null);
  }
  draw().catch(() => {});
  return box;
}

// Zur Erinnerung (seit 1.32.0): letzte gespielte Session in höchstens fünf Zeilen der Zusammenfassung, eigene Notizen dazu,
// Ambition, Desire und Touchstones der eigenen Charaktere. Nur, was die Person ohnehin lesen darf (kein ST-Wissen, keine Szenen).
export const firstLines = (text, n) => plainLinks(text).split("\n").map(x => x.trim()).filter(Boolean).slice(0, n);
function recapBox(sessions, info, notes, chars) {
  const inf = new Map(info.map(i => [i.session_number, i]));
  const last = sessions.filter(s => s.play_date && s.play_date <= today()).sort((a, b) => b.play_date.localeCompare(a.play_date) || b.number - a.number)[0];
  const sum = last ? ((inf.get(last.number) || {}).summary || "") : "", lines = firstLines(sum, 5), more = firstLines(sum, 6).length > 5;
  const mine = last ? notes.filter(n => n.session_number === last.number && n.author_id === S.user.id) : [];
  const own = chars.filter(c => c.owner_id === S.user.id).map(c => ({ c, s: normSheet(c.sheet) })).filter(x => x.s.ambition || x.s.desire || x.s.touchstones || x.s.goals.some(g => !g.done));
  if (!last && !own.length) return null;
  return h("div", { class: "panel stack", "data-recap": "1" }, h("span", { class: "eyebrow" }, "Zur Erinnerung"),
    last ? h("div", { class: "stack", style: "gap:6px" },
      h("h3", {}, h("button", { class: "linkbtn", type: "button", onclick: () => go("sessions", { session: last.number }) }, "Session " + last.number + (last.title ? " · " + last.title : "")), h("span", { class: "muted", style: "font-size:.9rem;margin-left:8px" }, fmtDate(last.play_date))),
      lines.length ? h("ul", { class: "recap-lines", "data-recap-summary": "1" }, ...lines.map(l => h("li", {}, l.replace(/^[-*#]+\s*/, "")))) : h("p", { class: "muted" }, "Noch keine Zusammenfassung."),
      more ? h("button", { class: "linkbtn", type: "button", style: "align-self:flex-start", onclick: () => go("sessions", { session: last.number }) }, "Ganze Zusammenfassung lesen") : null,
      !S.isST ? h("p", { class: "muted", style: "margin:0", "data-recap-notes": String(mine.length) }, mine.length ? "Du hast " + mine.length + (mine.length === 1 ? " Notiz" : " Notizen") + " zu dieser Session geschrieben." : "Du hast zu dieser Session noch keine Notiz geschrieben.") : null) : null,
    ...own.map(({ c, s }) => h("div", { class: "recap-char", "data-recap-char": c.id }, h("strong", {}, c.name || "Unbenannt"),
      h("dl", { class: "kv" }, ...[["Ambition", s.ambition], ["Desire", s.desire], ["Touchstones", firstLines(s.touchstones, 3).join(" · ")], ["Offene Ziele", s.goals.filter(g => !g.done).slice(0, 5).map(g => g.t).join(" · ")]].filter(([, v]) => v).flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])))));
}

// Nur ST: was noch zu tun ist
function todoBox(sessions, info, notes, scenes) {
  const inf = new Map(info.map(i => [i.session_number, i]));
  const played = sessions.filter(s => !s.play_date || s.play_date <= today());
  const noSummary = played.filter(s => !(inf.get(s.number) || {}).summary).sort((a, b) => b.number - a.number);
  const noTitle = sessions.filter(s => !s.title || !s.play_date);
  const unassigned = sessions.filter(s => !(inf.get(s.number) || {}).chronicle_id);
  const pool = scenes.filter(s => s.session_number == null);
  const latest = sessions.reduce((m, s) => Math.max(m, s.number), 0);
  const openLatest = scenes.filter(s => s.session_number === latest && s.status === "open");
  const row = (n, text, onclick, label) => n ? h("div", { class: "todo", "data-todo": label }, h("span", { class: "mono" }, String(n)), h("button", { class: "linkbtn", type: "button", onclick }, text)) : null;
  const submitted = S.pending.filter(c => c.status === "submitted" && c.owner_id !== S.user.id);
  const rows = [
    row(submitted.length, (submitted.length === 1 ? "Charakter wartet" : "Charaktere warten") + " auf Prüfung und Freischaltung", () => go("chars"), "review"),
    row(noSummary.length, (noSummary.length === 1 ? "gespielte Session" : "gespielte Sessions") + " ohne Zusammenfassung (" + noSummary.slice(0, 4).map(s => s.number).join(", ") + (noSummary.length > 4 ? " …" : "") + ")", () => go("sessions", { session: noSummary[0].number }), "summary"),
    row(noTitle.length, (noTitle.length === 1 ? "Session" : "Sessions") + " ohne Titel oder Datum", () => go("sessions", { session: noTitle[0].number }), "title"),
    row(unassigned.length, (unassigned.length === 1 ? "Session ist" : "Sessions sind") + " keiner Chronik zugeordnet", () => go("chronicles"), "chronicle"),
    row(openLatest.length, (openLatest.length === 1 ? "offene Szene" : "offene Szenen") + " in Session " + latest, () => go("play", { session: latest }), "open"),
    row(pool.length, (pool.length === 1 ? "Szene" : "Szenen") + " im Vorrat", () => go("scenes"), "pool"),
  ].filter(Boolean);
  return h("div", { class: "panel stack", "data-st-todo": "1" }, h("span", { class: "badge st", style: "align-self:flex-start" }, "Nur Storyteller"), h("h3", {}, "Offene Punkte"),
    rows.length ? h("div", { class: "stack", style: "gap:6px" }, ...rows) : h("p", { class: "muted" }, "Nichts offen. Alle gespielten Sessions haben Titel, Datum, Chronik und Zusammenfassung."));
}

// Board-Ansicht (seit 1.71.0, Standard seit 1.81.0): dieselben Bausteine als Kacheln eines Rasters (CSS in board.css). Legacy-Ansicht über das Konto-Menü (kbn-legacy).
const boardOn = () => document.documentElement.dataset.board === "1";
const MONTH = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
// Monatskalender der Board-Ansicht: Spieltage des laufenden Monats, ein Klick öffnet die Session
export function calendarBox(sessions, now = today()) {
  const [y, mo] = now.split("-").map(Number), first = new Date(Date.UTC(y, mo - 1, 1)), days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Montag zuerst
  const byDay = new Map(sessions.filter(s => s.play_date && s.play_date.startsWith(now.slice(0, 7))).map(s => [+s.play_date.slice(8, 10), s]));
  const cells = [...["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(w => h("span", { class: "cal-wd", "aria-hidden": "true" }, w)), ...Array.from({ length: lead }, () => h("span", {}))];
  for (let d = 1; d <= days; d++) {
    const iso = now.slice(0, 8) + String(d).padStart(2, "0"), s = byDay.get(d);
    const cls = "cal-d" + (iso === now ? " today" : "") + (s ? (iso >= now ? " sess" : " played") : "") + (iso < now ? " past" : "");
    cells.push(s ? h("button", { type: "button", class: cls, "data-cal-session": String(s.number), title: "Session " + s.number + (s.title ? " · " + s.title : ""), "aria-label": d + ". " + MONTH[mo - 1] + ": Session " + s.number, onclick: () => go("sessions", { session: s.number }) }, String(d)) : h("span", { class: cls }, String(d)));
  }
  return h("div", { class: "stack", style: "gap:10px", "data-calendar": now.slice(0, 7) },
    h("div", { class: "cal-month" }, MONTH[mo - 1] + " " + y),
    h("div", { class: "cal-grid" }, ...cells),
    h("div", { class: "muted cal-legend" }, h("span", { class: "cal-key sess" }), " Session ", h("span", { class: "cal-key today" }), " heute ", h("span", { class: "cal-key played" }), " gespielt"));
}

registerView("start", async m => {
  const board = boardOn();
  m.append(head("Übersicht", "Die Coterie auf einen Blick, darunter alles, was sich zuletzt geändert hat."));
  const top = h("div", { class: "stack", style: "margin-bottom:18px" });
  const cards = h("div", { class: "cards" });
  const feedHead = board ? h("span", {}, "Letzte Änderungen") : h("h3", {}, "Letzte Änderungen");
  const feed = h("div", { class: "feed panel", style: "margin-top:10px" }, h("div", { class: "muted" }, "Wird geladen …"));
  // Kachel: feste Überschrift (einklappbar über board_fold.js), darunter der Inhalt
  const tile = (k, title, ...kids) => { const body = h("div", { class: "tile-body" }, ...kids), el = h("section", { class: "tile t-" + k, "data-tile": k }, h("h3", { class: "tile-title" }, title), body); el.body = body; return el; };
  const T = board ? { hero: tile("hero", "Nächste Session"), cal: tile("cal", "Kalender"), cot: tile("cot", "Die Coterie", cards), recap: tile("recap", "Zur Erinnerung"), todo: tile("todo", "Offene Punkte"), feed: tile("feed", feedHead, feed) } : null;
  if (board) { m.append(h("div", { class: "board-grid", "data-board": "1" }, T.hero, T.cal, T.cot, T.recap, T.todo, T.feed)); }
  else m.append(top, cards, h("div", { style: "height:28px" }), feedHead, feed);

  await loadChars();
  // Handy (UX-Review Ü1): eigener Charakter gleich unter dem nächsten Termin, die übrigen Karten darunter (im Board: eigener Charakter zuerst in der Coterie)
  const phone = matchMedia("(max-width:600px)").matches, own = phone && !S.isST && !board ? S.chars.filter(c => c.owner_id === S.user.id) : [];
  const ordered = board ? [...S.chars.filter(c => c.owner_id === S.user.id), ...S.chars.filter(c => c.owner_id !== S.user.id)] : S.chars;
  cards.replaceChildren(...(S.chars.length ? ordered.filter(c => !own.includes(c)).map(pcCard) : [h("div", { class: "empty" }, "Noch keine Charaktere angelegt.")]));

  const [wiki, docs, notes, sess, info, scenes] = await Promise.all([
    sb.from("wiki_pages").select("id, title, category_id, updated_at, updated_by").order("updated_at", { ascending: false }).limit(30),
    sb.from("documents").select("id, title, created_at, uploader_id, draft").order("created_at", { ascending: false }).limit(30),
    sb.from("session_notes").select("id, session_number, body, updated_at, author_id").order("updated_at", { ascending: false }).limit(30),
    sb.from("sessions").select("*"),
    sb.from("session_info").select("*"),
    S.isST ? sb.from("scenes").select("id, session_number, status") : { data: [] },
  ]);
  if (board) {
    const recap = recapBox(sess.data || [], info.data || [], notes.data || [], S.chars), todo = S.isST ? todoBox(sess.data || [], info.data || [], notes.data || [], scenes.data || []) : null;
    T.hero.body.replaceChildren(nextBox(sess.data || [])); T.cal.body.replaceChildren(calendarBox(sess.data || []));
    if (recap) T.recap.body.replaceChildren(recap); else T.recap.remove();
    if (todo) T.todo.body.replaceChildren(todo); else T.todo.remove();
    T.feed.classList.toggle("wide", !todo);
  } else top.replaceChildren(nextBox(sess.data || []), ...own.map(pcCard), recapBox(sess.data || [], info.data || [], notes.data || [], S.chars), S.isST ? todoBox(sess.data || [], info.data || [], notes.data || [], scenes.data || []) : null);

  // Neu seit dem letzten Besuch: Zeitpunkt des vorigen Besuchs liegt je Konto in diesem Browser (app.js setzt S.lastVisit)
  const since = S.lastVisit ? Date.parse(S.lastVisit) : null;
  const isNew = x => since != null && Date.parse(x.ts) > since && x.who !== S.user.id;
  const all = [
    ...(wiki.data || []).map(d => ({ ts: d.updated_at, kind: "Wiki", text: d.title, who: d.updated_by, go: () => go("wiki", { cat: d.category_id, page: d.id }) })),
    ...(docs.data || []).map(d => ({ ts: d.created_at, kind: d.draft ? "Entwurf" : "Dokument", text: d.title, who: d.uploader_id, go: () => go("docs", { focus: d.id }) })),
    ...(notes.data || []).map(d => ({ ts: d.updated_at, kind: "Session " + d.session_number, text: plainLinks((d.body || "").split("\n")[0]).slice(0, 90) || "Notiz", who: d.author_id, go: () => go("sessions", { session: d.session_number }) })),
  ].filter(x => x.ts).sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
  const fresh = all.filter(isNew).length;
  const items = all.slice(0, Math.max(12, Math.min(fresh, 30)));

  function paint() {
    feedHead.replaceChildren("Letzte Änderungen",
      fresh ? h("span", { class: "badge st", style: "margin-left:10px;vertical-align:middle", "data-new-count": String(fresh) }, fresh + " neu") : null);
    const errs = [wiki.error, docs.error, notes.error].filter(Boolean);
    feed.replaceChildren(
      ...(errs.length ? [h("div", { class: "notice bad" }, "Teile des Verlaufs konnten nicht geladen werden.")] : []),
      fresh ? h("div", { class: "row", style: "align-items:center;justify-content:space-between;padding-bottom:8px" },
        h("span", { class: "muted" }, "Neu seit deinem letzten Besuch am " + fmtDateTime(S.lastVisit) + "."),
        h("button", { class: "btn small", type: "button", onclick: () => { S.lastVisit = new Date().toISOString(); store("kbn-seen-prev:" + S.user.id, S.lastVisit); go("start", null, { replace: true }); } }, "Als gelesen markieren")) : null,
      ...(items.length ? items.map(x => h("div", { class: "item" + (isNew(x) ? " is-new" : "") },
        h("span", { class: "mono muted", style: "font-size:.84rem" }, fmtShort(x.ts)),
        h("div", { style: "min-width:0" }, isNew(x) ? h("span", { class: "badge st", style: "margin-right:6px" }, "Neu") : null, h("span", { class: x.kind === "Entwurf" ? "badge st" : "badge" }, x.kind), " ",
          h("button", { class: "linkbtn", type: "button", onclick: x.go }, x.text),
          h("span", { class: "muted" }, x.who ? " · " + authorName(x.who) : ""))))
        : [h("div", { class: "muted" }, "Noch nichts passiert. Die erste Wiki-Seite oder Session-Notiz erscheint hier.")]));
  }
  paint();
});
