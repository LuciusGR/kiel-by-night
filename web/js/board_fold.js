// Kiel by Night · Board-Ansicht (Standard seit 1.80.0): Kacheln und Panels per Klick auf die Überschrift einklappen (seit 1.72.0)
// Wirkt nur mit html[data-board="1"]. Erfasst jede Kachel (.tile) und jedes Panel (.panel) in <main>, dessen Überschrift (h2 bis h4)
// unter den ersten drei Kindern steht. Der Zustand liegt je Bereich und Überschrift in diesem Browser (kbn-fold).
const KEY = "kbn-fold";
const on = () => document.documentElement.dataset.board === "1";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (_) { return {}; } };
const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) { /* privater Modus: Zustand gilt nur bis zum Neuladen */ } };

export function foldKey(area, el, title) { return area + "|" + (el.dataset.tile || title.slice(0, 60)); }

export function enhanceFold(el) {
  const head = [...el.children].slice(0, 3).find(k => /^H[2-4]$/.test(k.tagName));
  if (!head || head.querySelector(":scope > .fold-btn")) return false;
  if (head._foldBtn) { head.append(head._foldBtn); return false; } // Überschrift wurde neu befüllt: Knopf zurück, Klick-Handler hängt schon
  const title = head.textContent.trim(); if (!title) return false;
  for (const k of el.children) { k.classList.add("fold-keep"); if (k === head) break; }
  head.classList.add("fold-head");
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "fold-btn";
  head.append(btn); head._foldBtn = btn;
  const area = (location.hash.split("/")[0] || "#start").slice(1) || "start", key = foldKey(area, el, title);
  const set = (folded, persist) => {
    el.classList.toggle("folded", folded); el.dataset.folded = folded ? "1" : "0";
    btn.setAttribute("aria-expanded", String(!folded)); btn.setAttribute("aria-label", (folded ? "Ausklappen: " : "Einklappen: ") + title);
    if (persist) { const o = load(); if (folded) o[key] = 1; else if (el.dataset.foldDefault) o[key] = 0; else delete o[key]; save(o); }
  };
  // Standard am schmalen Bildschirm (data-fold-default="narrow"): eingeklappt, solange nichts gespeichert ist
  const st = load()[key], dflt = el.dataset.foldDefault === "narrow" && typeof matchMedia === "function" && matchMedia("(max-width:1000px)").matches;
  set(st === undefined ? dflt : !!st, false);
  head.addEventListener("click", e => {
    if (e.target.closest("a,input,select,textarea,label") || (e.target.closest("button") && !e.target.closest(".fold-btn"))) return; // Knöpfe und Links in der Überschrift behalten ihre Wirkung
    set(!el.classList.contains("folded"), true);
  });
  return true;
}

// Reiterleisten (.st-tabs) am Handy: aktiven Reiter ins Bild holen, Ränder mit weiteren Reitern per data-more-l/-r markieren (CSS blendet aus)
function tabHints(main) {
  main.querySelectorAll(".st-tabs, .sheet-nav").forEach(t => {
    const paint = () => { t.dataset.moreL = t.scrollLeft > 4 ? "1" : "0"; t.dataset.moreR = t.scrollLeft + t.clientWidth < t.scrollWidth - 4 ? "1" : "0"; };
    if (!t._hint) { t._hint = true; t.addEventListener("scroll", paint, { passive: true }); const a = t.querySelector('[aria-pressed="true"],[aria-current="true"],[aria-current="page"]'); if (a && t.scrollWidth > t.clientWidth) t.scrollLeft = Math.max(0, a.offsetLeft - 24); }
    paint();
  });
}

function scan() {
  if (!on()) return;
  const mainEl = document.getElementById("main"); if (mainEl) tabHints(mainEl);
  const main = document.getElementById("main"); if (!main) return;
  main.querySelectorAll(".tile, .panel").forEach(el => { if (el.closest("dialog") || (el.classList.contains("panel") && el.closest(".tile"))) return; enhanceFold(el); });
}

export function mountFold() {
  const main = document.getElementById("main"); if (!main || typeof MutationObserver === "undefined") return;
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; scan(); }); }).observe(main, { childList: true, subtree: true });
  scan();
}
