// Shared rules: crew lookup, checks (d20 rolls), stress/injury, logging, faction memory.
import { rnext, rint, rpick, clamp, uid } from './util.js';
import { TRAITS, ROLES, ROLE_NAME, FOLD, SPECIES, RUMORS } from './data.js';
import { SKILLS, mounted, aiLearn, ensureSheet } from './skills.js';

export const LEVELS = [0, 4, 10, 18, 30, 45, 65];
export const crewById = (G, id) => G.roster.find(c => c.id === id);
export const crewAt = (G, st) => { const id = G.run && G.run.seats[st]; return id ? crewById(G, id) : null; };
export const shipCrew = G => ROLES.map(r => crewAt(G, r)).filter(Boolean);
// Skills: a skill works when its owner sits at their own station with the skill's control mounted on the panel.
// run.skl caches the skills in play (refreshed after every action) so pure run helpers (power, vent) can read it.
export function refreshSk(G) { const run = G.run; if (!run) return; run.skl = []; for (const r of ROLES) { const c = crewAt(G, r); if (c && c.role === r) for (const id of c.skills || []) if (mounted(c, id)) run.skl.push(id); } }
export const hasSk = (run, id) => !!(run && run.skl && run.skl.includes(id));
export function skRunVal(run, id) { if (!hasSk(run, id)) return 0; const sk = run.plans[SKILLS[id].role].sk; return (sk && sk[id]) || 0; }
export const skOn = (G, role, id) => hasSk(G.run, id);
export const skVal = (G, role, id) => skRunVal(G.run, id);

export function log(run, text, kind = 'info') {
  run.log.push({ j: run.jumps, text, kind });
  if (run.log.length > 160) run.log.splice(0, run.log.length - 160);
}
export function pushEv(run, ev) { run.evq.push(ev); }

export function newCrew(rng, role, depth = 0) {
  const spk = rnext(rng) < 0.55 ? 'human' : rpick(rng, ['vesk', 'orrin', 'saelith']);
  const sp = SPECIES[spk];
  const boons = Object.keys(TRAITS).filter(k => TRAITS[k].boon), quirks = Object.keys(TRAITS).filter(k => !TRAITS[k].boon);
  const lvl = Math.min(5, rint(rng, 0, 1) + Math.floor(depth / 2));
  return {
    id: uid(), name: rpick(rng, sp.first) + ' ' + rpick(rng, sp.last), species: spk, role,
    level: lvl, xp: LEVELS[lvl], traits: [rpick(rng, boons), rpick(rng, quirks)], stress: 0, injured: 0,
    look: { skin: rpick(rng, sp.skin), hat: rint(rng, 0, 4), hue: rint(rng, 0, 359) }, runs: 0, kills: 0, skills: [], panel: null,
  };
}
export function newCrewSkilled(rng, role, depth) { const c = newCrew(rng, role, depth); aiLearn(c, rng); return c; }

function condOn(G, cond) {
  const s = G.run.ship;
  if (cond === 'hurt') return s.hull < s.hullMax / 2;
  if (cond === 'dire') return s.hull < s.hullMax / 3;
  if (cond === 'lowsup') return s.supplies <= 2;
  return false;
}

// Modifier breakdown for a check made at station `st` with tags.
export function checkMods(G, st, tags = []) {
  const run = G.run, parts = [];
  let c = crewAt(G, st), fold = 0;
  if (!c && FOLD[st]) { c = crewAt(G, FOLD[st]); fold = 1; }
  if (!c) { parts.push(['empty seat', -3]); return { parts, c: null }; }
  const own = c.role === st;
  parts.push([own ? 'skill' : 'off-station', own ? c.level + 1 : Math.floor(c.level / 2)]);
  if (fold) parts.push(['folded duty', -1]);
  for (const tk of c.traits) {
    const T = TRAITS[tk]; if (!T || !T.mods) continue;
    if (T.cond === 'stressed' && c.stress < 5) continue;
    if (T.cond && T.cond !== 'stressed' && !condOn(G, T.cond)) continue;
    let m = 0; for (const tag in T.mods) if (tag === 'all' || tags.includes(tag) || (tag === 'own' && own)) m += T.mods[tag];
    if (m) parts.push([T.name, m]);
  }
  if (own && !fold) for (const id of c.skills || []) {
    const K = SKILLS[id]; if (!K || !K.mods || !mounted(c, id)) continue;
    let m = 0; for (const tag in K.mods) if (tags.includes(tag)) m += K.mods[tag];
    if (m) parts.push([K.name, m]);
  }
  if (c.injured) parts.push(['injured', -2]);
  if (c.stress >= 8) parts.push(['rattled', -1]);
  const ord = run.plans.commander && run.plans.commander.order;
  if (ord && ROLES[ord] === st && crewAt(G, 'commander')) parts.push(['orders', skOn(G, 'commander', 'cmd_board') ? 3 : 2]);
  if (run.combat && run.combat.rallyNow) parts.push(['rally horn', 1]);
  return { parts, c };
}

// Roll d20 + mods vs dc. Records a roll event. Commander's Resolve can reroll a failure once per turn.
export function check(G, st, tags, dc, label, extra = []) {
  const run = G.run;
  const { parts, c } = checkMods(G, st, tags);
  for (const e of extra) if (e[1]) parts.push(e);
  const T = c ? c.traits.map(t => TRAITS[t]) : [];
  const critOn = Math.min(20, ...T.map(t => t.crit || 20), tags.includes('fire') && skOn(G, st, 'tac_deadeye') ? 19 : 20), bustOn = Math.max(1, ...T.map(t => t.bust || 1));
  const modOf = () => parts.reduce((a, p) => a + p[1], 0);
  const judge = d => d >= critOn ? 'CRIT' : d <= bustOn ? 'BUST' : d + modOf() >= dc ? 'PASS' : 'FAIL';
  let d = rint(run.rng, 1, 20), rerolled = false;
  let res = judge(d);
  const failed = () => res === 'FAIL' || res === 'BUST';
  if (failed() && run.plans.commander.reroll && !run.turnRerolled && run.ship.resolve > 0 && crewAt(G, 'commander')) {
    run.ship.resolve--; run.turnRerolled = 1; rerolled = d; d = rint(run.rng, 1, 20);
    if (skOn(G, 'commander', 'cmd_reserve')) parts.push(['Resolve reserve', 2]);
    res = judge(d);
  }
  if (failed() && tags.includes('talk') && run.enc && !run.enc.poker && skVal(G, 'commander', 'cmd_poker')) { // Poker-face switch
    run.enc.poker = 1; rerolled = d; d = rint(run.rng, 1, 20); res = judge(d);
  }
  const mod = modOf(), ok = res === 'PASS' || res === 'CRIT';
  pushEv(run, { k: 'roll', st, label, d, mod, parts, tot: d + mod, dc, res, who: c ? c.name : 'nobody', rerolled });
  if (c) { c.lastRoll = { label, res, d, tot: d + mod, dc }; gainXp(G, c, ok ? 1 : 0.5); if (res === 'BUST') stress(G, c, 1); }
  return { ok, res, d, tot: d + mod, crit: res === 'CRIT', bust: res === 'BUST' };
}

export function gainXp(G, c, n) {
  const mult = c.traits.includes('rusty') ? 1.5 : 1;
  c.xp += n * mult;
  while (c.level < LEVELS.length - 1 && c.xp >= LEVELS[c.level + 1]) {
    c.level++; ensureSheet(c); if (G.run) { log(G.run, `${c.name} is now level ${c.level + 1} ${ROLE_NAME[c.role]}: a new skill to learn.`, 'good'); pushEv(G.run, { k: 'levelup', id: c.id, name: c.name }); }
  }
}

export function stress(G, c, n) {
  if (!c || n <= 0) { if (c && n < 0) c.stress = clamp(c.stress + n, 0, 10); return; }
  if (c.traits.includes('calm') && rnext(G.run.rng) < 0.5) return;
  if (G.run && skOn(G, 'science', 'sci_calm') && rnext(G.run.rng) < 0.25) return; // Heart monitor
  c.stress = clamp(c.stress + n, 0, 10);
  if (c.stress >= 10) { c.stress = 5; injure(G, c, 'broke under the strain'); }
}
export const stressAll = (G, n) => shipCrew(G).forEach(c => stress(G, c, n));

// Injure a crewmember. Already injured = dead. Dead is gone for good.
export function injure(G, c, why) {
  const run = G.run; if (!c) return;
  if (c.injured) return kill(G, c, why);
  c.injured = 5; log(run, `${c.name} is hurt (${why}).`, 'bad'); pushEv(run, { k: 'injury', id: c.id });
}
export function kill(G, c, why) {
  const run = G.run;
  G.memorial.push({ name: c.name, role: c.role, species: c.species, level: c.level, why, ship: run ? run.shipName : '', depth: run ? run.depth : 0, when: Date.now() });
  G.roster = G.roster.filter(x => x.id !== c.id);
  if (run) { for (const r in run.seats) if (run.seats[r] === c.id) run.seats[r] = null; log(run, `${c.name} is dead (${why}).`, 'dead'); pushEv(run, { k: 'death', id: c.id, name: c.name }); }
}
export function injureRandom(G, why) { const cs = shipCrew(G); if (cs.length) injure(G, rpick(G.run.rng, cs), why); }

// ---- Factions and memory ----
const ALLY = { company: ['guild'], guild: ['company'], baron: ['raiders'], raiders: ['baron'], settlement: ['cult', 'motes'], cult: ['settlement', 'motes'], motes: ['cult'], military: [], remnant: [], loomers: ['motes'] };
const RIVAL = { company: ['baron'], baron: ['company', 'settlement'], settlement: ['baron'], military: ['raiders'], raiders: ['military', 'settlement'], guild: ['baron'], cult: ['company'], motes: [], remnant: [], loomers: [] };
export function facByRef(run, ref, nodeF) {
  if (ref === 'local') return run.factions[nodeF != null ? nodeF : run.map.nodes[run.map.cur].f];
  return run.factions.find(f => f.kind === ref);
}
export function changeAtt(run, f, n, spread = true) {
  if (!f) return; f.att = clamp(f.att + n, -100, 100);
  if (!spread) return;
  for (const k of ALLY[f.kind] || []) { const a = run.factions.find(x => x.kind === k); if (a) run.pendingAtt.push({ fi: run.factions.indexOf(a), n: Math.round(n / 2), at: run.jumps + 2 }); }
  for (const k of RIVAL[f.kind] || []) { const a = run.factions.find(x => x.kind === k); if (a) run.pendingAtt.push({ fi: run.factions.indexOf(a), n: -Math.round(n / 3), at: run.jumps + 2 }); }
}
export function addDeed(run, f, tag) {
  if (!f) return; f.deeds.push(tag); run.deeds.push({ f: run.factions.indexOf(f), tag, j: run.jumps });
  if (run.deeds.length > 60) run.deeds.shift();
}
export function rumorsFor(run, n = 3) {
  const out = [], seen = new Set();
  for (let i = run.deeds.length - 1; i >= 0 && out.length < n; i--) {
    const d = run.deeds[i]; if (seen.has(d.tag) || !RUMORS[d.tag] || run.jumps - d.j < 1) continue; seen.add(d.tag); out.push(RUMORS[d.tag]);
  }
  return out;
}
export const attWord = a => a >= 60 ? 'Devoted' : a >= 25 ? 'Friendly' : a > -25 ? 'Wary' : a > -60 ? 'Hostile' : 'Vengeful';
