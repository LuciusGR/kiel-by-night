// Kiel by Night · Würfelanimation: Vollbild-Overlay. Echte D10 als 3D-Körper (Software-Rendering auf Canvas, Geometrie in
// dice_geo.js): Die Symbole sitzen auf den Flächen und rollen mit. Physik: hoher Anfangsschwung vom Rand, Rollreibung,
// Abprall an den Bildschirmrändern (mit Drehimpuls und kleinem Hüpfer), Stöße zwischen den Würfeln. Am Ende liegt die Fläche
// oben, die der tatsächliche Wurf zeigt. Zahlen gibt es nicht, nur Symbole:
// schwarze normale Würfel (Fehlschlag leer, Erfolg Ankh, Zehn Ankh im goldenen Ring), rote Hunger-Würfel
// (Eins = Bestie, Erfolg Ankh, Zehn Ankh im Ring mit Zacken = Messy). Das Overlay fängt keine Klicks ab und bleibt stehen, bis erneut
// geklickt oder getippt wird (kein Timer); dieser Klick geht normal weiter. Bei „Bewegung reduzieren“ entfällt die Animation.
// Der Zufall der Animation (Math.random) ist vom Wurf getrennt: Das Ergebnis steht vorher fest und wird nur gezeigt.
import { evaluate, verdictText } from "./dice.js";
import { FACES, qrand, qstep, qmat, mvec, slerp, faceUpQuat, dot, norm } from "./dice_geo.js";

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
  normal: { rgb: [44, 44, 54], edge: "#6b6b78", ink: "#ece6d4", gold: "#e3bd62" },
  hunger: { rgb: [150, 22, 30], edge: "#e0564b", ink: "#ffe3dc", gold: "#ffd0a0" },
};
const LIGHT = norm([-0.35, -0.5, 0.8]);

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


// Würfel zeichnen: Flächen nach hinten abgewandt weglassen (konvexer Körper, die sichtbaren überdecken sich nicht), Fläche nach Licht
// einfärben, das Symbol der Fläche mit der Flächenlage verzerrt aufsetzen. d: x, y (Mitte), q (Lage), h (Hüpfhöhe), S (Pixel je Modelleinheit).
function drawDie(ctx, d, S) {
  const c = COL[d.kind], m = qmat(d.q), sc = S * (1 + d.h * 0.32);
  const P = p => { const w = mvec(m, p), k = 1 / (1 - 0.1 * w[2]); return [d.x + w[0] * sc * k, d.y + w[1] * sc * k, w[2]]; };
  ctx.save(); ctx.lineJoin = "round";
  ctx.fillStyle = "rgba(0,0,0," + (0.32 - Math.min(0.2, d.h * 0.12)) + ")"; ctx.beginPath(); ctx.ellipse(d.x + S * (0.18 + d.h * 0.35), d.y + S * (0.28 + d.h * 0.45), sc * 0.95, sc * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < FACES.length; i++) {
    const f = FACES[i], n = mvec(m, f.n); if (n[2] <= 0.02) continue;
    const pts = f.verts.map(P), lam = Math.max(0, dot(n, LIGHT)), sh = 0.5 + 0.85 * lam;
    ctx.beginPath(); pts.forEach((q, j) => j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
    ctx.fillStyle = "rgb(" + c.rgb.map(x => Math.min(255, Math.round(x * sh))).join(",") + ")"; ctx.fill();
    ctx.strokeStyle = c.edge; ctx.lineWidth = Math.max(1.2, S * 0.05); ctx.stroke();
    const ctr = P(f.c), u = mvec(m, f.u), v = mvec(m, f.v), k = 1 / (1 - 0.1 * ctr[2]); // lokale x-Achse = v (rechts), y-Achse = −u (unten), Einheit = 1 Pixel bei frontaler Ansicht
    ctx.save(); ctx.beginPath(); pts.forEach((q, j) => j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.clip(); ctx.transform(v[0] * k, v[1] * k, -u[0] * k, -u[1] * k, ctr[0], ctr[1]); ctx.globalAlpha = Math.min(1, 0.35 + n[2] * 0.9);
    drawSymbol(ctx, symbolFor(d.kind, i + 1), sc * 1.15, c); ctx.restore();
  }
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
  const size = Math.max(34, Math.min(96, Math.sqrt(W * H * 0.2 / n) * 0.66)), S = size * 0.58, rad = S * 1.05;
  const cv = document.createElement("canvas"); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cv.setAttribute("aria-hidden", "true"); cv.setAttribute("data-dice-anim", "1");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9000;pointer-events:none;transition:opacity .25s";
  document.body.append(cv);
  const ctx = cv.getContext("2d"); ctx.scale(dpr, dpr);
  const cx = W / 2, cy = H / 2, from = Math.random() * Math.PI * 2;
  for (const d of dice) { // Wurf von einem Rand schräg über den Bildschirm, hoher Anfangsschwung, jeder Würfel mit eigener Streuung
    const ang = from + (Math.random() - 0.5) * 1.1, sp = Math.min(W, H) * (3.2 + Math.random() * 1.8) + 700;
    d.x = cx - Math.cos(ang) * (Math.max(W, H) * 0.5 + rad) + (Math.random() - 0.5) * H * 0.4; d.y = cy - Math.sin(ang) * (Math.max(W, H) * 0.5 + rad) + (Math.random() - 0.5) * H * 0.4;
    d.x = Math.max(rad, Math.min(W - rad, d.x)); d.y = Math.max(rad, Math.min(H - rad, d.y));
    d.vx = Math.cos(ang) * sp + (Math.random() - 0.5) * 300; d.vy = Math.sin(ang) * sp + (Math.random() - 0.5) * 300;
    d.q = qrand(); d.w = [(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18];
    d.h = 0; d.vh = 0; d.blend = -1; d.settled = false; d.qt = faceUpQuat(d.v);
  }
  const banner = bannerFor(roll, opts.difficulty || 0, opts.kind);
  let t = 0, last = performance.now(), raf = 0, doneAt = null, dead = false;
  const finish = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); cv.remove(); document.removeEventListener("pointerdown", dismiss, true); document.removeEventListener("keydown", dismiss, true); if (current && current.cv === cv) current = null; };
  // Ausblenden erst bei erneutem Klick, Tipp oder Taste (kein Timer). Das Ereignis läuft weiter, ein Klick auf „Würfeln“ würfelt also neu.
  function dismiss() { if (dead) return; cv.style.opacity = "0"; setTimeout(finish, 250); }
  setTimeout(() => { if (!dead) { document.addEventListener("pointerdown", dismiss, true); document.addEventListener("keydown", dismiss, true); } }, 400);
  current = { cv, stop: finish };
  const hop = (d, k) => { d.vh = Math.max(d.vh, 1.2 + Math.min(2.2, k / 900)); };
  function step(dt) {
    const slow = t > 1.5 ? 3.6 : 1.1, damp = Math.exp(-slow * dt);
    for (const d of dice) {
      if (d.settled) continue;
      d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= damp; d.vy *= damp;
      d.vh -= 11 * dt; d.h += d.vh * dt; if (d.h < 0) { d.h = 0; if (d.vh < -2) d.vh = -d.vh * 0.35; else d.vh = 0; }
      if (d.x < rad) { d.x = rad; hop(d, Math.abs(d.vx)); d.vx = Math.abs(d.vx) * 0.78; d.w[1] += (Math.random() - 0.3) * 6; } else if (d.x > W - rad) { d.x = W - rad; hop(d, Math.abs(d.vx)); d.vx = -Math.abs(d.vx) * 0.78; d.w[1] -= (Math.random() - 0.3) * 6; }
      if (d.y < rad) { d.y = rad; hop(d, Math.abs(d.vy)); d.vy = Math.abs(d.vy) * 0.78; d.w[0] += (Math.random() - 0.3) * 6; } else if (d.y > H - rad) { d.y = H - rad; hop(d, Math.abs(d.vy)); d.vy = -Math.abs(d.vy) * 0.78; d.w[0] -= (Math.random() - 0.3) * 6; }
      const sp = Math.hypot(d.vx, d.vy);
      if (d.blend < 0) {
        // Rollen auf dem Tisch: Drehung folgt der Bewegung (oben läuft mit der Geschwindigkeit), dazu freies Taumeln, das abklingt
        const tx = -d.vy / (S * 1.1), ty = d.vx / (S * 1.1), k = Math.min(1, 5 * dt), fr = Math.exp(-1.3 * dt);
        d.w[0] = (d.w[0] + (tx - d.w[0]) * k) * fr; d.w[1] = (d.w[1] + (ty - d.w[1]) * k) * fr; d.w[2] *= Math.exp(-1.8 * dt);
        d.q = qstep(d.q, d.w, dt);
        if (sp < 240 || t > 2.8) { d.blend = 0; d.q0 = d.q.slice(); }
      } else {
        d.blend = Math.min(1, d.blend + dt / 0.7); const e = d.blend * d.blend * (3 - 2 * d.blend); d.q = slerp(d.q0, d.qt, e);
        d.vx *= Math.exp(-5 * dt); d.vy *= Math.exp(-5 * dt);
        if (d.blend >= 1) { d.settled = true; d.q = d.qt; d.vx = d.vy = 0; d.h = 0; }
      }
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { // Stöße: Kreise, Geschwindigkeiten tauschen sich aus, beide hüpfen und kippen
      const p = dice[i], q = dice[j], dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy) || 0.001, min = rad * 1.75;
      if (dist >= min) continue;
      const nx = dx / dist, ny = dy / dist, push = (min - dist) / 2;
      if (!p.settled) { p.x -= nx * push; p.y -= ny * push; } if (!q.settled) { q.x += nx * push; q.y += ny * push; }
      const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
      if (rel < 0) { const k = -rel * 0.85; for (const [e, sg] of [[p, -1], [q, 1]]) { if (e.settled) continue; if (e.blend >= 0) { e.blend = -1; } e.vx += sg * nx * k; e.vy += sg * ny * k; hop(e, k); for (let a = 0; a < 3; a++) e.w[a] += (Math.random() - 0.5) * 8; } }
    }
  }
  function frame(now) {
    if (dead) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now; t += dt;
    step(dt / 2); step(dt / 2);
    const all = dice.every(d => d.settled); if (all && doneAt === null) doneAt = t;
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = "rgba(6,4,8," + Math.min(1, t / 0.25) * 0.55 + ")"; ctx.fillRect(0, 0, W, H);
    for (const d of dice) drawDie(ctx, d, S);
    if (doneAt !== null) {
      const k = Math.min(1, (t - doneAt) / 0.2), size2 = Math.max(26, Math.min(64, W / 12));
      ctx.save(); ctx.globalAlpha = k; ctx.font = "600 " + Math.round(size2 * (0.85 + 0.15 * k)) + "px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.strokeText(banner.text, W / 2, H * 0.12); ctx.fillStyle = TONE[banner.tone]; ctx.fillText(banner.text, W / 2, H * 0.12); ctx.restore();
      if (t - doneAt > 0.25) return; // fertig gezeichnet: Bild bleibt stehen, bis erneut geklickt wird
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}
