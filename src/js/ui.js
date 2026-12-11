// DOM overlay: menus, HUD, encounter decision panel, port, chart, log, saves, settings, crew (multiplayer), Art Lab.
// Dense text lives here, crisp at screen resolution; the 3D scene stays crunchy behind it.
import { SES, dispatch, hop, humans, newSoloRun, startGameView, setG, BIND, execButton } from './main.js';
import * as SC from './scene.js';
import { ROLES, ROLE_NAME, ROLE_ABBR, ROLE_COLOR, TRAITS, SPECIES, WEAPONS, MODULES, GRADES, NODE_TYPES, CONTRACT_TYPES, COMP_NAME, HULLS, STAKES, FACTION_KINDS, ENDINGS, CHAINS } from './data.js';
import { encStage, optAvailable, ENC, encText, contractText, neighbors, jumpsTo, lockOn, resoOn, glyphLang, replyIntent, deducePick, deduceClues, portGivers, giverById, giverLine, giverMood, COMP_TEXT } from './game.js';
import { glyphSVG, parse, LANGS, MODES } from './puzzles.js';
import { crewAt, crewById, checkMods, attWord, LEVELS } from './rules.js';
import { exportSave, importSave, saveSettings, saveProfile, autosave, artPut, artDel } from './save.js';
import { NET, hostInvite, hostAccept, guestAnswer, supported, relayHost, relayJoin, roomCode, leave, peerCount } from './net.js';
import { sfx, unlock, A, setVolumes, music } from './audio.js';
import { esc, fmt, clamp } from './util.js';
import { openSheet, sheetClick } from './sheet.js';
import { picksLeft } from './skills.js';

export const UI = { overlay: null, tips: 1 };
const FRAMED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const $ = s => document.querySelector(s);
const CREDIT = '2026 Bryn Evans and Ben Grimes · btgprojects · btgprojects.dev · All rights reserved · Built with Claude by Anthropic';

// ---------------- helpers ----------------
export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200); }
const tickLines = [];
export function ticker(msg, res) { tickLines.push({ msg, res, at: performance.now() }); if (tickLines.length > 4) tickLines.shift(); drawTicker(); }
function drawTicker() { const el = $('#ticker'); const now = performance.now(); el.innerHTML = tickLines.filter(l => now - l.at < 6000).map(l => `<div class="tk ${l.res ? 'r-' + l.res : ''}">${esc(l.msg)}</div>`).join(''); }
setInterval(drawTicker, 1000);
export function flashExecuteWarn(list) { toast(`Not ready: ${list.map(r => ROLE_NAME[r]).join(', ')}. Pull again to execute anyway.`); }
function copy(text) { try { navigator.clipboard.writeText(text).then(() => toast('Copied.'), () => toast('Select the text and copy it.')); } catch (e) { toast('Select the text and copy it.'); } }

// ---------------- fullscreen ----------------
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function fullscreen() {
  const d = document.documentElement, req = d.requestFullscreen || d.webkitRequestFullscreen;
  if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  if (req && !isIOS()) { try { const p = req.call(d, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => fsHelp()); } catch (e) { fsHelp(); } return; }
  fsHelp();
}
function fsHelp() {
  openOverlay(`<h2>Play full screen</h2>${isIOS() ? `<p>iPhone Safari can't force full screen for web pages. To play without browser bars:</p><ol><li>Tap the <b>Share</b> button (the square with an arrow).</li><li>Choose <b>Add to Home Screen</b>.</li><li>Open Dustwake from your home screen icon.</li></ol><p>Turning the phone sideways also hides most of Safari's bars.</p>` : `<p>Your browser blocked full screen here. Try your browser menu's full screen option, or open the game in its own tab.</p>`}<div class="row"><button data-x="close">Got it</button></div>`);
}

// ---------------- overlay ----------------
export function openOverlay(html, cls = '') { const o = $('#overlay'); o.className = 'on ' + cls; o.innerHTML = `<div class="sheet">${html}</div>`; UI.overlay = cls || 'x'; }
export function closeOverlay() { $('#overlay').className = ''; $('#overlay').innerHTML = ''; UI.overlay = null; }

// ---------------- main menu ----------------
export function showMenu(on) {
  const m = $('#menu'); m.classList.toggle('on', !!on); $('#hud').classList.toggle('on', !on);
  if (!on) return;
  const run = SES.G && SES.G.run, cont = run && run.mode !== 'over';
  m.innerHTML = `<div class="title"><h1>DUSTWAKE</h1><div class="sub">a co-op bridge crew in the frost-cage rush</div></div>
  <div class="mbtns">
    ${cont ? `<button data-x="continue" class="big">Continue: the ${esc(run.shipName)}<small>Sector ${run.depth + 1}, jump ${run.jumps}</small></button>` : ''}
    <button data-x="newrun" class="${cont ? '' : 'big'}">New run${SES.G.roster.length ? '<small>with your surviving crew</small>' : ''}</button>
    <button data-x="host">Host a crew<small>friends join with a code</small></button>
    <button data-x="join">Join a crew</button>
    <button data-x="roster">Roster and memorial</button>
    <button data-x="saves">Save code (export / import)</button>
    <button data-x="settings">Settings</button>
    <button data-x="artlab">Art Lab</button>
    <button data-x="fs">Fullscreen</button>
  </div>
  <div class="credit">${CREDIT}</div><div class="ver">v${__VERSION__} · ${__BUILD__}</div>`;
}
function pauseMenu() {
  openOverlay(`<h2>Paused</h2><div class="mbtns">
  <button data-x="close">Resume</button><button data-x="sheet">Your panel (crew sheet)</button><button data-x="log">Ship's log</button><button data-x="crew">Crew and seats</button>
  <button data-x="host">Multiplayer</button><button data-x="saves">Save code</button><button data-x="settings">Settings</button>
  <button data-x="fs">Fullscreen</button><button data-x="help">How to play</button><button data-x="quit">Quit to menu</button></div><div class="credit">${CREDIT}</div>`);
}

// ---------------- HUD ----------------
let hudHash = '';
export function renderHUD() {
  const G = SES.G, run = G && G.run; if (!run || !SES.inGame) return;
  const s = run.ship, hs = humans();
  const bar = (v, m, c) => `<span class="bar"><i style="width:${clamp(v / m * 100, 0, 100)}%;background:${c}"></i></span>`;
  $('#top').innerHTML = `<button class="ico" data-x="pause" aria-label="Pause">☰</button>
    <div class="stat"><b>${esc(run.shipName)}</b><span>Sector ${run.depth + 1}</span></div>
    <div class="stat">Hull ${bar(s.hull, s.hullMax, s.hull < s.hullMax / 3 ? '#e0504a' : '#7ed060')}<span>${s.hull}/${s.hullMax}</span></div>
    <div class="stat" title="Heat replaces shields: energy hits and your own guns add it, radiators vent it each turn. Over the cap it burns hull and cracks cargo.">Heat ${bar(s.heat, s.heatCap || 14, s.heat >= (s.heatCap || 14) * 0.7 ? '#e0504a' : '#e8b04a')}<span>${s.heat}/${s.heatCap || 14}</span></div>
    <div class="chips"><span title="Scrip">$${fmt(s.scrip)}</span><span title="Fuel">⛽${s.fuel}</span><span title="Supplies">🍞${s.supplies}</span><span title="Parts">⚙${s.parts}</span><span title="Probes">◎${s.probes}</span><span title="Coolant canisters (Engineer's PURGE)">❄${s.coolant || 0}</span><span title="Cargo">▣${s.cargo.length}/${s.cargoCap}</span><span title="Resolve">★${s.resolve}</span></div>
    <button class="ico shb" data-x="sheet" aria-label="Crew sheet: your control panel" title="Your panel is your character sheet: skills and layout">◫${(() => { const c = crewAt(G, SES.local); return c && c.role === SES.local && picksLeft(c) ? '<i class="dot"></i>' : ''; })()}</button>
    <button class="ico${SC.S.lookOut ? ' on' : ''}" data-x="view" aria-label="Look out the window" title="Look out the window (V)">◉</button><button class="ico" data-x="log" aria-label="Ship's log">≡</button>`;
  $('#crew').innerHTML = ROLES.map(r => {
    const c = crewAt(G, r), me = r === SES.local, hum = hs.has(r), who = me ? 'YOU' : hum ? (SES.players[SES.seats[r]] || { name: 'crew' }).name : 'AI';
    const rd = run.ready[r];
    return `<button class="seat ${me ? 'me' : ''} ${rd ? 'rd' : ''}" data-hop="${r}" style="--c:${ROLE_COLOR[r]}"><b>${ROLE_ABBR[r]}</b><span>${c ? esc(c.name.split(' ')[0]) : '—'}${c && c.injured ? ' ✚' : ''}</span><em>${esc(who)}${rd ? ' ✓' : ''}</em></button>`;
  }).join('');
  $('#flow').innerHTML = flowHTML();
  $('#scopeback').classList.toggle('on', SC.S.scope);
  $('#panel').classList.toggle('scoped', SC.S.scope);
  renderPanel();
}
function hint() {
  const run = SES.G.run, r = SES.local, P = run.plans;
  const ready = run.ready[r];
  const tail = r === 'commander' ? 'Lift the cover and pull EXECUTE.' : ready ? 'Ready. Waiting on the crew.' : 'Flip READY when set.';
  const H = {
    combat: { commander: 'Point the Orders dial at a station for +2. Resolve switch rerolls a failed check.', helm: 'Tap your scope, tap a hex to plot. Throttle = steps. Rudder turns at the end. Get off any red-marked hex: a round is aimed there.', engineer: 'Split reactor power across the sliders. RAD power vents heat; energy guns and a hot reactor add it. PURGE dumps heat (uses coolant). Tap a system to repair.', tactical: 'Tap an enemy to target (again for a system). Arm weapons, set fire ticks. Energy guns heat us; kinetics fly and can be dodged. The vane knob takes energy hits on one face.', comms: 'Jammer throws off their aim. Hail when they\'re hurt to make them strike.', science: 'Tap a contact on your scope, then press SCAN to reveal weak points and their plans.' },
    map: { helm: 'Tap your scope, then tap a lit system to plot the next jump.', commander: run.map.plot != null ? 'Course plotted.' : 'Helm plots the course. You can plot from the chart too.', engineer: 'Between jumps the ship mostly runs itself.', tactical: 'Nothing to shoot at. Yet.', comms: 'Listen in on the chatter. Your scope shows who likes you.', science: 'Your scope shows the hold. Frost-cage cracks if it gets hot or shaken.' },
    mine: { science: 'Turn the sweep knob to the density peak.', engineer: 'Weapons power feeds the coil. Watch coil heat. Purge vents it.', helm: 'Hold throttle at 1. Spool + jump to leave.', commander: 'Stow the coil when the hold is full or the heat gets bad.', tactical: 'Keep watch for claim jumpers.', comms: 'Listen for claim jumpers.' },
  };
  const h = (H[run.mode] || {})[r] || '';
  return `${h} ${['combat', 'mine', 'map', 'enc'].includes(run.mode) ? tail : ''}`;
}
function readyBtn() { const r = SES.local, rd = SES.G.run.ready[r]; return r === 'commander' ? `<button class="rdy exec" data-x="exec" title="Same as lifting the cover and pulling the red lever">EXECUTE ▸</button>` : `<button class="rdy ${rd ? 'on' : ''}" data-ready="${rd ? 0 : 1}">${rd ? 'READY ✓' : 'READY'}</button>`; }

// ---------------- turn flow and next step ----------------
// One strip under the crew: the turn's phase, who we're waiting on, and the one thing to do next at this station.
const PH4 = ['PLAN', 'READY', 'EXECUTE', 'RESOLVE'];
function flowHTML() {
  const G = SES.G, run = G.run, r = SES.local, hs = humans(), now = performance.now();
  const anim = SES.anim && SES.anim.until > now, live = ['map', 'enc', 'combat', 'mine'].includes(run.mode) && !(run.enc && run.enc.done);
  const turn = run.mode === 'combat' ? run.combat.turn + 1 : run.mode === 'enc' && run.enc ? run.enc.turn + 1 : run.mode === 'mine' && run.mine ? run.mine.turn + 1 : 0;
  const waiting = [...hs].filter(x => x !== 'commander' && !run.ready[x]);
  const cmdHuman = hs.has('commander');
  let ph = anim ? 3 : !live ? -1 : waiting.length ? (run.ready[r] ? 1 : 0) : 2;
  const pills = live || anim ? PH4.map((p, i) => `<i class="${i === ph ? 'on' : i < ph ? 'done' : ''}">${p}</i>`).join('<b>›</b>') : '';
  const what = { map: 'Between jumps', enc: 'Encounter', combat: 'Combat', mine: 'Mining', port: 'Docked', combatEnd: 'After the fight', over: 'Run over' }[run.mode] || '';
  const wait = anim ? 'playing out' : !live ? '' : waiting.length ? 'waiting on ' + waiting.map(x => ROLE_ABBR[x]).join(' ') : cmdHuman ? (r === 'commander' ? 'crew is ready: your call' : 'ready: Commander executes') : 'executing';
  return `<div class="ph"><span class="md">${what}${turn ? ' · turn ' + turn : ''}</span>${pills}${wait ? `<span class="wt">${esc(wait)}</span>` : ''}</div><div class="nx">▸ ${esc(nextStep(run, r, anim))}</div>`;
}
function nextStep(run, r, anim) {
  const P = run.plans, hs = humans(), st = run.mode === 'enc' && encStage(run), ready = run.ready[r];
  const done = r === 'commander' ? 'Pull EXECUTE (the lever under the red cover, or the button below).' : ready ? 'You\'re ready. Waiting on the crew.' : 'Then flip READY.';
  if (anim) return 'Watch the turn play out. Rolls show on your screen.';
  switch (run.mode) {
    case 'map': {
      if (run.map.plot == null) return r === 'helm' ? 'Click your screen, then click a lit system next to ours to plot the jump.' : 'Helm plots the next jump. Or open the Star chart and pick one yourself.';
      const n = run.map.nodes[run.map.plot]; const k = run.contracts.find(c => !c.done && !c.failed && c.dest === n.id);
      return `Course set for the ${NODE_TYPES[n.type].name.toLowerCase()}${k ? ' (a job ends there)' : ''}. ${r === 'commander' ? 'Pull EXECUTE to jump.' : ready ? 'Waiting on the crew.' : 'Flip READY to jump.'}`;
    }
    case 'enc': {
      if (run.enc.done) return 'Press Continue.';
      if (st && st.glyph && r === 'comms') return 'Turn the knob to pick glyphs, RESPOND adds one, HAIL deletes. Match the phrase you mean, then back your option. ' + done;
      if (st && st.deduce && r === 'science') return 'Set a mode and SCAN to read the bench, turn the sweep to the suspect, then back your option. ' + done;
      const mine = st && st.opts.some((o, i) => o.st === r && !optAvailable(SES.G, o).hidden);
      if (r === 'commander') return 'Read the options. Crew back the ones they like; click one to choose it, then EXECUTE.';
      return (mine ? `Click an option marked ${ROLE_ABBR[r]} to back it.` : 'Nothing for your station here: back any option to vote.') + ' ' + done;
    }
    case 'combat': return (hint().split('. ')[0] + '. ') + done;
    case 'mine': return hint().split(' Flip')[0] + ' ' + (r === 'commander' ? 'EXECUTE runs the coil a turn; Stow coil ends it.' : done);
    case 'port': return 'Sell cargo, repair, take a job from Who\'s hiring, then Leave port.';
    case 'combatEnd': return 'Press Continue.';
    case 'over': return 'Start a new run: your surviving crew carries on.';
  }
  return '';
}
function jobsHTML() {
  const run = SES.G.run, ks = run.contracts.filter(k => !k.done && !k.failed); if (!ks.length) return '<p class="jobs none">No jobs. Dock at a trading post, rig or settlement to find work.</p>';
  return '<div class="jobs">' + ks.map(k => { const d = jumpsTo(run, run.map.cur, k.dest), left = k.deadline - run.jumps, late = left < d; return `<span class="${late ? 'bad' : left <= d + 1 ? 'warn' : ''}">◆ ${esc(CONTRACT_TYPES[k.type].label)} · ${d === Infinity ? 'no route' : d + ' jump' + (d === 1 ? '' : 's')} · ${left >= 0 ? left + ' left' : 'late'}</span>`; }).join('') + '</div>';
}

function renderPanel() {
  const G = SES.G, run = G.run, el = $('#panel');
  let html = '';
  if (run.mode === 'enc' && run.enc) html = encPanel();
  else if (run.mode === 'port' && run.port) html = portPanel();
  else if (run.mode === 'combatEnd') html = `<div class="card"><h3>${run.combatResult && run.combatResult.won ? 'The field is yours' : 'You broke away'}</h3><p>${run.combatResult && run.combatResult.won ? `Salvage: ${run.combatResult.loot} scrip, ${run.combatResult.parts} parts.` : 'Engines hot, guns cold. You made it out.'}</p><button data-act="continue" class="go">Continue</button></div>`;
  else if (run.mode === 'over') html = overPanel();
  else if (run.mode === 'mine' && run.mine) html = `<div class="card"><h3>Mining · turn ${run.mine.turn}</h3><p>${(run.mine.last || ['Coil warming up.']).map(esc).join('<br>')}</p><p class="hint">${esc(hint())}</p><div class="row">${readyBtn()}<button data-act="endMining">Stow coil</button></div></div>`;
  else if (run.mode === 'combat') html = `<div class="card slim"><div class="row tight">${readyBtn()}${foeList()}<button class="mini" data-x="tips">?</button></div>${UI.tips ? `<p class="hint">${esc(hint())}</p>` : ''}</div>`;
  else if (run.mode === 'map') html = `<div class="card slim"><div class="row tight">${readyBtn()}<button data-x="chart">Star chart</button>${run.map.plot != null ? `<span class="tag">Plotted: ${esc(NODE_TYPES[run.map.nodes[run.map.plot].type].name)}</span>` : '<span class="tag">No course plotted</span>'}<button class="mini" data-x="tips">?</button></div>${jobsHTML()}${UI.tips ? `<p class="hint">${esc(hint())}</p>` : ''}</div>`;
  if (run.ending) html = `<div class="card ending"><h3>${esc((ENDINGS[run.ending] || ['An ending'])[0])}</h3><p>${esc((ENDINGS[run.ending] || ['', ''])[1])}</p><p class="hint">The run goes on. Keep flying deeper, or rest on this.</p><button data-act="dismissEnding" class="go">Keep flying</button></div>`;
  if (UI.folded && html.includes('<h3>')) html = html.replace('class="card', 'class="card folded');
  html = html.replace(/<h3>([\s\S]*?)<\/h3>/, (m, t) => `<div class="hd"><h3>${t}</h3><button class="fold" data-x="fold" aria-label="Fold">${UI.folded ? '\u25b4' : '\u25be'}</button></div>`);
  const h = html + SES.local + SC.S.scope;
  if (h !== hudHash) { hudHash = h; el.innerHTML = html; }
  // portrait: shrink the 3D view so the desk sits above the card instead of under it
  const portrait = innerHeight > innerWidth * 1.05;
  const card = el.firstElementChild; const ph = portrait && card && !SC.S.scope ? Math.min(innerHeight * 0.42, card.getBoundingClientRect().height + 10) : 0;
  SC.setBottomInset(ph > 140 ? ph - 60 : 0);
}
function foeList() { const C = SES.G.run.combat; return C.ships.filter(e => e.side === 'e' && !e.dead && !e.fled).map(e => `<span class="tag foe">${esc(e.name)} ${e.hp}/${e.hpMax}${e.scanned ? ' ◉' : ''}${e.fleeing ? ' ↗' : ''}</span>`).join(''); }

function encPanel() {
  const G = SES.G, run = G.run, enc = run.enc, E = ENC[enc.id], st = encStage(run), P = run.plans;
  const recent = enc.text.slice(-4).map(t => `<p class="out">${esc(t)}</p>`).join('');
  if (enc.done) return `<div class="card enc"><h3>${esc(E.title)}</h3>${recent || '<p>Done.</p>'}<button data-act="continue" class="go">Continue</button></div>`;
  const opts = st.opts.map((o, i) => {
    const av = optAvailable(G, o); if (av.hidden) return '';
    const c = crewAt(G, o.st); let chance = '';
    if (o.dc) { const { parts } = checkMods(G, o.st, o.tags || []); const mod = parts.reduce((a, p) => a + p[1], 0); const need = o.dc + Math.floor(run.depth / 2) - mod; chance = `<em>${clamp(Math.round((21 - need) / 20 * 100), 5, 95)}%</em>`; }
    const backers = ROLES.filter(r => P.props[r] === i).map(r => `<i style="background:${ROLE_COLOR[r]}">${ROLE_ABBR[r]}</i>`).join('');
    const chosen = P.commander.choice === i;
    const cost = o.cost ? Object.entries(o.cost).map(([k, v]) => `${v} ${k}`).join(', ') : '';
    return `<button class="opt ${av.ok ? '' : 'na'} ${chosen ? 'ch' : ''}" data-opt="${i}" ${av.ok ? '' : 'aria-disabled="true"'}><span class="st" style="--c:${ROLE_COLOR[o.st]}">${ROLE_ABBR[o.st]}</span><span class="lb">${esc(encText(G, o.t))}${cost ? ` <small>(${esc(cost)})</small>` : ''}${av.ok ? '' : ` <small class="why">${esc(av.why)}</small>`}</span>${chance}<span class="bk">${backers}</span></button>`;
  }).join('');
  const clock = st.clock ? `<div class="clock">${'■'.repeat(enc.clock)}${'□'.repeat(st.clock.max - enc.clock)} <small>each turn you wait</small></div>` : '';
  const puzz = [];
  if (st.signal || st.opts.some(o => o.signal)) puzz.push(lockOn(run) ? '<span class="tag ok">Signal locked</span>' : '<span class="tag">Comms: tune band and frequency to lock the signal</span>');
  if (st.reso) puzz.push(resoOn(run) ? '<span class="tag ok">Resonance matched</span>' : '<span class="tag">Engineer reactor + Science sweep: match the pulse</span>');
  if (st.scan && !enc.scanned && !st.deduce) puzz.push('<span class="tag">Science: SCAN reveals more</span>');
  let extra = '';
  if (st.glyph && enc.gl) { // what each phrase means in plain words; the crew has to work out how to say it
    const L = glyphLang(run), r = P.comms.reply || [], t = parse(L, r);
    const inv = {}; for (const w in L.map) inv[L.map[w]] = w; const knows = r.length === 3 && r.every(g => L.known.includes(inv[g]));
    extra += `<div class="glyphs"><small>${esc(LANGS[enc.gl.lang])} · phrases you could send:</small> ${st.glyph.say.map(i => `<span class="tag">${esc(i.t)} <b>${i.w.join(' ').toUpperCase()}</b></span>`).join(' ')}<div class="reply">Reply: ${r.map(g => glyphSVG(g, 20)).join('') || '<small>empty (Comms composes on the glyph pad)</small>'} ${r.length === 3 ? (knows ? `<b>${t ? esc(t.join(' ').toUpperCase()) : 'nonsense'}</b>` : '<small>meaning unknown</small>') : ''}</div></div>`;
  }
  if (st.deduce && enc.pz) {
    const pz = enc.pz, pick = deducePick(run);
    extra += `<div class="bench"><small>Science bench · scanned: ${MODES.filter((m, j) => pz.seen[j]).join(', ') || 'nothing yet'} · selected: <b>${esc((st.deduce.items || [])[pick] || '')}</b></small>${deduceClues(G).map(c => `<div class="clue">› ${esc(c)}</div>`).join('')}</div>`;
  }
  if (enc.giver) { const g = giverById(run, enc.giver); if (g) extra += `<p class="hint">${esc(g.name)}, ${esc(g.title)} · <i>${esc(giverLine(run, g))}</i></p>`; }
  const myTurn = SES.local === 'commander' ? 'Pick an order, then pull EXECUTE.' : 'Tap an option to back it, then flip READY.';
  return `<div class="card enc"><h3>${esc(encText(G, E.title))}</h3><p>${esc(encText(G, st.text))}</p>${recent}${clock}<div class="puzz">${puzz.join('')}</div>${extra}<div class="opts">${opts}</div><div class="row"><span class="hint">${myTurn}</span>${readyBtn()}</div></div>`;
}
function overPanel() {
  const run = SES.G.run, o = run.over;
  return `<div class="card over"><h3>The ${esc(run.shipName)} is lost</h3><p>${esc(o.why)}.</p><p>Escape pods: ${o.survivors.length ? esc(o.survivors.join(', ')) + ' made it out.' : 'none made it.'}</p>${o.dead.length ? `<p class="dead">Lost: ${esc(o.dead.join(', '))}</p>` : ''}<p>Reached sector ${o.depth + 1} in ${o.jumps} jumps.</p><div class="row"><button data-x="newrun" class="go">New run</button><button data-x="roster">Memorial</button></div></div>`;
}

// ---------------- port ----------------
let portTab = 'market';
function portPanel() {
  const G = SES.G, run = G.run, P = run.port, s = run.ship, f = run.factions[P.f], node = run.map.nodes[P.node];
  const tabs = ['market', 'dock', 'crew', 'jobs', 'bar'].map(t => `<button class="tab ${portTab === t ? 'on' : ''}" data-tab="${t}">${{ market: 'Market', dock: 'Dock', crew: 'Crew', jobs: 'Contracts', bar: 'Bar' }[t]}</button>`).join('');
  let body = '';
  if (P.closed) body = `<p>${esc(f.name)} won't let you dock. "Not after what you did."</p>`;
  else if (portTab === 'market') {
    const buy = ['fuel', 'supplies', 'parts', 'probes', 'coolant'].map(k => `<div class="li"><span>${k[0].toUpperCase() + k.slice(1)} <small>you have ${s[k]}</small></span><button data-port="buy" data-item="${k}">Buy · $${P.prices[k]}</button></div>`).join('');
    const grades = [...new Set(s.cargo.filter(c => !c.k && c.g !== 'crate').map(c => c.g))];
    const sell = grades.map(g => { const n = s.cargo.filter(c => c.g === g && !c.k).length; return `<div class="li"><span>${GRADES[g].name} ×${n}</span><button data-port="sell" data-g="${g}">Sell one · ~$${P.sell[g]}</button></div>`; }).join('') || '<p class="hint">No free cargo to sell.</p>';
    const ref = P.refine ? `<div class="li"><span>Refine one canister to refined grade</span><button data-port="refine">Refine · $${P.refine}</button></div>` : '';
    body = `<h4>Buy</h4>${buy}<h4>Sell frost-cage</h4>${sell}${ref}`;
  } else if (portTab === 'dock') {
    const comps = Object.keys(s.comps).filter(k => s.comps[k] < 2).map(k => `<div class="li"><span>${COMP_NAME[k]} damaged</span><button data-port="fix" data-comp="${k}">Fix · $${P.prices.repair * 3}</button></div>`).join('');
    const wares = P.wares.map(k => `<div class="li"><span>${WEAPONS[k].name} <small>${WEAPONS[k].arc}, range ${WEAPONS[k].rmin}-${WEAPONS[k].rmax}, ${WEAPONS[k].dmg}×${WEAPONS[k].shots} dmg, ${WEAPONS[k].pow} power</small></span><button data-port="weapon" data-k="${k}">Mount · $${WEAPONS[k].cost}</button></div>`).join('');
    const mods = P.mods.map(k => `<div class="li"><span>${MODULES[k].name} <small>${MODULES[k].desc}</small></span><button data-port="module" data-k="${k}">Install · $${MODULES[k].cost}</button></div>`).join('');
    const mine = s.weapons.map((k, i) => `<div class="li"><span>${i + 1}. ${WEAPONS[k].name}</span>${s.weapons.length > 1 ? `<button data-port="sellweapon" data-i="${i}">Sell · $${Math.round(WEAPONS[k].cost * 0.4)}</button>` : ''}</div>`).join('');
    body = `<div class="li"><span>Hull ${s.hull}/${s.hullMax}</span><button data-port="repair">Patch +3 · $${P.prices.repair}</button></div>${comps}<h4>Hardpoints (${s.weapons.length}/${s.hardpoints})</h4>${mine}<h4>For sale</h4>${wares}${mods || ''}`;
  } else if (portTab === 'crew') {
    const crew = ROLES.map(r => { const c = crewAt(G, r); return `<div class="li"><span><b style="color:${ROLE_COLOR[r]}">${ROLE_ABBR[r]}</b> ${c ? `${esc(c.name)} <small>L${c.level + 1} · stress ${c.stress}${c.injured ? ' · injured' : ''}</small>` : '<small>empty seat</small>'}</span>${c && c.injured ? `<button data-port="heal" data-id="${c.id}">Doctor · $${P.prices.heal}</button>` : ''}</div>`; }).join('');
    const rec = P.recruits.map(c => `<div class="li"><span>${esc(c.name)} <small>${SPECIES[c.species].name} ${ROLE_NAME[c.role]} L${c.level + 1} · ${c.traits.map(t => TRAITS[t].name).join(', ')}</small></span><button data-port="hire" data-id="${c.id}">Hire · $${80 + c.level * 60}</button></div>`).join('') || '<p class="hint">Nobody looking for work.</p>';
    body = `${crew}<div class="li"><span>Shore leave for everyone <small>-3 stress, +1 Resolve</small></span><button data-port="rest">Rest · $40</button></div><h4>Looking for a berth</h4>${rec}`;
  } else if (portTab === 'jobs') {
    const chainTag = k => k.chain ? ' <span class="tag ok">' + esc(CHAINS[k.chain].title) + ' ' + (k.step + 1) + '/3</span>' : '';
    const mine = run.contracts.filter(k => !k.done).map(k => { const g = giverById(run, k.gid); return `<div class="li"><span><b>${CONTRACT_TYPES[k.type].label}</b>${chainTag(k)} <small>${g ? esc(g.name) + ' · ' : ''}${esc(contractText(run, k))} · due by jump ${k.deadline}</small></span><span class="tag">$${k.pay}</span></div>`; }).join('');
    const offers = portGivers(run, node).map(g => {
      const mood = giverMood(run, g);
      const jobs = P.contracts.filter(k => k.gid === g.id).map(k => {
        const vet = !k.known ? ['science', 'comms'].filter(st => !(k.vet && k.vet[st])).map(st => `<button class="sm" data-port="vet" data-id="${k.id}" data-st="${st}">${st === 'science' ? 'Scan' : 'Read'}</button>`).join('') : '';
        const known = k.known ? ` · <b class="${k.comp === 'none' ? 'okc' : 'bad'}">${esc(COMP_TEXT[k.comp])}</b>` : '';
        return `<div class="li"><span><b>${CONTRACT_TYPES[k.type].label}</b>${chainTag(k)} <small>${esc(contractText(run, k))} · due by jump ${k.deadline}${known}</small></span><span class="btns">${vet}<button data-port="contract" data-id="${k.id}">Sign · $${k.pay}</button></span></div>`;
      }).join('') || `<p class="hint">${mood === 'burned' ? '"Not after last time."' : 'Nothing for you today.'}</p>`;
      return `<div class="giver"><div class="gh"><b>${esc(g.name)}</b> <small>${esc(g.title)}, ${esc(run.factions[g.f].name)} · ${'★'.repeat(g.tier)}${g.done ? ' · ' + g.done + ' done' : ''}${g.failed ? ' · ' + g.failed + ' failed' : ''}</small></div><p class="say">“${esc(giverLine(run, g))}”</p>${jobs}</div>`;
    }).join('') || '<p class="hint">Nobody here is hiring.</p>';
    body = `${mine ? `<h4>Your contracts</h4>${mine}` : ''}<h4>Who's hiring</h4>${offers}<p class="hint">Scan (Science) or Read (Comms) a job before signing to spot hidden trouble. Good work gets you introduced to bigger names.</p>`;
  } else if (portTab === 'bar') {
    body = P.rumors.map(r => `<p class="rumor">“${esc(r)}”</p>`).join('') + `<h4>Who runs things</h4>` + run.factions.filter(x => !FACTION_KINDS[x.kind].alien || x.att).map(x => `<div class="li"><span style="color:${x.color}">${esc(x.name)}</span><small>${attWord(x.att)} (${x.att})</small></div>`).join('');
  }
  return `<div class="card port"><h3>${esc(NODE_TYPES[node.type].name)} · <span style="color:${f.color}">${esc(f.name)}</span></h3><div class="tabs">${tabs}</div><div class="pbody">${body}</div><div class="row"><span class="hint">$${fmt(s.scrip)} · hold ${s.cargo.length}/${s.cargoCap}</span><button data-port="leave" class="go">Undock</button></div></div>`;
}

// ---------------- overlays ----------------
function chartOverlay() {
  const run = SES.G.run, M = run.map; const adj = neighbors(run, M.cur);
  const W = 100, H = 100;
  const lines = M.edges.filter(([a, b]) => M.nodes[a].seen || M.nodes[b].seen).map(([a, b]) => `<line x1="${M.nodes[a].x}" y1="${M.nodes[a].y}" x2="${M.nodes[b].x}" y2="${M.nodes[b].y}" class="${a === M.cur || b === M.cur ? 'hot' : ''}"/>`).join('');
  const nodes = M.nodes.map(n => { const f = run.factions[n.f]; const k = run.contracts.some(c => !c.done && c.dest === n.id); return `<g class="nd ${adj.includes(n.id) ? 'adj' : ''} ${n.id === M.cur ? 'cur' : ''} ${M.plot === n.id ? 'plot' : ''}" data-node="${n.id}"><circle cx="${n.x}" cy="${n.y}" r="${n.id === M.cur ? 3.2 : 2.6}" fill="${n.seen ? (n.visited ? '#777' : f.color) : '#334'}"/>${n.seen ? `<text x="${n.x}" y="${n.y - 4}">${esc(NODE_TYPES[n.type].name)}${k ? ' ◆' : ''}</text>` : '<text x="' + n.x + '" y="' + (n.y - 4) + '">?</text>'}<circle cx="${n.x}" cy="${n.y}" r="6" class="hit"/></g>`; }).join('');
  openOverlay(`<h2>Star chart · sector ${run.depth + 1}</h2><svg viewBox="-2 0 ${W + 4} ${H}" class="chart">${lines}${nodes}</svg><p class="hint">Tap a system next to yours to plot it. ◆ = contract destination. Fuel ${run.ship.fuel}, supplies ${run.ship.supplies}: each jump costs one of each.</p><div class="row"><button data-x="close">Close</button></div>`, 'chart');
}
function logOverlay() {
  const G = SES.G, run = G.run;
  const lines = run.log.slice(-60).reverse().map(l => `<div class="lg ${l.kind}">${esc(l.text)}</div>`).join('');
  const ks = run.contracts.filter(k => !k.done).map(k => `<div class="li"><span>${CONTRACT_TYPES[k.type].label}: ${esc(contractText(run, k))}</span><small>due jump ${k.deadline}</small></div>`).join('') || '<p class="hint">No open contracts.</p>';
  const fs = run.factions.filter(x => !FACTION_KINDS[x.kind].alien || x.att).map(x => `<div class="li"><span style="color:${x.color}">${esc(x.name)} <small>${FACTION_KINDS[x.kind].label}</small></span><small>${attWord(x.att)} ${x.att}</small></div>`).join('');
  openOverlay(`<h2>Ship's log · the ${esc(run.shipName)}</h2><p class="hint">Jump ${run.jumps} · sector ${run.depth + 1}${run.endings.length ? ' · endings: ' + run.endings.map(e => (ENDINGS[e] || [e])[0]).join(', ') : ''}</p><h4>Contracts</h4>${ks}<h4>Standing</h4>${fs}<h4>Log</h4><div class="logl">${lines}</div><div class="row"><button data-x="close">Close</button></div>`);
}
function crewCard(c) { return `<div class="crewc"><b>${esc(c.name)}</b> <small>${SPECIES[c.species].name} · ${ROLE_NAME[c.role]} · level ${c.level + 1} · xp ${Math.floor(c.xp)}/${LEVELS[c.level + 1] || '-'}</small><div><small>${c.traits.map(t => `<span class="trait ${TRAITS[t].boon ? 'b' : 'q'}">${TRAITS[t].name}</span>`).join(' ')} stress ${c.stress}/10${c.injured ? ' · injured' : ''} · runs ${c.runs}</small></div></div>`; }
function rosterOverlay() {
  const G = SES.G;
  const mem = G.memorial.slice().reverse().map(m => `<div class="li dead"><span>${esc(m.name)} <small>${ROLE_NAME[m.role]}, level ${m.level + 1}</small></span><small>${esc(m.why)}${m.ship ? ' · the ' + esc(m.ship) : ''}</small></div>`).join('') || '<p class="hint">Nobody has died. Yet.</p>';
  openOverlay(`<h2>Roster</h2>${G.roster.map(crewCard).join('') || '<p class="hint">No crew yet. Start a run.</p>'}<h2>Memorial</h2>${mem}<div class="row"><button data-x="close">Close</button></div>`);
}
function crewSeatsOverlay() {
  const G = SES.G, run = G.run;
  const ashore = G.roster.filter(c => !Object.values(run.seats).includes(c.id));
  openOverlay(`<h2>Crew and seats</h2>${ROLES.map(r => { const c = crewAt(G, r); return `<div class="li"><span><b style="color:${ROLE_COLOR[r]}">${ROLE_NAME[r]}</b></span><span>${c ? crewCard(c) : '<small>empty: duties fold to another station at a penalty</small>'}</span>${c ? `<button data-sheet="${r}">Panel</button>` : ''}</div>`; }).join('')}
  ${ashore.length ? `<h4>Off duty</h4>${ashore.map(c => `<div class="li"><span>${crewCard(c)}</span><span>${ROLES.map(r => `<button class="mini" data-seat="${r}" data-id="${c.id}">${ROLE_ABBR[r]}</button>`).join('')}</span></div>`).join('')}` : ''}<div class="row"><button data-x="close">Close</button></div>`);
}
async function savesOverlay() {
  let code = ''; try { code = await exportSave(SES.G); } catch (e) { code = 'Export failed: ' + e.message; }
  openOverlay(`<h2>Save code</h2><p class="hint">The host's save is the real one. Copy this code somewhere safe, or paste one below to load it.</p><textarea id="savecode" readonly>${esc(code)}</textarea><div class="row"><button data-x="copysave">Copy save code</button>${FRAMED ? '' : '<button data-x="dlsave">Download .btgsave</button>'}</div><h4>Load a save</h4><textarea id="loadcode" placeholder="Paste a BTGSAVE code here"></textarea><div class="row"><input type="file" id="loadfile" accept=".btgsave,.txt"><button data-x="loadsave">Load</button></div><div class="credit">${CREDIT}</div><div class="row"><button data-x="close">Close</button></div>`);
}
function settingsOverlay() {
  const s = SES.settings;
  openOverlay(`<h2>Settings</h2>
  <label class="set">Your name <input id="s_name" value="${esc(SES.profile.name)}" maxlength="20"></label>
  <label class="set">Crunch (render height) <select id="s_crunch">${[360, 270, 180, 540].map(v => `<option ${s.crunch == v ? 'selected' : ''} value="${v}">${v}${v === 360 ? ' (default)' : v === 540 ? ' (sharper)' : ''}</option>`).join('')}</select></label>
  <label class="set">Dither <input type="checkbox" id="s_dither" ${s.dither ? 'checked' : ''}></label>
  <label class="set">Reduce motion <input type="checkbox" id="s_rm" ${s.reduceMotion ? 'checked' : ''}></label>
  <label class="set">Sound <input type="checkbox" id="s_sound" ${s.sound ? 'checked' : ''}></label>
  <label class="set">Effects volume <input type="range" id="s_sfx" min="0" max="1" step="0.05" value="${s.sfx}"></label>
  <label class="set">Music volume <input type="range" id="s_mus" min="0" max="1" step="0.05" value="${s.music}"></label>
  <label class="set">Relay URL (optional) <input id="s_relay" value="${esc(s.relay || '')}" placeholder="wss://..."></label>
  <div class="row"><button data-x="savesettings" class="go">Save</button><button data-x="close">Cancel</button></div>`);
}
function helpOverlay() {
  openOverlay(`<h2>How to play</h2>
  <p>You crew a hauler in the frost-cage rush. Each player sits at one station and plays it with that desk's knobs, levers, switches and screen. Empty stations are run by AI crew. Tap a name in the crew strip to hop to another station.</p>
  <p><b>Every turn</b>: everyone sets their controls at once and flips <b>READY</b>. The <b>Commander</b> lifts the safety cover and pulls <b>EXECUTE</b> (an AI Commander pulls it when every player is ready). Then the turn plays out in four ticks.</p>
  <p><b>Screens</b>: tap your big screen to lean in; tap it again to plot, target or repair. The back arrow returns you to your seat.</p>
  <p><b>Dice</b>: risky actions roll a d20 from your dice cup. The result prints on your screen: PASS, FAIL, CRIT or BUST.</p>
  <p><b>Heat, not shields</b>: energy weapons pile heat on a ship (yours too when you fire them). Radiators vent some each turn; Engineer's RAD slider vents more, at the cost of engines and guns. Past the cap, heat burns the hull and cracks cargo. Coolant canisters buy a big purge. <b>Kinetic</b> rounds and torpedoes travel: the red hex on the scope is where they will land, so move.</p>
  <p><b>Frost-cage</b> is the money, and it's fragile. Heat, hits and hard jumps make canisters crack. Science's screen shows their stability.</p>
  <p><b>Death is permanent.</b> Crew who die are gone. If the ship is destroyed, the run ends; survivors live on in your roster for the next run.</p>
  <div class="row"><button data-x="close">Got it</button></div>`);
}
async function hostOverlay(make) {
  const relay = SES.settings.relay;
  const players = Object.entries(SES.players).map(([id, p]) => `<div class="li"><span>${esc(p.name)}</span><small>${ROLE_NAME[ROLES.find(r => SES.seats[r] === id)] || 'connecting'}</small></div>`).join('');
  let inv = '';
  if (make) { try { if (!supported()) throw new Error('This browser or page can\'t open peer connections.'); const r = await hostInvite(); inv = r.code; } catch (e) { inv = ''; toast(e.message); } }
  const link = inv ? location.href.split('#')[0] + '#join=' + inv : '';
  openOverlay(`<h2>Multiplayer</h2>
  ${FRAMED ? '<p class="why">This preview window blocks direct connections between browsers. Open the game file directly (or from btgprojects.dev) to play together. Solo play works here.</p>' : ''}
  <p class="hint">You host: your browser runs the game and keeps the save. Up to 5 friends join, one per station.${NET.room ? ` Relay room: <b>${NET.room}</b>` : ''}</p>
  ${players ? `<h4>Aboard</h4>${players}` : ''}
  <h4>1. Invite a crewmate</h4>
  ${inv ? `<textarea readonly id="invcode">${esc(inv)}</textarea><div class="row"><button data-x="copyinv">Copy invite</button><button data-x="copylink">Copy invite link</button></div>` : `<div class="row"><button data-x="mkinv" class="go">Make an invite code</button>${relay ? '<button data-x="relayhost">Open a relay room</button>' : ''}</div>`}
  <h4>2. Paste their reply code</h4><textarea id="anscode" placeholder="DWANS..."></textarea><div class="row"><button data-x="accept">Connect</button></div>
  <p class="hint">Send codes any way you like (text, chat). Each invite seats one crewmate. Phones on mobile data sometimes can't connect directly; same Wi-Fi works best.</p>
  <div class="row"><button data-x="close">Close</button></div>`);
  UI.invLink = link; UI.inv = inv;
}
function joinOverlay(pref) {
  openOverlay(`<h2>Join a crew</h2>${FRAMED ? '<p class="why">This preview window blocks direct connections between browsers. Open the game file directly to join a crew.</p>' : ''}
  <label class="set">Your name <input id="j_name" value="${esc(SES.profile.name)}" maxlength="20"></label>
  <label class="set">Station you'd like <select id="j_pref">${ROLES.map(r => `<option value="${r}" ${SES.profile.pref === r ? 'selected' : ''}>${ROLE_NAME[r]}</option>`).join('')}</select></label>
  <h4>1. Paste the host's invite code</h4><textarea id="invin" placeholder="DWINV...">${esc(pref || '')}</textarea><div class="row"><button data-x="answer" class="go">Make my reply code</button></div>
  <div id="ansout"></div>
  ${SES.settings.relay ? `<h4>Or join by room code (relay)</h4><div class="row"><input id="roomin" maxlength="6" placeholder="ABC123"><button data-x="relayjoin">Join room</button></div>` : ''}
  <div class="row"><button data-x="close">Close</button></div>`);
}
const SLOTS = ['bridge', 'desk_commander', 'desk_helm', 'desk_engineer', 'desk_tactical', 'desk_comms', 'desk_science', 'ship_raider', 'ship_lancer', 'ship_warden', 'ship_frigate', 'ship_yacht', 'ship_miner', 'ship_tug', 'ship_hauler', 'proj_torpedo', 'proj_slug', ...Object.values(SC.SCENE_SLOT), 'crew_human', 'crew_vesk', 'crew_orrin', 'crew_saelith', 'chair_1', 'prop_dicecup_1', 'prop_dicecup_2', 'prop_dicecup_3', 'prop_dicecup_4', 'prop_d20'];
function artLab() {
  const reps = SC.S.report;
  const rows = SLOTS.map(sl => { const r = reps[sl]; return `<div class="li"><span><b>${sl}.glb</b> ${r ? `<small class="${r.over ? 'bad' : 'ok'}">${r.tris} tris / ${r.budget} · ${r.kb} KB${r.missing.length ? ` · missing: ${r.missing.join(', ')}` : r.found.length ? ' · all required nodes found' : ''}</small>` : '<small>placeholder</small>'}</span>${r ? `<button class="mini" data-artdel="${sl}">Remove</button>` : ''}</div>`; }).join('');
  openOverlay(`<h2>Art Lab</h2><p class="hint">For Bryn: drop .glb files named by slot (for example desk_helm.glb). They load live, in place, and stay on this device. Missing control nodes are filled with placeholders and listed here. Hop stations in the crew strip to see each desk.</p>
  <label class="drop" id="drop">Drop .glb files here or tap to pick<input type="file" id="artfile" accept=".glb" multiple></label>
  <label class="set">Crunch <select id="a_crunch">${[540, 360, 270, 180].map(v => `<option ${SES.settings.crunch == v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  <label class="set">Dither <input type="checkbox" id="a_dither" ${SES.settings.dither ? 'checked' : ''}></label>
  <div class="logl">${rows}</div><div class="row"><button data-x="close">Close</button></div>`, 'art');
  const fileIn = $('#artfile'), drop = $('#drop');
  const handle = async files => { for (const f of files) { if (!/\.glb$/i.test(f.name)) { toast(f.name + ': not a .glb'); continue; } const buf = await f.arrayBuffer(); try { const r = await SC.loadArt(f.name.toLowerCase(), buf); await artPut(r.slot, buf); toast(`${r.slot}: ${r.note}`); } catch (e) { toast(f.name + ': ' + e.message); } } artLab(); };
  fileIn.onchange = () => handle([...fileIn.files]);
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('hov'); }; drop.ondragleave = () => drop.classList.remove('hov');
  drop.ondrop = e => { e.preventDefault(); handle([...e.dataTransfer.files]); };
  $('#a_crunch').onchange = e => { SES.settings.crunch = +e.target.value; saveSettings(SES.settings); SC.resize(); };
  $('#a_dither').onchange = e => { SES.settings.dither = e.target.checked ? 1 : 0; saveSettings(SES.settings); };
}

// ---------------- events ----------------
async function onClick(e) {
  const t = e.target.closest('button,[data-node],[data-hop]'); if (!t) return;
  unlock();
  const d = t.dataset;
  if (d.hop) { hop(d.hop); return; }
  if (sheetClick(d)) return;
  if (d.node != null && UI.overlay === 'chart') { const run = SES.G.run; const n = +d.node; if (!neighbors(run, run.map.cur).includes(n)) return toast('Not a direct jump from here.'); dispatch({ type: 'plot', node: n }); sfx('knob'); chartOverlay(); return; }
  if (d.opt != null) { if (t.getAttribute('aria-disabled')) { sfx('deny'); return; } dispatch({ type: 'propose', st: SES.local, opt: +d.opt }); sfx('knob'); return; }
  if (d.ready != null) { const v = +d.ready; if (v) UI.tips = 0; dispatch({ type: 'ready', st: SES.local, val: v }); SC.setCtl(SES.local, 'ctl_toggle_ready', v); sfx('toggle'); return; }
  if (d.act) { dispatch({ type: d.act }); sfx('button'); return; }
  if (d.tab) { portTab = d.tab; sfx('knob'); renderHUD(); return; }
  if (d.port) { const a = { type: 'port', what: d.port, item: d.item, g: d.g, comp: d.comp, k: d.k, i: d.i != null ? +d.i : undefined, id: d.id, st: d.st }; dispatch(a); sfx(d.port === 'sell' ? 'cash' : 'button'); return; }
  if (d.seat) { dispatch({ type: 'seat', st: d.seat, id: d.id }); setTimeout(crewSeatsOverlay, 50); return; }
  if (d.artdel) { await artDel(d.artdel); delete SC.S.report[d.artdel]; if (d.artdel.startsWith('desk_')) SC.resetDesk(d.artdel.slice(5)); delete SC.S.artTemplates[d.artdel]; toast('Removed. Placeholder restored (reload to restore the bridge room).'); artLab(); return; }
  const x = d.x; if (!x) return;
  sfx('button');
  switch (x) {
    case 'continue': startGameView(); break;
    case 'newrun': closeOverlay(); if (SES.G.run && SES.G.run.mode !== 'over' && !confirmNew()) return; newSoloRun(); break;
    case 'confirmnew': UI.confirmed = 1; closeOverlay(); newSoloRun(); break;
    case 'host': if (!SES.G.run || SES.G.run.mode === 'over') { newSoloRun(); } NET.role = NET.role === 'guest' ? 'guest' : 'host'; if (NET.role === 'host') { for (const r of ROLES) if (SES.seats[r] === 'host') SES.seats[r] = null; SES.seats[SES.local] = 'host'; } hostOverlay(false); break;
    case 'mkinv': hostOverlay(true); break;
    case 'copyinv': copy(UI.inv); break;
    case 'copylink': copy(UI.invLink); break;
    case 'accept': try { await hostAccept($('#anscode').value); toast('Connecting...'); } catch (er) { toast(er.message); } break;
    case 'relayhost': relayHost(SES.settings.relay, roomCode()); setTimeout(() => hostOverlay(false), 600); break;
    case 'join': joinOverlay(); break;
    case 'answer': try { SES.profile.name = $('#j_name').value || 'Crew'; SES.profile.pref = $('#j_pref').value; saveProfile(SES.profile); const ans = await guestAnswer($('#invin').value); $('#ansout').innerHTML = `<h4>2. Send this reply code back to the host</h4><textarea readonly>${esc(ans)}</textarea><div class="row"><button data-x="copyans">Copy reply</button></div><p class="hint">This screen switches to the bridge once the host connects you.</p>`; UI.ans = ans; } catch (er) { toast(er.message); } break;
    case 'copyans': copy(UI.ans); break;
    case 'relayjoin': try { SES.profile.name = $('#j_name').value || 'Crew'; SES.profile.pref = $('#j_pref').value; saveProfile(SES.profile); await relayJoin(SES.settings.relay, $('#roomin').value.toUpperCase()); toast('Connecting...'); } catch (er) { toast(er.message); } break;
    case 'roster': rosterOverlay(); break;
    case 'saves': savesOverlay(); break;
    case 'copysave': copy($('#savecode').value); break;
    case 'dlsave': { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([$('#savecode').value], { type: 'text/plain' })); a.download = `dustwake-${new Date().toISOString().slice(0, 10)}.btgsave`; a.click(); } catch (er) { toast('Download blocked here. Use Copy instead.'); } break; }
    case 'loadsave': {
      let code = $('#loadcode').value.trim(); const f = $('#loadfile').files[0]; if (!code && f) code = await f.text();
      if (!code) return toast('Paste a code or pick a file.');
      try { const G = await importSave(code); setG(G); autosave(G); closeOverlay(); toast('Save loaded.'); if (G.run && G.run.mode !== 'over') startGameView(); else showMenu(true); } catch (er) { toast(er.message); }
      break;
    }
    case 'settings': settingsOverlay(); break;
    case 'savesettings': {
      const s = SES.settings; s.crunch = +$('#s_crunch').value; s.dither = $('#s_dither').checked ? 1 : 0; s.reduceMotion = $('#s_rm').checked ? 1 : 0; s.sound = $('#s_sound').checked ? 1 : 0; s.sfx = +$('#s_sfx').value; s.music = +$('#s_mus').value; s.relay = $('#s_relay').value.trim();
      SES.profile.name = $('#s_name').value || 'Crew'; saveProfile(SES.profile); saveSettings(s);
      A.sfx = s.sfx; A.music = s.music; A.on = !!s.sound; setVolumes(); SC.resize(); closeOverlay(); toast('Saved.'); break;
    }
    case 'artlab': artLab(); break;
    case 'fs': fullscreen(); break;
    case 'pause': pauseMenu(); break;
    case 'tips': UI.tips = !UI.tips; renderHUD(); break;
    case 'exec': execButton(); break;
    case 'fold': UI.folded = !UI.folded; renderHUD(); break;
    case 'close': closeOverlay(); break;
    case 'log': logOverlay(); break;
    case 'view': SC.setLookOut(!SC.S.lookOut); SES.dirty++; renderHUD(); break;
    case 'crew': crewSeatsOverlay(); break;
    case 'sheet': openSheet(SES.local); break;
    case 'chart': chartOverlay(); break;
    case 'help': helpOverlay(); break;
    case 'scopeback': SC.setScope(false); SES.dirty++; break;
    case 'quit': closeOverlay(); SES.inGame = false; music(false); showMenu(true); break;
  }
}
function confirmNew() {
  if (UI.confirmed) { UI.confirmed = 0; return true; }
  openOverlay(`<h2>Abandon this run?</h2><p>The ${esc(SES.G.run.shipName)} and everything aboard will be written off. Your crew survive and join the new run.</p><div class="row"><button data-x="confirmnew" class="go">Start a new run</button><button data-x="close">Keep flying</button></div>`);
  return false;
}

export function initUI() {
  document.body.addEventListener('click', onClick);
  $('#scopeback').addEventListener('click', () => { SC.setScope(false); SES.dirty++; sfx('button'); });
  showMenu(true);
  const m = /#join=([^&]+)/.exec(location.hash); if (m) { joinOverlay(decodeURIComponent(m[1])); }
  addEventListener('keydown', e => { if ((e.key === 'v' || e.key === 'V') && SES.inGame && !UI.overlay && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { SC.setLookOut(!SC.S.lookOut); SES.dirty++; renderHUD(); return; }
    if (e.key === 'Escape') { if (UI.overlay) closeOverlay(); else if (SC.S.scope) { SC.setScope(false); SES.dirty++; } else if (SES.inGame) pauseMenu(); } });
}
