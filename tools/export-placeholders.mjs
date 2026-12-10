// Export the code-built placeholder models as .glb starter files for Bryn (art/placeholders/).
// They carry the exact node names, pivots and ctl_ custom properties (glTF extras) the game binds to,
// so importing one into Blender gives the layout, proportions and orientation to model over.
// Run: node tools/export-placeholders.mjs   (uses esbuild + the preinstalled Playwright Chromium)
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(root, 'art/placeholders');
const entry = `
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { buildDesk, buildBridge, buildShipPlaceholder } from './src/js/scene.js';
import { ROLES } from './src/js/data.js';
const ex = new GLTFExporter();
function clean(g) { // sprites (engine glow) become plain empties; the game draws the glow itself
  const sw = []; g.traverse(o => { if (o.isSprite) sw.push(o); });
  for (const s of sw) { const e = new THREE.Object3D(); e.name = s.name; e.position.copy(s.position); s.parent.add(e); s.parent.remove(s); }
  return g;
}
function dicecup() { const g = new THREE.Group(); g.name = 'prop_dicecup_1'; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.075, 8), new THREE.MeshLambertMaterial({ color: '#8a8070' })); c.position.y = 0.0375; g.add(c); const m = new THREE.Object3D(); m.name = 'cup_mouth'; m.position.y = 0.075; g.add(m); return g; }
window.exportAll = async () => {
  const items = ROLES.map(r => ['desk_' + r, buildDesk(r)]);
  items.push(['bridge', buildBridge()], ['prop_dicecup_1', dicecup()]);
  for (const s of ['raider', 'lancer', 'warden', 'frigate', 'yacht', 'miner', 'tug']) items.push(['ship_' + s, buildShipPlaceholder('ship_' + s)]);
  const res = {};
  for (const [name, g] of items) { clean(g); g.name = name; const buf = await ex.parseAsync(g, { binary: true }); res[name] = Array.from(new Uint8Array(buf)); }
  return res;
};`;
const r = await esbuild.build({ stdin: { contents: entry, resolveDir: root, loader: 'js' }, bundle: true, format: 'iife', write: false, logLevel: 'error' });
const { chromium } = require('playwright');
const b = await chromium.launch();
const p = await b.newPage();
p.on('pageerror', e => console.error(e.message));
await p.setContent('<html><body></body></html>');
await p.addScriptTag({ content: r.outputFiles[0].text });
const res = await p.evaluate(() => window.exportAll());
await b.close();
fs.mkdirSync(out, { recursive: true });
for (const n in res) { fs.writeFileSync(path.join(out, n + '.glb'), Buffer.from(res[n])); console.log(n + '.glb', (res[n].length / 1024).toFixed(1) + ' KB'); }
