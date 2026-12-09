const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const ctxA = await b.newContext({ viewport: { width: 844, height: 390 } }), ctxB = await b.newContext({ viewport: { width: 390, height: 844 } });
  const H = await ctxA.newPage(), C = await ctxB.newPage();
  for (const [n, p] of [['H', H], ['C', C]]) { p.on('pageerror', e => console.log(n, 'PAGEERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log(n, m.text()); }); }
  await H.goto('file://' + require('path').resolve(__dirname, '../../dist/dustwake.html')); await C.goto('file://' + require('path').resolve(__dirname, '../../dist/dustwake.html'));
  await H.waitForTimeout(800);
  await H.click('text=Host a crew'); await H.waitForTimeout(500);
  await H.click('text=Make an invite code'); await H.waitForTimeout(5000);
  const inv = await H.evaluate(() => document.querySelector('#invcode').value);
  console.log('invite len', inv.length);
  await C.click('text=Join a crew'); await C.fill('#invin', inv); await C.selectOption('#j_pref', 'helm');
  await C.click('text=Make my reply code'); await C.waitForTimeout(5000);
  const ans = await C.evaluate(() => document.querySelector('#ansout textarea').value);
  console.log('answer len', ans.length);
  await H.fill('#anscode', ans); await H.click('text=Connect');
  await H.waitForTimeout(3000);
  console.log('host seats', await H.evaluate(() => JSON.stringify(__dw.seats)));
  console.log('guest local', await C.evaluate(() => __dw.local + ' inGame=' + __dw.inGame + ' run=' + !!(__dw.G && __dw.G.run)));
  await H.click('text=Close'); 
  // guest undocks via port leave, plots, readies; host (commander) executes
  await C.waitForTimeout(500);
  await C.click('text=Undock'); await C.waitForTimeout(800);
  console.log('host mode after guest undock', await H.evaluate(() => __dw.G.run.mode));
  const n = await H.evaluate(() => { const r = __dw.G.run; return r.map.edges.find(e => e[0] === r.map.cur)[1]; });
  await C.evaluate(n => __dbg.dispatch({ type: 'plot', node: n }), n);
  await C.waitForTimeout(500);
  await C.click('.rdy'); await C.waitForTimeout(800);
  console.log('host sees', await H.evaluate(() => JSON.stringify({ plot: __dw.G.run.map.plot, ready: __dw.G.run.ready })));
  await H.evaluate(() => __dbg.dispatch({ type: 'execute' })); await H.waitForTimeout(1500);
  console.log('guest sees', await C.evaluate(() => JSON.stringify({ mode: __dw.G.run.mode, jumps: __dw.G.run.jumps })));
  await C.screenshot({ path: '/tmp/dw-mpC.png' }); await H.screenshot({ path: '/tmp/dw-mpH.png' });
  await b.close();
})();
