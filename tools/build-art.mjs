// Bake an art pack into a copy of the built game: dist/dustwake-dustbake.html
// Usage: node tools/build-art.mjs [artdir=art/dustbake/glb] [out=dist/dustwake-dustbake.html]   (run npm run build first)
// Textures shared by several .glb files (Dustbake bakes many small parts into one atlas) are stored once in window.__ART_TEX
// and referenced from each glb as uri "dwtex_<hash>.jpg"; main.js resolves those through a URL modifier on the glTF loader.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.resolve(root, process.argv[2] || 'art/dustbake/glb');
const out = path.resolve(root, process.argv[3] || 'dist/dustwake-dustbake.html');
const pad4 = (n, v = 0) => Buffer.alloc((4 - n % 4) % 4, v);
function parse(b) { const jl = b.readUInt32LE(12); const json = JSON.parse(b.slice(20, 20 + jl).toString()); const bo = 20 + jl; const bl = b.readUInt32LE(bo); return { json, bin: b.slice(bo + 8, bo + 8 + bl) }; }
function write(json, bin) { let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, pad4(js.length, 0x20)]); bin = Buffer.concat([bin, pad4(bin.length)]); const h = Buffer.alloc(12); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bin.length, 8); const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.write('JSON', 4); const c2 = Buffer.alloc(8); c2.writeUInt32LE(bin.length, 0); c2.write('BIN\0', 4); return Buffer.concat([h, c1, js, c2, bin]); }
const files = fs.readdirSync(dir).filter(f => f.endsWith('.glb')).sort();
const parsed = files.map(f => ({ f, ...parse(fs.readFileSync(path.join(dir, f))) }));
const count = {}, imgs = {};
for (const g of parsed) for (const im of g.json.images || []) if (im.bufferView != null) { const bv = g.json.bufferViews[im.bufferView]; const d = g.bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength); const h = crypto.createHash('sha1').update(d).digest('hex').slice(0, 12); im._h = h; imgs[h] = d; count[h] = (count[h] || 0) + 1; }
const tex = {}, pack = {}; let glbBytes = 0;
for (const g of parsed) {
  const drop = new Set();
  for (const im of g.json.images || []) if (im._h && count[im._h] > 1) { tex[im._h] = imgs[im._h].toString('base64'); drop.add(im.bufferView); im.uri = `dwtex_${im._h}.jpg`; delete im.bufferView; }
  for (const im of g.json.images || []) delete im._h;
  if (drop.size) { // rebuild BIN without the dropped views
    const parts = [], map = {}; let off = 0;
    g.json.bufferViews.forEach((bv, i) => { if (drop.has(i)) return; const d = g.bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength); map[i] = g.json.bufferViews.filter((_, j) => j < i && !drop.has(j)).length; bv.byteOffset = off; parts.push(d, pad4(d.length)); off += d.length + pad4(d.length).length; });
    g.json.bufferViews = g.json.bufferViews.filter((_, i) => !drop.has(i));
    for (const a of g.json.accessors || []) if (a.bufferView != null) a.bufferView = map[a.bufferView];
    for (const im of g.json.images || []) if (im.bufferView != null) im.bufferView = map[im.bufferView];
    g.json.buffers[0].byteLength = off; g.bin = Buffer.concat(parts);
  }
  const b = write(g.json, g.bin); glbBytes += b.length; pack[g.f.slice(0, -4)] = b.toString('base64');
}
let html = fs.readFileSync(path.join(root, 'dist/dustwake.html'), 'utf8');
const tag = '<script>window.__ART_TEX=' + JSON.stringify(tex) + ';window.__ART_PACK=' + JSON.stringify(pack) + ';</script>';
const i = html.indexOf('<script'); if (i < 0) throw new Error('no script tag');
fs.writeFileSync(out, html.slice(0, i) + tag + html.slice(i));
const mb = n => (n / 1048576).toFixed(1) + ' MB';
console.log(path.relative(root, out), mb(fs.statSync(out).size) + ',', files.length, 'assets,', mb(glbBytes) + ' of glb +', Object.keys(tex).length, 'shared textures', mb(Object.values(tex).reduce((a, b) => a + b.length * 0.75, 0)));
