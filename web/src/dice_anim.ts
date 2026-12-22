// Kiel by Night · Würfelanimation: Vollbild-Overlay. Echte D10 als 3D-Körper (Software-Rendering auf Canvas, Geometrie in
// dice_geo.js): Die Symbole sitzen auf den Flächen und rollen mit. Physik: hoher Anfangsschwung vom Rand, Rollreibung,
// Abprall an den Bildschirmrändern (mit Drehimpuls und kleinem Hüpfer), Stöße zwischen den Würfeln. Am Ende liegt die Fläche
// oben, die der tatsächliche Wurf zeigt. Zahlen gibt es nicht, nur Symbole:
// matte Würfel nach dem Vorbild der echten V5-Würfel: normal schwarz mit roten, Hunger rot mit schwarzen Symbolen
// (Fehlschlag leer, Erfolg Ankh, Zehn Ankh mit Sternen, Hunger-Zehn wie die normale Zehn, Hunger-Eins Totenschädel). Das Overlay bleibt stehen, bis erneut
// geklickt oder getippt wird (kein Timer); dieser Klick wird abgefangen und löst darunter nichts aus. Bei „Bewegung reduzieren“ entfällt die Animation.
// Der Zufall der Animation (Math.random) ist vom Wurf getrennt: Das Ergebnis steht vorher fest und wird nur gezeigt.
import { evaluate, verdictText, isOpenResult } from "./dice.ts";
import type { Roll } from "./dice.ts";
import { FACES, FACE_VALUE, qrand, qstep, qmat, mvec, slerp, faceUpQuat, dot, norm } from "./dice_geo.ts";
import type { Quat, Vec } from "./dice_geo.ts";

export type DieKind = "normal" | "hunger";
export type DieSymbol = "blank" | "ankh" | "crit" | "messy" | "beast";
export type RollKind = "pool" | "rouse" | "reroll";
type Tone = "win" | "fail" | "crit" | "messy" | "bestial";
type Ctx = CanvasRenderingContext2D;
type RGB = [number, number, number];
type P2 = [number, number, ...number[]];

// Totenschädel mit Vampirzähnen (Hunger-Eins, Bestie): Pfade in einem 24er-Raster, gemeinsam für Protokoll (SVG) und 3D-Würfel (Canvas).
export const SKULL = {
  body: "M12 1.5C6.5 1.5 3.5 5.5 3.8 10c.2 2.5 1.4 4 2.7 5v2h11v-2c1.3-1 2.5-2.5 2.7-5C20.5 5.5 17.5 1.5 12 1.5Z",
  holes: "M6.2 8.2l4.4 2-1 2.4-3.6-1ZM17.8 8.2l-4.4 2 1 2.4 3.6-1ZM12 12.8l-1.1 2.2h2.2Z",
  teeth: "M6.9 17h1.8l-.9 5.9ZM15.3 17h1.8l-.9 5.9ZM9.3 17h1.3v2.4H9.3ZM11.35 17h1.3v2.7h-1.3ZM13.4 17h1.3v2.4h-1.3Z",
};

// Welches Symbol zu welchem Würfel gehört. kind: "normal" | "hunger", v: 1 bis 10.
export function symbolFor(kind: DieKind, v: number): DieSymbol {
  if (v === 10) return kind === "hunger" ? "messy" : "crit";
  if (v >= 6) return "ankh";
  if (kind === "hunger" && v === 1) return "beast";
  return "blank";
}

// Kleine SVG-Zeichnung des Symbols für das Protokoll (gleiche Form wie auf dem 3D-Würfel; Farbe = currentColor). Fehlschlag: leer.
export function symbolSvg(sym: DieSymbol): string {
  if (sym === "blank") return "";
  const ankhPath = '<circle cx="12" cy="6" r="3.9" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M6.3 12h11.4M12 10.5v12.3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>';
  const body = sym === "beast"
    ? '<path d="' + SKULL.body + '" fill="currentColor"/><path class="hole" d="' + SKULL.holes + '"/><path d="' + SKULL.teeth + '" fill="currentColor"/>'
    : ankhPath + (sym === "ankh" ? "" : '<path d="M4.8 15.2l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6ZM19.2 15.2l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6Z" fill="currentColor"/>');
  return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">' + body + "</svg>";
}

// Beschriftung eines Würfels im Protokoll (Tooltip und Screenreader): was gewürfelt wurde, in Worten.
export function dieCaption(kind: DieKind, v: number): string {
  const sym = symbolFor(kind, v), who = kind === "hunger" ? "Hunger-Würfel" : "Normaler Würfel";
  const what = sym === "crit" ? "Kritischer Erfolg (Ankh mit Sternen)" : sym === "messy" ? "Kritischer Erfolg, bei zwei Zehnen messy (Ankh mit Sternen)" : sym === "ankh" ? "Erfolg (Ankh)" : sym === "beast" ? "Bestie, bei Fehlschlag bestial (Totenschädel)" : "Fehlschlag (leer)";
  return who + ": " + what;
}

// Text und Farbe der Einblendung: nur Erfolg oder Fehlschlag, kritisch, messy, bestial. Rouse Check: Hunger bleibt oder steigt (ein Rouse Check kann nicht misslingen). Der Würfel steht im Protokoll unter normal, ältere Aufrufe unter hunger.
export function bannerFor(roll: Roll, difficulty = 0, kind: RollKind = "pool"): { text: string; tone: Tone } {
  if (kind === "rouse") { const ok = ((roll.normal[0] ?? roll.hunger[0]) || 0) >= 6; return { text: ok ? "Hunger bleibt" : "Hunger steigt", tone: ok ? "win" : "fail" }; }
  const r = evaluate(roll, difficulty), text = verdictText(r, difficulty);
  return { text, tone: r.bestial ? "bestial" : r.messy ? "messy" : r.critical ? "crit" : r.win ? "win" : "fail" };
}

// Zweite Zeile der Einblendung wie im Protokoll, ohne die einzelnen Würfel: Erfolge gegen Schwierigkeit mit Differenz. Rouse Check: leer.
export function detailFor(roll: Roll, difficulty = 0, kind: RollKind = "pool"): string {
  if (kind === "rouse") return "";
  const r = evaluate(roll, difficulty); if (isOpenResult(r, difficulty)) return ""; // das Urteil nennt dann schon die Erfolge
  return r.successes + (r.successes === 1 ? " Erfolg" : " Erfolge") + (difficulty > 0 ? " gegen Schwierigkeit " + difficulty + " (Differenz " + ((r.margin ?? 0) >= 0 ? "+" : "") + r.margin + ")" : "");
}

const TONE: Record<Tone, string> = { win: "#f1ead8", fail: "#a8a8b0", crit: "#e3bd62", messy: "#ff6a5a", bestial: "#ff3b30" };
// Vorlage sind die echten V5-Würfel: matt, deckend, die Symbole eingraviert. Hunger: rot mit schwarzen Symbolen, normal: schwarz mit roten.
const COL: Record<DieKind, { rgb: RGB; lift: number; ink: string; hl: string }> = {
  normal: { rgb: [26, 26, 31], lift: 16, ink: "#c4271c", hl: "rgba(255,255,255,.10)" },
  hunger: { rgb: [158, 22, 30], lift: 22, ink: "#140909", hl: "rgba(255,200,190,.16)" },
};
const LIGHT = norm([-0.35, -0.5, 0.8]);

// Symbole (eigene Zeichnung, s = Größe in Pixeln bei frontaler Ansicht): Ankh = Erfolg, Ankh mit Sternen = Kritisch (normal und Hunger,
// nur die Würfelfarbe unterscheidet), Totenschädel mit Vampirzähnen = Hunger-Eins (Bestie), leer = Fehlschlag.
function ankh(ctx: Ctx, s: number) {
  ctx.lineWidth = s * 0.085; ctx.beginPath(); ctx.ellipse(0, -s * 0.2, s * 0.11, s * 0.15, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.19, -s * 0.0); ctx.lineTo(s * 0.19, -s * 0.0); ctx.moveTo(0, -s * 0.05); ctx.lineTo(0, s * 0.36); ctx.stroke();
}
function star(ctx: Ctx, x: number, y: number, r: number) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.35 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }
function skull(ctx: Ctx, s: number, hole: string | null) {
  const k = s / 30; ctx.save(); ctx.translate(-12 * k, -12.2 * k); ctx.scale(k, k);
  ctx.fill(new Path2D(SKULL.body)); ctx.fill(new Path2D(SKULL.teeth));
  if (hole) { ctx.fillStyle = hole; ctx.fill(new Path2D(SKULL.holes)); }
  ctx.restore();
}
function drawSymbol(ctx: Ctx, sym: DieSymbol, s: number, ink: string, hole: string | null) {
  if (sym === "blank") return;
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = ink; ctx.fillStyle = ink;
  if (sym === "beast") { skull(ctx, s, hole); return; }
  ankh(ctx, s);
  if (sym === "crit" || sym === "messy") { star(ctx, -s * 0.24, s * 0.18, s * 0.08); star(ctx, s * 0.24, s * 0.18, s * 0.08); } // Hunger-Zehn sieht aus wie die normale Zehn, nur die Farbe des Würfels unterscheidet sie
}

const mix = (rgb: RGB, k: number, add = 0) => "rgb(" + rgb.map(x => Math.max(0, Math.min(255, Math.round(x * k + add)))).join(",") + ")";
const shrink = (pts: P2[], k: number): P2[] => { const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length; return pts.map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]); };
const poly = (ctx: Ctx, pts: P2[]) => { ctx.beginPath(); pts.forEach((q, j) => j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); };

// Würfel zeichnen: Flächen nach hinten abgewandt weglassen (konvexer Körper, die sichtbaren überdecken sich nicht). Jede Fläche:
// dunkler, abgerundeter Rand (Kante), darauf die matte Fläche mit Licht und leichtem Verlauf, darauf das eingravierte Symbol.
// d: x, y (Mitte), q (Lage), h (Hüpfhöhe).
function drawDie(ctx: Ctx, d: Pick<Die, "kind" | "x" | "y" | "q" | "h">, S: number) {
  const c = COL[d.kind], m = qmat(d.q), sc = S * (1 + d.h * 0.32);
  const P = (p: Vec): [number, number, number] => { const w = mvec(m, p), k = 1 / (1 - 0.1 * w[2]); return [d.x + w[0] * sc * k, d.y + w[1] * sc * k, w[2]]; };
  ctx.save(); ctx.lineJoin = "round";
  const sx = d.x + S * (0.2 + d.h * 0.35), sy = d.y + S * (0.3 + d.h * 0.45), sr = sc * 1.05, g = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 1.15); // weicher Schatten
  const sa = 0.5 - Math.min(0.25, d.h * 0.15); g.addColorStop(0, "rgba(0,0,0," + sa + ")"); g.addColorStop(0.65, "rgba(0,0,0," + sa * 0.55 + ")"); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx, sy, sr * 1.15, sr * 0.95, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < FACES.length; i++) {
    const f = FACES[i], n = mvec(m, f.n); if (n[2] <= 0.02) continue;
    const pts = f.verts.map(P), lam = Math.max(0, dot(n, LIGHT)), k = 0.5 + 0.75 * lam, add = c.lift * lam, face = mix(c.rgb, k, add);
    poly(ctx, pts); ctx.fillStyle = mix(c.rgb, k * 0.55); ctx.fill(); // Kante
    ctx.lineWidth = S * 0.11; ctx.strokeStyle = mix(c.rgb, k * 0.72, add * 0.6); ctx.stroke();
    const inner = shrink(pts, 0.9); poly(ctx, inner); // matte Fläche, Verlauf in Lichtrichtung
    const cx0 = inner.reduce((a, p) => a + p[0], 0) / 4, cy0 = inner.reduce((a, p) => a + p[1], 0) / 4, lx = LIGHT[0] * S * 0.7, ly = LIGHT[1] * S * 0.7, gr = ctx.createLinearGradient(cx0 + lx, cy0 + ly, cx0 - lx, cy0 - ly);
    gr.addColorStop(0, mix(c.rgb, k * 1.1, add * 1.15)); gr.addColorStop(1, mix(c.rgb, k * 0.88, add * 0.7)); ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = Math.max(1, S * 0.03); ctx.strokeStyle = "rgba(255,255,255," + (0.07 * lam) + ")"; ctx.stroke(); // Kantenlicht
    const sym = symbolFor(d.kind, FACE_VALUE[i]); if (sym === "blank") continue;
    const ctr = P(f.c), u = mvec(m, f.u), v = mvec(m, f.v), kk = 1 / (1 - 0.1 * ctr[2]); // lokale x-Achse = v (rechts), y-Achse = −u (unten), Einheit = 1 Pixel bei frontaler Ansicht
    ctx.save(); poly(ctx, shrink(pts, 0.86)); ctx.clip(); ctx.transform(v[0] * kk, v[1] * kk, -u[0] * kk, -u[1] * kk, ctr[0], ctr[1]);
    ctx.globalAlpha = Math.min(1, 0.4 + n[2] * 0.9); const size = sc * 1.2;
    ctx.save(); ctx.translate(0.8, 1); drawSymbol(ctx, sym, size, c.hl, null); ctx.restore(); // Gravur: heller Rand unten rechts
    drawSymbol(ctx, sym, size, c.ink, face); ctx.restore();
  }
  ctx.restore();
}

// Ein Würfel in Bewegung: x, y Mitte, vx, vy Geschwindigkeit, q Lage, w Drehung, h Hüpfhöhe, q0 → qt Einrasten (blend 0 bis 1, −1 = rollt)
interface Die { kind: DieKind; v: number; x: number; y: number; vx: number; vy: number; q: Quat; w: Vec; h: number; vh: number; blend: number; settled: boolean; q0: Quat; qt: Quat }
let current: { cv: HTMLCanvasElement; stop: () => void } | null = null;
function stop() { if (current) { current.stop(); current = null; } }

// roll: { normal: [..], hunger: [..] } wie von rollPool(). opts: { difficulty, kind: "pool" | "rouse" | "reroll" }.
export function rollAnimation(roll: Roll, opts: { difficulty?: number; kind?: RollKind } = {}): void {
  stop();
  if (typeof document === "undefined" || !document.body || !roll) return;
  if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const values: { kind: DieKind; v: number }[] = [...roll.normal.map(v => ({ kind: "normal" as const, v })), ...roll.hunger.map(v => ({ kind: "hunger" as const, v }))];
  if (!values.length) return;
  const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), n = values.length;
  const size = Math.max(34, Math.min(96, Math.sqrt(W * H * 0.2 / n) * 0.66)), S = size * 0.58, rad = S * 1.05;
  const cv = document.createElement("canvas"); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cv.setAttribute("aria-hidden", "true"); cv.setAttribute("data-dice-anim", "1");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9000;pointer-events:auto;touch-action:none;transition:opacity .25s";
  document.body.append(cv);
  const ctx = cv.getContext("2d")!; ctx.scale(dpr, dpr);
  const cx = W / 2, cy = H / 2, from = Math.random() * Math.PI * 2;
  const jitter = (k: number) => (Math.random() - 0.5) * k, within = (v: number, max: number) => Math.max(rad, Math.min(max - rad, v));
  const dice = values.map(({ kind, v }): Die => { // Wurf von einem Rand schräg über den Bildschirm, hoher Anfangsschwung, jeder Würfel mit eigener Streuung
    const ang = from + jitter(1.1), sp = Math.min(W, H) * (3.2 + Math.random() * 1.8) + 700, away = Math.max(W, H) * 0.5 + rad, q = qrand(), qt = faceUpQuat(v);
    return { kind, v, x: within(cx - Math.cos(ang) * away + jitter(H * 0.4), W), y: within(cy - Math.sin(ang) * away + jitter(H * 0.4), H),
      vx: Math.cos(ang) * sp + jitter(300), vy: Math.sin(ang) * sp + jitter(300), q, w: [jitter(16), jitter(16), jitter(18)], h: 0, vh: 0, blend: -1, settled: false, q0: q, qt };
  });
  const banner = bannerFor(roll, opts.difficulty || 0, opts.kind), detail = detailFor(roll, opts.difficulty || 0, opts.kind);
  let t = 0, last = performance.now(), raf = 0, doneAt: number | null = null, dead = false;
  const finish = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); cv.remove(); document.removeEventListener("keydown", onKey, true); if (current && current.cv === cv) current = null; };
  // Ausblenden erst bei erneutem Klick oder Tipp auf das Overlay (kein Timer). Das Overlay fängt die ganze Geste ab (Drücken, Loslassen,
  // Klick, Touch), darunter wird nichts ausgelöst. Es bleibt während des Ausblendens noch kurz stehen, damit kein später Klick durchfällt.
  let closing = false;
  function dismiss() { if (dead || closing) return; closing = true; cv.style.opacity = "0"; setTimeout(finish, 250); }
  const swallow = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
  for (const ev of ["pointerdown", "mousedown", "mouseup", "touchstart", "touchmove", "contextmenu", "dblclick"]) cv.addEventListener(ev, swallow, { passive: false });
  // Schließen beim Loslassen (pointerup/touchend): preventDefault auf touchstart/touchend unterdrückt auf Android den Klick.
  // Der folgende Klick wird von der noch sichtbaren Fläche (0,25 s Ausblenden) geschluckt.
  for (const ev of ["pointerup", "touchend", "click"]) cv.addEventListener(ev, e => { swallow(e); dismiss(); }, { passive: false });
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { swallow(e); dismiss(); } };
  document.addEventListener("keydown", onKey, true);
  current = { cv, stop: finish };
  const hop = (d: Die, k: number) => { d.vh = Math.max(d.vh, 1.2 + Math.min(2.2, k / 900)); };
  function step(dt: number) {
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
        if (sp < 240 || t > 2.8) { d.blend = 0; d.q0 = d.q; }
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
      if (rel < 0) { const k = -rel * 0.85; for (const [e, sg] of [[p, -1], [q, 1]] as [Die, number][]) { if (e.settled) continue; if (e.blend >= 0) { e.blend = -1; } e.vx += sg * nx * k; e.vy += sg * ny * k; hop(e, k); for (let a = 0; a < 3; a++) e.w[a] += (Math.random() - 0.5) * 8; } }
    }
  }
  function frame(now: number) {
    if (dead) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now; t += dt;
    step(dt / 2); step(dt / 2);
    const all = dice.every(d => d.settled); if (all && doneAt === null) doneAt = t;
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = "rgba(6,4,8," + Math.min(1, t / 0.25) * 0.55 + ")"; ctx.fillRect(0, 0, W, H);
    for (const d of dice) drawDie(ctx, d, S);
    if (doneAt !== null) {
      const k = Math.min(1, (t - doneAt) / 0.2), size2 = Math.max(26, Math.min(64, W / 12));
      ctx.save(); ctx.globalAlpha = k; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      // Urteil: passt es nicht in die Breite, umbrechen (ein Wort je Zeile, z. B. „Messy / Critical“) und bei Bedarf verkleinern
      const bs = Math.round(size2 * (0.85 + 0.15 * k)), maxW = W * 0.8; ctx.font = "600 " + bs + "px Georgia, serif";
      let lines = [banner.text], fsz = bs; if (ctx.measureText(banner.text).width > maxW) lines = banner.text.split(" ");
      const widest = () => Math.max(...lines.map(l => ctx.measureText(l).width));
      if (widest() > maxW) { fsz = Math.max(14, bs * maxW / widest()); ctx.font = "600 " + fsz + "px Georgia, serif"; }
      const lh = fsz * 1.05; let y = H * 0.12; ctx.lineWidth = Math.max(3, fsz / 10);
      for (const l of lines) { ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.strokeText(l, W / 2, y); ctx.fillStyle = TONE[banner.tone]; ctx.fillText(l, W / 2, y); y += lh; }
      y += size2 * 0.85 - lh; // Abstand der Zusatzzeile wie bei einzeiligem Urteil, nach unten verschoben um die weiteren Zeilen
      if (detail) { let fs = Math.max(15, Math.min(30, W / 26)); ctx.font = "500 " + fs + "px Georgia, serif"; const wd = ctx.measureText(detail).width; if (wd > W * 0.92) { fs = Math.max(11, fs * W * 0.92 / wd); ctx.font = "500 " + fs + "px Georgia, serif"; }
        ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.strokeText(detail, W / 2, y); ctx.fillStyle = "#e9e3d3"; ctx.fillText(detail, W / 2, y); }
      ctx.restore();
      if (t - doneAt > 0.25) return; // fertig gezeichnet: Bild bleibt stehen, bis erneut geklickt wird
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}
