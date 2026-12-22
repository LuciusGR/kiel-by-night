// Kiel by Night · Private Notizen (Spieler schreibt, ST liest mit)
import { useRef, useState } from "preact/hooks";
import { S, deleteWithUndo, draftKey, saveChecked, sb, setRoute } from "../core.ts";
import { fmtDate, fmtShort, guard, revealOnNarrow } from "../lib.ts";
import type { Row } from "../types.ts";
import { ConfirmButton, Empty, Field, Head, registerPage, useDraft, useLoad } from "../ui.tsx";
import { RichText } from "../wikilinks.tsx";

type Note = Row<"private_notes">;
const NARROW = 860;
const route = (id: string | null, push = false) => setRoute(id ? { id } : null, push, "private");

function NoteForm({ note, onSaved, onCancel, onDeleted, reload }: { note: Note | undefined; onSaved: (id: string) => Promise<void>; onCancel: () => void; onDeleted: () => Promise<void>; reload: () => Promise<void> }) {
  const d = useRef(note).current; // Stand beim Öffnen, damit saveChecked fremde Änderungen erkennt
  const draft = useDraft(draftKey("priv", d ? d.id : "new"), { title: d?.title ?? "", body: d?.body ?? "" });
  const save = async () => {
    let id = d?.id;
    if (d) { if (!(await saveChecked("private_notes", d, draft.values, "Gespeichert."))) return; }
    else id = (await guard(sb.from("private_notes").insert(draft.values).select("id").single(), "Angelegt.")).id;
    draft.clear(); await onSaved(id!);
  };
  return <div class="panel stack">{draft.notice}
    <Field label="Titel" id="rec-title"><input type="text" id="rec-title" {...draft.bind("title")} /></Field>
    <Field label="Text" id="rec-body"><textarea id="rec-body" {...draft.bind("body")} /></Field>
    <div class="row"><button class="btn primary" type="button" onClick={save}>Speichern</button><button class="btn" type="button" onClick={() => { draft.clear(); onCancel(); }}>Abbrechen</button>
      {d && <ConfirmButton label="Löschen" onYes={async () => { await deleteWithUndo("private_notes", d, reload); draft.clear(); await onDeleted(); }} />}</div></div>;
}

function Notes() {
  const [notes, setNotes] = useState<Note[]>([]), [cur, setCur] = useState<string | null>((S.arg?.id as string) || null), [edit, setEdit] = useState(false), right = useRef<HTMLDivElement>(null);
  const load = async () => { const rows = await guard(sb.from("private_notes").select("*").eq("owner_id", S.user.id).order("updated_at", { ascending: false })); setNotes(rows); return rows; };
  const reload = async () => { await load(); }, reveal = () => revealOnNarrow(right.current, NARROW);
  const ready = useLoad(async () => { if ((await load()).some(d => d.id === cur)) reveal(); });
  const d = notes.find(x => x.id === cur);
  return <div class="split"><div class="stack">{ready && <>
    <button class="btn primary" type="button" onClick={() => { setCur(null); setEdit(true); route(null); reveal(); }}>Neue private Notiz</button>
    {notes.length ? <div class="list">{notes.map(x => <button key={x.id} type="button" aria-current={cur === x.id} onClick={() => { setCur(x.id); setEdit(false); route(x.id, true); reveal(); }}><span>{x.title || "Ohne Titel"}</span><span class="muted mono">{fmtShort(x.updated_at)}</span></button>)}</div>
      : <Empty>Noch keine Einträge.</Empty>}</>}</div>
    <div ref={right}>{!ready ? null : edit ? <NoteForm key={cur || "new"} note={d} reload={reload} onCancel={() => setEdit(false)} onSaved={async id => { route(id); await load(); setCur(id); setEdit(false); }} onDeleted={async () => { route(null); await load(); setCur(null); setEdit(false); }} />
      : d ? <div class="article"><h3>{d.title || "Ohne Titel"}</h3><p class="muted">{"Zuletzt geändert " + fmtDate(d.updated_at)}</p><RichText text={d.body} class="body pre" />
        <div style="margin-top:14px"><button class="btn" type="button" onClick={() => setEdit(true)}>Bearbeiten</button></div></div>
      : <Empty>{notes.length ? "Eintrag aus der Liste auswählen." : "Hier ist noch nichts."}</Empty>}</div></div>;
}
const Private = () => <><Head title="Privat" text="Nur du und der Storyteller sehen diese Notizen. Die anderen Spieler nicht." />
  {S.isST ? <p class="notice">Als Storyteller liest du private Notizen im Bereich „Storyteller“.</p> : <Notes />}</>;
registerPage("private", Private);
