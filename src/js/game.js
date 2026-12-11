// Game state, run generation, sector map, encounters, ports, contracts, mining, and the action reducer.
// The host owns G and applies actions; clients receive snapshots. Everything in G is plain JSON.
import { SKILLS, learn as learnSkill, sanitizePanel, ensureSheet, mounted, aiLearn } from './skills.js';
import { makeRng, rnext, rint, rpick, rchance, rshuffle, rweighted, clamp, uid } from './util.js';
import { SPECIES, GIVER_TITLES, PERSONAS, CHAINS, CONTRACT_POOL, ROLES, ROLE_NAME, REQUIRED, STAKES, FACTION_KINDS, FNAME, NODE_TYPES, ENCOUNTERS, WEAPONS, MODULES, GRADES, CONTRACT_TYPES, COMPLICATIONS, HULLS, FILLER_RUMORS, COMPONENTS, COMP_NAME } from './data.js';
import { newCrewSkilled as newCrew, refreshSk, skOn, skVal, crewAt, crewById, shipCrew, check, log, pushEv, stress, stressAll, injure, injureRandom, kill, facByRef, changeAtt, addDeed, rumorsFor, gainXp, LEVELS } from './rules.js';
import { getLang, render, parse, sameT, genClues, learn, genDeduce, pickOf, deduceSolved, MODES, ADJ, LANGS, WORDS } from './puzzles.js';
import { startCombat, resolveCombat, endCombatWon, resetPlans, aiCombat, aiEngineer, cargoShock, power, effPower, planPath, maxSteps, enemyPlans } from './combat.js';

export const SAVE_V = 1;
export const ENC = Object.fromEntries(ENCOUNTERS.map(e => [e.id, e]));

export function newGame() { return { v: SAVE_V, created: Date.now(), roster: [], memorial: [], runs: 0, best: 0, run: null }; }

export function defaultPlans() {
  return {
    commander: { order: 0, reroll: 0, cover: 0, choice: null, sk: {} },
    helm: { throttle: 2, rudder: 0, evasive: 0, spool: 0, jump: 0, path: [], dest: null, cover: 0, plot: null, sk: {} },
    engineer: { reactor: 6, power: { eng: 2, wep: 1, rad: 2, sen: 0, life: 1 }, overload: [0, 0, 0, 0, 0], purge: 0, repair: null, sk: {} },
    tactical: { w: [{ armed: 0, tick: 2 }, { armed: 0, tick: 3 }, { armed: 0, tick: 4 }, { armed: 0, tick: 4 }], target: null, comp: null, face: 0, sk: {} },
    comms: { freq: 0.5, band: 0, jam: 0, hail: 0, reply: [], sk: {} },
    science: { sweep: 0.5, mode: 0, scan: 0, probe: 0, target: null, sk: {} },
    props: {}, // proposals in encounters: role -> option index
  };
}

// ---------------- run generation ----------------
function genName(rng, kind) {
  const tpl = rpick(rng, FACTION_KINDS[kind].names);
  return tpl.replace(/\{(\w)\}/g, (_, k) => rpick(rng, FNAME[k]));
}
const SHIP_NAMES = ['Patience', 'Second Mortgage', 'Hard Bargain', 'Long Odds', 'Rust Bucket Rose', 'Dry Gulch', 'Prairie Comet', 'Tin Star', 'Last Chance', 'Old Faithless', 'Copper Kettle', 'Slow Burn', 'Lucky Thirteen', 'Cold Comfort', 'Mule Train'];

export function newRun(G, seed) {
  seed = seed >>> 0 || (Math.random() * 2 ** 32) >>> 0;
  const rng = makeRng(seed);
  const stakeK = rpick(rng, Object.keys(STAKES)), stake = STAKES[stakeK];
  const kinds = ['company', 'baron', 'settlement', 'military', 'raiders', 'guild', 'cult', 'motes', 'remnant', 'loomers'];
  const factions = kinds.map(k => ({ kind: k, name: genName(rng, k), att: k === 'raiders' ? -20 : FACTION_KINDS[k].alien ? 0 : rint(rng, -5, 10), color: FACTION_KINDS[k].color, deeds: [] }));
  const ship = {
    hull: 30, hullMax: 30, reactorMax: 8, cool: 2, heatCap: 14, coolant: 2, armor: 2, senBonus: 0, hardpoints: 3, coilBonus: 0, bunks: 6,
    weapons: ['repeater', 'coil'], modules: [], comps: Object.fromEntries(COMPONENTS.map(c => [c, 2])),
    heat: 0, fuel: 6, fuelMax: 8, supplies: 8, parts: 3, probes: 2, scrip: 0, cargo: [], cargoCap: 6, resolve: 2, resolveMax: 5,
  };
  Object.assign(ship, stake.start); ship.scrip = stake.start.scrip || 200;
  if (stake.cargo) ship.cargo.push(...stake.cargo.map(c => ({ ...c })));
  const run = {
    seed, rng, shipName: rpick(rng, SHIP_NAMES), stake: stakeK, depth: 0, jumps: 0, ship, seats: {}, factions,
    map: null, mode: 'map', enc: null, combat: null, mine: null, port: null, plans: defaultPlans(), ready: {},
    log: [], evq: [], evseq: 0, ev: [], deeds: [], echoes: [], contracts: [], givers: [], langs: {}, flags: {}, pendingAtt: [], ending: null, endings: [], over: null, turnRerolled: 0, purged: 0,
    started: Date.now(),
  };
  G.run = run; G.runs++;
  // Seat crew: reuse living roster first, recruit to fill.
  const free = G.roster.slice();
  for (const r of ROLES) {
    let c = free.find(x => x.role === r);
    if (!c) { c = newCrew(rng, r); G.roster.push(c); } else free.splice(free.indexOf(c), 1);
    run.seats[r] = c.id; c.runs++; c.stress = 0;
  }
  refreshSk(G);
  genGivers(run);
  genSector(run);
  log(run, `The ${run.shipName} reaches the edge of the Reach with an empty hold.`, 'story');
  arrive(G, run.map.cur, true);
  return run;
}

export function genSector(run) {
  const rng = run.rng, d = run.depth, nodes = [], edges = [];
  const cols = 6 + Math.min(2, d);
  for (let c = 0; c < cols; c++) {
    const n = c === 0 || c === cols - 1 ? 1 : rint(rng, 2, 3);
    for (let i = 0; i < n; i++) {
      const y = n === 1 ? 50 : 18 + (64 / (n - 1)) * i + rint(rng, -6, 6);
      let type = c === 0 ? 'port' : c === cols - 1 ? 'gate' : rweighted(rng, ['event', 'cloud', 'port', 'rig', 'hab', 'hostile'], t => ({ event: 34, cloud: 20, port: 10, rig: 6 + d * 2, hab: 10, hostile: 14 + d * 4 })[t]);
      nodes.push({ id: nodes.length, c, x: 6 + c * (88 / (cols - 1)) + rint(rng, -3, 3), y, type, f: 0, seen: c <= 1, visited: 0, enc: null });
    }
  }
  // guarantee a port mid-sector
  const mid = nodes.filter(n => n.c === Math.floor(cols / 2)); if (!nodes.some(n => n.c > 0 && n.c < cols - 1 && ['port', 'rig', 'hab'].includes(n.type))) mid[0].type = 'port';
  // edges: each node links to 1-2 in the next column; everyone reachable
  for (let c = 0; c < cols - 1; c++) {
    const A = nodes.filter(n => n.c === c), B = nodes.filter(n => n.c === c + 1);
    for (const a of A) { const s = B.slice().sort((p, q) => Math.abs(p.y - a.y) - Math.abs(q.y - a.y)); edges.push([a.id, s[0].id]); if (s[1] && rchance(rng, 0.45)) edges.push([a.id, s[1].id]); }
    for (const b of B) if (!edges.some(e => e[1] === b.id)) { const a = A.slice().sort((p, q) => Math.abs(p.y - b.y) - Math.abs(q.y - b.y))[0]; edges.push([a.id, b.id]); }
  }
  // owning factions
  const byType = { port: ['company', 'baron', 'guild', 'settlement'], rig: ['baron', 'guild', 'company'], hab: ['settlement'], cloud: ['company', 'baron', 'settlement', 'raiders'], event: ['company', 'baron', 'settlement', 'military', 'raiders', 'cult'], hostile: ['raiders', 'military', 'baron'], gate: ['military', 'baron', 'company'] };
  for (const n of nodes) { const k = rpick(rng, byType[n.type]); n.f = run.factions.findIndex(f => f.kind === k); }
  run.map = { nodes, edges, cur: 0, plot: null };
}
export const neighbors = (run, id) => run.map.edges.filter(e => e[0] === id || e[1] === id).map(e => e[0] === id ? e[1] : e[0]);
export const forwardNeighbors = (run, id) => run.map.edges.filter(e => e[0] === id).map(e => e[1]);

// ---------------- jumping and arrival ----------------
// Jumps between two systems (breadth-first over the lanes); Infinity if cut off
export function jumpsTo(run, a, b) {
  if (a === b) return 0; const seen = new Set([a]); let fr = [a];
  for (let d = 1; fr.length && d < 40; d++) { const nx = []; for (const x of fr) for (const n of neighbors(run, x)) { if (n === b) return d; if (!seen.has(n)) { seen.add(n); nx.push(n); } } fr = nx; }
  return Infinity;
}
// AI Helm picks the next jump when nobody at Helm does: toward the nearest open job, a port when hurting, else deeper.
export function aiHelmPlot(run) {
  const M = run.map, s = run.ship, cur = M.nodes[M.cur], jobs = run.contracts.filter(k => !k.done && !k.failed);
  let best = null;
  for (const n of neighbors(run, M.cur)) {
    const N = M.nodes[n]; let sc = (N.c - cur.c) * 2;
    for (const k of jobs) { const d = jumpsTo(run, n, k.dest); if (d < 6) sc += 6 - d + (k.deadline - run.jumps <= d + 1 ? 3 : 0); }
    if ((s.hull < s.hullMax * 0.5 || s.fuel <= 2) && ['port', 'rig', 'hab'].includes(N.type)) sc += 6;
    if (N.visited) sc -= 3;
    sc -= n * 0.001;
    if (!best || sc > best.sc) best = { n, sc };
  }
  if (best) { M.plot = best.n; run.plans.helm.plot = best.n; }
}
export function canJump(run, to) { return run.mode === 'map' && neighbors(run, run.map.cur).includes(to); }
export function doJump(G, to, humans) {
  const run = G.run, s = run.ship;
  if (!canJump(run, to)) return;
  const lean = skOn(G, 'helm', 'hlm_chart') && (run.jumps + 1) % 3 === 0;
  if (lean) log(run, 'A lean course off the chart table: no fuel burned.', 'good');
  else if (s.fuel > 0) s.fuel--; else { s.hull -= 3; s.supplies = Math.max(0, s.supplies - 1); log(run, 'No fuel. You limp across on thrusters and prayers.', 'bad'); }
  if (s.supplies > 0) s.supplies--; else { stressAll(G, 2); if (rchance(run.rng, 0.3)) injureRandom(G, 'starvation rations'); log(run, 'Out of supplies. The crew goes hungry.', 'bad'); }
  run.jumps++;
  s.heat = Math.max(0, s.heat - 4);
  for (const c of s.cargo) c.stab -= GRADES[c.g].decay * 2;
  const triage = skVal(G, 'science', 'sci_triage') && shipCrew(G).some(c => c.injured) && s.supplies > 0;
  if (triage) s.supplies--;
  for (const c of shipCrew(G)) { if (c.injured) { c.injured = Math.max(0, c.injured - (triage ? 2 : 1)); if (!c.injured) log(run, `${c.name} is back on their feet.`, 'good'); } if (c.traits.includes('greedy') && s.scrip < 100) stress(G, c, 1); }
  // spreading word: delayed attitude shifts
  run.pendingAtt = run.pendingAtt.filter(p => { if (p.at <= run.jumps) { changeAtt(run, run.factions[p.fi], p.n, false); return false; } return true; });
  // contract deadlines
  for (const k of run.contracts) if (!k.done && run.jumps > k.deadline) failContract(G, k, 'missed the deadline');
  run.flags.bell = 0;
  // crew at AI-held seats pick their own new skills on the way (humans pick on their sheet)
  for (const r of ROLES) { const c = crewAt(G, r); if (c && c.role === r && !(humans && humans.has(r)) && aiLearn(c, run.rng)) log(run, `${c.name} rewires the ${ROLE_NAME[r]} panel: ${c.skills.map(k => SKILLS[k].name).slice(-1)[0]}.`, 'info'); }
  pushEv(run, { k: 'jump' });
  arrive(G, to);
}

export function arrive(G, id, first) {
  const run = G.run, node = run.map.nodes[id];
  run.map.cur = id; run.map.plot = null; run.plans.helm.plot = null;
  const wasVisited = node.visited; node.visited = 1; node.seen = 1;
  for (const n of neighbors(run, id)) run.map.nodes[n].seen = 1;
  run.enc = null; run.port = null; run.mine = null; run.combat = null;
  resetPlans(run, true);
  if (first) { openPort(G, node); return; }
  // contracts ending here
  for (const k of run.contracts) if (!k.done && k.dest === id) if (arriveContract(G, k)) return;
  // echoes due
  const due = run.echoes.find(e => e.at <= run.jumps);
  if (due) { run.echoes.splice(run.echoes.indexOf(due), 1); startEncounter(G, due.enc); if (run.enc && due.g) run.enc.giver = due.g; return; }
  // newly opened givers with a chain hail you once
  const opener = (run.givers || []).find(g => g.hail && g.open && g.chain && !g.chainDone && g.step === 0);
  if (opener && rchance(run.rng, 0.5)) { opener.hail = 0; startEncounter(G, 'giver_hail'); run.enc.giver = opener.id; return; }
  // revenge: a vengeful faction sends hunters
  const hater = run.factions.filter(f => f.att <= -50 && !FACTION_KINDS[f.kind].alien).sort((a, b) => a.att - b.att)[0];
  if (hater && rchance(run.rng, 0.22)) { run.flags.hater = run.factions.indexOf(hater); return startEncounter(G, 'hunters'); }
  if (wasVisited && !['port', 'rig', 'hab', 'gate'].includes(node.type)) { run.mode = 'map'; log(run, 'Quiet. You\'ve been here before.'); return; }
  switch (node.type) {
    case 'port': case 'rig': case 'hab': { // dockside scenes play before the port opens
      if (!wasVisited && rchance(run.rng, node.type === 'hab' ? 0.45 : 0.3)) {
        const pool = ENCOUNTERS.filter(e => e.dock && e.where.includes(node.type) && (e.minDepth || 0) <= run.depth && encNeed(run, e, G) && !(run.flags['seen_' + e.id] >= (e.once ? 1 : 2)));
        if (pool.length) { const e = rweighted(run.rng, pool, e => (run.flags['seen_' + e.id] ? 0.3 : 1) * (e.w || 1)); run.flags['seen_' + e.id] = (run.flags['seen_' + e.id] || 0) + 1; return startEncounter(G, e.id); }
      }
      return openPort(G, node);
    }
    case 'cloud': return startEncounter(G, rchance(run.rng, 0.45) ? pickEncounter(run, 'cloud', G) : 'mine_offer');
    case 'gate': {
      const beat = STAKES[run.stake].beats[run.depth];
      if (beat && !run.flags['beat' + run.depth]) { run.flags['beat' + run.depth] = 1; return startEncounter(G, beat); }
      return startEncounter(G, 'gate');
    }
    case 'hostile': return startEncounter(G, pickEncounter(run, 'hostile', G));
    default: return startEncounter(G, pickEncounter(run, 'event', G));
  }
}
function pickEncounter(run, where, G) {
  const all = ENCOUNTERS.filter(e => e.where && e.where.includes(where) && (e.minDepth || 0) <= run.depth && (e.maxDepth == null || run.depth <= e.maxDepth) && encNeed(run, e, G));
  let pool = all.filter(e => !(run.flags['seen_' + e.id] >= (e.once ? 1 : 2 + run.depth))); if (!pool.length) pool = all.filter(e => !e.once);
  const e = rweighted(run.rng, pool, e => (run.flags['seen_' + e.id] ? 0.35 : 1) * (e.w || 1) * (e.need ? 1.6 : 1));
  run.flags['seen_' + e.id] = (run.flags['seen_' + e.id] || 0) + 1;
  return e.id;
}
// Encounter preconditions (`need` on an encounter): faction standing, deeds, flags, cargo, crew state.
export function encNeed(run, e, G) {
  const n = e.need; if (!n) return true;
  const fa = ref => facByRef(run, ref) || { att: 0, deeds: [] };
  if (n.att && fa(n.att[0]).att < n.att[1]) return false;
  if (n.below && fa(n.below[0]).att > n.below[1]) return false;
  if (n.flag && !run.flags[n.flag]) return false;
  if (n.noflag && run.flags[n.noflag]) return false;
  if (n.deed && !run.deeds.some(d => d.tag === n.deed)) return false;
  if (n.cargo && run.ship.cargo.filter(c => c.g !== 'crate').length < n.cargo) return false;
  if (n.scrip && run.ship.scrip < n.scrip) return false;
  if (n.hurt && run.ship.hull > run.ship.hullMax * 0.6) return false;
  if (n.contract && !run.contracts.some(k => !k.done)) return false;
  if (G && (n.stress || n.injured)) {
    const cs = shipCrew(G); if (!cs.length) return false;
    if (n.stress && cs.reduce((a, c) => a + c.stress, 0) / cs.length < n.stress) return false;
    if (n.injured && !cs.some(c => c.injured)) return false;
  }
  return true;
}

// ---------------- encounters ----------------
// Built-in utility encounters (not in the random pools)
ENC.mine_offer = { id: 'mine_offer', title: 'Rich haze', scene: 'cloud', stages: { s: { text: 'The cloud here glitters on the sensors. Frost-cage, thick enough to harvest. Nobody else in sight. Yet.', opts: [
  { st: 'engineer', t: 'Run out the coil and start mining', ok: { mine: 1 } },
  { st: 'commander', t: 'Move on', ok: {} },
] } } };
ENC.gate = { id: 'gate', title: 'The deep passage', scene: 'gate', stages: { s: { text: 'The haze thins into a long cold channel leading deeper into the Reach. Richer ground lies beyond, and meaner company.', opts: [
  { st: 'helm', t: 'Take the passage deeper', ok: { deeper: 1 } },
  { st: 'commander', t: 'Not yet. Stay in this sector.', ok: {} },
] } } };
ENC.survey = { id: 'survey', title: 'Survey site', scene: 'cloud', stages: { s: { text: 'The contract coordinates. Science needs a clean read of the cloud before you can report.', opts: [
  { st: 'science', t: 'Run the survey', dc: 11, tags: ['scan'], ok: { text: 'Survey logged. Deliver the report at any post.', survey: 1 }, no: { text: 'Bad read. Try again.', go: 's' } },
  { st: 'commander', t: 'Skip it', ok: {} },
] } } };
ENC.giver_hail = { id: 'giver_hail', title: 'A private band', scene: 'calm', stages: { s: { text: 'A hail on a private band. It\'s {giver}. "I have work, if you want it. The kind I only give to people I trust."', opts: [
  { st: 'comms', t: 'Take the job', ok: { takeChain: 1 } },
  { st: 'commander', t: 'Not now', ok: { text: '"Another time, then."' } },
] } } };
ENC.contract_ambush = { id: 'contract_ambush', title: 'The job had friends', scene: 'raiders', ships: ['raider', 'raider'], stages: { s: { text: 'You arrive at the drop and find guns instead of a dock. Someone sold out the route.', opts: [
  { st: 'tactical', t: 'Fight', ok: { combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
  { st: 'helm', t: 'Jink and run for the dock', dc: 13, tags: ['fly'], ok: { text: 'You make the dock with them on your tail.', deliver: 1 }, no: { combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
] } } };
ENC.bounty_target = { id: 'bounty_target', title: 'The mark', scene: 'raiders', stages: { s: { text: 'Your bounty mark sits right where the tip said, refueling.', opts: [
  { st: 'tactical', t: 'Take the shot', ok: { combat: { ships: ['lancer'], f: 'raiders', bounty: 1 } } },
  { st: 'comms', t: 'Order them to surrender', dc: 15, tags: ['talk'], ok: { text: 'They come quietly. Full bounty.', bountyDone: 1 }, no: { combat: { ships: ['lancer'], f: 'raiders', bounty: 1 } } },
] } } };

export function startEncounter(G, id) {
  const run = G.run, E = ENC[id];
  if (!E) { run.mode = 'map'; return; }
  run.mode = 'enc';
  const cs = shipCrew(G).filter(c => c.role !== 'commander');
  run.enc = { id, stage: 's', turn: 0, clock: 0, scanned: 0, text: [], done: 0, lock: 0, reso: 0, result: null, crew: cs.length ? rpick(run.rng, cs).id : null };
  resetPlans(run, true); run.plans.props = {}; run.plans.commander.choice = null;
  setupStage(G);
  log(run, subst(G, E.title) + '.', 'story');
  pushEv(run, { k: 'enc', id });
}
export const encStage = run => run.enc && ENC[run.enc.id] ? ENC[run.enc.id].stages[run.enc.stage] : null;
// Per-stage puzzle state: glyph clues (Comms) and the deduction bench (Science), rolled from the run's RNG.
function setupStage(G) {
  const run = G.run, enc = run.enc, st = encStage(run); if (!st) return;
  enc.gl = null; enc.pz = null; run.plans.comms.reply = [];
  if (st.glyph) { const L = getLang(run, st.glyph.lang); enc.gl = { lang: st.glyph.lang, clues: genClues(run.rng, L, st.glyph.say) }; }
  if (st.deduce) { enc.pz = genDeduce(run.rng, (st.deduce.items || []).length || 4); }
}
export const glyphLang = run => run.enc && run.enc.gl ? getLang(run, run.enc.gl.lang) : null;
// What the composed reply means in the current language: the matching intent key, '_' for nonsense, null if incomplete
export function replyIntent(run) {
  const st = encStage(run), L = glyphLang(run); if (!st || !st.glyph || !L) return null;
  const r = run.plans.comms.reply || []; if (r.length < 3) return null;
  const t = parse(L, r); const hit = t && st.glyph.say.find(i => sameT(i.w, t));
  return hit ? hit.k : '_';
}
export function deducePick(run) { const st = encStage(run); return st && st.deduce ? pickOf(run.plans.science.sweep, (st.deduce.items || []).length || 4) : null; }
export function deduceClues(G) {
  const run = G.run, st = encStage(run), pz = run.enc && run.enc.pz; if (!st || !pz) return [];
  return pz.clues.map(c => `${subst(G, st.deduce.it || 'It')} is ${ADJ[c.v][c.m]}.`);
}

export function optAvailable(G, o) {
  const run = G.run, s = run.ship, st = encStage(run), r = o.req || {};
  if (o.hide && o.hide.scan && run.enc.scanned) return { ok: false, hidden: true };
  if (o.hide && o.hide.flag && run.flags[o.hide.flag]) return { ok: false, hidden: true };
  if (o.show && o.show.flag && !run.flags[o.show.flag]) return { ok: false, hidden: true };
  if (o.show && o.show.deed && !run.deeds.some(d => d.tag === o.show.deed)) return { ok: false, hidden: true };
  if (r.scan && !run.enc.scanned) return { ok: false, why: 'needs a scan' };
  if (r.lock && !lockOn(run, o)) return { ok: false, why: 'needs a signal lock' };
  if (r.reso && !resoOn(run)) return { ok: false, why: 'needs resonance' };
  if (r.reply && (run.plans.comms.reply || []).length < 3) return { ok: false, why: 'compose a reply on the glyph pad' };
  if (r.cargo && s.cargo.filter(c => c.g !== 'crate').length < r.cargo) return { ok: false, why: `needs ${r.cargo} canisters` };
  if (r.space && s.cargoCap - s.cargo.length < r.space) return { ok: false, why: 'hold is full' };
  if (r.flag && !run.flags[r.flag]) return { ok: false, why: r.why || 'you lack proof' };
  if (r.att) { const f = facByRef(run, r.att[0]); if (!f || f.att < r.att[1]) return { ok: false, why: `needs standing with ${f ? f.name : r.att[0]}` }; }
  if (r.species && !shipCrew(G).some(c => c.species === r.species)) return { ok: false, why: `needs a ${r.species[0].toUpperCase() + r.species.slice(1)} aboard` };
  if (r.injured && !shipCrew(G).some(c => c.injured)) return { ok: false, why: 'nobody is hurt' };
  if (r.weapons && s.weapons.length < r.weapons) return { ok: false, why: 'not enough guns' };
  if (o.cost) for (const k in o.cost) if ((s[k] || 0) < o.cost[k]) return { ok: false, why: `needs ${o.cost[k]} ${k}` };
  return { ok: true };
}
const sig = (run, o) => (o && o.signal) || (encStage(run) || {}).signal;
export function lockOn(run, o) { const S = sig(run, o); if (!S) return false; const c = run.plans.comms; return Math.abs(c.freq - S.f) < 0.035 && c.band === S.b; }
export function resoOn(run) { const st = encStage(run); if (!st || !st.reso) return false; const p = run.plans; return Math.abs(p.engineer.reactor / 10 - st.reso.r) < 0.11 && Math.abs(p.science.sweep - st.reso.s) < 0.06; }
export function anySignal(run) { const st = encStage(run); if (!st) return null; return st.signal || (st.opts.find(o => o.signal) || {}).signal || null; }

function subst(G, text) {
  if (!text) return text; const run = G.run;
  return text.replace(/\{(\w+)\}/g, (m, k) => {
    if (k === 'ship') return run.shipName;
    if (k === 'hater') return run.factions[run.flags.hater || 0].name;
    if (k === 'crew') { const c = run.enc && run.enc.crew && crewById(G, run.enc.crew); return c ? c.name.split(' ')[0] : 'your crewmate'; }
    if (k === 'giver') { const g = run.enc && run.enc.giver && giverById(run, run.enc.giver); return g ? `${g.name}` : 'your contact'; }
    if (k === 'local') return run.factions[run.map.nodes[run.map.cur].f].name;
    const f = run.factions.find(x => x.kind === k); return f ? f.name : m;
  });
}
export const encText = (G, t) => subst(G, t);

function resolveEncounter(G) {
  const run = G.run, enc = run.enc, E = ENC[enc.id], st = E.stages[enc.stage], P = run.plans;
  if (enc.done) return;
  enc.turn++; run.turnRerolled = 0;
  const lines = [];
  // Science scan button: first scan reads the stage; on a deduction bench each scan logs one sensor mode's column
  if (P.science.scan && effPower(run).sen >= 0) {
    if (!enc.scanned) { enc.scanned = 1; lines.push('SCAN: ' + (st.scan ? subst(G, st.scan) : 'nothing unusual.')); }
    if (enc.pz) { const m = P.science.mode | 0; if (!enc.pz.seen[m]) { enc.pz.seen[m] = 1; lines.push(`BENCH: ${MODES[m]} readings logged.`); } else if (enc.scanned) lines.push(`BENCH: ${MODES[m]} already logged. Turn the mode switch.`); }
    pushEv(run, { k: 'scan' });
  }
  const idx = P.commander.choice;
  const o = idx != null ? st.opts[idx] : null;
  if (o && optAvailable(G, o).ok) {
    if (o.cost) for (const k in o.cost) run.ship[k] -= o.cost[k];
    let out = o.ok;
    if (o.deduce) { // no dice: the bench is right or wrong
      const pick = deducePick(run), right = pick === enc.pz.ans; const it = (st.deduce.items || [])[pick] || 'it';
      lines.push(`Science flags ${it}.`); out = right ? o.ok : (o.no || {});
      if (right) for (const c of shipCrew(G)) gainXp(G, c, 0.5);
      run.stats = run.stats || {}; run.stats[right ? 'dedOk' : 'dedNo'] = (run.stats[right ? 'dedOk' : 'dedNo'] || 0) + 1;
    } else if (o.says) { // the glyph reply decides what was said
      const k = replyIntent(run) || '_'; const L = glyphLang(run);
      const t = parse(L, P.comms.reply); lines.push(`Comms sends: "${t ? t.join(' ').toUpperCase() : 'gibberish'}".`);
      if (k !== '_') { learn(L, st.glyph.say.find(i => i.k === k).w); }
      run.stats = run.stats || {}; run.stats[k !== '_' ? 'glOk' : 'glNo'] = (run.stats[k !== '_' ? 'glOk' : 'glNo'] || 0) + 1;
      out = o.says[k] || o.says._ || {};
    } else if (o.dc) { const r = check(G, o.st, o.tags || [], o.dc + Math.floor(run.depth / 2), subst(G, o.t)); out = r.ok ? o.ok : (o.no || {}); }
    applyOutcome(G, out, lines);
  } else if (st.clock) {
    enc.clock++;
    if (enc.clock >= st.clock.max) applyOutcome(G, st.clock.final, lines);
    else { applyOutcome(G, { ...st.clock.each, go: enc.stage }, lines); }
  } else if (!P.science.scan) { lines.push('Nobody committed to anything.'); }
  enc.text.push(...lines.map(l => subst(G, l)));
  for (const l of lines) log(run, subst(G, l), 'enc');
  P.commander.choice = null; P.props = {}; P.science.scan = 0;
  for (const r of ROLES) run.ready[r] = false;
}

function applyOutcome(G, out, lines) {
  const run = G.run, s = run.ship, enc = run.enc;
  if (!out) out = {};
  if (out.text) lines.push(out.text);
  if (out.scanNow) { enc.scanned = 1; const st = encStage(run); if (st && st.scan) lines.push('SCAN: ' + st.scan); }
  if (out.res) for (const k in out.res) {
    const v = out.res[k];
    if (k === 'hull') { s.hull = Math.min(s.hullMax, s.hull + v); if (v < 0) pushEv(run, { k: 'hullhit', dmg: -v }); }
    else s[k] = Math.max(0, Math.min(k === 'fuel' ? s.fuelMax : k === 'resolve' ? s.resolveMax : 1e9, (s[k] || 0) + v));
  }
  if (out.stress) stressAll(G, out.stress);
  if (out.calm) for (const c of shipCrew(G)) stress(G, c, -out.calm);
  if (out.rest) { for (const c of shipCrew(G)) stress(G, c, -4); s.resolve = Math.min(s.resolveMax, s.resolve + 1); }
  if (out.resolve) s.resolve = Math.min(s.resolveMax, s.resolve + out.resolve);
  if (out.heal) { for (const c of shipCrew(G)) if (c.injured) { c.injured = 0; lines.push(`${c.name} is patched up.`); } }
  if (out.cargoShock) cargoShock(G, out.cargoShock, null, 0, true);
  if (out.chill) for (const c of s.cargo) c.stab = Math.min(100, c.stab + out.chill);
  if (out.compHit) { const ck = rpick(run.rng, COMPONENTS.filter(c => s.comps[c] > 0)); if (ck) { s.comps[ck]--; lines.push(`${COMP_NAME[ck]} goes dark.`); } }
  if (out.fixAll) for (const k in s.comps) s.comps[k] = 2;
  if (out.cargo) for (const [g, n, stab] of out.cargo) for (let i = 0; i < n && s.cargo.length < s.cargoCap; i++) s.cargo.push({ g, stab: stab + rint(run.rng, -5, 10) });
  if (out.loseCargo) { for (let i = 0; i < out.loseCargo; i++) { const j = s.cargo.findIndex(c => c.g !== 'crate' && !c.k); if (j >= 0) s.cargo.splice(j, 1); } }
  if (out.loseCrate) s.cargo = s.cargo.filter(c => c.g !== 'crate');
  if (out.att) for (const [ref, n] of out.att) changeAtt(run, facByRef(run, ref), n);
  if (out.deed) { const ds = Array.isArray(out.deed[0]) ? out.deed : [out.deed]; for (const [ref, tag] of ds) addDeed(run, facByRef(run, ref), tag); }
  if (out.flag) for (const f of [].concat(out.flag)) run.flags[f] = 1;
  if (out.unflag) delete run.flags[out.unflag];
  if (out.lang) { const L = getLang(run, out.lang); learn(L, out.words || WORDS); lines.push(`Comms can read more of the ${LANGS[out.lang]}.`); }
  if (out.learnSome) { const st = encStage(run), L = glyphLang(run); if (st && st.glyph && L) { const need = [...new Set(st.glyph.say.flatMap(i => i.w))].filter(w => !L.known.includes(w)); let n = out.learnSome; while (n-- > 0 && need.length) learn(L, need.splice(rint(run.rng, 0, need.length - 1), 1)); } }
  if (out.upgrade) { let n = out.upgrade; for (const c of s.cargo) if (n > 0 && !c.k && (c.g === 'crude' || c.g === 'raw')) { c.g = 'refined'; c.stab = Math.max(30, c.stab - 10); c.stamp = 1; n--; } }
  if (out.loseWeapon) { const i = s.weapons.indexOf(out.loseWeapon); if (i >= 0 && s.weapons.length > 1) { s.weapons.splice(i, 1); lines.push(`They strip the ${WEAPONS[out.loseWeapon].name} off your hull.`); } }
  if (out.injure) injureRandom(G, 'hurt on the job');
  if (out.injureCrew) { const c = enc && enc.crew && crewById(G, enc.crew); if (c) injure(G, c, 'hurt on the job'); }
  if (out.recruit) recruitFree(G);
  if (out.loseCrew) { const c = (out.loseCrew === 'named' && enc && crewById(G, enc.crew)) || crewAt(G, rpick(run.rng, ['tactical', 'comms', 'science', 'helm'])); if (c) { G.roster = G.roster.filter(x => x.id !== c.id); for (const r in run.seats) if (run.seats[r] === c.id) run.seats[r] = null; lines.push(`${c.name} is taken away.`); } }
  if (out.xp) for (const c of shipCrew(G)) gainXp(G, c, out.xp * 0.5);
  if (out.echo) run.echoes.push({ enc: out.echo[0], at: run.jumps + out.echo[1] });
  if (out.reveal) { let n = out.reveal; for (const nd of run.map.nodes) if (!nd.seen && n-- > 0) nd.seen = 1; }
  if (out.module && MODULES[out.module] && !s.modules.includes(out.module)) { MODULES[out.module].apply(s); s.modules.push(out.module); lines.push(`${MODULES[out.module].name} fitted.`); }
  if (out.weapon && WEAPONS[out.weapon]) { if (s.weapons.length < s.hardpoints) { s.weapons.push(out.weapon); lines.push(`${WEAPONS[out.weapon].name} mounted.`); } else { s.scrip += Math.round(WEAPONS[out.weapon].cost * 0.5); lines.push(`No free hardpoint. You sell the ${WEAPONS[out.weapon].name} on.`); } }
  if (out.vouch) vouchFor(G, out.vouch, lines);
  if (out.survey) { const k = run.contracts.find(k => !k.done && k.type === 'survey' && k.dest === run.map.cur); if (k) { k.surveyed = 1; lines.push('Report ready.'); } }
  if (out.deliver || out.bountyDone) { const k = run.contracts.find(k => !k.done && k.dest === run.map.cur); if (k) completeContract(G, k); }
  if (out.kfail) { const k = run.contracts.find(k => !k.done && k.dest === run.map.cur); if (k) failContract(G, k, out.kfail === 1 ? 'the job went wrong' : out.kfail); }
  if (out.chain) chainEnd(G, out.chain, lines);
  if (out.takeChain) offerChain(G, lines);
  if (out.ending) { run.pendingEnding = out.ending; }
  if (s.hull <= 0) { enc.done = 1; return shipLost(G, 'destroyed'); }
  if (out.combat) { enc.done = 1; run.combatSpec = out.combat; run.afterCombat = out.combat.bounty ? 'bounty' : out.combat.deliver ? 'deliver' : null; startCombat(G, { ...out.combat, ships: out.combat.ships.concat(run.depth >= 2 && !out.combat.boss && !out.combat.solo ? ['raider'] : []) }); return; }
  if (out.mine) { enc.done = 1; if (out.rich) run.flags.richMine = out.rich; return startMining(G); }
  if (out.deeper) { enc.done = 1; return goDeeper(G); }
  if (out.port) { enc.done = 1; enc.result = 1; enc.toPort = 1; return; }
  if (out.go) { if (out.go !== enc.stage) { enc.clock = 0; enc.stage = out.go; setupStage(G); } return; }
  enc.done = 1; enc.result = 1;
  if (run.pendingEnding) reachEnding(G);
}

export function finishEncounter(G) {
  const run = G.run; if (!(run.mode === 'enc' && run.enc && run.enc.done)) return;
  const id = run.enc.id, toPort = run.enc.toPort; run.enc = null; run.mode = 'map';
  const node = run.map.nodes[run.map.cur];
  if (node.type === 'gate' && id !== 'gate') startEncounter(G, 'gate'); // after the arc beat, offer the passage
  else if (['port', 'rig', 'hab'].includes(node.type) && (id === 'settlement_plea' || ENC[id].dock)) openPort(G, node);
  else if (toPort && ['port', 'rig', 'hab'].includes(node.type)) openPort(G, node);
}

function reachEnding(G) {
  const run = G.run, k = run.pendingEnding; run.pendingEnding = null;
  run.endings.push(k); run.ending = k; G.best = Math.max(G.best, run.depth + 1);
  log(run, 'An ending is written. The Reach goes on.', 'story'); pushEv(run, { k: 'ending', id: k });
}

function goDeeper(G) {
  const run = G.run;
  for (const k of run.contracts) if (!k.done) failContract(G, k, 'left the sector');
  run.depth++; G.best = Math.max(G.best, run.depth);
  genSector(run); log(run, `Sector ${run.depth + 1}. The haze is thicker here, and colder.`, 'story');
  run.mode = 'map'; arrive(G, 0, true);
}

function recruitFree(G) {
  const run = G.run;
  if (shipCrew(G).length >= run.ship.bunks) { log(run, 'No bunk for another hand. They ride to the next post and leave.', 'info'); run.ship.scrip += 40; return; }
  const empty = ROLES.find(r => !run.seats[r]);
  const c = newCrew(run.rng, empty || rpick(run.rng, ROLES), run.depth);
  G.roster.push(c); if (empty) run.seats[empty] = c.id; else (run.reserve = run.reserve || []).push(c.id);
  log(run, `${c.name} joins the crew${empty ? ' at ' + ROLE_NAME[empty] : ''}.`, 'good');
}

// ---------------- mining ----------------
function startMining(G) {
  const run = G.run;
  run.mode = 'mine';
  run.mine = { turn: 0, yield: 0, coil: 0, pocket: 0.15 + rnext(run.rng) * 0.7, rich: (0.8 + rnext(run.rng) * 0.6 + run.depth * 0.2) * (run.flags.richMine || 1), crit: 0, got: 0 };
  run.flags.richMine = 0; resetPlans(run, true);
  log(run, 'Coil out. Science: find the richest pocket. Engineer: feed the coil (weapons bus). Helm: hold at throttle 1.', 'story');
  pushEv(run, { k: 'mine' });
}
function resolveMining(G) {
  const run = G.run, M = run.mine, P = run.plans, s = run.ship, p = effPower(run);
  M.turn++; run.turnRerolled = 0;
  const lines = [];
  const match = clamp(1 - Math.abs(P.science.sweep - M.pocket) * 4, 0, 1);
  const steady = P.helm.throttle === 1 ? 1 : P.helm.throttle === 0 ? 0.6 : 0.4;
  const coilP = p.wep + (P.engineer.overload[1] ? 2 : 0);
  M.coil += coilP - 1 - (P.engineer.purge ? 4 : 0) - Math.floor(s.cool / 2);
  M.coil = Math.max(0, M.coil);
  if (P.engineer.purge) lines.push('Coil vented.');
  const tune = skVal(G, 'science', 'sci_tuner');
  if (tune) M.coil += Math.round(tune);
  const got = coilP * match * steady * M.rich * (1 + s.coilBonus) * 14 * (1 + 0.3 * tune);
  M.yield += got;
  lines.push(`Yield +${Math.round(got)} (pocket match ${Math.round(match * 100)}%, ${steady === 1 ? 'holding steady' : 'drifting'}). Coil heat ${M.coil}/10.`);
  while (M.yield >= 30 && s.cargo.length < s.cargoCap) {
    M.yield -= 30; const g = match > 0.8 && steady === 1 ? 'crude' : 'raw';
    s.cargo.push({ g, stab: 70 + rint(run.rng, 0, 20) }); M.got++; lines.push(`Canister filled: ${GRADES[g].name}.`);
  }
  if (s.cargo.length >= s.cargoCap) lines.push('Hold is full.');
  M.pocket = clamp(M.pocket + (rnext(run.rng) - 0.5) * 0.18, 0.05, 0.95); // density currents drift
  if (M.coil >= 10) { M.crit++; lines.push(`COIL CRITICAL. The cloud is warming. Vent, cut power or leave. (${3 - M.crit} turns)`); pushEv(run, { k: 'alarm' }); }
  else M.crit = 0;
  for (const l of lines) log(run, l, 'enc');
  run.mine.last = lines;
  if (M.crit >= 3) {
    log(run, 'The cloud ignites. A blast furnace rolls over the ship.', 'bad');
    s.hull -= 10; cargoShock(G, 50, run.evq, 0, false); pushEv(run, { k: 'furnace' });
    stressAll(G, 2); const f = facByRef(run, 'local'); changeAtt(run, f, -20); addDeed(run, f, 'left_miners');
    if (s.hull <= 0) return shipLost(G, 'burned in a blast furnace');
    run.mode = 'map'; run.mine = null; return;
  }
  if (P.helm.jump) { endMining(G); return; }
  if (M.turn > 1 && rchance(run.rng, 0.1 + run.depth * 0.04)) {
    log(run, 'Claim jumpers drop out of the haze!', 'bad');
    run.mine = null; startCombat(G, { ships: run.depth >= 1 ? ['raider', 'raider'] : ['raider'], f: 'raiders' }); return;
  }
  for (const r of ROLES) run.ready[r] = false;
  P.engineer.purge = 0;
}
export function endMining(G) { const run = G.run; if (!run.mine) return; log(run, `Coil stowed. ${run.mine.got} canister${run.mine.got === 1 ? '' : 's'} filled.`, 'good'); for (const c of shipCrew(G)) gainXp(G, c, 1); run.mine = null; run.mode = 'map'; }

// ---------------- ports ----------------
export function openPort(G, node) {
  const run = G.run, rng = run.rng, f = run.factions[node.f], depth = run.depth;
  const priceMod = 1 - clamp(f.att, -60, 60) / 300;
  const recruits = []; for (let i = 0; i < (node.type === 'hab' ? 2 : 1 + rint(rng, 0, 1)); i++) recruits.push(newCrew(rng, rpick(rng, ROLES), depth));
  const wpool = Object.keys(WEAPONS).filter(k => (WEAPONS[k].depth || 0) <= depth), mpool = Object.keys(MODULES);
  run.port = {
    node: node.id, f: node.f, type: node.type, priceMod,
    prices: { fuel: Math.round(30 * priceMod), supplies: Math.round(20 * priceMod), parts: Math.round(45 * priceMod), probes: Math.round(60 * priceMod), coolant: Math.round(55 * priceMod), repair: Math.round(16 * priceMod), heal: Math.round(60 * priceMod) },
    sell: Object.fromEntries(Object.keys(GRADES).map(g => [g, Math.round(GRADES[g].price * (node.type === 'rig' ? 1.25 : node.type === 'hab' ? 0.85 : 1) * (1 + depth * 0.15) / priceMod)])),
    refine: node.type === 'rig' ? Math.round(110 * priceMod) : 0,
    recruits, wares: rshuffle(rng, wpool).slice(0, 2), mods: rshuffle(rng, mpool).slice(0, node.type === 'hab' ? 1 : 3),
    contracts: genContracts(G, node), rumors: rumorsFor(run, 2).concat([rpick(rng, FILLER_RUMORS)]),
  };
  if (f.att <= -50) { run.port.closed = 1; }
  run.mode = 'port';
  // surveys and passengers pay out at any post of the giver
  for (const k of run.contracts) if (!k.done && k.type === 'survey' && k.surveyed && run.factions[k.giver].kind === f.kind) completeContract(G, k);
  pushEv(run, { k: 'port' });
}
// ---- mission givers (design doc 6.6): named people with tiers, memory, vouching and contract chains ----
export const giverById = (run, id) => (run.givers || []).find(g => g.id === id);
export function genGivers(run) {
  const rng = run.rng; run.givers = [];
  run.factions.forEach((f, fi) => {
    if (!GIVER_TITLES[f.kind]) return;
    const chains = Object.keys(CHAINS).filter(k => CHAINS[k].kind === f.kind);
    for (let tier = 1; tier <= 3; tier++) {
      const sp = rpick(rng, Object.keys(SPECIES).filter(k => k !== 'vesk' || tier > 1)), S = SPECIES[sp];
      run.givers.push({ id: 'g' + fi + tier, f: fi, tier, name: (tier === 3 && f.kind === 'baron' ? 'Baron ' : '') + rpick(rng, S.first) + ' ' + rpick(rng, S.last), title: GIVER_TITLES[f.kind][tier - 1], pers: rpick(rng, Object.keys(PERSONAS)), done: 0, failed: 0, met: 0, open: tier === 1 ? 1 : 0, chain: tier >= 2 && chains.length ? chains[(tier - 2) % chains.length] : null, step: 0 });
    }
  });
}
export function giverOpen(run, g) {
  const f = run.factions[g.f];
  if (!g.open && ((g.tier === 2 && f.att >= 25) || (g.tier === 3 && f.att >= 50))) { g.open = 1; log(run, `${g.name}, ${g.title} for ${f.name}, has heard of you.`, 'good'); g.hail = 1; }
  return !!g.open;
}
export function giverMood(run, g) { return g.failed > g.done ? 'burned' : g.done >= 3 ? 'loyal' : g.done ? 'good' : 'new'; }
export const giverLine = (run, g) => PERSONAS[g.pers][giverMood(run, g)];
function vouchFor(G, ref, lines) { // an introduction: the next closed giver of that faction opens
  const run = G.run, f = typeof ref === 'number' ? run.factions[ref] : facByRef(run, ref); if (!f) return;
  const g = run.givers.filter(x => run.factions[x.f] === f && !x.open).sort((a, b) => a.tier - b.tier)[0];
  if (g) { g.open = 1; g.hail = 1; lines && lines.push(`Word reaches ${g.name}, ${g.title} for ${f.name}. They'll see you now.`); log(run, `${g.name} (${f.name}) will take your calls.`, 'good'); }
}
// Givers present at a port: the owning faction's open givers; the raiders' fence drinks anywhere they aren't hated.
export function portGivers(run, node) {
  if (!run.givers) genGivers(run);
  const out = run.givers.filter(g => g.f === node.f && giverOpen(run, g));
  const rf = run.factions.findIndex(f => f.kind === 'raiders');
  if (node.type === 'port' && run.factions[rf].att >= -15) for (const g of run.givers) if (g.f === rf && giverOpen(run, g)) out.push(g);
  return out;
}
function genContracts(G, node) {
  const run = G.run, rng = run.rng, out = [];
  if (!run.map.nodes.some(n => n.c > node.c)) return out;
  for (const g of portGivers(run, node)) {
    if (g.failed > g.done + 1 && run.factions[g.f].att < 25) continue; // burned: no work for you
    const chainStep = g.chain && g.step < CHAINS[g.chain].steps.length && !run.contracts.some(k => !k.done && k.chain === g.chain);
    const n = chainStep ? 1 : g.tier === 1 && node.type !== 'hab' ? 1 + rint(rng, 0, 1) : 1;
    for (let i = 0; i < n; i++) { const k = makeContract(G, g, node, chainStep && i === 0); if (k) out.push(k); }
  }
  return out;
}
// One contract from giver g, from `node` to a later system. chain: offer the giver's next chain step.
function makeContract(G, g, node, chain) {
  const run = G.run, rng = run.rng, later = run.map.nodes.filter(n => n.c > node.c); if (!later.length) return null;
  const step = chain ? CHAINS[g.chain].steps[g.step] : null, kind = run.factions[g.f].kind;
  const type = step ? step.type : rpick(rng, kind === 'raiders' ? ['smuggle', 'smuggle', 'bounty', 'salvage'] : CONTRACT_POOL[kind] || Object.keys(CONTRACT_TYPES));
  const T = CONTRACT_TYPES[type];
  const pool = type === 'survey' ? later.filter(x => x.type === 'cloud').concat(later).slice(0, 4) : T.cargo || type === 'passenger' ? later.filter(x => ['port', 'rig', 'hab'].includes(x.type)).concat(later).slice(0, 5) : later;
  const dest = rpick(rng, pool), dist = dest.c - node.c;
  const comp = step && step.comp ? step.comp : type === 'smuggle' && rchance(rng, 0.5) ? 'wanted' : rpick(rng, g.tier >= 2 ? COMPLICATIONS.concat(['ambush', 'unstable']) : COMPLICATIONS);
  const mult = [1, 1, 1.45, 2][g.tier] * (step ? 1.25 : 1);
  const k = { id: uid(), type, giver: g.f, gid: g.id, dest: dest.id, n: T.cargo ? rint(rng, 1, 3) : 0, deadline: run.jumps + dist + 2 + rint(rng, 0, 1), pay: Math.round((T.pay * (1 + run.depth * 0.35) * (0.85 + rnext(rng) * 0.4) + dist * 25) * mult), comp, hull: type === 'bounty' ? rpick(rng, run.depth >= 1 ? ['raider', 'lancer', 'lancer'] : ['raider', 'lancer']) : null };
  if (T.cargo) k.pay += k.n * 30;
  if (step) { k.chain = g.chain; k.step = g.step; k.desc = step.desc; if (step.enc) k.enc = step.enc; }
  return k;
}
// A giver hails with the next step of their chain (design doc 6.6: direct hails). Plays as an encounter.
function giverHail(G, g, delay = 1) { const run = G.run; if (g && g.chain && !g.chainDone && !run.echoes.some(e => e.g === g.id)) run.echoes.push({ enc: 'giver_hail', at: run.jumps + delay, g: g.id }); }
function offerChain(G, lines) {
  const run = G.run, g = giverById(run, run.enc.giver); if (!g || !g.chain || g.chainDone) return;
  const k = makeContract(G, g, run.map.nodes[run.map.cur], true);
  if (!k) { giverHail(G, g, 2); lines.push('"Not here. Find me past the passage."'); return; }
  const s = run.ship; if (k.n && s.cargoCap - s.cargo.length < k.n) { lines.push('Your hold is too full for the job. They\'ll call again.'); giverHail(G, g, 2); return; }
  for (let i = 0; i < k.n; i++) s.cargo.push({ g: k.type === 'fragile' ? 'crude' : 'raw', stab: k.comp === 'unstable' ? 45 : k.type === 'fragile' ? 70 : 90, k: k.id });
  run.contracts.push(k); g.met = 1; lines.push(`Contract taken: ${CONTRACT_TYPES[k.type].label}, ${k.pay} scrip. ${contractText(run, k)}`);
}
export function contractText(run, k) {
  const T = CONTRACT_TYPES[k.type], d = run.map.nodes[k.dest], g = giverById(run, k.gid);
  return (k.desc || T.desc).replace('{n}', k.n).replace('{dest}', `${NODE_TYPES[d.type].name} (${String.fromCharCode(65 + d.id % 26)}${d.id})`).replace('{hull}', HULLS[k.hull] ? HULLS[k.hull].name : '').replace('{giver}', g ? g.name : run.factions[k.giver].name).replace(/\{(\w+)\}/g, (m, kk) => { const f = run.factions.find(x => x.kind === kk); return f ? f.name : m; });
}
export const COMP_TEXT = { unstable: 'The canisters are already failing.', wanted: 'Someone is looking for this cargo.', ambush: 'The route has been sold to raiders.', lying: 'The giver means to short-change you.', none: 'Clean job.' };
// Science or Comms reads a job before signing: reveals its complication (one try each per job)
function vetContract(G, kid, st) {
  const run = G.run, k = run.port.contracts.find(x => x.id === kid); if (!k || k.vet && k.vet[st]) return;
  k.vet = k.vet || {}; k.vet[st] = 1;
  const r = check(G, st, st === 'science' ? ['scan'] : ['talk'], 12 + Math.floor(run.depth / 2) + (k.comp === 'lying' && st === 'science' ? 3 : 0), st === 'science' ? 'Vet the cargo' : 'Read the giver');
  if (r.ok) { k.known = 1; log(run, `Vetted: ${COMP_TEXT[k.comp]}`, k.comp === 'none' ? 'good' : 'bad'); if (r.crit && k.comp !== 'none') { k.pay = Math.round(k.pay * 1.2); log(run, 'Caught them in it. They sweeten the pay.', 'good'); } }
  else log(run, 'You can\'t get a straight read on the job.', 'info');
}
function takeContract(G, kid) {
  const run = G.run, P = run.port, k = P.contracts.find(x => x.id === kid); if (!k) return;
  const s = run.ship;
  const slots = 3 + Math.floor(((crewAt(G, 'commander') || { level: 0 }).level) / 2);
  if (run.contracts.filter(x => !x.done).length >= slots) return log(run, `The Commander can only juggle ${slots} contracts.`, 'info');
  if (k.n && s.cargoCap - s.cargo.length < k.n) return log(run, 'Not enough room in the hold.', 'info');
  for (let i = 0; i < k.n; i++) s.cargo.push({ g: k.type === 'fragile' ? 'crude' : 'raw', stab: k.comp === 'unstable' ? 45 : k.type === 'fragile' ? 70 : 90, k: k.id });
  P.contracts = P.contracts.filter(x => x !== k); run.contracts.push(k);
  const g = giverById(run, k.gid); if (g) g.met = 1;
  if (k.comp === 'wanted' && k.type === 'passenger') { run.echoes.push({ enc: 'hunters', at: run.jumps + 1 }); run.flags.hater = run.factions.findIndex(f => f.kind === 'military'); }
  log(run, `Contract taken: ${CONTRACT_TYPES[k.type].label} for ${g ? g.name + ' (' + run.factions[k.giver].name + ')' : run.factions[k.giver].name}, ${k.pay} scrip.`, 'good');
}
function arriveContract(G, k) {
  const run = G.run;
  if (k.enc) { startEncounter(G, k.enc); if (run.enc) run.enc.giver = k.gid; return true; }
  if (k.type === 'bounty') { startEncounter(G, 'bounty_target'); return true; }
  if (k.type === 'survey') { if (!k.surveyed) { startEncounter(G, 'survey'); return true; } return false; }
  if (k.comp === 'ambush' && !k.ambushed) { k.ambushed = 1; startEncounter(G, 'contract_ambush'); return true; }
  if (CONTRACT_TYPES[k.type].enc) { if (k.type === 'smuggle' && k.comp !== 'wanted' && rchance(run.rng, 0.6)) { completeContract(G, k); return false; } startEncounter(G, CONTRACT_TYPES[k.type].enc); if (run.enc) run.enc.giver = k.gid; return true; }
  completeContract(G, k); return false;
}
export function completeContract(G, k) {
  const run = G.run, s = run.ship;
  let pay = k.pay;
  if (k.n) { const mine = s.cargo.filter(c => c.k === k.id); pay = Math.round(k.pay * mine.length / k.n); s.cargo = s.cargo.filter(c => c.k !== k.id); if (mine.length < k.n) log(run, `Only ${mine.length} of ${k.n} canisters made it.`, 'bad'); }
  if (k.comp === 'lying') { pay = Math.round(pay / 2); log(run, 'The giver short-changes you. "Market moved."', 'bad'); }
  s.scrip += pay; k.done = 1;
  const f = run.factions[k.giver]; changeAtt(run, f, pay > 0 ? 12 : -5); addDeed(run, f, pay > 0 ? 'finished_contract' : 'broke_contract');
  for (const c of shipCrew(G)) gainXp(G, c, 1);
  const g = giverById(run, k.gid);
  if (g && pay > 0) {
    g.done++;
    if (k.chain && k.step === g.step) { g.step++; if (g.step >= CHAINS[k.chain].steps.length) chainEnd(G, k.chain, null); else giverHail(G, g, 1); }
    if (g.done === 2) vouchFor(G, g.f, null); // two good jobs: an introduction up the ladder
    if (g.tier === 3 && g.done === 2) { const allyK = { company: 'guild', guild: 'company', baron: 'raiders', raiders: 'baron', settlement: 'cult', cult: 'settlement', military: 'settlement' }[f.kind]; if (allyK) vouchFor(G, allyK, null); }
  }
  log(run, `Contract paid: ${pay} scrip from ${g ? g.name : f.name}.`, 'good'); pushEv(run, { k: 'paid', n: pay });
}
function chainEnd(G, key, lines) {
  const run = G.run, C = CHAINS[key], g = run.givers.find(x => x.chain === key); if (!C || !g || g.chainDone) return;
  g.chainDone = 1; g.step = C.steps.length; run.flags['chain_' + key] = 1;
  const t = `${C.title}: done. ${C.reward.text}`; lines ? lines.push(t) : log(run, t, 'good');
  const R = C.reward, s = run.ship;
  if (R.scrip) s.scrip += R.scrip;
  if (R.module && !s.modules.includes(R.module)) { MODULES[R.module].apply(s); s.modules.push(R.module); }
  if (R.weapon) { if (s.weapons.length < s.hardpoints) s.weapons.push(R.weapon); else s.scrip += Math.round(WEAPONS[R.weapon].cost * 0.5); }
  vouchFor(G, g.f, lines);
}
function failContract(G, k, why) {
  const run = G.run; k.done = 1; k.failed = 1;
  run.ship.cargo = run.ship.cargo.filter(c => c.k !== k.id);
  const f = run.factions[k.giver]; changeAtt(run, f, -20); addDeed(run, f, 'broke_contract');
  const g = giverById(run, k.gid); if (g) g.failed++;
  log(run, `Contract failed (${why}). ${g ? g.name : f.name} won't forget.`, 'bad');
}

function portAct(G, a) {
  const run = G.run, P = run.port, s = run.ship; if (!P || P.closed && a.what !== 'leave') return;
  const pay = n => { if (s.scrip < n) { log(run, 'Not enough scrip.', 'info'); return false; } s.scrip -= n; return true; };
  switch (a.what) {
    case 'buy': { const caps = { fuel: s.fuelMax, supplies: 20, parts: 12, probes: 5, coolant: 4 }; s.coolant = s.coolant || 0; if (s[a.item] >= caps[a.item]) return; if (pay(P.prices[a.item])) s[a.item]++; break; }
    case 'sell': { const i = s.cargo.findIndex(c => c.g === a.g && !c.k); if (i < 0) return; const c = s.cargo[i]; const v = Math.round(P.sell[a.g] * (0.5 + c.stab / 200) * (skOn(G, 'science', 'sci_assay') ? 1.15 : 1)); s.scrip += v; s.cargo.splice(i, 1); break; }
    case 'refine': { const i = s.cargo.findIndex(c => (c.g === 'crude' || c.g === 'raw') && !c.k); if (i < 0 || !P.refine) return; if (pay(P.refine)) { s.cargo[i] = { g: 'refined', stab: 95 }; } break; }
    case 'repair': { if (s.hull >= s.hullMax) return; if (pay(P.prices.repair)) s.hull = Math.min(s.hullMax, s.hull + 3); break; }
    case 'fix': { const ck = a.comp; if (s.comps[ck] >= 2) return; if (pay(P.prices.repair * 3)) s.comps[ck] = 2; break; }
    case 'heal': { const c = crewById(G, a.id); if (!c || !c.injured) return; if (pay(P.prices.heal)) c.injured = 0; break; }
    case 'rest': { if (pay(40)) { for (const c of shipCrew(G)) stress(G, c, -3); s.resolve = Math.min(s.resolveMax, s.resolve + 1); } break; }
    case 'hire': {
      const c = P.recruits.find(x => x.id === a.id); if (!c) return;
      const cost = 80 + c.level * 60; if (shipCrew(G).length >= s.bunks && !run.seats[c.role]) return log(run, 'No free bunk.', 'info');
      if (!pay(cost)) return; P.recruits = P.recruits.filter(x => x !== c); G.roster.push(c);
      const seat = a.seat || c.role; const prev = run.seats[seat];
      if (prev) { const pc = crewById(G, prev); log(run, `${pc.name} steps aside for ${c.name}.`); G.roster = G.roster.filter(x => x.id !== prev); G.roster.push(pc); pc.ashore = 1; }
      run.seats[seat] = c.id; log(run, `${c.name} hired as ${ROLE_NAME[seat]}.`, 'good'); break;
    }
    case 'weapon': { const k = a.k; if (!P.wares.includes(k)) return; if (s.weapons.length >= s.hardpoints) return log(run, 'No free hardpoint. Sell one first.', 'info'); if (pay(WEAPONS[k].cost)) { s.weapons.push(k); P.wares = P.wares.filter(x => x !== k); } break; }
    case 'sellweapon': { if (s.weapons.length <= 1) return; const k = s.weapons[a.i]; if (!k) return; s.weapons.splice(a.i, 1); s.scrip += Math.round(WEAPONS[k].cost * 0.4); break; }
    case 'module': { const k = a.k; if (!P.mods.includes(k)) return; if (pay(MODULES[k].cost)) { MODULES[k].apply(s); s.modules.push(k); P.mods = P.mods.filter(x => x !== k); log(run, `${MODULES[k].name} installed.`, 'good'); } break; }
    case 'contract': takeContract(G, a.id); break;
    case 'vet': vetContract(G, a.id, a.st === 'comms' ? 'comms' : 'science'); break;
    case 'leave': run.port = null; run.mode = 'map'; break;
  }
}

// ---------------- run end ----------------
export function shipLost(G, why) {
  const run = G.run; run.mode = 'over';
  const survivors = [], dead = [];
  const eng = crewAt(G, 'engineer');
  for (const c of shipCrew(G)) {
    const chance = 0.55 + (eng ? eng.level * 0.05 : 0) - (c.injured ? 0.25 : 0);
    if (rnext(run.rng) < chance) { survivors.push(c.name); c.stress = 0; c.injured = 0; } else { dead.push(c.name); kill(G, c, `went down with the ${run.shipName}`); }
  }
  run.over = { why, survivors, dead, depth: run.depth, jumps: run.jumps };
  G.best = Math.max(G.best, run.depth);
  pushEv(run, { k: 'lost' });
}

// ---------------- crew AI ----------------
// Fill AI-held stations' plans. humans = set of roles held by players.
export function aiPlan(G, humans, roles = ROLES) {
  const run = G.run; if (!run) return;
  for (const r of roles) {
    if (humans.has(r)) continue;
    if (run.mode === 'combat') aiCombat(G, r);
    else if (run.mode === 'mine') aiMine(G, r);
    else if (run.mode === 'enc') aiEnc(G, r);
    else if (r === 'engineer') aiEngineer(G);
    else if (r === 'helm' && run.mode === 'map' && run.map.plot == null) aiHelmPlot(run);
  }
  if (run.mode === 'combat' && !humans.has('engineer')) aiEngineer(G);
  const sk = r => run.plans[r].sk || (run.plans[r].sk = {});
  if (!humans.has('commander')) sk('commander').cmd_poker = 1;
  if (!humans.has('science')) { sk('science').sci_triage = shipCrew(G).some(c => c.injured) && run.ship.supplies > 3 ? 1 : 0; if (run.mode === 'mine') sk('science').sci_tuner = run.mine.coil < 6 ? 0.7 : 0; }
}
function aiMine(G, r) {
  const run = G.run, P = run.plans, M = run.mine;
  if (r === 'helm') { P.helm.throttle = 1; P.helm.jump = M.crit >= 2 ? 1 : 0; }
  if (r === 'science') P.science.sweep = Math.round((M.pocket + (rnext(run.rng) - 0.5) * 0.1) * 20) / 20;
  if (r === 'engineer') { aiEngineer(G); P.engineer.power.wep = M.coil >= 7 ? 1 : 3; P.engineer.purge = M.coil >= 9 ? 1 : 0; }
}
function aiEnc(G, r) {
  const run = G.run, P = run.plans, st = encStage(run), enc = run.enc; if (!st || enc.done) return;
  if (r === 'science') {
    const pz = enc.pz;
    if (pz && !deduceSolved(pz)) { P.science.mode = pz.clues.find(c => !pz.seen[c.m]).m; P.science.scan = 1; }
    else if (pz) { P.science.sweep = (pz.ans + 0.5) / pz.grid.length; P.science.scan = st.scan && !enc.scanned ? 1 : 0; }
    else P.science.scan = st.scan && !enc.scanned ? 1 : 0;
  }
  if (r === 'comms' && enc.gl && st.glyph) { // the AI studies the overheard phrases for a turn, then composes the best reply
    const L = glyphLang(run), need = st.glyph.say.flatMap(i => i.w);
    if (enc.turn >= 1 || need.every(w => L.known.includes(w))) {
      const o = st.opts.find(o => o.says); let best = null, bs = -99;
      if (o) for (const i of st.glyph.say) { const v = outVal(o.says[i.k] || {}); if (v > bs) { bs = v; best = i; } }
      if (best) P.comms.reply = render(L, best.w);
    }
  }
  if (r === 'engineer') aiEngineer(G);
  // propose the station's best available option
  let best = -1, bs = -99;
  st.opts.forEach((o, i) => { if (o.st !== r) return; const av = optAvailable(G, o); if (!av.ok) return; const sc = optScore(G, o); if (sc > bs) { bs = sc; best = i; } });
  if (best >= 0) P.props[r] = best; else delete P.props[r];
}
function outVal(out) {
  let v = 0; if (out.res) for (const k in out.res) v += out.res[k] * ({ scrip: 0.01, hull: 0.25, fuel: 0.4, supplies: 0.2, parts: 0.3, probes: 0.3, resolve: 0.5 }[k] || 0);
  if (out.cargo) v += out.cargo.reduce((a, c) => a + c[1] * 0.8, 0); if (out.combat) v -= 2.2; if (out.att) v += out.att.reduce((a, x) => a + x[1] * 0.02, 0);
  if (out.injure || out.injureCrew) v -= 1.5; if (out.stress) v -= out.stress * 0.5; if (out.calm) v += out.calm * 0.3; if (out.heal) v += 1.5; if (out.go) v += 0.6; if (out.recruit) v += 1; if (out.mine) v += 1.5 * (out.rich || 1); if (out.deeper) v += 0.5;
  if (out.ending) v += 3; if (out.loseCargo) v -= out.loseCargo * 0.8; if (out.loseCrew) v -= 4; if (out.compHit) v -= 1; if (out.cargoShock) v -= out.cargoShock * 0.03; if (out.module || out.weapon) v += 2; if (out.deliver) v += 1.5; if (out.kfail) v -= 1.5; if (out.chain) v += 2; if (out.vouch) v += 0.8;
  return v;
}
export function optScore(G, o) {
  const run = G.run, ok = o.ok || {}, no = o.no || {};
  if (o.says) { const k = replyIntent(run); return k ? outVal(o.says[k] || o.says._ || {}) + 0.2 : -1; }
  let p = 1;
  if (o.dc) { const d = o.dc + Math.floor(run.depth / 2) - 3; p = clamp((21 - d) / 20, 0.05, 0.95); }
  if (o.deduce) { const pz = run.enc.pz; p = pz && deduceSolved(pz) && deducePick(run) === pz.ans ? 1 : 0.25; }
  let cost = 0; if (o.cost) for (const k in o.cost) cost += o.cost[k] * ({ scrip: 0.006, supplies: 0.3, parts: 0.3, probes: 0.3, fuel: 0.4 }[k] || 0);
  return p * outVal(ok) + (1 - p) * outVal(no) - cost + (o.req ? 0.3 : 0);
}
// AI Commander: pick a choice. Human proposals win; else best AI proposal.
export function aiCommanderChoose(G, humans) {
  const run = G.run, P = run.plans, st = encStage(run);
  if (!st) return;
  for (const r of ROLES) if (humans.has(r) && P.props[r] != null && optAvailable(G, st.opts[P.props[r]]).ok) { P.commander.choice = P.props[r]; return; }
  let best = null, bs = -99;
  st.opts.forEach((o, i) => { if (!optAvailable(G, o).ok) return; const sc = optScore(G, o) + (o.st === 'commander' && !o.ok.text ? -0.2 : 0); if (sc > bs) { bs = sc; best = i; } });
  const late = st.clock && run.enc.clock >= st.clock.max - 1;
  // wait for a pending scan, an unfinished bench, or a reply still being composed, unless the clock says no
  if (st.scan && !run.enc.scanned && run.enc.turn === 0 && !st.clock) { P.commander.choice = null; return; }
  if (!late && run.enc.pz && !deduceSolved(run.enc.pz) && st.opts.some(o => o.deduce) && run.enc.turn < 4) { P.commander.choice = null; return; }
  if (!late && run.enc.gl && (P.comms.reply || []).length < 3 && st.opts.some(o => o.says) && run.enc.turn < 2) { P.commander.choice = null; return; }
  P.commander.choice = best;
}

// ---------------- the reducer ----------------
// a: action; ctx: { humans:Set<role>, by: role of acting player or null(host/system) }
export function act(G, a, ctx) { const r = actInner(G, a, ctx); refreshSk(G); return r; }
function actInner(G, a, ctx) {
  const run = G.run;
  switch (a.type) {
    case 'plan': { // generic plan field change from a station control
      if (!run) return;
      const P = run.plans[a.st]; if (!P) return;
      setPlan(G, a.st, a.key, a.val);
      run.ready[a.st] = run.ready[a.st] && !ctx.unready ? run.ready[a.st] : false;
      if (run.mode === 'combat' && ['helm', 'tactical', 'science', 'comms'].includes(a.st)) aiPlan(G, ctx.humans, ['engineer', 'tactical'].filter(r => r !== a.st));
      return;
    }
    case 'ready': if (run) run.ready[a.st] = !!a.val; return;
    case 'propose': if (run && run.mode === 'enc') { if (run.plans.props[a.st] === a.opt) delete run.plans.props[a.st]; else run.plans.props[a.st] = a.opt; if (a.st === 'commander' || !ctx.humans.has('commander')) run.plans.commander.choice = a.opt; } return;
    case 'choose': if (run && run.mode === 'enc') run.plans.commander.choice = a.opt; return;
    case 'execute': return execute(G, ctx);
    case 'continue': if (run && run.mode === 'enc' && run.enc.done) finishEncounter(G); else if (run && run.mode === 'combatEnd') { run.mode = 'map'; run.combat = null; if (run.pendingEnding) reachEnding(G); if (run.map.nodes[run.map.cur].type === 'gate') startEncounter(G, 'gate'); } return;
    case 'endMining': if (run && run.mode === 'mine') endMining(G); return;
    case 'plot': if (run && run.mode === 'map' && neighbors(run, run.map.cur).includes(a.node)) { run.map.plot = a.node; run.plans.helm.plot = a.node; } return;
    case 'port': if (run && run.mode === 'port') portAct(G, a); return;
    case 'seat': { // move crew between seats (from roster/reserve)
      if (!run) return; const c = crewById(G, a.id); if (!c) return;
      for (const r in run.seats) if (run.seats[r] === a.id) run.seats[r] = null;
      run.seats[a.st] = a.id; return;
    }
    case 'dismissEnding': if (run) run.ending = null; return;
    case 'learn': { // spend a skill pick: the skill's control is mounted on the first free spot of the panel
      const c = crewById(G, a.id); if (!c || (run && run.mode === 'combat')) return; ensureSheet(c);
      if (learnSkill(c, a.sk)) { if (run) log(run, `${c.name} learns ${SKILLS[a.sk].name}${mounted(c, a.sk) ? '' : ' (no room on the panel: it waits in the drawer)'}.`, 'good'); }
      return;
    }
    case 'panel': { // rearrange a crewmember's panel (outside of fights)
      const c = crewById(G, a.id); if (!c || (run && run.mode === 'combat')) return; ensureSheet(c);
      const p = sanitizePanel(c, a.panel); if (p) c.panel = p; return;
    }
    case 'skill': { // instant skill controls outside the turn (the Commander's mess bell)
      if (!run || a.sk !== 'cmd_bell' || !skOn(G, 'commander', 'cmd_bell')) return;
      if (run.mode === 'combat' || run.flags.bell) { pushEv(run, { k: 'text', text: run.mode === 'combat' ? 'Not in the middle of a fight.' : 'The bell already rang this jump.' }); run.ev = run.evq; run.evq = []; run.evseq++; return; }
      run.flags.bell = 1; for (const c of shipCrew(G)) stress(G, c, -2);
      log(run, 'The mess bell rings. Coffee, a hand of cards, a breath.', 'good');
      pushEv(run, { k: 'text', text: 'Mess bell: every crewmember sheds 2 stress.' }); run.ev = run.evq; run.evq = []; run.evseq++; return;
    }
  }
}

function setPlan(G, st, key, val) {
  const run = G.run, P = run.plans[st], s = run.ship;
  const path = key.split('.');
  if (path[0] === 'sk') { P.sk = P.sk || {}; if (!SKILLS[path[1]] || SKILLS[path[1]].role !== st) return; }
  let o = P; for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
  const k = path[path.length - 1];
  // validation per field
  if (typeof val === 'number' && !isFinite(val)) return;
  o[k] = val;
  if (st === 'engineer') {
    P.reactor = clamp(Math.round(P.reactor), 2, 10);
    for (const b in P.power) P.power[b] = clamp(Math.round(P.power[b]), 0, 4);
  }
  if (st === 'helm' && run.mode === 'combat' && (key === 'dest' || key === 'throttle' || key === 'evasive' || key === 'spool' || key === 'sk.hlm_burner')) replotHelm(run);
  if (st === 'helm' && key === 'throttle') P.throttle = clamp(Math.round(P.throttle), 0, 4);
  if (st === 'comms' && key === 'reply') P.reply = (Array.isArray(val) ? val : []).slice(0, 3).map(v => clamp(v | 0, 0, 11));
}
export function replotHelm(run) {
  const P = run.plans.helm, me = run.combat.ships[0];
  if (!P.dest) { P.path = []; return; }
  P.path = planPath(me, me.facing, P.dest, Math.min(P.throttle, 4) + (skVal({ run }, 'helm', 'hlm_burner') ? 1 : 0));
}

function execute(G, ctx) {
  const run = G.run; if (!run) return;
  ctx.humans && aiPlan(G, ctx.humans);
  run.evq = [];
  if (run.mode === 'map') { if (run.map.plot != null) doJump(G, run.map.plot, ctx.humans); }
  else if (run.mode === 'enc') { if (run.enc.done) finishEncounter(G); else { if (!ctx.humans.has('commander')) aiCommanderChoose(G, ctx.humans); resolveEncounter(G); } }
  else if (run.mode === 'mine') resolveMining(G);
  else if (run.mode === 'combat') {
    const r = resolveCombat(G);
    if (r.over) shipLost(G, `destroyed in battle with ${run.combat.ships.filter(x => x.side === 'e').map(x => x.name).join(' and ')}`);
    else if (r.won) { const L = endCombatWon(G); run.combatResult = { won: 1, ...L }; run.mode = 'combatEnd'; if (run.afterCombat === 'bounty' || run.afterCombat === 'deliver') { const k = run.contracts.find(k => !k.done && (run.afterCombat === 'deliver' || k.type === 'bounty') && k.dest === run.map.cur); if (k) completeContract(G, k); } run.afterCombat = null; }
    else if (r.escaped) { run.combatResult = { escaped: 1 }; run.mode = 'combatEnd'; run.pendingEnding = null; }
  }
  for (const r of ROLES) run.ready[r] = false;
  run.ev = run.evq; run.evq = []; run.evseq++;
  if (ctx.humans) aiPlan(G, ctx.humans);
}
