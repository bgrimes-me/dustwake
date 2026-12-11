// Viewscreen check: every encounter scene shows something outside the window (set piece and/or ships), hails get the inset,
// combat ships fly in, take damage (fire, smoke, radiator glow). Screenshots go to /tmp/vs-*.png.
// Run: node tools/test/viewscreen.cjs [land]
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const land = process.argv[2] === 'land';
  const p = await b.newPage({ viewport: land ? { width: 844, height: 390 } : { width: 390, height: 844 }, hasTouch: true });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + require('path').resolve(__dirname, '../../dist/dustwake.html'));
  await p.waitForTimeout(800); await p.click('text=New run'); await p.waitForTimeout(500); await p.click('text=Undock'); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('[data-hop="commander"]').click());
  const shots = process.argv.slice(land ? 3 : 2);
  const ids = shots.length ? shots : ['giver_hail', 'distress_miner', 'inspection', 'convoy_ask', 'card_barge', 'derelict', 'debt1', 'conv3', 'surv1', 'settlement_plea', 'false_beacon'];
  for (const id of ids) {
    await p.evaluate(id => { const G = __dw.G; G.run.mode = 'map'; G.run.enc = null; if (id === 'giver_hail') { const g = G.run.givers[0]; __dbg.startEncounter(G, id); G.run.enc.giver = g.id; } else __dbg.startEncounter(G, id); __dw.dirty++; }, id);
    await p.waitForTimeout(2400);
    const info = await p.evaluate(() => { const S = __dbg.S; return { ships: Object.keys(S.ships).length, set: S.space.getObjectByName('setpiece').children.map(c => c.name).join(','), hail: !!(S.hail && S.hail.mesh.visible) }; });
    console.log(id, JSON.stringify(info));
    await p.screenshot({ path: `/tmp/vs-${land ? 'L' : 'P'}-${id}.png` });
  }
  await p.evaluate(() => { const G = __dw.G; G.run.mode = 'map'; G.run.enc = null; __dbg.startCombat(G, { ships: ['raider', 'lancer'], f: 'raiders' }); __dw.dirty++; });
  await p.waitForTimeout(800); await p.screenshot({ path: `/tmp/vs-${land ? 'L' : 'P'}-combat-arrive.png` });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { for (const s of __dw.G.run.combat.ships) if (s.side === 'e') { s.hp = Math.round(s.hpMax * 0.2); s.heat = s.cap; } __dw.dirty++; });
  await p.waitForTimeout(1200);
  const dmg = await p.evaluate(() => Object.values(__dbg.S.ships).map(m => (m.userData.fires || []).length + '/' + (m.userData.heat ? m.userData.heat.material.opacity.toFixed(2) : '-')));
  console.log('combat damage fx', dmg.join(' '));
  await p.screenshot({ path: `/tmp/vs-${land ? 'L' : 'P'}-combat-damaged.png` });
  await p.evaluate(() => document.querySelector('[data-x="view"]').click()); await p.waitForTimeout(1200);
  await p.screenshot({ path: `/tmp/vs-${land ? 'L' : 'P'}-combat-lookout.png` });
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
