// Kiel by Night · Ein Charakterbogen: laden, automatisch speichern (mit Schutz vor gleichzeitigem Bearbeiten), XP-Buchung, Porträt, Datei, Freischaltung.
// Der Bogen liegt als ein veränderliches Objekt vor; jede Änderung ruft change() auf, das neu zeichnet und das Speichern anstößt.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { S, go, loadChars, personName, sb, setLeaveGuard, statusOf } from "../core.ts";
import type { Character } from "../core.ts";
import { normCreation, validate } from "../creator_logic.ts";
import { openDialog } from "../dialogs.tsx";
import { download } from "../export.ts";
import { ask, errMsg, fmtDate, guard, toast } from "../lib.ts";
import { canEdit, normSheet } from "../sheet.ts";
import { parseSheetFile, sheetFileName, sheetToFile } from "../sheet_file.ts";
import { addHistory, sheetDiff } from "../sheet_history.ts";
import type { Json } from "../db.types.ts";
import type { Portrait, Sheet } from "../types.ts";
import { ConfirmButton, Empty, Field, Fold, StBadge, Toggle, useAutosave, useLoad, useRedraw } from "../ui.tsx";
import { baseOf, book, canBook, hasBase, pending, revert, xpFree } from "../xp_logic.ts";
import type { Booking } from "../xp_logic.ts";
import { ChecksPanel } from "./checks.tsx";
import { DicePanel } from "./dicepanel.tsx";
import { RollLogPanel } from "./dicelog.tsx";
import { QuickBar, useQuickActions } from "./quickbar.tsx";
import { Block, SectionNav, SheetForm } from "./sheetform.tsx";
import type { XpActions } from "./sheetform.tsx";
import { OwnerSelect } from "./sheetparts.tsx";

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
export const Back = () => <button class="linkbtn" type="button" onClick={() => go("chars")}>← Alle Charaktere</button>;

export function SheetPage({ id }: { id: string }) {
  const [c, setC] = useState<Character | null>(null), [error, setError] = useState("");
  const ready = useLoad(async () => {
    const r = await sb.from("characters").select("*").eq("id", id).maybeSingle();
    if (r.error) { setError(errMsg(r.error)); return; }
    // Entwürfe bearbeitet der Besitzer nur im Creator
    if (r.data && statusOf(r.data) === "draft" && r.data.owner_id === S.user.id) { go("create", { id }, { replace: true }); return; }
    setC(r.data);
  });
  if (!ready) return null;
  if (error) return <div class="notice bad">{error}</div>;
  if (!c) return <><p><Back /></p><div class="empty" style="margin-top:12px">Dieser Bogen existiert nicht.</div></>;
  if (statusOf(c) === "draft") return <Empty>Dieser Charakter ist noch ein Entwurf.</Empty>;
  return <SheetEditor c={c} />;
}

function SheetEditor({ c }: { c: Character }) {
  const redraw = useRedraw(), submitted = statusOf(c) === "submitted";
  // Eingereichte Bögen sind für den Besitzer gesperrt (Datenbank und Oberfläche), der Storyteller darf weiter ändern
  const editable = canEdit(c) && !(submitted && !S.isST);
  // base: Stand der letzten Speicherung, für das Änderungsprotokoll; stamp: updated_at beim Laden, für den Schutz vor gleichzeitigem Bearbeiten
  const m = useRef<{ data: { name: string; clan: string }; sheet: Sheet; base: Sheet; stamp: string; force: boolean } | null>(null);
  if (!m.current) {
    const sheet = normSheet(c.sheet); if (!hasBase(sheet)) sheet.xpBase = baseOf(sheet);   // XP-Bezugslinie (seit 1.78.0): Stand, ab dem Steigerungen XP kosten
    m.current = { data: { name: c.name || "", clan: c.clan || "" }, sheet, base: clone(sheet), stamp: c.updated_at, force: false };
  }
  const doc = m.current, { data, sheet } = doc;
  const [conflict, setConflict] = useState(false), [mode, setMode] = useState<"view" | "edit">("view"), ed = editable && mode === "edit";
  const inConflict = useRef(false);

  // Geschrieben wird nur, wenn der Bogen seit dem Laden unverändert ist (Vergleich über updated_at).
  // Sonst erscheint ein Hinweis mit "Neu laden" und "Überschreiben".
  const auto = useAutosave(800, async () => {
    const force = doc.force; if (inConflict.current && !force) return false;
    doc.force = false;
    const before = sheet.history, changes = sheetDiff(doc.base, sheet); if (changes.length) sheet.history = addHistory(before, changes, S.user.id);
    const sent = clone(sheet), row = { name: data.name, clan: data.clan };
    let q = sb.from("characters").update({ ...row, sheet: sent as unknown as Json }).eq("id", c.id);
    if (!force && doc.stamp) q = q.eq("updated_at", doc.stamp);
    const { data: rows, error } = await q.select("updated_at");
    if (error || !rows.length) {
      sheet.history = before;
      if (error) toast(errMsg(error), true); else { inConflict.current = true; setConflict(true); }
      return false;
    }
    doc.stamp = rows[0].updated_at; doc.base = sent;
    const local = S.chars.find(x => x.id === c.id); if (local) Object.assign(local, row, { sheet: clone(sent) });
    redraw(); return true;
  });
  const change = () => { redraw(); auto.save(); };
  const overwrite = () => { inConflict.current = false; setConflict(false); doc.force = true; auto.save(); auto.flush(); };
  const reload = () => { auto.drop(); go("chars", { id: c.id }, { replace: true, force: true }); };

  // XP-Abbuchung (seit 1.78.0): offene Steigerungen kosten XP und werden mit "Übernehmen" gebucht. Der ST schaltet das je Bogen ab (sheet.xpFree).
  const note = (text: string) => { sheet.history = addHistory(sheet.history, [text], S.user.id); };
  const xp: XpActions = {
    on: !sheet.xpFree,
    book: () => {
      const p = pending(sheet, data.clan); if (!book(sheet, p)) { toast("Nicht gebucht: nicht genug XP oder Werte unter dem gebuchten Stand.", true); return false; }
      note("XP ausgegeben " + (sheet.xpSpent - p.total) + " → " + sheet.xpSpent); change(); toast(p.total + " XP gebucht."); return true;
    },
    discard: () => { revert(sheet); sheet.xpBase = baseOf(sheet); change(); },
    setFree: on => { sheet.xpFree = on; sheet.xpBase = baseOf(sheet); note(on ? "Freie Bearbeitung ohne XP eingeschaltet" : "Freie Bearbeitung ohne XP ausgeschaltet"); change(); },
  };
  useLayoutEffect(() => {
    if (!editable) return;
    setLeaveGuard((view, arg, opts) => {
      if (sheet.xpFree) return true;
      const p = pending(sheet, data.clan); if (!p.items.length && !p.problems.length) return true;
      askXp(sheet, p).then(choice => {
        if (choice === "stay" || (choice === "book" && !xp.book())) return;
        if (choice === "discard") xp.discard();
        go(view, arg, { ...opts, force: true });
      });
      return false;
    });
    return () => setLeaveGuard(null);
  }, []);
  // XP an: Eine Änderung, die unter den gebuchten Stand fällt oder mehr kostet als frei ist, wird zurückgenommen.
  const set = (fn: () => void) => {
    if (!xp.on) { fn(); change(); return; }
    const before = clone(sheet), was = pending(sheet, data.clan);
    fn();
    const now = pending(sheet, data.clan), tooMuch = now.total > was.total && now.total > xpFree(sheet), lower = now.problems.length > was.problems.length;
    if (!tooMuch && !lower) { change(); return; }
    toast(lower ? "Senken unter den gebuchten Stand ist nicht möglich (V5 erstattet keine XP). Der ST kann die Bearbeitung freischalten." : "Nicht genug XP: offene Buchung " + now.total + ", frei " + xpFree(sheet) + ".", true);
    replaceSheet(sheet, before); redraw();
  };
  const quick = useQuickActions(sheet, change);

  const pickPortrait = async () => { const p = await choosePortrait(sheet.portrait); if (p !== undefined) { sheet.portrait = p; change(); } };
  // Bogen als Datei (seit 1.32.0): alle, die ihn sehen, laden ihn herunter; wer ihn ändern darf, lädt eine Datei als neuen Stand (mit Rückfrage).
  // Name, Porträt und Änderungsprotokoll bleiben; der Clan kommt aus der Datei, wenn der Bogen noch keinen hat.
  const file = useRef<HTMLInputElement>(null);
  const loadFile = async (f: File) => {
    let got; try { got = parseSheetFile(await f.text()); } catch (e) { toast((e as Error).message, true); return; }
    if (!(await ask("Bogen aus Datei laden", "Alle Werte dieses Bogens werden durch die Datei" + (got.name ? " „" + got.name + "“" : "") + " ersetzt. Name, Porträt und Änderungsprotokoll bleiben. Die Änderung steht danach im Protokoll.", "Ersetzen"))) return;
    replaceSheet(sheet, { ...normSheet(got.sheet), history: sheet.history, portrait: sheet.portrait });
    if (!data.clan && got.clan) data.clan = got.clan;
    change(); toast("Bogen geladen. Er wird gespeichert.");
  };
  const hint = !editable ? (submitted ? "Eingereicht und gesperrt, bis der Storyteller entschieden hat." : "Nur Lesen. Bearbeiten können die Person selbst und der Storyteller.")
    : ed ? "Bearbeitung: Änderungen werden automatisch gespeichert." : "Ansicht: Bearbeiten ist gesperrt. Zum Ändern oben auf „Bearbeitung“ umschalten.";

  return <>
    <div class="head"><div><Back /><h2>{data.name || "Unbenannt"}</h2><p>{hint}</p></div>
      <div class="row">
        {editable && <Toggle label="Modus" options={[["view", "Ansicht"], ["edit", "Bearbeitung"]]} value={mode} onPick={k => { if (k === "view") auto.flush(); setMode(k); }} />}
        <span class="row" style="gap:6px"><button class="btn small" type="button" data-sheet-export="1" onClick={() => download(sheetFileName(data.name), sheetToFile(data, sheet), "application/json")}>Als Datei</button>
          {editable && <button class="btn small" type="button" onClick={() => file.current?.click()}>Aus Datei laden</button>}
          <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Bogen-Datei wählen" data-sheet-import="1" onChange={e => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ""; if (f) loadFile(f); }} /></span>
        <span class="save-state" role="status">{auto.state}</span></div></div>
    {submitted && <ReviewBox c={c} />}
    <SectionNav />
    <div>{conflict && <div class="notice bad" role="alert" data-conflict="1" style="margin-bottom:14px">Dieser Bogen wurde inzwischen von jemand anderem geändert. Deine letzte Änderung ist noch nicht gespeichert.{" "}
      <span class="row" style="margin-top:8px"><button class="btn small" type="button" onClick={reload}>Neu laden (meine Änderung verwerfen)</button><button class="btn small danger" type="button" onClick={overwrite}>Mit meinem Stand überschreiben</button></span></div>}</div>
    {/* Würfeln steht außerhalb des Bogens: Es bleibt auch in der Ansicht bedienbar. Gewürfelt wird nur für eigene Charaktere (der ST für alle). */}
    <div class="sheet-slot" style="margin:0 0 18px">{(S.isST || c.owner_id === S.user.id) && <DicePanel s={sheet} c={c} actions={editable ? quick.dice : null} />}</div>
    <div class="sheet-slot" style="margin:0 0 18px">{(S.isST || c.owner_id === S.user.id) && <ChecksPanel s={sheet} c={c} actions={editable ? quick : null} />}</div>
    <RollLogPanel />
    <div class="sheet-slot">{editable && <Block name="Schnellleiste"><QuickBar s={sheet} c={c} actions={quick} /></Block>}</div>
    <div><SheetForm data={data} s={sheet} ed={ed} editable={editable} save={change} set={set} xp={xp} pickPortrait={pickPortrait} /></div>
    {S.isST && <CharAdmin c={c} />}
  </>;
}
// Inhalt austauschen, das Objekt bleibt dasselbe
function replaceSheet(sheet: Sheet, next: Sheet): void { for (const k of Object.keys(sheet)) delete (sheet as unknown as Record<string, unknown>)[k]; Object.assign(sheet, next); }

// ---------- Dialoge ----------
// Verlassen mit offener XP-Buchung
const askXp = (sheet: Sheet, p: Booking) => openDialog<"book" | "discard" | "stay">("stay", done => <div class="stack"><h3>Offene XP-Buchung</h3>
  <p>{"Am Bogen sind Steigerungen nicht gebucht. Übernehmen zieht " + p.total + " XP ab (frei: " + xpFree(sheet) + "), Verwerfen stellt den gebuchten Stand wieder her."}</p>
  <ul class="check-list">{p.items.map((x, i) => <li key={"i" + i}>{x.label + " · " + x.cost + " XP"}</li>)}{p.problems.map((x, i) => <li key={"p" + i} class="err">{x + " (nicht erlaubt)"}</li>)}</ul>
  {!canBook(sheet, p) && <div class="notice bad">{p.problems.length ? "Werte unter dem gebuchten Stand lassen sich nicht übernehmen." : "Nicht genug XP für diese Buchung."}</div>}
  <div class="row"><button class="btn primary" type="button" data-xp-leave-book="1" disabled={!canBook(sheet, p)} onClick={() => done("book")}>Übernehmen und verlassen</button>
    <button class="btn danger" type="button" data-xp-leave-discard="1" onClick={() => done("discard")}>Verwerfen und verlassen</button>
    <button class="btn" type="button" data-xp-leave-stay="1" onClick={() => done("stay")}>Hier bleiben</button></div></div>, { "data-xp-leave": "1" } as object);

// Porträt wählen: ein Bild aus dem Bereich Dokumente (dort hochladen, hier auswählen). undefined: abgebrochen, null: kein Bild
async function choosePortrait(current: Portrait | null): Promise<Portrait | null | undefined> {
  const { data } = await sb.from("documents").select("id, title, storage_path, content_type, draft");
  const imgs = (data || []).filter(d => /^image\//.test(d.content_type || "") && !d.draft); let pick = imgs.find(d => d.id === current?.id);
  return openDialog<Portrait | null | undefined>(undefined, done => <div class="stack"><h3>Porträt wählen</h3>
    <p class="muted expl">{imgs.length ? "Bilder aus dem Bereich Dokumente. Ein neues Bild lädst du dort hoch." : "Im Bereich Dokumente liegt noch kein Bild. Lade dort eines hoch und wähle es dann hier aus."}</p>
    <Field label="Bild" id="portrait-doc"><select id="portrait-doc" onChange={e => { pick = imgs.find(d => d.id === e.currentTarget.value); }}><option value="">— kein Bild —</option>{imgs.map(d => <option key={d.id} value={d.id} selected={d === pick}>{d.title}</option>)}</select></Field>
    <div class="row"><button class="btn primary" type="button" onClick={() => done(pick ? { id: pick.id, path: pick.storage_path } : null)}>Übernehmen</button><button class="btn" type="button" onClick={() => done(undefined)}>Abbrechen</button></div></div>);
}

// ---------- Nur Storyteller: Verwaltung ----------
function CharAdmin({ c }: { c: Character }) {
  const [owner, setOwner] = useState(c.owner_id || "");
  const assign = async () => { await guard(sb.from("characters").update({ owner_id: owner || null }).eq("id", c.id), "Zuordnung gespeichert."); await loadChars(); go("chars", { id: c.id }, { replace: true }); };
  const remove = async () => { await guard(sb.from("characters").delete().eq("id", c.id), "Charakter gelöscht."); await loadChars(); go("chars", null, { replace: true }); };
  return <details class="panel" data-admin="char" style="margin-top:18px"><summary class="muted" style="cursor:pointer">Verwaltung (nur Storyteller)</summary>
    <div class="stack" style="margin-top:10px">
      <div class="row"><Field label="Gehört zu Spieler" id="ca-owner" style="flex:0 1 320px"><OwnerSelect id="ca-owner" value={owner} onPick={setOwner} /></Field><button class="btn" type="button" onClick={assign}>Zuordnung speichern</button></div>
      <p class="muted expl">Löschen entfernt den Bogen endgültig. Notizen und Kartenknoten der Person bleiben erhalten.</p>
      <div><ConfirmButton label="Charakter löschen" onYes={remove} /></div></div></details>;
}

// Eingereichter Charakter: Der Storyteller prüft, gibt frei oder schickt mit Rückmeldung zurück. Der Besitzer kann zurückziehen.
function ReviewBox({ c }: { c: Character }) {
  const [reply, setReply] = useState("");
  const cr = c.creation && (c.creation as { v?: number }).v ? normCreation(c.creation) : null, problems = cr ? validate(cr).problems : [];
  const errs = problems.filter(p => p.level === "err"), warns = problems.filter(p => p.level === "warn");
  const leave = async (msg: string) => { toast(msg); await loadChars(); go("chars", null, { replace: true }); };
  const approve = async () => { await guard(sb.from("characters").update({ status: "approved", visible: true, st_feedback: "" }).eq("id", c.id)); await leave("„" + c.name + "“ ist freigegeben und steht in der Liste."); };
  const giveBack = async () => {
    if (!reply.trim()) { toast("Bitte eine Rückmeldung schreiben, damit die Person weiß, was zu ändern ist.", true); return; }
    await guard(sb.rpc("return_character", { p_id: c.id, p_feedback: reply.trim() })); await leave("Zurück an " + personName(c.owner_id) + " geschickt.");
  };
  const withdraw = async () => { await guard(sb.from("characters").update({ status: "draft" }).eq("id", c.id)); toast("Zurückgezogen, du kannst weiter bearbeiten."); await loadChars(); go("create", { id: c.id }, { replace: true }); };
  const box = { class: "panel stack", "data-review": c.id, style: "margin-bottom:16px", before: <StBadge class="badge st fold-keep" style="align-self:flex-start">Zur Prüfung eingereicht</StBadge> };
  if (!S.isST) return c.owner_id !== S.user.id ? null : <Fold {...box} title="Wartet auf die Freischaltung">
    <p class="muted">Der Storyteller prüft deinen Charakter. Bis dahin siehst nur du ihn, er ist gesperrt. Willst du noch etwas ändern, ziehe ihn zurück.</p>
    <div><button class="btn" type="button" data-withdraw="1" onClick={withdraw}>Zurückziehen und weiter bearbeiten</button></div></Fold>;
  return <Fold {...box} title={"Freischaltung von „" + (c.name || "Unbenannt") + "“"}>
    <p class="muted">{personName(c.owner_id) + (c.submitted_at ? " hat den Charakter am " + fmtDate(c.submitted_at) + " eingereicht." : " hat den Charakter eingereicht.") + " Erst nach der Freischaltung erscheint er in der Liste."}</p>
    {cr ? <div class={"notice " + (errs.length ? "bad" : "")} data-check={errs.length ? "err" : "ok"}>
      {errs.length ? "Die Regelprüfung des Creators meldet " + errs.length + " Fehler" + (warns.length ? " und " + warns.length + " Hinweise" : "") + "."
        : warns.length ? "Die Regelprüfung des Creators ist bestanden, mit " + warns.length + (warns.length === 1 ? " Hinweis." : " Hinweisen.") : "Die Regelprüfung des Creators ist ohne Beanstandung bestanden."}</div>
      : <p class="muted">Dieser Charakter stammt nicht aus dem Creator, es gibt keine Regelprüfung.</p>}
    {problems.length ? <ul class="check-list">{[...errs, ...warns].map((p, i) => <li key={i} class={p.level}><ProblemBadge level={p.level} /> {p.text}</li>)}</ul> : null}
    <Field label="Rückmeldung (optional bei Freischaltung, sinnvoll beim Zurückgeben)" id="review-feedback"><textarea id="review-feedback" placeholder="Rückmeldung an die Person: was soll geändert werden?" style="min-height:90px" value={reply} onInput={e => setReply(e.currentTarget.value)} /></Field>
    <div class="row"><button class="btn primary" type="button" data-approve="1" onClick={approve}>Freischalten</button><button class="btn" type="button" data-return="1" onClick={giveBack}>Zurück an den Spieler</button></div></Fold>;
}
export const ProblemBadge = ({ level }: { level: "err" | "warn" }) => <span class={"badge" + (level === "err" ? " st" : "")}>{level === "err" ? "Fehler" : "Hinweis"}</span>;
