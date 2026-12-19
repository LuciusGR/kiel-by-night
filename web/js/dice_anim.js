// Kiel by Night · Würfelanimation: Vollbild-Overlay, Würfel rollen mit einfacher Physik (Wurf, Reibung, Wandabprall,
// Stöße) und bleiben mit der Seite oben liegen, die der tatsächliche Wurf zeigt. Zahlen gibt es nicht, nur Symbole:
// schwarze normale Würfel (Fehlschlag leer, Erfolg Ankh, Zehn Ankh im goldenen Ring), rote Hunger-Würfel
// (Eins = Bestie, Erfolg Ankh, Zehn Ankh im Ring mit Zacken = Messy). Die Würfel sind Zehnseiter (D10, Draufsicht auf das
// fünfseitige Trapezoeder mit zehn Flächen). Das Overlay fängt keine Klicks ab und bleibt stehen, bis erneut
// geklickt oder getippt wird (kein Timer); dieser Klick geht normal weiter. Bei „Bewegung reduzieren“ entfällt die Animation.
// Der Zufall der Animation (Math.random) ist vom Wurf getrennt: Das Ergebnis steht vorher fest und wird nur gezeigt.
import { evaluate, verdictText } from "./dice.js";

// Welches Symbol zu welchem Würfel gehört. kind: "normal" | "hunger", v: 1 bis 10.
export function symbolFor(kind, v) {
  if (v === 10) return kind === "hunger" ? "messy" : "crit";
  if (v >= 6) return "ankh";
  if (kind === "hunger" && v === 1) return "beast";
  return "blank";
}

// Text und Farbe der Einblendung: nur Erfolg oder Fehlschlag, kritisch, messy, bestial. Rouse Check: bestanden oder misslungen.
export function bannerFor(roll, difficulty = 0, kind = "pool") {
  if (kind === "rouse") { const ok = (roll.hunger[0] || 0) >= 6; return { text: ok ? "Rouse bestanden" : "Rouse misslungen", tone: ok ? "win" : "fail" }; }
  const r = evaluate(roll, difficulty), text = verdictText(r);
  return { text, tone: r.bestial ? "bestial" : r.messy ? "messy" : r.critical ? "crit" : r.win ? "win" : "fail" };
}

const TONE = { win: "#f1ead8", fail: "#a8a8b0", crit: "#e3bd62", messy: "#ff6a5a", bestial: "#ff3b30" };
const COL = {
  normal: { body: "#16161b", edge: "#5d5d68", ink: "#ece6d4", gold: "#e3bd62" },
  hunger: { body: "#8a1016", edge: "#d5453b", ink: "#ffe3dc", gold: "#ffd0a0" },
};

function drawSymbol(ctx, sym, s, c) {
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = c.ink; ctx.fillStyle = c.ink; ctx.lineWidth = Math.max(2, s * 0.07);
  if (sym === "blank") return;
  if (sym === "beast") { // Kopf mit Hörnern und zwei Augen
    ctx.beginPath(); ctx.arc(0, s * 0.08, s * 0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.16, -s * 0.04); ctx.quadraticCurveTo(-s * 0.3, -s * 0.12, -s * 0.26, -s * 0.32); ctx.moveTo(s * 0.16, -s * 0.04); ctx.quadraticCurveTo(s * 0.3, -s * 0.12, s * 0.26, -s * 0.32); ctx.stroke();
    ctx.beginPath(); ctx.arc(-s * 0.08, s * 0.06, s * 0.035, 0, Math.PI * 2); ctx.arc(s * 0.08, s * 0.06, s * 0.035, 0, Math.PI * 2); ctx.fill(); return;
  }
  const crit = sym === "crit" || sym === "messy";
  if (crit) { ctx.strokeStyle = c.gold; ctx.beginPath(); ctx.arc(0, 0, s * 0.37, 0, Math.PI * 2); ctx.stroke(); }
  if (sym === "messy") { ctx.strokeStyle = c.gold; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.4, Math.sin(a) * s * 0.4); ctx.lineTo(Math.cos(a) * s * 0.47, Math.sin(a) * s * 0.47); ctx.stroke(); } }
  ctx.strokeStyle = c.ink; // Ankh
  ctx.beginPath(); ctx.ellipse(0, -s * 0.16, s * 0.1, s * 0.13, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -s * 0.03); ctx.lineTo(0, s * 0.28); ctx.moveTo(-s * 0.16, s * 0.05); ctx.lineTo(s * 0.16, s * 0.05); ctx.stroke();
}

// D10 von oben: fünf helle Drachenflächen um die Spitze, dazwischen fünf dunklere Dreiecke bis zum Rand (Umriss: Zehneck).
const pt = (deg, r) => [Math.cos(deg * Math.PI / 180) * r, Math.sin(deg * Math.PI / 180) * r];
function drawDie(ctx, d, s) {
  const c = COL[d.kind], R = s * 0.56, off = -90;
  ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); if (!d.settled) ctx.scale(1, 0.88 + 0.12 * Math.abs(Math.cos(d.a * 1.7)));
  ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = s * 0.25; ctx.shadowOffsetY = s * 0.08;
  ctx.beginPath(); for (let k = 0; k < 5; k++) { const [x1, y1] = pt(off + 72 * k, R), [x2, y2] = pt(off + 72 * k + 36, R * 0.97); k ? ctx.lineTo(x1, y1) : ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); } ctx.closePath();
  ctx.fillStyle = c.body; ctx.fill(); ctx.shadowColor = "transparent";
  const shade = ctx.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R); shade.addColorStop(0, "rgba(255,255,255,.16)"); shade.addColorStop(1, "rgba(0,0,0,.35)");
  ctx.fillStyle = shade; ctx.fill(); ctx.strokeStyle = c.edge; ctx.lineWidth = Math.max(1.5, s * 0.04); ctx.lineJoin = "round"; ctx.stroke();
  ctx.lineWidth = Math.max(1, s * 0.025); ctx.globalAlpha = 0.85;
  for (let k = 0; k < 5; k++) { // Kanten der oberen Drachenflächen: Spitze zu den inneren Ecken, Ecken zum Rand
    const [bx, by] = pt(off + 72 * k, R), [ax, ay] = pt(off + 72 * k + 36, R * 0.5), [cx, cy] = pt(off + 72 * k - 36, R * 0.5), [qx, qy] = pt(off + 72 * k + 36, R * 0.97), [px, py] = pt(off + 72 * k - 36, R * 0.97);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(qx, qy); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
  }
  ctx.globalAlpha = 1; drawSymbol(ctx, symbolFor(d.kind, d.shown), s * 0.82, c);
  ctx.restore();
}

let current = null;
function stop() { if (current) { current.stop(); current = null; } }

// roll: { normal: [..], hunger: [..] } wie von rollPool(). opts: { difficulty, kind: "pool" | "rouse" | "reroll" }.
export function rollAnimation(roll, opts = {}) {
  stop();
  if (typeof document === "undefined" || !document.body || !roll) return;
  if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const dice = [...roll.normal.map(v => ({ kind: "normal", v })), ...roll.hunger.map(v => ({ kind: "hunger", v }))];
  if (!dice.length) return;
  const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), n = dice.length;
  const s = Math.max(30, Math.min(88, Math.sqrt(W * H * 0.2 / n) * 0.62)), rad = s * 0.56;
  const cv = document.createElement("canvas"); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cv.setAttribute("aria-hidden", "true"); cv.setAttribute("data-dice-anim", "1");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9000;pointer-events:none;transition:opacity .25s";
  document.body.append(cv);
  const ctx = cv.getContext("2d"); ctx.scale(dpr, dpr);
  const cx = W / 2, cy = H / 2, from = Math.random() * Math.PI * 2;
  for (const d of dice) { // Wurf von einem Rand schräg ins Bild, jeder Würfel mit eigener Streuung
    const ang = from + (Math.random() - 0.5) * 1.4, sp = Math.min(W, H) * (1.1 + Math.random() * 0.9) + 300;
    d.x = cx - Math.cos(ang) * (Math.max(W, H) * 0.55) + (Math.random() - 0.5) * 80; d.y = cy - Math.sin(ang) * (Math.max(W, H) * 0.55) + (Math.random() - 0.5) * 80;
    d.x = Math.max(rad, Math.min(W - rad, d.x)); d.y = Math.max(rad, Math.min(H - rad, d.y));
    d.vx = Math.cos(ang) * sp; d.vy = Math.sin(ang) * sp; d.a = Math.random() * Math.PI * 2; d.va = (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 10);
    d.shown = 1 + Math.floor(Math.random() * 10); d.flip = 0; d.settled = false; d.snap = 0;
  }
  const banner = bannerFor(roll, opts.difficulty || 0, opts.kind);
  let t = 0, last = performance.now(), raf = 0, doneAt = null, dead = false;
  const finish = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); cv.remove(); document.removeEventListener("pointerdown", dismiss, true); document.removeEventListener("keydown", dismiss, true); if (current && current.cv === cv) current = null; };
  // Ausblenden erst bei erneutem Klick, Tipp oder Taste (kein Timer). Das Ereignis läuft weiter, ein Klick auf „Würfeln“ würfelt also neu.
  function dismiss() { if (dead) return; cv.style.opacity = "0"; setTimeout(finish, 250); }
  setTimeout(() => { if (!dead) { document.addEventListener("pointerdown", dismiss, true); document.addEventListener("keydown", dismiss, true); } }, 400);
  current = { cv, stop: finish };
  function frame(now) {
    if (dead) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now; t += dt;
    const damp = Math.exp(-(t > 1.6 ? 6 : 2.1) * dt), adamp = Math.exp(-(t > 1.6 ? 6 : 2.4) * dt);
    for (const d of dice) {
      if (d.settled) { d.a += (d.snap - d.a) * Math.min(1, dt * 14); continue; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt; d.vx *= damp; d.vy *= damp; d.va *= adamp;
      if (d.x < rad) { d.x = rad; d.vx = Math.abs(d.vx) * 0.62; } else if (d.x > W - rad) { d.x = W - rad; d.vx = -Math.abs(d.vx) * 0.62; }
      if (d.y < rad) { d.y = rad; d.vy = Math.abs(d.vy) * 0.62; } else if (d.y > H - rad) { d.y = H - rad; d.vy = -Math.abs(d.vy) * 0.62; }
      d.flip -= dt; const sp = Math.hypot(d.vx, d.vy);
      if (sp > 140 && d.flip <= 0) { d.shown = 1 + Math.floor(Math.random() * 10); d.flip = 0.07; }
      if (sp <= 140 || t > 2.4) { d.settled = true; d.shown = d.v; d.vx = d.vy = 0; d.snap = Math.round(d.a / (Math.PI * 2)) * Math.PI * 2; }
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { // Stöße: Kreise mit Abstand 2·rad, Geschwindigkeiten tauschen sich aus
      const p = dice[i], q = dice[j], dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy) || 0.001, min = rad * 1.8;
      if (dist >= min) continue;
      const nx = dx / dist, ny = dy / dist, push = (min - dist) / 2;
      if (!p.settled) { p.x -= nx * push; p.y -= ny * push; } if (!q.settled) { q.x += nx * push; q.y += ny * push; }
      const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
      if (rel < 0) { const k = -rel * 0.8; if (!p.settled) { p.vx -= nx * k; p.vy -= ny * k; p.va += (Math.random() - 0.5) * 6; } if (!q.settled) { q.vx += nx * k; q.vy += ny * k; q.va += (Math.random() - 0.5) * 6; } }
    }
    const all = dice.every(d => d.settled); if (all && doneAt === null) doneAt = t;
    const shade = Math.min(1, t / 0.25) * 0.5;
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = "rgba(6,4,8," + shade + ")"; ctx.fillRect(0, 0, W, H);
    for (const d of dice) drawDie(ctx, d, s);
    if (doneAt !== null) {
      const k = Math.min(1, (t - doneAt) / 0.2), size = Math.max(26, Math.min(64, W / 12));
      ctx.save(); ctx.globalAlpha = k; ctx.font = "600 " + Math.round(size * (0.85 + 0.15 * k)) + "px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.strokeText(banner.text, W / 2, H * 0.16); ctx.fillStyle = TONE[banner.tone]; ctx.fillText(banner.text, W / 2, H * 0.16); ctx.restore();
      if (t - doneAt > 0.25) return; // fertig gezeichnet: Bild bleibt stehen, bis erneut geklickt wird
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}
