// Kiel by Night · Storyteller, Gruppe: gemeldete Browserfehler (seit 1.99.0)
// Die Seite schickt nicht abgefangene Fehler an die Tabelle client_errors (web/src/errlog.ts); nur der Storyteller liest und löscht sie.
import { useState } from "preact/hooks";
import { personName, sb } from "../core.ts";
import { browserOf, groupErrors } from "../errlog_logic.ts";
import type { ErrGroup, ErrRow } from "../errlog_logic.ts";
import { errMsg, fmtDateTime, toast } from "../lib.ts";
import { ConfirmButton, Fold, useLoad } from "../ui.tsx";

const KIND = { error: "Fehler", promise: "Zusage nicht abgefangen", resource: "Datei nicht geladen", load: "Ansicht nicht geladen" } as const;

export function ErrorsPanel() {
  const [rows, setRows] = useState<ErrRow[]>([]);
  const load = async () => {
    const { data, error } = await sb.from("client_errors").select("*").order("created_at", { ascending: false }).limit(300);
    if (error) throw error; setRows(data as ErrRow[]);
  };
  const remove = async (ids: number[], done: string) => {
    const { error } = await sb.from("client_errors").delete().in("id", ids);
    if (error) { toast(errMsg(error), true); return; }
    toast(done); await load();
  };
  if (!useLoad(load)) return null;
  const groups = groupErrors(rows);
  return <Fold class="panel stack" data-admin="errors" style="margin-top:14px" name="Browserfehler" title={"Browserfehler" + (rows.length ? " (" + rows.length + ")" : "")}>
    <p class="muted expl">Fehler, die im Browser von dir und den Spielern aufgetreten sind und die Seite nicht selbst abgefangen hat. Gleiche Fehler sind zusammengefasst. Mit „Erledigt“ löschst du eine Gruppe; Meldungen verschwinden nach 30 Tagen von selbst. Netzprobleme und Browser-Rauschen werden nicht gemeldet.</p>
    {groups.length === 0 ? <p class="muted" data-errors="empty">Keine Fehler gemeldet.</p> : <>
      {groups.map(g => <ErrorGroup key={g.key} g={g} onDone={() => remove(g.rows.map(r => r.id), "Als erledigt gelöscht.")} />)}
      <div><ConfirmButton label="Alle löschen" onYes={() => remove(rows.map(r => r.id), "Alle Meldungen gelöscht.")} /></div></>}
  </Fold>;
}

function ErrorGroup({ g, onDone }: { g: ErrGroup; onDone: () => void }) {
  const r = g.rows[0], withStack = g.rows.find(x => x.stack) || r;
  return <details class="panel" data-error-group={g.rows.length}>
    <summary style="cursor:pointer"><strong>{r.message}</strong> <span class="muted">{" · " + KIND[r.kind] + " · " + g.rows.length + "×"}</span>
      <div class="muted">{"zuletzt " + fmtDateTime(g.last) + " · " + g.users.map(personName).join(", ") + (g.versions.length ? " · v" + g.versions.join(", v") : "")}</div></summary>
    <div class="stack" style="margin-top:8px">
      <div class="muted">{"Ansicht: " + (r.route || "–") + " · " + browserOf(r.user_agent)}</div>
      {r.source && <div class="muted mono" style="overflow-wrap:anywhere">{r.source}</div>}
      {withStack.stack && <pre class="mono" style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;margin:0">{withStack.stack}</pre>}
      <div><button class="btn small" type="button" data-act="error-done" onClick={onDone}>Erledigt</button></div></div></details>;
}
