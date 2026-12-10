// Shared primitive kit for the code-built placeholder models (desks, bridge, ships, props, set pieces).
// Bryn's .glb files replace these by slot; the shapes here are the reference primitives he models over.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const MAT = {};
export function mat(color, opts = {}) { const k = color + JSON.stringify(opts); return MAT[k] || (MAT[k] = new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts })); }
export function box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o)); m.position.set(x, y, z); return m; }
export function cyl(rt, rb, h, color, seg = 8, o = {}) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, o)); }
// placed helpers: cylinder standing (Y), lying along X, lying along Z
export function post(r, h, color, x, y, z, seg = 6, o) { const m = cyl(r, r, h, color, seg, o); m.position.set(x, y + h / 2, z); return m; }
export function rodX(r, len, color, x, y, z, seg = 6, o) { const m = cyl(r, r, len, color, seg, o); m.rotation.z = Math.PI / 2; m.position.set(x, y, z); return m; }
export function rodZ(r, len, color, x, y, z, seg = 6, o) { const m = cyl(r, r, len, color, seg, o); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m; }
export function ball(r, color, x, y, z, detail = 0, o) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat(color, o)); m.position.set(x, y, z); return m; }
export function ring(r, tube, color, x, y, z, seg = 10, o) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 4, seg), mat(color, o)); m.position.set(x, y, z); return m; }
export function glow(color, k = 1) { return { emissive: color, emissiveIntensity: k }; }
// a pipe through a list of points (elbows are just the joints)
export function pipe(pts, r, color, seg = 6) {
  const g = new THREE.Group();
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), len = a.distanceTo(b);
    const m = cyl(r, r, len, color, seg); m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(m);
    if (i) g.add(ball(r * 1.25, color, a.x, a.y, a.z));
  }
  return g;
}
// a row of n copies made by fn(i) (rivets, slats, lamps)
export function row(n, fn) { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const m = fn(i); if (m) g.add(m); } return g; }
export function group(name, ...kids) { const g = new THREE.Group(); if (name) g.name = name; for (const k of kids) g.add(k); return g; }
export function empty(name, x = 0, y = 0, z = 0) { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); return o; }

// Bake every static, unnamed mesh under root into one mesh per material (far fewer draw calls on phones).
// Contract nodes (ctl_, lmp_, ndl_, bar_, scr_, hit_, eng_, hp_, cmp_ ...) and anything under them stay live.
const LIVE = /^(ctl_|lmp_|ndl_|bar_|scr_|hit_|eng_|hp_|cmp_|dmg_|tow_|face_|cup_|attach_|dice_|seat_|cam_)/;
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), byMat = new Map(), drop = [];
  root.traverse(o => {
    if (!o.isMesh || o.isSprite || o === root) return;
    for (let p = o; p && p !== root; p = p.parent) if (LIVE.test(p.name) || p.userData.live) return;
    const m = o.material; if (Array.isArray(m) || m.transparent || !m.visible) return;
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    (byMat.get(m) || byMat.set(m, []).get(m)).push(geo); drop.push(o);
  });
  for (const o of drop) o.parent.remove(o);
  for (const [m, geos] of byMat) { const g = mergeGeometries(geos, false); if (!g) continue; const mesh = new THREE.Mesh(g, m); mesh.name = 'static'; root.add(mesh); }
  return root;
}
