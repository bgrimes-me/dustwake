// 3D: low-res crunchy renderer, bridge room, six desks with named controls (placeholder art built in code),
// space outside the window, ships, effects, dice cups, cameras and touch input.
// Bryn's .glb files replace placeholders by slot name; controls bind by node name (see docs/bryn-asset-spec.md).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ROLES, ROLE_COLOR, SPECIES, HULLS } from './data.js';
import { hxy, facingAngle, clamp, lerp } from './util.js';

export const S = { minis: {}, layouts: {}, deskSig: {}, renderer: null, scene: null, camera: null, rt: null, post: null, desks: {}, ctl: {}, lamps: {}, needles: {}, bars: {}, screens: {}, hits: [], crew: {}, dice: {}, space: null, ships: {}, fx: [], station: 'commander', scope: false, camPose: null, shake: 0, alert: 0, settings: null, report: {}, overrides: {}, artTemplates: {} };
import { mat, box, cyl, mergeStatic } from './kit.js';
import { BASE, SKILLS, element, defaultPanel, cellCenter, GRID } from './skills.js';
import { dressDesk, buildBridgeRoom, buildChair, buildShip, buildProjectile, buildSetpieceDetail, buildDiceCup, buildMug } from './models.js';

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
  engineer: ['ctl_knob_reactor', 'ctl_slider_engines', 'ctl_slider_weapons', 'ctl_slider_radiators', 'ctl_slider_sensors', 'ctl_slider_life', 'ndl_heat', 'ctl_button_purge', 'ctl_toggle_overload_1', 'ctl_toggle_overload_2', 'ctl_toggle_overload_3', 'ctl_toggle_overload_4', 'ctl_toggle_overload_5', 'lmp_overload_1', 'lmp_overload_2', 'lmp_overload_3', 'lmp_overload_4', 'lmp_overload_5'],
  tactical: ['ctl_toggle_arm_1', 'ctl_toggle_arm_2', 'ctl_toggle_arm_3', 'ctl_toggle_arm_4', 'ctl_rotary_tick_1', 'ctl_rotary_tick_2', 'ctl_rotary_tick_3', 'ctl_rotary_tick_4', 'lmp_arm_1', 'lmp_arm_2', 'lmp_arm_3', 'lmp_arm_4', 'ctl_knob_vanes'],
  comms: ['ctl_knob_freq', 'ctl_rotary_band', 'ctl_button_hail', 'ctl_button_respond', 'ctl_button_broadcast', 'ctl_toggle_jam', 'lmp_signal'],
  science: ['ctl_knob_sweep', 'ctl_rotary_mode', 'ctl_button_scan', 'ctl_button_probe', 'lmp_scan'],
};
for (const r in REQUIRED_NODES) REQUIRED_NODES[r] = REQUIRED_NODES[r].concat(COMMON);
export const SHIP_NODES = ['hp_1', 'eng_1', 'cmp_reactor', 'cmp_engines', 'cmp_weapons', 'cmp_radiators', 'cmp_bridge'];
// Control motion contract (docs/bryn-asset-spec.md 3.1). `axis` is named in BLENDER local axes (z = up out of the panel,
// y = away from the operator, x = to the operator's right), because that is where Bryn sets it. The rest pose is the minimum.
// Knobs/rotaries turn clockwise seen from above; levers/toggles tip away from the operator; covers lift; buttons press in;
// sliders push away from the operator.
const DEFAULTS = { knob: { axis: 'z', range: 270, steps: 0 }, rotary: { axis: 'z', range: 150, steps: 6 }, lever: { axis: 'x', range: 60, steps: 0 }, toggle: { axis: 'x', range: 40, steps: 2 }, cover: { axis: 'x', range: 100, steps: 2 }, button: { axis: 'z', range: 0.012, steps: 0 }, slider: { axis: 'y', range: 0.16, steps: 0 } };
// Blender local axis -> glTF/three local vector (the exporter maps Blender (x, y, z) to (x, z, -y))
const AXIS = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 0, -1), z: new THREE.Vector3(0, 1, 0) };
const ROT_SIGN = -1; // rotations go clockwise looking down the axis (negative, right-hand rule)
const MOVE_SIGN = { button: -1, slider: 1 };

// ---------------- placeholder desks ----------------
// Desk frame (glTF/three): origin on the floor at the desk's center, +Y up, operator on the +Z side (Blender -Y, the side
// Blender's Front view shows), window toward -Z, +X to the operator's right. Controls sit on a panel sloped up toward the screens.
export const DESK = { top: 0.76, panelW: 0.94, panelD: 0.38, panelTilt: 0.3, panelFront: 0.2, lip: 0.015, screenTilt: 0.14 };
const rad = THREE.MathUtils.degToRad;
const PANEL = '#5a4c40', BEZEL = '#1c1916', GUARD = '#8a8070';

function ctl(name, type, x, z, o = {}) {
  const g = new THREE.Group(); g.name = name; const d = DEFAULTS[type];
  const range = o.range != null ? o.range : d.range, steps = o.steps != null ? o.steps : d.steps;
  g.userData = { type, axis: o.axis || d.axis, range, steps };
  const c = o.color || '#c8b48a', big = o.big ? 1.5 : 1;
  if (type === 'knob' || type === 'rotary') {
    // knob: round grip with a notch; rotary: skirted base with a chicken-head pointer. Pointer along -Z (12 o'clock), and the
    // rest pose turns it anticlockwise by `rest0` (default half the range) so the middle of the range points straight ahead.
    if (type === 'knob') { const k = cyl(0.03 * big, 0.034 * big, 0.04, '#3a3530', 10); k.position.y = 0.02; g.add(k); g.add(box(0.008, 0.008, 0.028 * big, c, 0, 0.042, -0.014 * big)); }
    else { const k = cyl(0.03 * big, 0.034 * big, 0.016, '#2a2622', 10); k.position.y = 0.008; g.add(k); g.add(box(0.016, 0.03, 0.07 * big, '#2a2622', 0, 0.03, -0.012 * big)); g.add(box(0.017, 0.006, 0.02, c, 0, 0.046, -0.04 * big)); }
    g.rotation.y = rad(o.rest0 != null ? o.rest0 : range < 360 ? range / 2 : 0);
  } else if (type === 'lever') { // hinge at the panel, arm up, leaning toward the operator at rest; tips away by `range`
    const L = (o.len || 0.2) * big; g.add(box(0.022, L, 0.022, '#5a5048', 0, L / 2, 0)); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03 * big, 6, 4), mat(c)); knob.position.y = L; g.add(knob);
    g.rotation.x = rad(range * 0.35); // the panel's own slope adds to this lean
  } else if (type === 'toggle') { // bat up from the hinge, leaning toward the operator (off); flips away (on)
    g.add(box(0.016 * big, 0.055 * big, 0.016 * big, '#b8b0a0', 0, 0.0275 * big, 0)); g.add(box(0.024 * big, 0.022 * big, 0.024 * big, c, 0, 0.058 * big, 0));
    g.rotation.x = rad(range / 2);
  } else if (type === 'cover') { // hood hinged at its far edge, reaching toward the operator over what it guards; lifts away
    const w = o.w || 0.1, dd = o.d || 0.1, h = o.h || 0.05, m = { transparent: true, opacity: 0.6 }, col = '#c83a2a';
    g.add(box(w, 0.008, dd, col, 0, h, dd / 2, m), box(0.008, h, dd, col, -w / 2, h / 2, dd / 2, m), box(0.008, h, dd, col, w / 2, h / 2, dd / 2, m), box(w, h, 0.008, col, 0, h / 2, dd, m));
    g.add(cyl(0.006, 0.006, w + 0.02, '#4a4038', 6).rotateZ(Math.PI / 2)); // hinge pin
  } else if (type === 'button') {
    const b = cyl(0.026 * big, 0.028 * big, 0.022, c, 10); b.position.y = 0.011; g.add(b);
  } else if (type === 'slider') { // cap at the near end of its slot; pushes away from the operator
    g.add(box(0.05, 0.03, 0.026, c, 0, 0.015, 0)); g.add(box(0.05, 0.006, 0.03, '#e8dcc0', 0, 0.033, 0));
  }
  g.position.set(x, 0, z);
  return g;
}
// non-moving parts under a control: bezel rings, slots, tick marks, switch guards
function fixtures(t, x, z, o = {}) {
  const out = [], big = o.big ? 1.5 : 1, d = DEFAULTS[t], range = o.range != null ? o.range : d.range, steps = o.steps != null ? o.steps : d.steps;
  const at = (m, y = 0) => { m.position.x += x; m.position.y += y; m.position.z += z; out.push(m); return m; };
  if (t === 'slider') at(box(0.018, 0.006, range + 0.03, '#0e0c0a', 0, 0.003, -range / 2));
  else if (t === 'lever') { at(box(0.06, 0.014, 0.11, BEZEL, 0, 0.007, 0)); at(box(0.014, 0.015, 0.08, '#0a0908', 0, 0.008, 0)); } // gate the arm swings in
  else if (t === 'cover') { /* none */ }
  else if (t === 'toggle') { at(cyl(0.022 * big, 0.026 * big, 0.012, BEZEL, 6), 0.006); if (o.guard) for (const s of [-1, 1]) at(box(0.008, 0.05 * big, 0.05 * big, GUARD, s * 0.026 * big, 0.025 * big, 0)); }
  else { const r = (t === 'button' ? 0.034 : 0.042) * big; at(cyl(r, r + 0.004, 0.008, BEZEL, 10), 0.004); }
  if ((t === 'knob' || t === 'rotary') && (steps > 1 || o.ticks)) { // tick marks for each click position
    const n = steps > 1 ? steps : o.ticks, rest0 = o.rest0 != null ? o.rest0 : range < 360 ? range / 2 : 0, r = 0.052 * big;
    for (let i = 0; i < n; i++) { const a = rad(rest0 - i * range / Math.max(1, n - 1)); const tk = box(0.006, 0.004, 0.014, '#d8d0b8', -Math.sin(a) * r, 0.002, -Math.cos(a) * r); tk.rotation.y = a; at(tk); }
  }
  return out;
}
function lamp(name, x, z, r = 0.014) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#331a10' })); m.name = name; m.position.set(x, 0.004, z); return m;
}
function empty(name, pos, look) {
  const o = new THREE.Object3D(); o.name = name; o.position.copy(pos);
  if (look) { const c = new THREE.PerspectiveCamera(); c.position.copy(pos); c.lookAt(look); o.quaternion.copy(c.quaternion); }
  return o;
}

// Panel coordinates: x across the panel (+ = operator's right, |x| <= 0.47), z down the slope (+ = toward the operator,
// |z| <= 0.19), y out of the surface. Controls come as ELEMENTS on a 9x3 grid of 10 cm cells (skills.js): the station's
// base kit plus one element per learned skill, placed where the crewmember put them. Element origin = its centre on
// the panel surface; Bryn can replace any element with el_<id>.glb.
const INST_TILT = -0.9; // instrument faces lean back toward the operator
export function buildElement(role, id) {
  const E = element(role, id); if (!E) return null;
  const g = new THREE.Group(); g.name = 'el_' + id;
  const T = S.artTemplates['el_' + id];
  if (T) { g.add(T.clone()); return g; }
  // a plate under skill elements so they read as fitted later, in the station colour
  if (E.skill) { const w = E.w * GRID.cell - 0.012, d = E.h * GRID.cell - 0.012; g.add(box(w, 0.004, d, '#4a3e34', 0, 0.002, 0)); g.add(box(w, 0.005, 0.006, ROLE_COLOR[role], 0, 0.003, d / 2 - 0.003, { emissive: ROLE_COLOR[role], emissiveIntensity: 0.3 })); }
  for (const [n, t, x, z, o] of E.parts) { for (const f of fixtures(t, x, z, o || {})) g.add(f); g.add(ctl(n, t, x, z, o || {})); }
  for (const [n, x, z, r] of E.lamps || []) g.add(lamp(n, x, z, r || 0.014));
  if (E.inst) {
    const w = E.w * GRID.cell, hold = new THREE.Group(); hold.position.set(0, 0.035, 0.005); hold.rotation.x = INST_TILT; g.add(hold);
    g.add(box(Math.min(0.05, w * 0.5), 0.03, 0.03, '#2e2822', 0, 0.015, -0.008)); // stand
    if (E.inst === 'gauge') {
      const face = cyl(0.036, 0.036, 0.012, '#d8d0b8', 12); face.rotation.x = Math.PI / 2; hold.add(face);
      const rim = cyl(0.041, 0.041, 0.016, '#6a5530', 12); rim.rotation.x = Math.PI / 2; rim.position.z = -0.003; hold.add(rim);
      for (let i = 0; i < 5; i++) { const a = 2.1 - i * (THREE.MathUtils.degToRad(240) / 4); const tk = box(0.003, 0.008, 0.002, '#2a2420', -Math.sin(a) * 0.028, Math.cos(a) * 0.028, 0.007); tk.rotation.z = a; hold.add(tk); }
      const n = new THREE.Group(); n.name = 'ndl_sk_' + id; n.position.z = 0.008; n.userData = { axis: 'y', range: 240, rest: 2.1 }; n.add(box(0.004, 0.03, 0.003, '#c02020', 0, 0.013, 0)); n.rotation.z = 2.1; hold.add(n);
    } else {
      const sw = w - 0.025, sh = 0.05;
      hold.add(box(sw + 0.02, sh + 0.02, 0.03, '#1b1815', 0, 0, -0.012));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ color: '#203020' })); scr.name = 'scr_sk_' + id; scr.position.z = 0.0035; hold.add(scr);
    }
  }
  return g;
}
// mount elements onto a desk's pnl_grid by layout { id: [col, row] }
function mountElements(desk, role, layout) {
  const grid = desk.getObjectByName('pnl_grid'); if (!grid) return;
  for (const id in layout) {
    const E = element(role, id); if (!E) continue; const el = buildElement(role, id); if (!el) continue;
    const c = cellCenter(layout[id][0], layout[id][1], E.w, E.h); el.position.set(c.x, 0, c.z); grid.add(el);
  }
}
// prism under the sloped panel: a box whose corners are moved onto a side profile [front-bottom, front-top, back-top, back-bottom]
// given as desk [z, y] pairs, extruded across x (avoids pulling ExtrudeGeometry into the bundle)
function wedge(w, pts) {
  const geo = new THREE.BoxGeometry(w, 1, 1), pa = geo.attributes.position;
  for (let i = 0; i < pa.count; i++) { const front = pa.getZ(i) > 0, up = pa.getY(i) > 0; const [z, y] = pts[front ? (up ? 1 : 0) : (up ? 2 : 3)]; pa.setY(i, y); pa.setZ(i, z); }
  geo.computeVertexNormals(); return geo;
}

export function buildDesk(role, layout) { const g = buildDeskShell(role); mountElements(g, role, layout || defaultPanel(role)); return g; }
export function buildDeskShell(role) {
  const g = new THREE.Group(); g.name = 'desk_' + role;
  const col = ROLE_COLOR[role], body = '#6e5c4a', trim = '#45382c', D = DESK;
  // cabinet, desktop with a knee overhang toward the operator, role-colour edge strip facing the operator
  g.add(box(1.04, D.top - 0.04, 0.5, body, 0, (D.top - 0.04) / 2, -0.04));
  g.add(box(1.1, 0.04, 0.64, trim, 0, D.top - 0.02, 0.02));
  g.add(box(1.1, 0.024, 0.012, col, 0, D.top - 0.022, 0.346, { emissive: col, emissiveIntensity: 0.35 }));
  // sloped control panel: low edge toward the operator, rising toward the screens
  const a = D.panelTilt, fy = D.top + D.lip, dz = D.panelD * Math.cos(a), dy = D.panelD * Math.sin(a);
  g.add(new THREE.Mesh(wedge(D.panelW - 0.01, [[D.panelFront, D.top], [D.panelFront, fy - 0.014], [D.panelFront - dz, fy + dy - 0.014], [D.panelFront - dz, D.top]]), mat(trim))); // just under the plate
  const panel = new THREE.Group(); panel.name = 'panel'; panel.position.set(0, fy + dy / 2, D.panelFront - dz / 2); panel.rotation.x = a; g.add(panel);
  panel.add(box(D.panelW, 0.012, D.panelD, PANEL, 0, -0.006, 0));
  // riser with the screens, tilted back a little for reading
  g.add(box(1.04, 0.56, 0.12, trim, 0, D.top + 0.28, -0.24));
  const scr = new THREE.Group(); scr.name = 'screens'; scr.position.set(0, 1.08, -0.17); scr.rotation.x = -D.screenTilt; g.add(scr);
  const mkScreen = (name, w, h, x, y) => {
    scr.add(box(w + 0.05, h + 0.05, 0.05, '#1b1815', x, y, 0));
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#ffffff' })); s.name = name; s.position.set(x, y, 0.026); scr.add(s);
  };
  mkScreen('scr_main', 0.45, 0.3, -0.08, 0);
  mkScreen('scr_aux', 0.2, 0.15, 0.3, -0.06);
  if (role === 'engineer') { const gauge = cyl(0.06, 0.06, 0.02, '#d8d0b8', 12); gauge.rotation.x = Math.PI / 2; gauge.position.set(0.3, 0.12, 0.01); scr.add(gauge); const n = new THREE.Group(); n.name = 'ndl_heat'; n.position.set(0.3, 0.12, 0.022); n.userData = { axis: 'y', range: 240 }; n.add(box(0.006, 0.05, 0.004, '#c02020', 0, 0.022, 0)); scr.add(n); n.rotation.z = 2.1; n.userData.rest = 2.1; }
  if (role === 'commander') { scr.add(box(0.2, 0.05, 0.012, '#1a1a1a', 0.3, 0.12, 0.01)); const b = new THREE.Group(); b.name = 'bar_resolve'; b.position.set(0.21, 0.12, 0.018); b.rotation.z = -Math.PI / 2; b.add(box(0.03, 0.18, 0.006, '#e8b04a', 0, 0.09, 0, { emissive: '#e8b04a', emissiveIntensity: 0.6 })); scr.add(b); }
  // the mounting grid: elements are placed on it from the crewmember's layout (pnl_grid is the contract node)
  const grid = new THREE.Object3D(); grid.name = 'pnl_grid'; panel.add(grid);
  for (let i = 1; i < GRID.cols; i++) panel.add(box(0.002, 0.001, GRID.rows * GRID.cell, '#4e4136', -GRID.cols * GRID.cell / 2 + i * GRID.cell, 0.0005, 0)); // faint seams between cells
  // dice cup on the shelf at the operator's right hand; the d20 lands toward the middle. Mug on the left.
  g.add(empty('dice_spot', new THREE.Vector3(0.46, D.top, 0.25)));
  g.add(empty('dice_land', new THREE.Vector3(0.36, D.top, 0.29)));
  g.add(empty('seat_operator', new THREE.Vector3(0, 0, 0.62)));
  const mug = buildMug(); mug.position.set(-0.46, D.top, 0.25); g.add(mug);
  dressDesk(g, role, col);
  // cameras (look down their local -Z, like Blender cameras): behind the seat, looking over the panel at the window
  g.add(empty('cam_land', new THREE.Vector3(0, 1.52, 1.0), new THREE.Vector3(0, 0.92, -0.9)));
  g.add(empty('cam_port', new THREE.Vector3(0, 1.74, 0.94), new THREE.Vector3(0, 0.86, -0.42)));
  g.add(empty('cam_scope', new THREE.Vector3(-0.08, 1.12, 0.32), new THREE.Vector3(-0.08, 1.08, -0.17)));
  return g;
}

// ---------------- bridge room ----------------
export function buildBridge() { return buildBridgeRoom(); }

// ---------------- crew figures ----------------
let CHAIR = null;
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
  g.add(CHAIR ? CHAIR.clone() : (CHAIR = mergeStatic(buildChair())).clone());
  return g;
}

// ---------------- dice cup ----------------
function buildDice(desk) {
  const spot = desk.getObjectByName('dice_spot'), land = desk.getObjectByName('dice_land');
  const T = S.artTemplates, styles = ['prop_dicecup_1', 'prop_dicecup_2', 'prop_dicecup_3', 'prop_dicecup_4'].filter(k => T[k]);
  let cup; if (styles.length) { cup = T[styles[ROLES.indexOf(desk.name.slice(5)) % styles.length]].clone(); cup.position.copy(spot.position); }
  else { cup = buildDiceCup(ROLES.indexOf(desk.name.slice(5)) % 4 + 1); cup.position.copy(spot.position); }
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
// Placeholder ship meshes per hull slot (swapped for Bryn's ship_*.glb when present). Built once per slot, merged, cloned.
const SHIP_TPL = {};
export function buildShipPlaceholder(slot, merged) {
  if (merged && SHIP_TPL[slot]) return SHIP_TPL[slot].clone();
  const g = slot.startsWith('proj_') ? buildProjectile(slot) : buildShip(slot);
  if (merged) {
    g.traverse(o => { if (o.isMesh && !o.material.transparent && o.material.emissive && o.material.emissive.getHex() === 0) { o.material = mat(o.material.color.getStyle(), { emissive: o.material.color.clone().multiplyScalar(0.35) }); } });
    g.traverse(o => { if (o.name.startsWith('eng_') && !o.isSprite) { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#ffa040', transparent: true, depthWrite: false })); e.scale.setScalar(slot === 'ship_warden' ? 3 : 1.8); o.add(e); } });
    mergeStatic(g); SHIP_TPL[slot] = g; return g.clone();
  }
  return g;
}
// far-off placeholder pieces get a little self-light so they read against the black (the export keeps the plain colours)
function liftDark(g) { g.traverse(o => { if (o.isMesh && o.material.emissive && o.material.emissive.getHex() === 0) o.material = mat(o.material.color.getStyle(), { emissive: o.material.color.clone().multiplyScalar(0.4) }); }); }
export function buildSetpiece(kind, lit) {
  const det = buildSetpieceDetail(kind, GLOW); if (det) { det.name = SCENE_SLOT[kind] || 'setpiece_' + kind; if (lit) liftDark(det); mergeStatic(det); return det; }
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
  S.bridge = mergeStatic(buildBridge()); sc.add(S.bridge);
  S.space = buildSpace(); S.space.position.set(0, 1.8, 0); sc.add(S.space);
  for (const role of ROLES) placeDesk(role, mergeStatic(buildDesk(role)));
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
  if (S.desks[role]) { const old = S.desks[role]; S.scene.remove(old); old.traverse(o => { if (o.isMesh) { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m && m.map && m.map.isCanvasTexture) m.map.dispose(); } }); }
  desk.position.set(P.x, P.y, P.z); desk.rotation.y = P.yaw; // desk -Z (its window side) faces the window (-Z world)
  S.scene.add(desk); S.desks[role] = desk;
  bindDesk(role, desk);
  desk.updateMatrixWorld(true);
  S.dice[role] = buildDice(desk);
}
// Find named nodes and wire them up (works for placeholders and Bryn's models alike)
function bindDesk(role, desk) {
  S.ctl[role] = {}; S.lamps[role] = {}; S.needles[role] = {}; S.bars[role] = {}; S.minis[role] = {};
  S.hits = S.hits.filter(h => h.userData.role !== role);
  desk.updateMatrixWorld(true);
  desk.traverse(o => {
    if (o.name.startsWith('ctl_')) {
      const d = DEFAULTS[o.userData.type] || DEFAULTS.button; const u = o.userData;
      const type = DEFAULTS[u.type] ? u.type : 'button', axis = AXIS[u.axis] ? u.axis : d.axis;
      const c = { obj: o, type, axis, vec: AXIS[axis], range: +(u.range != null ? u.range : d.range), steps: +(u.steps != null ? u.steps : d.steps), rest: { p: o.position.clone(), q: o.quaternion.clone() }, v: 0, shown: 0 };
      S.ctl[role][o.name] = c;
    }
    else if (o.name.startsWith('lmp_')) { if (o.material) { o.material = o.material.clone(); } S.lamps[role][o.name] = o; }
    else if (o.name.startsWith('ndl_')) S.needles[role][o.name] = o;
    else if (o.name.startsWith('bar_')) S.bars[role][o.name] = o;
    else if (o.name.startsWith('scr_sk_')) {
      const id = o.name.slice(7), cv = document.createElement('canvas'), wide = (SKILLS[id] && SKILLS[id].w > 1); cv.width = wide ? 128 : 64; cv.height = 40;
      const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false;
      o.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); S.minis[role][id] = { cv, ctx: cv.getContext('2d'), tex, text: null };
    }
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
      hit.position.copy(c.obj.position).add(lc.applyQuaternion(c.obj.quaternion)); hit.quaternion.copy(c.obj.quaternion);
      if (c.type === 'slider') { hit.quaternion.copy(c.rest.q); hit.position.copy(c.rest.p).addScaledVector(c.vec.clone().applyQuaternion(c.rest.q), MOVE_SIGN.slider * c.range / 2); hit.geometry = new THREE.BoxGeometry(0.07, 0.06, c.range + 0.08); }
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
const _ax = new THREE.Vector3(), _qa = new THREE.Quaternion();
function applyCtl(c, dt) {
  const v = c.pin != null ? c.pin : c.v, t = c.steps > 1 ? v / (c.steps - 1) : v; // pin: inspection override (tools/test/inspect.cjs)
  c.shown = lerp(c.shown, t, Math.min(1, dt * 18));
  const o = c.obj;
  if (MOVE_SIGN[c.type]) { o.position.copy(c.rest.p).addScaledVector(_ax.copy(c.vec).applyQuaternion(c.rest.q), MOVE_SIGN[c.type] * c.range * c.shown); }
  else o.quaternion.copy(c.rest.q).multiply(_qa.setFromAxisAngle(c.vec, ROT_SIGN * THREE.MathUtils.degToRad(c.range) * c.shown)); // about its own local axis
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
    if (c && !S.crew[role]) { const g = buildCrew(c); g.userData.id = c.id; const desk = S.desks[role]; const seat = desk.getObjectByName('seat_operator'); const p = seat.getWorldPosition(new THREE.Vector3()); g.position.copy(p); g.rotation.y = desk.rotation.y + Math.PI; /* crew face their desk */ S.scene.add(g); S.crew[role] = g; }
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
    const dest = d.nat === 1 ? d.land.clone().add(new THREE.Vector3(-0.02, -0.06, 0.1)) : d.land;
    const p = d.spot.clone().lerp(dest, t); p.y = d.spot.y + 0.02 + Math.sin(t * Math.PI) * (d.nat === 20 ? 0.16 : 0.1) + (d.nat === 1 && t > 0.8 ? -(t - 0.8) * 0.5 : 0);
    d.d20.position.copy(p);
    d.d20.rotation.set(d.spin.x * (1 - t), d.spin.y * (1 - t), d.spin.z * (1 - t));
    if (t >= 1) d.t = -1;
  }
}

// ---------------- space view & ships ----------------
export const SCENE_SLOT = { port: 'station_post', rig: 'rig_refinery', hab: 'settlement_hab', motes: 'setpiece_mote_choir', derelict: 'setpiece_derelict', beacon: 'setpiece_beacon', gate: 'setpiece_passage', pod: 'setpiece_lifepod', military: 'station_picket', ruin: 'setpiece_furnace_ruin', canisters: 'setpiece_canister_drift', squall: 'setpiece_ion_squall', cloud: 'setpiece_frost_cloud', barge: 'setpiece_card_barge', rocks: 'setpiece_rock_lane', remnant: 'setpiece_remnant_vault', loomer: 'setpiece_leviathan', radio: 'setpiece_pirate_radio', convoy: 'setpiece_convoy', wreck: 'setpiece_wreck_field' };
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
    if (SCENE_SLOT[view.scene]) { const tpl = S.artTemplates[SCENE_SLOT[view.scene]]; const p = tpl ? tpl.clone() : buildSetpiece(view.scene, true); p.position.set(view.scene === 'gate' ? 0 : 16, -4, -110); p.userData.arr = S.settings.reduceMotion ? 1 : 0; sg.add(p); }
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
    if (!m) m = adoptShip(s, keep);
    if (!m) { const tpl = S.artTemplates[s.slot]; m = tpl ? tpl.clone() : buildShipPlaceholder(s.slot, true); m.scale.setScalar((s.size || 1) * 2.2); g.add(m); S.ships[s.id] = m; prepShip(m, s); }
    const p = hxy(s.q, s.r); const dx = p.x - mp.x, dy = p.y - mp.y;
    const f = dx * fx + dy * fy, rt = -dx * fy + dy * fx; const SC = 24;
    m.position.set(rt * SC, s.proj ? -1.5 : -2 + Math.sin(performance.now() / 900 + s.q) * 0.4, -f * SC);
    viewShip(m, s);
    const sa = (s.ang != null ? s.ang : facingAngle(s.facing) + (s.turn || 0)) - a; m.rotation.set(0, Math.PI - sa, 0); // nose (+Z, per the asset spec) along its facing
    m.visible = !s.dead && !s.fled;
  }
  for (const id in S.ships) if (!keep.has(id)) { g.remove(S.ships[id]); delete S.ships[id]; }
  // stars/nebula turn with us
  S.space.getObjectByName('stars').rotation.y = a; S.space.getObjectByName('nebula').rotation.y = a;
}
// ---- the viewscreen: ships fly in, show damage and heat; set pieces drift in; hails take an inset on the glass ----
function prepShip(m, s) {
  const u = m.userData; u.slot = s.slot; u.arr = s.proj || S.settings.reduceMotion ? 1 : 0; u.side = Math.sin(s.q * 1.7 + s.r) < 0 ? -1 : 1;
  u.dmg = []; m.traverse(o => { if (o.name.startsWith('dmg_')) { o.visible = false; u.dmg.push(o); } }); // Bryn's damage meshes, shown as hull drops
  u.fires = []; u.heat = null;
}
// A ship seen in an encounter (v0, v1 ...) becomes the same ship in the fight (e0, e1 ...): keep the model, glide it to its hex.
function adoptShip(s, keep) {
  if (s.id[0] !== 'e') return null; const vid = 'v' + s.id.slice(1), m = S.ships[vid];
  if (!m || keep.has(vid) || m.userData.slot !== s.slot) return null;
  delete S.ships[vid]; S.ships[s.id] = m; m.userData.glide = { from: m.position.clone(), t: 0 }; return m;
}
const _off = new THREE.Vector3();
function viewShip(m, s) {
  const u = m.userData;
  if (u.arr < 1) { const k = 1 - Math.pow(1 - u.arr, 3); _off.set(u.side * 90, 14, -260).multiplyScalar(1 - k); m.position.add(_off); } // drop in from the haze
  if (u.glide) { const k = Math.min(1, u.glide.t); if (k >= 1) u.glide = null; else m.position.lerpVectors(u.glide.from, m.position.clone(), k * k * (3 - 2 * k)); }
  if (s.proj || s.hp == null) return;
  const frac = Math.max(0, s.hp / (s.hpMax || 1)); const lvl = frac < 0.25 ? 3 : frac < 0.5 ? 2 : frac < 0.8 ? 1 : 0;
  u.dmg.forEach((o, i) => { o.visible = i < Math.ceil(u.dmg.length * (1 - frac)); });
  while (u.fires.length < lvl * 2) { // fire and smoke at the component spots (cmp_), else around the hull
    const n = u.fires.length / 2, spot = m.getObjectByName(['cmp_engines', 'cmp_reactor', 'cmp_weapons'][n]);
    const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#ff7020', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const smoke = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#2a2622', transparent: true, opacity: 0.7, depthWrite: false }));
    const at = spot ? spot.position.clone() : new THREE.Vector3((n - 1) * 0.6, 0.3, -0.4 * n);
    fire.position.copy(at); fire.scale.setScalar(0.7); smoke.position.copy(at).add(new THREE.Vector3(0, 0.5, -0.4)); smoke.scale.setScalar(1.3);
    m.add(fire, smoke); u.fires.push(fire, smoke);
  }
  if (s.heat != null && s.cap) { // radiators glow as heat climbs
    if (!u.heat) { const spot = m.getObjectByName('cmp_radiators'); u.heat = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#ff4010', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); if (spot) u.heat.position.copy(spot.position); u.heat.scale.setScalar(2.2); m.add(u.heat); }
    u.heat.material.opacity = Math.min(1, Math.max(0, s.heat / s.cap - 0.2) * 1.25); u.heatK = s.heat / s.cap;
  }
}
function updateView(dt, t) {
  for (const id in S.ships) {
    const m = S.ships[id], u = m.userData;
    if (u.arr < 1) u.arr = Math.min(1, u.arr + dt / 2.4);
    if (u.glide) u.glide.t += dt / 1.2;
    if (u.fires) u.fires.forEach((f, i) => { if (i % 2 === 0) { f.material.opacity = 0.6 + 0.4 * Math.sin(t / 60 + i * 3 + id.length); f.scale.setScalar(0.6 + 0.25 * Math.sin(t / 90 + i)); } });
    if (u.heat && u.heatK > 0.9) u.heat.material.opacity *= 0.7 + 0.3 * Math.sin(t / 80); // red-lining: flicker
  }
  const sg = S.space.getObjectByName('setpiece');
  for (const p of sg.children) if (p.userData.arr < 1) { p.userData.arr = Math.min(1, p.userData.arr + dt / 3.2); const k = 1 - Math.pow(1 - p.userData.arr, 3); p.position.z = -110 - 220 * (1 - k); }
  if (S.hail && S.hail.mesh.visible && t - S.hail.drawn > 90) drawHail(t);
}
// Hails: a CRT inset hung in the top of the window, showing the caller (faction colour silhouette, name). info: {key, name, color} or null
export function setHail(info) {
  if (!S.hail) {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 96;
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.75), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, depthTest: false })); mesh.renderOrder = 10;
    mesh.position.set(0, 2.3, -3.86); mesh.name = 'view_hail'; mesh.visible = false; S.scene.add(mesh);
    S.hail = { cv, ctx: cv.getContext('2d'), tex, mesh, info: null, drawn: 0, t0: 0 };
  }
  const H = S.hail, key = info ? info.key : null;
  if (key !== (H.info && H.info.key)) { H.info = info; H.t0 = performance.now(); H.mesh.visible = !!info; if (info) drawHail(H.t0); }
}
function drawHail(t) {
  const H = S.hail, c = H.ctx, I = H.info, W = 160, Hh = 96, k = Math.min(1, (t - H.t0) / 500); H.drawn = t;
  c.clearRect(0, 0, W, Hh); const h = Math.max(2, Hh * k); const y0 = (Hh - h) / 2; // the picture rolls open from a line
  c.fillStyle = '#0a0d0a'; c.fillRect(0, y0, W, h);
  c.save(); c.beginPath(); c.rect(0, y0, W, h); c.clip();
  c.fillStyle = '#16201a'; c.fillRect(4, 14, W - 8, Hh - 30);
  c.fillStyle = I.color; c.globalAlpha = 0.85; // the caller: head and shoulders
  c.beginPath(); c.arc(W / 2, 40, 13, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(W / 2 - 34, Hh - 16); c.lineTo(W / 2 - 22, 58); c.lineTo(W / 2 + 22, 58); c.lineTo(W / 2 + 34, Hh - 16); c.fill();
  c.globalAlpha = 1; c.fillStyle = '#0a0d0a'; c.fillRect(W / 2 - 7, 37, 4, 3); c.fillRect(W / 2 + 3, 37, 4, 3);
  for (let y = 14; y < Hh - 16; y += 2) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(4, y, W - 8, 1); } // scanlines
  const roll = (t / 12) % Hh; c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(4, roll, W - 8, 6);
  for (let i = 0; i < 40; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.3)'; c.fillRect(4 + Math.random() * (W - 10), 14 + Math.random() * (Hh - 32), 2, 1); }
  c.font = 'bold 9px monospace'; c.textBaseline = 'top';
  c.fillStyle = (t % 1000) < 600 ? '#ffb040' : '#604010'; c.fillText('INCOMING HAIL', 6, 3);
  c.fillStyle = '#d8e8c8'; c.fillText(I.name.toUpperCase().slice(0, 25), 6, Hh - 12);
  c.strokeStyle = I.color; c.lineWidth = 2; c.strokeRect(1, 1, W - 2, Hh - 2);
  c.restore(); H.tex.needsUpdate = true;
}
export function projWorld(id) { const m = S.ships[id]; return m ? m.getWorldPosition(new THREE.Vector3()) : null; }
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
  if (S.camOverride) { // debug/inspection camera: desk-local pos and look target
    const o = S.camOverride, d = S.desks[o.role || S.station]; d.updateMatrixWorld();
    const pos = o.world ? new THREE.Vector3(...o.pos) : d.localToWorld(new THREE.Vector3(...o.pos)), look = o.world ? new THREE.Vector3(...o.look) : d.localToWorld(new THREE.Vector3(...o.look));
    const m = new THREE.Matrix4().lookAt(pos, look, new THREE.Vector3(0, 1, 0));
    return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(m), fov: o.fov || 40 };
  }
  if (lookingOut()) { // look up from the desk at the window: the viewscreen (tilted so the horizon sits where the HUD leaves the view clear)
    // face to the glass, in the middle of one pane so no strut crosses the view
    const pos = new THREE.Vector3(0.8, 2.25, -3.75), look = new THREE.Vector3(S.portrait ? 0.8 : 26, S.portrait ? 9 : 10, -60); const m = new THREE.Matrix4().lookAt(pos, look, new THREE.Vector3(0, 1, 0));
    return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(m), fov: S.portrait ? 84 : 42 };
  }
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
  const desk = S.desks[S.station]; S.key.position.copy(desk.localToWorld(new THREE.Vector3(0.3, 1.6, 0.35)));
}
const lookingOut = () => !S.scope && !S.camOverride && (S.lookOut || performance.now() < (S.cutUntil || 0));
// The hail inset rides on the glass at the top of the window from the desk, and in the clear corner of the view when looking out.
const HAIL_CAM = { port: [-0.24, -0.06, 0.3], land: [-0.42, -0.1, 0.34] }; // camera-space x, y at 1 m, width
function placeHail() {
  const H = S.hail; if (!H || !H.mesh.visible) return;
  if (lookingOut()) { const [x, y, w] = HAIL_CAM[S.portrait ? 'port' : 'land']; H.mesh.position.copy(S.camera.localToWorld(new THREE.Vector3(x, y, -1))); H.mesh.quaternion.copy(S.camera.quaternion); H.mesh.scale.setScalar(w / 1.25); }
  else { H.mesh.position.set(0, 2.3, -3.86); H.mesh.quaternion.identity(); H.mesh.scale.setScalar(1); }
}
export function setStation(role, snap) { S.station = role; S.scope = false; if (snap) updateCamera(0, true); }
export function setScope(on) { S.scope = on; if (on) { S.lookOut = false; S.cutUntil = 0; } }
export function setLookOut(on) { S.lookOut = !!on; S.cutUntil = 0; }
export function cutaway(sec) { if (!S.lookOut && !S.scope) S.cutUntil = performance.now() + sec * 1000; } // a contact appears: glance up, then back to the desk

// ---------------- frame ----------------
let lastT = performance.now(), firstFrame = true;
export function frame(t) {
  const dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
  for (const role in S.ctl) for (const n in S.ctl[role]) applyCtl(S.ctl[role][n], dt);
  updateDice(dt); updateFx(dt); updateView(dt, t); updateCamera(dt, firstFrame); placeHail(); firstFrame = false;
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
  // far-off space art has no key light out there: textured pieces glow a little from their own map so they read against the black (placeholders get the same via liftDark)
  if (/^(ship_|setpiece_|station_|rig_|settlement_|proj_|canister_)/.test(slot)) root.traverse(o => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (m.map && m.emissive && m.emissive.getHex() === 0) { m.emissive.setScalar(1); m.emissiveMap = m.map; m.emissiveIntensity = 0.8; } } });
  let tris = 0; root.traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  const rep = { slot, tris: Math.round(tris), kb: Math.round(buf.byteLength / 1024), missing: [], found: [], note: '' };
  const role = slot.startsWith('desk_') ? slot.slice(5) : null;
  if (role && REQUIRED_NODES[role] && root.getObjectByName('pnl_grid')) { // new contract: the desk is a shell, controls come as elements
    for (const n of COMMON.filter(n => !n.startsWith('ctl_') && !n.startsWith('lmp_')).concat('pnl_grid')) (root.getObjectByName(n) ? rep.found : rep.missing).push(n);
    const strip = []; root.traverse(o => { if (/^(ctl_|lmp_|hit_)/.test(o.name)) strip.push(o); }); for (const o of strip) o.parent && o.parent.remove(o);
    S.artTemplates[slot] = root; if (S.legacy) delete S.legacy[role];
    placeDesk(role, assembleDesk(role, S.layouts[role] || defaultPanel(role))); rep.note = 'Desk shell placed; this crewmember\'s panel mounted on pnl_grid.';
  } else if (slot.startsWith('el_')) {
    const id = slot.slice(3), owner = Object.keys(BASE).find(r => BASE[r][id]) || (SKILLS[id] && SKILLS[id].role);
    const E = owner && element(owner, id);
    if (E) for (const n of E.parts.map(p => p[0]).concat((E.lamps || []).map(l => l[0]))) (root.getObjectByName(n) ? rep.found : rep.missing).push(n);
    S.artTemplates[slot] = root;
    for (const r of ROLES) setDeskLayout(r, S.layouts[r] || defaultPanel(r), S.deskSig[r]);
    rep.note = E ? 'Element used on every panel that mounts it.' : 'Unknown element id.';
  } else if (role && REQUIRED_NODES[role]) {
    (S.legacy = S.legacy || {})[role] = 1;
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
    S.scene.remove(S.bridge); S.bridge = root; if (!root.getObjectByName('lmp_alert')) { const al = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), new THREE.MeshLambertMaterial({ color: '#000', emissive: '#000' })); al.name = 'lmp_alert'; root.add(al); } S.scene.add(root); rep.note = 'Bridge room replaced.';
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
// Rebuild a desk for the crewmember at it (their panel layout). Bryn's desk shell is used when it has pnl_grid.
function assembleDesk(role, layout) {
  const T = S.artTemplates['desk_' + role];
  if (T) { const d = T.clone(); mountElements(d, role, layout); return d; }
  return mergeStatic(buildDesk(role, layout));
}
export function setDeskLayout(role, layout, sig) {
  S.layouts[role] = layout; S.deskSig[role] = sig;
  if (S.legacy && S.legacy[role]) return; // an old-style desk file with fixed controls
  const keep = {}; for (const n in S.ctl[role] || {}) keep[n] = S.ctl[role][n].v;
  placeDesk(role, assembleDesk(role, layout));
  for (const n in keep) if (S.ctl[role][n]) { S.ctl[role][n].v = keep[n]; S.ctl[role][n].shown = keep[n]; }
}
export function resetDesk(role) { delete S.artTemplates['desk_' + role]; if (S.legacy) delete S.legacy[role]; placeDesk(role, assembleDesk(role, S.layouts[role] || defaultPanel(role))); }
// small instrument screens on skill elements: a short readout, redrawn only when the text changes
export function setMini(role, id, text, col = '#7ed060') {
  const m = S.minis[role] && S.minis[role][id]; if (!m || m.text === text) return; m.text = text;
  const x = m.ctx, W = m.cv.width, H = m.cv.height; x.fillStyle = '#0a120c'; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(126,208,96,0.08)'; for (let y = 0; y < H; y += 3) x.fillRect(0, y, W, 1);
  x.fillStyle = col; x.font = 'bold 13px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const [a, b] = String(text).split('\n'); if (b != null) { x.font = '10px monospace'; x.fillText(a, W / 2, 11); x.font = 'bold 14px monospace'; x.fillText(b, W / 2, 28); } else x.fillText(a, W / 2, H / 2);
  m.tex.needsUpdate = true;
}

export function ctlScreenPos(role, name) {
  const c = S.ctl[role][name]; const p = c.obj.getWorldPosition(new THREE.Vector3()).project(S.camera);
  const r = S.renderer.domElement.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
}
