// Kiel by Night · Schwebende Würfel: ein runder Knopf unten rechts auf jeder Seite öffnet das Würfelfeld des eigenen Charakters (ST: eines gewählten) als Popover über dem Inhalt.
// So wird gewürfelt, ohne die Seite zu verlassen (z. B. mitten in der Session). Rouse und Willenskraft-Neuwurf schreiben in den Bogen wie im Bogen selbst.
// Auf einem geöffneten Bogen fehlt der Knopf: Dort gibt es den Würfelbereich schon, und zwei Fassungen desselben Bogens würden sich beim Speichern in die Quere kommen.
import { useEffect, useRef, useState } from "preact/hooks";
import { S, charOf, sb } from "../core.ts";
import type { Character } from "../core.ts";
import type { Json } from "../db.types.ts";
import { errMsg, toast } from "../lib.ts";
import { motionOk } from "../motion.ts";
import { normSheet } from "../sheet.ts";
import { addHistory, sheetDiff } from "../sheet_history.ts";
import type { Sheet } from "../types.ts";
import { useAutosave } from "../ui.tsx";
import { DicePanel } from "./dicepanel.tsx";
import { useQuickActions } from "./quickbar.tsx";

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
type Doc = { c: Character; sheet: Sheet; base: Sheet; stamp: string };

// Spieler: der eigene Charakter. ST: der gewählte (Standard: der erste freigegebene). Auf einem geöffneten Bogen fehlt der Knopf.
let stPick = "";
export const floatChar = (): Character | null => {
  if (!S.user) return null;
  const c = S.isST ? S.chars.find(x => x.id === stPick) || S.chars[0] || null : charOf(S.user.id);
  return c && !(S.view === "chars" && (S.isST ? S.arg?.id : S.arg?.id === c.id)) ? c : null;
};

export function DiceFloat() {
  const c = floatChar(), [open, setOpen] = useState(false), [leaving, setLeaving] = useState(false), [, setPick] = useState("");
  const btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null);
  const close = (focus = true) => {
    if (!open || leaving) return;
    const done = () => { setOpen(false); setLeaving(false); if (focus) btn.current?.focus(); };
    if (!motionOk()) { done(); return; }
    setLeaving(true); setTimeout(done, 170);
  };
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key);
  }, [open, leaving]);
  if (!c) return null;
  return <div class="dice-float no-print no-swipe" data-dice-float="1">
    {open && <div class="dice-float-pop" role="dialog" aria-label="Würfeln" ref={pop} data-leaving={leaving ? "1" : undefined}>
      <div class="dice-float-head"><strong>Würfeln</strong>{S.isST && <select aria-label="Würfeln für Charakter" value={c.id} onChange={e => { stPick = e.currentTarget.value; setPick(stPick); }}>{S.chars.map(x => <option key={x.id} value={x.id}>{x.name || "Charakter"}</option>)}</select>}<button class="dice-x" type="button" aria-label="Würfelfeld schließen" title="Schließen" onClick={() => close()}>✕</button></div>
      <FloatBody key={c.id} c={c} /></div>}
    <button ref={btn} class="dice-fab" type="button" aria-haspopup="dialog" aria-expanded={open} aria-label="Würfelfeld öffnen" title="Würfeln, ohne die Seite zu verlassen" onClick={() => open ? close() : setOpen(true)}>
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5 21 8v8l-9 5.5L3 16V8z" /><path d="M12 2.5V12M3 8l9 4 9-4M12 12v9.5" /></svg></button></div>;
}

// Lädt den frischen Bogen (mit Stand für den Schutz vor gleichzeitigem Bearbeiten) und speichert Änderungen wie der Bogen selbst
function FloatBody({ c }: { c: Character }) {
  const [, setN] = useState(0), [error, setError] = useState(""), m = useRef<Doc | null>(null);
  const redraw = () => setN(n => n + 1);
  useEffect(() => {
    let live = true;
    sb.from("characters").select("*").eq("id", c.id).maybeSingle().then(r => {
      if (!live) return;
      if (r.error || !r.data) { setError(r.error ? errMsg(r.error) : "Der Bogen wurde nicht gefunden."); return; }
      const sheet = normSheet(r.data.sheet); m.current = { c: r.data, sheet, base: clone(sheet), stamp: r.data.updated_at }; redraw();
    });
    return () => { live = false; };
  }, []);
  const auto = useAutosave(500, async () => {
    const d = m.current; if (!d) return true;
    const before = d.sheet.history, changes = sheetDiff(d.base, d.sheet); if (changes.length) d.sheet.history = addHistory(before, changes, S.user.id);
    const sent = clone(d.sheet);
    const { data: rows, error } = await sb.from("characters").update({ sheet: sent as unknown as Json }).eq("id", c.id).eq("updated_at", d.stamp).select("updated_at");
    if (error || !rows.length) { d.sheet.history = before; toast(error ? errMsg(error) : "Der Bogen wurde inzwischen woanders geändert. Würfelfeld bitte neu öffnen.", true); return false; }
    d.stamp = rows[0].updated_at; d.base = sent;
    const local = S.chars.find(x => x.id === c.id); if (local) Object.assign(local, { sheet: clone(sent) });
    return true;
  });
  const quick = useQuickActions((m.current?.sheet || ({} as Sheet)), () => { redraw(); auto.save(); });
  if (error) return <div class="notice bad">{error}</div>;
  if (!m.current) return <p class="muted">Lädt …</p>;
  return <DicePanel s={m.current.sheet} c={m.current.c} actions={quick.dice} floating />;
}
