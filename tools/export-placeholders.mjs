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
import { buildDeskShell, buildElement, buildBridge, buildShipPlaceholder, buildSetpiece, SCENE_SLOT } from './src/js/scene.js';
import { buildChair, buildDiceCup, buildMug, buildCanister, SHIP_SLOTS } from './src/js/models.js';
import { ROLES } from './src/js/data.js';
import { BASE, SKILLS } from './src/js/skills.js';
const ex = new GLTFExporter();
function clean(g) { // sprites (engine glow) become plain empties; the game draws the glow itself
  const sw = []; g.traverse(o => { if (o.isSprite) sw.push(o); });
  for (const s of sw) { const e = new THREE.Object3D(); e.name = s.name; e.position.copy(s.position); s.parent.add(e); s.parent.remove(s); }
  return g;
}
window.exportAll = async () => {
  const items = ROLES.map(r => ['desk_' + r, buildDeskShell(r)]); // shells: controls mount on pnl_grid as elements
  const seen = new Set();
  for (const r of ROLES) for (const id of Object.keys(BASE[r]).concat(Object.keys(SKILLS).filter(k => SKILLS[k].role === r))) { if (seen.has(id)) continue; seen.add(id); items.push(['el_' + id, buildElement(r, id)]); }
  items.push(['bridge', buildBridge()], ['chair_1', buildChair()], ['prop_mug', buildMug()], ['canister_frostcage', buildCanister()]);
  for (let n = 1; n <= 4; n++) items.push(['prop_dicecup_' + n, buildDiceCup(n)]);
  for (const s of SHIP_SLOTS) items.push([s, buildShipPlaceholder(s)]);
  for (const s of ['proj_torpedo', 'proj_slug']) items.push([s, buildShipPlaceholder(s)]);
  for (const k of ['barge', 'rocks', 'remnant', 'loomer', 'radio', 'convoy', 'wreck', 'port', 'rig', 'hab', 'military', 'derelict']) items.push([SCENE_SLOT[k], buildSetpiece(k)]);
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
