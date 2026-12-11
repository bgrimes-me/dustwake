// The crew sheet (panel = character sheet): learn skills, drag an element, check the save and the 3D desk.
// node tools/test/sheet.cjs land|port [station]
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const land = process.argv[2] === 'land';
  const vp = land ? { width: 844, height: 390 } : { width: 390, height: 844 };
  const p = await b.newPage({ viewport: vp, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + e.stack));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + require('path').resolve(__dirname, '../../dist/dustwake.html') + '');
  await p.waitForTimeout(800);
  await p.click('text=New run'); await p.waitForTimeout(500);
  await p.click('text=Undock'); await p.waitForTimeout(500);
  const st = process.argv[3] || 'engineer';
  await p.evaluate(s => document.querySelector(`[data-hop="${s}"]`).click(), st);
  await p.evaluate(() => { for (const c of __dw.G.roster) { c.level = 4; c.xp = 31; } __dw.dirty++; });
  await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('[data-x="sheet"]').click()); await p.waitForTimeout(300);
  const L = land ? 'L' : 'P';
  await p.screenshot({ path: `/tmp/dw-${L}-sheet0.png` });
  // learn the first learnable skills
  for (let i = 0; i < 4; i++) { const has = await p.$('[data-learn]'); if (!has) break; await has.click(); await p.waitForTimeout(150); }
  await p.screenshot({ path: `/tmp/dw-${L}-sheet1.png`, fullPage: true });
  await p.evaluate(() => document.getElementById('pgrid').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200);
  // drag the first skill element to the far right top cell
  const info = await p.evaluate(() => { const g = document.getElementById('pgrid').getBoundingClientRect(); const e = document.querySelector('.pel.skl'); const r = e && e.getBoundingClientRect(); return { g: [g.left, g.top, g.width, g.height], e: r && [r.left + r.width / 2, r.top + r.height / 2], id: e && e.dataset.el }; });
  console.log('drag', JSON.stringify(info));
  if (info.e) {
    await p.mouse.move(info.e[0], info.e[1]); await p.mouse.down();
    const tx = info.g[0] + info.g[2] * (7.5 / 9), ty = info.g[1] + info.g[3] * (0.5 / 3);
    for (let k = 1; k <= 8; k++) await p.mouse.move(info.e[0] + (tx - info.e[0]) * k / 8, info.e[1] + (ty - info.e[1]) * k / 8);
    await p.mouse.up(); await p.waitForTimeout(300);
  }
  const moved = await p.evaluate(id => { const run = __dw.G.run; return JSON.stringify(Object.values(__dw.G.roster).find(c => c.panel && c.panel[id]).panel[id]); }, info.id);
  console.log('moved to', moved, '(want [7,0] or nearest free)');
  const crew = await p.evaluate(s => { const run = __dw.G.run; const c = __dw.G.roster.find(c => c.id === run.seats[s]); return { skills: c.skills, panel: c.panel, skl: run.skl }; }, st);
  console.log(JSON.stringify(crew));
  await p.screenshot({ path: `/tmp/dw-${L}-sheet2.png` });
  await p.click('text=Done'); await p.waitForTimeout(900);
  await p.screenshot({ path: `/tmp/dw-${L}-desk.png` });
  console.log(errs.join('\n'));
  await b.close();
})();
