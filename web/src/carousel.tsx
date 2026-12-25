// Kiel by Night · Karussell: eine Karte je Eintrag, die mittlere ist groß, die Nachbarn schauen am Rand hervor.
// Eigene Wischphysik statt Browser-Scrolling: Ziehen folgt dem Finger, nach dem Loslassen läuft das Karussell aus der Wischgeschwindigkeit
// mit Schwung weiter (ein kräftiger Wisch dreht mehrere Karten) und rastet auf einer Karte ein. Ein Tipp während des Drehens hält nur an.
// Der Browser-Schwung des Scrollens ist je nach Gerät verschieden; deshalb rechnen wir selbst.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { motionOk } from "./motion.ts";

const GAP = 14, FOLLOW = .35, clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export interface CarouselProps {
  count: number;
  index: number;                            // aktive Karte (0 = ganz links)
  onIndex: (i: number) => void;             // eine andere Karte ist eingerastet
  onOpen: (i: number) => void;              // Tipp auf die aktive Karte
  card: (i: number) => ComponentChildren;   // Inhalt der Karte i
  label: string;                            // Name für Screenreader
}
export function Carousel({ count, index, onIndex, onOpen, card, label }: CarouselProps) {
  const box = useRef<HTMLDivElement>(null);
  const st = useRef({ pos: index, anim: null as { id: number } | null, step: 300, shown: index, swallow: false, lastMoved: 0 }).current;
  const cb = useRef({ onIndex, onOpen, count }); cb.current = { onIndex, onOpen, count };
  const cards = () => [...(box.current?.children || [])] as HTMLElement[];

  // Karten an ihren Platz setzen: Abstand zur Mitte bestimmt Lage, Größe und Deckkraft
  const render = () => {
    const el = box.current; if (!el) return;
    st.step = Math.min(el.clientWidth * .78, 440) + GAP;
    const near = clamp(Math.round(st.pos), 0, cb.current.count - 1);
    cards().forEach((c, i) => {
      const d = i - st.pos, ad = Math.abs(d);
      if (ad > 2.6) { c.style.display = "none"; c.removeAttribute("data-on"); return; }
      c.style.display = ""; c.style.transform = `translate3d(${d * st.step}px,0,0) scale(${1 - Math.min(ad, 1) * .07})`;
      c.style.opacity = String(1 - Math.min(ad, 1) * .45); c.style.zIndex = String(100 - Math.round(ad * 10));
      if (i === near) c.setAttribute("data-on", "1"); else c.removeAttribute("data-on");
      c.setAttribute("aria-hidden", i === near ? "false" : "true"); c.querySelectorAll("button").forEach(b => { b.tabIndex = i === near ? 0 : -1; });
    });
    if (near !== st.shown) { st.shown = near; cb.current.onIndex(near); }
  };
  const stop = () => { if (st.anim) { cancelAnimationFrame(st.anim.id); st.anim = null; } };
  const animateTo = (target: number) => {
    stop(); target = clamp(Math.round(target), 0, cb.current.count - 1);
    const from = st.pos, dist = target - from;
    if (!motionOk() || Math.abs(dist) < 1e-3) { st.pos = target; render(); return; }
    const dur = clamp(320 + Math.sqrt(Math.abs(dist)) * 260, 320, 1500), t0 = performance.now(), a = st.anim = { id: 0 };
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      st.pos = from + dist * (1 - Math.pow(1 - t, 3)); render();
      if (t < 1) a.id = requestAnimationFrame(tick); else { st.anim = null; st.pos = target; render(); }
    };
    a.id = requestAnimationFrame(tick);
  };
  // Von außen gewählt (Knöpfe, Zeitleiste, Auswahl): hinfahren. Aus der Mitte des Karussells selbst kommt der Index schon an.
  useEffect(() => { if (index !== st.shown) { st.shown = index; animateTo(index); } }, [index]);
  useLayoutEffect(() => { st.pos = clamp(index, 0, Math.max(0, count - 1)); st.shown = Math.round(st.pos); render(); }, [count]);
  useEffect(() => { addEventListener("resize", render); return () => { removeEventListener("resize", render); stop(); }; }, []);

  // Zeigerereignisse: Ziehen nur bei überwiegend waagerechter Bewegung, damit senkrechtes Scrollen der Seite frei bleibt
  const drag = useRef<{ id: number; x: number; y: number; p0: number; pts: [number, number][]; on: boolean } | null>(null);
  const down = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    st.swallow = !!st.anim; stop();
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, p0: st.pos, pts: [[performance.now(), e.clientX]], on: false };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current; if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.on) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return;
      d.on = true; box.current?.classList.add("drag"); try { box.current?.setPointerCapture(e.pointerId); } catch (_) {}
    }
    const now = performance.now(); d.pts.push([now, e.clientX]); while (d.pts.length > 2 && now - d.pts[0][0] > 100) d.pts.shift();
    const last = cb.current.count - 1; let p = d.p0 - dx / st.step;
    if (p < 0) p *= .35; if (p > last) p = last + (p - last) * .35;       // am Rand zäh nachgeben
    st.pos = p; render();
  };
  const end = (e: PointerEvent) => {
    const d = drag.current; if (!d || e.pointerId !== d.id) return;
    drag.current = null; box.current?.classList.remove("drag");
    if (!d.on) { if (st.swallow) animateTo(Math.round(st.pos)); return; }      // Tipp zum Anhalten: auf der nächsten Karte einrasten
    st.lastMoved = performance.now();
    const a = d.pts[0], b = d.pts[d.pts.length - 1], dt = Math.max(16, b[0] - a[0]);
    let v = -(b[1] - a[1]) / dt * 1000 / st.step;                               // Karten je Sekunde
    if (performance.now() - b[0] > 80) v = 0;                                   // Finger stand vor dem Loslassen
    v = clamp(v, -14, 14); animateTo(st.pos + v * FOLLOW);
  };
  const click = (e: MouseEvent) => {
    if (st.swallow || performance.now() - st.lastMoved < 120) { st.swallow = false; e.stopPropagation(); e.preventDefault(); return; }
    const c = (e.target as Element).closest<HTMLElement>("[data-card]"); if (!c) return;
    const i = Number(c.dataset.card);
    if (i !== st.shown) animateTo(i); else cb.current.onOpen(i);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); animateTo(st.shown - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); animateTo(st.shown + 1); }
  };
  return <div class="car no-swipe" ref={box} role="region" aria-roledescription="Karussell" aria-label={label} data-carousel="1" tabIndex={0}
    onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onClickCapture={click} onKeyDown={key}>
    {Array.from({ length: count }, (_, i) => <article key={i} class="car-card" data-card={i} aria-label={(i + 1) + " von " + count}>{card(i)}</article>)}
  </div>;
}
