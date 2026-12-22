// Kiel by Night · Geometrie und Drehungen für die Würfelanimation (reine Funktionen, ohne DOM, Test: tests/dice_anim_test.mjs)
// Ein D10 ist ein fünfseitiges Trapezoeder: zwei Spitzen (oben, unten), zwei Ringe aus je fünf Ecken, zehn Drachenflächen.
// Koordinaten: x nach rechts, y nach unten, z zum Betrachter.
// Zahlen wie auf einem echten D10 (beschriftet 0 bis 9, die 0 zählt als 10): um einen Pol die ungeraden Werte (1, 3, 5, 7, 9),
// um den anderen die geraden (2, 10, 8, 6, 4); gegenüberliegende Flächen ergeben als Ziffern zusammen 9 ((0,9), (1,8), (2,7), (3,6), (4,5)).
// Fläche k oben liegt gegenüber der unteren Fläche (k + 2) mod 5.

export type Vec = [number, number, number];
export type Quat = [number, number, number, number];
export type Mat = [number, number, number, number, number, number, number, number, number]; // Zeilen der 3x3-Matrix, flach
export interface Face { verts: Vec[]; n: Vec; c: Vec; u: Vec; v: Vec }

const C36 = Math.cos(Math.PI / 5), Z0 = (1 - C36) / (1 + C36); // Ringhöhe, damit alle vier Ecken einer Fläche in einer Ebene liegen (Spitze bei z = ±1)
const ang = (deg: number) => deg * Math.PI / 180;
const U = (k: number): Vec => [Math.cos(ang(72 * k)), Math.sin(ang(72 * k)), Z0], L = (k: number): Vec => [Math.cos(ang(72 * k + 36)), Math.sin(ang(72 * k + 36)), -Z0];
const T: Vec = [0, 0, 1], B: Vec = [0, 0, -1];

export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: Vec): Vec => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const scale = (a: Vec, f: number): Vec => [a[0] * f, a[1] * f, a[2] * f];

// Zehn Flächen: verts (4 Ecken), n (Normale nach außen), c (Mittelpunkt), u (Richtung zur nächsten Spitze, in der Flächenebene), v = n × u
export const FACES: Face[] = (() => {
  const quads: { verts: Vec[]; apex: Vec }[] = [];
  for (let k = 0; k < 5; k++) quads.push({ verts: [T, U(k), L(k), U(k + 1)], apex: T });
  for (let k = 0; k < 5; k++) quads.push({ verts: [B, L(k), U(k + 1), L(k + 1)], apex: B });
  return quads.map(q => {
    const mid = (i: number) => q.verts.reduce((s, p) => s + p[i], 0) / 4, c: Vec = [mid(0), mid(1), mid(2)];
    let n = norm(cross(sub(q.verts[1], q.verts[0]), sub(q.verts[2], q.verts[0]))); if (dot(n, c) < 0) n = scale(n, -1);
    const to = sub(q.apex, c), u = norm(sub(to, scale(n, dot(to, n)))), v = cross(n, u);
    return { verts: q.verts, n, c, u, v };
  });
})();

// Wurfwert (1 bis 10) je Fläche: oben 1, 3, 5, 7, 9, unten 2, 10, 8, 6, 4 (gegenüber: Ziffernsumme 9, 0 = 10)
export const FACE_VALUE: number[] = (() => { const v: number[] = []; for (let k = 0; k < 5; k++) v[k] = 2 * k + 1; for (let j = 0; j < 5; j++) { const dgt = 9 - (v[(j + 3) % 5] % 10); v[5 + j] = dgt === 0 ? 10 : dgt; } return v; })();
export const faceIndex = (value: number): number => FACE_VALUE.indexOf(value);

// Quaternionen [w, x, y, z]
export const qmul = (a: Quat, b: Quat): Quat => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
export const qnorm = (q: Quat): Quat => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export function qrand(rand: () => number = Math.random): Quat { const u1 = rand(), u2 = rand() * 2 * Math.PI, u3 = rand() * 2 * Math.PI, a = Math.sqrt(1 - u1), b = Math.sqrt(u1); return [b * Math.cos(u3), a * Math.sin(u2), a * Math.cos(u2), b * Math.sin(u3)]; }
// Drehung q um die Achse w (Weltkoordinaten, Betrag = Winkelgeschwindigkeit) für die Zeit dt
export function qstep(q: Quat, w: Vec, dt: number): Quat { const d = qmul([0, w[0], w[1], w[2]], q); return qnorm([q[0] + 0.5 * dt * d[0], q[1] + 0.5 * dt * d[1], q[2] + 0.5 * dt * d[2], q[3] + 0.5 * dt * d[3]]); }
export function qmat(q: Quat): Mat { // Zeilen der 3x3-Matrix, flach (row-major)
  const [w, x, y, z] = q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}
export const mvec = (m: Mat, p: Vec): Vec => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
export function matq(m: Mat): Quat { // Shepperd
  const t = m[0] + m[4] + m[8]; let w: number, x: number, y: number, z: number;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (m[7] - m[5]) / s; y = (m[2] - m[6]) / s; z = (m[3] - m[1]) / s; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; w = (m[7] - m[5]) / s; x = s / 4; y = (m[1] + m[3]) / s; z = (m[2] + m[6]) / s; }
  else if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; w = (m[2] - m[6]) / s; x = (m[1] + m[3]) / s; y = s / 4; z = (m[5] + m[7]) / s; }
  else { const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; w = (m[3] - m[1]) / s; x = (m[2] + m[6]) / s; y = (m[5] + m[7]) / s; z = s / 4; }
  return qnorm([w, x, y, z]);
}
export function slerp(a: Quat, b: Quat, t: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = [-b[0], -b[1], -b[2], -b[3]]; d = -d; }
  const mix = (f: (x: number, y: number) => number): Quat => [f(a[0], b[0]), f(a[1], b[1]), f(a[2], b[2]), f(a[3], b[3])];
  if (d > 0.9995) return qnorm(mix((x, y) => x + (y - x) * t));
  const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s; return mix((x, y) => x * wa + y * wb);
}

// Lage, in der die Fläche mit dem Wert value (1 bis 10) zum Betrachter zeigt und mit der Spitze nach oben steht:
// R·n = +z, R·u = −y (oben am Bildschirm), R·v = +x. Zeilen von R: v, −u, n.
export function faceUpQuat(value: number): Quat {
  const f = FACES[faceIndex(value)];
  return matq([f.v[0], f.v[1], f.v[2], -f.u[0], -f.u[1], -f.u[2], f.n[0], f.n[1], f.n[2]]);
}
