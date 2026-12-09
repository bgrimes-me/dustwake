// Combat: hex arena, simultaneous 4-tick resolution, enemy AI and crew AI planning.
import { DIRS, hdist, hadd, angTo, angDiff, facingAngle, hitSide, rnext, rint, rpick, clamp, hkey } from './util.js';
import { HULLS, WEAPONS, COMPONENTS, COMP_NAME, ROLES } from './data.js';
import { check, crewAt, log, pushEv, stressAll, injureRandom, facByRef, changeAtt, addDeed, gainXp, shipCrew } from './rules.js';

export const ARENA_R = 6;
export const TICKS = 4;

// ---------- player power math ----------
export function power(run) {
  const s = run.ship, e = run.plans.engineer;
  const dmgR = 2 - s.comps.reactor;
  const max = Math.max(2, s.reactorMax - dmgR * 2 - (run.purged ? Math.floor(s.reactorMax / 2) : 0));
  const out = Math.min(e.reactor, max);
  const p = e.power, used = p.eng + p.wep + p.shd + p.sen + p.life;
  return { max, out, used, over: used > out, p, ov: e.overload };
}
// Power after over-budget cuts (fixed priority: life, shields, engines, weapons, sensors keep in that order)
export function effPower(run) {
  const pw = power(run), p = { ...pw.p };
  let excess = pw.used - pw.out;
  for (const k of ['sen', 'wep', 'eng', 'shd', 'life']) { if (excess <= 0) break; const cut = Math.min(p[k], excess); p[k] -= cut; excess -= cut; }
  return p;
}
export function demand(run) { // what each station's plan wants from the bus
  const P = run.plans, s = run.ship, d = { eng: 0, wep: 0, shd: 0, sen: 0, life: 1 };
  const path = (P.helm.path || []).length; d.eng = path + (P.helm.evasive ? 1 : 0) + (P.helm.spool ? 1 : 0);
  s.weapons.forEach((w, i) => { if (P.tactical.w[i] && P.tactical.w[i].armed) d.wep += WEAPONS[w].pow; });
  if (P.science.scan) d.sen += 1; if (P.comms.jam) d.sen += 1;
  d.shd = 2;
  if (run.mode === 'mine') d.wep = Math.max(d.wep, 2);
  return d;
}
export function maxSteps(run) {
  const p = effPower(run), s = run.ship;
  let n = p.eng - (run.plans.helm.evasive ? 1 : 0) - (run.plans.helm.spool ? 1 : 0) + (run.plans.engineer.overload[0] ? 2 : 0);
  return clamp(Math.min(n, 4 - (2 - s.comps.engines)), 0, 4);
}
export function shieldVals(run) {
  const p = effPower(run), s = run.ship;
  let base = Math.max(0, p.shd + s.shBonus + (p.shd > 0 ? 1 : 0) - (2 - s.comps.shields));
  if (run.plans.engineer.overload[2]) base *= 2;
  const v = [base, base, base, base]; v[run.plans.tactical.face || 0] += base; return v;
}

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
    ships.push({ id: 'e' + i, side: 'e', hk, name: H.name, q, r: r - Math.floor(q / 2), facing: 5, hp, hpMax: hp, sh: H.sh + Math.floor(depth / 2), speed: H.speed, def: H.def + Math.floor(depth / 2), weapons: H.weapons.slice(), comps: { engines: 2, weapons: 2, shields: 2, reactor: 2, bridge: 2 }, scanned: 0, morale: spec.boss ? 99 : 10 + depth, plan: null });
  });
  run.combat = { ships, turn: 0, f: spec.f, boss: !!spec.boss, first: !!spec.first, spool: 0, jammed: 0, decoy: 0, done: 0, salvage: 0 };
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
  if (full) { P.helm.evasive = 0; P.helm.spool = 0; P.tactical.target = null; P.tactical.comp = null; P.comms.jam = 0; }
  for (const r of ROLES) run.ready[r] = false;
}

// ---------- enemy AI ----------
function hexesWithin(c, n) { const out = []; for (let q = -n; q <= n; q++) for (let r = Math.max(-n, -q - n); r <= Math.min(n, -q + n); r++) out.push({ q: c.q + q, r: c.r + r }); return out; }
export function enemyPlans(run) {
  const C = run.combat, me = C.ships[0];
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
        // avoid sitting in our fore arc
        if (Math.abs(angDiff(angTo(me, ef), facingAngle(me.facing))) < Math.PI / 3) sc -= 1.2;
        sc += rnext(run.rng) * 0.6;
        if (!best || sc > best.sc) best = { sc, path };
      }
    }
    // fire timing: first tick the player (assumed still) is in arc
    const fire = e.weapons.map(w => { for (let t = 1; t <= TICKS; t++) { const p = posAt(e, best.path, t); if (inArc(p, me, w)) return t; } return 0; });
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
      if (!best || sc > best.sc) best = { sc, h, path };
    }
    H.dest = best ? best.h : null; H.throttle = best ? best.path.length : 0; H.path = best ? best.path : []; H.rudder = 0;
  }
  if (role === 'tactical') {
    const T = P.tactical;
    const tgt = foes.find(f => f.id === T.target) || foes.slice().sort((a, b) => (a.hp / a.hpMax + hdist(a, me) * 0.1) - (b.hp / b.hpMax + hdist(b, me) * 0.1))[0];
    T.target = tgt.id; T.comp = tgt.scanned ? (tgt.fleeing ? 'engines' : 'weapons') : null;
    const path = playerPathFull(run);
    s.weapons.forEach((w, i) => {
      const slot = T.w[i] || (T.w[i] = { armed: 0, tick: 4 });
      let tick = 0;
      for (let t = hot ? 1 : 1; t <= TICKS; t++) { const p = posAt(me, path, t); const tp = tgt.scanned && tgt.plan ? posAt(tgt, tgt.plan.path, t) : tgt; if (inArc(p, tp, w)) { tick = t; break; } }
      slot.armed = tick ? 1 : 0; slot.tick = tick || 4;
    });
    // shield face toward the nearest enemy
    const side = hitSide({ ...me, facing: finalFacing(run) }, near); T.face = side;
  }
  if (role === 'science') {
    const S = P.science; const un = foes.find(f => !f.scanned);
    S.scan = un ? 1 : 0; S.target = un ? un.id : null; S.probe = 0;
  }
  if (role === 'comms') {
    const M = P.comms; M.jam = foes.length >= 2 || foes.some(f => f.weapons.length > 1) ? 1 : 0;
    M.hail = foes.some(f => f.hp < f.hpMax * 0.4) && !C.boss ? 1 : 0;
  }
  if (role === 'engineer') aiEngineer(G);
  if (role === 'commander') { P.commander.order = ROLES.indexOf('tactical'); P.commander.reroll = s.resolve >= 2 ? 1 : 0; }
}
export function aiEngineer(G) {
  const run = G.run, s = run.ship, E = run.plans.engineer;
  E.reactor = run.mode === 'combat' ? Math.min(power(run).max, s.heat >= 7 ? 6 : 8) : 6;
  E.purge = s.heat >= 9 ? 1 : 0;
  const d = demand(run), out = Math.min(E.reactor, power(run).max);
  const p = { eng: 0, wep: 0, shd: 0, sen: 0, life: 1 }; let left = out - 1;
  const give = (k, n) => { const g = Math.max(0, Math.min(n, left)); p[k] += g; left -= g; };
  if (run.mode === 'combat') { give('wep', d.wep); give('eng', Math.max(d.eng, 1)); give('sen', d.sen); give('shd', 4); give('eng', 4 - p.eng); }
  else if (run.mode === 'mine') { give('wep', 3); give('sen', 1); give('eng', 1); give('shd', 2); }
  else { give('eng', 2); give('sen', 1); give('shd', 2); }
  for (const k in p) p[k] = Math.min(4, p[k]);
  E.power = p; E.overload = [0, 0, 0, 0, 0];
  const worst = Object.keys(s.comps).filter(k => s.comps[k] < 2).sort((a, b) => s.comps[a] - s.comps[b])[0];
  E.repair = worst || null;
}

// ---------- resolution ----------
function applyDamage(G, target, dmg, from, comp, evs, t) {
  const run = G.run, C = run.combat;
  if (target.side === 'p') {
    const side = hitSide(C.ships[0], from); const sv = C.shieldPool;
    const ab = Math.min(sv[side], dmg); sv[side] -= ab; const thru = dmg - ab;
    evs.push({ k: 'hit', t, id: 'p', dmg: thru, ab, side });
    if (thru > 0) {
      run.ship.hull -= thru;
      const r = rnext(run.rng);
      if (r < 0.45) {
        const ck = rpick(run.rng, ['reactor', 'engines', 'weapons', 'shields', 'sensors', 'bridge', 'life', 'cargo']);
        if (run.ship.comps[ck] > 0) { run.ship.comps[ck]--; evs.push({ k: 'comp', t, id: 'p', comp: ck }); log(run, `${COMP_NAME[ck]} damaged.`, 'bad'); }
        if (ck === 'bridge' && rnext(run.rng) < 0.6) injureRandom(G, 'bridge hit');
        if (ck === 'cargo') cargoShock(G, 25, evs, t);
      }
      cargoShock(G, 5 * thru, evs, t, true);
      if (run.ship.hull <= 0) evs.push({ k: 'boom', t, id: 'p' });
    }
  } else {
    const ab = Math.min(target.shPool, dmg); target.shPool -= ab; const thru = dmg - ab;
    evs.push({ k: 'hit', t, id: target.id, dmg: thru, ab });
    if (thru > 0) {
      target.hp -= thru;
      const ck = comp && target.comps[comp] != null ? comp : (rnext(run.rng) < 0.3 ? rpick(run.rng, Object.keys(target.comps)) : null);
      if (ck && target.comps[ck] > 0) { target.comps[ck]--; evs.push({ k: 'comp', t, id: target.id, comp: ck }); if (ck === 'weapons' && target.comps.weapons === 0) target.weapons = target.weapons.slice(0, 1); }
      if (target.hp <= 0) { target.dead = 1; evs.push({ k: 'boom', t, id: target.id, big: target.hpMax > 20 }); C.salvage += HULLS[target.hk].loot; }
      else if (!target.fleeing && target.hp < target.hpMax * 0.35 && rnext(run.rng) * 20 > target.morale) { target.fleeing = 1; evs.push({ k: 'text', t, text: `${target.name} breaks off and runs.` }); }
    }
  }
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

export function resolveCombat(G) {
  const run = G.run, C = run.combat, P = run.plans, s = run.ship, me = C.ships[0];
  const evs = []; run.turnRerolled = 0; C.turn++;
  const p = effPower(run), ov = P.engineer.overload;
  // Heat and over-budget
  const pw = power(run);
  s.heat += Math.max(0, pw.out - 6) + ov.filter(Boolean).length;
  // Life support starved
  if (p.life <= 0) stressAll(G, 1);
  // Shields this turn
  C.shieldPool = shieldVals(run);
  for (const e of C.ships) if (e.side === 'e') e.shPool = Math.max(0, e.sh - (2 - e.comps.shields));
  // Science: scan / probe
  if (P.science.scan && p.sen >= 1) {
    const tgt = C.ships.find(x => x.id === P.science.target && !x.dead) || C.ships.find(x => x.side === 'e' && !x.dead && !x.scanned);
    if (tgt) { const r = check(G, 'science', ['scan'], 10 + (tgt.hpMax > 20 ? 2 : 0), `scan ${tgt.name}`, [['sensors', p.sen >= 2 ? 1 : 0], ['mast', s.senBonus * 2], ['overload', ov[3] ? 3 : 0]]); if (r.ok) { tgt.scanned = 1; evs.push({ k: 'text', t: 0, text: `Scan: ${tgt.name} weak points marked.` }); } }
  }
  C.decoy = 0;
  if (P.science.probe && s.probes > 0) { s.probes--; C.decoy = 1; evs.push({ k: 'text', t: 0, text: 'Decoy probe away.' }); }
  C.jammed = P.comms.jam && p.sen >= (P.science.scan ? 2 : 1) ? 1 : 0;
  // Hail: talk them down
  if (P.comms.hail) {
    const foes = C.ships.filter(x => x.side === 'e' && !x.dead && !x.fled);
    const hurt = foes.reduce((a, f) => a + f.hp / f.hpMax, 0) / Math.max(1, foes.length);
    const fac = facByRef(run, C.f); const att = fac ? fac.att : 0;
    const r = check(G, 'comms', ['talk'], C.boss ? 99 : Math.round(10 + hurt * 8 - att / 15), 'hail: stand down');
    if (r.ok) { for (const f of foes) if (f.hp < f.hpMax * 0.6 || r.crit) { f.fled = 1; f.surrendered = 1; C.salvage += Math.round(HULLS[f.hk].loot * 0.6); evs.push({ k: 'text', t: 0, text: `${f.name} cuts its engines and surrenders cargo.` }); } if (fac && foes.some(f => f.surrendered)) addDeed(run, fac, 'spared_crew'); }
  }
  // Paths
  const myPath = playerPathFull(run).slice(0, maxSteps(run));
  const paths = { p: myPath }; for (const e of C.ships) if (e.side === 'e' && e.plan) paths[e.id] = e.plan.path;
  const start = {}; for (const sh of C.ships) start[sh.id] = { q: sh.q, r: sh.r, facing: sh.facing };
  const tac = crewAt(G, 'tactical');
  const oneGroup = !tac; // folded to helm: one weapon per turn
  let firedOne = false;
  for (let t = 1; t <= TICKS; t++) {
    // move
    for (const sh of C.ships) {
      if (sh.dead || sh.fled) continue;
      const path = paths[sh.id] || []; const pos = posAt(start[sh.id], path, t);
      if (pos.q !== sh.q || pos.r !== sh.r || pos.facing !== sh.facing) { sh.q = pos.q; sh.r = pos.r; sh.facing = pos.facing; evs.push({ k: 'move', t, id: sh.id, q: sh.q, r: sh.r, f: sh.facing }); }
    }
    if (P.helm.rudder && t === TICKS) { me.facing = finalFacing(run); evs.push({ k: 'move', t, id: 'p', q: me.q, r: me.r, f: me.facing }); }
    // player fire
    let wepBudget = p.wep;
    s.weapons.forEach((wk, i) => {
      const W = WEAPONS[wk], slot = P.tactical.w[i];
      if (!slot || !slot.armed || slot.tick !== t) return;
      if (wepBudget < W.pow) { evs.push({ k: 'text', t, text: `${W.name}: no power.` }); return; }
      if (oneGroup && firedOne) return;
      if (s.comps.weapons === 0 && i > 0) return;
      wepBudget -= W.pow; firedOne = true;
      const tgt = C.ships.find(x => x.id === P.tactical.target && !x.dead && !x.fled) || C.ships.find(x => x.side === 'e' && !x.dead && !x.fled && inArc(me, x, wk));
      if (!tgt) { evs.push({ k: 'text', t, text: `${W.name}: no target.` }); return; }
      if (!inArc(me, tgt, wk)) { evs.push({ k: 'fire', t, from: 'p', to: tgt.id, w: wk, out: 1 }); evs.push({ k: 'text', t, text: `${W.name}: ${tgt.name} out of arc.` }); return; }
      const comp = P.tactical.comp && tgt.comps[P.tactical.comp] != null ? P.tactical.comp : null;
      const dc = tgt.def + (tgt.fleeing ? 1 : 0) + (hdist(me, tgt) > 4 ? 1 : 0) + (comp && !tgt.scanned ? 2 : 0);
      const r = check(G, oneGroup ? 'helm' : 'tactical', ['fire'], dc, `${W.name} at ${tgt.name}`, [['weapon', W.acc], ['sensors', Math.floor(p.sen / 2) + s.senBonus], ['evasive', P.helm.evasive ? -1 : 0], ['scanned', tgt.scanned ? 1 : 0], ['comp aim', comp && !tgt.scanned ? -0 : 0]]);
      evs.push({ k: 'fire', t, from: 'p', to: tgt.id, w: wk, hit: r.ok });
      if (r.ok) { let dmg = W.dmg * W.shots + (ov[1] ? W.shots : 0); if (r.crit) dmg = Math.round(dmg * 1.6); applyDamage(G, tgt, dmg, me, comp, evs, t); if (tgt.dead) { const c = crewAt(G, 'tactical'); if (c) c.kills++; } }
    });
    if (ov[1]) {/* overload risk handled after */ }
    // enemy fire
    for (const e of C.ships) {
      if (e.side !== 'e' || e.dead || e.fled || !e.plan) continue;
      e.weapons.forEach((wk, i) => {
        if (e.plan.fire[i] !== t || e.fleeing) return;
        const W = WEAPONS[wk];
        if (!inArc(e, me, wk)) return;
        const def = 12 + (P.helm.evasive ? 3 : 0) + (C.jammed ? 2 : 0) + (C.decoy ? 3 : 0) + (myPath.length >= 3 ? 1 : 0);
        const roll = rint(run.rng, 1, 20) + Math.min(4, run.depth) + W.acc - (2 - e.comps.weapons);
        const hit = roll >= def;
        evs.push({ k: 'fire', t, from: e.id, to: 'p', w: wk, hit });
        if (hit) applyDamage(G, me, Math.max(1, Math.round(W.dmg * W.shots * (0.7 + 0.12 * run.depth))), e, null, evs, t);
      });
    }
    // fleeing enemies leave the arena
    for (const e of C.ships) if (e.side === 'e' && e.fleeing && !e.dead && !e.fled && hdist(e, { q: 0, r: 0 }) >= ARENA_R) { e.fled = 1; evs.push({ k: 'flee', t, id: e.id }); }
    if (s.hull <= 0) break;
  }
  // Overload risk
  ov.forEach((o, i) => { if (o && rnext(run.rng) < 0.22) { const ck = ['engines', 'weapons', 'shields', 'sensors', 'life'][i]; if (s.comps[ck] > 0) { s.comps[ck]--; evs.push({ k: 'comp', t: 4, id: 'p', comp: ck }); log(run, `${COMP_NAME[ck]} burned out from overload.`, 'bad'); } } });
  if (ov[4]) stressAll(G, -1);
  // Damage control
  if (P.engineer.repair && s.comps[P.engineer.repair] < 2) {
    const has = s.parts > 0; const r = check(G, 'engineer', ['rig'], has ? 10 : 15, `repair ${COMP_NAME[P.engineer.repair]}`);
    if (r.ok) { s.comps[P.engineer.repair]++; if (has) s.parts--; }
  }
  // Heat
  run.purged = 0;
  if (P.engineer.purge) { s.heat = Math.max(0, s.heat - 6); run.purged = 1; evs.push({ k: 'purge', t: 4 }); }
  s.heat = Math.max(0, s.heat - s.cool);
  if (s.heat >= 8) cargoShock(G, (s.heat - 7) * 6, evs, 4, true);
  if (s.heat >= 10) { const ck = rpick(run.rng, ['reactor', 'engines', 'sensors']); if (s.comps[ck] > 0) s.comps[ck]--; stressAll(G, 1); evs.push({ k: 'text', t: 4, text: 'Overheat! Systems scorched.' }); }
  s.heat = clamp(s.heat, 0, 12);
  // Jump spool
  if (P.helm.spool && p.eng >= 1) C.spool++; else C.spool = 0;
  let escaped = false;
  if (P.helm.jump && C.spool >= 2 && s.hull > 0) {
    const r = check(G, 'helm', ['fly'], 9, 'emergency jump'); if (r.ok) { escaped = true; s.fuel = Math.max(0, s.fuel - 1); cargoShock(G, 15, evs, 4, true); evs.push({ k: 'jump', t: 4 }); }
  }
  if (!escaped && hdist(me, { q: 0, r: 0 }) > ARENA_R && !C.ships.some(e => e.side === 'e' && !e.dead && !e.fled && hdist(e, me) <= 2)) escaped = true;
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
  s.resolve = Math.min(s.resolveMax, s.resolve + 1);
  return { loot, parts };
}
