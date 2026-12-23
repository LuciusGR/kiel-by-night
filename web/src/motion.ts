// Kiel by Night · Bewegung für Aufklapper (details/summary), in jedem Browser gleich (Chrome, Safari, Firefox).
// Ein Klick auf die Überschrift wird abgefangen: Der Aufklapper öffnet sofort (open und toggle-Ereignis wie sonst), die Höhe fährt von alt nach neu.
// Beim Schließen läuft zuerst die Bewegung, dann erst wird open entfernt. Ohne prefers-reduced-motion:no-preference oder ohne Web Animations tut dieser Baustein nichts.
const MS = 220, EASE = "cubic-bezier(.2,.7,.2,1)";
export const motionOk = (): boolean => typeof Element.prototype.animate === "function" && !matchMedia("(prefers-reduced-motion:reduce)").matches;
const running = new WeakMap<HTMLDetailsElement, Animation>();
const enders = new WeakMap<HTMLDetailsElement, () => void>();   // beendet die laufende Bewegung sofort und räumt auf (finish() meldet sich erst später)
const heights = (d: HTMLElement) => { const c = getComputedStyle(d); return { height: c.height, paddingTop: c.paddingTop, paddingBottom: c.paddingBottom }; };

export function toggleDetails(d: HTMLDetailsElement): void {
  enders.get(d)?.();   // 1.107.1: vorher finish(): Das Ereignis kam erst nach dem Merken von overflow, danach blieb overflow:hidden dauerhaft stehen
  const sum = d.querySelector(":scope > summary") as HTMLElement | null;
  const popover = d.matches(".export-menu,.map-more");
  if (!sum || !motionOk()) { d.open = !d.open; return; }
  const opening = !d.open, prev = d.style.overflow;
  let anim: Animation, kidAnims: Animation[] = [];
  if (popover) {
    // Menüs: Inhalt blendet ein beziehungsweise aus, die Höhe bleibt
    const kids = [...d.children].filter(k => k !== sum) as HTMLElement[];
    if (opening) { d.open = true; kids.forEach(k => k.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], { duration: MS * .8, easing: "ease-out" })); return; }
    anim = d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MS * .7, easing: "ease-out" });
  } else {
    const from = heights(d);
    if (opening) {
      d.open = true; const to = heights(d);
      d.style.overflow = "hidden"; anim = d.animate([from, to], { duration: MS, easing: EASE });
      [...d.children].filter(k => k !== sum).forEach(k => (k as HTMLElement).animate([{ opacity: 0 }, { opacity: 1 }], { duration: MS, easing: "ease-out" }));
    } else {
      const c = getComputedStyle(d), box = c.boxSizing === "border-box";
      const closed = sum.offsetHeight + (box ? parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) + parseFloat(c.borderTopWidth) + parseFloat(c.borderBottomWidth) : 0);
      d.style.overflow = "hidden"; anim = d.animate([from, { ...from, height: closed + "px" }], { duration: MS, easing: EASE });
      kidAnims = [...d.children].filter(k => k !== sum).map(k => (k as HTMLElement).animate([{ opacity: 1 }, { opacity: 0 }], { duration: MS * .8, easing: "ease-in", fill: "forwards" }));
    }
  }
  running.set(d, anim);
  const done = () => { if (running.get(d) !== anim) return; running.delete(d); d.style.overflow = prev; if (!opening) d.open = false; kidAnims.forEach(a => a.cancel()); };   // sonst bleibt der Inhalt mit opacity 0 hängen und bleibt beim nächsten Öffnen unsichtbar
  anim.onfinish = done; anim.oncancel = done; enders.set(d, () => { if (running.get(d) === anim) { done(); anim.cancel(); } });
}

export function mountDetailsMotion(): void {
  document.addEventListener("click", ev => {
    if (ev.defaultPrevented || !motionOk()) return;
    const sum = (ev.target as Element).closest("summary"); const d = sum?.parentElement;
    if (!sum || !(d instanceof HTMLDetailsElement) || d.firstElementChild !== sum) return;
    if ((ev.target as Element).closest("a,input,select,textarea,button,label")) return;
    ev.preventDefault(); toggleDetails(d);
  });
}
