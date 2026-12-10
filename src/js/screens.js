// Console screens: each desk's scr_main (240x160) and scr_aux (128x96) are canvases drawn here.
// Each station shows crewmates' pending intents in its own language (ghost paths, power demand, fire ticks).
import { ROLES, ROLE_ABBR, ROLE_COLOR, ROLE_NAME, WEAPONS, COMP_NAME, HULLS, NODE_TYPES, GRADES, FACTION_KINDS } from './data.js';
import { hxy, pixToHex, hdist, clamp, DIRS } from './util.js';
import { power, effPower, demand, maxSteps, ventOf, heatPlanned, runningHot, posAt, inArc, stepTicks, playerPathFull, ARENA_R, finalFacing } from './combat.js';
import { encStage, lockOn, resoOn, anySignal, neighbors, glyphLang, deducePick, deduceClues } from './game.js';
import { drawGlyph, render, parse, LANGS, WORDS, MODES } from './puzzles.js';

const PH = { commander: '#ffc060', helm: '#60ffe0', engineer: '#ffa050', tactical: '#ff6a5a', comms: '#d0a0ff', science: '#90ff70' };
const BG = '#060a08';
function base(x, W, H, role) {
  x.fillStyle = BG; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,0.03)'; for (let y = 0; y < H; y += 3) x.fillRect(0, y, W, 1);
  x.textBaseline = 'top'; x.font = 'bold 9px monospace'; x.fillStyle = PH[role];
}
function txt(x, s, X, Y, c, size = 9, align = 'left') { x.font = `bold ${size}px monospace`; x.textAlign = align; if (c) x.fillStyle = c; x.fillText(s, X, Y); x.textAlign = 'left'; }
function hexPath(x, cx, cy, s) { x.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; x.lineTo(cx + s * Math.cos(a), cy + s * Math.sin(a)); } x.closePath(); }
function tri(x, cx, cy, ang, s, col, fill = true) { x.beginPath(); x.moveTo(cx + Math.cos(ang) * s, cy + Math.sin(ang) * s); x.lineTo(cx + Math.cos(ang + 2.5) * s * 0.8, cy + Math.sin(ang + 2.5) * s * 0.8); x.lineTo(cx + Math.cos(ang - 2.5) * s * 0.8, cy + Math.sin(ang - 2.5) * s * 0.8); x.closePath(); if (fill) { x.fillStyle = col; x.fill(); } else { x.strokeStyle = col; x.stroke(); } }
const fAng = f => { const p = hxy(DIRS[f][0], DIRS[f][1]); return Math.atan2(p.y, p.x); };

// Hex arena projection, centred on our ship
export const HEX = { s: 8.5, cx: 120, cy: 84 };
function hx(q, r, me) { const p = hxy(q, r), m = hxy(me.q, me.r); return { x: HEX.cx + (p.x - m.x) * HEX.s, y: HEX.cy + (p.y - m.y) * HEX.s }; }
export function screenToHex(px, py, me) { const m = hxy(me.q, me.r); const h = pixToHex((px - HEX.cx) / HEX.s + m.x, (py - HEX.cy) / HEX.s + m.y); return h; }

function drawArena(x, V, role) {
  const run = V.run, C = run.combat, P = run.plans, me = V.ships.p;
  // grid
  x.strokeStyle = 'rgba(120,255,200,0.12)'; x.lineWidth = 1;
  for (let q = -ARENA_R; q <= ARENA_R; q++) for (let r = Math.max(-ARENA_R, -q - ARENA_R); r <= Math.min(ARENA_R, -q + ARENA_R); r++) { const p = hx(q, r, me); if (p.x < -10 || p.x > 250 || p.y < -10 || p.y > 170) continue; hexPath(x, p.x, p.y, HEX.s * 0.98); x.stroke(); }
  const real = C.ships[0];
  // weapon arcs (tactical / helm see firing arcs)
  if (role === 'tactical' || role === 'helm') {
    const path = playerPathFull(run); const end = path.length ? { ...path[path.length - 1], facing: finalFacing(run) } : { q: real.q, r: real.r, facing: finalFacing(run) };
    run.ship.weapons.forEach((w, i) => { const sl = P.tactical.w[i]; if (!sl || !sl.armed) return; const W = WEAPONS[w]; const p = hx(end.q, end.r, me); const a = fAng(end.facing); x.fillStyle = 'rgba(255,90,70,0.08)'; x.beginPath(); x.moveTo(p.x, p.y); if (W.arc === 'turret') x.arc(p.x, p.y, W.rmax * HEX.s * 1.6, 0, Math.PI * 2); else if (W.arc === 'fore') x.arc(p.x, p.y, W.rmax * HEX.s * 1.6, a - Math.PI / 3, a + Math.PI / 3); else { x.arc(p.x, p.y, W.rmax * HEX.s * 1.6, a + Math.PI / 3, a + 2 * Math.PI / 3); x.moveTo(p.x, p.y); x.arc(p.x, p.y, W.rmax * HEX.s * 1.6, a - 2 * Math.PI / 3, a - Math.PI / 3); } x.fill(); });
  }
  // helm's planned path (ghost track with tick marks) - everyone sees it
  if (!V.animating) {
    const path = playerPathFull(run).slice(0, maxSteps(run)); const ticks = stepTicks(path.length);
    let prev = hx(real.q, real.r, me); x.strokeStyle = PH.helm; x.setLineDash([3, 2]); x.beginPath(); x.moveTo(prev.x, prev.y);
    for (const s of path) { const p = hx(s.q, s.r, me); x.lineTo(p.x, p.y); } x.stroke(); x.setLineDash([]);
    path.forEach((s, i) => { const p = hx(s.q, s.r, me); x.fillStyle = PH.helm; x.fillRect(p.x - 2, p.y - 2, 4, 4); txt(x, String(ticks[i]), p.x + 3, p.y - 10, PH.helm, 8); });
    // tactical fire ticks shown as red pips on the path
    P.tactical.w.forEach((sl, i) => { if (!sl || !sl.armed || !run.ship.weapons[i]) return; const p0 = posAt(real, path, sl.tick); const p = hx(p0.q, p0.r, me); x.strokeStyle = PH.tactical; x.beginPath(); x.arc(p.x, p.y, 5 + i, 0, Math.PI * 2); x.stroke(); });
    if (P.helm.dest) { const d = hx(P.helm.dest.q, P.helm.dest.r, me); x.strokeStyle = 'rgba(96,255,224,0.6)'; hexPath(x, d.x, d.y, HEX.s * 0.8); x.stroke(); }
  }
  // enemies
  for (const e of C.ships) {
    if (e.side !== 'e') continue; const a = V.ships[e.id] || e; if (e.dead || e.fled) { if (e.dead) { const p = hx(a.q, a.r, me); txt(x, 'x', p.x - 3, p.y - 5, '#666'); } continue; }
    const p = hx(a.q, a.r, me);
    if (e.scanned && e.plan && !V.animating) { x.strokeStyle = 'rgba(255,80,80,0.5)'; x.setLineDash([2, 3]); x.beginPath(); x.moveTo(p.x, p.y); for (const s of e.plan.path) { const q = hx(s.q, s.r, me); x.lineTo(q.x, q.y); } x.stroke(); x.setLineDash([]); }
    const sel = P.tactical.target === e.id;
    tri(x, p.x, p.y, fAng(a.facing), 6 + (HULLS[e.hk].size > 2 ? 2 : 0), e.fleeing ? '#a08060' : '#ff5040');
    if (sel) { x.strokeStyle = '#fff'; x.strokeRect(p.x - 8, p.y - 8, 16, 16); }
    if (role === 'science' && P.science.target === e.id) { x.strokeStyle = PH.science; x.beginPath(); x.arc(p.x, p.y, 10, 0, 6.3); x.stroke(); }
    x.fillStyle = '#300'; x.fillRect(p.x - 7, p.y + 8, 14, 2); x.fillStyle = '#f54'; x.fillRect(p.x - 7, p.y + 8, 14 * Math.max(0, e.hp) / e.hpMax, 2);
    if (e.heat) { x.fillStyle = e.heat >= e.cap * 0.7 ? '#fa4' : '#a86'; x.fillRect(p.x - 7, p.y + 11, 14 * Math.min(1, e.heat / e.cap), 1); }
  }
  // kinetic rounds in flight: body, track to the aim hex, and the aim hex itself (move off it to dodge)
  for (const pr of (V.animating ? Object.values(V.proj || {}) : C.proj || [])) {
    if (pr.done) continue; const a = pr; const b = hx(a.q, a.r, me), aim = hx(pr.aim.q, pr.aim.r, me), hostile = pr.side !== 'p';
    const col = hostile ? '#ff6a3a' : '#ffd060';
    x.strokeStyle = hostile ? 'rgba(255,100,60,0.55)' : 'rgba(255,210,96,0.4)'; x.setLineDash([1, 2]); x.beginPath(); x.moveTo(b.x, b.y); x.lineTo(aim.x, aim.y); x.stroke(); x.setLineDash([]);
    if (hostile) { const pulse = 0.5 + 0.5 * Math.sin(V.t / 120); x.strokeStyle = `rgba(255,80,40,${0.4 + pulse * 0.5})`; hexPath(x, aim.x, aim.y, HEX.s * 0.85); x.stroke(); x.beginPath(); x.moveTo(aim.x - 3, aim.y - 3); x.lineTo(aim.x + 3, aim.y + 3); x.moveTo(aim.x + 3, aim.y - 3); x.lineTo(aim.x - 3, aim.y + 3); x.stroke(); }
    x.fillStyle = col; x.save(); x.translate(b.x, b.y); x.rotate(Math.PI / 4); x.fillRect(-2, -2, 4, 4); x.restore();
    if (pr.homing) txt(x, String(pr.ttl), b.x + 3, b.y - 9, col, 8);
  }
  // us
  const mp = hx(me.q, me.r, me); tri(x, mp.x, mp.y, fAng(me.facing) + (me.turn || 0), 7, '#ffe080');
}

function drawChart(x, V, W, H, role, small) {
  const run = V.run, M = run.map, P = run.plans;
  const X = n => 6 + n.x / 100 * (W - 12), Y = n => (small ? 4 : 14) + n.y / 100 * (H - (small ? 8 : 24));
  x.lineWidth = 1;
  for (const [a, b] of M.edges) { const A = M.nodes[a], B = M.nodes[b]; if (!A.seen && !B.seen) continue; x.strokeStyle = (a === M.cur || b === M.cur) ? 'rgba(255,200,100,0.6)' : 'rgba(255,255,255,0.15)'; x.beginPath(); x.moveTo(X(A), Y(A)); x.lineTo(X(B), Y(B)); x.stroke(); }
  for (const n of M.nodes) {
    const cur = n.id === M.cur, plot = M.plot === n.id, adj = neighbors(run, M.cur).includes(n.id);
    const col = !n.seen ? '#445' : n.visited ? '#887' : run.factions[n.f].color;
    x.fillStyle = col; x.fillRect(X(n) - 3, Y(n) - 3, 6, 6);
    if (n.seen && !small) txt(x, NODE_TYPES[n.type].icon, X(n) + 4, Y(n) - 9, col, 8);
    if (cur) { x.strokeStyle = '#ffe080'; x.strokeRect(X(n) - 5, Y(n) - 5, 10, 10); }
    if (plot) { x.strokeStyle = PH.helm; x.beginPath(); x.arc(X(n), Y(n), 7 + Math.sin(V.t / 150) * 1.5, 0, 6.3); x.stroke(); }
    if (adj && !small) { x.strokeStyle = 'rgba(96,255,224,0.35)'; x.strokeRect(X(n) - 6, Y(n) - 6, 12, 12); }
    if (run.contracts.some(k => !k.done && k.dest === n.id)) { x.fillStyle = '#ffd040'; x.fillRect(X(n) + 3, Y(n) + 2, 3, 3); }
  }
  if (!small) { txt(x, `SECTOR ${run.depth + 1}  FUEL ${run.ship.fuel}  JUMP ${run.jumps}`, 4, 2, PH[role], 8); }
  return { X, Y };
}
export function chartHit(V, px, py, W = 240, H = 160) {
  const run = V.run, M = run.map; const X = n => 6 + n.x / 100 * (W - 12), Y = n => 14 + n.y / 100 * (H - 24);
  let best = null, bd = 14; for (const n of M.nodes) { const d = Math.hypot(X(n) - px, Y(n) - py); if (d < bd) { bd = d; best = n; } } return best;
}

function drawSchematic(x, V, W, H) {
  const s = V.run.ship, P = V.run.plans;
  const pos = { bridge: [120, 22], sensors: [70, 36], weapons: [170, 36], radiators: [120, 52], life: [70, 70], cargo: [170, 70], reactor: [120, 88], engines: [120, 118] };
  x.strokeStyle = 'rgba(255,160,80,0.4)'; x.strokeRect(50, 12, 140, 122);
  for (const k in pos) {
    const [X, Y] = pos[k], hp = s.comps[k]; const col = hp >= 2 ? '#7ed060' : hp === 1 ? '#ffb040' : '#ff4030';
    x.fillStyle = col; x.fillRect(X - 22, Y - 6, 44, 12); txt(x, COMP_NAME[k].slice(0, 7).toUpperCase(), X, Y - 4, '#000', 8, 'center');
    if (P.engineer.repair === k) { x.strokeStyle = '#fff'; x.strokeRect(X - 24, Y - 8, 48, 16); }
  }
  return pos;
}
export function schematicHit(px, py) { const pos = { bridge: [120, 22], sensors: [70, 36], weapons: [170, 36], radiators: [120, 52], life: [70, 70], cargo: [170, 70], reactor: [120, 88], engines: [120, 118] }; for (const k in pos) if (Math.abs(px - pos[k][0]) < 26 && Math.abs(py - pos[k][1]) < 10) return k; return null; }

function wave(x, f, amp, col, phase, y0, W, noise = 0) { x.strokeStyle = col; x.beginPath(); for (let i = 0; i < W; i += 2) { const y = y0 + Math.sin(i * (0.05 + f * 0.5) + phase) * amp + (noise ? (Math.random() - 0.5) * noise : 0); i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); }

function banner(x, V, role, W, H) {
  const R = V.rolls[role]; if (!R || V.t - R.at > 3200) return;
  const e = R.ev; const col = { PASS: '#7ed060', FAIL: '#ff5040', CRIT: '#ffd040', BUST: '#c080ff' }[e.res], icon = { PASS: '✓', FAIL: '✗', CRIT: '★', BUST: '☠' }[e.res];
  x.fillStyle = 'rgba(0,0,0,0.85)'; x.fillRect(0, H - 48, W, 48); x.strokeStyle = col; x.strokeRect(1, H - 47, W - 2, 46);
  txt(x, (ROLE_NAME[e.st] + ' · ' + e.label).toUpperCase().slice(0, 38), 4, H - 44, PH[role], 8);
  const mods = e.parts.filter(p => p[1]).map(p => (p[1] > 0 ? '+' : '') + p[1]).join(' ');
  txt(x, `d20 ${e.d} ${mods} = ${e.tot} vs ${e.dc > 30 ? '--' : e.dc}`.slice(0, 40), 4, H - 33, '#ddd', 8);
  txt(x, `${icon} ${e.res}`, W / 2, H - 22, col, 16, 'center');
}

// ---------------- per-station main screens ----------------
function mainScreen(x, V, role) {
  const run = V.run, W = 240, H = 160, P = run.plans, mode = run.mode;
  base(x, W, H, role);
  if (!run) return;
  if (mode === 'over') { txt(x, 'SIGNAL LOST', W / 2, 70, '#f54', 14, 'center'); return; }
  if (mode === 'combat' || (mode === 'combatEnd' && run.combat)) {
    if (role === 'helm' || role === 'tactical' || role === 'commander' || role === 'science') drawArena(x, V, role);
    if (role === 'helm') { txt(x, `THR ${P.helm.throttle}  STEPS ${maxSteps(run)}  ${P.helm.evasive ? 'EVASIVE' : ''}`, 3, 2, PH.helm, 8); txt(x, `JUMP ${P.helm.spool ? 'SPOOL ' + run.combat.spool + '/2' : 'COLD'}`, 3, 150, run.combat.spool >= 2 ? '#ffd040' : PH.helm, 8); txt(x, 'TAP A HEX TO PLOT', 237, 150, 'rgba(96,255,224,0.5)', 8, 'right'); }
    if (role === 'tactical') { const t = run.combat.ships.find(e => e.id === P.tactical.target); txt(x, t ? `TGT ${t.name.toUpperCase()}${P.tactical.comp ? ' > ' + COMP_NAME[P.tactical.comp].toUpperCase() : ''}` : 'TAP AN ENEMY TO TARGET', 3, 2, PH.tactical, 8); txt(x, `VANES ${['FORE', 'STBD', 'AFT', 'PORT'][P.tactical.face]}  HEAT ${run.ship.heat}/${run.ship.heatCap}`, 3, 150, runningHot(run.ship) ? '#ff5040' : PH.tactical, 8); }
    if (role === 'science') { txt(x, P.science.scan ? 'SCAN QUEUED' : 'TAP A CONTACT, PRESS SCAN', 3, 2, PH.science, 8); }
    if (role === 'commander') { readyBoard(x, V, 3, 2); }
    if (role === 'engineer') { drawSchematic(x, V, W, H); txt(x, 'TAP A SYSTEM TO REPAIR', 3, 2, PH.engineer, 8); powerBars(x, V, 196, 16); heatBar(x, V, 4, 16); }
    if (role === 'comms') { const j = P.comms.jam; wave(x, 0.4, 20, PH.comms, V.t / 200, 60, W, j ? 30 : 4); txt(x, j ? 'JAMMING' : 'LISTENING', 3, 2, PH.comms, 8); const foes = run.combat.ships.filter(e => e.side === 'e' && !e.dead && !e.fled); foes.forEach((f, i) => txt(x, `${f.name.toUpperCase()} ${Math.round(f.hp / f.hpMax * 100)}%${f.heat >= f.cap * 0.7 ? ' HOT' : ''}${f.fleeing ? ' RUNNING' : ''}`, 3, 104 + i * 10, '#ccc', 8)); txt(x, 'HAIL = DEMAND SURRENDER', 3, 150, PH.comms, 8); }
  } else if (mode === 'mine' && run.mine) {
    const M = run.mine;
    if (role === 'science') { txt(x, 'DENSITY', 3, 2, PH.science, 8); for (let i = 0; i < W; i += 3) { const d = Math.exp(-Math.pow((i / W - M.pocket) * 6, 2)); x.fillStyle = `rgba(140,255,120,${0.15 + d * 0.8})`; x.fillRect(i, 140 - d * 100, 2, d * 100); } x.fillStyle = '#fff'; x.fillRect(P.science.sweep * W, 20, 2, 125); txt(x, 'SWEEP KNOB: FIND THE PEAK', 3, 150, PH.science, 8); }
    else if (role === 'engineer') { heatBar(x, V, 4, 16); txt(x, 'COIL HEAT', 40, 20, PH.engineer, 10); x.fillStyle = '#222'; x.fillRect(40, 36, 190, 18); x.fillStyle = M.coil >= 10 ? '#f42' : M.coil >= 7 ? '#fa4' : '#7d6'; x.fillRect(40, 36, 19 * Math.min(10, M.coil), 18); txt(x, `${M.coil}/10`, 140, 40, '#000', 10, 'center'); txt(x, 'WEAPONS BUS FEEDS THE COIL', 40, 64, PH.engineer, 8); txt(x, 'PURGE VENTS IT', 40, 76, PH.engineer, 8); powerBars(x, V, 196, 90); }
    else if (role === 'helm') { txt(x, 'HOLD POSITION: THROTTLE 1', W / 2, 30, PH.helm, 10, 'center'); const ok = P.helm.throttle === 1; txt(x, ok ? 'HOLDING' : 'DRIFTING', W / 2, 60, ok ? '#7ed060' : '#ff5040', 18, 'center'); txt(x, 'SPOOL + JUMP = LEAVE', W / 2, 120, PH.helm, 8, 'center'); }
    else { txt(x, 'MINING', W / 2, 20, PH[role], 14, 'center'); txt(x, `TURN ${M.turn}  CANISTERS ${M.got}`, W / 2, 50, '#ccc', 10, 'center'); txt(x, `HOLD ${run.ship.cargo.length}/${run.ship.cargoCap}`, W / 2, 66, '#ccc', 10, 'center'); if (role === 'commander') readyBoard(x, V, 3, 100); }
  } else if (mode === 'enc' && run.enc) {
    const st = encStage(run);
    if (role === 'comms' && st && st.glyph && run.enc.gl) glyphPad(x, V, st);
    else if (role === 'science' && st && st.deduce && run.enc.pz) bench(x, V, st);
    else if (role === 'comms') { const S = anySignal(run); const c = P.comms; txt(x, S ? (lockOn(run) ? 'LOCKED' : 'SEARCHING') : 'NO SIGNAL', 3, 2, S && lockOn(run) ? '#7ed060' : PH.comms, 9); txt(x, `BAND ${'ABCD'[c.band]}  ${(c.freq * 100).toFixed(1)}`, 237, 2, PH.comms, 9, 'right'); if (S) { wave(x, S.f, 22, 'rgba(255,255,255,0.35)', V.t / 300, 70, W); wave(x, c.freq, 22, c.band === S.b ? PH.comms : 'rgba(208,160,255,0.4)', V.t / 300, 70, W, c.band === S.b ? 0 : 14); txt(x, c.band === S.b ? 'BAND OK: TUNE THE FREQ KNOB' : 'WRONG BAND: TURN THE BAND SWITCH', 3, 150, PH.comms, 8); } else wave(x, 0.1, 3, PH.comms, V.t / 300, 70, W, 6); }
    else if (role === 'science') { txt(x, run.enc.scanned ? 'SCAN COMPLETE' : st && st.scan ? 'UNREAD CONTACT: PRESS SCAN' : 'NOTHING TO SCAN', 3, 2, PH.science, 8); sweepScope(x, V, st); }
    else if (role === 'engineer') { drawSchematic(x, V, W, H); heatBar(x, V, 4, 16); if (st && st.reso) { const r = P.engineer.reactor / 10; txt(x, resoOn(run) ? 'RESONANCE' : `PULSE ${Math.round(r * 100)} / ${Math.round(st.reso.r * 100)}`, 3, 2, resoOn(run) ? '#7ed060' : PH.engineer, 9); } else txt(x, 'SHIP STATUS', 3, 2, PH.engineer, 8); }
    else if (role === 'commander') { readyBoard(x, V, 3, 2); const ch = P.commander.choice; txt(x, ch != null && st ? 'ORDER: ' + st.opts[ch].t.slice(0, 30).toUpperCase() : 'NO ORDER CHOSEN', 3, 60, '#fff', 8); txt(x, 'PULL EXECUTE TO COMMIT', 3, 150, PH.commander, 8); }
    else if (role === 'helm') drawChart(x, V, W, H, role);
    else { txt(x, ROLE_NAME[role].toUpperCase() + ' STANDING BY', W / 2, 70, PH[role], 10, 'center'); }
  } else { // map / port
    if (role === 'helm' || role === 'commander') { drawChart(x, V, W, H, role); if (mode === 'map') txt(x, role === 'helm' ? 'TAP A LIT SYSTEM TO PLOT' : (run.map.plot != null ? 'PULL EXECUTE TO JUMP' : 'WAITING ON HELM'), 3, 150, PH[role], 8); }
    else if (role === 'engineer') { drawSchematic(x, V, W, H); heatBar(x, V, 4, 16); txt(x, `HULL ${run.ship.hull}/${run.ship.hullMax}`, 3, 2, PH.engineer, 9); }
    else if (role === 'science') { txt(x, 'CARGO STABILITY', 3, 2, PH.science, 9); run.ship.cargo.slice(0, 12).forEach((c, i) => { const y = 16 + i * 11; txt(x, (GRADES[c.g].name + (c.k ? ' (contract)' : '')).toUpperCase().slice(0, 26), 3, y, '#ccc', 8); x.fillStyle = '#222'; x.fillRect(170, y, 66, 7); x.fillStyle = c.stab > 60 ? '#7ed060' : c.stab > 30 ? '#ffb040' : '#ff4030'; x.fillRect(170, y, 66 * clamp(c.stab, 0, 100) / 100, 7); }); if (!run.ship.cargo.length) txt(x, 'HOLD EMPTY', W / 2, 70, '#888', 10, 'center'); }
    else if (role === 'tactical') { txt(x, 'WEAPONS', 3, 2, PH.tactical, 9); run.ship.weapons.forEach((w, i) => { const W2 = WEAPONS[w]; txt(x, `${i + 1} ${W2.name.toUpperCase()}`, 3, 18 + i * 22, '#ddd', 9); txt(x, `${W2.arc.toUpperCase()} R${W2.rmin}-${W2.rmax} DMG ${W2.dmg}x${W2.shots} PWR ${W2.pow}`, 12, 29 + i * 22, '#999', 8); }); }
    else if (role === 'comms') { txt(x, 'CHATTER', 3, 2, PH.comms, 9); wave(x, 0.2, 6, PH.comms, V.t / 300, 140, W, 4); run.factions.filter(f => !FACTION_KINDS[f.kind].alien || f.att !== 0).slice(0, 8).forEach((f, i) => { txt(x, f.name.toUpperCase().slice(0, 28), 3, 16 + i * 14, f.color, 8); x.fillStyle = '#222'; x.fillRect(180, 17 + i * 14, 56, 6); x.fillStyle = f.att >= 0 ? '#7ed060' : '#ff5040'; const w = Math.abs(f.att) / 100 * 28; x.fillRect(f.att >= 0 ? 208 : 208 - w, 17 + i * 14, w, 6); }); }
  }
  banner(x, V, role, W, H);
}
// ---- Comms glyph pad: overheard phrases, the 12-glyph pad (knob cursor), the reply being composed ----
export const PAD = { x: 4, y: 86, w: 39, h: 22, ry: 134 };
function glyphPad(x, V, st) {
  const run = V.run, L = glyphLang(run), gl = run.enc.gl, P = run.plans.comms, known = w => L.known.includes(w);
  const inv = {}; for (const w in L.map) inv[L.map[w]] = w;
  txt(x, 'GLYPH PAD · ' + (LANGS[gl.lang] || '').toUpperCase(), 3, 2, PH.comms, 8);
  gl.clues.slice(0, 5).forEach((c, i) => { const y = 14 + i * 14; render(L, c).forEach((g, j) => drawGlyph(x, g, 4 + j * 14, y, 10, '#e8d8ff')); txt(x, '= ' + c.join(' ').toUpperCase(), 48, y + 1, 'rgba(208,160,255,0.75)', 8); });
  const cur = Math.min(11, Math.floor(P.freq * 12));
  for (let i = 0; i < 12; i++) {
    const cx = PAD.x + (i % 6) * PAD.w, cy = PAD.y + Math.floor(i / 6) * PAD.h;
    x.strokeStyle = i === cur ? '#fff' : 'rgba(208,160,255,0.3)'; x.lineWidth = 1; x.strokeRect(cx + 0.5, cy + 0.5, PAD.w - 3, PAD.h - 3);
    if (i === cur) { x.fillStyle = 'rgba(208,160,255,0.18)'; x.fillRect(cx + 1, cy + 1, PAD.w - 4, PAD.h - 4); }
    drawGlyph(x, i, cx + 4, cy + 4, 12, i === cur ? '#fff' : PH.comms);
    if (known(inv[i])) txt(x, inv[i].toUpperCase(), cx + 19, cy + 7, '#7ed060', 7);
  }
  const r = P.reply || [];
  txt(x, 'SAY', 3, PAD.ry + 5, PH.comms, 8);
  for (let i = 0; i < 3; i++) { const sx = 24 + i * 22; x.strokeStyle = 'rgba(208,160,255,0.6)'; x.strokeRect(sx + 0.5, PAD.ry + 0.5, 19, 19); if (r[i] != null) drawGlyph(x, r[i], sx + 3, PAD.ry + 3, 13, '#fff'); }
  const t = parse(L, r), all = r.length === 3 && r.every(g => known(inv[g]));
  txt(x, r.length < 3 ? 'KNOB PICKS · RESPOND ADDS · HAIL BACK' : all ? (t ? t.join(' ').toUpperCase() : 'NONSENSE ORDER') : 'MEANING UNKNOWN', 94, PAD.ry + 6, r.length < 3 ? 'rgba(208,160,255,0.6)' : all ? '#7ed060' : '#ffb040', 7);
}
export function padHit(px, py) {
  if (py >= PAD.ry - 2) return { back: 1 };
  if (py >= PAD.y && py < PAD.y + 2 * PAD.h && px >= PAD.x && px < PAD.x + 6 * PAD.w) return { g: Math.floor((px - PAD.x) / PAD.w) + 6 * Math.floor((py - PAD.y) / PAD.h) };
  return null;
}
// ---- Science analysis bench: candidates x sensor modes; each scan logs the column of the selected mode ----
export const BENCH = { x0: 118, cw: 30, y0: 28, rh: 20 };
function bench(x, V, st) {
  const run = V.run, pz = run.enc.pz, P = run.plans.science, items = st.deduce.items || [], pick = deducePick(run);
  txt(x, 'ANALYSIS BENCH', 3, 2, PH.science, 8); txt(x, `MODE ${MODES[P.mode]} · SCAN LOGS IT`, 237, 2, PH.science, 8, 'right');
  MODES.forEach((m, j) => { const cx = BENCH.x0 + j * BENCH.cw; if (j === P.mode) { x.fillStyle = 'rgba(140,255,120,0.15)'; x.fillRect(cx - 2, 13, BENCH.cw - 2, BENCH.y0 + items.length * BENCH.rh - 13); } txt(x, m, cx + 12, 15, pz.seen[j] ? PH.science : '#557', 8, 'center'); });
  items.forEach((it, i) => {
    const y = BENCH.y0 + i * BENCH.rh;
    if (i === pick) { x.strokeStyle = '#fff'; x.strokeRect(1.5, y - 2.5, 236, BENCH.rh - 2); }
    txt(x, it.toUpperCase().slice(0, 20), 4, y + 3, i === pick ? '#fff' : '#bbb', 8);
    MODES.forEach((m, j) => { const cx = BENCH.x0 + j * BENCH.cw; const v = pz.grid[i][j]; txt(x, pz.seen[j] ? (v ? 'HI' : 'lo') : '··', cx + 12, y + 3, pz.seen[j] ? (v ? '#ffd060' : '#6a8aa0') : '#445', 9, 'center'); });
  });
  deduceClues(V.G).forEach((c, i) => txt(x, '> ' + c.toUpperCase().slice(0, 46), 3, 116 + i * 11, '#d8ffd0', 7));
  txt(x, 'SWEEP KNOB SELECTS · MODE SWITCH + SCAN', 3, 150, PH.science, 7);
}
export function benchHit(px, py, n) {
  if (py < BENCH.y0 - 4 && px >= BENCH.x0 - 2) return { mode: Math.max(0, Math.min(3, Math.floor((px - BENCH.x0 + 2) / BENCH.cw))) };
  const r = Math.floor((py - BENCH.y0 + 3) / BENCH.rh); if (r >= 0 && r < n) return { row: r };
  return null;
}
function sweepScope(x, V, st) {
  const P = V.run.plans, cx = 120, cy = 88, R = 60;
  x.strokeStyle = 'rgba(140,255,120,0.3)'; for (let r = 20; r <= R; r += 20) { x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.stroke(); }
  const a = V.t / 600; x.strokeStyle = PH.science; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.stroke();
  const w = 0.2 + P.science.sweep * 1.6; x.fillStyle = 'rgba(140,255,120,0.12)'; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, a - w, a); x.fill();
  if (st && st.reso) { const ok = Math.abs(P.science.sweep - st.reso.s) < 0.06; txt(x, ok ? 'SWEEP MATCHED' : `SWEEP ${Math.round(P.science.sweep * 100)} / ${Math.round(st.reso.s * 100)}`, 3, 150, ok ? '#7ed060' : PH.science, 8); }
  txt(x, ['EM', 'GRAV', 'BIO', 'CHEM'][P.science.mode], 237, 150, PH.science, 8, 'right');
}
function readyBoard(x, V, X, Y) {
  ROLES.forEach((r, i) => { const rd = V.run.ready[r], hu = V.humans.has(r); x.fillStyle = rd ? '#7ed060' : hu ? '#ffb040' : '#556'; x.fillRect(X + i * 39, Y + 10, 36, 14); txt(x, ROLE_ABBR[r], X + i * 39 + 18, Y + 13, '#000', 8, 'center'); });
  txt(x, 'READY BOARD', X, Y, PH.commander, 8);
}
function powerBars(x, V, X, Y) { const p = V.run.plans.engineer.power, d = demand(V.run); ['eng', 'wep', 'rad', 'sen', 'life'].forEach((k, i) => { const y = Y + i * 12; txt(x, k.toUpperCase(), X - 26, y, '#ccc', 8); for (let j = 0; j < 4; j++) { x.fillStyle = j < p[k] ? '#ffa050' : j < d[k] ? '#ff3020' : '#333'; x.fillRect(X + j * 9, y, 7, 8); } }); }
function heatBar(x, V, X, Y) {
  const s = V.run.ship, cap = s.heatCap || 14, h = Math.min(s.heat, cap), k = 120 / cap, add = V.run.mode === 'combat' ? heatPlanned(V.run) : 0, vent = ventOf(V.run);
  x.fillStyle = '#222'; x.fillRect(X, Y, 10, 120);
  x.fillStyle = s.heat >= cap ? '#f42' : runningHot(s) ? '#fa4' : '#ea5'; x.fillRect(X, Y + 120 - h * k, 10, h * k);
  if (add) { x.fillStyle = 'rgba(255,80,40,0.45)'; const a = Math.min(add, cap - h); if (a > 0) x.fillRect(X, Y + 120 - (h + a) * k, 10, a * k); }
  x.fillStyle = '#f42'; x.fillRect(X - 2, Y + 120 - cap * 0.7 * k, 14, 1);
  txt(x, `${s.heat}/${cap}`, X, Y + 122, s.heat >= cap ? '#f42' : '#ccc', 8); txt(x, `-${vent}`, X + 14, Y + 110, '#7cf', 8);
}

function auxScreen(x, V, role) {
  const W = 128, H = 96, run = V.run; base(x, W, H, role);
  if (!run) return;
  const c = V.crew[role];
  txt(x, ROLE_ABBR[role] + ' ' + (c ? c.name.split(' ')[0].toUpperCase() : '--'), 2, 2, PH[role], 8);
  txt(x, V.humans.has(role) ? 'CREW' : 'AI', 126, 2, V.humans.has(role) ? '#ffd040' : '#889', 8, 'right');
  if (role === 'commander' && run.mode !== 'combat') { drawChart(x, V, W, H, role, true); return; }
  if (role === 'engineer') { const pw = power(run); txt(x, `OUT ${pw.out}/${pw.max} USE ${pw.used}`, 2, 14, pw.over ? '#ff4030' : PH.engineer, 8); }
  if (role === 'helm' && run.mode === 'combat') txt(x, `STEPS ${maxSteps(run)}`, 2, 14, PH.helm, 8);
  if (role === 'tactical' && run.mode === 'combat') { const s = run.ship; txt(x, `HEAT ${s.heat}/${s.heatCap} VENT ${ventOf(run)}${runningHot(s) ? ' HOT' : ''}`, 2, 14, runningHot(s) ? '#ff5040' : PH.tactical, 8); }
  // roll log
  const log = V.rollLog.filter(e => e.st === role).slice(-5);
  log.forEach((e, i) => { const col = { PASS: '#7ed060', FAIL: '#ff5040', CRIT: '#ffd040', BUST: '#c080ff' }[e.res]; txt(x, `${e.res} ${e.tot}/${e.dc > 30 ? '-' : e.dc} ${e.label}`.slice(0, 24), 2, 26 + i * 13, col, 8); });
  if (!log.length) txt(x, 'NO ROLLS YET', 2, 30, '#556', 8);
}

let last = 0;
export function drawScreens(V, S, local, force) {
  const now = V.t; const all = force || now - last > 250; if (all) last = now;
  for (const role of ROLES) {
    if (!all && role !== local) continue;
    const m = S.screens[role + '_main'], a = S.screens[role + '_aux'];
    if (m) { mainScreen(m.ctx, V, role); m.dirty = 1; }
    if (a && (all || role === local)) { auxScreen(a.ctx, V, role); a.dirty = 1; }
  }
}
