// Kiel by Night · Feld „Abgleich mit dem Brain“ unter der ST-Karte (nur Storyteller).
// Die Karte speichert sofort in st_figures und st_relations. Der Abgleich mit dem Brain läuft im Brain-Repo (Workflow „ST-Karte abgleichen“);
// die Website stößt ihn nur an (Edge Function brain-apply): kurz nach der letzten Änderung, beim Verlassen der Karte oder per Knopf.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { sb } from "../core.ts";
import { errMsg, fmtDateTime, onHide, toast } from "../lib.ts";
import { openCount, relationName } from "../stmap_logic.ts";
import type { Figure, Relation } from "../stmap_logic.ts";
import type { Row } from "../types.ts";
import { Fold } from "../ui.tsx";

const WAIT_MS = 90000, POLL_MS = 4000, POLL_MAX = 45;
export interface SyncData { figures: Figure[]; relations: Relation[]; state: Row<"st_sync_state"> | null; log: Row<"st_sync_log">[] }
export const NO_SYNC_DATA: SyncData = { figures: [], relations: [], state: null, log: [] };

async function startSync() {
  const { data, error } = await sb.functions.invoke("brain-apply", { body: {} });
  let detail: string = (data && data.ok === false && data.message) || "";
  if (error) try { const j = await error.context?.json?.(); detail = j?.message || j?.error || ""; } catch (_) {}
  if (error || detail) throw new Error("Abgleich konnte nicht gestartet werden" + (detail ? ": " + detail : "."));
}
const lastAt = async () => { const { data, error } = await sb.from("st_sync_state").select("last_at").eq("id", 1).maybeSingle(); if (error) throw error; return data ? data.last_at : null; };

// Ablauf des Abgleichs. data: Stand der Karte (null = noch nicht geladen). onSynced lädt die Karte danach neu.
export function useSync(data: SyncData | null, onSynced: () => Promise<void>) {
  const [running, setRunning] = useState(false), [problem, setProblem] = useState("");
  const s = useRef({ timer: 0, running: false, alive: true, data, onSynced }).current; s.data = data; s.onSynced = onSynced;
  const run = async (byHand: boolean) => {
    clearTimeout(s.timer); s.timer = 0;
    if (s.running) return;
    s.running = true; setRunning(true); setProblem("");
    try {
      const before = s.data?.state ? s.data.state.last_at : null;
      await startSync();
      if (byHand) toast("Abgleich gestartet, das dauert etwa eine Minute.");
      let done = false;
      for (let i = 0; i < POLL_MAX && s.alive && !done; i++) { await new Promise(r => setTimeout(r, POLL_MS)); done = (await lastAt()) !== before; }
      if (!s.alive) return;
      if (done) { if (byHand) toast("Abgeglichen."); await s.onSynced(); }
      else setProblem("Der Abgleich hat sich noch nicht zurückgemeldet. Protokoll: Workflow „ST-Karte abgleichen“ im Brain-Repo.");
    } catch (e) { setProblem(errMsg(e)); if (byHand) toast(errMsg(e), true); }
    finally { s.running = false; setRunning(false); }
  };
  // Nach einer Änderung: warten, bis eine Weile nichts mehr kommt, dann einmal abgleichen
  const schedule = (ms = WAIT_MS) => { clearTimeout(s.timer); s.timer = window.setTimeout(() => run(false), ms); };
  useLayoutEffect(() => {
    const off = onHide(() => { if (s.timer) run(false); });
    return () => { off(); s.alive = false; if (s.timer && !s.running) startSync().catch(() => {}); clearTimeout(s.timer); };
  }, []);
  // Beim letzten Mal liegen geblieben: kurz nach dem Öffnen nachholen
  useEffect(() => { if (data && openCount(data.figures, data.relations, data.state) && !s.running) schedule(5000); }, [!data]);
  return { running, problem, run, schedule };
}

const short = (v: string) => v ? (v.length > 200 ? v.slice(0, 200) + " …" : v) : "(leer)";
const Section = ({ id, title, children }: { id: string; title: string; children: ComponentChildren[] }) => children.length === 0 ? null : <details data-stsync-list={id}>
  <summary class="muted" style="cursor:pointer">{title + " (" + children.length + ")"}</summary><div class="conn" style="margin-top:8px">{children}</div></details>;

export type SyncTable = "st_figures" | "st_relations";
export function SyncPanel({ data, sync, restore }: { data: SyncData; sync: ReturnType<typeof useSync>; restore: (table: SyncTable, id: string) => Promise<void> }) {
  const { figures, relations, state, log } = data, open = openCount(figures, relations, state), warnings = (state?.summary as { warnungen?: string[] } | null | undefined)?.warnungen || [];
  const archived = (table: SyncTable, r: Figure | Relation, title: string) => <div key={r.id} class="c" data-archived={r.id}><span>{title}</span>{" "}<span class="muted">{fmtDateTime(r.archived_at)}</span>{" "}
    <button class="linkbtn" type="button" onClick={async () => { try { await restore(table, r.id); toast("Wiederhergestellt."); } catch (e) { toast(errMsg(e), true); } }}>wiederherstellen</button></div>;
  return <Fold class="panel stack" data-stsync="1" style="margin-top:14px" title="Abgleich mit dem Brain">
    <p class="muted expl">Änderungen auf der Karte sind sofort gespeichert. Ins Brain gehen sie kurz nach der letzten Änderung von selbst, Änderungen im Brain kommen genauso hierher. Wurde dasselbe Feld auf beiden Seiten geändert, gilt die neuere Änderung; der andere Wert steht unten.</p>
    <div class="row" style="align-items:center">
      <button class="btn" type="button" data-act="sync" disabled={sync.running} onClick={() => sync.run(true)}>{sync.running ? "Abgleich läuft …" : "Jetzt abgleichen"}</button>
      <span class="muted" role="status" data-stsync-status="1">{(state ? "Letzter Abgleich: " + fmtDateTime(state.last_at) : "Noch nie abgeglichen") + (open ? " · " + open + (open === 1 ? " Änderung" : " Änderungen") + " noch nicht im Brain" : " · alles im Brain")}</span></div>
    {sync.problem && <div class="notice bad" data-stsync-problem="1">{sync.problem}</div>}
    {warnings.length > 0 && <div class="notice" data-stsync-warn="1"><strong>Hinweise des letzten Abgleichs</strong><ul style="margin:6px 0 0;padding-left:20px">{warnings.map(w => <li>{w}</li>)}</ul></div>}
    <Section id="log" title="Überschriebene Werte">{log.map(l => <div key={l.id} class="c"><strong>{(l.label || l.target) + " · " + l.field}</strong>{" "}<span class="muted">{fmtDateTime(l.at) + ", übernommen aus: " + (l.winner === "brain" ? "Brain" : "Website")}</span>
      <div class="pre muted" style="font-size:.9rem">{"Überschrieben: " + short(l.lost_value)}</div><div class="pre muted" style="font-size:.9rem">{"Gilt jetzt: " + short(l.won_value)}</div></div>)}</Section>
    <Section id="archive" title="Archiv">{[...figures.filter(f => f.archived_at).map(f => archived("st_figures", f, f.name)),
      ...relations.filter(r => r.archived_at && !r.archived_with).map(r => archived("st_relations", r, relationName(r, figures)))]}</Section>
  </Fold>;
}
