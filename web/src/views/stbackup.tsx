// Kiel by Night · Storyteller, Gruppe: Sicherung herunterladen und wiederherstellen
import { useRef, useState } from "preact/hooks";
import { BACKUP_FORMAT, BACKUP_TABLES, backupPreview } from "../backup_logic.ts";
import type { RestoreResult } from "../backup_logic.ts";
import { sb } from "../core.ts";
import type { Json } from "../db.types.ts";
import { download, stamp } from "../export.ts";
import { ask, toast } from "../lib.ts";
import { Field, Fold } from "../ui.tsx";

async function backup() {
  const out = { format: BACKUP_FORMAT, created_at: new Date().toISOString(), tables: {} as Record<string, unknown[]>, missing: [] as string[] };
  for (const t of BACKUP_TABLES) { const { data, error } = await sb.from(t).select("*"); if (error) out.missing.push(t); else out.tables[t] = data; }
  download("kiel-by-night_sicherung_" + stamp() + ".json", JSON.stringify(out, null, 1), "application/json");
  toast(out.missing.length ? "Sicherung geladen, ohne: " + out.missing.join(", ") : "Sicherung heruntergeladen (" + Object.values(out.tables).reduce((a, r) => a + r.length, 0) + " Einträge).", !!out.missing.length);
}
export const BackupPanel = () => <Fold class="panel stack" data-admin="backup" style="margin-top:14px" title="Sicherung">
  <p class="muted expl">Lädt alle Inhalte der Seite als eine JSON-Datei herunter: Profile, Bögen, Sessions, Notizen (auch private), Wiki, Karten (auch deine Figuren und Beziehungen), Chroniken, Szenen und die Liste der Dokumente. Die hochgeladenen Dateien selbst sind nicht enthalten. Die Datei enthält alles, was nur du sehen darfst: sicher aufbewahren. Zurückspielen geht im Block „Sicherung wiederherstellen“ darunter.</p>
  <div><button class="btn" type="button" onClick={backup}>Sicherung herunterladen</button></div></Fold>;

// Wiederherstellen (seit 1.65.0): Datei wählen, Trockenlauf mit Vorschau, erst dann einspielen.
// Die Datenbankfunktion restore_backup() führt auch den Trockenlauf wirklich aus und rollt ihn zurück, die Vorschau
// zeigt also nur, was auch gelingt. Nur Einfügen und Überschreiben, nichts wird gelöscht. Konten (profiles) und Dateien sind nie dabei.
type Preview = ReturnType<typeof backupPreview>;
type State = { is: "idle" | "running" } | { is: "problem"; text: string; failed?: boolean } | { is: "preview"; file: Json; found: Preview } | { is: "done"; found: Preview };
export function RestorePanel() {
  const [state, setState] = useState<State>({ is: "idle" }), input = useRef<HTMLInputElement>(null);
  const run = async (file: Json, apply: boolean): Promise<Preview | null> => {
    const { data, error } = await sb.rpc("restore_backup", { p_data: file, p_apply: apply });
    if (error) { setState({ is: "problem", failed: true, text: (apply ? "Nichts wurde geändert. " : "") + "Fehler: " + (error.message || "unbekannter Fehler") }); return null; }
    return backupPreview(data as RestoreResult | null);
  };
  const choose = async (f: File | undefined) => {
    setState({ is: "idle" }); if (!f) return;
    let file: { format?: string; tables?: unknown } | null;
    try { file = JSON.parse(await f.text()); } catch { setState({ is: "problem", text: "Die Datei ist kein gültiges JSON." }); return; }
    if (!file || file.format !== BACKUP_FORMAT || !file.tables || typeof file.tables !== "object") { setState({ is: "problem", text: "Das ist keine Sicherung dieser Seite (Format kbn-backup/1 erwartet)." }); return; }
    setState({ is: "running" });
    const found = await run(file as Json, false); if (found) setState({ is: "preview", file: file as Json, found });
  };
  const apply = async (file: Json, { added, changed }: Preview) => {
    if (!await ask("Sicherung jetzt einspielen?", `${added} neue Einträge werden angelegt, ${changed} bestehende überschrieben. Das lässt sich nicht rückgängig machen. Lade vorher eine frische Sicherung herunter, wenn du den jetzigen Stand behalten willst.`, "Jetzt einspielen")) return;
    const found = await run(file, true); if (!found) return;
    setState({ is: "done", found }); toast("Sicherung eingespielt."); if (input.current) input.current.value = "";
  };
  return <Fold class="panel stack" data-admin="restore" style="margin-top:14px" title="Sicherung wiederherstellen">
    <p class="muted expl">Wähle eine Sicherungsdatei (Format kbn-backup/1). Zuerst gibt es einen Trockenlauf: Er prüft alles wirklich durch und zeigt, was neu wäre und was überschrieben würde, ändert aber nichts. Erst der Knopf darunter spielt ein. Konten und Rollen (Profile) und hochgeladene Dateien werden nie aus der Datei verändert.</p>
    <Field label="Sicherungsdatei" id="restore-file"><input type="file" id="restore-file" accept=".json,application/json" ref={input} onChange={e => choose(e.currentTarget.files?.[0])} /></Field>
    <div class="stack" data-restore="out">
      {state.is === "running" && <p class="muted">Trockenlauf läuft …</p>}
      {state.is === "problem" && <div class="notice bad" data-restore={state.failed ? "error" : undefined}>{state.text}</div>}
      {state.is === "preview" && <PreviewTable found={state.found} onApply={() => apply(state.file, state.found)} />}
      {state.is === "done" && <div class="notice" data-restore="done">{`Wiederhergestellt: ${state.found.added} neu, ${state.found.changed} überschrieben.`}</div>}
    </div></Fold>;
}
function PreviewTable({ found: { rows, added, changed, skipped }, onApply }: { found: Preview; onApply: () => void }) {
  const body = rows.filter(r => r.inFile > 0);
  return <><p data-restore="summary">{`Trockenlauf: ${added} Einträge wären neu, ${changed} würden überschrieben. Es wurde nichts geändert.`}</p>
    {body.length ? <div class="table-wrap"><table><thead><tr>{["Tabelle", "in Datei", "neu", "überschrieben", "unverändert", "Beispiele"].map(t => <th key={t} scope="col">{t}</th>)}</tr></thead>
      <tbody>{body.map(r => <tr key={r.table} data-restore-row={r.table}>{[r.table, r.inFile, r.added, r.changed, r.same].map(v => <td class="mono">{String(v)}</td>)}
        <td>{r.examples.map(e => e.art + ": " + e.name).join(" · ") + (r.added + r.changed > r.examples.length ? " …" : "")}</td></tr>)}</tbody></table></div> : <p class="muted">Die Datei enthält keine Einträge.</p>}
    <p class="muted" style="font-size:.84rem;margin:0">{"Gelöscht wird nichts: Einträge, die nur im Stand der Seite stehen, bleiben. „Überschrieben“ heißt: gleicher Schlüssel, anderer Inhalt; der Stand der Seite wird durch den der Datei ersetzt." + (skipped.length ? " In der Datei fehlen: " + skipped.join(", ") + "." : "")}</p>
    {added + changed ? <div><button class="btn danger" type="button" data-restore="apply" onClick={onApply}>Jetzt einspielen</button></div> : <p class="muted">Der Stand der Seite entspricht schon der Datei. Nichts zu tun.</p>}</>;
}
