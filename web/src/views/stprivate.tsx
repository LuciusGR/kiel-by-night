// Kiel by Night · Storyteller: private Notizen aller Spieler lesen, ändern, löschen (Rechte seit Migration st_admin_v1_1)
import { useState } from "preact/hooks";
import { S, charOf, deleteWithUndo, personName, saveChecked, sb } from "../core.ts";
import { fmtDate } from "../lib.ts";
import type { Row } from "../types.ts";
import { ConfirmButton, Empty, Field, Fold, useFields, useLoad } from "../ui.tsx";
import { RichText } from "../wikilinks.tsx";

type Note = Row<"private_notes">;
function NoteEditor({ note, close, reload }: { note: Note; close: () => void; reload: () => Promise<void> }) {
  const f = useFields({ title: note.title || "", body: note.body || "" });
  const save = async () => { if (!(await saveChecked("private_notes", note, f.values, "Gespeichert."))) return; await reload(); close(); };
  return <div class="panel stack" data-note-edit={note.id}>
    <div class="notice">Du änderst als Storyteller eine private Notiz. Die Person sieht die Änderung.</div>
    <Field label="Titel" id="pn-title"><input type="text" id="pn-title" {...f.bind("title")} /></Field><Field label="Text" id="pn-body"><textarea id="pn-body" {...f.bind("body")} /></Field>
    <div class="row"><button class="btn primary" type="button" onClick={save}>Speichern</button><button class="btn" type="button" onClick={close}>Abbrechen</button>
      <ConfirmButton label="Löschen" onYes={async () => { await deleteWithUndo("private_notes", note, reload); await reload(); close(); }} /></div></div>;
}

export function StPrivate() {
  const [notes, setNotes] = useState<Note[]>([]), [bad, setBad] = useState(false), [editing, setEditing] = useState("");
  const load = async () => { const r = await sb.from("private_notes").select("*").order("updated_at", { ascending: false }); setBad(!!r.error); if (r.data) setNotes(r.data); };
  if (!useLoad(load)) return null;
  if (bad) return <div class="notice bad">Private Notizen konnten nicht geladen werden.</div>;
  const players = [...S.profiles.values()].filter(p => p.role !== "st");
  if (!players.length) return <Empty>Noch keine Spielerkonten.</Empty>;
  return <>{players.map(p => {
    const name = charOf(p.id)?.name || personName(p.id), mine = notes.filter(n => n.owner_id === p.id);
    return <Fold key={p.id} class="panel stack" style="margin-bottom:14px" name={name + " " + personName(p.id)} title={<>{name + " "}<span class="muted" style="font-size:1rem">{personName(p.id)}</span></>}>
      {mine.map(n => editing === n.id ? <NoteEditor key={n.id + "-edit"} note={n} close={() => setEditing("")} reload={load} />
        : <details key={n.id} data-note={n.id}><summary style="cursor:pointer">{(n.title || "Ohne Titel") + " · " + fmtDate(n.updated_at)}</summary><RichText text={n.body} style="margin-top:6px" />
          <div style="margin-top:8px"><button class="btn small" type="button" onClick={() => setEditing(n.id)}>Bearbeiten</button></div></details>)}
      {!mine.length && <p class="muted">Keine privaten Notizen.</p>}</Fold>;
  })}</>;
}
