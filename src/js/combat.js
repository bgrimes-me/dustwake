// Combat: hex arena, simultaneous 4-tick resolution, enemy AI and crew AI planning.
import { DIRS, hdist, hadd, angTo, angDiff, facingAngle, hitSide, rnext, rint, rpick, clamp, hkey, hround } from './util.js';
import { HULLS, WEAPONS, COMPONENTS, COMP_NAME, ROLES } from './data.js';
import { SKILLS } from './skills.js';
import { hasSk, skRunVal as skv, check, crewAt, log, pushEv, stressAll, injureRandom, facByRef, changeAtt, addDeed, gainXp, shipCrew } from './rules.js';

export const ARENA_R = 6;
export const TICKS = 4;

// ---------- player power and heat ----------
// No shields (Ben, 12-10): HEAT is the defensive resource. Energy hits and your own energy guns, a hot reactor and overloads
// add heat; radiators vent it at the end of each turn. Over capacity, the excess burns hull and systems and shocks the
// frost-cage in the hold. Power on the radiator bus vents more, so Engineer trades engines and guns against cooling.
export function power(run) {
  const s = run.ship, e = run.plans.engineer;
  const dmgR = 2 - s.comps.reactor;
  const max = Math.max(2, s.reactorMax + Math.round(skv(run, 'eng_redline')) - dmgR * 2 - (run.purged ? Math.floor(s.reactorMax / 2) : 0));
  const out = Math.min(e.reactor, max);
  const p = e.power, used = p.eng + p.wep + p.rad + p.sen + p.life;
  return { max, out, used, over: used > out, p, ov: e.overload };
}
// Power after over-budget cuts (fixed priority: life, radiators, engines, weapons, sensors keep in that order)
export function effPower(run) {
  const pw = power(run), p = { ...pw.p };
  let excess = pw.used - pw.out;
  for (const k of ['sen', 'wep', 'eng', 'rad', 'life']) { if (excess <= 0) break; const cut = Math.min(p[k], excess); p[k] -= cut; excess -= cut; }
  return p;
}
export function demand(run) { // what each station's plan wants from the bus
  const P = run.plans, s = run.ship, d = { eng: 0, wep: 0, rad: 0, sen: 0, life: 1 };
  const path = (P.helm.path || []).length; d.eng = path + (P.helm.evasive ? 1 : 0) + (P.helm.spool ? 1 : 0);
  s.weapons.forEach((w, i) => { if (P.tactical.w[i] && P.tactical.w[i].armed) d.wep += WEAPONS[w].pow; });
  if (P.science.scan) d.sen += 1; if (P.comms.jam) d.sen += 1;
  d.rad = s.heat >= s.heatCap * 0.5 ? 3 : 2;
  if (run.mode === 'mine') d.wep = Math.max(d.wep, 2);
  return d;
}
export function maxSteps(run) {
  const p = effPower(run), s = run.ship;
  const burn = skv(run, 'hlm_burner') ? 1 : 0;
  let n = p.eng - (run.plans.helm.evasive ? 1 : 0) - (run.plans.helm.spool ? 1 : 0) + (run.plans.engineer.overload[0] ? 2 : 0) - (skv(run, 'eng_bleed') ? 1 : 0) + burn;
  return clamp(Math.min(n, 4 + burn - (2 - s.comps.engines)), 0, 4 + burn);
}
// Heat shed at the end of a turn
export function ventOf(run) {
  const p = effPower(run), s = run.ship;
  return Math.max(0, s.cool + Math.floor(p.rad * 1.5) + (run.plans.engineer.overload[2] ? 3 : 0) - (2 - s.comps.radiators) * 2 + (hasSk(run, 'eng_sink') ? 1 : 0) + (skv(run, 'eng_bleed') ? 3 : 0));
}
// Heat the plan will add before any hits: hot reactor, overloads, own energy guns
export function heatPlanned(run) {
  const s = run.ship, P = run.plans, pw = power(run);
  let h = Math.max(0, pw.out - 6) + P.engineer.overload.filter(Boolean).length + skHeat(run);
  s.weapons.forEach((w, i) => { const W = WEAPONS[w]; if (W.kind === 'energy' && P.tactical.w[i] && P.tactical.w[i].armed) h += W.self || 0; });
  return h;
}
// heat added by skill controls this turn: afterburner, spool bypass, redline valve
export function skHeat(run) { return (skv(run, 'hlm_burner') ? 2 : 0) + (skv(run, 'hlm_hotspool') && run.plans.helm.spool ? 2 : 0) + Math.round(skv(run, 'eng_redline')); }
export const runningHot = s => s.heat >= s.heatCap * 0.7;

// ---------- paths ----------
export function stepTicks(n) { const out = []; for (let i = 0; i < n; i++) out.push(Math.ceil((i + 1) * TICKS / n)); return out; }
// Greedy path: each step goes along facing or turns one notch, toward dest.
export function planPath(from, facing, dest, steps, R = ARENA_R + 2) {
  const path = []; let cur = { q: from.q, r: from.r }, f = facing;
  for (let i = 0; i < steps; i++) {
    if (cur.q === dest.q && cur.r === dest.r) break;
    let best = null;
    for (const df of [0, -1, 1]) {
      const nf = (f + df + 6) % 6, n = hadd(cur, nf);
      if (hdist(n, { q: 0, r: 0 }) > R) continue;
      const sc = hdist(n, dest) + Math.abs(df) * 0.1;
      if (!best || sc < best.sc) best = { sc, n, nf };
    }
    if (!best || hdist(best.n, dest) >= hdist(cur, dest) && i > 0 && hdist(cur, dest) <= 1) { if (!best) break; }
    if (!best) break;
    cur = best.n; f = best.nf; path.push({ q: cur.q, r: cur.r, f });
  }
  return path;
}
// Position of a ship at the end of tick t (0 = start), given its path.
export function posAt(ship, path, t) {
  const ticks = stepTicks(path.length); let p = { q: ship.q, r: ship.r, facing: ship.facing };
  for (let i = 0; i < path.length; i++) if (ticks[i] <= t) p = { q: path[i].q, r: path[i].r, facing: path[i].f };
  return p;
}
export function inArc(shooter, target, wk) {
  const W = WEAPONS[wk], d = hdist(shooter, target);
  if (d < W.rmin || d > W.rmax) return false;
  if (W.arc === 'turret') return true;
  const a = Math.abs(angDiff(angTo(shooter, target), facingAngle(shooter.facing)));
  if (W.arc === 'fore') return a <= Math.PI / 3 + 0.01;
  if (W.arc === 'broad') return a >= Math.PI / 3 - 0.01 && a <= 2 * Math.PI / 3 + 0.01;
  return false;
}
export function finalFacing(run) { const P = run.plans.helm, me = run.combat.ships[0], path = P.path || []; const f = path.length ? path[path.length - 1].f : me.facing; return (f + (P.rudder || 0) + 6) % 6; }
export function playerPathFull(run) { // path including the end rudder turn
  const P = run.plans.helm, path = (P.path || []).slice();
  if (P.rudder) { const last = path.length ? path[path.length - 1] : { q: run.combat.ships[0].q, r: run.combat.ships[0].r }; path.length ? (path[path.length - 1] = { ...last, f: finalFacing(run) }) : null; }
  return path;
}


// ---------- setup ----------
export function startCombat(G, spec) {
  const run = G.run, depth = run.depth;
  const ships = [{ id: 'p', side: 'p', q: 0, r: 3, facing: 2, name: run.shipName }];
  const n = spec.ships.length;
  spec.ships.forEach((hk, i) => {
    const H = HULLS[hk], scale = 1 + depth * 0.25 + (spec.boss ? 0.3 : 0);
    const q = (i - (n - 1) / 2) * 2 | 0, r = -3 - (i % 2);
    const hp = Math.round(H.hull * scale);
    ships.push({ id: 'e' + i, side: 'e', hk, name: H.name, q, r: r - Math.floor(q / 2), facing: 5, hp, hpMax: hp, heat: 0, cap: H.cap + depth * 2, vent: H.vent + Math.floor(depth / 2), speed: H.speed, def: H.def + Math.floor(depth / 2), weapons: H.weapons.slice(), comps: { engines: 2, weapons: 2, radiators: 2, reactor: 2, bridge: 2 }, scanned: 0, morale: spec.boss ? 99 : 10 + depth, plan: null });
  });
  run.combat = { ships, proj: [], pn: 0, turn: 0, f: spec.f, boss: !!spec.boss, first: !!spec.first, spool: 0, jammed: 0, decoy: 0, done: 0, salvage: 0 };
  run.mode = 'combat';
  resetPlans(run, true);
  enemyPlans(run);
  log(run, `Contact: ${spec.ships.map(k => HULLS[k].name).join(', ')}.`, 'bad');
  pushEv(run, { k: 'combat' });
}
export function resetPlans(run, full) {
  const P = run.plans;
  P.helm.path = []; P.helm.dest = null; P.helm.jump = 0; P.helm.rudder = 0;
  P.tactical.target = P.tactical.target || null;
  P.science.scan = 0; P.science.probe = 0; P.comms.hail = 0; P.engineer.purge = 0; P.engineer.repair = null;
  P.commander.order = 0;
  for (const r of ROLES) { const sk = P[r].sk || (P[r].sk = {}); for (const id in sk) if (SKILLS[id] && SKILLS[id].turn) sk[id] = 0; }
  if (full) { P.helm.evasive = 0; P.helm.spool = 0; P.tactical.target = null; P.tactical.comp = null; P.comms.jam = 0; }
  for (const r of ROLES) run.ready[r] = false;
}
// Hexes threatened by projectiles in flight that `side` should stay out of (their aim hexes)
export function threatHexes(run, side) { return (run.combat && run.combat.proj || []).filter(p => p.side !== side).map(p => hkey(p.aim.q, p.aim.r)); }

// ---------- enemy AI ----------
function hexesWithin(c, n) { const out = []; for (let q = -n; q <= n; q++) for (let r = Math.max(-n, -q - n); r <= Math.min(n, -q + n); r++) out.push({ q: c.q + q, r: c.r + r }); return out; }
export function enemyPlans(run) {
  const C = run.combat, me = C.ships[0], threat = new Set(threatHexes(run, 'e'));
  for (const e of C.ships) {
    if (e.side !== 'e' || e.dead || e.fled) continue;
    const spd = Math.max(1, e.speed - (2 - e.comps.engines));
    let best = null;
    if (e.fleeing) { // run for the edge
      const away = hexesWithin(e, spd).filter(h => hdist(h, { q: 0, r: 0 }) <= ARENA_R + 2).sort((a, b) => hdist(b, me) - hdist(a, me))[0];
      const path = planPath(e, e.facing, away, spd, ARENA_R + 2); best = { path };
    } else {
      const fore = e.weapons.some(w => WEAPONS[w].arc === 'fore');
      for (const h of hexesWithin(e, spd)) {
        if (hdist(h, { q: 0, r: 0 }) > ARENA_R) continue;
        const path = planPath(e, e.facing, h, spd); const end = path.length ? path[path.length - 1] : { q: e.q, r: e.r, f: e.facing };
        const ef = { q: end.q, r: end.r, facing: end.f };
        let sc = -Math.abs(hdist(ef, me) - (fore ? 3 : 2));
        for (const w of e.weapons) if (inArc(ef, me, w)) sc += 2 + WEAPONS[w].dmg * 0.2;
        if (Math.abs(angDiff(angTo(me, ef), facingAngle(me.facing))) < Math.PI / 3) sc -= 1.2; // avoid sitting in our fore arc
        if (threat.has(hkey(ef.q, ef.r)) || path.some(s => threat.has(hkey(s.q, s.r)))) sc -= 3 + (e.scanned ? 0 : rnext(run.rng) * 2); // dodge torpedoes
        if (e.heat >= e.cap * 0.7) sc += hdist(ef, me) * 0.5; // hot ships hang back to vent
        sc += rnext(run.rng) * 0.6;
        if (!best || sc > best.sc) best = { sc, path };
      }
    }
    // fire timing: first tick the player (assumed still) is in arc; hot ships hold their energy guns
    const fire = e.weapons.map(w => { if (WEAPONS[w].kind === 'energy' && e.heat + (WEAPONS[w].self || 0) > e.cap) return 0; for (let t = 1; t <= TICKS; t++) { const p = posAt(e, best.path, t); if (inArc(p, me, w)) return t; } return 0; });
    e.plan = { path: best.path, fire };
  }
}

// ---------- crew AI (for AI-held seats) ----------
export function aiCombat(G, role) {
  const run = G.run, C = run.combat, P = run.plans, me = C.ships[0], s = run.ship;
  const foes = C.ships.filter(x => x.side === 'e' && !x.dead && !x.fled);
  if (!foes.length) return;
  const near = foes.slice().sort((a, b) => hdist(a, me) - hdist(b, me))[0];
  const crew = crewAt(G, role), hot = crew && crew.traits.includes('hothead');
  if (role === 'helm') {
    const H = P.helm; const steps = Math.max(1, Math.min(4, s.reactorMax >= 8 ? 3 : 2));
    const threat = new Set(threatHexes(run, 'p'));
    H.evasive = s.hull < s.hullMax * 0.4 ? 1 : 0;
    H.spool = (s.hull < s.hullMax * 0.3 && foes.length > 1) || (H.spool && s.hull < s.hullMax * 0.5) ? 1 : 0;
    H.jump = H.spool && C.spool >= 2 ? 1 : 0;
    let best = null;
    for (const h of hexesWithin(me, steps)) {
      if (hdist(h, { q: 0, r: 0 }) > ARENA_R) continue;
      const path = planPath(me, me.facing, h, steps); const end = path.length ? path[path.length - 1] : { q: me.q, r: me.r, f: me.facing };
      const ef = { q: end.q, r: end.r, facing: end.f };
      let sc = -Math.abs(hdist(ef, near) - 3) * 1.2;
      for (const w of s.weapons) if (inArc(ef, near, w)) sc += 2;
      sc -= foes.filter(f => inArc(f, ef, f.weapons[0] || 'repeater')).length * 0.5;
      if (threat.has(hkey(ef.q, ef.r))) sc -= 6; // never end a turn on a torpedo's aim hex
      if (threat.has(hkey(me.q, me.r)) && !path.length) sc -= 6;
      if (!best || sc > best.sc) best = { sc, h, path };
    }
    H.dest = best ? best.h : null; H.throttle = best ? best.path.length : 0; H.path = best ? best.path : []; H.rudder = 0;
  }
  if (role === 'tactical') {
    const T = P.tactical;
    const tgt = foes.find(f => f.id === T.target) || foes.slice().sort((a, b) => (a.hp / a.hpMax + hdist(a, me) * 0.1) - (b.hp / b.hpMax + hdist(b, me) * 0.1))[0];
    T.target = tgt.id; T.comp = tgt.scanned ? (tgt.fleeing ? 'engines' : 'weapons') : null;
    const path = playerPathFull(run);
    let selfHeat = s.heat + Math.max(0, power(run).out - 6);
    s.weapons.forEach((w, i) => {
      const slot = T.w[i] || (T.w[i] = { armed: 0, tick: 4 }), W = WEAPONS[w];
      let tick = 0;
      let close = 0; // kinetic: prefer a tick where the round lands at once (no flight time to dodge)
      for (let t = 1; t <= TICKS; t++) { const p = posAt(me, path, t); const tp = tgt.scanned && tgt.plan ? posAt(tgt, tgt.plan.path, t) : tgt; if (inArc(p, tp, w)) { if (!tick) tick = t; if (W.kind === 'kinetic' && !W.homing && hdist(p, tp) <= W.spd) { close = t; break; } } }
      if (close) tick = close;
      if (W.kind === 'energy' && selfHeat + (W.self || 0) > s.heatCap * 0.85 && !hot) tick = 0; // don't cook ourselves
      if (W.homing && tgt.fleeing) tick = 0;
      if (tick && W.kind === 'energy') selfHeat += W.self || 0;
      slot.armed = tick ? 1 : 0; slot.tick = tick || 4;
    });
    // radiator vanes toward the nearest energy gun
    const hotFoe = foes.filter(f => f.weapons.some(w => WEAPONS[w].kind === 'energy')).sort((a, b) => hdist(a, me) - hdist(b, me))[0] || near;
    T.face = hitSide({ ...me, facing: finalFacing(run) }, hotFoe);
  }
  if (role === 'science') {
    const S = P.science; const un = foes.find(f => !f.scanned);
    S.scan = un ? 1 : 0; S.target = un ? un.id : null; S.probe = 0;
  }
  if (role === 'comms') {
    const M = P.comms; M.jam = foes.length >= 2 || foes.some(f => f.weapons.length > 1) ? 1 : 0;
    M.hail = foes.some(f => f.hp < f.hpMax * 0.4 || f.heat >= f.cap) && !C.boss ? 1 : 0;
  }
  if (role === 'engineer') aiEngineer(G);
  if (role === 'commander') { P.commander.order = ROLES.indexOf('tactical'); P.commander.reroll = s.resolve >= 2 ? 1 : 0; }
  aiSkills(G, role, foes, near);
}
// AI crew work the skill controls on their own panel too
function aiSkills(G, role, foes, near) {
  const run = G.run, C = run.combat, P = run.plans, s = run.ship, me = C.ships[0], used = C.used || {};
  const sk = P[role].sk || (P[role].sk = {}), has = id => hasSk(run, id), hurt = s.hull < s.hullMax * 0.5;
  const set = (id, v) => { if (has(id)) sk[id] = v; };
  if (role === 'commander') set('cmd_rally', !used.cmd_rally && (foes.length >= 2 || hurt) ? 1 : 0), set('cmd_poker', 1);
  if (role === 'helm') { set('hlm_dark', hdist(near, me) > 3 && !P.comms.hail ? 1 : 0); set('hlm_hotspool', P.helm.spool && s.heat < s.heatCap * 0.6 ? 1 : 0); set('hlm_burner', threatHexes(run, 'p').includes(hkey(me.q, me.r)) ? 1 : 0); }
  if (role === 'engineer') { set('eng_patch', !used.eng_patch && hurt ? 1 : 0); set('eng_bleed', s.heat >= s.heatCap * 0.7 ? 1 : 0); set('eng_redline', s.heat < s.heatCap * 0.4 ? 1 : 0); }
  if (role === 'tactical') { set('tac_fan', P.tactical.w[0] && P.tactical.w[0].armed && P.tactical.w[0].tick < 4 ? 1 : 0); set('tac_guide', 1); set('tac_flak', (C.proj || []).some(p => p.side === 'e' && p.homing) ? 1 : 0); set('tac_trim', (P.tactical.face + 2) % 4); }
  if (role === 'comms') { set('com_tap', foes.some(f => !f.scanned) ? 1 : 0); set('com_spoof', 1); set('com_burst', !used.com_burst && hurt ? 1 : 0); set('com_parley', !used.com_parley && P.comms.hail ? 1 : 0); }
  if (role === 'science') set('sci_paint', foes.some(f => f.scanned) ? 1 : 0);
}
export function aiEngineer(G) {
  const run = G.run, s = run.ship, E = run.plans.engineer;
  const hotNow = s.heat >= s.heatCap * 0.5;
  E.reactor = run.mode === 'combat' ? Math.min(power(run).max, hotNow ? 6 : 7) : 6;
  E.purge = s.heat >= s.heatCap * 0.8 ? 1 : 0;
  const d = demand(run), out = Math.min(E.reactor, power(run).max);
  const p = { eng: 0, wep: 0, rad: 0, sen: 0, life: 1 }; let left = out - 1;
  const give = (k, n) => { const g = Math.max(0, Math.min(n, left)); p[k] += g; left -= g; };
  if (run.mode === 'combat') { if (hotNow) give('rad', 3); give('wep', d.wep); give('eng', Math.max(d.eng, 1)); give('rad', 2); give('sen', d.sen); give('rad', 4 - p.rad); give('eng', 4 - p.eng); }
  else if (run.mode === 'mine') { give('wep', 3); give('sen', 1); give('eng', 1); give('rad', 2); }
  else { give('eng', 2); give('sen', 1); give('rad', 2); }
  for (const k in p) p[k] = Math.min(4, p[k]);
  E.power = p; E.overload = [0, 0, s.heat >= s.heatCap * 0.9 ? 1 : 0, 0, 0];
  const worst = Object.keys(s.comps).filter(k => s.comps[k] < 2).sort((a, b) => s.comps[a] - s.comps[b])[0];
  E.repair = worst || null;
}

// ---------- hits ----------
// A hit lands `hull` damage and `heat`. On us, energy heat is halved on the face the radiator vanes point at.
function applyHit(G, target, hull, heat, from, comp, evs, t) {
  const run = G.run, C = run.combat;
  if (target.side === 'p') {
    const s = run.ship, side = hitSide(C.ships[0], from), T = run.plans.tactical, sink = side === (T.face || 0) || (hasSk(run, 'tac_trim') && side === Math.round((T.sk && T.sk.tac_trim) || 0));
    if (heat && sink) heat = Math.ceil(heat / 2);
    if (!heat && hull > 0) hull = Math.max(1, hull - (s.armor || 0)); // riveted plating blunts kinetic rounds
    s.heat += heat;
    evs.push({ k: 'hit', t, id: 'p', dmg: hull, heat, side, sink });
    if (hull > 0) {
      s.hull -= hull;
      if (rnext(run.rng) < 0.45) {
        const ck = rpick(run.rng, COMPONENTS);
        if (s.comps[ck] > 0) { s.comps[ck]--; evs.push({ k: 'comp', t, id: 'p', comp: ck }); log(run, `${COMP_NAME[ck]} damaged.`, 'bad'); }
        if (ck === 'bridge' && rnext(run.rng) < 0.6) injureRandom(G, 'bridge hit');
        if (ck === 'cargo') cargoShock(G, 25, evs, t);
      }
      cargoShock(G, 5 * hull, evs, t, true);
      if (s.hull <= 0) evs.push({ k: 'boom', t, id: 'p' });
    }
  } else {
    if (from && from.side === 'p' && target.scanned && skv(run, 'sci_paint')) hull += 2; // Target painter
    target.heat += heat;
    evs.push({ k: 'hit', t, id: target.id, dmg: hull, heat });
    if (hull > 0) {
      target.hp -= hull;
      const ck = comp && target.comps[comp] != null ? comp : (rnext(run.rng) < 0.3 ? rpick(run.rng, Object.keys(target.comps)) : null);
      if (ck && target.comps[ck] > 0) { target.comps[ck]--; evs.push({ k: 'comp', t, id: target.id, comp: ck }); if (ck === 'weapons' && target.comps.weapons === 0) target.weapons = target.weapons.slice(0, 1); if (ck === 'radiators') target.vent = Math.max(0, target.vent - 1); }
    }
    checkFoe(run, target, evs, t);
  }
}
function checkFoe(run, e, evs, t) {
  const C = run.combat; if (e.dead) return;
  if (e.hp <= 0) { e.dead = 1; evs.push({ k: 'boom', t, id: e.id, big: e.hpMax > 20 }); C.salvage += HULLS[e.hk].loot; return; }
  if (!e.fleeing && (e.hp < e.hpMax * 0.35 || e.heat >= e.cap) && rnext(run.rng) * 20 > e.morale) { e.fleeing = 1; evs.push({ k: 'text', t, text: `${e.name} breaks off and runs.` }); }
}
// Frost-cage cargo takes shocks; cracked canisters burn the hold.
export function cargoShock(G, amt, evs, t, volatileOnly) {
  const run = G.run, s = run.ship; let cracked = 0;
  for (const c of s.cargo) { if (c.g === 'crate' || (volatileOnly && c.g === 'refined')) continue; c.stab -= amt * (c.g === 'refined' ? 0.4 : c.g === 'raw' ? 0.5 : 1); }
  for (let i = s.cargo.length - 1; i >= 0; i--) if (s.cargo[i].stab <= 0) { s.cargo.splice(i, 1); cracked++; }
  if (cracked) {
    s.hull -= 3 * cracked; s.heat += 2 * cracked;
    if (evs) evs.push({ k: 'crack', t, n: cracked }); log(run, `${cracked} canister${cracked > 1 ? 's' : ''} cracked in the hold!`, 'bad');
    for (const c of s.cargo) c.stab -= 12 * cracked;
  }
}

// ---------- projectiles ----------
// Step from a toward b by up to n hexes (straight hex line)
function stepToward(a, b, n) {
  const d = hdist(a, b); if (d <= n) return { q: b.q, r: b.r };
  const k = n / d; return hround(a.q + (b.q - a.q) * k, a.r + (b.r - a.r) * k);
}
// Gunners lead an unseen target along its heading: a turn or a burn off that line dodges the round.
function headingLead(run, target, d, spd, t) {
  const flight = Math.ceil(d / spd), left = Math.max(0, Math.min(flight, TICKS - t + 1));
  const sp = target.side === 'p' ? Math.min(3, (run.plans.helm.path || []).length || 2) : (target.speed || 2);
  const n = Math.round(sp * left / TICKS); let q = target.q, r = target.r;
  for (let i = 0; i < n; i++) { q += DIRS[target.facing][0]; r += DIRS[target.facing][1]; }
  return { q, r };
}
function launch(G, shooter, target, wk, evs, t, lead) {
  const run = G.run, C = run.combat, W = WEAPONS[wk];
  let aim = lead || (W.homing ? { q: target.q, r: target.r } : headingLead(run, target, hdist(shooter, target), W.spd, t));
  if (shooter.side === 'e' && skv(run, 'com_spoof')) { const d = DIRS[rint(run.rng, 0, 5)]; aim = { q: aim.q + d.q, r: aim.r + d.r }; } // Spoofer
  const p = { id: 'k' + (C.pn++), side: shooter.side, from: shooter.id, tgt: target.id, w: wk, q: shooter.q, r: shooter.r, aim, ttl: W.ttl || 1, homing: W.homing ? 1 : 0, dmg: Math.round(W.dmg * W.shots * (shooter.side === 'e' ? 0.7 + 0.12 * run.depth : 1) + (shooter.side === 'p' && run.plans.engineer.overload[1] ? W.shots : 0)) };
  if (shooter.side === 'p' && !W.homing && skv(run, 'tac_guide')) { p.homing = 1; p.ttl = 2; p.guided = 1; } // Guidance switch
  C.proj.push(p); evs.push({ k: 'proj', t, id: p.id, q: p.q, r: p.r, w: wk, side: p.side, aq: aim.q, ar: aim.r });
  return p;
}
// Move projectiles one tick; resolve arrivals. Point defense: flak shoots down hostile torpedoes within 2 hexes.
function tickProjectiles(G, t, evs, pdUsed) {
  const run = G.run, C = run.combat, me = C.ships[0];
  for (const p of C.proj.slice()) {
    if (p.done) continue;
    const W = WEAPONS[p.w];
    const nx = stepToward(p, p.aim, W.spd); p.q = nx.q; p.r = nx.r;
    evs.push({ k: 'pmove', t, id: p.id, q: p.q, r: p.r });
    // point defense
    if (p.homing) for (const sh of C.ships) {
      if (sh.side === p.side || sh.dead || sh.fled || pdUsed[sh.id] || hdist(sh, p) > 2) continue;
      const flak = sh.side === 'p' && skv(run, 'tac_flak');
      const hasPD = sh.side === 'p' ? run.ship.weapons.some((w, i) => (WEAPONS[w].pd || flak && WEAPONS[w].kind === 'kinetic') && run.plans.tactical.w[i] && run.plans.tactical.w[i].armed) : sh.weapons.some(w => WEAPONS[w].pd);
      if (!hasPD) continue; pdUsed[sh.id] = 1;
      if (rint(run.rng, 1, 20) >= (sh.side === 'p' ? (flak ? 7 : 9) : 11)) { p.done = 1; evs.push({ k: 'pgone', t, id: p.id, shot: 1 }); evs.push({ k: 'text', t, text: `${sh.side === 'p' ? 'Our' : 'Their'} flak swats a torpedo.` }); break; }
    }
    if (p.done) continue;
    if (p.q !== p.aim.q || p.r !== p.aim.r) continue;
    // arrived: hit whatever sits on the aim hex
    const victim = C.ships.find(s => !s.dead && !s.fled && s.side !== p.side && s.q === p.q && s.r === p.r);
    if (victim) {
      const def = victim.side === 'p' ? 8 + (run.plans.helm.evasive ? 4 + (hasSk(run, 'hlm_gyro') ? 2 : 0) : 0) + (C.decoy ? 3 : 0) + (skv(run, 'hlm_dark') ? 3 : 0) + (C.burstNow ? 3 : 0) : 8 + (victim.fleeing ? 2 : 0) - (hasSk(run, 'tac_table') ? 1 : 0);
      const hit = rint(run.rng, 1, 20) + (W.acc || 0) >= def;
      evs.push({ k: 'pgone', t, id: p.id, hit, to: victim.id });
      if (hit) applyHit(G, victim, p.dmg, 0, C.ships.find(s => s.id === p.from) || p, null, evs, t);
      else evs.push({ k: 'text', t, text: `${W.name} skims past ${victim.side === 'p' ? 'us' : victim.name}.` });
      p.done = 1;
    } else if (!p.homing || p.ttl <= 1) { p.done = 1; evs.push({ k: 'pgone', t, id: p.id, miss: 1 }); }
    else p.wait = 1; // homing: idle on the spot until it re-aims next turn
  }
}
// End of turn: torpedoes burn fuel and re-aim at their target's current position
function retarget(run) {
  const C = run.combat;
  C.proj = C.proj.filter(p => !p.done);
  for (const p of C.proj) {
    if (!p.homing) continue;
    const tg = C.ships.find(s => s.id === p.tgt);
    p.ttl--; p.wait = 0;
    if (p.ttl <= 0 || !tg || tg.dead || tg.fled) { p.done = 1; continue; }
    p.aim = { q: tg.q, r: tg.r };
  }
  C.proj = C.proj.filter(p => !p.done);
}

export function resolveCombat(G) {
  const run = G.run, C = run.combat, P = run.plans, s = run.ship, me = C.ships[0];
  C.proj = C.proj || [];
  const evs = []; run.turnRerolled = 0; C.turn++;
  const p = effPower(run), ov = P.engineer.overload;
  // Heat from a hot reactor and overloads
  const pw = power(run);
  s.heat += Math.max(0, pw.out - 6) + ov.filter(Boolean).length + skHeat(run);
  // once-per-fight skill controls pressed this turn
  C.used = C.used || {};
  const once = id => { if (!skv(run, id) || C.used[id]) return false; C.used[id] = 1; return true; };
  C.rallyNow = once('cmd_rally') ? 1 : 0; C.parleyNow = once('com_parley') ? 1 : 0; C.burstNow = once('com_burst') ? 1 : 0; const patch = once('eng_patch');
  if (C.rallyNow) evs.push({ k: 'text', t: 0, text: 'Rally horn: every station +1 this turn.' });
  if (C.parleyNow) evs.push({ k: 'text', t: 0, text: 'Parley: they hold their fire to listen.' });
  if (C.burstNow) evs.push({ k: 'text', t: 0, text: 'Static burst: their gunners are half blind.' });
  if (skv(run, 'hlm_burner')) evs.push({ k: 'text', t: 0, text: 'Afterburner lit.' });
  const hotMod = () => runningHot(s) ? -2 : 0;
  // Life support starved
  if (p.life <= 0) stressAll(G, 1);
  // Science: scan / probe
  if (P.science.scan && p.sen >= 1) {
    const tgt = C.ships.find(x => x.id === P.science.target && !x.dead) || C.ships.find(x => x.side === 'e' && !x.dead && !x.scanned);
    if (tgt) { const r = check(G, 'science', ['scan'], 10 + (tgt.hpMax > 20 ? 2 : 0), `scan ${tgt.name}`, [['sensors', p.sen >= 2 ? 1 : 0], ['mast', s.senBonus * 2], ['overload', ov[3] ? 3 : 0], ['running hot', hotMod()]]); if (r.ok) { tgt.scanned = 1; evs.push({ k: 'text', t: 0, text: `Scan: ${tgt.name} weak points and heat marked.` }); } }
  }
  C.decoy = 0;
  if (P.science.probe && s.probes > 0) { s.probes--; C.decoy = 1; evs.push({ k: 'text', t: 0, text: 'Decoy probe away.' }); for (const pr of C.proj) if (pr.side === 'e' && pr.homing && rnext(run.rng) < 0.6) { pr.aim = { q: me.q + rint(run.rng, -2, 2), r: me.r + rint(run.rng, -2, 2) }; pr.tgt = 'decoy'; } }
  C.jammed = P.comms.jam && p.sen >= (P.science.scan ? 2 : 1) ? 1 : 0;
  if (skv(run, 'com_tap')) { // Signal tap: read a contact off its own chatter
    const tgt = C.ships.find(x => x.side === 'e' && !x.dead && !x.fled && !x.scanned);
    if (tgt && check(G, 'comms', ['scan'], 12, `tap ${tgt.name}`).ok) { tgt.scanned = 1; evs.push({ k: 'text', t: 0, text: `Signal tap: ${tgt.name}'s chatter gives away its weak points.` }); }
  }
  // Hail: talk them down (an overheated crew listens harder)
  if (P.comms.hail && skv(run, 'hlm_dark')) evs.push({ k: 'text', t: 0, text: 'Running dark: no hail goes out.' });
  else if (P.comms.hail) {
    const foes = C.ships.filter(x => x.side === 'e' && !x.dead && !x.fled);
    const hurt = foes.reduce((a, f) => a + Math.min(f.hp / f.hpMax, 1 - f.heat / f.cap / 2), 0) / Math.max(1, foes.length);
    const fac = facByRef(run, C.f); const att = fac ? fac.att : 0;
    const r = check(G, 'comms', ['talk'], C.boss ? 99 : Math.round(10 + hurt * 8 - att / 15), 'hail: stand down', [['parley', C.parleyNow ? 3 : 0]]);
    if (r.ok) { for (const f of foes) if (f.hp < f.hpMax * 0.6 || f.heat >= f.cap * 0.8 || r.crit) { f.fled = 1; f.surrendered = 1; C.salvage += Math.round(HULLS[f.hk].loot * 0.6); evs.push({ k: 'text', t: 0, text: `${f.name} cuts its engines and surrenders cargo.` }); } if (fac && foes.some(f => f.surrendered)) addDeed(run, fac, 'spared_crew'); }
  }
  // Paths
  const myPath = playerPathFull(run).slice(0, maxSteps(run));
  const paths = { p: myPath }; for (const e of C.ships) if (e.side === 'e' && e.plan) paths[e.id] = e.plan.path;
  const start = {}; for (const sh of C.ships) start[sh.id] = { q: sh.q, r: sh.r, facing: sh.facing };
  const tac = crewAt(G, 'tactical');
  const oneGroup = !tac; // folded to helm: one weapon per turn
  let firedOne = false; let wepBudget = p.wep;
  for (let t = 1; t <= TICKS; t++) {
    // move
    for (const sh of C.ships) {
      if (sh.dead || sh.fled) continue;
      const path = paths[sh.id] || []; const pos = posAt(start[sh.id], path, t);
      if (pos.q !== sh.q || pos.r !== sh.r || pos.facing !== sh.facing) { sh.q = pos.q; sh.r = pos.r; sh.facing = pos.facing; evs.push({ k: 'move', t, id: sh.id, q: sh.q, r: sh.r, f: sh.facing }); }
    }
    if (P.helm.rudder && t === TICKS) { me.facing = finalFacing(run); evs.push({ k: 'move', t, id: 'p', q: me.q, r: me.r, f: me.facing }); }
    // player fire
    s.weapons.forEach((wk, i) => {
      const W = WEAPONS[wk], slot = P.tactical.w[i];
      const fan = i === 0 && slot && slot.armed && skv(run, 'tac_fan') && slot.tick + 1 === t; // Hammer fan: a second shot
      if (!slot || !slot.armed || (slot.tick !== t && !fan)) return;
      if (wepBudget < W.pow) { evs.push({ k: 'text', t, text: `${W.name}: no power.` }); return; }
      if (oneGroup && firedOne) return;
      if (s.comps.weapons === 0 && i > 0) return;
      wepBudget -= W.pow; firedOne = true;
      const tgt = C.ships.find(x => x.id === P.tactical.target && !x.dead && !x.fled) || C.ships.find(x => x.side === 'e' && !x.dead && !x.fled && inArc(me, x, wk));
      if (!tgt) { evs.push({ k: 'text', t, text: `${W.name}: no target.` }); return; }
      if (!inArc(me, tgt, wk)) { evs.push({ k: 'fire', t, from: 'p', to: tgt.id, w: wk, out: 1 }); evs.push({ k: 'text', t, text: `${W.name}: ${tgt.name} out of arc.` }); return; }
      if (W.kind === 'energy') s.heat += W.self || 0;
      const comp = P.tactical.comp && tgt.comps[P.tactical.comp] != null ? P.tactical.comp : null;
      const d = hdist(me, tgt);
      if (W.kind === 'kinetic' && d > W.spd) { // slow round: it flies, and they can move off the aim hex
        let lead = null; if (tgt.scanned && tgt.plan) { const arrive = Math.min(TICKS, t + Math.ceil(d / W.spd)); const lp = posAt(start[tgt.id], tgt.plan.path, arrive); lead = { q: lp.q, r: lp.r }; }
        launch(G, me, tgt, wk, evs, t, lead); evs.push({ k: 'fire', t, from: 'p', to: tgt.id, w: wk, launch: 1 }); return;
      }
      if (fan) s.heat += 1;
      const dc = tgt.def + (tgt.fleeing ? 1 : 0) + (d > 4 && !hasSk(run, 'tac_table') ? 1 : 0) + (comp && !tgt.scanned ? 2 : 0);
      const r = check(G, oneGroup ? 'helm' : 'tactical', ['fire'], dc, `${W.name} at ${tgt.name}${fan ? ' (fanned)' : ''}`, [['weapon', W.acc], ['sensors', Math.floor(p.sen / 2) + s.senBonus], ['evasive', P.helm.evasive && !hasSk(run, 'hlm_gyro') ? -1 : 0], ['fanned', fan ? -2 : 0], ['scanned', tgt.scanned ? 1 : 0], ['running hot', hotMod()]]);
      evs.push({ k: 'fire', t, from: 'p', to: tgt.id, w: wk, hit: r.ok });
      if (r.ok) {
        const mult = r.crit ? 1.6 : 1, extra = ov[1] ? W.shots : 0;
        if (W.kind === 'energy') applyHit(G, tgt, Math.round(W.dmg * W.shots * mult), Math.round((W.heat * W.shots + extra) * mult), me, comp, evs, t);
        else applyHit(G, tgt, Math.round((W.dmg * W.shots + extra) * mult), 0, me, comp, evs, t);
        if (tgt.dead) { const c = crewAt(G, 'tactical'); if (c) c.kills++; }
      }
    });
    // enemy fire
    for (const e of C.ships) {
      if (e.side !== 'e' || e.dead || e.fled || !e.plan) continue;
      e.weapons.forEach((wk, i) => {
        if (e.plan.fire[i] !== t || e.fleeing || (C.parleyNow && t <= 2)) return;
        const W = WEAPONS[wk];
        if (!inArc(e, me, wk)) return;
        if (W.kind === 'energy') e.heat += W.self || 0;
        const d = hdist(e, me);
        if (W.kind === 'kinetic' && d > W.spd) { launch(G, e, me, wk, evs, t, null); evs.push({ k: 'fire', t, from: e.id, to: 'p', w: wk, launch: 1 }); return; }
        const def = 13 + (P.helm.evasive ? 3 + (hasSk(run, 'hlm_gyro') ? 2 : 0) : 0) + (C.jammed ? 2 : 0) + (C.decoy ? 3 : 0) + (myPath.length >= 3 ? 1 : 0) + (C.burstNow ? 3 : 0) + (d > 3 && skv(run, 'hlm_dark') ? 3 : 0);
        const roll = rint(run.rng, 1, 20) + Math.min(4, run.depth) + W.acc - (2 - e.comps.weapons) - (e.heat >= e.cap * 0.7 ? 2 : 0);
        const hit = roll >= def;
        evs.push({ k: 'fire', t, from: e.id, to: 'p', w: wk, hit });
        const sc = 0.7 + 0.12 * run.depth;
        if (hit) applyHit(G, me, W.kind === 'energy' ? Math.round(W.dmg * W.shots * sc) : Math.max(1, Math.round(W.dmg * W.shots * sc)), W.kind === 'energy' ? Math.round(W.heat * W.shots * sc) : 0, e, null, evs, t);
      });
    }
    tickProjectiles(G, t, evs, {});
    // fleeing enemies leave the arena
    for (const e of C.ships) if (e.side === 'e' && e.fleeing && !e.dead && !e.fled && hdist(e, { q: 0, r: 0 }) >= ARENA_R) { e.fled = 1; evs.push({ k: 'flee', t, id: e.id }); }
    if (s.hull <= 0) break;
  }
  // Overload risk
  ov.forEach((o, i) => { if (o && rnext(run.rng) < (hasSk(run, 'eng_governor') ? 0.08 : 0.22)) { const ck = ['engines', 'weapons', 'radiators', 'sensors', 'life'][i]; if (s.comps[ck] > 0) { s.comps[ck]--; evs.push({ k: 'comp', t: 4, id: 'p', comp: ck }); log(run, `${COMP_NAME[ck]} burned out from overload.`, 'bad'); } } });
  if (ov[4]) stressAll(G, -1);
  // Damage control
  if (P.engineer.repair && s.comps[P.engineer.repair] < 2) {
    const has = s.parts > 0; const r = check(G, 'engineer', ['rig'], has ? 10 : hasSk(run, 'eng_jury') ? 12 : 15, `repair ${COMP_NAME[P.engineer.repair]}`);
    if (r.ok) { s.comps[P.engineer.repair]++; if (has) s.parts--; }
  }
  // Heat: radiators vent, coolant purges, the excess burns
  run.purged = 0;
  if (P.engineer.purge) {
    if (s.coolant > 0) { s.coolant--; s.heat = Math.max(0, s.heat - (hasSk(run, 'eng_sink') ? 11 : 8)); evs.push({ k: 'purge', t: 4, coolant: 1 }); }
    else { s.heat = Math.max(0, s.heat - 5); run.purged = 1; evs.push({ k: 'purge', t: 4 }); }
  }
  s.heat = Math.max(0, s.heat - ventOf(run));
  if (patch && s.hull > 0) { s.hull = Math.min(s.hullMax, s.hull + 4); evs.push({ k: 'text', t: 4, text: 'Patch kit: 4 hull slapped back on.' }); }
  C.rallyNow = C.parleyNow = C.burstNow = 0;
  if (s.heat > s.heatCap) {
    const over = s.heat - s.heatCap; s.heat = s.heatCap;
    s.hull -= over; cargoShock(G, over * 6, evs, 4, true); stressAll(G, 1);
    const ck = rpick(run.rng, ['reactor', 'engines', 'sensors', 'radiators']); if (s.comps[ck] > 0 && rnext(run.rng) < 0.5 + over * 0.1) { s.comps[ck]--; evs.push({ k: 'comp', t: 4, id: 'p', comp: ck }); }
    evs.push({ k: 'text', t: 4, text: `Overheat! ${over} heat burns through the hull.` }); evs.push({ k: 'hullhit', t: 4, dmg: over });
  } else if (s.heat >= s.heatCap * 0.7) cargoShock(G, 4, evs, 4, true); // a hot hull warms the frost-cage
  for (const e of C.ships) {
    if (e.side !== 'e' || e.dead || e.fled) continue;
    e.heat = Math.max(0, e.heat - e.vent);
    if (e.heat > e.cap) { const over = e.heat - e.cap; e.heat = e.cap; e.hp -= over; evs.push({ k: 'hit', t: 4, id: e.id, dmg: over, heat: 0, burn: 1 }); evs.push({ k: 'text', t: 4, text: `${e.name} is cooking: ${over} heat burns through.` }); if (rnext(run.rng) < 0.5) { const ck = rpick(run.rng, Object.keys(e.comps)); if (e.comps[ck] > 0) e.comps[ck]--; } checkFoe(run, e, evs, 4); }
  }
  // Jump spool
  if (P.helm.spool && p.eng >= 1) C.spool += skv(run, 'hlm_hotspool') ? 2 : 1; else C.spool = 0;
  let escaped = false;
  if (P.helm.jump && C.spool >= 2 && s.hull > 0) {
    const r = check(G, 'helm', ['fly'], 9, 'emergency jump'); if (r.ok) { escaped = true; s.fuel = Math.max(0, s.fuel - 1); cargoShock(G, 15, evs, 4, true); evs.push({ k: 'jump', t: 4 }); }
  }
  if (!escaped && hdist(me, { q: 0, r: 0 }) > ARENA_R && !C.ships.some(e => e.side === 'e' && !e.dead && !e.fled && hdist(e, me) <= 2)) escaped = true;
  retarget(run);
  run.evq.push(...evs);
  // Outcome
  const left = C.ships.filter(x => x.side === 'e' && !x.dead && !x.fled);
  if (s.hull <= 0) return { over: true };
  if (escaped) { log(run, 'You broke away.', 'info'); stressAll(G, 1); return { escaped: true }; }
  if (!left.length) return { won: true };
  enemyPlans(run);
  resetPlans(run, false);
  return {};
}

export function endCombatWon(G) {
  const run = G.run, C = run.combat, s = run.ship;
  const loot = Math.round(C.salvage * (0.8 + rnext(run.rng) * 0.4));
  s.scrip += loot; const parts = rint(run.rng, 1, 3); s.parts += parts;
  log(run, `Victory. Salvage: ${loot} scrip, ${parts} parts.`, 'good');
  const fac = facByRef(run, C.f); if (fac && C.ships.some(x => x.dead)) { changeAtt(run, fac, -10); addDeed(run, fac, 'destroyed_ship'); }
  for (const c of shipCrew(G)) gainXp(G, c, 2);
  if (rnext(run.rng) < 0.35 && s.cargo.length < s.cargoCap) { s.cargo.push({ g: 'crude', stab: 50 + rint(run.rng, 0, 30) }); log(run, 'Recovered a crude canister from the wreck.', 'good'); }
  if (rnext(run.rng) < 0.3 && s.coolant < 4) { s.coolant++; log(run, 'Salvaged a coolant canister.', 'good'); }
  s.resolve = Math.min(s.resolveMax, s.resolve + (hasSk(run, 'cmd_reserve') ? 2 : 1));
  s.heat = Math.max(0, s.heat - 6);
  return { loot, parts };
}
