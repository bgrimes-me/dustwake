// 3D: low-res crunchy renderer, bridge room, six desks with named controls (placeholder art built in code),
// space outside the window, ships, effects, dice cups, cameras and touch input.
// Bryn's .glb files replace placeholders by slot name; controls bind by node name (see docs/bryn-asset-spec.md).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ROLES, ROLE_COLOR, SPECIES, HULLS } from './data.js';
import { hxy, facingAngle, clamp, lerp } from './util.js';

export const S = { renderer: null, scene: null, camera: null, rt: null, post: null, desks: {}, ctl: {}, lamps: {}, needles: {}, bars: {}, screens: {}, hits: [], crew: {}, dice: {}, space: null, ships: {}, fx: [], station: 'commander', scope: false, camPose: null, shake: 0, alert: 0, settings: null, report: {}, overrides: {}, artTemplates: {} };
const MAT = {};
function mat(color, opts = {}) { const k = color + JSON.stringify(opts); return MAT[k] || (MAT[k] = new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts })); }
function box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o)); m.position.set(x, y, z); return m; }
function cyl(rt, rb, h, color, seg = 8, o = {}) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, o)); }

// Desk layout: world position and yaw. Horseshoe facing the window at -Z.
export const DESK_POS = {
  commander: { x: 0, z: 1.5, y: 0.25, yaw: 0 }, helm: { x: -1.15, z: -1.7, y: 0, yaw: 0.12 }, tactical: { x: 1.15, z: -1.7, y: 0, yaw: -0.12 },
  engineer: { x: -2.85, z: -0.25, y: 0, yaw: 0.55 }, comms: { x: 2.85, z: -0.25, y: 0, yaw: -0.55 }, science: { x: -2.6, z: 1.75, y: 0.1, yaw: 0.85 },
};
// Required nodes per desk (the naming contract). The Art Lab checks these.
const COMMON = ['scr_main', 'scr_aux', 'ctl_toggle_ready', 'lmp_ready', 'cam_land', 'cam_port', 'cam_scope', 'dice_spot', 'dice_land', 'seat_operator'];
export const REQUIRED_NODES = {
  commander: ['ctl_lever_execute', 'ctl_cover_execute', 'ctl_rotary_orders', 'ctl_toggle_resolve', 'lmp_station_1', 'lmp_station_2', 'lmp_station_3', 'lmp_station_4', 'lmp_station_5', 'lmp_station_6', 'bar_resolve'],
  helm: ['ctl_lever_throttle', 'ctl_knob_rudder', 'ctl_toggle_evasive', 'ctl_cover_jump', 'ctl_toggle_jumpspool', 'ctl_button_jump', 'lmp_jump'],
  engineer: ['ctl_knob_reactor', 'ctl_slider_engines', 'ctl_slider_weapons', 'ctl_slider_shields', 'ctl_slider_sensors', 'ctl_slider_life', 'ndl_heat', 'ctl_button_purge', 'ctl_toggle_overload_1', 'ctl_toggle_overload_2', 'ctl_toggle_overload_3', 'ctl_toggle_overload_4', 'ctl_toggle_overload_5', 'lmp_overload_1', 'lmp_overload_2', 'lmp_overload_3', 'lmp_overload_4', 'lmp_overload_5'],
  tactical: ['ctl_toggle_arm_1', 'ctl_toggle_arm_2', 'ctl_toggle_arm_3', 'ctl_toggle_arm_4', 'ctl_rotary_tick_1', 'ctl_rotary_tick_2', 'ctl_rotary_tick_3', 'ctl_rotary_tick_4', 'lmp_arm_1', 'lmp_arm_2', 'lmp_arm_3', 'lmp_arm_4', 'ctl_knob_shields'],
  comms: ['ctl_knob_freq', 'ctl_rotary_band', 'ctl_button_hail', 'ctl_button_respond', 'ctl_button_broadcast', 'ctl_toggle_jam', 'lmp_signal'],
  science: ['ctl_knob_sweep', 'ctl_rotary_mode', 'ctl_button_scan', 'ctl_button_probe', 'lmp_scan'],
};
for (const r in REQUIRED_NODES) REQUIRED_NODES[r] = REQUIRED_NODES[r].concat(COMMON);
export const SHIP_NODES = ['hp_1', 'eng_1', 'cmp_reactor', 'cmp_engines', 'cmp_weapons', 'cmp_shields', 'cmp_bridge'];
const DEFAULTS = { knob: { axis: 'y', range: 270, steps: 0 }, rotary: { axis: 'y', range: 150, steps: 6 }, lever: { axis: 'x', range: 60, steps: 0 }, toggle: { axis: 'x', range: 40, steps: 2 }, cover: { axis: 'x', range: 100, steps: 2 }, button: { axis: 'y', range: 0.012, steps: 0 }, slider: { axis: 'z', range: 0.16, steps: 0 } };

// ---------------- placeholder controls ----------------
function ctl(name, type, x, z, o = {}) {
  const g = new THREE.Group(); g.name = name; const d = DEFAULTS[type];
  g.userData = { type, axis: o.axis || d.axis, range: o.range != null ? o.range : d.range, steps: o.steps != null ? o.steps : d.steps };
  const c = o.color || '#c8b48a', big = o.big ? 1.5 : 1;
  if (type === 'knob' || type === 'rotary') {
    const k = cyl(0.032 * big, 0.038 * big, 0.04, type === 'rotary' ? '#2a2622' : '#3a3530', 10); k.position.y = 0.02; g.add(k);
    const p = box(0.008, 0.012, 0.03 * big, c, 0, 0.042, 0.018 * big); g.add(p);
  } else if (type === 'lever') {
    const arm = box(0.022, 0.022, 0.2 * big, '#5a5048', 0, 0.02, 0.1 * big); arm.rotation.x = 0.0; const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03 * big, 6, 4), mat(c)); knob.position.set(0, 0.02, 0.2 * big); g.add(arm, knob);
    g.rotation.x = -0.6; g.userData.restX = -0.6;
  } else if (type === 'toggle') {
    const bat = box(0.02 * big, 0.06 * big, 0.02 * big, c, 0, 0.03 * big, 0); g.add(bat); g.rotation.x = -0.35; g.userData.restX = -0.35;
  } else if (type === 'cover') {
    const lid = box(o.w || 0.09, 0.01, o.d || 0.12, '#a83a2a', 0, 0.06, (o.d || 0.12) / 2, { transparent: true, opacity: 0.85 }); g.add(lid);
  } else if (type === 'button') {
    const b = cyl(0.026 * big, 0.028 * big, 0.022, c, 10); b.position.y = 0.011; g.add(b);
  } else if (type === 'slider') {
    const h = box(0.05, 0.035, 0.03, c, 0, 0.018, 0); g.add(h);
  }
  g.position.set(x, 0, z);
  return g;
}
function bezel(type, x, z, o = {}) { // non-moving bases (slots, rings)
  if (type === 'slider') return box(0.02, 0.006, 0.2, '#151210', x, 0.003, z + 0.08);
  if (type === 'lever') return box(0.05, 0.03, 0.06, '#2a2420', x, 0.015, z);
  return cyl(0.04 * (o.big ? 1.5 : 1), 0.045 * (o.big ? 1.5 : 1), 0.008, '#1c1916', 10);
}
function lamp(name, x, z, r = 0.014) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 4), new THREE.MeshBasicMaterial({ color: '#331a10' })); m.name = name; m.position.set(x, 0.012, z); return m; }
function empty(name, pos, look) {
  const o = new THREE.Object3D(); o.name = name; o.position.copy(pos);
  if (look) { const c = new THREE.PerspectiveCamera(); c.position.copy(pos); c.lookAt(look); o.quaternion.copy(c.quaternion); }
  return o;
}

const LAYOUT = {
  commander: p => { p.push(['ctl_lever_execute', 'lever', 0.25, -0.06, { big: 1, color: '#d84a2a', range: 70 }], ['ctl_cover_execute', 'cover', 0.25, -0.1, { w: 0.1, d: 0.16 }], ['ctl_rotary_orders', 'rotary', -0.12, -0.04, { steps: 6, big: 1 }], ['ctl_toggle_resolve', 'toggle', 0.06, -0.1, { color: '#e8b04a' }]); },
  helm: p => { p.push(['ctl_lever_throttle', 'lever', 0.26, -0.08, { steps: 5, big: 1, color: '#5fd0c8' }], ['ctl_knob_rudder', 'knob', -0.06, -0.04, { steps: 5, big: 1, range: 180 }], ['ctl_toggle_evasive', 'toggle', -0.22, 0.06], ['ctl_toggle_jumpspool', 'toggle', 0.06, 0.07, { color: '#e8b04a' }], ['ctl_cover_jump', 'cover', 0.12, -0.12, { w: 0.08, d: 0.09 }], ['ctl_button_jump', 'button', 0.12, -0.08, { big: 1, color: '#e8b04a' }]); },
  engineer: p => { p.push(['ctl_knob_reactor', 'knob', -0.26, 0.0, { big: 1, steps: 9, color: '#e07a3a' }], ['ctl_button_purge', 'button', -0.26, -0.13, { color: '#d02a20', big: 1 }]); ['engines', 'weapons', 'shields', 'sensors', 'life'].forEach((k, i) => { p.push(['ctl_slider_' + k, 'slider', -0.08 + i * 0.085, -0.14, { steps: 5 }], ['ctl_toggle_overload_' + (i + 1), 'toggle', -0.08 + i * 0.085, 0.1, { color: '#d84a2a' }]); }); },
  tactical: p => { for (let i = 0; i < 4; i++) p.push(['ctl_toggle_arm_' + (i + 1), 'toggle', -0.06 + i * 0.1, 0.07, { color: '#e0504a' }], ['ctl_rotary_tick_' + (i + 1), 'rotary', -0.06 + i * 0.1, -0.07, { steps: 4, range: 120 }]); p.push(['ctl_knob_shields', 'knob', -0.28, -0.02, { steps: 4, big: 1, range: 270, color: '#5fa8d8' }]); },
  comms: p => { p.push(['ctl_knob_freq', 'knob', -0.22, -0.03, { big: 1, range: 720, color: '#b88ae8' }], ['ctl_rotary_band', 'rotary', -0.02, -0.06, { steps: 4, range: 120 }], ['ctl_button_hail', 'button', 0.14, -0.08, { color: '#e8b04a' }], ['ctl_button_respond', 'button', 0.24, -0.08, { color: '#7ed060' }], ['ctl_button_broadcast', 'button', 0.34, -0.08, { color: '#5fa8d8' }], ['ctl_toggle_jam', 'toggle', 0.1, 0.08, { color: '#d84a2a' }]); },
  science: p => { p.push(['ctl_knob_sweep', 'knob', -0.22, -0.03, { big: 1, range: 270, color: '#7ed060' }], ['ctl_rotary_mode', 'rotary', -0.02, -0.06, { steps: 4, range: 120 }], ['ctl_button_scan', 'button', 0.18, -0.06, { big: 1, color: '#7ed060' }], ['ctl_button_probe', 'button', 0.32, 0.04, { color: '#e8b04a' }]); },
};
const LAMPS = {
  commander: () => [1, 2, 3, 4, 5, 6].map(i => ['lmp_station_' + i, -0.3 + i * 0.07, 0.12]),
  helm: () => [['lmp_jump', 0.2, 0.08]], engineer: () => [1, 2, 3, 4, 5].map(i => ['lmp_overload_' + i, -0.08 + (i - 1) * 0.085 + 0.03, 0.12]),
  tactical: () => [1, 2, 3, 4].map(i => ['lmp_arm_' + i, -0.06 + (i - 1) * 0.1 + 0.035, 0.1]), comms: () => [['lmp_signal', -0.05, 0.1]], science: () => [['lmp_scan', 0.18, 0.08]],
};

function buildDesk(role) {
  const g = new THREE.Group(); g.name = 'desk_' + role;
  const col = ROLE_COLOR[role];
  const body = '#6e5c4a', trim = '#45382c';
  g.add(box(1.04, 0.72, 0.5, body, 0, 0.36, 0.02));
  g.add(box(1.08, 0.04, 0.54, trim, 0, 0.74, 0.02));
  g.add(box(1.0, 0.05, 0.03, col, 0, 0.69, -0.24, { emissive: col, emissiveIntensity: 0.15 }));
  // sloped control panel
  const panel = new THREE.Group(); panel.name = 'panel'; panel.position.set(0, 0.78, 0.0); panel.rotation.x = 0.28; g.add(panel);
  panel.add(box(0.98, 0.02, 0.36, '#5a4c40', 0, -0.01, 0));
  // riser with screens
  g.add(box(1.0, 0.5, 0.1, trim, 0, 1.0, 0.24));
  const mkScreen = (name, w, h, x, y, z) => {
    const hous = box(w + 0.05, h + 0.05, 0.06, '#1b1815', x, y, z); g.add(hous);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#ffffff' })); s.name = name; s.position.set(x, y, z - 0.032); s.rotation.y = Math.PI; g.add(s);
  };
  mkScreen('scr_main', 0.45, 0.3, -0.06, 1.04, 0.2);
  mkScreen('scr_aux', 0.2, 0.15, 0.33, 0.98, 0.2);
  if (role === 'engineer') { const gauge = cyl(0.06, 0.06, 0.02, '#d8d0b8', 12); gauge.rotation.x = Math.PI / 2; gauge.position.set(0.33, 1.17, 0.18); g.add(gauge); const n = new THREE.Group(); n.name = 'ndl_heat'; n.position.set(0.33, 1.17, 0.168); n.userData = { axis: 'z', range: 240 }; n.add(box(0.006, 0.05, 0.004, '#c02020', 0, 0.022, 0)); g.add(n); n.rotation.z = 2.1; n.userData.rest = 2.1; }
  if (role === 'commander') { const bg = box(0.04, 0.2, 0.01, '#1a1a1a', 0.33, 1.17, 0.19); g.add(bg); const b = new THREE.Group(); b.name = 'bar_resolve'; b.position.set(0.33, 1.075, 0.183); b.add(box(0.03, 0.19, 0.006, '#e8b04a', 0, 0.095, 0, { emissive: '#e8b04a', emissiveIntensity: 0.6 })); g.add(b); }
  // controls on the panel
  const list = []; LAYOUT[role](list); list.push(['ctl_toggle_ready', 'toggle', -0.4, -0.1, { big: 1, color: '#7ed060' }]);
  for (const [n, t, x, z, o] of list) { if (t !== 'cover') { const b = bezel(t, x, z, o || {}); if (t !== 'slider') b.position.set(x, 0.004, z); panel.add(b); } panel.add(ctl(n, t, x, z, o || {})); }
  for (const [n, x, z] of LAMPS[role]()) panel.add(lamp(n, x, z));
  panel.add(lamp('lmp_ready', -0.4, 0.04, 0.018));
  // dice cup spot, lamp, mug
  const ds = empty('dice_spot', new THREE.Vector3(0.47, 0.76, -0.12)); g.add(ds);
  g.add(empty('dice_land', new THREE.Vector3(0.4, 0.76, -0.2)));
  g.add(empty('seat_operator', new THREE.Vector3(0, 0, -0.6)));
  const mug = cyl(0.03, 0.028, 0.08, '#8a3a2a', 8); mug.position.set(-0.47, 0.8, 0.1); g.add(mug);
  // cameras (Blender-style: look down local -Z). Operator sits at -Z, looks toward +Z (the window, after desk yaw).
  g.add(empty('cam_land', new THREE.Vector3(0, 1.52, -1.0), new THREE.Vector3(0, 0.92, 0.9)));
  g.add(empty('cam_port', new THREE.Vector3(0, 1.74, -0.94), new THREE.Vector3(0, 0.86, 0.42)));
  g.add(empty('cam_scope', new THREE.Vector3(-0.06, 1.04, -0.25), new THREE.Vector3(-0.06, 1.04, 0.2)));
  return g;
}

// ---------------- bridge room ----------------
function buildBridge() {
  const g = new THREE.Group(); g.name = 'bridge';
  const wall = '#5a4c40', dark = '#3a3028', metal = '#7a6e62';
  g.add(box(10, 0.1, 10, '#4a3e34', 0, -0.05, 0));
  g.add(box(2.6, 0.25, 1.8, '#3a322b', 0, 0.125, 1.6)); // commander dais
  g.add(box(10, 0.2, 10, dark, 0, 3.4, 0));
  // window frame: front wall with a hole
  g.add(box(10, 0.8, 0.3, wall, 0, 0.4, -4.2)); g.add(box(10, 0.7, 0.3, wall, 0, 3.05, -4.2));
  g.add(box(1.1, 3.4, 0.3, wall, -4.45, 1.7, -4.2)); g.add(box(1.1, 3.4, 0.3, wall, 4.45, 1.7, -4.2));
  for (let i = -2; i <= 2; i++) g.add(box(0.12, 2.0, 0.18, metal, i * 1.8, 1.8, -4.1));
  g.add(box(7.8, 0.12, 0.25, metal, 0, 0.82, -4.05)); g.add(box(7.8, 0.12, 0.25, metal, 0, 2.72, -4.05));
  // side and back walls
  g.add(box(0.3, 3.4, 10, wall, -4.9, 1.7, 0)); g.add(box(0.3, 3.4, 10, wall, 4.9, 1.7, 0)); g.add(box(10, 3.4, 0.3, wall, 0, 1.7, 4.4));
  // pipes and ribs
  for (let z = -3; z <= 4; z += 1.4) { g.add(box(9.6, 0.14, 0.14, metal, 0, 3.2, z)); }
  for (const x of [-4.6, 4.6]) for (let k = 0; k < 3; k++) { const p = cyl(0.05, 0.05, 9, k ? '#6a4a30' : '#4a5a60', 6); p.rotation.x = Math.PI / 2; p.position.set(x, 0.6 + k * 0.9, 0); g.add(p); }
  // light fixtures (emissive strips)
  for (const x of [-2.4, 2.4]) g.add(box(1.6, 0.04, 0.2, '#ffcf8a', x, 3.28, 0.5, { emissive: '#ffb050', emissiveIntensity: 1 }));
  const lamp = box(0.3, 0.05, 0.3, '#ff3020', 0, 3.25, -1.5, { emissive: '#ff2010', emissiveIntensity: 0.2 }); lamp.name = 'lmp_alert'; g.add(lamp);
  return g;
}

// ---------------- crew figures ----------------
function buildCrew(c) {
  const g = new THREE.Group(); const sp = SPECIES[c.species] || SPECIES.human;
  const T = S.artTemplates;
  if (T['crew_' + c.species]) { g.add(T['crew_' + c.species].clone()); if (T.chair_1) g.add(T.chair_1.clone()); return g; }
  const shirt = new THREE.Color().setHSL(c.look.hue / 360, 0.35, 0.35);
  g.add(box(0.36, 0.45, 0.24, '#' + shirt.getHexString(), 0, 0.82, 0));
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(c.species === 'orrin' ? 0.1 : 0.12, 0), mat(c.look.skin)); head.position.y = 1.2; head.name = 'head'; g.add(head);
  if (c.species === 'vesk') { const h = box(0.05, 0.16, 0.05, c.look.skin, 0, 1.34, 0); g.add(h); }
  if (c.species === 'saelith') { for (const s of [-1, 1]) { const f = box(0.02, 0.12, 0.08, '#8ad0b0', s * 0.12, 1.24, 0); g.add(f); } }
  if (c.look.hat === 1) { const hat = cyl(0.2, 0.2, 0.02, '#5a3a20', 10); hat.position.y = 1.3; g.add(hat); const cr = cyl(0.1, 0.11, 0.1, '#5a3a20', 8); cr.position.y = 1.35; g.add(cr); }
  if (c.look.hat === 2) { const cap = cyl(0.12, 0.13, 0.08, '#2a3a5a', 8); cap.position.y = 1.3; g.add(cap); }
  if (T.chair_1) { g.add(T.chair_1.clone()); return g; }
  // chair
  g.add(box(0.44, 0.06, 0.44, '#2a2420', 0, 0.5, 0)); g.add(box(0.44, 0.5, 0.06, '#3a2a20', 0, 0.78, -0.24)); g.add(cyl(0.03, 0.03, 0.45, '#222', 6).translateY(0.25));
  return g;
}

// ---------------- dice cup ----------------
function buildDice(desk) {
  const spot = desk.getObjectByName('dice_spot'), land = desk.getObjectByName('dice_land');
  const T = S.artTemplates, styles = ['prop_dicecup_1', 'prop_dicecup_2', 'prop_dicecup_3', 'prop_dicecup_4'].filter(k => T[k]);
  let cup; if (styles.length) { cup = T[styles[ROLES.indexOf(desk.name.slice(5)) % styles.length]].clone(); cup.position.copy(spot.position); }
  else { cup = cyl(0.04, 0.032, 0.075, '#8a8070', 8); cup.position.copy(spot.position); cup.position.y += 0.037; }
  desk.add(cup);
  const d20 = T.prop_d20 ? T.prop_d20.clone() : new THREE.Mesh(new THREE.IcosahedronGeometry(0.018, 0), mat('#e8e0c8')); d20.position.copy(spot.position); d20.position.y += 0.06; desk.add(d20);
  return { cup, d20, spot: spot.position.clone(), land: land.position.clone(), t: -1, nat: 0 };
}

// ---------------- space ----------------
function glowTex(inner, outer) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, inner); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; }
let GLOW;
function buildSpace() {
  const g = new THREE.Group(); g.name = 'space';
  GLOW = glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const n = 1400, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 380; const s = Math.sqrt(1 - u * u); pos[i * 3] = r * s * Math.cos(a); pos[i * 3 + 1] = r * u; pos[i * 3 + 2] = r * s * Math.sin(a); const w = 0.5 + Math.random() * 0.5; col[i * 3] = w; col[i * 3 + 1] = w * (0.85 + Math.random() * 0.15); col[i * 3 + 2] = w; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, fog: false })); stars.name = 'stars'; g.add(stars);
  const neb = new THREE.Group(); neb.name = 'nebula';
  for (let i = 0; i < 26; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#6a3a8a', transparent: true, opacity: 0.22, depthWrite: false, fog: false })); const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.5) * 1.2; sp.position.set(Math.cos(a) * 300, Math.sin(e) * 200, Math.sin(a) * 300); sp.scale.setScalar(160 + Math.random() * 220); neb.add(sp); }
  g.add(neb);
  const planet = new THREE.Mesh(new THREE.IcosahedronGeometry(60, 2), new THREE.MeshLambertMaterial({ color: '#8a6a4a', flatShading: true })); planet.name = 'planet'; planet.position.set(-140, 40, -260); g.add(planet);
  const setp = new THREE.Group(); setp.name = 'setpiece'; g.add(setp);
  const shipsG = new THREE.Group(); shipsG.name = 'ships'; g.add(shipsG);
  const fxG = new THREE.Group(); fxG.name = 'fx'; g.add(fxG);
  return g;
}
// Placeholder ship meshes per hull slot (swapped for Bryn's ship_*.glb when present)
function buildShipPlaceholder(slot, color) {
  const g = new THREE.Group(); g.name = slot; const hull = color || '#7a7068';
  const add = (m) => { g.add(m); return m; };
  if (slot === 'ship_raider') { add(box(1.2, 0.6, 4, hull)); add(box(4, 0.15, 1.2, '#8a3a2a', 0, 0, 0.6)); add(box(0.5, 0.5, 1, '#333', 0, 0.4, 0.6)); }
  else if (slot === 'ship_lancer') { add(box(2, 1.2, 6, hull)); add(box(0.4, 0.4, 3, '#555', 0, 0.6, 3)); add(box(5, 0.3, 2, '#5a5a6a', 0, -0.2, 1)); }
  else if (slot === 'ship_warden') { add(box(5, 3, 14, '#6a6a72')); add(box(8, 1, 4, '#5a5a62', 0, 0, 3)); add(box(2, 2, 3, '#444', 0, 2, 2)); }
  else if (slot === 'ship_frigate') { add(box(2.5, 1.5, 9, '#9aa4b0')); add(box(6, 0.3, 2, '#8a949f', 0, 0, 2)); }
  else if (slot === 'ship_yacht') { add(box(1.8, 1, 6, '#c8a050')); add(box(5, 0.2, 1.5, '#d8b060', 0, 0, 1.5)); add(cyl(0.6, 0.6, 1, '#a87830', 6).rotateX(Math.PI / 2).translateY(3)); }
  else if (slot === 'ship_miner') { add(box(2, 1.4, 4, '#b8a060')); const c = cyl(1.2, 1.2, 0.4, '#e07a3a', 10); c.rotation.x = Math.PI / 2; c.position.z = 2.5; add(c); }
  else if (slot === 'ship_tug') { add(box(3, 2, 5, '#8a7a5a')); for (let i = 0; i < 3; i++) add(box(1, 1, 1.6, '#4a8aaa', 0, 0, -3.5 - i * 1.8)); }
  else add(box(2, 1, 4, hull));
  g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(o.material.color).multiplyScalar(0.35); } });
  const eng = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#ffa040', transparent: true, depthWrite: false })); eng.name = 'eng_1'; eng.position.set(0, 0, -2.5); eng.scale.setScalar(2.2); g.add(eng);
  const hp = new THREE.Object3D(); hp.name = 'hp_1'; hp.position.set(0, 0, 2.4); g.add(hp);
  return g;
}
function buildSetpiece(kind) {
  const g = new THREE.Group(); g.name = 'setpiece_' + kind;
  if (kind === 'port' || kind === 'station_post') { const r = new THREE.Mesh(new THREE.TorusGeometry(14, 2.5, 6, 12), mat('#6a6058')); r.rotation.x = 1.2; g.add(r); g.add(cyl(3, 3, 26, '#7a7068', 8)); for (let i = 0; i < 6; i++) { const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#ffcf6a', transparent: true, depthWrite: false })); l.position.set(Math.cos(i) * 14, Math.sin(i) * 5, Math.sin(i) * 14); l.scale.setScalar(3); g.add(l); } }
  else if (kind === 'rig') { g.add(box(30, 8, 8, '#6a5a4a')); g.add(box(8, 30, 8, '#5a4a3a')); for (let i = 0; i < 4; i++) g.add(cyl(3, 3, 12, '#8a6a3a', 8).translateX(-12 + i * 8).translateY(-10)); }
  else if (kind === 'hab') { for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(8 + i * 3, 1.2, 5, 10), mat(['#7a8a6a', '#8a7a5a', '#6a6a7a'][i])); r.rotation.x = 1.3 + i * 0.2; g.add(r); } }
  else if (kind === 'cloud' || kind === 'motes' || kind === 'canisters' || kind === 'squall' || kind === 'ruin') {
    const color = kind === 'motes' ? '#a0e8ff' : kind === 'squall' ? '#a060ff' : kind === 'ruin' ? '#ff8040' : '#80c0ff';
    for (let i = 0; i < 18; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, opacity: kind === 'motes' ? 0.5 : 0.25, depthWrite: false })); sp.position.set((Math.random() - 0.5) * 60, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30); sp.scale.setScalar(kind === 'motes' ? 4 + Math.random() * 6 : 20 + Math.random() * 30); g.add(sp); }
    if (kind === 'canisters') for (let i = 0; i < 6; i++) { const c = cyl(0.8, 0.8, 2.5, '#6a8aaa', 6); c.position.set((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8); c.rotation.set(Math.random() * 3, 0, Math.random() * 3); g.add(c); }
    if (kind === 'ruin') for (let i = 0; i < 5; i++) { const b = box(4, 12, 4, '#3a2a20'); b.position.set((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 20); b.rotation.z = Math.random(); g.add(b); }
    g.userData.spin = kind === 'motes' ? 0.3 : 0.02;
  }
  else if (kind === 'derelict') { const h = box(6, 4, 16, '#4a4440'); h.rotation.set(0.3, 0.8, 0.4); g.add(h); g.add(box(3, 3, 3, '#2a2420', 2, 1, -5)); }
  else if (kind === 'beacon') { g.add(cyl(0.6, 0.6, 6, '#8a7a6a', 6)); const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#ff80c0', transparent: true, depthWrite: false })); l.position.y = 3.5; l.scale.setScalar(5); g.add(l); g.userData.spin = 0.5; }
  else if (kind === 'gate') { for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(20, 0.6, 4, 16), new THREE.MeshBasicMaterial({ color: '#4080c0', transparent: true, opacity: 0.4 - i * 0.06 })); r.position.z = -i * 25; g.add(r); } }
  else if (kind === 'pod') { g.add(cyl(0.8, 0.8, 2, '#c8c0b0', 8)); const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#ff4040', transparent: true, depthWrite: false })); l.scale.setScalar(2); g.add(l); g.userData.blink = l; }
  return g;
}

// ---------------- init ----------------
export function initScene(canvas, settings) {
  S.settings = settings;
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace;
  S.renderer = r;
  const sc = new THREE.Scene(); sc.background = new THREE.Color('#05040a'); S.scene = sc;
  sc.add(new THREE.AmbientLight('#9a8670', 2.0));
  const hemi = new THREE.HemisphereLight('#a0a8e0', '#5a4028', 1.6); sc.add(hemi);
  const win = new THREE.DirectionalLight('#8090ff', 0.9); win.position.set(0, 2, -6); win.target.position.set(0, 0, 2); sc.add(win, win.target);
  const key = new THREE.PointLight('#ffb060', 9, 5, 1.2); key.name = 'key'; sc.add(key); S.key = key;
  const alert = new THREE.PointLight('#ff2010', 0, 9, 1.2); alert.position.set(0, 3, -1); sc.add(alert); S.alertLight = alert;
  const flash = new THREE.PointLight('#ffd0a0', 0, 30, 1); flash.position.set(0, 2, -8); sc.add(flash); S.flash = flash;
  S.bridge = buildBridge(); sc.add(S.bridge);
  S.space = buildSpace(); S.space.position.set(0, 1.8, 0); sc.add(S.space);
  for (const role of ROLES) placeDesk(role, buildDesk(role));
  S.camera = new THREE.PerspectiveCamera(55, 1, 0.05, 1200);
  // low-res render target + post pass (nearest upscale, optional ordered dither)
  S.rt = new THREE.WebGLRenderTarget(16, 16, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  S.post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: S.rt.texture }, res: { value: new THREE.Vector2(1, 1) }, dither: { value: 1 }, levels: { value: 24 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D t;uniform vec2 res;uniform float dither,levels;varying vec2 v;float b(vec2 p){int x=int(mod(p.x,4.)),y=int(mod(p.y,4.));int i=x+y*4;float m[16];m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;for(int k=0;k<16;k++){if(k==i)return m[k]/16.;}return 0.;}void main(){vec4 c=texture2D(t,v);if(dither>0.5){vec3 q=c.rgb*levels+ (b(v*res)-0.5);c.rgb=floor(q+0.5)/levels;}gl_FragColor=c;}',
    depthTest: false, depthWrite: false,
  }));
  S.postScene = new THREE.Scene(); S.postScene.add(S.post); S.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  S.loader = new GLTFLoader();
  resize();
}
function placeDesk(role, desk) {
  const P = DESK_POS[role];
  if (S.desks[role]) { S.scene.remove(S.desks[role]); }
  desk.position.set(P.x, P.y, P.z); desk.rotation.y = Math.PI + P.yaw; // desk +Z faces the window (-Z world)
  S.scene.add(desk); S.desks[role] = desk;
  bindDesk(role, desk);
  desk.updateMatrixWorld(true);
  S.dice[role] = buildDice(desk);
}
// Find named nodes and wire them up (works for placeholders and Bryn's models alike)
function bindDesk(role, desk) {
  S.ctl[role] = {}; S.lamps[role] = {}; S.needles[role] = {}; S.bars[role] = {};
  S.hits = S.hits.filter(h => h.userData.role !== role);
  desk.updateMatrixWorld(true);
  desk.traverse(o => {
    if (o.name.startsWith('ctl_')) {
      const d = DEFAULTS[o.userData.type] || DEFAULTS.button; const u = o.userData;
      const c = { obj: o, type: u.type || 'button', axis: u.axis || d.axis, range: +(u.range != null ? u.range : d.range), steps: +(u.steps != null ? u.steps : d.steps), rest: { p: o.position.clone(), r: o.rotation.clone() }, v: 0, shown: 0 };
      S.ctl[role][o.name] = c;
    }
    else if (o.name.startsWith('lmp_')) { if (o.material) { o.material = o.material.clone(); } S.lamps[role][o.name] = o; }
    else if (o.name.startsWith('ndl_')) S.needles[role][o.name] = o;
    else if (o.name.startsWith('bar_')) S.bars[role][o.name] = o;
    else if (o.name === 'scr_main' || o.name === 'scr_aux') {
      const main = o.name === 'scr_main'; const cv = document.createElement('canvas'); cv.width = main ? 240 : 128; cv.height = main ? 160 : 96;
      const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false;
      o.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      S.screens[role + (main ? '_main' : '_aux')] = { cv, ctx: cv.getContext('2d'), tex, mesh: o };
      o.userData.role = role; o.userData.screen = main ? 'main' : 'aux'; S.hits.push(o);
    }
  });
  // hit proxies: enlarged invisible boxes (use Bryn's hit_ nodes when present)
  for (const name in S.ctl[role]) {
    const c = S.ctl[role][name]; let hit = desk.getObjectByName('hit_' + name.slice(4));
    if (!hit) {
      const bb = new THREE.Box3().setFromObject(c.obj); const sz = bb.getSize(new THREE.Vector3());
      const big = c.type === 'lever' || c.type === 'slider' ? 1.3 : 1.6;
      hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.075, sz.x * big), Math.max(0.08, sz.y * big), Math.max(0.075, sz.z * big)), new THREE.MeshBasicMaterial({ visible: false }));
      // size from the control's own local bounds so the proxy follows its orientation
      const lb = new THREE.Box3(); c.obj.traverse(ch => { if (ch.isMesh) { ch.geometry.computeBoundingBox(); const b2 = ch.geometry.boundingBox.clone(); b2.applyMatrix4(ch.matrix); lb.union(b2); } });
      const ls = lb.getSize(new THREE.Vector3()), lc = lb.getCenter(new THREE.Vector3());
      hit.geometry = new THREE.BoxGeometry(Math.max(0.075, ls.x * big), Math.max(0.08, ls.y * big), Math.max(0.075, ls.z * big));
      hit.position.copy(c.obj.position).add(lc.applyEuler(c.obj.rotation)); hit.quaternion.copy(c.obj.quaternion);
      if (c.type === 'slider') { hit.quaternion.identity(); hit.position.copy(c.rest.p); hit.position.z += c.range / 2; hit.geometry = new THREE.BoxGeometry(0.07, 0.06, c.range + 0.08); }
      if (c.type === 'cover') hit.geometry = new THREE.BoxGeometry(Math.max(0.075, ls.x * 1.3), 0.12, Math.max(0.075, ls.z * 1.3));
      c.obj.parent.add(hit);
    } else hit.visible = false;
    hit.userData.role = role; hit.userData.ctl = name; S.hits.push(hit);
  }
}
export function setBottomInset(px) { if (Math.abs((S.inset || 0) - px) < 6) return; S.inset = px; resize(); }
export function resize() {
  const w = innerWidth, h = Math.max(200, innerHeight - (S.inset || 0)); const short = S.settings ? S.settings.crunch : 360;
  const scale = short / Math.min(w, h); const rw = Math.max(64, Math.round(w * scale)), rh = Math.max(64, Math.round(h * scale));
  S.renderer.setSize(rw, rh, false); S.rt.setSize(rw, rh); S.post.material.uniforms.res.value.set(rw, rh);
  S.renderer.domElement.style.width = w + 'px'; S.renderer.domElement.style.height = h + 'px';
  S.camera.aspect = w / h; S.camera.updateProjectionMatrix(); S.portrait = h > w * 1.05;
  for (const k in S.screens) S.screens[k].dirty = 1;
}

// ---------------- control visuals ----------------
// value: 0..1 for smooth, step index for stepped
export function setCtl(role, name, v) {
  const c = S.ctl[role] && S.ctl[role][name]; if (!c) return; c.v = v;
}
function applyCtl(c, dt) {
  const t = c.steps > 1 ? c.v / (c.steps - 1) : c.v;
  c.shown = lerp(c.shown, t, Math.min(1, dt * 18));
  const o = c.obj, ax = c.axis;
  if (c.type === 'slider' || c.type === 'button') { o.position.copy(c.rest.p); const d = (c.type === 'button' ? -1 : 1) * c.range * c.shown; if (ax === 'x') o.position.x += d; else if (ax === 'y') o.position.y += d; else o.position.z += d; }
  else { const ang = THREE.MathUtils.degToRad(c.range) * c.shown * (c.type === 'knob' || c.type === 'rotary' || c.type === 'cover' ? -1 : 1); o.rotation.copy(c.rest.r); if (ax === 'x') o.rotation.x += ang; else if (ax === 'y') o.rotation.y += ang; else o.rotation.z += ang; }
}
export function setLamp(role, name, color, k = 1) {
  const l = S.lamps[role] && S.lamps[role][name]; if (!l || !l.material) return;
  const m = l.material; const col = color ? new THREE.Color(color) : new THREE.Color('#2a1810');
  if (m.emissive) { m.emissive.copy(color ? col : new THREE.Color(0)); m.emissiveIntensity = k; m.color.copy(col); } else m.color.copy(color ? col.multiplyScalar(k) : col);
}
export function setNeedle(role, name, t) { const n = S.needles[role] && S.needles[role][name]; if (!n) return; const range = THREE.MathUtils.degToRad(n.userData.range || 240); n.rotation.z = (n.userData.rest || 0) - range * clamp(t, 0, 1); }
export function setBar(role, name, t) { const b = S.bars[role] && S.bars[role][name]; if (!b) return; b.scale.y = Math.max(0.001, clamp(t, 0, 1)); }
export function screen(role, which) { return S.screens[role + '_' + which]; }

// ---------------- crew ----------------
export function setCrew(list) { // list: [{role, crew}] for seats to show
  for (const role of ROLES) {
    const c = list[role], cur = S.crew[role];
    if (cur && (!c || cur.userData.id !== c.id)) { S.scene.remove(cur); S.crew[role] = null; }
    if (c && !S.crew[role]) { const g = buildCrew(c); g.userData.id = c.id; const desk = S.desks[role]; const seat = desk.getObjectByName('seat_operator'); const p = seat.getWorldPosition(new THREE.Vector3()); g.position.copy(p); g.rotation.y = desk.rotation.y; S.scene.add(g); S.crew[role] = g; }
  }
  for (const role of ROLES) if (S.crew[role]) S.crew[role].visible = role !== S.station || S.scope;
}

// ---------------- dice ----------------
export function rollDice(role, nat) { const d = S.dice[role]; if (!d) return; d.t = 0; d.nat = nat; d.spin = new THREE.Vector3(Math.random() * 20, Math.random() * 20, Math.random() * 20); }
function updateDice(dt) {
  for (const role in S.dice) {
    const d = S.dice[role]; if (d.t < 0) continue;
    d.t += dt * (S.settings.reduceMotion ? 10 : 1);
    const t = Math.min(1, d.t / 0.9);
    d.cup.rotation.z = t < 0.3 ? Math.sin(d.t * 60) * 0.15 * (1 - t / 0.3) : 0;
    const dest = d.nat === 1 ? d.land.clone().add(new THREE.Vector3(0.05, -0.05, -0.08)) : d.land;
    const p = d.spot.clone().lerp(dest, t); p.y = d.spot.y + 0.02 + Math.sin(t * Math.PI) * (d.nat === 20 ? 0.16 : 0.1) + (d.nat === 1 && t > 0.8 ? -(t - 0.8) * 0.5 : 0);
    d.d20.position.copy(p);
    d.d20.rotation.set(d.spin.x * (1 - t), d.spin.y * (1 - t), d.spin.z * (1 - t));
    if (t >= 1) d.t = -1;
  }
}

// ---------------- space view & ships ----------------
export const SCENE_SLOT = { port: 'station_post', rig: 'rig_refinery', hab: 'settlement_hab', motes: 'setpiece_mote_choir', derelict: 'setpiece_derelict', beacon: 'setpiece_beacon', gate: 'setpiece_passage', pod: 'setpiece_lifepod', ruin: 'setpiece_furnace_ruin', canisters: 'setpiece_canister_drift', squall: 'setpiece_ion_squall', cloud: 'setpiece_frost_cloud' };
let curScene = '', curSector = -1;
export function setSpace(view) { // view: {scene, sectorHue, planet}
  const sp = S.space;
  if (view.sector !== curSector) {
    curSector = view.sector; const hues = ['#6a3a8a', '#3a5a9a', '#9a5a3a', '#3a8a8a', '#8a3a5a'];
    sp.getObjectByName('nebula').children.forEach((s, i) => s.material.color.set(hues[(view.sector + (i % 2)) % hues.length]));
    sp.getObjectByName('planet').material.color.set(['#8a6a4a', '#5a7a9a', '#9a8a6a', '#6a5a7a'][view.sector % 4]);
  }
  if (view.scene !== curScene) {
    curScene = view.scene; const sg = sp.getObjectByName('setpiece'); sg.clear();
    if (view.scene) { const tpl = S.artTemplates[SCENE_SLOT[view.scene]]; const p = tpl ? tpl.clone() : buildSetpiece(view.scene); p.position.set(view.scene === 'gate' ? 0 : 25, -4, -110); sg.add(p); }
  }
}
// ships: [{id, slot, q, r, facing, dead, fled, scanned}] in hex coords (float), me = our ship
export function setShips(list, me) {
  const g = S.space.getObjectByName('ships');
  const keep = new Set();
  const a = facingAngle(me.facing) + (me.turn || 0);
  const fx = Math.cos(a), fy = Math.sin(a);
  const mp = hxy(me.q, me.r);
  for (const s of list) {
    keep.add(s.id);
    let m = S.ships[s.id];
    if (!m) { const tpl = S.artTemplates[s.slot]; m = tpl ? tpl.clone() : buildShipPlaceholder(s.slot); m.scale.setScalar((s.size || 1) * 2.2); g.add(m); S.ships[s.id] = m; }
    const p = hxy(s.q, s.r); const dx = p.x - mp.x, dy = p.y - mp.y;
    const f = dx * fx + dy * fy, rt = -dx * fy + dy * fx; const SC = 24;
    m.position.set(rt * SC, -2 + Math.sin(performance.now() / 900 + s.q) * 0.4, -f * SC);
    const sa = facingAngle(s.facing) + (s.turn || 0) - a; m.rotation.set(0, Math.PI - sa, 0); // nose (+Z, per the asset spec) along its facing
    m.visible = !s.dead && !s.fled;
  }
  for (const id in S.ships) if (!keep.has(id)) { g.remove(S.ships[id]); delete S.ships[id]; }
  // stars/nebula turn with us
  S.space.getObjectByName('stars').rotation.y = a; S.space.getObjectByName('nebula').rotation.y = a;
}
export function shipWorld(id) { if (id === 'p') return new THREE.Vector3(0, -1.5, -4).add(S.space.position); const m = S.ships[id]; return m ? m.getWorldPosition(new THREE.Vector3()) : null; }

// effects
export function tracer(from, to, color = '#ffd080', hit = true, kind = 'shot') {
  if (!from || !to) return;
  const geo = new THREE.BufferGeometry().setFromPoints([from, hit ? to : to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8, 0))]);
  const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true })); S.scene.add(l); S.fx.push({ o: l, t: 0, life: kind === 'lance' ? 0.4 : 0.25 });
  if (kind === 'fan') for (let i = 0; i < 3; i++) tracer(from, to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 0)), color, hit, 'shot');
}
export function burst(pos, size = 6, color = '#ffa040') {
  if (!pos) return;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.copy(pos); s.scale.setScalar(size * 0.3); S.scene.add(s);
  S.fx.push({ o: s, t: 0, life: 0.9, grow: size }); S.flash.intensity = Math.max(S.flash.intensity, size * 2); S.flash.position.copy(pos);
}
function updateFx(dt) {
  for (let i = S.fx.length - 1; i >= 0; i--) {
    const f = S.fx[i]; f.t += dt; const k = f.t / f.life;
    if (f.grow) { f.o.scale.setScalar(f.grow * (0.3 + k)); f.o.material.opacity = 1 - k; } else f.o.material.opacity = 1 - k;
    if (k >= 1) { S.scene.remove(f.o); f.o.geometry && f.o.geometry.dispose(); f.o.material.dispose(); S.fx.splice(i, 1); }
  }
  S.flash.intensity *= Math.pow(0.02, dt);
}

// ---------------- camera ----------------
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
function targetPose() {
  const desk = S.desks[S.station]; desk.updateMatrixWorld();
  if (S.scope) {
    const scr = desk.getObjectByName('scr_main'); const c = scr.getWorldPosition(new THREE.Vector3()); const n = new THREE.Vector3(0, 0, 1).applyQuaternion(scr.getWorldQuaternion(new THREE.Quaternion()));
    const vfov = THREE.MathUtils.degToRad(45), aspect = S.camera.aspect; const w = 0.5, h = 0.34;
    const dist = Math.max(h / 2 / Math.tan(vfov / 2), w / 2 / (Math.tan(vfov / 2) * aspect)) * 1.04;
    const pos = c.clone().add(n.multiplyScalar(dist)); const m = new THREE.Matrix4().lookAt(pos, c, new THREE.Vector3(0, 1, 0));
    return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(m), fov: 45 };
  }
  const cam = desk.getObjectByName(S.portrait ? 'cam_port' : 'cam_land') || desk.getObjectByName('cam_land');
  const pos = cam.getWorldPosition(new THREE.Vector3()), quat = cam.getWorldQuaternion(new THREE.Quaternion());
  return { pos, quat, fov: cam.userData.fov || (S.portrait ? 84 : 52) };
}
function updateCamera(dt, snap) {
  const T = targetPose(); const k = snap ? 1 : Math.min(1, dt * 6);
  S.camera.position.lerp(T.pos, k); S.camera.quaternion.slerp(T.quat, k);
  S.camera.fov = lerp(S.camera.fov, T.fov, k); S.camera.updateProjectionMatrix();
  if (S.shake > 0 && !S.settings.reduceMotion) { S.camera.position.x += (Math.random() - 0.5) * S.shake * 0.05; S.camera.position.y += (Math.random() - 0.5) * S.shake * 0.05; }
  S.shake = Math.max(0, S.shake - dt * 2.5);
  const desk = S.desks[S.station]; S.key.position.copy(desk.localToWorld(new THREE.Vector3(-0.3, 1.6, -0.3)));
}
export function setStation(role, snap) { S.station = role; S.scope = false; if (snap) updateCamera(0, true); }
export function setScope(on) { S.scope = on; }

// ---------------- frame ----------------
let lastT = performance.now(), firstFrame = true;
export function frame(t) {
  const dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
  for (const role in S.ctl) for (const n in S.ctl[role]) applyCtl(S.ctl[role][n], dt);
  updateDice(dt); updateFx(dt); updateCamera(dt, firstFrame); firstFrame = false;
  const sg = S.space.getObjectByName('setpiece'); for (const p of sg.children) { if (p.userData.spin) p.rotation.y += dt * p.userData.spin; if (p.userData.blink) p.userData.blink.visible = (t % 1000) < 500; }
  S.alertLight.intensity = S.alert ? (0.6 + 0.6 * Math.sin(t / 300)) * 2.5 : 0;
  const al = S.bridge.getObjectByName('lmp_alert'); al.material.emissiveIntensity = S.alert ? 0.5 + 0.5 * Math.sin(t / 300) : 0.05;
  for (const role of ROLES) if (S.crew[role]) { const h = S.crew[role].getObjectByName('head'); if (h) h.position.y = 1.2 + Math.sin(t / 700 + role.length) * 0.008; }
  for (const k in S.screens) { const s = S.screens[k]; if (s.dirty) { s.tex.needsUpdate = true; s.dirty = 0; } }
  S.post.material.uniforms.dither.value = S.settings.dither ? 1 : 0;
  S.renderer.setRenderTarget(S.rt); S.renderer.render(S.scene, S.camera);
  S.renderer.setRenderTarget(null); S.renderer.render(S.postScene, S.postCam);
}

// ---------------- input ----------------
const ray = new THREE.Raycaster();
export function pick(clientX, clientY) {
  const r = S.renderer.domElement.getBoundingClientRect();
  const nd = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(nd, S.camera);
  const cand = S.hits.filter(h => h.userData.role === S.station);
  const hits = ray.intersectObjects(cand, false); window.__lastHits = hits.map(h => h.object.userData.ctl || h.object.userData.screen);
  const cv = h => h.object.userData.ctl && S.ctl[h.object.userData.role][h.object.userData.ctl];
  // a closed safety cover wins over what it guards; an open one steps aside
  let hit = hits.find(h => { const c = cv(h); return c && c.type === 'cover' && c.v < 1; }) || hits.find(h => { const c = cv(h); return !(c && c.type === 'cover') || hits.length === 1; }) || hits[0];
  if (!hit) return null;
  const o = hit.object;
  if (o.userData.screen) return { kind: 'screen', role: o.userData.role, which: o.userData.screen, uv: hit.uv };
  const c = S.ctl[o.userData.role][o.userData.ctl];
  return { kind: 'ctl', role: o.userData.role, name: o.userData.ctl, type: c.type, steps: c.steps, v: c.v };
}

// ---------------- Art Lab: load Bryn's .glb by slot ----------------
export async function loadArt(name, buf) {
  const slot = name.replace(/\.glb$/i, '');
  const gltf = await new Promise((res, rej) => S.loader.parse(buf, '', res, rej));
  const root = gltf.scene; root.name = slot;
  root.traverse(o => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) for (const k of ['map', 'emissiveMap']) if (m[k]) { m[k].magFilter = THREE.NearestFilter; m[k].minFilter = THREE.NearestFilter; } } });
  let tris = 0; root.traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  const rep = { slot, tris: Math.round(tris), kb: Math.round(buf.byteLength / 1024), missing: [], found: [], note: '' };
  const role = slot.startsWith('desk_') ? slot.slice(5) : null;
  if (role && REQUIRED_NODES[role]) {
    const ph = buildDesk(role);
    for (const n of REQUIRED_NODES[role]) {
      if (root.getObjectByName(n)) { rep.found.push(n); continue; }
      rep.missing.push(n);
      const src = ph.getObjectByName(n); if (src) { // borrow the placeholder node at its spot
        const wp = new THREE.Matrix4(); src.updateWorldMatrix(true, false); wp.copy(src.matrixWorld);
        src.parent.remove(src); wp.decompose(src.position, src.quaternion, src.scale); root.add(src);
      }
    }
    placeDesk(role, root); rep.note = 'Placed at the ' + role + ' desk.';
  } else if (slot === 'bridge') {
    S.scene.remove(S.bridge); S.bridge = root; if (!root.getObjectByName('lmp_alert')) root.add(new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), mat('#000', { emissive: '#000' }))).name = 'lmp_alert'; S.scene.add(root); rep.note = 'Bridge room replaced.';
  } else {
    S.artTemplates[slot] = root;
    if (slot.startsWith('ship_')) { for (const n of SHIP_NODES) (root.getObjectByName(n) ? rep.found : rep.missing).push(n); for (const id in S.ships) { S.ships[id].parent.remove(S.ships[id]); delete S.ships[id]; } rep.note = 'Used for every ' + slot.slice(5) + ' from now on.'; }
    else if (slot.startsWith('crew_') || slot.startsWith('chair_')) { for (const r in S.crew) if (S.crew[r]) { S.scene.remove(S.crew[r]); S.crew[r] = null; } rep.note = 'Crew rebuilt with this model.'; }
    else if (slot.startsWith('prop_dicecup') || slot === 'prop_d20') { for (const r of ROLES) { const d = S.dice[r]; if (d) { d.cup.parent.remove(d.cup); d.d20.parent.remove(d.d20); } S.dice[r] = buildDice(S.desks[r]); } rep.note = 'Dice cups rebuilt.'; }
    else { curScene = ''; rep.note = 'Stored. Used when this slot appears.'; }
  }
  const budget = role ? 5000 : slot === 'bridge' ? 15000 : slot.startsWith('ship_warden') ? 4000 : slot.startsWith('ship_') ? 1500 : 5000;
  rep.budget = budget; rep.over = rep.tris > budget;
  S.report[slot] = rep; return rep;
}
export function resetDesk(role) { placeDesk(role, buildDesk(role)); }

export function ctlScreenPos(role, name) {
  const c = S.ctl[role][name]; const p = c.obj.getWorldPosition(new THREE.Vector3()).project(S.camera);
  const r = S.renderer.domElement.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
}
