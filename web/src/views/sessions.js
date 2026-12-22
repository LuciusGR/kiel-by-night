// Kiel by Night · Session-Notizen: eine Seite pro Session, jede Person schreibt ihren eigenen Abschnitt
import { h, toast, guard, head, fmtDate, confirmBtn, drafts, bindDraft, plainLinks } from "../lib.js";
import { sb, S, go, registerView, setRoute, draftKey, authorName, personName, saveChecked, deleteWithUndo, watchTables } from "../core.js";
import { richText } from "../wikilinks.js";
import { sceneBlock, resetNpcCache } from "./scenes.js";
import { notifySession } from "../push.js";

registerView("sessions", async m => {
  const route = (arg, push) => setRoute(arg, push, "sessions");
  let mine = !!(S.arg && S.arg.mine);
  let cur = S.arg && S.arg.session != null ? Number(S.arg.session) : null;
  const jump = cur != null;
  let auto = true; // solange niemand etwas auf- oder zuklappt, ist die neueste Session offen
  let fresh = null; // frisch angelegte Session: Titel/Datum gleich zum Ausfüllen offen
  let notes = [], meta = {}, editing = null, info = {}, chrons = [], chaps = [], badgePainters = [], attendees = [];
  const openNotes = new Set(); // aufgeklappte Abschnitte (Notiz-IDs)
  resetNpcCache();
  const me = S.user.id;
  // Entwürfe: ungespeicherter Text einer Notiz bleibt im Browser liegen (siehe lib.js)
  const noteKey = n => n.id ? draftKey("note", n.id) : draftKey("note", "new", n.session_number);
  const hasDraft = num => drafts.has(draftKey("note", "new", num)) || notes.some(x => x.session_number === num && drafts.has(draftKey("note", x.id)));

  const box = h("div", { class: "stack sessions-list" });
  const bAll = h("button", { type: "button", onclick: () => { mine = false; draw(); } }, "Alle");
  const bMine = h("button", { type: "button", onclick: () => { mine = true; draw(); } }, "Nur meine");
  const tg = h("div", { class: "toggle", role: "group", "aria-label": "Ansicht" }, bAll, bMine);
  m.append(head("Sessions", "Eine Zeile je Session zum Aufklappen. Jede Person schreibt ihren eigenen Abschnitt, alle können mitlesen.", tg,
    h("button", { class: "btn", type: "button", "data-to-chronicles": "1", onclick: () => go("chronicles") }, "Chroniken"),
    S.isOptional ? null : h("button", { class: "btn primary", type: "button", onclick: () => newSession() }, "Neue Session"),
    h("button", { class: "btn", type: "button", onclick: () => newNote() }, "Neue Notiz")), box);

  async function load() {
    const [n, s, i, c, k, at] = await Promise.all([
      sb.from("session_notes").select("*").order("created_at"),
      sb.from("sessions").select("*"),
      sb.from("session_info").select("*"), sb.from("chronicles").select("*"), sb.from("chapters").select("*"), sb.from("session_attendees").select("*"),
    ]);
    if (n.error || s.error) { toast("Sessions konnten nicht geladen werden.", true); return; }
    notes = n.data; meta = {}; for (const x of s.data) meta[x.number] = x;
    // Chroniken sind neu: fehlen die Tabellen noch, funktionieren die Notizen trotzdem
    info = {}; for (const x of (i.error ? [] : i.data)) info[x.session_number] = x;
    attendees = at.error ? [] : at.data;
    chrons = c.error ? [] : c.data; chaps = k.error ? [] : k.data;
  }
  const sessionsList = () => { const set = new Set(notes.map(n => n.session_number)); Object.keys(meta).forEach(k => set.add(Number(k))); Object.keys(info).forEach(k => set.add(Number(k))); return [...set].sort((a, b) => b - a); };
  async function newSession() {
    const next = (sessionsList()[0] || 0) + 1;
    await guard(sb.from("sessions").insert({ number: next, title: "", play_date: null, updated_by: me }), "Session " + next + " angelegt.");
    fresh = next; cur = next; mine = false; auto = false; editing = null;
    await load(); draw();
    const d = box.querySelector("details.session-item[open]"); if (d && d.scrollIntoView) d.scrollIntoView({ block: "start" });
  }
  function newNote() { const l = sessionsList(); const next = cur ?? (l[0] || 1); editing = { id: null, session_number: next, body: "" }; mine = false; cur = next; auto = false; draw(); }

  function noteEditor(n) {
    const ta = h("textarea", { id: "note-body", placeholder: "Was ist passiert? Wer war dabei? Was ist offen?" }, n.body || "");
    const sn = h("input", { type: "number", id: "note-session", min: 1, value: n.session_number ?? "" });
    const key = noteKey(n), draft = bindDraft(key, { body: ta });
    const foreign = n.id && n.author_id !== me;
    return h("div", { class: "panel stack", style: "margin-top:12px" },
      foreign ? h("div", { class: "notice" }, "Du bearbeitest als Storyteller den Abschnitt von " + authorName(n.author_id) + " (" + personName(n.author_id) + ").") : null,
      draft.notice,
      h("div", { class: "row" }, h("div", { class: "field", style: "flex:0 1 120px" }, h("label", { for: "note-session" }, "Session Nr."), sn)),
      h("div", { class: "field" }, h("label", { for: "note-body" }, "Notiz"), ta, h("span", { class: "muted fmt-hint" }, "Formatierung: **fett**, *kursiv*, [[Wiki-Seite]], Zeilenanfang „# “ für eine Zwischenüberschrift, „- “ für einen Aufzählungspunkt. Ein \\ davor zeigt das Zeichen selbst, z. B. \\*.")),
      h("div", { class: "row" },
        h("button", { class: "btn primary", type: "button", onclick: async () => {
          const session_number = Number(sn.value);
          if (!Number.isInteger(session_number) || session_number < 1) { toast("Bitte eine Session-Nummer eintragen.", true); return; }
          if (n.id) { if (!(await saveChecked("session_notes", n, { session_number, body: ta.value }, "Gespeichert."))) return; }
          else await guard(sb.from("session_notes").insert({ session_number, body: ta.value }), "Notiz angelegt.");
          draft.clear(); editing = null; cur = session_number; await load(); draw();
        } }, "Speichern"),
        h("button", { class: "btn", type: "button", onclick: () => { draft.clear(); editing = null; draw(); } }, "Abbrechen"),
        n.id ? confirmBtn("Löschen", async () => { await deleteWithUndo("session_notes", n, async () => { await load(); draw(); }); draft.clear(); editing = null; await load(); draw(); }) : null));
  }

  function metaEditor(num) {
    const md = meta[num] || {};
    const title = h("input", { type: "text", id: "sess-title", value: md.title || "", placeholder: "Titel der Session" });
    const date = h("input", { type: "date", id: "sess-date", value: md.play_date || "" });
    const notify = h("input", { type: "checkbox", id: "sess-push", checked: true });
    return h("details", { "data-meta": "1", open: num === fresh ? true : null }, h("summary", { class: "muted", style: "cursor:pointer" }, [md.play_date ? fmtDate(md.play_date) : "Datum offen", md.title || "ohne Titel"].join(" · ") + " — Titel und Datum ändern"),
      h("div", { class: "row", style: "margin-top:8px" },
        h("div", { class: "field" }, h("label", { for: "sess-title" }, "Titel"), title),
        h("div", { class: "field", style: "flex:0 1 170px" }, h("label", { for: "sess-date" }, "Spieldatum"), date),
        S.isST ? h("label", { class: "muted", style: "align-self:end" }, notify, " Spieler per Push informieren") : null,
        h("button", { class: "btn", type: "button", onclick: async () => {
          const newDate = date.value || null, changed = newDate && newDate !== (md.play_date || null);
          await guard(sb.from("sessions").upsert({ number: num, title: title.value.trim(), play_date: newDate, updated_by: me }), "Gespeichert.");
          // Meldung nur, wenn der ST ein neues oder geändertes Datum setzt und das Häkchen gesetzt lässt
          if (S.isST && notify.checked && changed) { const r = await notifySession(num); toast(r && r.sent ? "Push an " + r.sent + " Gerät(e) gesendet." : r && r.error ? "Push nicht gesendet: " + r.error : "Kein Gerät hat Push angemeldet."); }
          await load(); draw();
        } }, "Speichern")));
  }

  // Chronik, Kapitel, Ingame-Datum und Zusammenfassung: alle lesen, nur der ST schreibt
  function infoBlock(num) {
    const i = info[num] || {};
    const chr = chrons.find(c => c.id === i.chronicle_id), chap = chaps.find(k => k.id === i.chapter_id);
    const where = [chr && chr.title + (chap ? " · Kapitel " + chap.number + (chap.title ? " " + chap.title : "") : ""), i.ingame_date && "Ingame: " + i.ingame_date].filter(Boolean).join(" · ");
    const view = h("div", { class: "stack", style: "margin-top:10px" },
      where ? h("div", { class: "muted", "data-info": "where" }, where) : null,
      i.summary ? h("div", {}, h("h4", { class: "eyebrow", style: "margin:0 0 4px" }, "Zusammenfassung"), richText(i.summary, { "data-info": "summary" })) : null);
    if (!S.isST) return view;
    const csel = h("select", { id: "si-chron" }, h("option", { value: "" }, "— keine Chronik —"), ...chrons.map(c => h("option", { value: c.id, selected: c.id === i.chronicle_id ? true : null }, c.title)));
    const ksel = h("select", { id: "si-chap" });
    const fillChaps = () => ksel.replaceChildren(h("option", { value: "" }, "— kein Kapitel —"), ...chaps.filter(k => k.chronicle_id === csel.value).sort((a, b) => a.number - b.number).map(k => h("option", { value: k.id, selected: k.id === i.chapter_id ? true : null }, "Kapitel " + k.number + (k.title ? " · " + k.title : ""))));
    fillChaps(); csel.addEventListener("change", fillChaps);
    const ing = h("input", { type: "text", id: "si-ingame", value: i.ingame_date || "", placeholder: "z. B. Nacht vom 11. auf den 12. März" });
    const sum = h("textarea", { id: "si-summary", placeholder: "Was ist geschehen? Alle Spieler lesen das." }, i.summary || "");
    return h("div", { class: "stack" }, view, h("details", { "data-info": "edit" }, h("summary", { class: "muted", style: "cursor:pointer" }, "Chronik, Kapitel und Zusammenfassung — bearbeiten (nur Storyteller)"),
      h("div", { class: "stack", style: "margin-top:8px" },
        h("div", { class: "row" }, h("div", { class: "field" }, h("label", { for: "si-chron" }, "Chronik"), csel), h("div", { class: "field" }, h("label", { for: "si-chap" }, "Kapitel"), ksel)),
        h("div", { class: "field" }, h("label", { for: "si-ingame" }, "Ingame-Datum"), ing),
        h("div", { class: "field" }, h("label", { for: "si-summary" }, "Zusammenfassung (sichtbar für alle)"), sum),
        h("div", {}, h("button", { class: "btn", type: "button", onclick: async () => {
          await guard(sb.from("session_info").upsert({ session_number: num, chronicle_id: csel.value || null, chapter_id: csel.value ? (ksel.value || null) : null, ingame_date: ing.value.trim(), summary: sum.value }), "Gespeichert.");
          await load(); draw();
        } }, "Speichern")))));
  }

  // Ein Abschnitt (Notiz einer Person) ist eine aufklappbare Zeile, anfangs zu. In der Zeile stehen Autor, Datum und der Anfang des Textes.
  // Welche Abschnitte offen sind, bleibt über Neuzeichnen hinweg erhalten (openNotes), nicht über das Verlassen des Bereichs.
  function entry(n, title) {
    const canEdit = n.author_id === me || S.isST, first = plainLinks((n.body || "").split("\n").find(l => l.trim()) || "").replace(/^#+\s*|^[-*]\s+/, "").slice(0, 90);
    const det = h("details", { class: "entry", "data-note": n.id, open: openNotes.has(n.id) ? true : null },
      h("summary", { class: "by" }, h("strong", {}, title || authorName(n.author_id)), h("span", { class: "muted" }, (title ? "" : personName(n.author_id) + " · ") + fmtDate(n.updated_at)),
        drafts.has(noteKey(n)) ? h("span", { class: "badge" }, "Entwurf") : null,
        first ? h("span", { class: "muted entry-preview" }, first) : null),
      h("div", { class: "entry-body" }, richText(n.body, { style: "margin-top:6px" }),
        canEdit ? h("div", { style: "margin-top:10px" }, h("button", { class: "btn small", type: "button", onclick: () => { openNotes.add(n.id); editing = n; mine = false; cur = n.session_number; auto = false; draw(); } }, drafts.has(noteKey(n)) ? "Entwurf fortsetzen" : "Bearbeiten")) : null));
    det.addEventListener("toggle", () => { if (det.open) openNotes.add(n.id); else openNotes.delete(n.id); });
    return det;
  }

  // Optionale Spieler je Session hinzufügen oder herausnehmen (nur ST, Tabelle session_attendees seit 1.53.0)
  function attendeeBlock(num) {
    const optional = [...S.profiles.values()].filter(p => p.role !== "st" && p.player_kind === "optional");
    if (!optional.length) return null;
    const has = id => attendees.some(a => a.session_number === num && a.user_id === id);
    return h("div", { class: "panel stack", "data-attendees": String(num), style: "margin-top:16px" },
      h("h4", { style: "margin:0" }, "Optionale Spieler in dieser Session"),
      h("p", { class: "muted expl", style: "margin:0" }, "Optionale Spieler sehen eine geplante Session (Datum nach heute oder ohne Datum) nur, wenn du sie hier hinzufügst. Vergangene Sessions und Basic-Spieler sehen alles."),
      ...optional.map(p => h("label", { class: "row", style: "gap:8px;align-items:center" },
        h("input", { type: "checkbox", checked: has(p.id) ? true : null, "data-attendee": p.id, onchange: async ev => {
          const on = ev.target.checked;
          await guard(on ? sb.from("session_attendees").insert({ session_number: num, user_id: p.id }) : sb.from("session_attendees").delete().eq("session_number", num).eq("user_id", p.id), on ? personName(p.id) + " hinzugefügt." : personName(p.id) + " herausgenommen.");
          await load(); draw();
        } }), personName(p.id))));
  }

  // Inhalt einer aufgeklappten Session
  function sessionBody(num) {
    const art = h("div", { class: "article" }, h("span", { class: "eyebrow" }, "Session"), h("h2", {}, "Session " + num), metaEditor(num), infoBlock(num));
    // eigene Abschnitte zuerst, dann die anderen in Reihenfolge des Anlegens
    const these = notes.filter(x => x.session_number === num).sort((a, b) => (a.author_id === me ? 0 : 1) - (b.author_id === me ? 0 : 1) || Date.parse(a.created_at) - Date.parse(b.created_at));
    for (const n of these) art.append(editing && editing.id === n.id ? noteEditor(editing) : entry(n));
    if (!these.length) art.append(h("p", { class: "muted", style: "margin-top:12px" }, "Zu dieser Session gibt es noch keine Notizen."));
    if (editing && !editing.id) art.append(noteEditor(editing));
    else if (!editing) art.append(h("div", { style: "margin-top:14px" }, h("button", { class: "btn", type: "button", onclick: () => { editing = { id: null, session_number: num, body: "" }; draw(); } },
      drafts.has(draftKey("note", "new", num)) ? "Entwurf fortsetzen" : these.some(x => x.author_id === me) ? "Weiteren Abschnitt schreiben" : "Eigenen Abschnitt schreiben")));
    return [art, S.isST ? attendeeBlock(num) : null, S.isST ? h("div", { style: "margin-top:16px" }, sceneBlock(num)) : null, S.isST ? deleteBlock(num) : null];
  }

  // Nur ST: Session samt Notizen und Zusatzangaben löschen, Szenenkarten wandern in den Vorrat
  function deleteBlock(num) {
    const c = notes.filter(x => x.session_number === num).length;
    return h("div", { class: "panel", style: "margin-top:16px" },
      h("p", { class: "muted" }, "Löscht Session " + num + " mit " + c + (c === 1 ? " Notiz" : " Notizen") + " und den Zusatzangaben (Titel, Datum, Chronik, Zusammenfassung). Szenenkarten bleiben erhalten und landen im Vorrat."),
      confirmBtn("Session löschen", async () => {
        await guard(sb.from("scenes").update({ session_number: null }).eq("session_number", num));
        await guard(sb.from("session_notes").delete().eq("session_number", num));
        await guard(sb.from("session_info").delete().eq("session_number", num));
        await guard(sb.from("sessions").delete().eq("number", num), "Session " + num + " gelöscht.");
        cur = null; auto = true; editing = null; fresh = null;
        await load(); draw();
      }));
  }

  // Eine Zeile je Session. Aufgeklappt ist höchstens eine, ihr Inhalt wird erst beim Aufklappen aufgebaut.
  function item(num) {
    const c = notes.filter(x => x.session_number === num).length, md = meta[num] || {}, i = info[num] || {};
    const det = h("details", { class: "panel session-item", "data-session": String(num), open: num === cur ? true : null });
    const body = h("div", { style: "margin-top:12px" });
    const badge = h("span", { class: "badge", "data-draft": "1", title: "In diesem Browser liegt ungespeicherter Text" }, "Entwurf");
    const paintBadge = () => { badge.hidden = !hasDraft(num); };
    paintBadge();
    det.append(h("summary", { class: "ses-row", style: "cursor:pointer" },
      h("strong", { class: "ses-title" }, "Session " + num + (md.title ? " · " + md.title : "")),
      h("span", { class: "muted ses-date" }, [md.play_date ? fmtDate(md.play_date) : "", i.summary ? "mit Zusammenfassung" : ""].filter(Boolean).join(" · ")),
      h("span", { class: "ses-status" }, badge,
        S.isST && !i.summary && (c > 0 || (md.play_date && md.play_date <= new Date().toISOString().slice(0, 10))) ? h("span", { class: "badge st", "data-nosummary": "1", title: "Nur du siehst diesen Hinweis" }, "Zusammenfassung fehlt") : null),
      h("span", { class: "muted mono ses-count" }, c + (c === 1 ? " Notiz" : " Notizen"))), body);
    if (num === cur) body.append(...sessionBody(num).filter(Boolean));
    badgePainters.push(paintBadge);
    det.addEventListener("toggle", () => {
      if (det.open) {
        if (cur === num && body.firstChild) return;
        auto = false; cur = num; editing = null;
        for (const d of box.querySelectorAll("details.session-item[open]")) if (d !== det) d.open = false;
        body.replaceChildren(...sessionBody(num).filter(Boolean));
        route({ session: num });
        // An den Anfang der geöffneten Session springen: Die zuvor offene Session darüber klappt zu, der Inhalt rutscht
        // nach oben, und ohne diesen Sprung stünde man mitten im oder am Ende des neuen Eintrags.
        requestAnimationFrame(() => { if (det.isConnected && det.open) det.scrollIntoView({ block: "start" }); });
      } else { body.replaceChildren(); if (cur === num) { cur = null; editing = null; route(null); } }
      for (const f of badgePainters) f();
    });
    return det;
  }

  function draw() {
    bAll.setAttribute("aria-pressed", String(!mine)); bMine.setAttribute("aria-pressed", String(mine));
    const list = sessionsList();
    if (mine) {
      const my = notes.filter(n => n.author_id === me).sort((a, b) => (b.session_number - a.session_number) || (Date.parse(b.updated_at) - Date.parse(a.updated_at)));
      box.replaceChildren(h("div", { class: "article" }, h("h3", {}, "Meine Notizen"),
        my.length ? my.map(n => entry(n, "Session " + n.session_number))
          : h("p", { class: "muted", style: "margin-top:10px" }, "Du hast noch keine Notizen geschrieben.")));
      return;
    }
    if (cur == null && auto && list.length) cur = list[0];
    if (!list.length) {
      box.replaceChildren(h("div", { class: "empty" }, "Noch keine Sessions. Lege mit „Neue Notiz“ die erste an."), editing ? noteEditor(editing) : null);
      return;
    }
    badgePainters = [];
    box.replaceChildren(...list.map(item));
    if (!mine) route(cur != null ? { session: cur } : null);
    if (editing && !editing.id && !list.includes(editing.session_number)) box.prepend(noteEditor(editing));
  }

  await load();
  draw();
  // Live: Änderungen anderer erscheinen ohne Neuladen. Ist gerade ein Editor offen oder ein Feld in Arbeit, kommt nur ein Hinweis.
  const sig = () => JSON.stringify([notes.map(n => [n.id, n.updated_at]), meta, info]);
  const liveHint = h("div", { class: "notice live-hint", "aria-live": "polite", hidden: true }, "Es gibt neue Änderungen von anderen. ",
    h("button", { class: "btn small", type: "button", onclick: async () => { liveHint.hidden = true; await load(); draw(); } }, "Jetzt laden"));
  box.before(liveHint);
  watchTables("kbn-sessions", ["session_notes", "sessions", "session_info", "session_attendees"], async () => {
    const before = sig(); await load(); if (sig() === before) return;
    const a = document.activeElement, busy = editing || (a && box.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
    if (busy) liveHint.hidden = false; else draw();
  });
  if (jump) { const d = box.querySelector("details[open]"); if (d && d.scrollIntoView) d.scrollIntoView({ block: "start" }); }
});
