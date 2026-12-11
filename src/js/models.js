// Detailed placeholder models: desk dressing per station, the bridge room, the chair, ships, torpedoes,
// encounter set pieces and desk props. Same node names as the asset spec (docs/bryn-asset-spec.md), so these are
// the primitives Bryn models over. Desk frame: operator on +Z, window -Z, +X = operator's right. Ships: nose +Z.
import * as THREE from 'three';
import { mat, box, cyl, post, rodX, rodZ, ball, ring, glow, pipe, row, group, empty } from './kit.js';

const BRASS = '#c8a050', IRON = '#4a4540', DARK = '#221d18', STEEL = '#7a7470', RUST = '#8a4a2a', LEATHER = '#5a3422';

// ---------------- desks ----------------
// Shared furniture detail for every desk, then each station's personality (spec section 4).
export function dressDesk(g, role, col) {
  // cabinet: two recessed doors with pulls, a dark kick plate, louvres on both flanks, rivets on the front corners
  for (const s of [-1, 1]) {
    g.add(box(0.44, 0.46, 0.012, '#5e4e3e', s * 0.25, 0.4, 0.214));
    g.add(box(0.1, 0.016, 0.014, BRASS, s * 0.25 - s * 0.14, 0.52, 0.222));
    g.add(row(5, i => box(0.008, 0.014, 0.34, DARK, s * 0.522, 0.36 + i * 0.045, -0.04)));
    for (const y of [0.1, 0.66]) g.add(rodZ(0.008, 0.008, '#9a8a70', s * 0.5, y, 0.217, 6));
  }
  g.add(box(1.0, 0.07, 0.016, DARK, 0, 0.035, 0.212));
  // padded leading edge under the role strip, and the brass nameplate with the station colour block (no text)
  g.add(rodX(0.018, 1.08, LEATHER, 0, 0.722, 0.335, 6));
  g.add(box(0.18, 0.05, 0.008, BRASS, 0, 0.64, 0.222)); g.add(box(0.04, 0.03, 0.006, col, -0.055, 0.64, 0.227, glow(col, 0.4)));
  g.add(row(3, i => box(0.06 - i * 0.012, 0.004, 0.004, '#6a5530', 0.03, 0.652 - i * 0.011, 0.228)));
  // CRT hood over the screens, side cheeks, bezel screws, and a cable bundle down the back
  g.add(box(1.1, 0.03, 0.2, '#3e3228', 0, 1.335, -0.2)); g.add(box(1.1, 0.012, 0.012, col, 0, 1.322, -0.098, glow(col, 0.3)));
  for (const s of [-1, 1]) g.add(box(0.03, 0.58, 0.2, '#3e3228', s * 0.535, 1.04, -0.2));
  const scr = g.getObjectByName('screens');
  for (const [x, y] of [[-0.3, 0.15], [0.14, 0.15], [-0.3, -0.15], [0.14, -0.15]]) scr.add(box(0.012, 0.012, 0.01, '#9a8a70', x, y, 0.028));
  scr.add(box(0.47, 0.035, 0.06, '#2a2420', -0.08, 0.17, 0.035)); // little visor over the main CRT
  g.add(pipe([[-0.3, 1.2, -0.31], [-0.3, 0.5, -0.33], [-0.32, 0.02, -0.42]], 0.018, '#2a2a2a'));
  g.add(pipe([[-0.26, 1.15, -0.31], [-0.26, 0.45, -0.34], [-0.2, 0.02, -0.44]], 0.012, '#6a2a1a'));
  // desk lamp on the riser's left shoulder: the warm key light
  const lamp = group('', post(0.04, 0.015, IRON, 0, 0, 0, 8), post(0.008, 0.16, STEEL, 0, 0.015, 0), rodZ(0.007, 0.14, STEEL, 0, 0.175, 0.07));
  const shade = cyl(0.02, 0.05, 0.05, '#3a5a3a', 8); shade.position.set(0, 0.16, 0.14); lamp.add(shade); lamp.add(ball(0.016, '#ffe0a0', 0, 0.14, 0.14, 0, glow('#ffc070', 1.4)));
  lamp.position.set(-0.47, 1.35, -0.22); g.add(lamp);
  (STATION[role] || (() => {}))(g, col);
}
const STATION = {
  commander: (g, col) => { // raised and central: brass trim, side wings, a voice pipe to the crew, the log
    g.add(box(1.12, 0.012, 0.012, BRASS, 0, 0.765, 0.348)); g.add(box(1.06, 0.014, 0.014, BRASS, 0, 1.352, -0.1));
    for (const s of [-1, 1]) { g.add(box(0.18, 0.03, 0.42, '#5a4a3a', s * 0.64, 0.7, 0.02)); g.add(box(0.03, 0.66, 0.3, '#4a3c30', s * 0.7, 0.35, 0.0)); g.add(box(0.19, 0.008, 0.43, BRASS, s * 0.64, 0.718, 0.02)); }
    g.add(pipe([[0.64, 0.02, -0.12], [0.64, 0.98, -0.12], [0.6, 1.06, 0.0]], 0.018, '#a08040', 8)); // voice pipe to the crew, kept below the sightline
    const bell = cyl(0.04, 0.018, 0.05, '#a08040', 8); bell.position.set(0.59, 1.08, 0.03); bell.rotation.x = -0.9; g.add(bell);
    g.add(box(0.2, 0.035, 0.15, LEATHER, -0.62, 0.735, 0.06)); g.add(box(0.19, 0.02, 0.14, '#e0d4b0', -0.62, 0.735, 0.062)); g.add(box(0.01, 0.04, 0.152, '#7a2a1a', -0.62, 0.737, 0.06));
    g.add(box(0.12, 0.08, 0.004, col, 0.4, 1.4, -0.29, glow(col, 0.15))); g.add(box(0.13, 0.09, 0.003, BRASS, 0.4, 1.4, -0.292)); // the outfit's colours, low on the hood
  },
  helm: (g, col) => { // a wide flat plotting surface: chart wings, dividers, a brass gyro-compass
    for (const s of [-1, 1]) {
      g.add(box(0.36, 0.03, 0.56, '#5a4a3a', s * 0.74, 0.745, 0.02)); g.add(box(0.03, 0.72, 0.03, IRON, s * 0.88, 0.37, 0.24)); g.add(box(0.03, 0.72, 0.03, IRON, s * 0.88, 0.37, -0.2));
      g.add(box(0.3, 0.003, 0.46, '#d8cca8', s * 0.74, 0.762, 0.02));
      g.add(row(5, i => box(0.29, 0.002, 0.003, '#8a9aa8', s * 0.74, 0.765, -0.18 + i * 0.1))); g.add(row(3, i => box(0.003, 0.002, 0.45, '#8a9aa8', s * 0.74 - 0.1 + i * 0.1, 0.765, 0.02)));
    }
    const dv = group('', box(0.006, 0.004, 0.16, STEEL, -0.02, 0, 0), box(0.006, 0.004, 0.16, STEEL, 0.02, 0, 0)); dv.children[0].rotation.y = 0.2; dv.children[1].rotation.y = -0.2; dv.position.set(-0.72, 0.77, 0.08); g.add(dv);
    g.add(post(0.05, 0.03, IRON, 0.42, 1.35, -0.22, 8)); g.add(ball(0.045, '#2a3a4a', 0.42, 1.43, -0.22, 1)); g.add(ring(0.06, 0.006, BRASS, 0.42, 1.43, -0.22, 12)); const r2 = ring(0.06, 0.006, BRASS, 0.42, 1.43, -0.22, 12); r2.rotation.y = Math.PI / 2; g.add(r2);
  },
  engineer: (g) => { // crowded with gauges and pipe junctions: header pipe, valves, three dials, a pressure tank
    g.add(pipe([[-0.58, 0.02, -0.34], [-0.58, 1.42, -0.34], [0.58, 1.42, -0.34], [0.58, 0.02, -0.34]], 0.026, '#6a5a3a', 8));
    g.add(pipe([[-0.58, 0.9, -0.34], [-0.58, 0.9, 0.1], [-0.58, 0.02, 0.1]], 0.02, '#3a5a6a', 8));
    for (const [x, y, z, ry] of [[-0.58, 1.1, -0.3, 0], [0.58, 1.1, -0.3, 0], [0, 1.42, -0.3, 0], [-0.58, 0.9, -0.05, Math.PI / 2]]) { const w = ring(0.045, 0.008, '#c03020', x, y, z, 10); w.rotation.y = ry; g.add(w); g.add(rodZ(0.006, 0.09, STEEL, x, y, z - 0.01)); }
    for (let i = 0; i < 3; i++) { const x = -0.25 + i * 0.25, dial = rodZ(0.04, 0.02, '#d8d0b8', x, 1.42, -0.22, 10); g.add(dial); g.add(ring(0.04, 0.006, BRASS, x, 1.42, -0.21, 10)); const n = box(0.004, 0.03, 0.003, '#c02020', x + 0.008, 1.43, -0.208); n.rotation.z = -0.6 + i * 0.5; g.add(n); g.add(post(0.008, 0.06, STEEL, x, 1.35, -0.22)); }
    g.add(post(0.09, 0.62, '#7a6040', 0.68, 0, -0.12, 10)); g.add(ball(0.09, '#7a6040', 0.68, 0.62, -0.12, 1)); for (const y of [0.12, 0.5]) { const _m = ring(0.092, 0.01, IRON, 0.68, y, -0.12, 10); _m.rotation.x = Math.PI / 2; g.add(_m); }
    g.add(rodZ(0.035, 0.02, '#d8d0b8', 0.68, 0.45, -0.03, 10));
    g.add(row(3, i => box(0.05, 0.08, 0.04, '#b0382a', -0.68, 0.04 + i * 0.0001, 0.18 - i * 0.07))); // spare fuse boxes on the floor
  },
  tactical: (g, col) => { // armoured and red-trimmed: bolted slabs, hazard edge, a gunsight, an ammo crate
    for (const s of [-1, 1]) { g.add(box(0.05, 0.7, 0.56, '#4a4440', s * 0.56, 0.37, -0.02)); g.add(row(4, i => rodX(0.012, 0.014, '#8a8478', s * 0.59, 0.12 + i * 0.16, 0.2, 6))); g.add(box(0.052, 0.04, 0.57, col, s * 0.56, 0.72, -0.02, glow(col, 0.25))); }
    g.add(box(0.9, 0.34, 0.03, '#4a4440', 0, 0.36, 0.23)); g.add(row(6, i => rodZ(0.012, 0.014, '#8a8478', -0.4 + i * 0.16, 0.5, 0.25, 6)));
    g.add(row(14, i => box(0.075, 0.016, 0.01, i % 2 ? '#1a1414' : '#c03020', -0.49 + i * 0.075, 0.705, 0.352)));
    g.add(ring(0.07, 0.008, col, 0, 1.44, -0.2, 12, glow(col, 0.5))); g.add(box(0.15, 0.004, 0.004, col, 0, 1.44, -0.2)); g.add(box(0.004, 0.15, 0.004, col, 0, 1.44, -0.2)); g.add(post(0.012, 0.04, IRON, 0, 1.35, -0.2));
    g.add(box(0.36, 0.2, 0.22, '#4a5a3a', 0.78, 0.1, 0.05)); g.add(box(0.37, 0.03, 0.23, '#3a4a2a', 0.78, 0.2, 0.05)); g.add(box(0.06, 0.06, 0.005, '#e8d040', 0.78, 0.12, 0.163));
  },
  comms: (g, col) => { // a patch bay with cords, a headset on its hook, a speaker grille
    const bay = group('', box(0.2, 0.5, 0.03, '#3a3430', 0, 0, 0)); bay.position.set(-0.66, 1.0, -0.12); bay.rotation.y = 0.35;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++) bay.add(rodZ(0.01, 0.012, '#0a0a0a', -0.06 + c * 0.06, 0.2 - r * 0.065, 0.016, 6));
    const cord = (a, b, colr) => { const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(...a), new THREE.Vector3((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 0.12, 0.05), new THREE.Vector3(...b)]); return new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.006, 4), mat(colr)); };
    bay.add(cord([-0.06, 0.2, 0.025], [0.06, 0.07, 0.025], '#d04030'), cord([0, 0.135, 0.025], [-0.06, -0.19, 0.025], '#e8c040'), cord([0.06, 0.005, 0.025], [0, -0.125, 0.025], '#4080c0'));
    bay.add(box(0.03, 0.5, 0.06, '#3a3430', -0.115, 0, -0.02)); g.add(bay);
    g.add(post(0.008, 0.18, STEEL, 0.48, 1.35, -0.24)); const band = ring(0.05, 0.007, '#2a2a2a', 0.48, 1.53, -0.2, 10); band.scale.set(1, 1, 1); g.add(band);
    for (const s of [-1, 1]) g.add(rodX(0.028, 0.025, '#3a2a20', 0.48 + s * 0.05, 1.5, -0.2, 8));
    g.add(box(0.2, 0.12, 0.08, '#4a3a2e', 0.24, 1.41, -0.24)); g.add(row(5, i => box(0.16, 0.008, 0.004, '#1a1612', 0.24, 1.37 + i * 0.02, -0.198)));
    g.add(post(0.004, 0.35, STEEL, -0.1, 1.35, -0.28)); g.add(ball(0.012, '#ff6040', -0.1, 1.71, -0.28, 0, glow('#ff4020', 1)));
  },
  science: (g, col) => { // instrument racks, a frost-cage sample jar, a sensor mast
    const rk = new THREE.Group(); rk.position.set(0.7, 0, -0.08);
    for (const s of [-1, 1]) rk.add(box(0.02, 1.3, 0.02, IRON, s * 0.09, 0.65, 0.18), box(0.02, 1.3, 0.02, IRON, s * 0.09, 0.65, -0.18));
    const kit = ['#5a6a5a', '#4a4a5a', '#6a5a4a', '#3a4a4a'];
    for (let i = 0; i < 5; i++) { const y = 0.12 + i * 0.26; rk.add(box(0.2, 0.012, 0.38, '#3a3430', 0, y, 0)); if (i < 4) { rk.add(box(0.16, 0.12, 0.3, kit[i], 0, y + 0.07, 0)); rk.add(row(3, j => box(0.012, 0.012, 0.004, ['#7ed060', '#ffb040', '#5fa8d8'][(i + j) % 3], -0.04 + j * 0.04, y + 0.1, 0.152, glow(['#7ed060', '#ffb040', '#5fa8d8'][(i + j) % 3], 1)))); rk.add(rodZ(0.016, 0.01, '#d8d0b8', 0.05, y + 0.06, 0.152, 8)); } }
    rk.add(post(0.006, 0.4, STEEL, 0, 1.31, 0)); rk.add(ring(0.05, 0.005, STEEL, 0, 1.6, 0, 10)); rk.add(ring(0.035, 0.005, STEEL, 0, 1.68, 0, 10));
    g.add(rk);
    g.add(post(0.04, 0.012, IRON, -0.3, 1.35, -0.22, 8)); g.add(post(0.036, 0.1, '#a8d8e8', -0.3, 1.362, -0.22, 8, { transparent: true, opacity: 0.45 })); g.add(ball(0.022, '#80d0ff', -0.3, 1.41, -0.22, 0, glow('#60c0ff', 1.2))); g.add(post(0.04, 0.012, BRASS, -0.3, 1.462, -0.22, 8));
    g.add(row(4, i => box(0.03, 0.06 + (i % 2) * 0.03, 0.03, ['#6a8a6a', '#8a6a4a', '#5a6a8a', '#7a7a5a'][i], -0.62 + i * 0.04, 0.79, 0.25)));
  },
};

// ---------------- chair (chair_1 placeholder) ----------------
// Origin on the floor under the seat; faces +Z (the game turns it to face the desk). Backrest toward -Z.
export function buildChair() {
  const g = new THREE.Group(); g.name = 'chair_1';
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5, leg = box(0.05, 0.035, 0.3, '#2a2622', Math.sin(a) * 0.14, 0.04, Math.cos(a) * 0.14); leg.rotation.y = a; g.add(leg); g.add(ball(0.025, '#111', Math.sin(a) * 0.28, 0.025, Math.cos(a) * 0.28)); }
  g.add(post(0.035, 0.36, STEEL, 0, 0.05, 0)); g.add(post(0.05, 0.06, '#2a2622', 0, 0.4, 0, 8));
  g.add(box(0.48, 0.07, 0.46, LEATHER, 0, 0.49, 0.01)); g.add(rodX(0.035, 0.48, LEATHER, 0, 0.5, 0.24)); g.add(row(3, i => box(0.004, 0.004, 0.4, '#3a2014', -0.12 + i * 0.12, 0.527, 0.01)));
  g.add(box(0.06, 0.5, 0.04, '#2a2622', 0, 0.72, -0.24)); g.add(box(0.46, 0.5, 0.08, LEATHER, 0, 0.86, -0.27)); g.add(row(3, i => box(0.004, 0.44, 0.004, '#3a2014', -0.12 + i * 0.12, 0.86, -0.228)));
  g.add(row(4, i => ball(0.01, BRASS, -0.2 + (i % 2) * 0.4, 0.66 + Math.floor(i / 2) * 0.38, -0.228)));
  for (const s of [-1, 1]) { g.add(box(0.04, 0.2, 0.04, '#2a2622', s * 0.25, 0.6, -0.02)); g.add(box(0.07, 0.035, 0.3, '#3a2a20', s * 0.25, 0.71, 0.02)); }
  return g;
}

// ---------------- props ----------------
// Dice cups (prop_dicecup_1..4): dented tin cup, cut-down shell casing, leather cup, chipped mug. Origin bottom centre.
export function buildDiceCup(n) {
  const g = new THREE.Group(); g.name = 'prop_dicecup_' + n; let h = 0.075;
  if (n === 1) { g.add(post(0.04, 0.075, '#8a8a84', 0, 0, 0, 8)); { const _m = ring(0.04, 0.004, '#9a9a94', 0, 0.075, 0, 8); _m.rotation.x = Math.PI / 2; g.add(_m); } g.add(box(0.02, 0.02, 0.006, '#6a6a64', 0.03, 0.04, 0.028)); }
  else if (n === 2) { h = 0.08; g.add(post(0.034, 0.08, '#b8902a', 0, 0, 0, 10)); g.add(post(0.037, 0.008, '#a8801a', 0, 0, 0, 10)); { const _m = ring(0.034, 0.003, '#d8b04a', 0, 0.08, 0, 10); _m.rotation.x = Math.PI / 2; g.add(_m); } }
  else if (n === 3) { h = 0.07; const c = cyl(0.042, 0.034, 0.07, '#6a3a20', 8); c.position.y = 0.035; g.add(c); g.add(row(8, i => box(0.004, 0.06, 0.004, '#d8c8a0', Math.sin(i * 0.785) * 0.039, 0.035, Math.cos(i * 0.785) * 0.039))); }
  else { h = 0.08; g.add(post(0.036, 0.08, '#d8d0c0', 0, 0, 0, 10)); const hd = ring(0.022, 0.006, '#d8d0c0', 0.045, 0.045, 0, 8); g.add(hd); g.add(box(0.012, 0.01, 0.014, '#8a7a6a', 0.03, 0.078, 0.022)); g.add(row(3, i => box(0.074, 0.008, 0.074, i === 1 ? '#3a6a8a' : '#d8d0c0', 0, 0.02 + i * 0.012, 0))); }
  g.add(empty('cup_mouth', 0, h, 0)); return g;
}
export function buildMug() { const g = new THREE.Group(); g.name = 'prop_mug'; g.add(post(0.03, 0.08, '#8a3a2a', 0, 0, 0, 8)); g.add(ring(0.02, 0.006, '#8a3a2a', -0.035, 0.045, 0, 8)); g.add(post(0.026, 0.002, '#2a1a10', 0, 0.072, 0, 8)); return g; }
// frost-cage canister: a cold blue core window (lmp_core), banded ends
export function buildCanister() { const g = new THREE.Group(); g.name = 'canister_frostcage'; const b = cyl(0.3, 0.3, 1.6, '#6a7a8a', 8); g.add(b); for (const y of [-0.7, 0.7]) { const r = cyl(0.34, 0.34, 0.14, IRON, 8); r.position.y = y; g.add(r); } const core = cyl(0.18, 0.18, 0.9, '#80d0ff', 6, glow('#60c0ff', 1)); core.scale.set(1.75, 1, 1.75); core.name = 'lmp_core'; g.add(core); return g; }

// ---------------- bridge room ----------------
// Window wall toward -Z (Blender +Y). Desks sit in a horseshoe; the Commander's dais behind them.
export function buildBridgeRoom() {
  const g = new THREE.Group(); g.name = 'bridge';
  const wall = '#5a4c40', dark = '#3a3028', metal = '#7a6e62', plate = '#4a3e34';
  // floor: deck plates with seams and a grating walkway around the horseshoe
  g.add(box(10, 0.1, 10, '#2a241e', 0, -0.06, 0));
  for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) { if (Math.abs(x) <= 1 && z >= 1 && z <= 2) continue; g.add(box(0.96, 0.02, 0.96, (x + z) % 2 ? plate : '#463a30', x, 0.0, z)); }
  for (let i = -3; i <= 3; i++) g.add(box(0.04, 0.025, 2.6, '#1a1612', i * 0.18, 0.0, -0.4));
  // commander's dais: steps, rail posts and a brass rail across the front
  g.add(box(2.6, 0.25, 1.8, '#3a322b', 0, 0.125, 1.6)); g.add(box(2.6, 0.012, 1.8, '#4a4038', 0, 0.256, 1.6));
  g.add(box(1.0, 0.12, 0.3, '#3a322b', 0, 0.06, 0.55)); g.add(box(1.0, 0.01, 0.3, BRASS, 0, 0.125, 0.55));
  // side rails only (the front stays open so the Commander sees the whole bridge), kept low
  for (const s of [-1, 1]) { g.add(rodZ(0.02, 1.6, '#8a7040', s * 1.27, 0.95, 1.65)); for (const z of [0.9, 1.65, 2.4]) { g.add(post(0.022, 0.68, metal, s * 1.27, 0.25, z)); g.add(ball(0.03, '#8a7040', s * 1.27, 0.95, z)); } }
  // ceiling: beams, conduit trays, caged light fixtures
  g.add(box(10, 0.2, 10, dark, 0, 3.5, 0));
  for (let z = -3.6; z <= 4; z += 1.2) g.add(box(9.6, 0.22, 0.16, metal, 0, 3.3, z));
  for (const x of [-3, 3]) g.add(box(0.12, 0.18, 9, '#4a4038', x, 3.25, 0));
  for (const x of [-1.2, 1.2]) { g.add(box(0.3, 0.06, 8.5, '#2e2822', x, 3.36, 0.2)); g.add(pipe([[x, 3.3, -4], [x, 3.3, 4.2]], 0.04, x < 0 ? '#3a5a6a' : '#6a4a30')); }
  for (const [x, z] of [[-2.4, 0.5], [2.4, 0.5], [0, -2.4], [0, 2.6]]) { g.add(box(1.4, 0.05, 0.22, '#ffcf8a', x, 3.24, z, glow('#ffb050', 1))); g.add(row(5, i => box(0.02, 0.08, 0.26, IRON, x - 0.6 + i * 0.3, 3.22, z))); }
  // window wall: heavy frame, struts with bolts, a sill with gauges
  g.add(box(10, 0.85, 0.35, wall, 0, 0.42, -4.2)); g.add(box(10, 0.75, 0.35, wall, 0, 3.1, -4.2));
  g.add(box(1.1, 3.5, 0.35, wall, -4.45, 1.75, -4.2)); g.add(box(1.1, 3.5, 0.35, wall, 4.45, 1.75, -4.2));
  g.add(box(7.9, 0.16, 0.4, metal, 0, 0.84, -4.02)); g.add(box(7.9, 0.16, 0.4, metal, 0, 2.72, -4.02));
  for (const s of [-1, 1]) g.add(box(0.18, 2.0, 0.4, metal, s * 3.9, 1.78, -4.02));
  for (let i = -2; i <= 2; i++) { g.add(box(0.14, 1.9, 0.2, metal, i * 1.6, 1.78, -4.06)); g.add(row(4, k => ball(0.025, '#9a8e80', i * 1.6, 1.0 + k * 0.52, -3.95))); }
  const cross = box(7.8, 0.06, 0.12, metal, 0, 1.78, -4.08); g.add(cross);
  g.add(box(8, 0.06, 0.5, '#4a4038', 0, 0.9, -3.85)); g.add(row(6, i => rodZ(0.06, 0.03, '#d8d0b8', -3 + i * 1.2, 0.72, -4.0, 10)));
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const st = box(0.08, 1.4, 0.08, metal, s * (1.0 + k * 1.2), 3.3, -3.7); st.rotation.x = 0.55; g.add(st); }
  // side walls: ribbed panels, pipe runs with valves, cable trunks
  for (const s of [-1, 1]) {
    g.add(box(0.3, 3.5, 10, wall, s * 4.9, 1.75, 0));
    for (let z = -3.4; z <= 3.8; z += 1.2) { g.add(box(0.08, 3.3, 0.12, metal, s * 4.72, 1.7, z)); g.add(box(0.04, 0.9, 0.9, '#4e4236', s * 4.74, 1.9, z + 0.6)); }
    for (let k = 0; k < 3; k++) { g.add(pipe([[s * 4.6, 0.6 + k * 0.9, -4], [s * 4.6, 0.6 + k * 0.9, 4.2]], 0.05 + k * 0.01, ['#4a5a60', '#6a4a30', '#5a5a4a'][k])); { const _m = ring(0.09, 0.012, '#c03020', s * 4.5, 0.6 + k * 0.9, -1 + k * 1.5, 10); _m.rotation.y = Math.PI / 2; g.add(_m); } }
    g.add(box(0.12, 0.12, 9, '#1a1612', s * 4.7, 3.0, 0));
  }
  // back wall: hatch door with lamp, lockers, a fire extinguisher, a coffee station
  g.add(box(10, 3.5, 0.3, wall, 0, 1.75, 4.4));
  g.add(box(1.3, 2.3, 0.1, '#3a342e', 0, 1.15, 4.22)); g.add(box(1.1, 2.1, 0.06, '#5a5048', 0, 1.1, 4.17)); g.add(rodZ(0.18, 0.04, '#8a8070', 0.3, 1.1, 4.12, 10)); g.add(box(1.1, 0.04, 0.06, '#c8a03a', 0, 0.6, 4.15)); g.add(box(1.1, 0.04, 0.06, '#c8a03a', 0, 1.6, 4.15));
  g.add(box(0.2, 0.1, 0.08, '#30ff70', 0, 2.42, 4.2, glow('#30ff70', 0.8)));
  for (let i = 0; i < 4; i++) { const x = 1.4 + i * 0.5; g.add(box(0.46, 1.9, 0.4, ['#4a5a4a', '#5a5040', '#4a4a5a', '#5a4a40'][i], x, 0.95, 4.02)); g.add(row(3, k => box(0.3, 0.015, 0.01, DARK, x, 1.65 + k * 0.04, 3.815))); g.add(box(0.03, 0.12, 0.02, STEEL, x + 0.16, 1.0, 3.81)); }
  g.add(post(0.08, 0.45, '#c02020', -1.4, 0.9, 4.15, 8)); g.add(box(0.06, 0.08, 0.06, IRON, -1.4, 1.38, 4.15));
  g.add(box(0.9, 0.9, 0.5, '#4a3e34', -2.4, 0.45, 4.0)); g.add(post(0.07, 0.2, '#2a2a2a', -2.55, 0.9, 3.95, 8)); g.add(post(0.04, 0.08, '#8a3a2a', -2.25, 0.9, 3.95, 8));
  // the empty back-right corner: crates of frost-cage paperwork and a spare canister
  g.add(box(0.6, 0.4, 0.5, '#6a5a3a', 3.2, 0.2, 2.6)); g.add(box(0.5, 0.35, 0.45, '#5a4a30', 3.3, 0.58, 2.6)); g.add(box(0.62, 0.04, 0.04, '#3a2a1a', 3.2, 0.25, 2.86));
  const can = buildCanister(); can.scale.setScalar(0.45); can.rotation.z = Math.PI / 2; can.position.set(2.6, 0.16, 3.2); can.getObjectByName('lmp_core').name = 'core'; g.add(can);
  const lamp = box(0.3, 0.06, 0.3, '#ff3020', 0, 3.33, -1.5, { emissive: '#ff2010', emissiveIntensity: 0.2 }); lamp.name = 'lmp_alert'; g.add(lamp); g.add(row(4, i => box(0.02, 0.12, 0.34, IRON, -0.15 + i * 0.1, 3.3, -1.5)));
  return g;
}

// ---------------- ships ----------------
// Nose +Z (Blender -Y). Empties: hp_n muzzles, eng_n exhausts (the game puts a glow there), cmp_* component spots.
// Radiator panels with hot edges on every hull: heat is how ships take punishment (no shields in this setting).
function radiator(g, x, y, z, w, d, edge = '#ff7030', ry = 0) { const p = group('', box(w, 0.04, d, '#2a2a2e', 0, 0, 0), box(w, 0.05, 0.05, edge, 0, 0, d / 2, glow(edge, 0.6)), row(Math.max(2, Math.round(w / 0.25)), i => box(0.03, 0.06, d, '#4a4a50', -w / 2 + (i + 0.5) * w / Math.max(2, Math.round(w / 0.25)), 0, 0))); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); return p; }
function engine(g, n, x, y, z, r, len, color = '#4a4440') { const e = rodZ(r, len, color, x, y, z, 8); g.add(e); g.add(rodZ(r * 0.8, 0.06, '#1a1612', x, y, z - len / 2 - 0.02, 8)); g.add(ring(r, r * 0.15, '#6a6058', x, y, z + len / 2, 8)); g.add(empty('eng_' + n, x, y, z - len / 2 - 0.1)); }
function gun(g, n, x, y, z, len = 0.8, color = '#3a3a3a') { g.add(box(0.3, 0.16, 0.3, '#4a4a4a', x, y, z)); g.add(rodZ(0.05, len, color, x, y + 0.04, z + len / 2, 6)); g.add(empty('hp_' + n, x, y + 0.04, z + len)); }
function comps(g, pos) { for (const k in pos) g.add(empty('cmp_' + k, ...pos[k])); }
export const SHIP_SLOTS = ['ship_hauler', 'ship_raider', 'ship_lancer', 'ship_warden', 'ship_frigate', 'ship_yacht', 'ship_miner', 'ship_tug'];
export function buildShip(slot) {
  const g = new THREE.Group(); g.name = slot;
  if (slot === 'ship_raider') { // scrappy skiff: a ram, a bubble cockpit, mismatched scrap wings, twin pods
    g.add(box(1.0, 0.6, 3.2, '#6a5a4a', 0, 0, 0)); g.add(box(0.7, 0.4, 0.9, '#5a4a3a', 0, -0.05, 2.0)); const ram = cyl(0.0, 0.3, 0.9, '#8a8478', 4); ram.rotation.x = Math.PI / 2; ram.position.z = 2.85; g.add(ram);
    g.add(box(0.6, 0.35, 0.7, '#1a2a3a', 0, 0.42, 0.9, glow('#204060', 0.3))); g.add(box(0.7, 0.06, 0.75, '#4a3a2a', 0, 0.6, 0.9));
    g.add(box(2.0, 0.1, 1.1, RUST, -1.4, 0, -0.3)); g.add(box(1.7, 0.1, 0.9, '#7a7060', 1.25, 0.05, -0.4)); g.add(box(0.5, 0.12, 0.5, '#9a5a3a', 1.6, 0.08, -0.2)); // a patch
    for (const s of [-1, 1]) g.add(box(0.1, 0.5, 0.6, '#5a4a3a', s * 2.2, 0.2, -0.6));
    engine(g, 1, -0.45, 0, -1.9, 0.28, 0.8); engine(g, 2, 0.45, 0, -1.9, 0.28, 0.8);
    gun(g, 1, 0, 0.42, 0.0, 0.9); radiator(g, 0, 0.35, -1.0, 0.8, 0.8);
    comps(g, { reactor: [0, 0, -0.8], engines: [0, 0, -1.9], weapons: [0, 0.4, 0], radiators: [0, 0.35, -1], bridge: [0, 0.4, 0.9] });
  } else if (slot === 'ship_lancer') { // gunship built around a coil lance down the spine; big radiator wings
    g.add(box(1.4, 1.0, 5.0, '#5a5a6a', 0, 0, 0)); g.add(box(1.0, 0.7, 1.4, '#4a4a5a', 0, -0.1, 3.0));
    g.add(rodZ(0.18, 4.0, '#3a3a44', 0, 0.65, 1.8, 8)); g.add(row(5, i => ring(0.26, 0.05, '#b8a0ff', 0, 0.65, 0.6 + i * 0.6, 8, glow('#9070ff', 0.6)))); g.add(empty('hp_1', 0, 0.65, 3.85));
    g.add(box(0.8, 0.6, 1.0, '#4a4a5a', 0, 0.75, -1.2)); g.add(box(0.7, 0.2, 0.3, '#1a2a3a', 0, 0.95, -0.65, glow('#204060', 0.3)));
    for (const s of [-1, 1]) { g.add(box(0.7, 0.5, 2.0, '#4a4a58', s * 1.05, -0.1, 0.2)); gun(g, s < 0 ? 2 : 3, s * 1.05, 0.2, 0.8, 0.7); radiator(g, s * 2.2, 0, -0.6, 2.0, 1.6); }
    engine(g, 1, -0.4, 0, -2.9, 0.34, 0.9); engine(g, 2, 0.4, 0, -2.9, 0.34, 0.9);
    comps(g, { reactor: [0, 0, -1.2], engines: [0, 0, -2.9], weapons: [0, 0.65, 1.8], radiators: [2.2, 0, -0.6], bridge: [0, 0.9, -0.8] });
  } else if (slot === 'ship_warden') { // armoured faction cruiser: stepped decks, four turrets, radiator towers, hangar mouth
    g.add(box(4.0, 2.4, 13, '#6a6a72', 0, 0, 0)); g.add(box(3.0, 1.0, 9, '#5e5e66', 0, 1.6, -1)); g.add(box(1.8, 1.2, 2.6, '#55555d', 0, 2.6, -2.6));
    g.add(box(1.6, 0.3, 0.4, '#1a2a3a', 0, 2.9, -1.3, glow('#204060', 0.3)));
    const prow = cyl(0, 2.0, 3, '#6a6a72', 4); prow.rotation.x = Math.PI / 2; prow.rotation.y = Math.PI / 4; prow.scale.set(1, 1, 0.6); prow.position.set(0, 0, 7.8); g.add(prow);
    g.add(box(2.6, 1.2, 0.2, '#111', 0, -0.4, 6.4)); // hangar mouth
    for (const s of [-1, 1]) { g.add(box(1.2, 1.6, 8, '#5a5a62', s * 2.5, -0.2, -0.5)); g.add(row(8, i => box(1.25, 0.08, 0.06, '#3a3a40', s * 2.5, 0.3, -4 + i))); radiator(g, s * 4.4, 0.6, -2.5, 2.6, 2.4); radiator(g, s * 4.4, -0.6, -2.5, 2.6, 2.4); }
    [[-1.2, 1.3, 3], [1.2, 1.3, 3], [-1.2, 2.2, 0.2], [1.2, 2.2, 0.2]].forEach(([x, y, z], i) => { g.add(post(0.45, 0.25, '#4a4a52', x, y, z, 8)); gun(g, i + 1, x, y + 0.4, z, 1.4); });
    for (let i = 0; i < 4; i++) engine(g, i + 1, -1.5 + i, 0, -7.0, 0.5, 1.2);
    comps(g, { reactor: [0, 0, -3], engines: [0, 0, -7], weapons: [0, 1.8, 2], radiators: [4.4, 0, -2.5], bridge: [0, 2.6, -2.6] });
  } else if (slot === 'ship_frigate') { // old-world military: clean grey, a knife prow, torpedo tubes, a dorsal fin
    g.add(box(2.2, 1.3, 7, '#9aa4b0', 0, 0, 0)); const prow = cyl(0, 1.0, 2.6, '#9aa4b0', 4); prow.rotation.x = Math.PI / 2; prow.rotation.y = Math.PI / 4; prow.scale.set(1.1, 1, 0.65); prow.position.z = 4.7; g.add(prow);
    g.add(box(0.12, 1.4, 3.2, '#8a949f', 0, 1.3, -1.2)); g.add(box(1.2, 0.5, 1.6, '#8a949f', 0, 0.9, 0.6)); g.add(box(1.0, 0.18, 0.2, '#1a2a3a', 0, 1.05, 1.42, glow('#204060', 0.3)));
    g.add(box(2.4, 0.06, 0.08, '#3a5a8a', 0, 0.4, 2.5)); // service stripe
    for (const s of [-1, 1]) { g.add(rodZ(0.22, 1.4, '#6a747f', s * 0.75, -0.3, 3.2, 8)); g.add(rodZ(0.16, 0.05, '#111', s * 0.75, -0.3, 3.92, 8)); radiator(g, s * 1.9, 0, -1.2, 1.6, 2.0, '#ff8040'); }
    g.add(empty('hp_1', -0.75, -0.3, 4.0)); g.add(empty('hp_2', 0.75, -0.3, 4.0)); gun(g, 3, 0, 0.75, 2.0, 0.9);
    engine(g, 1, -0.55, 0, -4.0, 0.42, 1.0, '#7a848f'); engine(g, 2, 0.55, 0, -4.0, 0.42, 1.0, '#7a848f');
    comps(g, { reactor: [0, 0, -1.5], engines: [0, 0, -4], weapons: [0, -0.3, 3.2], radiators: [1.9, 0, -1.2], bridge: [0, 0.9, 0.6] });
  } else if (slot === 'ship_yacht') { // a Baron's armed yacht: gaudy brass, swept fins, an observation dome
    const hull = cyl(0.5, 0.9, 5.2, '#c8a050', 8); hull.rotation.x = Math.PI / 2; g.add(hull); const nose = cyl(0, 0.5, 1.4, '#d8b060', 8); nose.rotation.x = Math.PI / 2; nose.position.z = 3.3; g.add(nose);
    g.add(ball(0.55, '#3a6a8a', 0, 0.55, 0.6, 1, { transparent: true, opacity: 0.7 })); { const _m = ring(0.56, 0.05, '#e8c870', 0, 0.5, 0.6, 12); _m.rotation.x = Math.PI / 2; g.add(_m); }
    for (const s of [-1, 1]) { const fin = box(2.4, 0.08, 1.2, '#d8b060', s * 1.4, 0, -1.4); fin.rotation.y = s * 0.45; g.add(fin); g.add(box(0.1, 0.9, 0.8, '#a87830', s * 2.4, 0.3, -2.0)); radiator(g, s * 1.2, -0.5, -0.6, 1.2, 1.0, '#ffb060'); }
    g.add(box(0.08, 1.0, 1.4, '#a87830', 0, 0.9, -1.8)); g.add(row(6, i => ball(0.07, '#ffe8a0', 0, 0.55, -2.2 + i * 0.85, 0, glow('#ffd080', 1))));
    gun(g, 1, 0, -0.75, 1.2, 0.6, '#8a6a30'); gun(g, 2, 0, 0.55, -0.6, 0.5, '#8a6a30');
    engine(g, 1, 0, 0, -3.0, 0.5, 0.8, '#a87830');
    comps(g, { reactor: [0, 0, -1], engines: [0, 0, -3], weapons: [0, -0.75, 1.2], radiators: [1.2, -0.5, -0.6], bridge: [0, 0.55, 0.6] });
  } else if (slot === 'ship_miner') { // independent mining skiff: boxy cab, the big harvesting coil out front, ore claws
    g.add(box(1.8, 1.3, 2.6, '#b8a060', 0, 0, 0)); g.add(box(1.4, 0.6, 0.6, '#1a2a3a', 0, 0.4, 1.35, glow('#204060', 0.3))); g.add(row(5, i => box(1.82, 0.08, 0.08, i % 2 ? '#2a2a2a' : '#e8c040', 0, -0.55, -1.0 + i * 0.5)));
    for (const s of [-1, 1]) { g.add(post(0.32, 1.6, '#8a7a5a', s * 1.15, -0.8, -0.4, 8)); g.add(pipe([[s * 0.9, -0.4, 1.0], [s * 1.0, -0.5, 1.9], [s * 0.7, -0.5, 2.5]], 0.07, STEEL)); }
    const coil = ring(1.0, 0.16, '#e07a3a', 0, 0, 2.3, 12, glow('#e07a3a', 0.4)); coil.name = 'lmp_coil'; g.add(coil); g.add(row(4, i => { const sp = box(0.06, 0.06, 0.9, IRON, Math.sin(i * 1.57) * 0.75, Math.cos(i * 1.57) * 0.75, 1.85); return sp; }));
    engine(g, 1, 0, 0, -1.7, 0.4, 0.8); radiator(g, 0, 0.8, -0.6, 1.4, 1.0); g.add(empty('hp_1', 0, 0, 2.6));
    comps(g, { reactor: [0, 0, -0.6], engines: [0, 0, -1.7], weapons: [0, 0, 2.3], radiators: [0, 0.8, -0.6], bridge: [0, 0.4, 1.3] });
  } else if (slot === 'ship_tug') { // convoy tug: a heavy block of engine, a tow boom, canister string tow_1..6 behind
    g.add(box(2.8, 2.0, 3.2, '#8a7a5a', 0, 0, 0.6)); g.add(box(1.6, 0.7, 1.0, '#7a6a4a', 0, 1.3, 1.4)); g.add(box(1.4, 0.25, 0.1, '#1a2a3a', 0, 1.4, 1.92, glow('#204060', 0.3)));
    g.add(row(4, i => box(2.85, 0.1, 0.1, i % 2 ? '#2a2a2a' : '#e8c040', 0, -0.8, -0.6 + i * 0.6)));
    for (const s of [-1, 1]) { engine(g, s < 0 ? 1 : 2, s * 1.1, 0, -1.4, 0.6, 1.2); radiator(g, s * 2.1, 0.6, 0.6, 1.4, 1.4); }
    g.add(rodZ(0.12, 2.4, IRON, 0, 0, -2.2, 6)); gun(g, 1, 0, 1.65, 0.8, 0.6);
    for (let i = 0; i < 6; i++) { const t = empty('tow_' + (i + 1), (i % 2 ? 0.7 : -0.7), 0, -3.4 - Math.floor(i / 2) * 1.9); g.add(t); const c = buildCanister(); c.rotation.x = Math.PI / 2; c.scale.setScalar(0.9); c.position.copy(t.position); c.getObjectByName('lmp_core').name = 'core_' + (i + 1); g.add(c); }
    g.add(pipe([[0, 0, -3.3], [-0.7, 0, -3.4], [-0.7, 0, -7.2]], 0.04, '#3a3a3a')); g.add(pipe([[0, 0, -3.3], [0.7, 0, -3.4], [0.7, 0, -7.2]], 0.04, '#3a3a3a'));
    comps(g, { reactor: [0, 0, 0.4], engines: [0, 0, -1.4], weapons: [0, 1.6, 0.8], radiators: [2.1, 0.6, 0.6], bridge: [0, 1.3, 1.4] });
  } else { // ship_hauler, the crew's own ship (seen in the Art Lab and later passes): boxy, cargo-heavy, lovable
    g.add(box(2.2, 1.6, 3.0, '#7a6a58', 0, 0, 2.4)); g.add(box(1.6, 0.5, 0.4, '#1a2a3a', 0, 0.5, 3.95, glow('#204060', 0.3)));
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.add(box(1.4, 1.4, 1.8, ['#8a5a3a', '#4a6a7a', '#7a7a4a'][(i + (s > 0 ? 1 : 0)) % 3], s * 0.75, 0, 0.5 - i * 1.9));
    g.add(box(0.5, 0.5, 6.4, '#5a4c40', 0, 0, -1.2)); engine(g, 1, -0.7, 0, -4.8, 0.55, 1.2); engine(g, 2, 0.7, 0, -4.8, 0.55, 1.2);
    for (const s of [-1, 1]) radiator(g, s * 2.4, 0.4, -1.5, 1.6, 2.4); gun(g, 1, 0, 0.95, 2.4, 0.9); gun(g, 2, 0, -0.95, 2.4, 0.9); g.add(empty('attach_coil', 0, -1.0, 3.6));
    comps(g, { reactor: [0, 0, -3.2], engines: [0, 0, -4.8], weapons: [0, 0.95, 2.4], radiators: [2.4, 0.4, -1.5], bridge: [0, 0.5, 3.5], cargo: [0, 0, -1] });
  }
  return g;
}
// Projectiles in flight (nose +Z): a homing torpedo and a slow slug; the game adds the glow trail.
export function buildProjectile(slot) {
  const g = new THREE.Group(); g.name = slot;
  if (slot === 'proj_torpedo') { g.add(rodZ(0.18, 1.4, '#6a6a5a', 0, 0, 0, 8)); const n = cyl(0, 0.18, 0.5, '#c03020', 8); n.rotation.x = Math.PI / 2; n.position.z = 0.95; g.add(n); for (let i = 0; i < 4; i++) { const f = box(0.04, 0.4, 0.3, '#4a4a40', 0, 0, -0.55); f.rotation.z = i * Math.PI / 2; f.position.set(Math.sin(i * Math.PI / 2) * 0.18, Math.cos(i * Math.PI / 2) * 0.18, -0.55); g.add(f); } g.add(ball(0.2, '#ffb050', 0, 0, -0.8, 0, glow('#ff9030', 1.6))); }
  else { g.add(ball(0.28, '#d0a060', 0, 0, 0, 0, glow('#ffc060', 1.2))); g.children[0].scale.set(0.8, 0.8, 1.8); }
  return g;
}

// ---------------- encounter set pieces ----------------
// Seen ~110 m out through the window. Spec slot names in SET_SLOTS (scene.js SCENE_SLOT).
const RND = (() => { let s = 1234567; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); // fixed look each build
export function buildSetpieceDetail(kind, GLOW) {
  const g = new THREE.Group(); const spr = (color, size, x, y, z, op = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, opacity: op, depthWrite: false })); s.position.set(x, y, z); s.scale.setScalar(size); g.add(s); return s; };
  if (kind === 'barge') { // a floating card barge: a flat hull, a lit dome saloon, strings of lamps
    g.add(box(36, 3, 14, '#6a4a30', 0, 0, 0)); g.add(box(30, 1, 12, '#8a6a40', 0, 2, 0)); g.add(ball(6, '#a07040', 0, 4, 0, 1)); { const _m = ring(6.2, 0.4, BRASS, 0, 4, 0, 14); _m.rotation.x = Math.PI / 2; g.add(_m); }
    for (let i = 0; i < 14; i++) spr(['#ffd060', '#ff6040', '#60ff90'][i % 3], 1.6, -16 + i * 2.5, 3.2, 6.5);
    for (const s of [-1, 1]) g.add(rodZ(1.5, 4, IRON, s * 8, 0, -9, 8)); spr('#ffa040', 6, -8, 0, -11.5); spr('#ffa040', 6, 8, 0, -11.5); g.userData.spin = 0.03;
  } else if (kind === 'rocks') { // a lane of tumbling rocks
    for (let i = 0; i < 14; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(2 + RND() * 5, 0), mat(['#5a5048', '#6a5a4a', '#4a4440'][i % 3])); r.position.set((RND() - 0.5) * 70, (RND() - 0.5) * 24, (RND() - 0.5) * 30); r.rotation.set(RND() * 3, RND() * 3, RND() * 3); r.scale.y = 0.6 + RND() * 0.6; g.add(r); }
    g.userData.spin = 0.02;
  } else if (kind === 'remnant') { // an alien vault: black monoliths in a ring, cold glyph light
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, m = box(3, 16 + (i % 3) * 4, 3, '#1a1c22', Math.cos(a) * 14, 0, Math.sin(a) * 14); m.rotation.y = -a; g.add(m); g.add(box(0.4, 10, 3.1, '#60e0ff', Math.cos(a) * 14, 0, Math.sin(a) * 14, glow('#40d0ff', 1)).rotateY(-a)); }
    g.add(ball(5, '#20242c', 0, 0, 0, 0)); spr('#60e0ff', 18, 0, 0, 0, 0.5); g.userData.spin = 0.05;
  } else if (kind === 'loomer') { // setpiece_leviathan: a great drifting space animal
    const body = new THREE.Group(); for (let i = 0; i < 7; i++) { const s = 7 - Math.abs(i - 2) * 1.2; const seg = ball(Math.max(1.5, s), i % 2 ? '#5a6a7a' : '#4a5a6a', -i * 7, Math.sin(i * 0.7) * 2, 0, 1); seg.scale.set(1.3, 0.8, 1); body.add(seg); }
    for (const s of [-1, 1]) { const fin = box(10, 0.6, 6, '#3a4a5a', -6, 0, s * 8); fin.rotation.x = s * 0.4; fin.rotation.y = s * 0.3; body.add(fin); }
    const tail = box(10, 0.6, 3, '#3a4a5a', -50, 3, 0); tail.rotation.z = 0.3; body.add(tail); body.add(row(10, i => ball(0.6, '#a0f0ff', -i * 4.4, 3 + Math.sin(i) * 1.5, (i % 2 ? 1 : -1) * 3, 0, glow('#80e0ff', 1.5))));
    body.position.x = 20; g.add(body); g.userData.spin = 0.04;
  } else if (kind === 'radio') { // a pirate radio mast on a rock
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(8, 0), mat('#4a4038')); r.scale.y = 0.6; g.add(r);
    g.add(post(0.4, 26, IRON, 0, 3, 0, 6)); for (let i = 0; i < 4; i++) g.add(box(8 - i * 1.5, 0.3, 0.3, IRON, 0, 9 + i * 5, 0));
    for (const [y, ry] of [[14, 0.6], [22, -1.2]]) { const d = cyl(3, 0.5, 1.4, '#8a8478', 10); d.rotation.set(Math.PI / 2, 0, ry); d.position.set(1.5, y, 0); g.add(d); }
    spr('#ff3030', 4, 0, 29.5, 0); g.add(box(4, 3, 4, '#5a4a3a', 3, 5, 2)); g.userData.spin = 0.05;
  } else if (kind === 'convoy') { // a slow convoy: two tugs and their canister strings
    for (const [x, z] of [[-14, 0], [12, -10]]) { const t = buildShip('ship_tug'); t.scale.setScalar(2.2); t.position.set(x, 0, z); t.rotation.y = 1.4; g.add(t); }
    for (let i = 0; i < 6; i++) spr('#80d0ff', 2, -30 + i * 6, -2, 10, 0.6);
  } else if (kind === 'wreck') { // setpiece_wreck_field: torn hull sections, spars and loose canisters
    for (let i = 0; i < 9; i++) { const p = box(4 + RND() * 10, 1 + RND() * 4, 3 + RND() * 8, ['#4a4440', '#5a4c40', '#3a3430'][i % 3], (RND() - 0.5) * 60, (RND() - 0.5) * 20, (RND() - 0.5) * 30); p.rotation.set(RND() * 3, RND() * 3, RND() * 3); g.add(p); }
    for (let i = 0; i < 6; i++) { const c = buildCanister(); c.scale.setScalar(2); c.position.set((RND() - 0.5) * 50, (RND() - 0.5) * 16, (RND() - 0.5) * 20); c.rotation.set(RND() * 3, 0, RND() * 3); c.getObjectByName('lmp_core').name = 'core'; g.add(c); }
    spr('#ff8040', 10, 6, 2, 0, 0.5); g.userData.spin = 0.015;
  } else if (kind === 'port') { // station_post: the frontier trading post, a "saloon in space": hub drum, habitat ring, lit saloon deck, docking arms
    g.add(cyl(6, 6, 12, '#6a6058', 10)); g.add(cyl(7, 7, 1.2, BRASS, 10).translateY(6)); g.add(cyl(7, 7, 1.2, IRON, 10).translateY(-6));
    { const r = ring(17, 1.6, '#7a6e62', 0, 0, 0, 16); r.rotation.x = Math.PI / 2; g.add(r); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = box(11, 0.8, 0.8, IRON, Math.cos(a) * 11.5, 0, Math.sin(a) * 11.5); s.rotation.y = -a; g.add(s); }
    g.add(box(16, 4, 7, '#5a4a3a', 0, 9, 0)); g.add(box(17, 0.6, 8, BRASS, 0, 11.2, 0)); g.add(row(7, i => box(1.4, 1.2, 0.2, '#ffd080', -6 + i * 2, 9.2, 3.55, glow('#ffb050', 1.2))));
    g.add(box(10, 3, 0.4, '#3a2a1a', 0, 14.5, 0)); g.add(box(9, 2.2, 0.5, '#c04030', 0, 14.5, 0.05, glow('#ff4020', 0.6))); // the sign (shapes only)
    for (const s of [-1, 1]) { g.add(box(14, 1.2, 1.2, IRON, s * 13, -4, 0)); g.add(box(2.4, 2.4, 3, '#5a5048', s * 20, -4, 0)); const l = box(0.6, 0.6, 0.6, '#ffcf6a', s * 21.4, -4, 1.6, glow('#ffcf6a', 1.5)); l.name = 'lmp_dock_' + (s < 0 ? 1 : 2); g.add(l); spr('#ffcf6a', 3, s * 21.4, -4, 1.6); }
    g.add(post(0.3, 12, IRON, 0, -18, 0)); spr('#ff3030', 3, 0, -18.5, 0);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; spr(i % 2 ? '#ffcf6a' : '#80d0ff', 2, Math.cos(a) * 17, 0, Math.sin(a) * 17); }
    g.userData.spin = 0.04;
  } else if (kind === 'rig') { // rig_refinery: a baron's mega-rig: truss spine, cracking towers, tank farm, flare stack, docks
    g.add(box(60, 3, 3, IRON, 0, 0, 0)); g.add(box(60, 0.6, 0.6, '#6a5a4a', 0, 2, 2)); g.add(box(60, 0.6, 0.6, '#6a5a4a', 0, -2, -2));
    for (let i = 0; i < 4; i++) { const x = -21 + i * 14; g.add(post(2.6, 18, '#6a5a4a', x, 1.5, 0, 8)); g.add(cyl(3.2, 3.2, 1, BRASS, 8).translateX(x).translateY(19.5)); g.add(row(3, k => cyl(2.8, 2.8, 0.4, RUST, 8).translateX(x).translateY(5 + k * 5))); }
    for (let i = 0; i < 6; i++) { const t = ball(3.2, '#8a8478', -25 + i * 10, -6, 0, 1); g.add(t); g.add(box(0.6, 4, 0.6, IRON, -25 + i * 10, -2.5, 0)); }
    g.add(post(1, 26, IRON, 30, 0, 0, 6)); spr('#ff9030', 10, 30, 27, 0); spr('#ffd060', 5, 30, 26.5, 0);
    const core = box(8, 8, 8, '#80d0ff', -32, 0, 0, glow('#60c0ff', 0.8)); core.name = 'lmp_core'; g.add(core); g.add(box(9, 9, 1, IRON, -32, 0, 4.4)); g.add(box(9, 9, 1, IRON, -32, 0, -4.4));
    for (const s of [-1, 1]) { g.add(box(2, 2, 12, IRON, s * 10, 0, 7)); const d = new THREE.Object3D(); d.name = 'dock_' + (s < 0 ? 1 : 2); d.position.set(s * 10, 0, 13.5); g.add(d); spr('#ffcf6a', 2.5, s * 10, 0, 13.5); }
    for (let i = 0; i < 12; i++) spr(i % 3 ? '#ffcf6a' : '#ff4030', 1.8, -28 + i * 5, 3.2, 1.8);
    g.userData.spin = 0.015;
  } else if (kind === 'hab') { // settlement_hab: patched-together rings on a spine, solar wings, flags
    g.add(post(1.6, 30, '#6a6a5a', 0, -15, 0, 8));
    [[0, 12, '#7a8a6a'], [8, 9, '#8a7a5a'], [-8, 10, '#6a6a7a']].forEach(([y, r, c], i) => { const t = ring(r, 1.4, c, 0, y, 0, 12); t.rotation.x = Math.PI / 2; g.add(t); for (let k = 0; k < 3; k++) { const a = k * 2.1 + i, s = box(r, 0.5, 0.5, IRON, Math.cos(a) * r / 2, y, Math.sin(a) * r / 2); s.rotation.y = -a; g.add(s); } g.add(row(6, k => { const a = k / 6 * Math.PI * 2 + i; return box(2, 1, 2, ['#9a8a6a', '#5a6a5a', '#8a5a4a'][(k + i) % 3], Math.cos(a) * r, y + 1.6, Math.sin(a) * r); })); });
    for (const s of [-1, 1]) { g.add(box(18, 0.2, 6, '#3a4a6a', s * 12, 15, 0)); g.add(box(18.4, 0.3, 0.3, IRON, s * 12, 15.2, 0)); }
    for (const [x, c] of [[-1.5, '#7ec27e'], [1.5, '#e0c060']]) { g.add(post(0.15, 4, IRON, x, 15, 0)); g.add(box(2, 1.2, 0.1, c, x + 1, 18.3, 0)); }
    for (let i = 0; i < 8; i++) spr(i % 2 ? '#a0ff90' : '#ffd080', 2, Math.cos(i) * 12, i % 3 * 8 - 8, Math.sin(i) * 12);
    g.userData.spin = 0.05;
  } else if (kind === 'military') { // station_picket: an old-world checkpoint platform: grey slab, sensor mast, searchlights, gun turrets
    g.add(box(26, 3, 12, '#8a9098', 0, 0, 0)); g.add(box(22, 1, 10, '#6a7078', 0, 2, 0)); g.add(box(8, 5, 6, '#9aa4b0', -4, 5, 0)); g.add(row(5, i => box(1, 0.6, 0.2, '#e0f0ff', -7 + i * 1.5, 6, 3.1, glow('#c0e0ff', 1))));
    g.add(post(0.4, 14, IRON, 6, 2.5, 0)); for (let i = 0; i < 3; i++) g.add(box(5 - i, 0.3, 0.3, IRON, 6, 9 + i * 3, 0)); spr('#ff3030', 3, 6, 16.8, 0);
    for (const s of [-1, 1]) { g.add(cyl(1.6, 1.6, 1.2, '#5a6068', 8).translateX(s * 10).translateY(2.6)); g.add(rodZ(0.25, 4, IRON, s * 10, 3, 2, 6)); const l = box(1, 1, 1, '#ffffff', s * 12, -1.6, 6, glow('#ffffff', 2)); l.name = 'lmp_search_' + (s < 0 ? 1 : 2); g.add(l); spr('#e0f0ff', 6, s * 12, -1.6, 6.6, 0.7); }
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.add(box(2.4, 0.8, 0.8, k % 2 ? '#f0d020' : '#202020', s * (14 + 0), -1, -4.5 + k * 3)); // hazard striped buoys along the lane edge
    g.userData.spin = 0.02;
  } else if (kind === 'derelict') { // setpiece_derelict: a dead hauler, listing, cargo doors open, a torn section, no running lights
    const h = buildShip('ship_hauler'); h.scale.setScalar(2.4); h.rotation.set(0.35, 0.9, 0.5); h.traverse(o => { if (o.isMesh) { o.material = mat('#4a4440'); } }); g.add(h);
    for (let i = 0; i < 6; i++) { const p = box(1 + RND() * 3, 0.3, 1 + RND() * 2, '#3a3430', (RND() - 0.5) * 18, (RND() - 0.5) * 8, (RND() - 0.5) * 12); p.rotation.set(RND() * 3, RND() * 3, RND() * 3); g.add(p); }
    for (let i = 0; i < 3; i++) { const c = buildCanister(); c.scale.setScalar(1.6); c.position.set(6 + i * 3, -2 - i, 4 - i * 2); c.rotation.set(RND() * 3, 0, RND() * 3); c.getObjectByName('lmp_core').name = 'core'; g.add(c); }
    spr('#ff6020', 3, -2, 1, 2, 0.6); g.userData.spin = 0.02;
  } else return null;
  return g;
}
