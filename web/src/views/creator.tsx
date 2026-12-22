// Kiel by Night · Charakter-Creator: führt Schritt für Schritt durch die V5-Erschaffung (Grundregelwerk, Kapitel "Character Creation")
// Die Eingaben stehen in characters.creation, der Bogen (characters.sheet) wird daraus bei jeder Änderung neu abgeleitet.
// Entwürfe sieht nur die Person selbst. Zum Einreichen wechselt status auf "submitted", der Storyteller gibt frei (views/sheet.tsx).
// Die einzelnen Schritte stehen in views/creatorsteps.tsx.
import { useRef, useState } from "preact/hooks";
import { S, go, loadChars, sb, statusOf } from "../core.ts";
import type { Character } from "../core.ts";
import { DEFAULT_NAME, STEPS, buildSheet, defaultCreation, normCreation, validate } from "../creator_logic.ts";
import type { Problem } from "../creator_logic.ts";
import type { Json } from "../db.types.ts";
import { ask, errMsg, toast } from "../lib.ts";
import type { Creation } from "../types.ts";
import { registerPage, useAutosave, useLoad, useRedraw, useScrollHints } from "../ui.tsx";
import { STEP_VIEWS } from "./creatorsteps.tsx";
import { Back, ProblemBadge } from "./sheet.tsx";

const LAST = STEPS.length - 1;

// Neuen Entwurf anlegen (Besitzer = angemeldete Person). Liefert die Id.
export async function newDraft(): Promise<string> {
  const { data, error } = await sb.from("characters").insert({ name: DEFAULT_NAME, clan: "", owner_id: S.user.id, status: "draft", sheet: {}, creation: defaultCreation() as unknown as Json, sort: 100 }).select("id").single();
  if (error) { toast(errMsg(error), true); throw error; }
  return data.id;
}
// Eigenen Entwurf endgültig löschen (nach Rückfrage). Liefert true, wenn er gelöscht wurde.
export async function deleteDraft(c: { id: string; name: string | null }): Promise<boolean> {
  if (!(await ask("Entwurf löschen?", "Der Entwurf „" + (c.name || "Unbenannt") + "“ wird endgültig gelöscht.", "Löschen"))) return false;
  const { data, error } = await sb.from("characters").delete().eq("id", c.id).select("id");
  if (error) { toast(errMsg(error), true); return false; }
  if (!data || !data.length) { toast("Der Entwurf konnte nicht gelöscht werden.", true); return false; }
  toast("Entwurf gelöscht."); await loadChars(); return true;
}

function CreatorPage() {
  const id = S.arg?.id ? String(S.arg.id) : "", [row, setRow] = useState<Character | null>(null), [error, setError] = useState("");
  const ready = useLoad(async () => {
    if (!id) { go("chars", null, { replace: true }); return; }
    const r = await sb.from("characters").select("*").eq("id", id).maybeSingle();
    if (r.error) { setError(errMsg(r.error)); return; }
    if (r.data && r.data.owner_id === S.user.id && statusOf(r.data) !== "draft") { go("chars", { id }, { replace: true }); return; }
    setRow(r.data);
  });
  if (!ready) return null;
  if (error) return <div class="notice bad">{error}</div>;
  if (!row || row.owner_id !== S.user.id) return <><p><Back /></p><div class="empty" style="margin-top:12px">Diesen Entwurf gibt es nicht oder er gehört dir nicht.</div></>;
  return <Creator row={row} />;
}
registerPage("create", CreatorPage);

function Creator({ row }: { row: Character }) {
  const id = row.id, redraw = useRedraw(), nav = useRef<HTMLElement>(null);
  const kept = useRef<Creation | null>(null);
  if (!kept.current) { kept.current = normCreation(row.creation); if (!kept.current.name && row.name && row.name !== DEFAULT_NAME) kept.current.name = row.name; }
  const cr = kept.current;   // veränderliches Objekt: Eingaben schreiben hinein und rufen save() oder set() auf
  const [step, setStep] = useState(Math.max(0, Math.min(LAST, cr.step | 0)));
  // „Noch offen in diesem Schritt“ wechselt erst mit einer Auswahl oder dem Schritt, nicht beim Tippen: Sonst springen die Felder darunter.
  const hints = useRef<Problem[] | null>(null); hints.current ??= validate(cr).problems;
  useScrollHints(nav);

  const auto = useAutosave(700, async () => {
    const b = buildSheet(cr);
    const { error } = await sb.from("characters").update({ name: b.name, clan: b.clan, sheet: b.sheet as unknown as Json, creation: cr as unknown as Json }).eq("id", id);
    if (error) toast(errMsg(error), true);
    return !error;
  });
  const save = () => { redraw(); auto.save(); };
  const refresh = () => { hints.current = validate(cr).problems; redraw(); };
  const set = (change: () => void) => { change(); refresh(); auto.save(); };
  // Sofortprüfung: Hinweis zeigen, Änderung verwerfen und die Anzeige auf den alten Stand zurücksetzen
  const block = (msg: string) => { toast(msg, true); refresh(); };
  const goStep = (i: number) => { cr.step = Math.max(0, Math.min(LAST, i)); setStep(cr.step); refresh(); auto.save(); window.scrollTo(0, 0); };
  const discard = async () => {
    const was = auto.drop();
    if (await deleteDraft({ id, name: cr.name || row.name })) go("chars", null, { replace: true }); else if (was) auto.save();
  };
  const close = async () => { if (await auto.flush()) toast("Entwurf gespeichert."); go("chars"); };
  const submit = async () => {
    if (!(await ask("Charakter einreichen?", "Der Storyteller prüft „" + buildSheet(cr).name + "“ und gibt ihn frei. Bis dahin ist der Bogen für dich gesperrt (du kannst ihn zurückziehen). In der Liste der Gruppe erscheint er erst nach der Freischaltung.", "Einreichen"))) return;
    if (!(await auto.flush())) return;
    const { error } = await sb.from("characters").update({ status: "submitted" }).eq("id", id);
    if (error) { toast(errMsg(error), true); return; }
    toast("Eingereicht. Der Storyteller prüft deinen Charakter."); await loadChars(); go("chars", { id }, { replace: true });
  };

  const check = validate(cr), open = hints.current.filter(p => p.step === step), Step = STEP_VIEWS[step];
  const feedback = row.st_feedback ? <div class="notice bad" data-feedback="1"><strong>Rückmeldung des Storytellers: </strong>{row.st_feedback}</div> : null;
  return <>
    <div class="head"><div><Back /><h2>{cr.name || "Neuer Charakter"}</h2><p>Charakter-Creator nach V5: Du wirst Schritt für Schritt durch die Erschaffung geführt. Nur du siehst diesen Entwurf, bis du ihn einreichst und der Storyteller ihn freigibt.</p></div>
      <div class="row"><span class="badge" data-status="draft">Entwurf</span><span class="save-state" role="status">{auto.state}</span><button class="btn danger" type="button" data-discard="1" onClick={discard}>Entwurf löschen</button></div></div>
    <nav ref={nav} class="sheet-nav no-swipe creator-nav" aria-label="Schritte der Erschaffung">{STEPS.map((t, i) => <button key={i} class={"chip step" + (i === step ? " cur" : "")} type="button" aria-current={i === step ? "step" : undefined} data-step-btn={i} data-state={check.steps[i]} onClick={() => goStep(i)}>
      <span class="mono">{check.steps[i] === "ok" && i !== step ? "✓" : i + 1}</span>{" " + t}</button>)}</nav>
    <div class="sheet creator-body" data-step={step}>
      <h3>{"Schritt " + (step + 1) + " von " + STEPS.length + ": " + STEPS[step]}</h3>
      <div>{step !== LAST && <>{feedback}{open.length ? <><p class="eyebrow" style="margin:8px 0 0">Noch offen in diesem Schritt</p>
        <ul class="check-list" data-step-problems="1">{open.map((p, i) => <li key={i} class={p.level}><ProblemBadge level={p.level} /> {p.text}</li>)}</ul></> : null}</>}</div>
      <Step key={step} cr={cr} save={save} set={set} block={block} goStep={goStep} feedback={feedback} submit={submit} />
    </div>
    <div class="row creator-foot"><button class="btn" type="button" data-prev="1" disabled={step === 0} onClick={() => goStep(step - 1)}>← Zurück</button>
      {step < LAST && <button class="btn primary" type="button" data-next="1" onClick={() => goStep(step + 1)}>Weiter →</button>}
      <button class="btn" type="button" data-save-close="1" onClick={close}>Speichern und schließen</button></div>
  </>;
}
