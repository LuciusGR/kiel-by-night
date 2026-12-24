// Kiel by Night · Bausteine der Oberfläche, die mehrere Bereiche nutzen: Seitenrahmen, Kopf, Felder, einklappbare Kacheln, Reiter, Entwürfe
import { createContext, render } from "preact";
import type { ComponentChildren, ComponentType, JSX, RefObject, TargetedEvent } from "preact";
import { useContext, useEffect, useErrorBoundary, useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import { reportError } from "./errlog.ts";
import { onCleanup, registerView, startBusy, subscribeTables } from "./core.ts";
import { ask, drafts, fmtDateTime, onHide, store, toast } from "./lib.ts";
import { motionOk as motionAllowed } from "./motion.ts";
import type { TableName } from "./types.ts";

// ---------- Bereiche ----------
const FailContext = createContext<(e: unknown) => void>(() => {});
function Page({ view: View }: { view: ComponentType }) {
  const [error, setError] = useState<unknown>(null);
  useErrorBoundary(e => { console.error(e); reportError("error", e); setError(e); });
  return <FailContext.Provider value={setError}><View />
    {error != null && <div class="notice bad">{"Bereich konnte nicht geladen werden: " + ((error as Error).message || String(error))}</div>}</FailContext.Provider>;
}
// Meldet eine Komponente als Bereich an. go() baut sie bei jedem Wechsel neu auf.
export function registerPage(name: string, view: ComponentType): void {
  registerView(name, main => { render(<Page view={view} />, main); onCleanup(() => render(null, main)); });
}
// Lädt die Daten eines Bereichs beim ersten Zeichnen: Ladebalken an, Fehler als Hinweis im Bereich. Liefert true, sobald geladen ist.
export function useLoad(load: () => Promise<unknown>): boolean {
  const [ready, setReady] = useState(false), fail = useContext(FailContext);
  useEffect(() => {
    const done = startBusy(); let gone = false;
    load().then(() => { if (!gone) setReady(true); }, e => { console.error(e); reportError("load", e); if (!gone) fail(e); }).finally(done);
    return () => { gone = true; done(); };
  }, []);
  return ready;
}
// Neu zeichnen, wenn sich ein Zustand außerhalb der Komponente geändert hat (S, ein Bogen in Bearbeitung …)
export function useRedraw(): () => void { const [, redraw] = useReducer((n: number) => n + 1, 0); return redraw as unknown as () => void; }
// Live-Änderungen anderer, solange die Komponente steht. onChange sieht immer den aktuellen Stand der Komponente.
export function useTables(name: string, tables: TableName[], onChange: () => unknown): void {
  const latest = useRef(onChange); latest.current = onChange;
  useEffect(() => subscribeTables(name, tables, () => latest.current()), []);
}

// ---------- „⋯“-Menü ----------
// Regel (DESIGN.md, „Neben- und Verwaltungsaktionen“): Selten gebrauchte Aktionen einer Ansicht oder Kachel liegen hinter „⋯“ oben rechts.
// Am Handy und am PC gleich: ein schwebendes, stark gerundetes Popover direkt am Knopf (wie das „+“-Menü der Claude-App), der Inhalt dahinter bleibt sichtbar.
// Zu per Esc, Tipp daneben oder Wahl einer Aktion. Auswahlfelder und Elemente mit data-keep-open lassen es offen.
const ICONS: Record<string, string> = {
  layout: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  palette: "M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.5-2.2-.5-1.2.2-2.3 1.5-2.3H17a4 4 0 0 0 4-4c0-5-4-9.5-9-9.5zM7.5 11.5h.01M10 7.5h.01M14.5 7.5h.01",
  download: "M12 4v11m0 0l-4-4m4 4l4-4M5 19h14",
  star: "M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0M19 8v6m-3-3h6",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10v6m-3-3h6",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z",
};
export const MoreIcon = ({ name }: { name: string }) => <svg class="more-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ICONS[name] || ICONS.list} /></svg>;
// Zeile im Popover: Symbol links, Text rechts. Der Text ist der einzige Inhalt für Screenreader.
export function MoreItem({ icon, children, ...rest }: { icon: string; children: ComponentChildren } & Omit<JSX.IntrinsicElements["button"], "icon">) {
  return <button class="more-item" type="button" {...rest}><MoreIcon name={icon} /><span>{children}</span></button>;
}
export const MoreSep = () => <hr class="more-sep" />;
export function MoreMenu({ label = "Weitere Aktionen", children, class: cls = "" }: { label?: string; title?: string; children: ComponentChildren; class?: string }) {
  const [open, setOpen] = useState(false), [leaving, setLeaving] = useState(false);
  const btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null), wrap = useRef<HTMLSpanElement>(null);
  const close = (focus = true) => {
    if (!open || leaving) return;
    const done = () => { setOpen(false); setLeaving(false); if (focus) btn.current?.focus(); };
    if (!motionAllowed()) { done(); return; }
    setLeaving(true); setTimeout(done, 170);
  };
  useEffect(() => {
    if (!open) return;
    pop.current?.querySelector<HTMLElement>("button, select, a, input")?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const items = [...pop.current!.querySelectorAll<HTMLElement>("button:not(:disabled), select, a, input")], i = items.indexOf(document.activeElement as HTMLElement);
      if (!items.length) return; e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus();
    };
    const outside = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) close(false); };
    document.addEventListener("keydown", key, true); document.addEventListener("pointerdown", outside);
    return () => { document.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", outside); };
  }, [open, leaving]);
  return <span class={"more-menu " + cls} ref={wrap}>
    <button ref={btn} class="btn more-btn" type="button" aria-haspopup="true" aria-expanded={open} aria-label={label} title={label} onClick={() => open ? close() : setOpen(true)}><span aria-hidden="true">⋯</span></button>
    {open && <>
      <div class="more-backdrop no-swipe" data-leaving={leaving ? "1" : undefined} onClick={() => close()} />
      <div class="more-pop no-swipe" role="group" aria-label={label} ref={pop} data-leaving={leaving ? "1" : undefined}
        onClick={e => { const t = (e.target as Element).closest("button, a"); if (t && !t.hasAttribute("data-keep-open")) close(); }}>
        <div class="more-body">{children}</div></div></>}
  </span>;
}

// ---------- Kopf, Felder, Knöpfe ----------
export function Head({ title, text, children }: { title: ComponentChildren; text?: ComponentChildren; children?: ComponentChildren }) {
  return <div class="head"><div><h2>{title}</h2>{text ? <p>{text}</p> : null}</div><div class="row">{children}</div></div>;
}
type DivProps = JSX.IntrinsicElements["div"];
// Beschriftetes Feld; id verbindet die Beschriftung mit der Eingabe darin
export function Field({ label, id, children, ...rest }: Omit<DivProps, "label" | "id"> & { label: ComponentChildren; id?: string }) {
  return <div class="field" {...rest}><label for={id}>{label}</label>{children}</div>;
}
// Platzhalter beim Laden: graue Zeilen oder Kacheln in der Form des späteren Inhalts, damit nichts springt. Für Screenreader nur „lädt“.
export function Skeleton({ rows = 3, tiles = false }: { rows?: number; tiles?: boolean }) {
  return <div class={"skel" + (tiles ? " skel-tiles" : "")} data-skeleton="1" role="status" aria-busy="true" aria-label="Wird geladen">
    {Array.from({ length: rows }, (_, i) => <div key={i} class="skel-item" aria-hidden="true"><span class="skel-bar skel-title" /><span class="skel-bar" /><span class="skel-bar skel-short" /></div>)}</div>;
}
export const Empty = ({ children }: { children: ComponentChildren }) => <div class="empty">{children}</div>;
export const StBadge = ({ children, ...rest }: JSX.IntrinsicElements["span"]) => <span class="badge st" {...rest}>{children}</span>;

// Gefährliche Aktion (Löschen, Verwerfen, Sperren ...): Der Knopf öffnet ein Bestätigungs-Popup (ask), erst „Ja, ..." führt aus.
export function ConfirmButton({ label, onYes }: { label: string; onYes: () => unknown }) {
  return <span class="confirm"><button class="btn small danger" type="button" onClick={async () => {
    if (await ask(label + "?", "Wirklich? Bitte bestätigen.", "Ja, " + label.toLowerCase())) await onYes();
  }}>{label}</button></span>;
}

// Umschalter aus mehreren Knöpfen, genau einer ist gedrückt
export function Toggle<K extends string>({ label, options, value, onPick, data, class: cls = "toggle", style }: { label: string; options: readonly (readonly [K, string])[]; value: K | null; onPick: (k: K) => void; data?: string; class?: string; style?: string }) {
  return <div class={cls} style={style} role="group" aria-label={label}>
    {options.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} {...(data ? { [data]: k } : {})} onClick={() => onPick(k)}>{l}</button>)}</div>;
}

// Seitlich scrollende Reiterleiste: aktiven Reiter ins Bild holen, Ränder mit weiteren Reitern per data-more-l/-r markieren (CSS blendet aus)
export function useScrollHints(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const t = ref.current; if (!t) return;
    const paint = () => { t.dataset.moreL = t.scrollLeft > 4 ? "1" : "0"; t.dataset.moreR = t.scrollLeft + t.clientWidth < t.scrollWidth - 4 ? "1" : "0"; };
    const center = () => { const a = t.querySelector<HTMLElement>('[aria-pressed="true"],[aria-current="true"],[aria-current="page"]'); if (a && t.scrollWidth > t.clientWidth) t.scrollLeft = Math.max(0, a.offsetLeft - 24); paint(); };
    center(); t.addEventListener("scroll", paint, { passive: true });
    const size = new ResizeObserver(paint); size.observe(t);
    return () => { t.removeEventListener("scroll", paint); size.disconnect(); };
  }, []);
}

// ---------- Einklappbare Kacheln und Panels ----------
// Klick auf die Überschrift klappt den Rest ein. Der Zustand liegt je Bereich und Überschrift in diesem Browser (kbn-fold).
const FOLD = "kbn-fold";
const foldState = (): Record<string, 0 | 1> => { try { const v = JSON.parse(store(FOLD) || "{}"); return v && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
type FoldProps = Omit<DivProps, "title"> & {
  title: ComponentChildren;
  name?: string;                          // Schlüssel und Name für Screenreader, wenn title kein reiner Text ist
  as?: "div" | "section" | "form"; level?: 2 | 3 | 4; headClass?: string; headStyle?: string;
  before?: ComponentChildren;             // steht über der Überschrift und bleibt eingeklappt sichtbar (Klasse fold-keep selbst setzen)
  closed?: boolean;                       // anfangs eingeklappt, solange nichts gespeichert ist (auch am PC)
  narrow?: boolean;                       // am schmalen Bildschirm eingeklappt, solange nichts gespeichert ist
  tile?: string;                          // Kennung einer Kachel der Übersicht, ersetzt die Überschrift im Schlüssel
};
// Weiches Auf- und Zuklappen: Höhe des Kastens (samt Innenabstand) läuft von alt nach neu, die Inhalte blenden ein.
// Beim Zuklappen steht für die Dauer ein Abbild der Inhalte (Geist) im Kasten, weil die echten Inhalte sofort verschwinden.
// Bei prefers-reduced-motion oder ohne Web Animations entfällt alles; der Zustand selbst ändert sich immer sofort.
const FOLD_MS = 220, FOLD_EASE = "cubic-bezier(.2,.7,.2,1)";
const boxNow = (el: HTMLElement) => { const c = getComputedStyle(el); return { height: c.height, paddingTop: c.paddingTop, paddingBottom: c.paddingBottom }; };
const foldKids = (el: HTMLElement) => [...el.children].filter((k): k is HTMLElement => k instanceof HTMLElement && !k.classList.contains("fold-keep") && !k.classList.contains("fold-ghost"));
const motionOk = (el: HTMLElement) => typeof el.animate === "function" && !matchMedia("(prefers-reduced-motion:reduce)").matches;
type FoldRun = { from: ReturnType<typeof boxNow>; ghost?: HTMLElement; anim?: Animation };
export function Fold({ title, name, as = "div", level = 3, headClass, headStyle, before, narrow, closed, tile, class: cls = "panel", children, ...rest }: FoldProps) {
  const label = (name ?? String(title)).trim(), H = `h${level}` as const, Tag = as as "div";
  const key = useMemo(() => ((location.hash.split("/")[0] || "#start").slice(1) || "start") + "|" + (tile || label.slice(0, 60)), []);
  const [folded, setFolded] = useState(() => { const st = foldState()[key]; return st === undefined ? !!closed || (!!narrow && matchMedia("(max-width:1000px)").matches) : !!st; });
  const box = useRef<HTMLElement>(null), run = useRef<FoldRun | null>(null);
  const settle = () => { const r = run.current; if (!r) return; r.anim?.cancel(); r.ghost?.remove(); const el = box.current; if (el) { el.style.overflow = ""; el.style.position = ""; } run.current = null; };
  useLayoutEffect(() => {
    const el = box.current, r = run.current; if (!el || !r || r.anim) return;
    const to = boxNow(el); if (to.height === r.from.height && to.paddingTop === r.from.paddingTop) return settle();
    const prevOverflow = el.style.overflow; el.style.overflow = "hidden";
    r.anim = el.animate([r.from, to], { duration: FOLD_MS, easing: FOLD_EASE });
    if (r.ghost) r.ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FOLD_MS * .7, easing: "ease-out", fill: "forwards" });
    else foldKids(el).forEach(k => k.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FOLD_MS, easing: "ease-out" }));
    const done = () => { if (run.current === r) { r.ghost?.remove(); el.style.overflow = prevOverflow; el.style.position = ""; run.current = null; } };
    r.anim.onfinish = done; r.anim.oncancel = done;
  }, [folded]);
  useEffect(() => settle, []);
  const prepare = () => {
    settle(); const el = box.current; if (!el || !motionOk(el)) return;
    const r: FoldRun = { from: boxNow(el) }; run.current = r;
    const kids = foldKids(el); if (folded || !kids.length) return;
    // zuklappen: Abbild der Inhalte an derselben Stelle
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    const er = el.getBoundingClientRect(), first = kids[0].getBoundingClientRect(), last = kids[kids.length - 1].getBoundingClientRect();
    const g = document.createElement("div"); g.className = "fold-keep fold-ghost"; g.setAttribute("aria-hidden", "true"); g.inert = true;
    Object.assign(g.style, { position: "absolute", pointerEvents: "none", top: first.top - er.top - el.clientTop + "px", left: first.left - er.left - el.clientLeft + "px", width: first.width + "px", height: last.bottom - first.top + "px", overflow: "hidden" });
    kids.forEach(k => { const c = k.cloneNode(true) as HTMLElement; c.removeAttribute("id"); g.append(c); });
    el.append(g); r.ghost = g;
  };
  const flip = (ev: MouseEvent) => {
    const t = ev.target as Element;
    if (t.closest("a,input,select,textarea,label") || (t.closest("button") && !t.closest(".fold-btn"))) return; // Knöpfe und Links in der Überschrift behalten ihre Wirkung
    prepare();
    const o = foldState(); if (!folded) o[key] = 1; else if (narrow) o[key] = 0; else delete o[key];
    store(FOLD, JSON.stringify(o)); setFolded(!folded);
  };
  return <Tag {...rest} ref={box as never} class={cls + (folded ? " folded" : "")} data-tile={tile} data-fold-default={narrow ? "narrow" : undefined} data-folded={folded ? "1" : "0"}>
    {before}
    <H class={(headClass ? headClass + " " : "") + "fold-keep fold-head"} style={headStyle} onClick={flip}>{title}
      <button type="button" class="fold-btn" aria-expanded={!folded} aria-label={(folded ? "Ausklappen: " : "Einklappen: ") + label} /></H>
    {children}
  </Tag>;
}

// ---------- Entwürfe ----------
// Ungespeicherter Text aus Editoren bleibt in diesem Browser liegen, bis er gespeichert oder verworfen wird (drafts in lib.ts).
// original: Werte beim Öffnen. Liefert die aktuellen Werte, set(name, wert), clear() für Speichern und Abbrechen sowie den Hinweis „wiederhergestellt“.
export function useDraft<F extends Record<string, string>>(key: string, original: F) {
  const base = useRef(original).current, names = Object.keys(base) as (keyof F & string)[];
  const dirty = (v: F) => names.some(n => v[n] !== base[n]);
  const start = useMemo(() => {
    const saved = drafts.get(key), values = { ...base };
    if (saved) for (const n of names) if (typeof saved[n] === "string") values[n] = saved[n] as F[typeof n];
    if (saved && !dirty(values)) drafts.clear(key);
    return { values, restored: dirty(values) ? saved?._ts : undefined };
  }, []);
  const [values, setValues] = useState(start.values), [restored, setRestored] = useState(start.restored);
  const now = useRef(values), done = useRef(false);
  const apply = (next: F) => { now.current = next; setValues(next); if (!done.current) { if (dirty(next)) drafts.set(key, next); else drafts.clear(key); } };
  useEffect(() => () => { if (!done.current && dirty(now.current)) toast("Dein Text ist als Entwurf gesichert. Er steht wieder da, sobald du die Bearbeitung erneut öffnest."); }, []);
  return {
    values,
    set: (name: keyof F & string, value: string) => apply({ ...now.current, [name]: value }),
    // Eigenschaften für <input> und <textarea>
    bind: (name: keyof F & string) => ({ value: values[name], onInput: (ev: TargetedEvent<HTMLInputElement | HTMLTextAreaElement>) => apply({ ...now.current, [name]: ev.currentTarget.value }) }),
    clear: () => { done.current = true; drafts.clear(key); },
    notice: restored === undefined ? null : <div class="notice draft-notice" role="status">{"Ungespeicherter Entwurf vom " + fmtDateTime(restored) + " wiederhergestellt. "}
      <button class="btn small" type="button" onClick={() => { apply({ ...base }); setRestored(undefined); }}>Entwurf verwerfen</button></div>,
  };
}

// Felder eines Formulars ohne Entwurf: Werte, dirty (etwas gegenüber dem Start geändert), set({ name: wert }) und Eigenschaften für <input>, <textarea> und <select>
export function useFields<F extends Record<string, string>>(initial: F) {
  const [values, setValues] = useState(initial), base = useRef(initial).current;
  const set = (patch: Partial<F>) => setValues(v => ({ ...v, ...patch }));
  return {
    values, set, dirty: (Object.keys(base) as (keyof F)[]).some(k => values[k] !== base[k]),
    bind: (name: keyof F & string) => ({ value: values[name], onInput: (ev: TargetedEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set({ [name]: ev.currentTarget.value } as Partial<F>) }),
  };
}

// ---------- Automatisch speichern ----------
// save() merkt eine Änderung vor und schreibt sie nach delay ms; flush() schreibt sofort. Beim Verlassen des Bereichs, beim Schließen des Tabs
// und beim Wechsel der App wird sofort geschrieben. write liefert false, wenn nicht gespeichert wurde: Die Änderung bleibt dann vorgemerkt.
// Es läuft immer nur ein Schreibvorgang; ein zweiter wartet auf den ersten.
export function useAutosave(delay: number, write: () => Promise<boolean>) {
  const [state, setState] = useState("");
  const a = useRef({ pending: false, timer: 0, running: null as Promise<void> | null, write }).current; a.write = write;
  const flush = async (): Promise<boolean> => {
    clearTimeout(a.timer);
    while (a.running) await a.running;
    if (!a.pending) return true;
    a.pending = false; setState("Speichert …");
    let ok = false;
    a.running = a.write().then(r => { ok = r; }, e => { console.error(e); }).then(() => { a.running = null; });
    await a.running;
    if (!ok) { a.pending = true; setState("Nicht gespeichert"); } else if (!a.pending) setState("Gespeichert");
    return ok;
  };
  const save = () => { a.pending = true; setState("Ungespeichert …"); clearTimeout(a.timer); a.timer = window.setTimeout(flush, delay); };
  // Vorgemerktes nicht mehr schreiben (Verwerfen, Löschen). Liefert, ob etwas offen war.
  const drop = () => { const was = a.pending; a.pending = false; clearTimeout(a.timer); return was; };
  useLayoutEffect(() => {
    const now = () => { if (a.pending) flush(); };
    const unload = (ev: BeforeUnloadEvent) => { if (a.pending) { flush(); ev.preventDefault(); } };
    const off = onHide(now); window.addEventListener("beforeunload", unload);
    return () => { off(); window.removeEventListener("beforeunload", unload); now(); };
  }, []);
  return { state, save, flush, drop };
}
