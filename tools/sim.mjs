// Headless balance sim: plays whole runs with every seat on AI. Run: node tools/sim.mjs [runs]
import { newGame, newRun, act, aiPlan, neighbors, encStage, optAvailable } from '../src/js/game.js';
import { ROLES } from '../src/js/data.js';
const N = +process.argv[2] || 30; const none = new Set();
const stats = { depth: [], jumps: [], deaths: 0, endings: 0, causes: {}, enc: {}, deduce: [0, 0], glyph: [0, 0], chains: 0, givers: 0, ktypes: {}, kdone: 0, kfail: 0, cb: { n: 0, turns: 0, won: 0, esc: 0, lost: 0, hitDmg: 0, heatDmg: 0, projHit: 0, projMiss: 0, launched: 0, purge: 0, hot: 0, foeBurn: 0 } };
for (let i = 0; i < N; i++) {
  const G = newGame(); newRun(G, 1000 + i); const run = G.run; let guard = 0;
  while (run.mode !== "over" && guard++ < 3000 && run.jumps < 60) { if (process.env.DBG && guard > 2900) console.log(run.mode, run.enc && run.enc.id, run.enc && run.enc.stage, run.combat && run.combat.turn);
    const ctx = { humans: none };
    if (run.mode === 'port') {
      const s = run.ship; const P = run.port; if (P.closed) { act(G, { type: 'port', what: 'leave' }, ctx); continue; }
      for (const g of ['raw', 'crude', 'refined']) for (let k = 0; k < 20 && s.cargo.some(c => c.g === g && !c.k); k++) act(G, { type: 'port', what: 'sell', g }, ctx);
      while (s.hull < s.hullMax - 2 && s.scrip > 60) act(G, { type: 'port', what: 'repair' }, ctx);
      for (const k in s.comps) if (s.comps[k] < 2 && s.scrip > 100) act(G, { type: 'port', what: 'fix', comp: k }, ctx);
      while (s.fuel < 6 && s.scrip > 40) act(G, { type: 'port', what: 'buy', item: 'fuel' }, ctx);
      while (s.supplies < 8 && s.scrip > 30) act(G, { type: 'port', what: 'buy', item: 'supplies' }, ctx);
      const reach = (a, b) => { const seen = new Set([a]), q = [a]; while (q.length) { const x = q.shift(); if (x === b) return true; for (const e of run.map.edges) if (e[0] === x && !seen.has(e[1])) { seen.add(e[1]); q.push(e[1]); } } return false; };
      for (const k of P.contracts.slice()) if (reach(run.map.cur, k.dest) && run.contracts.filter(x => !x.done).length < 3) act(G, { type: 'port', what: 'contract', id: k.id }, ctx);
      for (const c of G.roster) if (c.injured && s.scrip > 80) act(G, { type: 'port', what: 'heal', id: c.id }, ctx);
      if (s.scrip > 700 && P.mods[0]) act(G, { type: 'port', what: 'module', k: P.mods[0] }, ctx);
      act(G, { type: 'port', what: 'leave' }, ctx); continue;
    }
    if (run.mode === 'map') {
      const nb = neighbors(run, run.map.cur).filter(n => run.map.nodes[n].c > run.map.nodes[run.map.cur].c);
      const reach = (a, b) => { const seen = new Set([a]), q = [a]; while (q.length) { const x = q.shift(); if (x === b) return true; for (const e of run.map.edges) if (e[0] === x && !seen.has(e[1])) { seen.add(e[1]); q.push(e[1]); } } return false; };
      const goals = run.contracts.filter(k => !k.done).map(k => k.dest);
      const good = nb.filter(n => goals.some(g => reach(n, g)));
      const from = good.length ? good : nb;
      const pick = from.length ? from[Math.floor(Math.random() * from.length)] : neighbors(run, run.map.cur)[0]; act(G, { type: 'plot', node: pick }, ctx);
    }
    if (run.mode === 'combatEnd' || (run.mode === 'enc' && run.enc.done)) { act(G, { type: 'continue' }, ctx); continue; }
    if (run.ending) act(G, { type: 'dismissEnding' }, ctx);
    if (run.mode === 'mine' && run.mine.turn >= 5) { act(G, { type: 'endMining' }, ctx); continue; }
    if (run.mode === 'enc' && run.enc && run.enc.turn === 0 && !run.enc._seen) { run.enc._seen = 1; stats.enc[run.enc.id] = (stats.enc[run.enc.id] || 0) + 1; }
    aiPlan(G, none);
    const wasC = run.mode === 'combat', seq = run.evseq, CB = stats.cb;
    if (wasC && run.combat.turn === 0) CB.n++;
    act(G, { type: 'execute' }, ctx);
    if (wasC) { CB.turns++; if (run.ship.heat >= run.ship.heatCap * 0.7) CB.hot++; for (const e of run.ev || []) { if (e.k === 'hit' && e.id === 'p') { CB.hitDmg += e.dmg; CB.heatIn = (CB.heatIn || 0) + (e.heat || 0); } if (e.k === 'fire' && e.to === 'p' && e.hit) { CB['w_' + e.w] = (CB['w_' + e.w] || 0) + 1; } if (e.k === 'hullhit') CB.heatDmg += e.dmg || 0; if (e.k === 'pgone' && e.to) e.hit ? CB.projHit++ : CB.projMiss++; if (e.k === 'pgone' && e.miss) CB.projMiss++; if (e.k === 'proj') CB.launched++; if (e.k === 'purge') CB.purge++; if (e.k === 'hit' && e.burn) CB.foeBurn += e.dmg; } if (run.mode === 'combatEnd') (run.combatResult && run.combatResult.won ? CB.won++ : CB.esc++); if (run.mode === 'over') CB.lost++; }

  }
  stats.depth.push(run.depth); stats.jumps.push(run.jumps); stats.endings += run.endings.length;
  if (run.over) { const k = run.over.why.replace(/ with .*/, ''); stats.causes[k] = (stats.causes[k] || 0) + 1; }
  stats.deaths += G.memorial.length;
  const R = run.stats || {}; stats.deduce[0] += R.dedOk || 0; stats.deduce[1] += R.dedNo || 0; stats.glyph[0] += R.glOk || 0; stats.glyph[1] += R.glNo || 0;
  stats.chains += (run.givers || []).filter(g => g.chainDone).length; stats.givers += (run.givers || []).filter(g => g.open && g.tier > 1).length;
  for (const k of run.contracts) { stats.ktypes[k.type] = (stats.ktypes[k.type] || 0) + 1; if (k.failed) stats.kfail++; else if (k.done) stats.kdone++; }
}
const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
console.log(`runs ${N} | avg depth ${avg(stats.depth)} | avg jumps ${avg(stats.jumps)} | max jumps ${Math.max(...stats.jumps)} | endings ${stats.endings} | crew deaths ${stats.deaths}`);
console.log('ended by', stats.causes);
const ids = Object.keys(stats.enc); console.log(`distinct encounters seen ${ids.length} | deduce right/wrong ${stats.deduce} | glyph understood/garbled ${stats.glyph} | chains finished ${stats.chains} | higher-tier givers opened ${stats.givers}`);
console.log('combat', stats.cb);
console.log('contracts', stats.ktypes, 'done', stats.kdone, 'failed', stats.kfail);
if (process.env.ENC) console.log(Object.entries(stats.enc).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + v).join(' '));
