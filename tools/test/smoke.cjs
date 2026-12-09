const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const land = process.argv[2] === 'land';
  const vp = land ? { width: 844, height: 390 } : { width: 390, height: 844 };
  const p = await b.newPage({ viewport: vp, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + e.stack));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + require('path').resolve(__dirname, '../../dist/dustwake.html'));
  await p.waitForTimeout(800);
  await p.click('text=New run'); await p.waitForTimeout(500);
  await p.click('text=Undock'); await p.waitForTimeout(500);
  await p.evaluate(() => { __dbg.startCombat(__dw.G, { ships: ['raider', 'lancer'], f: 'raiders' }); __dw.dirty++; });
  const st = process.argv[3] || 'tactical';
  await p.evaluate(s => document.querySelector(`[data-hop="${s}"]`).click(), st);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: '/tmp/dw-'+(land?'L':'P')+'c0.png' });
  for (let turn = 1; turn <= 6; turn++) {
    const r = await p.evaluate(() => { const run = __dw.G.run; if (run.mode !== 'combat') return run.mode; if (__dw.local === 'commander') __dbg.dispatch({type:'execute'}); else document.querySelector('.rdy').click(); return 'ok'; });
    if (r !== 'ok') { console.log('mode', r); break; }
    await p.waitForTimeout(2500);
    if (turn === 1) await p.screenshot({ path: '/tmp/dw-'+(land?'L':'P')+'c1.png' });
    await p.waitForTimeout(3000);
    const s = await p.evaluate(() => { const run = __dw.G.run; return { mode: run.mode, hull: run.ship.hull, foes: run.combat ? run.combat.ships.map(x => x.id + ':' + x.hp + '@' + x.q + ',' + x.r + (x.dead ? 'X' : '')) : null, ev: run.ev.map(e => e.k + (e.res ? e.res : '') + (e.text ? e.text : '')).join(' ') }; });
    console.log(turn, JSON.stringify(s));
  }
  await p.screenshot({ path: '/tmp/dw-'+(land?'L':'P')+'c2.png' });
  console.log(errs.join('\n'));
  await b.close();
})();
