// Entry: session state, control bindings, host loop (AI crew), resolution playback, multiplayer glue.
import * as SC from './scene.js';
import { drawScreens, screenToHex, chartHit, schematicHit, HEX, padHit, benchHit } from './screens.js';
import { ROLES, ROLE_NAME, WEAPONS, HULLS, ENCOUNTERS, FACTION_KINDS } from './data.js';
import { newGame, newRun, act, aiPlan, encStage, lockOn, resoOn, anySignal, ENC, neighbors, replotHelm, giverById } from './game.js';
import { crewAt, crewById, hasSk } from './rules.js';
import { SKILLS, panelFor } from './skills.js';
import { refreshSheet } from './sheet.js';
import { maxSteps, power } from './combat.js';
import { autosave, loadAuto, loadProfile, saveProfile, loadSettings, saveSettings, artAll } from './save.js';
import { sfx, unlock, music, A, setVolumes } from './audio.js';
import { NET, broadcast, send, toHost, leave } from './net.js';
import { UI, initUI, renderHUD, showMenu, toast, ticker, flashExecuteWarn, openOverlay, closeOverlay } from './ui.js';
import { uid, clamp, hdist, hxy, esc } from './util.js';

export const SES = {
  G: null, local: 'commander', seats: {}, players: {}, profile: null, settings: null,
  inGame: false, dirty: 1, anim: { ships: {}, proj: {}, until: 0, q: [] }, rolls: {}, rollLog: [], lastSeq: -1, rev: 0, lastSent: 0, pingAt: 0,
};
window.__dw = SES; // handy for debugging in the console
import { startEncounter } from './game.js';
import { startCombat } from './combat.js';
window.__pick = (x, y) => SC.pick(x, y);
window.__dbg = { startEncounter, startCombat, dispatch: a => dispatch(a), ctlPos: (role, name) => SC.ctlScreenPos(role, name), loadArt: (n, b) => SC.loadArt(n, b), S: SC.S, SK: SKILLS };

// ---------------- roles held by humans ----------------
export function humans() {
  if (NET.role === 'solo') return new Set([SES.local]);
  return new Set(ROLES.filter(r => SES.seats[r]));
}
export const isHost = () => NET.role !== 'guest';

// ---------------- dispatch ----------------
export function dispatch(a) {
  if (!SES.G) return;
  if (NET.role === 'guest') { toHost({ t: 'act', a }); if (a.type === 'plan' || a.type === 'ready' || a.type === 'panel' || a.type === 'learn') { act(SES.G, a, { humans: humans() }); SES.dirty++; } return; }
  applyAct(a, SES.local);
}
function applyAct(a, byRole) {
  const G = SES.G, run = G.run;
  // only the seat holder changes their station
  if (['plan', 'ready'].includes(a.type) && NET.role !== 'solo' && a.st !== byRole) return;
  if (a.type === 'execute' && NET.role !== 'solo' && byRole !== 'commander' && !a.auto) return;
  if ((a.type === 'panel' || a.type === 'learn') && NET.role !== 'solo' && run) { // you rewire your own panel; the host may also fit out AI-held seats
    const mine = crewAt(G, byRole); const heldBy = ROLES.find(r => run.seats[r] === a.id);
    if (!(mine && mine.id === a.id) && !(byRole === SES.local && NET.role === 'host' && heldBy && !SES.seats[heldBy])) return;
  }
  const before = run ? run.evseq : 0;
  act(G, a, { humans: humans(), by: byRole });
  if (G.run && G.run.evseq !== before) autosave(G);
  if (a.type === 'port' || a.type === 'continue') autosave(G);
  SES.dirty++;
}

// ---------------- control bindings ----------------
const P = () => SES.G.run.plans;
const plan = (st, key, val) => dispatch({ type: 'plan', st, key, val });
const BUS = ['eng', 'wep', 'rad', 'sen', 'life'];
export const BIND = {
  commander: {
    ctl_lever_execute: { label: 'Execute', get: () => 0, set: v => { if (v >= 0.85) pullExecute(); } },
    ctl_cover_execute: { label: 'Safety cover', get: () => P().commander.cover ? 1 : 0, set: v => { P().commander.cover = v; } , local: 1 },
    ctl_rotary_orders: { label: 'Orders', get: () => P().commander.order, set: v => plan('commander', 'order', v), fmt: v => v ? 'Order: ' + ROLE_NAME[ROLES[v]] + ' +2' : 'No order' },
    ctl_toggle_resolve: { label: 'Spend Resolve on rerolls', get: () => P().commander.reroll, set: v => plan('commander', 'reroll', v) },
  },
  helm: {
    ctl_lever_throttle: { label: 'Throttle', get: () => P().helm.throttle, set: v => plan('helm', 'throttle', v) },
    ctl_knob_rudder: { label: 'Rudder (end turn)', get: () => P().helm.rudder + 2, set: v => plan('helm', 'rudder', v - 2), fmt: v => ['Hard port', 'Port', 'Steady', 'Starboard', 'Hard starboard'][v] },
    ctl_toggle_evasive: { label: 'Evasive', get: () => P().helm.evasive, set: v => plan('helm', 'evasive', v) },
    ctl_cover_jump: { label: 'Jump cover', get: () => P().helm.cover ? 1 : 0, set: v => { P().helm.cover = v; }, local: 1 },
    ctl_toggle_jumpspool: { label: 'Jump spool', get: () => P().helm.spool, set: v => plan('helm', 'spool', v) },
    ctl_button_jump: { label: 'JUMP', get: () => P().helm.jump, set: v => { if (!P().helm.cover) return toast('Lift the jump cover first.'); plan('helm', 'jump', P().helm.jump ? 0 : 1); } },
  },
  engineer: {
    ctl_knob_reactor: { label: 'Reactor output', get: () => P().engineer.reactor - 2, set: v => plan('engineer', 'reactor', v + 2), fmt: v => `Reactor ${v + 2}${v + 2 > 6 ? ' (hot)' : ''}` },
    ctl_button_purge: { label: 'Coolant purge', fmt: () => { const s = SES.G.run.ship; return s.coolant > 0 ? `Purge: dump 8 heat (${s.coolant} canister${s.coolant > 1 ? 's' : ''})` : 'Purge dry: dump 5 heat, reactor halved next turn'; }, get: () => P().engineer.purge, set: () => plan('engineer', 'purge', P().engineer.purge ? 0 : 1) },
  },
  tactical: { ctl_knob_vanes: { label: 'Radiator vanes', get: () => P().tactical.face, set: v => plan('tactical', 'face', v), fmt: v => 'Vanes face ' + ['fore', 'starboard', 'aft', 'port'][v] + ': energy hits there add half heat' } },
  comms: {
    ctl_knob_freq: { label: 'Frequency', get: () => P().comms.freq, set: v => plan('comms', 'freq', Math.round(v * 400) / 400), fmt: v => { const r = SES.G.run, st = r && r.mode === 'enc' && encStage(r); return st && st.glyph ? 'Glyph ' + (Math.min(11, Math.floor(v * 12)) + 1) + ' of 12' : 'Freq ' + (v * 100).toFixed(1); } },
    ctl_rotary_band: { label: 'Band', get: () => P().comms.band, set: v => plan('comms', 'band', v), fmt: v => 'Band ' + 'ABCD'[v] },
    ctl_toggle_jam: { label: 'Jammer', get: () => P().comms.jam, set: v => plan('comms', 'jam', v) },
    ctl_button_hail: { label: 'Hail', get: () => P().comms.hail, set: () => commsButton('hail') },
    ctl_button_respond: { label: 'Respond', get: () => 0, set: () => commsButton('respond') },
    ctl_button_broadcast: { label: 'Broadcast to crew', get: () => 0, set: () => commsButton('broadcast') },
  },
  science: {
    ctl_knob_sweep: { label: 'Sweep', get: () => P().science.sweep, set: v => plan('science', 'sweep', Math.round(v * 200) / 200), fmt: v => { const r = SES.G.run, st = r && r.mode === 'enc' && encStage(r); return st && st.deduce ? 'Select: ' + (st.deduce.items || [])[Math.min((st.deduce.items || []).length - 1, Math.floor(v * (st.deduce.items || []).length))] : 'Sweep ' + Math.round(v * 100); } },
    ctl_rotary_mode: { label: 'Sensor mode', get: () => P().science.mode, set: v => plan('science', 'mode', v), fmt: v => ['EM', 'Gravimetric', 'Bio', 'Chem'][v] },
    ctl_button_scan: { label: 'Scan', get: () => P().science.scan, set: () => plan('science', 'scan', P().science.scan ? 0 : 1) },
    ctl_button_probe: { label: 'Probe', get: () => P().science.probe, set: () => { if (SES.G.run.ship.probes <= 0) return toast('No probes left.'); plan('science', 'probe', P().science.probe ? 0 : 1); } },
  },
};
BUS.forEach((k, i) => {
  const n = ['engines', 'weapons', 'radiators', 'sensors', 'life'][i];
  BIND.engineer['ctl_slider_' + n] = { label: n[0].toUpperCase() + n.slice(1) + ' power', get: () => P().engineer.power[k], set: v => plan('engineer', 'power.' + k, v) };
  BIND.engineer['ctl_toggle_overload_' + (i + 1)] = { label: 'Overload ' + n, get: () => P().engineer.overload[i], set: v => plan('engineer', 'overload.' + i, v) };
});
for (let i = 0; i < 4; i++) {
  BIND.tactical['ctl_toggle_arm_' + (i + 1)] = { label: 'Arm weapon ' + (i + 1), get: () => P().tactical.w[i].armed, set: v => { if (!SES.G.run.ship.weapons[i]) return toast('No weapon in hardpoint ' + (i + 1) + '.'); plan('tactical', 'w.' + i + '.armed', v); }, fmt: v => (SES.G.run.ship.weapons[i] ? WEAPONS[SES.G.run.ship.weapons[i]].name : 'Empty hardpoint') + (v ? ': ARMED' : ': safe') };
  BIND.tactical['ctl_rotary_tick_' + (i + 1)] = { label: 'Fire tick ' + (i + 1), get: () => P().tactical.w[i].tick - 1, set: v => plan('tactical', 'w.' + i + '.tick', v + 1), fmt: v => `Weapon ${i + 1} fires on tick ${v + 1}` };
}
for (const r of ROLES) BIND[r].ctl_toggle_ready = { label: 'READY', get: () => SES.G.run.ready[r] ? 1 : 0, set: v => dispatch({ type: 'ready', st: r, val: v }) };

// What each control does, for hover and long-press tips. Functions get the run so the text can follow the situation.
const md = r => r && r.mode;
const stg = r => r && r.mode === 'enc' && encStage(r);
export const HELP = {
  ctl_lever_execute: r => 'Ends the turn: everyone\'s plans play out together. Lift the safety cover, then drag the lever up.',
  ctl_cover_execute: 'Safety cover over the EXECUTE lever. Click to lift it.',
  ctl_rotary_orders: 'Point at a station to give its next check +2. Click to step, or drag sideways.',
  ctl_toggle_resolve: 'ON: a failed check spends 1 Resolve (★) to reroll.',
  ctl_toggle_ready: r => SES.local === 'commander' ? 'Flip when your plan is set.' : 'Flip when your plan is set. The Commander executes once everyone is ready.',
  ctl_lever_throttle: r => md(r) === 'combat' ? 'How many hexes we move this turn. Each step costs engine power.' : md(r) === 'mine' ? 'Hold at 1 to keep station over the pocket.' : 'Throttle. Out here it sets cruise; plot a jump on your screen.',
  ctl_knob_rudder: 'Turns the ship at the end of the turn, after moving. Points our guns.',
  ctl_toggle_evasive: 'Jink and weave: harder to hit, costs 1 engine power and spoils our own aim a little.',
  ctl_cover_jump: 'Safety cover over the JUMP button.',
  ctl_toggle_jumpspool: 'Spool the jump drive. Two turns spooled, then JUMP escapes the fight.',
  ctl_button_jump: 'Emergency jump out of a fight (needs 2 turns of spool). Costs fuel and shakes the hold.',
  ctl_knob_reactor: 'Reactor output: the power to split across the sliders. Above 6 runs hot and adds heat.',
  ctl_button_purge: r => md(r) === 'mine' ? 'Vent the mining coil before it blows.' : 'Dump heat now. A coolant canister (❄) dumps 8; dry, it dumps 5 and halves the reactor next turn.',
  ctl_slider_engines: 'Power to engines: each point is one hex of movement, plus evasive and jump spool.',
  ctl_slider_weapons: r => md(r) === 'mine' ? 'Weapons power drives the mining coil.' : 'Power to weapons: each armed gun needs its share.',
  ctl_slider_radiators: 'Power to the radiators: vents more heat at the end of each turn. Heat is our only shield.',
  ctl_slider_sensors: 'Power to sensors: needed for Science scans and Comms jamming.',
  ctl_slider_life: 'Life support. Starve it and the crew takes stress.',
  ctl_knob_vanes: 'Radiator vanes: point them at the enemy with energy guns. Energy hits on that face add half heat.',
  ctl_knob_freq: r => stg(r) && stg(r).glyph ? 'Pick a glyph. RESPOND adds it to your reply, HAIL deletes one.' : 'Tune the receiver. Match a signal and the static clears.',
  ctl_rotary_band: 'Radio band A to D. Signals live on one band.',
  ctl_toggle_jam: 'Jam their targeting: they hit less. Uses sensor power.',
  ctl_button_hail: r => md(r) === 'combat' ? 'Demand surrender. Works best when they are hurt or overheating.' : stg(r) && stg(r).glyph ? 'Delete the last glyph of your reply.' : 'Open a channel.',
  ctl_button_respond: r => stg(r) && stg(r).glyph ? 'Add the glyph under the knob to your reply (3 max).' : 'Back a Comms option in the decision panel.',
  ctl_button_broadcast: 'Ping the whole crew: flashes your station on every screen.',
  ctl_knob_sweep: r => stg(r) && stg(r).deduce ? 'Select a suspect on the bench. Commit with the Science option.' : md(r) === 'mine' ? 'Sweep for the density peak: the coil bites hardest there.' : 'Sensor sweep. Match the reading on your screen.',
  ctl_rotary_mode: 'Sensor mode: EM, gravimetric, bio or chem. Each scan reads with the mode you set.',
  ctl_button_scan: r => md(r) === 'combat' ? 'Scan the selected contact: shows its weak points and its next move.' : 'Scan with the current mode.',
  ctl_button_probe: 'Launch a probe (◎). In a fight it decoys torpedoes.',
};
for (let i = 1; i <= 5; i++) HELP['ctl_toggle_overload_' + i] = 'Overload this bus for a big boost this turn. Adds heat, and it can burn the system out.';
for (let i = 1; i <= 4; i++) { HELP['ctl_toggle_arm_' + i] = r => { const w = r && r.ship.weapons[i - 1], W = w && WEAPONS[w]; return !W ? 'Empty hardpoint.' : `Arm the ${W.name}. ${W.kind === 'energy' ? 'Energy: piles heat on the target, and warms us too.' : W.homing ? 'Torpedo: flies a few hexes a tick and chases its target.' : 'Kinetic: hits at once up close, flies (and can be dodged) beyond ' + W.spd + ' hexes.'}`; }; HELP['ctl_rotary_tick_' + i] = 'Which of the four ticks this gun fires on. Fire when the target is in your arc.'; }
// Skill controls (the character sheet's elements): ctl_sk_<id> on the owner's station
for (const id in SKILLS) {
  const K = SKILLS[id], r = K.role, n = 'ctl_sk_' + id; if (K.ctl === 'gauge' || K.ctl === 'screen') continue;
  const cur = () => ((P()[r].sk || {})[id]) || 0, spent = () => K.once && SES.G.run.combat && (SES.G.run.combat.used || {})[id];
  const b = { label: K.name, get: cur };
  if (id === 'cmd_bell') b.set = () => dispatch({ type: 'skill', st: r, sk: id });
  else if (K.ctl === 'button') { b.set = () => { if (spent()) return toast(K.name + ': already used this fight.'); if (SES.G.run.mode !== 'combat') return toast(K.name + ': only in a fight.'); plan(r, 'sk.' + id, cur() ? 0 : 1); }; b.fmt = v => v ? 'SET for this turn' : spent() ? 'spent this fight' : 'ready'; }
  else if (K.ctl === 'lever') { b.set = v => plan(r, 'sk.' + id, v >= 1 ? 1 : 0); b.fmt = v => v ? 'PULLED (this turn)' : 'off'; }
  else if (K.ctl === 'toggle') { b.set = v => plan(r, 'sk.' + id, v); b.fmt = v => v ? 'ON' : 'OFF'; }
  else if (id === 'tac_trim') { b.set = v => plan(r, 'sk.' + id, v); b.fmt = v => 'Second vanes face ' + ['fore', 'starboard', 'aft', 'port'][v]; }
  else if (id === 'eng_redline') { b.set = v => plan(r, 'sk.' + id, v); b.fmt = v => v ? `Redline +${v} (+${v} heat a turn)` : 'Redline shut'; }
  else { b.set = v => plan(r, 'sk.' + id, Math.round(v * 20) / 20); b.fmt = v => 'Tuner ' + Math.round(v * 100) + '%'; }
  BIND[r][n] = b; HELP[n] = K.desc;
}
// live readouts for instrument skills: gauges take 0..1, screens a short text
const SKREAD = {
  cmd_board: r => { const o = r.plans.commander.order; return 'ORDER\n' + (o ? ['', 'HLM', 'ENG', 'TAC', 'COM', 'SCI'][o] + ' +3' : '--'); },
  cmd_ledger: r => r.ship.scrip / 2000, cmd_reserve: r => r.ship.resolve / r.ship.resolveMax,
  hlm_gyro: r => r.plans.helm.evasive ? 0.9 : 0.15, hlm_compass: r => r.ship.fuel / r.ship.fuelMax,
  hlm_chart: r => 'LEAN COURSE\n' + ((r.jumps + 1) % 3 === 0 ? 'NEXT JUMP' : 'IN ' + (3 - (r.jumps + 1) % 3)),
  eng_governor: r => r.plans.engineer.overload.filter(Boolean).length / 5, eng_jury: r => 'PARTS\n' + r.ship.parts, eng_sink: r => r.ship.heat / (r.ship.heatCap || 14),
  tac_deadeye: r => { const C = r.combat, t = C && C.ships.find(x => x.id === r.plans.tactical.target); return t ? t.name.split(' ')[0].slice(0, 7).toUpperCase() : 'NO TGT'; },
  tac_table: r => { const C = r.combat, t = C && C.ships.find(x => x.id === r.plans.tactical.target); return t ? Math.min(1, hdist(C.ships[0], t) / 6) : 0; },
  com_vu: r => { const f = r.factions[r.map.nodes[r.map.cur].f]; return f ? (f.att + 100) / 200 : 0.5; },
  com_cipher: r => { let n = 0; for (const k in r.langs || {}) n += ((r.langs[k] || {}).known || []).length; return 'WORDS\n' + n; },
  sci_scope: r => (r.plans.engineer.power.sen || 0) / 4, sci_calm: r => { const cs = ROLES.map(x => crewAt(SES.G, x)).filter(Boolean); return cs.reduce((a, c) => a + c.stress, 0) / Math.max(1, cs.length) / 10; },
  sci_assay: r => { const fc = r.ship.cargo.filter(c => c.g !== 'crate'); return 'HOLD ' + fc.length + '/' + r.ship.cargoCap + '\n' + (fc.length ? 'AVG ' + Math.round(fc.reduce((a, c) => a + c.stab, 0) / fc.length) + '%' : 'EMPTY'); },
};
export function ctlHelp(name) { const h = HELP[name]; return typeof h === 'function' ? h(SES.G && SES.G.run) : h || ''; }

function commsButton(kind) {
  const run = SES.G.run;
  if (kind === 'broadcast') { if (NET.role === 'guest') toHost({ t: 'ping', from: SES.local }); else { broadcast({ t: 'ping', from: SES.local }); } toast('Comms: listen up!'); sfx('alarm'); return; }
  if (run.mode === 'combat' && kind === 'hail') return plan('comms', 'hail', P().comms.hail ? 0 : 1);
  const gst = run.mode === 'enc' && encStage(run);
  if (gst && gst.glyph && run.enc.gl && (kind === 'respond' || kind === 'hail')) { // glyph pad: RESPOND adds the glyph under the knob, HAIL deletes
    const r = (P().comms.reply || []).slice();
    if (kind === 'respond') { if (r.length >= 3) r.length = 0; r.push(Math.min(11, Math.floor(P().comms.freq * 12))); } else r.pop();
    return plan('comms', 'reply', r);
  }
  if (run.mode === 'enc') { // back a Comms option
    const st = encStage(run); if (!st) return; const opts = st.opts.map((o, i) => [o, i]).filter(([o]) => o.st === 'comms');
    if (!opts.length) return toast('Nothing for Comms to say here.');
    const cur = P().props.comms; const idx = opts.findIndex(([, i]) => i === cur); const next = opts[(idx + 1) % opts.length][1];
    dispatch({ type: 'propose', st: SES.local === 'comms' ? 'comms' : SES.local, opt: next }); toast('Comms backs: ' + st.opts[next].t);
  } else toast('Nobody on the line.');
}
let execArmedAt = 0;
export function execButton() { P().commander.cover = 1; SC.setCtl('commander', 'ctl_cover_execute', 1); SC.setCtl('commander', 'ctl_lever_execute', 1); setTimeout(() => SC.setCtl('commander', 'ctl_lever_execute', 0), 400); pullExecute(); }
function pullExecute() {
  const run = SES.G.run; if (!run) return;
  if (!P().commander.cover) return toast('Flip up the safety cover first.');
  const hs = humans(); const notReady = [...hs].filter(r => r !== 'commander' && !run.ready[r]);
  const now = performance.now();
  if (notReady.length && now - execArmedAt > 2000) { execArmedAt = now; flashExecuteWarn(notReady); sfx('deny'); return; }
  execArmedAt = 0; sfx('lever');
  if (run.mode === 'map' && run.map.plot == null) return toast('Helm has not plotted a course.');
  dispatch({ type: 'execute' });
}

// ---------------- input on the 3D canvas ----------------
let drag = null;
function onDown(e) {
  if (!SES.G || !SES.G.run || !SES.inGame) return;
  unlock();
  if (SC.S.lookOut || SC.S.cutUntil > performance.now()) { SC.S.lookOut = false; SC.S.cutUntil = 0; SES.dirty++; e.preventDefault(); return; } // a tap while looking out returns to the desk
  const h = SC.pick(e.clientX, e.clientY);
  if (!h) return;
  e.preventDefault();
  if (h.kind === 'screen') {
    if (!SC.S.scope && h.which === 'main') { SC.setScope(true); SES.dirty++; sfx('button'); return; }
    screenTap(h); return;
  }
  const b = BIND[h.role] && BIND[h.role][h.name]; if (!b) return;
  const cur = b.get();
  drag = { h, b, y0: e.clientY, x0: e.clientX, v0: cur, moved: false, last: cur };
  if (e.pointerType === 'touch') { // long press = what is this?
    const ev = { clientX: e.clientX, clientY: e.clientY };
    drag.lp = setTimeout(() => { if (drag && !drag.moved) { drag.long = 1; tip(b, b.get(), ev, ctlHelp(h.name)); } }, 450);
    if (h.type === 'toggle' || h.type === 'cover' || h.type === 'button') { drag.defer = 1; return; }
  }
  if (h.type === 'toggle' || h.type === 'cover') { const nv = cur ? 0 : 1; b.set(nv); SC.setCtl(h.role, h.name, nv); sfx('toggle'); tip(b, nv, e); drag = null; SES.dirty++; return; }
  if (h.type === 'button') { b.set(1); sfx('button'); const c = SC.S.ctl[h.role][h.name]; c.v = 1; setTimeout(() => { c.v = 0; }, 160); tip(b, b.get(), e); drag = null; SES.dirty++; return; }
  tip(b, cur, e);
}
function onMove(e) {
  if (!drag) return; const { h, b } = drag;
  const dy = drag.y0 - e.clientY, dx = e.clientX - drag.x0;
  if (Math.abs(dy) + Math.abs(dx) > 6) { drag.moved = true; clearTimeout(drag.lp); }
  if (drag.defer) return;
  const span = h.type === 'slider' ? 110 : h.type === 'lever' ? 140 : 150;
  const steps = h.steps > 1 ? h.steps : 0;
  // Dials lie on the panel and turn clockwise with a rightward drag; sliders and levers push away with an upward drag.
  const dial = h.type === 'knob' || h.type === 'rotary';
  let t = (steps ? drag.v0 / (steps - 1) : drag.v0) + (dial ? dx + dy * 0.15 : dy + dx * 0.15) / (dial ? 170 : span);
  t = clamp(t, 0, 1);
  let v = steps ? Math.round(t * (steps - 1)) : t;
  if (h.name === 'ctl_lever_execute') { SC.setCtl(h.role, h.name, t); if (t >= 0.9) { drag = null; b.set(1); setTimeout(() => SC.setCtl('commander', 'ctl_lever_execute', 0), 400); } return; }
  if (v !== drag.last) { drag.last = v; b.set(v); SC.setCtl(h.role, h.name, v); sfx(h.type === 'slider' ? 'slide' : h.type === 'lever' ? 'slide' : 'knob'); tip(b, v, e); SES.dirty++; }
}
function pressNow(h, b, e) {
  const cur = b.get();
  if (h.type === 'toggle' || h.type === 'cover') { const nv = cur ? 0 : 1; b.set(nv); SC.setCtl(h.role, h.name, nv); sfx('toggle'); tip(b, nv, e); }
  else { b.set(1); sfx('button'); const c = SC.S.ctl[h.role][h.name]; c.v = 1; setTimeout(() => { c.v = 0; }, 160); tip(b, b.get(), e); }
  SES.dirty++;
}
function onUp(e) {
  if (!drag) return; const { h, b } = drag; clearTimeout(drag.lp);
  if (drag.defer) { const d = drag; drag = null; if (!d.long && !d.moved) pressNow(h, b, e); return; }
  if (drag.long && !drag.moved) { drag = null; return; }
  if (!drag.moved && h.type === 'rotary') { const v = (b.get() + 1) % h.steps; b.set(v); SC.setCtl(h.role, h.name, v); sfx('knob'); }
  if (h.name === 'ctl_lever_execute') SC.setCtl('commander', 'ctl_lever_execute', 0);
  drag = null; clearTimeout(tipT); tipT = setTimeout(hideTip, 900); SES.dirty++;
}
let tipEl, tipT;
const ONOFF = /^(Evasive|Jammer|Arm|Overload|READY|Spend|Jump spool)/;
function valText(b, v) { if (b.fmt) { const o = b.fmt(v), w = b.label.toLowerCase().split(' ')[0]; return o.toLowerCase().includes(w) ? o : b.label + ': ' + o; } return `${b.label}: ${typeof v === 'number' && v % 1 ? Math.round(v * 100) : v === 1 && ONOFF.test(b.label) ? 'ON' : v === 0 && ONOFF.test(b.label) ? 'OFF' : v}`; }
function placeTip(x, y) { tipEl.style.left = clamp(x, 120, innerWidth - 120) + 'px'; tipEl.style.top = Math.max(10, y - 30 - tipEl.offsetHeight) + 'px'; tipEl.style.opacity = 1; }
function tip(b, v, e, help, stay) {
  tipEl = tipEl || document.getElementById('tip');
  const own = drag ? drag.h.role : SES.local, other = own !== SES.local ? ` <i>(${ROLE_NAME[own]})</i>` : '';
  tipEl.innerHTML = `<b>${esc(valText(b, v))}</b>${other}${help ? `<br><span>${esc(help)}</span>` : ''}`; tipEl.classList.toggle('wide', !!help);
  placeTip(e.clientX, e.clientY); clearTimeout(tipT); if (!stay) tipT = setTimeout(hideTip, help ? 4000 : 1400);
}
function hideTip() { if (tipEl) tipEl.style.opacity = 0; hoverKey = ''; }
// Hover (mouse) shows what a control does; on touch a long press does the same.
let hoverKey = '', hoverAt = 0;
function onHover(e) {
  if (drag || e.pointerType === 'touch' || !SES.G || !SES.G.run || !SES.inGame) return;
  const now = performance.now(); if (now - hoverAt < 60) return; hoverAt = now;
  const h = SC.pick(e.clientX, e.clientY), cv = document.getElementById('gl');
  if (!h) { if (hoverKey) hideTip(); cv.style.cursor = ''; return; }
  if (h.kind === 'screen') { cv.style.cursor = 'pointer'; if (h.which === 'main' && !SC.S.scope) { const k = 'scr' + h.role; if (hoverKey !== k) { hoverKey = k; tipEl = tipEl || document.getElementById('tip'); tipEl.innerHTML = '<b>Station screen</b><br><span>Click to lean in, then click on it to plot, target, or pick.</span>'; tipEl.classList.add('wide'); placeTip(e.clientX, e.clientY); clearTimeout(tipT); } } else if (hoverKey) hideTip(); return; }
  const b = BIND[h.role] && BIND[h.role][h.name]; if (!b) { cv.style.cursor = ''; return; }
  cv.style.cursor = h.type === 'knob' || h.type === 'rotary' ? 'ew-resize' : h.type === 'slider' || h.type === 'lever' ? 'ns-resize' : 'pointer';
  const k = h.role + h.name + JSON.stringify(b.get());
  if (k !== hoverKey) { hoverKey = k; tip(b, b.get(), e, ctlHelp(h.name), true); } else placeTip(e.clientX, e.clientY);
}

function screenTap(h) {
  const run = SES.G.run, role = h.role, W = h.which === 'main' ? 240 : 128, H = h.which === 'main' ? 160 : 96;
  const px = h.uv.x * W, py = (1 - h.uv.y) * H;
  if (h.which !== 'main') return;
  if (run.mode === 'combat') {
    const me = run.combat.ships[0]; const hex = screenToHex(px, py, me);
    const foe = run.combat.ships.find(e => e.side === 'e' && !e.dead && !e.fled && e.q === hex.q && e.r === hex.r);
    if (role === 'helm') { if (hdist(hex, { q: 0, r: 0 }) > 6) return toast('Edge of the engagement. Plot inside, or spool the jump drive.'); plan('helm', 'dest', { q: hex.q, r: hex.r }); sfx('knob'); return; }
    if (role === 'tactical' && foe) { if (P().tactical.target === foe.id) { const order = [null, 'engines', 'weapons', 'radiators', 'reactor', 'bridge']; const i = order.indexOf(P().tactical.comp); plan('tactical', 'comp', order[(i + 1) % order.length]); } else { plan('tactical', 'target', foe.id); plan('tactical', 'comp', null); } sfx('knob'); return; }
    if (role === 'science' && foe) { plan('science', 'target', foe.id); sfx('knob'); return; }
    if (role === 'engineer') { const k = schematicHit(px, py); if (k) { plan('engineer', 'repair', P().engineer.repair === k ? null : k); sfx('knob'); } return; }
  }
  if ((role === 'helm' || role === 'commander') && (run.mode === 'map' || run.mode === 'port' || run.mode === 'enc')) {
    const n = chartHit({ run }, px, py); if (n && run.mode === 'map') { if (!neighbors(run, run.map.cur).includes(n.id)) return toast('Not a direct jump from here.'); dispatch({ type: 'plot', node: n.id }); sfx('knob'); }
    return;
  }
  const est = run.mode === 'enc' && encStage(run);
  if (role === 'comms' && est && est.glyph && run.enc.gl) { const hh = padHit(px, py); if (!hh) return; const r = (P().comms.reply || []).slice(); if (hh.back) r.pop(); else { if (r.length >= 3) r.length = 0; r.push(hh.g); plan('comms', 'freq', (hh.g + 0.5) / 12); } plan('comms', 'reply', r); sfx('knob'); return; }
  if (role === 'science' && est && est.deduce && run.enc.pz) { const n = (est.deduce.items || []).length || 4, hh = benchHit(px, py, n); if (!hh) return; if (hh.mode != null) plan('science', 'mode', hh.mode); else plan('science', 'sweep', (hh.row + 0.5) / n); sfx('knob'); return; }
  if (role === 'engineer') { const k = schematicHit(px, py); if (k) plan('engineer', 'repair', P().engineer.repair === k ? null : k); }
}

// ---------------- station hopping ----------------
export function hop(role) {
  if (NET.role === 'guest') { toHost({ t: 'hop', role }); return; }
  if (NET.role === 'host' && SES.seats[role] && SES.seats[role] !== 'host') return toast(`${SES.players[SES.seats[role]].name} is at that station.`);
  if (NET.role === 'host') { SES.seats[SES.local] = null; SES.seats[role] = 'host'; }
  SES.local = role; SC.setStation(role); SES.dirty++; sfx('toggle');
  if (SES.G.run) aiPlan(SES.G, humans());
}

// ---------------- resolution playback ----------------
function syncAnimShips() {
  const run = SES.G.run, A = SES.anim;
  if (!run || !run.combat) { A.ships = {}; return; }
  for (const s of run.combat.ships) if (!A.ships[s.id]) A.ships[s.id] = { q: s.q, r: s.r, facing: s.facing, turn: 0, tw: null };
}
const TICK_MS = 950;
function playEvents(evs) {
  const A = SES.anim, now = performance.now(); let maxT = 0;
  for (const e of evs) {
    const at = now + (e.t != null ? (e.t - 1) * TICK_MS + (e.k === 'move' ? 0 : 450) : 0) + (e.k === 'roll' ? 0 : 0);
    A.q.push({ at, e }); maxT = Math.max(maxT, at);
  }
  A.q.sort((a, b) => a.at - b.at);
  A.until = Math.max(A.until, maxT + 600);
}
function runAnimQueue(now) {
  const A = SES.anim;
  while (A.q.length && A.q[0].at <= now) { const { e } = A.q.shift(); fire(e, now); }
  for (const id in A.proj) { const s = A.proj[id]; if (s.tw) { const k = clamp((now - s.tw.t0) / 800, 0, 1); s.q = s.tw.q0 + (s.tw.q1 - s.tw.q0) * k; s.r = s.tw.r0 + (s.tw.r1 - s.tw.r0) * k; if (k >= 1) s.tw = null; } }
  for (const id in A.ships) { const s = A.ships[id]; if (s.tw) { const k = clamp((now - s.tw.t0) / 700, 0, 1); const e = k * k * (3 - 2 * k); s.q = s.tw.q0 + (s.tw.q1 - s.tw.q0) * e; s.r = s.tw.r0 + (s.tw.r1 - s.tw.r0) * e; s.turn = s.tw.turn * (1 - e); if (k >= 1) { s.tw = null; s.turn = 0; } } }
}
function fire(e, now) {
  const A = SES.anim, run = SES.G.run;
  switch (e.k) {
    case 'move': { const s = A.ships[e.id]; if (!s) break; let d = 0; if (s.facing !== e.f) { const ang = f => [0, -1, -2, 3, 2, 1][f] * Math.PI / 3; d = ang(s.facing) - ang(e.f); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; d = -d; } s.tw = { t0: now, q0: s.q, r0: s.r, q1: e.q, r1: e.r, turn: 0 }; s.facing = e.f; s.turn = 0; break; }
    case 'fire': { const kind = WEAPONS[e.w].snd; const from = SC.shipWorld(e.from), to = SC.shipWorld(e.to); SC.tracer(from, to, e.from === 'p' ? '#ffd080' : '#ff6050', e.hit, kind); if (e.from === 'p') sfx(kind); else sfx(e.hit ? 'incoming' : kind === 'lance' ? 'lance' : 'shot', 0); break; }
    case 'hit': if (e.id === 'p') { SC.S.shake = Math.min(2, 0.5 + e.dmg * 0.25); if (e.dmg > 0) sfx(e.dmg > 4 ? 'hullhitbig' : 'hullhit'); else ticker('All heat, no breach.'); } else { const p = SC.shipWorld(e.id); SC.burst(p, 3 + e.dmg * 0.6, e.dmg ? '#ffa040' : '#60a0ff'); } break;
    case 'proj': { const P0 = (run.combat && run.combat.proj || []).find(p => p.id === e.id) || {}; A.proj[e.id] = { ...P0, id: e.id, q: e.q, r: e.r, w: e.w, side: e.side, aim: { q: e.aq, r: e.ar }, tw: null }; sfx(WEAPONS[e.w].homing ? 'torp' : WEAPONS[e.w].snd, e.side === 'p' ? 1 : 0); if (e.side !== 'p') ticker(`Incoming ${WEAPONS[e.w].name}! Get off the marked hex.`); break; }
    case 'pmove': { const p = A.proj[e.id]; if (p) p.tw = { t0: now, q0: p.q, r0: p.r, q1: e.q, r1: e.r }; break; }
    case 'pgone': { const p = A.proj[e.id]; if (p) { const w = SC.projWorld(e.id); if (w) SC.burst(w, e.hit ? 10 : 3, e.hit ? '#ffb050' : '#8090a0'); delete A.proj[e.id]; } if (e.shot) sfx('fan'); else if (e.hit) { if (e.to === 'p') { SC.S.shake = 2; sfx('hullhitbig'); } else sfx('boomfar'); } break; }
    case 'boom': if (e.id === 'p') { SC.S.shake = 3; sfx('boom'); } else { SC.burst(SC.shipWorld(e.id), e.big ? 30 : 18, '#ffb050'); sfx(e.big ? 'boom' : 'boomfar'); } break;
    case 'comp': ticker((e.id === 'p' ? 'Our ' : 'Their ') + e.comp + ' hit!'); break;
    case 'crack': sfx('crack'); SC.S.shake = 1.5; ticker('Canister cracked in the hold!'); break;
    case 'text': ticker(e.text); break;
    case 'roll': { SES.rolls[e.st] = { ev: e, at: now }; SES.rollLog.push(e); if (SES.rollLog.length > 60) SES.rollLog.shift(); SC.rollDice(e.st, e.d); sfx('dice'); ticker(`${ROLE_NAME[e.st]} · ${e.label} · ${e.res} ${e.tot}`, e.res); break; }
    case 'jump': sfx('jump'); SC.S.flash.intensity = 40; break;
    case 'scan': sfx('scan'); break;
    case 'purge': sfx('slide'); ticker('Coolant purged.'); break;
    case 'hullhit': SC.S.shake = 1.5; sfx('hullhit'); break;
    case 'alarm': sfx('alarm'); break;
    case 'furnace': SC.S.shake = 3; sfx('boom'); SC.S.flash.intensity = 60; break;
    case 'paid': sfx('cash'); break;
    case 'death': ticker(`${e.name} is dead.`, 'BUST'); break;
    case 'levelup': { sfx('ok'); const c = crewAt(SES.G, SES.local); if (c && c.id === e.id) toast(`${c.name} levelled up: open your panel (◫) to learn a skill.`); else ticker(`${e.name || 'A crewmate'} levelled up.`); break; }
    case 'combat': sfx('alarm'); break;
  }
  SES.dirty++;
}

// ---------------- host loop: AI crew and auto-execute ----------------
let aiT = 0, readySince = 0;
function hostTick(now) {
  const G = SES.G, run = G && G.run; if (!run || !isHost() || !SES.inGame) return;
  if (now - aiT < 300) return; aiT = now;
  const hs = humans();
  // AI comms gradually tunes toward a signal; AI engineer/science match resonance
  if (run.mode === 'enc' && run.enc && !run.enc.done) {
    const S = anySignal(run);
    if (S && !hs.has('comms')) { const c = run.plans.comms; c.band = S.b; c.freq += clamp(S.f - c.freq, -0.03, 0.03); SES.dirty++; }
    const st = encStage(run);
    if (st && st.reso) { if (!hs.has('engineer')) run.plans.engineer.reactor = Math.round(st.reso.r * 10); if (!hs.has('science')) { const sw = run.plans.science; sw.sweep += clamp(st.reso.s - sw.sweep, -0.04, 0.04); } }
  }
  // AI Commander executes once every human is ready
  if (!hs.has('commander') && SES.anim.until < now && ['map', 'enc', 'combat', 'mine'].includes(run.mode)) {
    const allReady = [...hs].every(r => run.ready[r]);
    const can = run.mode !== 'map' || run.map.plot != null;
    if (allReady && can && !(run.mode === 'enc' && run.enc.done)) { if (!readySince) readySince = now; if (now - readySince > 900) { readySince = 0; sfx('lever'); SC.setCtl('commander', 'ctl_lever_execute', 1); setTimeout(() => SC.setCtl('commander', 'ctl_lever_execute', 0), 500); applyAct({ type: 'execute', auto: 1 }, 'commander'); } }
    else readySince = 0;
  }
}

// ---------------- network messages ----------------
NET.onMsg = (m, from) => {
  if (NET.role === 'host') {
    const pl = SES.players[from];
    if (m.t === 'hello') {
      SES.players[from] = { name: String(m.name || 'Crew').slice(0, 20), pid: m.pid };
      const prev = ROLES.find(r => SES.seats[r] === from);
      let role = prev || (m.pref && !SES.seats[m.pref] ? m.pref : ROLES.find(r => !SES.seats[r]));
      if (!role) { send(from, { t: 'full' }); return; }
      SES.seats[role] = from; send(from, { t: 'welcome', role }); toast(`${SES.players[from].name} took ${ROLE_NAME[role]}.`); sfx('ok');
      SES.dirty++; pushState(true);
    } else if (m.t === 'act' && pl) { const role = ROLES.find(r => SES.seats[r] === from); applyAct(m.a, role); }
    else if (m.t === 'hop' && pl) { if (!SES.seats[m.role]) { for (const r of ROLES) if (SES.seats[r] === from) SES.seats[r] = null; SES.seats[m.role] = from; send(from, { t: 'welcome', role: m.role }); SES.dirty++; aiPlan(SES.G, humans()); } }
    else if (m.t === 'ping') { broadcast({ t: 'ping', from: m.from }); toast(`${ROLE_NAME[m.from]}: listen up!`); sfx('alarm'); }
  } else {
    if (m.t === 'welcome') { SES.local = m.role; SC.setStation(m.role, true); SES.inGame = true; SES.lastSeq = -1; showMenu(false); closeOverlay(); unlock(); music(true); toast('Aboard as ' + ROLE_NAME[m.role] + '.'); SES.dirty++; }
    else if (m.t === 'state') { const prevSeq = SES.G && SES.G.run ? SES.G.run.evseq : -1; SES.G = m.G; SES.seats = m.seats; SES.players = m.players; SES.dirty++; }
    else if (m.t === 'ping') { toast(`${ROLE_NAME[m.from]}: listen up!`); sfx('alarm'); }
    else if (m.t === 'full') toast('Every seat is taken.');
  }
};
NET.onPeer = (kind, id) => {
  if (NET.role === 'host' && kind === 'join') { toast('A crewmate is connecting...'); }
  if (NET.role === 'host' && kind === 'leave') { for (const r of ROLES) if (SES.seats[r] === id) { SES.seats[r] = null; toast(`${(SES.players[id] || {}).name || 'A crewmate'} left. AI takes ${ROLE_NAME[r]}.`); } delete SES.players[id]; aiPlan(SES.G, humans()); SES.dirty++; }
  if (NET.role === 'guest' && kind === 'connected') toHost({ t: 'hello', name: SES.profile.name, pid: SES.profile.pid, pref: SES.profile.pref });
  if (kind === 'hostlost') { toast('Lost the host.'); }
};
let lastPush = 0, pushedRev = -1;
function pushState(force) {
  if (NET.role !== 'host') return; const now = performance.now();
  if (!force && (now - lastPush < 150 || pushedRev === SES.dirty)) return;
  lastPush = now; pushedRev = SES.dirty;
  const players = { host: { name: SES.profile.name } }; for (const id in SES.players) players[id] = { name: SES.players[id].name };
  broadcast({ t: 'state', G: SES.G, seats: SES.seats, players });
}

// ---------------- frame loop ----------------
function syncControls() {
  const run = SES.G && SES.G.run; if (!run) return;
  for (const role of ROLES) for (const name in BIND[role]) {
    if (drag && drag.h.role === role && drag.h.name === name) continue;
    if (name === 'ctl_lever_execute') continue;
    const c = SC.S.ctl[role] && SC.S.ctl[role][name]; if (!c) continue;
    if (c.type === 'button') continue;
    c.v = BIND[role][name].get();
  }
  // lamps, needles, bars
  const sh = run.ship;
  ROLES.forEach((r, i) => { SC.setLamp('commander', 'lmp_station_' + (i + 1), run.ready[r] ? '#60ff60' : humans().has(r) ? '#ffa020' : '#404860'); SC.setLamp(r, 'lmp_ready', run.ready[r] ? '#60ff60' : null); });
  SC.setBar('commander', 'bar_resolve', sh.resolve / sh.resolveMax);
  SC.setNeedle('engineer', 'ndl_heat', Math.min(1, sh.heat / (sh.heatCap || 14)));
  const pl = run.plans;
  for (let i = 0; i < 5; i++) SC.setLamp('engineer', 'lmp_overload_' + (i + 1), pl.engineer.overload[i] ? '#ff4020' : null);
  for (let i = 0; i < 4; i++) SC.setLamp('tactical', 'lmp_arm_' + (i + 1), !sh.weapons[i] ? null : pl.tactical.w[i].armed ? '#ff4020' : '#402010');
  SC.setLamp('helm', 'lmp_jump', run.combat && run.combat.spool >= 2 ? '#ffc020' : pl.helm.spool ? '#806010' : null);
  const S = anySignal(run); SC.setLamp('comms', 'lmp_signal', S ? (lockOn(run) ? '#60ff60' : pl.comms.band === S.b ? '#ffa020' : '#602010') : null);
  for (const id of run.skl || []) {
    const K = SKILLS[id], r = K.role;
    if (SKREAD[id]) { const v = SKREAD[id](run); if (typeof v === 'number') SC.setNeedle(r, 'ndl_sk_' + id, v); else SC.setMini(r, id, v); }
    else { const on = ((pl[r].sk || {})[id]) || 0, spent = K.once && run.combat && (run.combat.used || {})[id]; SC.setLamp(r, 'lmp_sk_' + id, spent ? null : on ? '#60ff60' : K.once && !run.combat ? '#403018' : '#a06010'); }
  }
  SC.setLamp('science', 'lmp_scan', pl.science.scan ? '#60ff60' : run.enc && run.enc.scanned ? '#208020' : null);
}
// each desk shows the panel of the crewmember sitting at it (their character sheet)
function syncDesks() {
  for (const r of ROLES) {
    const c = crewAt(SES.G, r), lay = panelFor(c, r), sig = (c ? c.id : '-') + JSON.stringify(lay);
    if (SC.S.deskSig[r] !== sig) { SC.setDeskLayout(r, lay, sig); refreshSheet(); }
  }
}
function crewMap() { const run = SES.G.run, m = {}; if (run) for (const r of ROLES) { const c = crewAt(SES.G, r); if (c) m[r] = c; } return m; }
let lastHud = 0, lastScene = '', lastContact = null;
// Encounters whose scene implies a ship but list none still put one outside the window.
const SCENE_SHIPS = { miner: ['miner'], race: ['miner'], raiders: ['raider'] };
// A stage that hails us puts the caller on the window inset: the giver, the faction named in the text, or an unknown band.
function hailInfo(G) {
  const run = G.run; if (run.mode !== 'enc' || !run.enc || run.enc.done) return null;
  const st = encStage(run); const raw = st && st.text; if (!raw || !/hail/i.test(raw) || /nobody hails/i.test(raw)) return null;
  const key = run.enc.id + ':' + run.enc.stage, g = run.enc.giver && giverById(run, run.enc.giver);
  if (g && raw.includes('{giver}')) { const f = run.factions[g.f]; return { key, name: g.name, color: FACTION_KINDS[f.kind].color }; }
  for (const m of raw.match(/\{(\w+)\}/g) || []) { const kind = m.slice(1, -1), f = run.factions.find(x => x.kind === kind); if (f && FACTION_KINDS[kind]) return { key, name: f.name, color: FACTION_KINDS[kind].color }; }
  for (const kind in FACTION_KINDS) if (new RegExp('\\b' + kind, 'i').test(raw)) return { key, name: FACTION_KINDS[kind].label, color: FACTION_KINDS[kind].color };
  return { key, name: raw.includes('{crew}') ? 'Private band' : 'Unknown band', color: '#d8b070' };
}
function loop(t) {
  requestAnimationFrame(loop);
  const G = SES.G, run = G && G.run;
  if (run) {
    if (run.evseq !== SES.lastSeq) { const first = SES.lastSeq === -1; SES.lastSeq = run.evseq; syncAnimShips(); if (!first && run.ev && run.ev.length) playEvents(run.ev); }
    syncAnimShips();
    runAnimQueue(t);
    hostTick(t);
    syncDesks();
    syncControls();
    const node = run.map.nodes[run.map.cur];
    const scene = run.mode === 'enc' && run.enc ? (ENC[run.enc.id].scene || '') : run.mode === 'port' ? (node.type === 'port' ? 'port' : node.type) : run.mode === 'mine' ? 'cloud' : node.type === 'cloud' ? 'cloud' : '';
    SC.setSpace({ scene, sector: run.depth });
    const me = run.combat ? SES.anim.ships.p || run.combat.ships[0] : { q: 0, r: 0, facing: 2 };
    const ships = [];
    const A = SES.anim, anim = A.until > t;
    if (run.combat && !anim) { A.proj = {}; for (const p of run.combat.proj || []) if (!p.done) A.proj[p.id] = { ...p, aim: { ...p.aim } }; }
    const projs = run.combat ? Object.values(A.proj || {}).map(p => ({ id: p.id, slot: WEAPONS[p.w].homing ? 'proj_torpedo' : 'proj_slug', size: 0.5, q: p.q, r: p.r, ang: Math.atan2(hxy(p.aim.q, p.aim.r).y - hxy(p.q, p.r).y, hxy(p.aim.q, p.aim.r).x - hxy(p.q, p.r).x), proj: 1 })) : [];
    if (run.combat) { for (const s of run.combat.ships) if (s.side === 'e') { const a = SES.anim.ships[s.id] || s; ships.push({ id: s.id, slot: HULLS[s.hk].slot, size: HULLS[s.hk].size, q: a.q, r: a.r, facing: a.facing, turn: a.turn, hp: a.hp != null ? a.hp : s.hp, hpMax: s.hpMax, heat: a.heat != null ? a.heat : s.heat, cap: s.cap, dead: s.dead && SES.anim.until < t, fled: s.fled && SES.anim.until < t }); } }
    else if (run.mode === 'enc' && run.enc) { const E = ENC[run.enc.id], ks = E.ships || SCENE_SHIPS[E.scene] || []; ks.forEach((k, i) => ships.push({ id: 'v' + i, slot: HULLS[k].slot, size: HULLS[k].size, q: (i - (ks.length - 1) / 2) * 1.5, r: -2.5, facing: i % 2 ? 0 : 3 })); }
    SC.setShips(ships.concat(projs), me);
    SC.setHail(hailInfo(G));
    const contact = run.mode === 'combat' ? 'c' + run.jumps : run.mode === 'enc' && run.enc ? run.enc.id + run.jumps : run.mode === 'port' ? 'p' + run.jumps : '';
    if (contact !== lastContact) { if (contact && lastContact !== null) SC.cutaway(run.mode === 'combat' ? 3 : 3.5); lastContact = contact; } // glance out the window when something new shows up
    SC.S.alert = run.mode === 'combat' ? 1 : 0;
    A.intensity = run.mode === 'combat' ? 1 : 0;
    SC.setCrew(crewMap());
    const V = { run, G, t, humans: humans(), ships: SES.anim.ships, proj: SES.anim.proj || {}, animating: SES.anim.until > t, rolls: SES.rolls, rollLog: SES.rollLog, crew: crewMap() };
    drawScreens(V, SC.S, SES.local);
    if (SES.dirty !== lastHud && t - lastHud > 120 || t - lastHud > 1000) { lastHud = t; renderHUD(); }
    pushState();
  }
  SC.frame(t);
}

// ---------------- boot ----------------
export function startGameView() {
  SES.inGame = true; SES.lastSeq = -1; SES.anim = { ships: {}, proj: {}, until: 0, q: [] };
  SC.setStation(SES.local, true); showMenu(false); aiPlan(SES.G, humans()); SES.dirty++; unlock(); music(true);
}
export function newSoloRun() {
  if (!SES.G) SES.G = newGame();
  newRun(SES.G); autosave(SES.G); SES.rollLog = []; SES.rolls = {};
  startGameView();
}
export function setG(G) { SES.G = G; SES.dirty++; }

function boot() {
  SES.settings = loadSettings({ crunch: 360, dither: 1, reduceMotion: 0, sfx: 0.9, music: 0.45, relay: '', sound: 1 });
  A.sfx = SES.settings.sfx; A.music = SES.settings.music; A.on = !!SES.settings.sound;
  SES.profile = loadProfile() || { name: 'Crew', pid: uid(), pref: 'commander' }; saveProfile(SES.profile);
  SES.G = loadAuto() || newGame();
  const cv = document.getElementById('gl');
  SC.initScene(cv, SES.settings);
  SC.setStation('commander', true);
  addEventListener('resize', () => { SC.resize(); SES.dirty++; });
  cv.addEventListener('pointerdown', onDown, { passive: false });
  addEventListener('pointermove', onMove); addEventListener('pointermove', onHover); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
  ['touchend', 'click'].forEach(ev => document.addEventListener(ev, () => unlock(), { passive: true }));
  initUI();
  // the Dustbake game art, packed into the page by tools/build.mjs (tools/build-art.mjs) (window.__ART_PACK = { slot: base64 .glb }); the Art Lab's saved files still win
  if (window.__ART_TEX) { const url = {}; for (const h in window.__ART_TEX) { const bin = atob(window.__ART_TEX[h]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); url[`dwtex_${h}.jpg`] = URL.createObjectURL(new Blob([u], { type: 'image/jpeg' })); } SC.S.loader.manager.setURLModifier(u => url[u] || u); }
  (async () => { const pk = window.__ART_PACK; if (pk) for (const k of Object.keys(pk).sort((a, b) => (a.startsWith('el_') ? 0 : 1) - (b.startsWith('el_') ? 0 : 1))) try { const bin = atob(pk[k]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await SC.loadArt(k + '.glb', u.buffer); } catch (e) { console.warn('art pack', k, e); }
    const all = await artAll(); for (const k in all) try { await SC.loadArt(k, all[k]); } catch (e) { } })();
  requestAnimationFrame(loop);
}
boot();
