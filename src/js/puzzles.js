// Parametric puzzles (design doc 6.3), generated from the run's seeded RNG so every client and the sim agree.
// Glyph grammar (Comms): an alien language is a word->glyph map plus a word order. Clues are overheard phrases with their
//   meaning; Comms composes a three-glyph reply on the glyph pad (frequency knob picks, RESPOND adds, HAIL clears).
//   Understood replies teach those words for the rest of the run.
// Deduction bench (Science): four candidates with hidden hi/lo readings in four sensor modes. Clues name the readings of
//   the one you want; each SCAN reveals one mode's column (the mode switch picks it); the sweep knob selects a candidate.
import { rint, rshuffle, rpick } from './util.js';

export const WORDS = ['we', 'you', 'they', 'give', 'take', 'go', 'stay', 'peace', 'harm', 'food', 'home', 'cage'];
export const ROLE_OF = w => WORDS.indexOf(w) < 3 ? 0 : WORDS.indexOf(w) < 7 ? 1 : 2; // 0 actor, 1 verb, 2 object
const BY_ROLE = [WORDS.slice(0, 3), WORDS.slice(3, 7), WORDS.slice(7)];
export const LANGS = { motes: 'Mote heat-song', remnant: 'Remnant pulse code', loomers: 'Loomer long-call' };

// 12 glyphs as strokes on a 0..4 grid ([x1,y1,x2,y2]; equal ends = a dot)
export const GLYPHS = [
  [[0, 0, 4, 0], [2, 0, 2, 4]], [[0, 0, 4, 4], [4, 0, 0, 4]], [[2, 0, 4, 4], [4, 4, 0, 4], [0, 4, 2, 0]],
  [[0, 0, 4, 0], [4, 0, 4, 4], [4, 4, 0, 4], [0, 4, 0, 0], [2, 2, 2, 2]], [[0, 0, 1, 4], [1, 4, 2, 0], [2, 0, 3, 4], [3, 4, 4, 0]],
  [[2, 4, 2, 2], [2, 2, 0, 0], [2, 2, 4, 0]], [[0, 1, 4, 1], [0, 3, 4, 3]], [[0, 0, 4, 0], [4, 0, 4, 4], [4, 4, 2, 4]],
  [[2, 0, 4, 2], [4, 2, 2, 4], [2, 4, 0, 2], [0, 2, 2, 0]], [[2, 0, 2, 4], [0, 2, 2, 4], [4, 2, 2, 4]],
  [[0, 1, 0, 1], [2, 1, 2, 1], [4, 1, 4, 1], [0, 4, 4, 4]], [[0, 4, 0, 0], [0, 0, 4, 0], [4, 0, 4, 3], [4, 3, 1, 3], [1, 3, 1, 1]],
];
export function drawGlyph(x, i, X, Y, s, col) {
  const g = GLYPHS[i]; if (!g) return; const k = s / 4; x.strokeStyle = col; x.fillStyle = col; x.lineWidth = Math.max(1, s / 9);
  for (const [a, b, c, d] of g) { if (a === c && b === d) { x.fillRect(X + a * k - 1.5, Y + b * k - 1.5, 3, 3); continue; } x.beginPath(); x.moveTo(X + a * k, Y + b * k); x.lineTo(X + c * k, Y + d * k); x.stroke(); }
}
export function glyphSVG(i, size = 18) {
  const g = GLYPHS[i]; if (!g) return ''; const p = g.map(([a, b, c, d]) => a === c && b === d ? `<rect x="${a - 0.35}" y="${b - 0.35}" width="0.7" height="0.7"/>` : `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`).join('');
  return `<svg class="glyph" width="${size}" height="${size}" viewBox="-0.6 -0.6 5.2 5.2">${p}</svg>`;
}

// ---- languages ----
export function getLang(run, key) {
  run.langs = run.langs || {};
  if (!run.langs[key]) {
    const perm = rshuffle(run.rng, [...Array(12).keys()]);
    const map = {}; WORDS.forEach((w, i) => { map[w] = perm[i]; });
    run.langs[key] = { key, map, order: rshuffle(run.rng, [0, 1, 2]), known: [] };
  }
  return run.langs[key];
}
// triple (actor, verb, object) -> glyphs in the language's order
export const render = (L, t) => L.order.map(role => L.map[t[role]]);
export function parse(L, glyphs) {
  if (!glyphs || glyphs.length !== 3) return null;
  const inv = {}; for (const w in L.map) inv[L.map[w]] = w;
  const t = [null, null, null]; glyphs.forEach((g, p) => { t[L.order[p]] = inv[g]; });
  return t.every((w, r) => w && ROLE_OF(w) === r) ? t : null;
}
export const sameT = (a, b) => a && b && a.every((w, i) => w === b[i]);
// overheard phrases that between them use every word the intents need, in their own slots
export function genClues(rng, L, intents) {
  const need = [...new Set(intents.flatMap(i => i.w))];
  const perRole = [0, 1, 2].map(r => need.filter(w => ROLE_OF(w) === r).length);
  const n = Math.max(3, ...perRole) + 1;
  for (let tries = 0; tries < 60; tries++) {
    const clues = Array.from({ length: n }, () => [null, null, null]);
    for (const w of rshuffle(rng, need)) { const r = ROLE_OF(w); const free = clues.filter(c => !c[r]); if (free.length) rpick(rng, free)[r] = w; }
    for (const c of clues) for (let r = 0; r < 3; r++) if (!c[r]) c[r] = rpick(rng, BY_ROLE[r]);
    const keys = clues.map(c => c.join(' '));
    if (new Set(keys).size < n || clues.some(c => intents.some(i => sameT(c, i.w)))) continue;
    // at least one word must repeat in the same slot so the word order can be worked out
    if (![0, 1, 2].some(r => new Set(clues.map(c => c[r])).size < n)) continue;
    return clues;
  }
  return [['they', 'take', 'cage'], ['we', 'take', 'food'], ['you', 'go', 'home'], ['they', 'give', 'harm']];
}
export function learn(L, words) { for (const w of words) if (!L.known.includes(w)) L.known.push(w); }

// ---- deduction bench ----
export const MODES = ['EM', 'GRAV', 'BIO', 'CHEM'];
export const ADJ = { 1: ['loud on EM', 'heavy on GRAV', 'alive on BIO', 'reactive on CHEM'], 0: ['quiet on EM', 'light on GRAV', 'dead on BIO', 'inert on CHEM'] };
export function genDeduce(rng, n = 4) {
  for (let tries = 0; tries < 200; tries++) {
    const grid = Array.from({ length: n }, () => [0, 1, 2, 3].map(() => rint(rng, 0, 1)));
    const ans = rint(rng, 0, n - 1), clues = [];
    for (const m of rshuffle(rng, [0, 1, 2, 3])) {
      clues.push({ m, v: grid[ans][m] });
      const fits = grid.filter(row => clues.every(c => row[c.m] === c.v)).length;
      if (fits === 1) break;
    }
    const fits = grid.filter(row => clues.every(c => row[c.m] === c.v)).length;
    if (fits === 1 && clues.length >= 2 && clues.length <= 3) return { grid, ans, clues, seen: [0, 0, 0, 0] };
  }
  return { grid: [[1, 0, 1, 0], [1, 1, 0, 0], [0, 0, 1, 1], [1, 0, 0, 1]], ans: 0, clues: [{ m: 0, v: 1 }, { m: 2, v: 1 }, { m: 3, v: 0 }], seen: [0, 0, 0, 0] };
}
export const pickOf = (sweep, n = 4) => Math.max(0, Math.min(n - 1, Math.floor(sweep * n)));
export const deduceSolved = pz => pz.clues.every(c => pz.seen[c.m]);
