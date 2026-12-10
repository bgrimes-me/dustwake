// Plays one glyph-grammar contact (Comms) and one deduction bench (Science) through the real station controls.
// node tools/test/puzzles.cjs [land]  -> screenshots in /tmp/pz-*.png, prints outcomes and page errors.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const land = process.argv[2] === 'land';
  const p = await b.newPage({ viewport: land ? { width: 844, height: 390 } : { width: 390, height: 844 }, hasTouch: true });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + require('path').resolve(__dirname, '../../dist/dustwake.html'));
  await p.waitForTimeout(800);
  await p.click('text=New run'); await p.waitForTimeout(400);
  await p.click('text=Undock'); await p.waitForTimeout(400);
  const tag = land ? 'L' : 'P';
  // ---- glyph contact, played from Comms ----
  await p.evaluate(() => { __dbg.startEncounter(__dw.G, 'remnant_probe'); __dw.dirty++; document.querySelector('[data-hop="comms"]').click(); });
  await p.waitForTimeout(1500);
  // work out the right reply from the clues the way a player would (here: read the language map), then enter it with the
  // frequency knob + RESPOND button through the control bindings
  const want = await p.evaluate(() => { const run = __dw.G.run, L = run.langs.remnant; const t = ['we', 'give', 'peace']; return L.order.map(r => L.map[t[r]]); });
  for (const g of want) {
    await p.evaluate(g => { const B = window.__dbg; __dbg.dispatch({ type: 'plan', st: 'comms', key: 'freq', val: (g + 0.5) / 12 }); }, g);
    await p.evaluate(() => { const c = __dbg.ctlPos('comms', 'ctl_button_respond'); window.__resp = c; });
    const pos = await p.evaluate(() => window.__resp);
    await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(150);
  }
  const reply = await p.evaluate(() => __dw.G.run.plans.comms.reply);
  console.log('wanted', want, 'composed', reply);
  await p.evaluate(() => __dbg.S.setScope ? 0 : 0);
  await p.screenshot({ path: `/tmp/pz-${tag}-glyph.png` });
  // lean in on the screen for a close look at the pad
  await p.evaluate(() => { const S = __dbg.S; S.scope = true; }); await p.waitForTimeout(700);
  await p.screenshot({ path: `/tmp/pz-${tag}-glyph-scope.png` });
  await p.evaluate(() => { __dbg.S.scope = false; });
  const oi = await p.evaluate(() => { const st = __dw.G.run.enc && __dw.G.run.enc.stage; const E = __dw.G.run.enc; const opts = document.querySelectorAll('.opt'); let i = -1; opts.forEach((o, k) => { if (/Transmit/.test(o.textContent)) i = +o.dataset.opt; }); return i; });
  await p.evaluate(i => { __dbg.dispatch({ type: 'propose', st: 'comms', opt: i }); __dbg.dispatch({ type: 'execute' }); }, oi);
  await p.waitForTimeout(800);
  console.log('glyph result:', await p.evaluate(() => __dw.G.run.enc.text.join(' | ')), 'known', await p.evaluate(() => __dw.G.run.langs.remnant.known.join(',')));
  await p.evaluate(() => __dbg.dispatch({ type: 'continue' })); await p.waitForTimeout(300);
  // ---- deduction bench, played from Science ----
  await p.evaluate(() => { __dbg.startEncounter(__dw.G, 'smuggler_lineup'); __dw.dirty++; document.querySelector('[data-hop="science"]').click(); });
  await p.waitForTimeout(500);
  const clues = await p.evaluate(() => __dw.G.run.enc.pz.clues);
  for (const c of clues) { // set the mode switch, press SCAN, execute one turn per clue mode
    await p.evaluate(m => __dbg.dispatch({ type: 'plan', st: 'science', key: 'mode', val: m }), c.m);
    const pos = await p.evaluate(() => __dbg.ctlPos('science', 'ctl_button_scan'));
    await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(100);
    await p.evaluate(() => __dbg.dispatch({ type: 'execute' })); await p.waitForTimeout(400);
  }
  // reason like a player: the one row that fits every clue
  const row = await p.evaluate(() => { const pz = __dw.G.run.enc.pz; return pz.grid.findIndex(r => pz.clues.every(c => r[c.m] === c.v)); });
  await p.evaluate(r => __dbg.dispatch({ type: 'plan', st: 'science', key: 'sweep', val: (r + 0.5) / 4 }), row);
  await p.waitForTimeout(300);
  await p.evaluate(() => { __dbg.S.scope = true; }); await p.waitForTimeout(700);
  await p.screenshot({ path: `/tmp/pz-${tag}-bench-scope.png` });
  await p.evaluate(() => { __dbg.S.scope = false; }); await p.waitForTimeout(500);
  await p.screenshot({ path: `/tmp/pz-${tag}-bench.png` });
  const di = await p.evaluate(() => { const st = __dw.G.run.enc; let i = -1; document.querySelectorAll('.opt').forEach(o => { if (/Point out/.test(o.textContent)) i = +o.dataset.opt; }); return i; });
  await p.evaluate(i => { __dbg.dispatch({ type: 'propose', st: 'science', opt: i }); __dbg.dispatch({ type: 'execute' }); }, di);
  await p.waitForTimeout(600);
  console.log('bench result:', await p.evaluate(() => __dw.G.run.enc.text.slice(-3).join(' | ')));
  console.log(errs.join('\n') || 'no page errors');
  await b.close();
})();
