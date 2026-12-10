// Close-up inspection shots of every desk from fixed desk-local cameras.
// node tools/test/inspect.cjs [outdir] [roles,comma] [views,comma] [rest|max|mid|roll] -> PNGs per desk and view.
// max/mid pin every control at full/half travel (covers open); roll freezes the dice mid-hop.
const { chromium } = require('playwright');
const out = process.argv[2] || '/tmp/insp';
const VIEWS = { // desk-local: operator on +Z, +X to the operator's right
  op: { pos: [0, 1.25, 0.75], look: [0, 0.82, -0.05], fov: 50 },
  side: { pos: [-1.3, 1.05, 0.1], look: [0, 0.88, 0.0], fov: 45 },
  top: { pos: [0, 1.75, 0.3], look: [0, 0.8, 0.0], fov: 48 },
  dice: { pos: [0.2, 1.1, 0.8], look: [0.42, 0.78, 0.26], fov: 30 },
  close: { pos: [-0.75, 1.15, 0.55], look: [-0.15, 0.86, 0.0], fov: 38 },
  wide: { pos: [-0.9, 1.6, 1.6], look: [0, 0.85, -0.1], fov: 50 },
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 900, height: 600 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '../../dist/dustwake.html'));
  await p.waitForTimeout(800);
  await p.click('text=New run'); await p.waitForTimeout(400);
  await p.click('text=Undock'); await p.waitForTimeout(400);
  await p.evaluate(() => { const S = __dbg.S; S.settings.crunch = 600; S.settings.dither = 0; dispatchEvent(new Event('resize')); document.querySelectorAll('#hud, .hud, #ui, .overlay').forEach(e => e.style.visibility = 'hidden'); });
  const roles = (process.argv[3] || 'commander,helm,tactical,engineer,comms,science').split(',');
  const views = (process.argv[4] || Object.keys(VIEWS).join(',')).split(',');
  for (const role of roles) {
    await p.evaluate(r => document.querySelector(`[data-hop="${r}"]`) && document.querySelector(`[data-hop="${r}"]`).click(), role);
    for (const v of views) {
      await p.evaluate(([r, o]) => { const S = __dbg.S; S.camOverride = { role: r, ...o };
        S.bridge.visible = false; for (const k in S.desks) S.desks[k].visible = k === r; for (const k in S.crew) if (S.crew[k]) S.crew[k].visible = false; S.scene.background.set('#6a7a8a');
        if (!S._insLight) { S._insLight = 1; S.scene.traverse(o => { if (o.isAmbientLight) o.intensity = 3.2; }); } document.querySelectorAll('body > *:not(canvas)').forEach(e => { if (!e.querySelector('canvas')) e.style.visibility = 'hidden'; }); }, [role, VIEWS[v]]);
      const state = process.argv[5] || 'rest';
      await p.evaluate(([r, st]) => { const S = __dbg.S; if (st === 'rest') return; const want = {}; for (const n in S.ctl[r]) { const c = S.ctl[r][n]; want[n] = st === 'max' ? (c.steps > 1 ? c.steps - 1 : 1) : (c.steps > 1 ? Math.floor((c.steps - 1) / 2) : 0.5); if (c.type === 'cover' || st === 'roll') want[n] = c.type === 'cover' ? 1 : c.v; } __dw.__pin = setInterval(() => { for (const n in want) S.ctl[r][n].pin = want[n]; if (st === 'roll') { const d = S.dice[r]; if (d.t < 0 || d.t > 0.45) { d.t = 0.45; d.nat = 20; d.spin = { x: 3, y: 5, z: 2 }; } } }, 30); }, [role, state]);
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${out}/${role}-${v}${state === 'rest' ? '' : '-' + state}.png` });
      await p.evaluate(r => { clearInterval(__dw.__pin); for (const n in __dbg.S.ctl[r]) __dbg.S.ctl[r][n].pin = null; }, role);
    }
  }
  console.log(errs.join('\n') || 'ok');
  await b.close();
})();
