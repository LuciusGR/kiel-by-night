// Kiel by Night · Meldungen (Toast) und Dialoge. Sie liegen außerhalb der Bereiche direkt in <body> und überleben deshalb einen Bereichswechsel.
import { render } from "preact";
import type { ComponentChildren, JSX } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { motionOk } from "./motion.ts";

function hostElement(): HTMLElement {
  const host = document.createElement("div"); host.style.display = "contents";
  document.body.append(host); return host;
}

// ---------- Toast ----------
export interface ToastAction { label: string; run: () => unknown }
interface ToastItem { id: number; msg: string; bad: boolean; action?: ToastAction }
let toasts: ToastItem[] = [], toastHost: HTMLElement | null = null, toastId = 0;
function paintToasts(next: ToastItem[]) {
  toasts = next; toastHost ??= hostElement();
  render(<>{toasts.map(t => (
    <div key={t.id} class={"toast" + (t.bad ? " bad" : "") + (t.action ? " has-action" : "")} role="status">{t.msg}
      {t.action && <button class="toast-btn" type="button" onClick={() => { dropToast(t.id); t.action?.run(); }}>{t.action.label}</button>}
    </div>))}</>, toastHost);
}
const dropToast = (id: number) => paintToasts(toasts.filter(t => t.id !== id));
// action = { label, run }: Knopf in der Meldung (z. B. "Rückgängig"), die Meldung bleibt dann 8 Sekunden stehen
export function toast(msg: string, bad = false, action?: ToastAction): void {
  const id = ++toastId;
  paintToasts([...toasts, { id, msg, bad, action }]);
  setTimeout(() => dropToast(id), action ? 8000 : bad ? Math.max(5200, msg.length * 80) : 2600);
}

// ---------- Dialog ----------
type DialogProps = Omit<JSX.IntrinsicElements["dialog"], "ref" | "children">;
function Modal({ onCancel, children, ...rest }: DialogProps & { onCancel: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { ref.current?.showModal(); }, []);
  return <dialog {...rest} ref={ref} onCancel={ev => { ev.preventDefault(); onCancel(); }}>{children}</dialog>;
}
// Öffnet einen Dialog und liefert den Wert, mit dem er geschlossen wird. cancelled gilt bei Escape.
export function openDialog<T>(cancelled: T, content: (done: (value: T) => void) => ComponentChildren, props: DialogProps = {}): Promise<T> {
  return new Promise(resolve => {
    const host = hostElement();
    const finish = () => { host.querySelector("dialog")?.close(); render(null, host); host.remove(); };
    const done = (value: T) => {   // Ergebnis sofort, der Dialog blendet noch kurz aus
      const dlg = host.querySelector("dialog");
      if (dlg && motionOk()) { dlg.style.pointerEvents = "none"; dlg.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(8px) scale(.98)" }], { duration: 150, easing: "ease-in", fill: "forwards" }).onfinish = finish; } else finish();
      resolve(value);
    };
    render(<Modal {...props} onCancel={() => done(cancelled)}>{content(done)}</Modal>, host);
  });
}
// Rückfrage als Dialog. Liefert true bei Bestätigung.
export const ask = (title: string, text: string, yes: string, no = "Abbrechen"): Promise<boolean> => openDialog(false, done => (
  <div class="stack"><h3>{title}</h3><p>{text}</p>
    <div class="row">
      <button class="btn danger" type="button" onClick={() => done(true)}>{yes}</button>
      <button class="btn" type="button" onClick={() => done(false)}>{no}</button>
    </div>
  </div>), { "data-ask": "1" } as DialogProps);
