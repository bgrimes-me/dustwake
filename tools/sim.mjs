// Headless balance sim: plays whole runs with every seat on AI. Run: node tools/sim.mjs [runs]
import { newGame, newRun, act, aiPlan, neighbors, encStage, optAvailable } from '../src/js/game.js';
import { ROLES } from '../src/js/data.js';
const N = +process.argv[2] || 30; const none = new Set();
const stats = { depth: [], jumps: [], deaths: 0, endings: 0, causes: {} };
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
      if (P.contracts[0]) act(G, { type: 'port', what: 'contract', id: P.contracts[0].id }, ctx);
      for (const c of G.roster) if (c.injured && s.scrip > 80) act(G, { type: 'port', what: 'heal', id: c.id }, ctx);
      if (s.scrip > 700 && P.mods[0]) act(G, { type: 'port', what: 'module', k: P.mods[0] }, ctx);
      act(G, { type: 'port', what: 'leave' }, ctx); continue;
    }
    if (run.mode === 'map') { const nb = neighbors(run, run.map.cur).filter(n => run.map.nodes[n].c > run.map.nodes[run.map.cur].c); const pick = nb.length ? nb[Math.floor(Math.random() * nb.length)] : neighbors(run, run.map.cur)[0]; act(G, { type: 'plot', node: pick }, ctx); }
    if (run.mode === 'combatEnd' || (run.mode === 'enc' && run.enc.done)) { act(G, { type: 'continue' }, ctx); continue; }
    if (run.ending) act(G, { type: 'dismissEnding' }, ctx);
    if (run.mode === 'mine' && run.mine.turn >= 5) { act(G, { type: 'endMining' }, ctx); continue; }
    aiPlan(G, none);
    act(G, { type: 'execute' }, ctx);
  }
  stats.depth.push(run.depth); stats.jumps.push(run.jumps); stats.endings += run.endings.length;
  if (run.over) { const k = run.over.why.replace(/ with .*/, ''); stats.causes[k] = (stats.causes[k] || 0) + 1; }
  stats.deaths += G.memorial.length;
}
const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
console.log(`runs ${N} | avg depth ${avg(stats.depth)} | avg jumps ${avg(stats.jumps)} | max jumps ${Math.max(...stats.jumps)} | endings ${stats.endings} | crew deaths ${stats.deaths}`);
console.log('ended by', stats.causes);
