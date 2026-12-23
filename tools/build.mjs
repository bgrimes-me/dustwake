// Build: bundle src/js/main.js (with Three.js) into one IIFE and inline it into src/index.html.
// Output: dist/dustwake.html (the single-file game). Run: npm run build
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { packArt } from './build-art.mjs';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const r = await esbuild.build({
  entryPoints: [path.join(root, 'src/js/main.js')], bundle: true, minify: true, format: 'iife',
  target: ['es2020', 'safari15'], write: false, legalComments: 'none',
  define: { __VERSION__: JSON.stringify(pkg.version), __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16)) },
});
let js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const tpl = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
const html = packArt(tpl.replace('/*CSS*/', () => css).replace('/*JS*/', () => js));
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/dustwake.html'), html);
console.log('dist/dustwake.html', (html.length / 1024).toFixed(0) + ' KB');
