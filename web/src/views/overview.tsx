// Kiel by Night · Übersicht: nächster Termin, Charakterkarten, letzte Änderungen (mit "neu seit dem letzten Besuch"), für den ST offene Punkte
// "Letzte Änderungen" liest direkt aus den Tabellen. RLS blendet ST-Seiten und Entwürfe für Spieler aus.
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { S, authorName, go, loadChars, personName, sb } from "../core.ts";
import type { Character } from "../core.ts";
import { download } from "../export.ts";
import { enablePush, pushNeedsInstall, pushState } from "../push.ts";
import { sessionIcs } from "../ics.ts";
import { errMsg, fmtDate, fmtDateTime, fmtShort, plainLinks, store, toast } from "../lib.ts";
import { normSheet } from "../sheet.ts";
import type { Row } from "../types.ts";
import { Empty, Fold, Head, StBadge, Toggle, registerPage, useLoad } from "../ui.tsx";
import { PcCard } from "./pccard.tsx";

type Session = Row<"sessions">;
type Info = Row<"session_info">;
type Note = Pick<Row<"session_notes">, "id" | "session_number" | "body" | "updated_at" | "author_id">;
type SceneInfo = Pick<Row<"scenes">, "id" | "session_number" | "status">;

const today = () => new Date().toISOString().slice(0, 10);
const WEEKDAY = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
function inDays(date: string) {
  const d = Math.round((Date.parse(date + "T00:00:00") - Date.parse(today() + "T00:00:00")) / 864e5);
  return d === 0 ? "heute" : d === 1 ? "morgen" : "in " + d + " Tagen";
}
const sessionName = (s: Session) => "Session " + s.number + (s.title ? " · " + s.title : "");
const openSession = (n: number) => go("sessions", { session: n });

// Gewählte Sessions (Storyteller, Feld on_overview) mit Datum ab heute oder ohne Datum; ohne Auswahl die früheste Session ab heute
const byDate = (a: Session, b: Session) => (a.play_date || "9999").localeCompare(b.play_date || "9999") || a.number - b.number;
const nextOf = (sessions: Session[]) => {
  const picked = sessions.filter(s => s.on_overview && (!s.play_date || s.play_date >= today())).sort(byDate);
  if (picked.length) return picked;
  const first = sessions.filter(s => s.play_date && s.play_date >= today()).sort(byDate)[0];
  return first ? [first] : [];
};
const hasNext = (sessions: Session[]) => nextOf(sessions).length > 0;
function NextEntry({ next }: { next: Session }) {
  const date = next.play_date, wd = date ? WEEKDAY[new Date(date + "T12:00:00").getDay()] : "";
  const calendar = () => { const ics = sessionIcs(next, location.href.split("#")[0] + "#sessions/" + next.number); if (ics) download("kiel-by-night-session-" + next.number + ".ics", ics, "text/calendar;charset=utf-8"); };
  return <div class="stack" data-next={String(next.number)}>
    <div class="row" style="align-items:baseline;gap:6px 14px">
      {date ? <><h3>{wd + ", " + fmtDate(date)}</h3><span class="badge">{inDays(date)}</span></> : <h3>Datum offen</h3>}
      <button class="linkbtn" type="button" onClick={() => openSession(next.number)}>{sessionName(next)}</button>
      {date && <button class="btn small" type="button" data-ics="1" onClick={calendar}>In den Kalender</button>}</div>
    <Rsvp session={next.number} /></div>;
}
function NextSession({ sessions }: { sessions: Session[] }) {
  const list = nextOf(sessions);
  if (!list.length) return <div class="panel next-session" data-next="none"><span class="eyebrow">Nächste Session</span>
    <p class="muted">{S.isST ? "Kein Termin eingetragen. Lege im Bereich Sessions eine neue Session an und trage das Spieldatum ein, dann steht er hier für alle. Mit „Auf der Übersicht anzeigen“ wählst du selbst, welche Sessions hier stehen." : "Noch kein Termin eingetragen."}</p></div>;
  return <div class="panel next-session stack"><span class="eyebrow">{list.length > 1 ? "Nächste Sessions" : "Nächste Session"}</span>{list.map(n => <NextEntry key={n.number} next={n} />)}</div>;
}

// Zu- und Absagen (seit 1.32.0, Tabelle session_rsvps): eigene Antwort mit Anmerkung, darunter alle Antworten und wer noch offen ist.
type Answer = "yes" | "maybe" | "no";
const RSVP: [Answer, string][] = [["yes", "Zusage"], ["maybe", "Vielleicht"], ["no", "Absage"]];
const RSVP_LABEL: Record<string, string> = { yes: "kommt", maybe: "vielleicht", no: "kommt nicht" };
const rank = (status: string) => RSVP.findIndex(x => x[0] === status);
function Rsvp({ session }: { session: number }) {
  const [rows, setRows] = useState<Row<"session_rsvps">[] | null>(null), [added, setAdded] = useState(new Set<string>()), [missing, setMissing] = useState(false);
  const [note, setNote] = useState(""), [desires, setDesires] = useState("");
  const load = async () => {
    const [{ data, error }, att] = await Promise.all([sb.from("session_rsvps").select("*").eq("session_number", session), sb.from("session_attendees").select("user_id").eq("session_number", session)]);
    if (error) { setMissing(true); return; }
    const mine = data.find(r => r.user_id === S.user.id);
    setNote(mine ? mine.note : ""); setDesires((mine && mine.desires) || "");
    setAdded(new Set((att.data || []).map(a => a.user_id))); setRows(data);
  };
  useEffect(() => { load().catch(() => {}); }, []);
  if (missing) return <div class="rsvp stack" data-rsvp={String(session)}><p class="muted" style="margin:0">Zu- und Absagen sind noch nicht eingerichtet.</p></div>;
  if (!rows) return <div class="rsvp stack" data-rsvp={String(session)} />;
  const mine = rows.find(r => r.user_id === S.user.id);
  const save = async (status: string) => {
    const { error } = await sb.from("session_rsvps").upsert({ session_number: session, user_id: S.user.id, status, note: note.trim().slice(0, 200), ...(S.isST ? {} : { desires: desires.trim().slice(0, 300) }), updated_at: new Date().toISOString() }, { onConflict: "session_number,user_id" });
    if (error) { toast(errMsg(error), true); return; } toast("Antwort gespeichert."); await load();
  };
  const resave = () => { if (mine) save(mine.status); };
  const withdraw = async () => { const { error } = await sb.from("session_rsvps").delete().eq("session_number", session).eq("user_id", S.user.id); if (error) toast(errMsg(error), true); await load(); };
  const answered = new Set(rows.map(r => r.user_id));
  const open = [...S.profiles.values()].filter(p => p.role === "st" || p.player_kind !== "optional" || added.has(p.id)).map(p => p.id).filter(id => !answered.has(id)); // optionale Spieler zählen nur, wenn hinzugefügt
  const count = (k: Answer) => rows.filter(r => r.status === k).length;
  return <div class="rsvp stack" data-rsvp={String(session)}>
    <div class="row" style="align-items:center"><span class="eyebrow">Deine Antwort</span>
      <Toggle label="Deine Antwort" options={RSVP} value={(mine?.status as Answer) ?? null} onPick={save} data="data-rsvp-set" />
      <input type="text" id="rsvp-note" maxlength={200} placeholder="Anmerkung, z. B. komme später" aria-label="Anmerkung zu deiner Antwort" style="max-width:320px" value={note} onInput={e => setNote(e.currentTarget.value)} onChange={resave} />
      {mine && <button class="linkbtn" type="button" onClick={withdraw}>Antwort zurücknehmen</button>}</div>
    {!S.isST && <div class="row" style="align-items:center"><span class="eyebrow">Deine Desires</span>
      <input type="text" id="rsvp-desires" maxlength={300} placeholder="Desires für diese Session (nach der Zu- oder Absage speichern)" aria-label="Desires für diese Session" style="max-width:520px;width:100%" value={desires} onInput={e => setDesires(e.currentTarget.value)} onChange={resave} /></div>}
    <div class="muted" data-rsvp-count={[count("yes"), count("maybe"), count("no"), open.length].join("/")}>{count("yes") + " zugesagt · " + count("maybe") + " vielleicht · " + count("no") + " abgesagt · " + open.length + " offen"}</div>
    {rows.length || open.length ? <ul class="rsvp-list">
      {rows.slice().sort((a, b) => rank(a.status) - rank(b.status)).map(r => <li key={r.user_id} data-rsvp-row={r.status}><strong>{personName(r.user_id)}</strong>{" " + RSVP_LABEL[r.status]}{r.note && <span class="muted">{" · " + r.note}</span>}{r.desires && <div class="muted" data-rsvp-desires={r.user_id}>{"Desires: " + r.desires}</div>}</li>)}
      {open.map(id => <li key={id} class="muted" data-rsvp-row="open">{personName(id) + " hat noch nicht geantwortet"}</li>)}</ul> : null}
  </div>;
}

// Zur Erinnerung (seit 1.32.0): letzte gespielte Session in höchstens fünf Zeilen der Zusammenfassung, eigene Notizen dazu,
// Ambition, Desire und Touchstones der eigenen Charaktere. Nur, was die Person ohnehin lesen darf (kein ST-Wissen, keine Szenen).
const firstLines = (text: string, n: number) => plainLinks(text).split("\n").map(x => x.trim()).filter(Boolean).slice(0, n);
function recapOf(sessions: Session[], info: Info[], chars: Character[]) {
  const last = sessions.filter(s => s.play_date && s.play_date <= today()).sort((a, b) => b.play_date!.localeCompare(a.play_date!) || b.number - a.number)[0];
  const own = chars.filter(c => c.owner_id === S.user.id).map(c => ({ c, s: normSheet(c.sheet) })).filter(x => x.s.ambition || x.s.desire || x.s.touchstones || x.s.goals.some(g => !g.done));
  return last || own.length ? { last, own, summary: (last && info.find(i => i.session_number === last.number)?.summary) || "" } : null;
}
function Recap({ recap: { last, own, summary }, notes }: { recap: NonNullable<ReturnType<typeof recapOf>>; notes: Note[] }) {
  const lines = firstLines(summary, 5), more = firstLines(summary, 6).length > 5;
  const mine = last ? notes.filter(n => n.session_number === last.number && n.author_id === S.user.id).length : 0;
  return <div class="panel stack" data-recap="1"><span class="eyebrow">Zur Erinnerung</span>
    {last && <div class="stack" style="gap:6px">
      <h3><button class="linkbtn" type="button" onClick={() => openSession(last.number)}>{sessionName(last)}</button><span class="muted" style="font-size:.9rem;margin-left:8px">{fmtDate(last.play_date)}</span></h3>
      {lines.length ? <ul class="recap-lines" data-recap-summary="1">{lines.map(l => <li>{l.replace(/^[-*#]+\s*/, "")}</li>)}</ul> : <p class="muted">Noch keine Zusammenfassung.</p>}
      {more && <button class="linkbtn" type="button" style="align-self:flex-start" onClick={() => openSession(last.number)}>Ganze Zusammenfassung lesen</button>}
      {!S.isST && <p class="muted" style="margin:0" data-recap-notes={String(mine)}>{mine ? "Du hast " + mine + (mine === 1 ? " Notiz" : " Notizen") + " zu dieser Session geschrieben." : "Du hast zu dieser Session noch keine Notiz geschrieben."}</p>}</div>}
    {own.map(({ c, s }) => <div key={c.id} class="recap-char" data-recap-char={c.id}><strong>{c.name || "Unbenannt"}</strong>
      <dl class="kv">{[["Ambition", s.ambition], ["Desire", s.desire], ["Touchstones", firstLines(s.touchstones, 3).join(" · ")], ["Offene Ziele", s.goals.filter(g => !g.done).slice(0, 5).map(g => g.t).join(" · ")]]
        .filter(([, v]) => v).map(([k, v]) => <><dt>{k}</dt><dd>{v}</dd></>)}</dl></div>)}
  </div>;
}

// Nur ST: was noch zu tun ist
function Todo({ sessions, info, scenes }: { sessions: Session[]; info: Info[]; scenes: SceneInfo[] }) {
  const inf = new Map(info.map(i => [i.session_number, i])), one = (n: number, single: string, many: string) => n === 1 ? single : many;
  const noSummary = sessions.filter(s => (!s.play_date || s.play_date <= today()) && !inf.get(s.number)?.summary).sort((a, b) => b.number - a.number);
  const noTitle = sessions.filter(s => !s.title || !s.play_date), unassigned = sessions.filter(s => !inf.get(s.number)?.chronicle_id);
  const pool = scenes.filter(s => s.session_number == null), latest = sessions.reduce((m, s) => Math.max(m, s.number), 0);
  const openLatest = scenes.filter(s => s.session_number === latest && s.status === "open");
  const submitted = S.pending.filter(c => c.status === "submitted" && c.owner_id !== S.user.id);
  const items: [number, string, () => void, string][] = [
    [submitted.length, one(submitted.length, "Charakter wartet", "Charaktere warten") + " auf Prüfung und Freischaltung", () => go("chars"), "review"],
    [noSummary.length, one(noSummary.length, "gespielte Session", "gespielte Sessions") + " ohne Zusammenfassung (" + noSummary.slice(0, 4).map(s => s.number).join(", ") + (noSummary.length > 4 ? " …" : "") + ")", () => openSession(noSummary[0].number), "summary"],
    [noTitle.length, one(noTitle.length, "Session", "Sessions") + " ohne Titel oder Datum", () => openSession(noTitle[0].number), "title"],
    [unassigned.length, one(unassigned.length, "Session ist", "Sessions sind") + " keiner Chronik zugeordnet", () => go("chronicles"), "chronicle"],
    [openLatest.length, one(openLatest.length, "offene Szene", "offene Szenen") + " in Session " + latest, () => go("play", { session: latest }), "open"],
    [pool.length, one(pool.length, "Szene", "Szenen") + " im Vorrat", () => go("scenes"), "pool"],
  ], rows = items.filter(([n]) => n);
  return <div class="panel stack" data-st-todo="1"><StBadge style="align-self:flex-start">Nur Storyteller</StBadge><h3>Offene Punkte</h3>
    {rows.length ? <div class="stack" style="gap:6px">{rows.map(([n, text, run, key]) => <div key={key} class="todo" data-todo={key}><span class="mono">{n}</span><button class="linkbtn" type="button" onClick={run}>{text}</button></div>)}</div>
      : <p class="muted">Nichts offen. Alle gespielten Sessions haben Titel, Datum, Chronik und Zusammenfassung.</p>}</div>;
}

// Monatskalender: Spieltage des gewählten Monats (Pfeile wechseln, Start ist der laufende Monat), ein Klick öffnet die Session
const MONTH = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
function Calendar({ sessions }: { sessions: Session[] }) {
  const now = today(), [view, setView] = useState(now.slice(0, 7));
  const [y, mo] = view.split("-").map(Number), days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7; // Montag zuerst
  const shift = (n: number) => { const d = new Date(Date.UTC(y, mo - 1 + n, 1)); setView(d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0")); };
  const byDay = new Map(sessions.filter(s => s.play_date && s.play_date.startsWith(view)).map(s => [+s.play_date!.slice(8, 10), s]));
  const Day = ({ d }: { d: number }) => {
    const iso = view + "-" + String(d).padStart(2, "0"), s = byDay.get(d);
    const cls = "cal-d" + (iso === now ? " today" : "") + (s ? (iso >= now ? " sess" : " played") : "") + (iso < now ? " past" : "");
    return s ? <button type="button" class={cls} data-cal-session={String(s.number)} title={sessionName(s)} aria-label={d + ". " + MONTH[mo - 1] + ": Session " + s.number} onClick={() => openSession(s.number)}>{d}</button> : <span class={cls}>{d}</span>;
  };
  return <div class="stack" style="gap:10px" data-calendar={view}>
    <div class="row" style="align-items:center;justify-content:space-between;gap:6px">
      <button class="btn small" type="button" data-cal-prev="1" aria-label="Vorheriger Monat" onClick={() => shift(-1)}>‹</button>
      <div class="cal-month" aria-live="polite">{MONTH[mo - 1] + " " + y}</div>
      <button class="btn small" type="button" data-cal-next="1" aria-label="Nächster Monat" onClick={() => shift(1)}>›</button></div>
    <div class="cal-grid">{["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(w => <span class="cal-wd" aria-hidden="true">{w}</span>)}
      {Array.from({ length: lead }, () => <span />)}{Array.from({ length: days }, (_, i) => <Day d={i + 1} />)}</div>
    <div class="muted cal-legend"><span class="cal-key sess" />{" Session "}<span class="cal-key today" />{" heute "}<span class="cal-key played" />{" gespielt"}
      {view !== now.slice(0, 7) && <button class="linkbtn" type="button" data-cal-today="1" onClick={() => setView(now.slice(0, 7))}>Zum heutigen Monat</button>}</div></div>;
}

// Letzte Änderungen, neu seit dem letzten Besuch hervorgehoben (app.tsx setzt S.lastVisit je Konto in diesem Browser)
interface FeedItem { ts: string; kind: string; text: string; who: string | null; go: () => void }
const isNew = (x: FeedItem) => S.lastVisit != null && Date.parse(x.ts) > Date.parse(S.lastVisit) && x.who !== S.user.id;
function Feed({ items, fresh, failed }: { items: FeedItem[]; fresh: number; failed: boolean }) {
  return <div class="feed panel" style="margin-top:10px">
    {failed && <div class="notice bad">Teile des Verlaufs konnten nicht geladen werden.</div>}
    {fresh > 0 && <div class="row" style="align-items:center;justify-content:space-between;padding-bottom:8px">
      <span class="muted">{"Neu seit deinem letzten Besuch am " + fmtDateTime(S.lastVisit) + "."}</span>
      <button class="btn small" type="button" onClick={() => { S.lastVisit = new Date().toISOString(); store("kbn-seen-prev:" + S.user.id, S.lastVisit); go("start", null, { replace: true }); }}>Als gelesen markieren</button></div>}
    {items.length ? items.map(x => <div class={"item" + (isNew(x) ? " is-new" : "")}><span class="mono muted" style="font-size:.84rem">{fmtShort(x.ts)}</span>
      <div style="min-width:0">{isNew(x) && <StBadge style="margin-right:6px">Neu</StBadge>}<span class={x.kind === "Entwurf" ? "badge st" : "badge"}>{x.kind}</span>{" "}
        <button class="linkbtn" type="button" onClick={x.go}>{x.text}</button><span class="muted">{x.who ? " · " + authorName(x.who) : ""}</span></div></div>)
      : <div class="muted">Noch nichts passiert. Die erste Wiki-Seite oder Session-Notiz erscheint hier.</div>}</div>;
}

const Tile = ({ k, title, name, wide, children }: { k: string; title: ComponentChildren; name?: string; wide?: boolean; children?: ComponentChildren }) =>
  <Fold as="section" class={"tile t-" + k + (wide ? " wide" : "")} tile={k} title={title} name={name} headClass="tile-title"><div class="tile-body">{children}</div></Fold>;

// Hinweis auf Benachrichtigungen (seit 1.121.2): steht oben auf der Übersicht, solange dieses Gerät keine Meldungen bekommt
function PushBanner() {
  const [st, setSt] = useState<Awaited<ReturnType<typeof pushState>> | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { void pushState().then(setSt); }, []);
  if (!st || st === "on" || st === "unsupported" && !pushNeedsInstall()) return null;
  const on = async () => { setBusy(true); try { await enablePush(); toast("Benachrichtigungen an."); } catch (e) { toast(errMsg(e), true); } setSt(await pushState()); setBusy(false); };
  const ios = pushNeedsInstall();
  return <div class="notice" data-app="push-banner" style="margin:0 0 14px">
    <strong>Meldungen zu neuen Sessions aufs Handy?</strong>{" "}
    {ios ? "Am iPhone zuerst die Seite im Safari-Menü (Teilen) mit „Zum Home-Bildschirm“ hinzufügen, die App von dort öffnen und hier einschalten."
      : st === "denied" ? "Benachrichtigungen sind für diese Seite im Browser blockiert. Erlaube sie in den Website-Einstellungen des Browsers (Schloss neben der Adresse) und lade die Seite neu."
      : <>Ein Tipp, dann kommt eine Nachricht, wenn der Storyteller eine Session ansetzt.{" "}<button class="btn primary" type="button" data-app="push-on-banner" disabled={busy} onClick={on}>Benachrichtigungen einschalten</button></>}
  </div>;
}

interface OverviewData { sessions: Session[]; info: Info[]; notes: Note[]; scenes: SceneInfo[]; feed: FeedItem[]; failed: boolean }
function Overview() {
  const [data, setData] = useState<OverviewData | null>(null), [chars, setChars] = useState<Character[] | null>(null);
  useLoad(async () => {
    await loadChars();
    // Eigener Charakter zuerst in der Coterie
    setChars([...S.chars.filter(c => c.owner_id === S.user.id), ...S.chars.filter(c => c.owner_id !== S.user.id)]);
    const [wiki, docs, notes, sess, info, scenes] = await Promise.all([
      sb.from("wiki_pages").select("id, title, category_id, updated_at, updated_by").order("updated_at", { ascending: false }).limit(30),
      sb.from("documents").select("id, title, created_at, uploader_id, draft").order("created_at", { ascending: false }).limit(30),
      sb.from("session_notes").select("id, session_number, body, updated_at, author_id").order("updated_at", { ascending: false }).limit(30),
      sb.from("sessions").select("*"),
      sb.from("session_info").select("*"),
      S.isST ? sb.from("scenes").select("id, session_number, status") : { data: [] },
    ]);
    const feed: FeedItem[] = [
      ...(wiki.data || []).map(d => ({ ts: d.updated_at, kind: "Wiki", text: d.title, who: d.updated_by, go: () => go("wiki", { cat: d.category_id, page: d.id }) })),
      ...(docs.data || []).map(d => ({ ts: d.created_at, kind: d.draft ? "Entwurf" : "Dokument", text: d.title, who: d.uploader_id, go: () => go("docs", { focus: d.id }) })),
      ...(notes.data || []).map(d => ({ ts: d.updated_at, kind: "Session " + d.session_number, text: plainLinks((d.body || "").split("\n")[0]).slice(0, 90) || "Notiz", who: d.author_id, go: () => openSession(d.session_number) })),
    ].filter(x => x.ts).sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
    setData({ sessions: sess.data || [], info: info.data || [], notes: notes.data || [], scenes: scenes.data || [], feed, failed: !!(wiki.error || docs.error || notes.error) });
  });
  const fresh = data ? data.feed.filter(isNew).length : 0, recap = data && recapOf(data.sessions, data.info, S.chars);
  return <>
    <Head title="Übersicht" text="Die Coterie auf einen Blick, darunter alles, was sich zuletzt geändert hat." />
    <PushBanner />
    <div class={"board-grid" + (data && !hasNext(data.sessions) ? " no-term" : "")}>
      <Tile k="hero" title="Nächste Session">{data && <NextSession sessions={data.sessions} />}</Tile>
      <Tile k="cal" title="Kalender">{data && <Calendar sessions={data.sessions} />}</Tile>
      <Tile k="cot" title="Die Coterie"><div class="cards">{chars && (chars.length ? chars.map(c => <PcCard key={c.id} c={c} />) : <Empty>Noch keine Charaktere angelegt.</Empty>)}</div></Tile>
      {data && !recap ? null : <Tile k="recap" title="Zur Erinnerung">{data && recap && <Recap recap={recap} notes={data.notes} />}</Tile>}
      {data && !S.isST ? null : <Tile k="todo" title="Offene Punkte">{data && <Todo {...data} />}</Tile>}
      <Tile k="feed" wide={!!data && !S.isST} name="Letzte Änderungen" title={<span>Letzte Änderungen{fresh > 0 && <StBadge style="margin-left:10px;vertical-align:middle" data-new-count={String(fresh)}>{fresh + " neu"}</StBadge>}</span>}>
        {data ? <Feed items={data.feed.slice(0, Math.max(12, Math.min(fresh, 30)))} fresh={fresh} failed={data.failed} /> : <div class="feed panel" style="margin-top:10px"><div class="muted">Wird geladen …</div></div>}</Tile>
    </div></>;
}
registerPage("start", Overview);
