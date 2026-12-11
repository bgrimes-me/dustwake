// The control panel is the character sheet (Ben, 2026-12-11). Each station's panel is a 9x3 grid of mounting cells.
// Every control on it is an ELEMENT: the station's basic kit (base elements) plus one element per skill the
// crewmember has learned. Players place and rearrange elements; the layout lives on the crewmember in the save
// (c.skills = learned skill ids, c.panel = { elementId: [col, row] }; a learned skill missing from c.panel is
// stowed in the drawer and does nothing). Pure data and logic: no three.js here, so the sim can use it.
import { ROLES } from './data.js';
import { rnext, rpick } from './util.js';

export const GRID = { cols: 9, rows: 3, cell: 0.1 };
// centre of an element in panel coordinates (x across, + = operator's right; z down the slope, + = toward the operator)
export const cellCenter = (col, row, w, h) => ({ x: -GRID.cols * GRID.cell / 2 + (col + w / 2) * GRID.cell, z: -GRID.rows * GRID.cell / 2 + (row + h / 2) * GRID.cell });

// parts: [ctl name, type, dx, dz, opts] relative to the element centre. lamps: [name, dx, dz, r].
const RED = '#d84a2a', AMBER = '#e8b04a';
export const BASE = {
  commander: {
    exec: { name: 'Execute lever', w: 2, h: 2, at: [0, 1], parts: [['ctl_lever_execute', 'lever', 0, 0.035, { big: 1, len: 0.08, color: RED, range: 70 }], ['ctl_cover_execute', 'cover', 0, -0.05, { w: 0.13, d: 0.15, h: 0.165, range: 95 }]] },
    orders: { name: 'Orders dial', w: 2, h: 2, at: [2, 1], parts: [['ctl_rotary_orders', 'rotary', 0, 0, { steps: 6, big: 1 }]] },
    resolve: { name: 'Resolve switch', w: 1, h: 1, at: [4, 2], parts: [['ctl_toggle_resolve', 'toggle', 0, 0, { color: AMBER, guard: 1 }]] },
    board: { name: 'Ready board', w: 3, h: 1, at: [3, 0], parts: [], lamps: [1, 2, 3, 4, 5, 6].map(i => ['lmp_station_' + i, -0.1375 + (i - 1) * 0.055, 0]) },
  },
  helm: {
    throttle: { name: 'Throttle', w: 1, h: 2, at: [0, 1], parts: [['ctl_lever_throttle', 'lever', 0, 0.04, { steps: 5, big: 1, len: 0.15, color: '#5fd0c8' }]] },
    jump: { name: 'Jump button', w: 1, h: 2, at: [1, 1], parts: [['ctl_button_jump', 'button', 0, 0.03, { big: 1, color: AMBER }], ['ctl_cover_jump', 'cover', 0, -0.03, { w: 0.1, d: 0.115, h: 0.045 }]], lamps: [['lmp_jump', 0, -0.08]] },
    spool: { name: 'Jump spool', w: 1, h: 1, at: [2, 1], parts: [['ctl_toggle_jumpspool', 'toggle', 0, 0, { color: AMBER, guard: 1 }]] },
    evasive: { name: 'Evasive', w: 1, h: 1, at: [2, 2], parts: [['ctl_toggle_evasive', 'toggle', 0, 0, {}]] },
    rudder: { name: 'Rudder', w: 2, h: 2, at: [3, 1], parts: [['ctl_knob_rudder', 'knob', 0, 0, { steps: 5, big: 1, range: 180 }]] },
  },
  engineer: {
    reactor: { name: 'Reactor', w: 2, h: 2, at: [0, 1], parts: [['ctl_knob_reactor', 'knob', 0, 0, { big: 1, steps: 9, color: '#e07a3a' }]] },
    purge: { name: 'Coolant purge', w: 1, h: 1, at: [0, 0], parts: [['ctl_button_purge', 'button', 0, 0, { color: '#d02a20', big: 1 }]] },
  },
  tactical: { vanes: { name: 'Radiator vanes', w: 2, h: 2, at: [0, 1], parts: [['ctl_knob_vanes', 'knob', 0, 0, { steps: 4, big: 1, range: 270, rest0: 0, color: '#5fa8d8' }]] } },
  comms: {
    freq: { name: 'Frequency', w: 2, h: 2, at: [0, 1], parts: [['ctl_knob_freq', 'knob', 0, 0, { big: 1, range: 720, color: '#b88ae8', ticks: 9 }]] },
    band: { name: 'Band', w: 1, h: 2, at: [2, 1], parts: [['ctl_rotary_band', 'rotary', 0, 0.035, { steps: 4, range: 120 }]], lamps: [['lmp_signal', 0, -0.065]] },
    jam: { name: 'Jammer', w: 1, h: 1, at: [3, 1], parts: [['ctl_toggle_jam', 'toggle', 0, 0, { color: RED, guard: 1 }]] },
    hail: { name: 'Hail', w: 1, h: 1, at: [4, 2], parts: [['ctl_button_hail', 'button', 0, 0, { color: AMBER }]] },
    respond: { name: 'Respond', w: 1, h: 1, at: [5, 2], parts: [['ctl_button_respond', 'button', 0, 0, { color: '#7ed060' }]] },
    broadcast: { name: 'Broadcast', w: 1, h: 1, at: [6, 2], parts: [['ctl_button_broadcast', 'button', 0, 0, { color: '#5fa8d8' }]] },
  },
  science: {
    sweep: { name: 'Sweep', w: 2, h: 2, at: [0, 1], parts: [['ctl_knob_sweep', 'knob', 0, 0, { big: 1, range: 270, color: '#7ed060' }]] },
    mode: { name: 'Sensor mode', w: 1, h: 1, at: [2, 2], parts: [['ctl_rotary_mode', 'rotary', 0, 0, { steps: 4, range: 120 }]] },
    scan: { name: 'Scan', w: 1, h: 2, at: [3, 1], parts: [['ctl_button_scan', 'button', 0, 0.03, { big: 1, color: '#7ed060' }]], lamps: [['lmp_scan', 0, -0.065]] },
    probe: { name: 'Probe', w: 1, h: 1, at: [4, 2], parts: [['ctl_button_probe', 'button', 0, 0, { color: AMBER }]] },
  },
};
['engines', 'weapons', 'radiators', 'sensors', 'life'].forEach((k, i) => {
  BASE.engineer['bus_' + k] = { name: k[0].toUpperCase() + k.slice(1) + ' bus', w: 1, h: 3, at: [2 + i, 0], parts: [['ctl_slider_' + k, 'slider', 0, 0.11, { steps: 5 }], ['ctl_toggle_overload_' + (i + 1), 'toggle', 0, -0.095, { color: RED, guard: 1 }]], lamps: [['lmp_overload_' + (i + 1), 0, -0.14, 0.012]] };
});
for (let i = 1; i <= 4; i++) BASE.tactical['weapon_' + i] = { name: 'Weapon ' + i, w: 1, h: 2, at: [1 + i, 1], parts: [['ctl_rotary_tick_' + i, 'rotary', 0, 0.04, { steps: 4, range: 120 }], ['ctl_toggle_arm_' + i, 'toggle', 0, -0.055, { color: '#e0504a', guard: 1 }]], lamps: [['lmp_arm_' + i, 0.036, -0.085, 0.011]] };
for (const r of ROLES) BASE[r].ready = { name: 'Ready switch', w: 1, h: 2, at: [8, 1], parts: [['ctl_toggle_ready', 'toggle', 0, 0.03, { big: 1, color: '#7ed060' }]], lamps: [['lmp_ready', 0, -0.06, 0.018]] };

// ---- skills: 6 per role in 3 branches of 2. Tier 2 needs tier 1 of its branch. One skill per level gained. ----
// ctl: the element the skill adds. Active controls (button, toggle, lever, knob) feed run.plans[role].sk[id];
// instruments (gauge, screen) are passive and show a live reading. turn: a one-shot reset every turn.
// once: usable once per fight (lamp goes dark). mods: passive check bonuses by tag (like traits).
export const BRANCHES = {
  commander: ['Marshal', 'Dealer', 'Shepherd'], helm: ['Ace', 'Smuggler', 'Navigator'], engineer: ['Stoker', 'Tinker', 'Coolhand'],
  tactical: ['Gunslinger', 'Artillerist', 'Warden'], comms: ['Talker', 'Codebreaker', 'Spook'], science: ['Analyst', 'Medic', 'Prospector'],
};
const S = (role, b, tier, id, name, ctl, desc, o = {}) => ({ id, role, branch: b, tier, name, ctl, desc, w: 1, h: 1, ...o });
export const SKILLS = Object.fromEntries([
  S('commander', 0, 1, 'cmd_rally', 'Rally horn', 'button', 'Once per fight: every station gets +1 to its checks this turn.', { turn: 1, once: 1, color: AMBER }),
  S('commander', 0, 2, 'cmd_board', 'Battle board', 'screen', 'Orders give +3 instead of +2. Shows who has the order.', { w: 2 }),
  S('commander', 1, 1, 'cmd_ledger', 'Ledger gauge', 'gauge', '+2 to the Commander\'s talk, bluff and haggle. Reads the purse.', { mods: { talk: 2 } }),
  S('commander', 1, 2, 'cmd_poker', 'Poker-face switch', 'toggle', 'ON: the first failed talk check of each scene, any station, is rerolled for free.', { guard: 1, color: AMBER }),
  S('commander', 2, 1, 'cmd_bell', 'Mess bell', 'button', 'Out of a fight, once per jump: ring it and every crewmember sheds 2 stress.', { color: '#c8a050' }),
  S('commander', 2, 2, 'cmd_reserve', 'Resolve reserve', 'gauge', 'Resolve rerolls get +2, and won fights give 2 Resolve instead of 1.'),
  S('helm', 0, 1, 'hlm_burner', 'Afterburner', 'lever', 'Pull for one extra hex of movement this turn, beyond the throttle cap. Adds 2 heat.', { h: 2, turn: 1, color: '#e07a3a' }),
  S('helm', 0, 2, 'hlm_gyro', 'Attitude gyro', 'gauge', 'Evasive is harder to hit (+2 more) and no longer spoils our own aim.'),
  S('helm', 1, 1, 'hlm_dark', 'Dark running', 'toggle', 'ON in a fight: shots from more than 3 hexes out are -3 to hit us. We can\'t hail while dark.', { guard: 1, color: '#404858' }),
  S('helm', 1, 2, 'hlm_hotspool', 'Spool bypass', 'toggle', 'ON: the jump drive spools twice as fast, but adds 2 heat each turn it spools.', { guard: 1, color: RED }),
  S('helm', 2, 1, 'hlm_compass', 'Star compass', 'gauge', '+2 to flying and piloting checks. Reads the fuel.', { mods: { fly: 2 } }),
  S('helm', 2, 2, 'hlm_chart', 'Chart table', 'screen', 'Lean courses: every third jump burns no fuel.', { w: 2 }),
  S('engineer', 0, 1, 'eng_redline', 'Redline valve', 'knob', 'Open it a notch or two: the reactor can run 1 or 2 past its limit, for as much heat each turn.', { steps: 3, range: 180, color: RED }),
  S('engineer', 0, 2, 'eng_governor', 'Overload governor', 'gauge', 'Overloads burn systems out far less often (8% instead of 22%).'),
  S('engineer', 1, 1, 'eng_patch', 'Patch kit', 'button', 'Once per fight: slap 4 hull back on at the end of the turn, no parts needed.', { turn: 1, once: 1, color: '#7ed060' }),
  S('engineer', 1, 2, 'eng_jury', 'Jury-rig board', 'screen', '+2 to repairs and rigging; fixing a system with no parts is DC 12 instead of 15.', { w: 2, mods: { rig: 2 } }),
  S('engineer', 2, 1, 'eng_bleed', 'Bleed valve', 'lever', 'Pull to vent 3 more heat this turn, at the cost of one hex of movement.', { h: 2, turn: 1, color: '#5fa8d8' }),
  S('engineer', 2, 2, 'eng_sink', 'Heat-sink gauge', 'gauge', 'Radiators vent 1 more every turn, and coolant purges dump 11 instead of 8.'),
  S('tactical', 0, 1, 'tac_fan', 'Hammer fan', 'button', 'This turn weapon 1 fires twice: on its tick and the next one (second shot -2).', { turn: 1, color: RED }),
  S('tactical', 0, 2, 'tac_deadeye', 'Dead-eye sight', 'screen', 'Weapon fire crits on 19 or 20. Shows the target.'),
  S('tactical', 1, 1, 'tac_table', 'Range table', 'gauge', 'No penalty for long shots, and our flying rounds lead better (+1). Reads the range.'),
  S('tactical', 1, 2, 'tac_guide', 'Guidance switch', 'toggle', 'ON: our slugs that fly re-aim at their target once, like a torpedo.', { guard: 1, color: AMBER }),
  S('tactical', 2, 1, 'tac_flak', 'Flak screen', 'toggle', 'ON: any armed kinetic gun shoots down torpedoes within 2 hexes, on 7+ instead of 9+.', { guard: 1, color: '#c8b48a' }),
  S('tactical', 2, 2, 'tac_trim', 'Second vane set', 'knob', 'Points a second set of radiator vanes at another face. Energy hits there add half heat too.', { steps: 4, range: 270, rest0: 0, color: '#5fa8d8' }),
  S('comms', 0, 1, 'com_vu', 'Velvet VU meter', 'gauge', '+2 to talk, bluff and haggle. Reads how the locals feel about us.', { mods: { talk: 2 } }),
  S('comms', 0, 2, 'com_parley', 'Parley key', 'button', 'Once per fight: they hold fire for the first half of the turn and our hail gets +3.', { turn: 1, once: 1, color: '#7ed060' }),
  S('comms', 1, 1, 'com_cipher', 'Cipher screen', 'screen', '+3 with strange life, alien signals and glyph speech. Counts the words we know.', { mods: { xeno: 3 } }),
  S('comms', 1, 2, 'com_tap', 'Signal tap', 'toggle', 'ON in a fight: each turn Comms tries to read one unscanned contact\'s weak points and plan off its chatter.', { color: '#b88ae8' }),
  S('comms', 2, 1, 'com_spoof', 'Spoofer', 'toggle', 'ON: rounds they launch at range aim one hex off.', { guard: 1, color: RED }),
  S('comms', 2, 2, 'com_burst', 'Static burst', 'button', 'Once per fight: a howl of static, everything they fire this turn is -3 to hit.', { turn: 1, once: 1, color: '#e0504a' }),
  S('science', 0, 1, 'sci_scope', 'Long-range scope', 'gauge', '+2 to scans and spotting. Reads sensor power.', { mods: { scan: 2 } }),
  S('science', 0, 2, 'sci_paint', 'Target painter', 'toggle', 'ON: our hits on a scanned contact do +2 hull.', { color: '#7ed060' }),
  S('science', 1, 1, 'sci_triage', 'Sickbay switch', 'toggle', 'ON: injuries heal twice as fast between jumps, for 1 extra supply a jump.', { color: '#e8e0c8' }),
  S('science', 1, 2, 'sci_calm', 'Heart monitor', 'gauge', 'A quarter of the stress the crew would take never lands. Reads crew stress.'),
  S('science', 2, 1, 'sci_assay', 'Assay screen', 'screen', 'Frost-cage sells for 15% more: we know what we\'ve got. Shows the hold.', { w: 2 }),
  S('science', 2, 2, 'sci_tuner', 'Coil tuner', 'knob', 'While mining, turn it up: up to +30% yield, for up to 1 more coil heat a turn.', { color: '#7ed060' }),
].map(s => [s.id, s]));
export const SKILLS_OF = Object.fromEntries(ROLES.map(r => [r, Object.values(SKILLS).filter(s => s.role === r)]));

// ---- element lookup: base element or skill element, with its parts ----
export function element(role, id) {
  if (BASE[role] && BASE[role][id]) return { id, role, base: 1, ...BASE[role][id] };
  const s = SKILLS[id]; if (!s || s.role !== role) return null;
  const parts = [], lamps = [['lmp_sk_' + id, 0.034, -0.034, 0.01]], o = { color: s.color, guard: s.guard, steps: s.steps, range: s.range, rest0: s.rest0 };
  for (const k in o) if (o[k] == null) delete o[k];
  if (s.ctl === 'lever') { parts.push(['ctl_sk_' + id, 'lever', 0, 0.035, { len: 0.13, ...o }]); lamps[0] = ['lmp_sk_' + id, 0.03, -0.075, 0.01]; }
  else if (s.ctl === 'gauge' || s.ctl === 'screen') lamps.length = 0;
  else parts.push(['ctl_sk_' + id, s.ctl, 0, 0.006, o]);
  return { id, role, skill: 1, name: s.name, w: s.w, h: s.h, parts, lamps, inst: s.ctl === 'gauge' || s.ctl === 'screen' ? s.ctl : null };
}

// ---- crew sheet helpers ----
export function ensureSheet(c) { if (!c) return c; if (!Array.isArray(c.skills)) c.skills = []; if (c.panel && typeof c.panel !== 'object') c.panel = null; return c; }
export const picksLeft = c => Math.max(0, (c.level || 0) - (c.skills || []).length);
export function canLearn(c, id) {
  const s = SKILLS[id]; if (!s || s.role !== c.role || (c.skills || []).includes(id) || picksLeft(c) <= 0) return false;
  return s.tier === 1 || c.skills.some(k => SKILLS[k].branch === s.branch && SKILLS[k].tier === s.tier - 1);
}
// The layout actually used for a crewmember at their station: base elements always mounted (default spot if
// missing or invalid), skills mounted where placed. Returns { id: [col,row] } for every mounted element.
export function defaultPanel(role) { const p = {}; for (const id in BASE[role]) p[id] = BASE[role][id].at.slice(); return p; }
export function fits(role, layout, id, col, row, skip) {
  const e = element(role, id); if (!e) return false;
  if (col < 0 || row < 0 || col + e.w > GRID.cols || row + e.h > GRID.rows) return false;
  for (const k in layout) {
    if (k === id || k === skip) continue; const o = element(role, k); if (!o) continue; const [c2, r2] = layout[k];
    if (col < c2 + o.w && c2 < col + e.w && row < r2 + o.h && r2 < row + e.h) return false;
  }
  return true;
}
export function firstFit(role, layout, id) {
  for (let r = 0; r < GRID.rows; r++) for (let c = 0; c < GRID.cols; c++) if (fits(role, layout, id, c, r)) return [c, r];
  return null;
}
export function panelFor(c, role) {
  const out = {};
  if (!c || c.role !== role) return defaultPanel(role);
  ensureSheet(c);
  const src = c.panel || {};
  const ok = (id, at) => Array.isArray(at) && at.length === 2 && Number.isInteger(at[0]) && Number.isInteger(at[1]) && fits(role, out, id, at[0], at[1]);
  for (const id in BASE[role]) { const at = src[id]; if (ok(id, at)) out[id] = at.slice(); }
  for (const id in BASE[role]) if (!out[id]) { const d = BASE[role][id].at; out[id] = fits(role, out, id, d[0], d[1]) ? d.slice() : firstFit(role, out, id) || d.slice(); }
  for (const id of c.skills) { const at = src[id]; if (at && ok(id, at)) out[id] = at.slice(); }
  return out;
}
export const mounted = (c, id) => !!(c && c.panel && c.panel[id] && (c.skills || []).includes(id));
// Mount a newly learned skill at the first free spot (or leave it in the drawer when the panel is full)
export function mountNew(c, id) {
  const lay = panelFor(c, c.role), at = firstFit(c.role, lay, id);
  c.panel = lay; if (at) c.panel[id] = at; return !!at;
}
export function learn(c, id) { if (!canLearn(c, id)) return false; c.skills.push(id); mountNew(c, id); return true; }
// Validate a layout sent by a player: only known elements, inside the grid, no overlaps, base elements present
export function sanitizePanel(c, p) {
  if (!p || typeof p !== 'object') return null;
  const out = {}, role = c.role;
  for (const id of Object.keys(BASE[role]).concat(c.skills)) {
    const at = p[id]; if (!Array.isArray(at)) { if (BASE[role][id]) return null; continue; }
    const col = at[0] | 0, row = at[1] | 0; if (!fits(role, out, id, col, row)) return null; out[id] = [col, row];
  }
  return out;
}
// AI crew learn on their own: lean on a branch that fits their traits, otherwise random
const LEAN = { steady: 'tactical:0', silver: 'comms:0', grease: 'engineer:1', hawk: 'science:0', ace: 'helm:0', xeno: 'comms:1', calm: 'science:1', greedy: 'commander:1', hothead: 'tactical:0' };
export function aiLearn(c, rng) {
  ensureSheet(c); let n = 0;
  while (picksLeft(c) > 0) {
    const opts = SKILLS_OF[c.role].filter(s => canLearn(c, s.id)); if (!opts.length) break;
    const lean = c.traits.map(t => LEAN[t]).find(x => x && x.startsWith(c.role + ':'));
    const pref = lean ? opts.filter(s => s.branch === +lean.split(':')[1]) : [];
    const deep = opts.filter(s => s.tier === 2);
    const pick = pref.length ? pref[0] : deep.length && rnext(rng) < 0.5 ? rpick(rng, deep) : rpick(rng, opts);
    learn(c, pick.id); n++;
  }
  return n;
}
