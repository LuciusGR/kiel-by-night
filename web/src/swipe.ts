// Kiel by Night · Wischen am Handy: nach links zum nächsten Reiter, nach rechts zum vorigen.
// Das Wischen klickt den Nachbar-Reiter an, wirkt also genau wie ein Antippen. Am ersten und letzten Reiter passiert nichts.
// Kein Wechsel, wenn die Geste in einem Feld, auf einer Karte (dort verschiebt Wischen die Karte), in der Reiterleiste
// oder in einem seitlich scrollbaren Bereich beginnt, wenn Text markiert ist oder ein Dialog offen steht.
const MIN_X = 70;     // Mindestweg in Pixeln
const MAX_MS = 700;   // schneller Wisch, kein langsames Ziehen
const EDGE = 24;      // Bildschirmrand gehört den Gesten des Browsers (Zurück)

function blocked(target: EventTarget | null) {
  for (let e = target as Element | null; e && e !== document.body && e.nodeType === 1; e = e.parentElement) {
    if (e.matches("input, textarea, select, [contenteditable], .map-canvas, nav.tabs, dialog, .who-items, .more-sheet, .no-swipe")) return true;
    const st = getComputedStyle(e);
    if ((st.overflowX === "auto" || st.overflowX === "scroll") && e.scrollWidth > e.clientWidth + 1) return true;
  }
  return false;
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const FOLLOW = 0.55;  // Der Inhalt folgt dem Finger mit Widerstand
const COMMIT = 70;    // ab diesem Weg rastet der Wechsel ein

export function mountSwipe(nav: HTMLElement): void {
  let s: { x: number; y: number; t: number; drag: boolean } | null = null, busy = false;
  const mainEl = () => document.getElementById("main");
  const target = (dir: number) => {
    const btns = [...nav.querySelectorAll<HTMLElement>("button:not(.nav-mehr)")], i = btns.findIndex(b => b.getAttribute("aria-current") === "page");
    return i < 0 ? null : btns[i + dir] || null;
  };
  const clear = (main: HTMLElement | null) => { if (!main) return; main.style.transition = ""; main.style.transform = ""; main.style.opacity = ""; main.classList.remove("swiping"); };
  // Ausblenden in Wischrichtung, Bereich wechseln, von der Gegenseite einrasten. Mit „Bewegung reduzieren“ wird nur gewechselt.
  const step = (dir: number) => {
    const next = target(dir), main = mainEl();
    if (!next || !main) { if (main) { main.style.transition = "transform .18s ease-out"; main.style.transform = ""; setTimeout(() => clear(main), 200); } return; }
    if (reduced() || busy) { next.click(); clear(main); return; }
    busy = true;
    main.classList.add("swiping");
    main.style.transition = "transform .16s ease-in, opacity .16s ease-in";
    main.style.transform = "translateX(" + (dir > 0 ? "-" : "") + "40%)"; main.style.opacity = "0";
    setTimeout(() => {
      next.click();
      main.style.transition = "none"; main.style.transform = "translateX(" + (dir > 0 ? "" : "-") + "40%)"; main.style.opacity = "0";
      void main.offsetWidth;
      main.style.transition = "transform .2s ease-out, opacity .2s ease-out"; main.style.transform = "translateX(0)"; main.style.opacity = "1";
      setTimeout(() => { clear(main); busy = false; window.dispatchEvent(new Event("resize")); }, 230); // Karte (Cytoscape) misst nach dem Einrasten neu
    }, 170);
  };
  window.addEventListener("touchstart", ev => {
    s = null;
    if (busy || ev.touches.length !== 1) return;
    const t = ev.touches[0];
    if (t.clientX < EDGE || t.clientX > innerWidth - EDGE) return;
    if (blocked(ev.target)) return;
    s = { x: t.clientX, y: t.clientY, t: Date.now(), drag: false };
  }, { passive: true });
  window.addEventListener("touchmove", ev => {
    if (ev.touches.length !== 1) { if (s && s.drag) clear(mainEl()); s = null; return; }
    if (!s || reduced()) return;
    const t = ev.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (!s.drag) { if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) { s = null; return; } if (Math.abs(dx) < 12 || Math.abs(dx) < 1.5 * Math.abs(dy)) return; s.drag = true; }
    const main = mainEl(); if (!main) return;
    const dir = dx < 0 ? 1 : -1, has = !!target(dir);
    main.classList.add("swiping"); main.style.transition = "none";
    main.style.transform = "translateX(" + Math.round(dx * (has ? FOLLOW : 0.2)) + "px)"; main.style.opacity = String(Math.max(0.35, 1 - Math.abs(dx) / 500));
  }, { passive: true });
  window.addEventListener("touchcancel", () => { if (s && s.drag) { const m = mainEl(); if (m) clear(m); } s = null; }, { passive: true });
  window.addEventListener("touchend", ev => {
    if (!s) return;
    const t = ev.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y, dt = Date.now() - s.t, was = s;
    s = null;
    const main = mainEl();
    const quick = dt <= MAX_MS && Math.abs(dx) >= MIN_X && Math.abs(dx) >= 2 * Math.abs(dy);
    const slow = was.drag && Math.abs(dx) >= COMMIT * 1.6 && Math.abs(dx) >= 2 * Math.abs(dy); // langsames Ziehen: weiter, dann rastet es auch ein
    const dlg = document.querySelector("dialog[open]"), sel = window.getSelection && window.getSelection();
    if (!(quick || slow) || dlg || (sel && !sel.isCollapsed)) { if (main && was.drag) { main.style.transition = "transform .18s ease-out, opacity .18s ease-out"; main.style.transform = ""; main.style.opacity = ""; setTimeout(() => clear(main), 200); } return; }
    step(dx < 0 ? 1 : -1);
  }, { passive: true });
}
