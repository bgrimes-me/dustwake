// Small shared helpers: seeded RNG, hex math, misc.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const uid = () => Math.random().toString(36).slice(2, 10);

// Seeded RNG (mulberry32). State lives in a plain object so it serializes into the save.
export function makeRng(seed) { return { s: seed >>> 0 }; }
export function rnext(r) {
  let t = (r.s = (r.s + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rint = (r, a, b) => a + Math.floor(rnext(r) * (b - a + 1));
export const rpick = (r, arr) => arr[Math.floor(rnext(r) * arr.length)];
export const rchance = (r, p) => rnext(r) < p;
export function rshuffle(r, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnext(r) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function rweighted(r, items, wf) { let tot = 0; for (const it of items) tot += wf(it); let x = rnext(r) * tot; for (const it of items) { x -= wf(it); if (x <= 0) return it; } return items[items.length - 1]; }

// ---- Hex grid (axial, flat-top). Facing 0..5 = direction index into DIRS.
export const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const hkey = (q, r) => q + ',' + r;
export const hdist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
export const hadd = (h, d) => ({ q: h.q + DIRS[d][0], r: h.r + DIRS[d][1] });
export function hxy(q, r) { return { x: 1.5 * q, y: Math.sqrt(3) * (r + q / 2) }; } // y grows "down" on screens
export function hround(fq, fr) {
  let x = fq, z = fr, y = -x - z; let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
  const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry;
  return { q: rx, r: rz };
}
export function pixToHex(x, y) { const q = (2 / 3) * x; const r = (-1 / 3) * x + (Math.sqrt(3) / 3) * y; return hround(q, r); }
export const facingAngle = f => { const p = hxy(DIRS[f][0], DIRS[f][1]); return Math.atan2(p.y, p.x); };
export function angTo(a, b) { const pa = hxy(a.q, a.r), pb = hxy(b.q, b.r); return Math.atan2(pb.y - pa.y, pb.x - pa.x); }
export function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
export const inArena = (h, R) => hdist(h, { q: 0, r: 0 }) <= R;
// Which side of ship `s` a shot from `from` hits: 0 fore, 1 starboard, 2 aft, 3 port
export function hitSide(s, from) {
  const d = angDiff(angTo(s, from), facingAngle(s.facing));
  const a = Math.abs(d);
  if (a <= Math.PI / 4 + 0.01) return 0; if (a >= 3 * Math.PI / 4 - 0.01) return 2; return d > 0 ? 1 : 3;
}
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = n => Math.round(n).toLocaleString('en-US');
