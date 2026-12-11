// The crew sheet: a crewmember's control panel IS their character sheet. A top-down map of the station's 9x3
// panel where every element (base kit + one per learned skill) can be dragged to a new spot, skills can be
// stowed in the drawer or mounted, and new skills are learned from three branches. Touch first: drag with a
// finger, tap to select. Crewmates' sheets open read-only. Changes go through act() ('panel', 'learn'), so the
// host's save holds them and every client's 3D desk rebuilds from the new layout.
import { SES, dispatch, humans } from './main.js';
import { openOverlay, toast, UI } from './ui.js';
import { ROLES, ROLE_NAME, ROLE_ABBR, ROLE_COLOR, TRAITS, SPECIES } from './data.js';
import { crewAt, LEVELS } from './rules.js';
import { NET } from './net.js';
import { GRID, BASE, SKILLS, SKILLS_OF, BRANCHES, element, panelFor, fits, firstFit, picksLeft, canLearn, defaultPanel } from './skills.js';
import { sfx } from './audio.js';
import { esc } from './util.js';

const ICON = { knob: '◉', rotary: '✲', lever: '┃', slider: '⇕', button: '●', toggle: '╿', cover: '▣', gauge: '◔', screen: '▭' };
const iconOf = E => E.inst ? ICON[E.inst] : E.parts.length ? ICON[E.parts[0][1]] : '•';
let st = { role: null, sel: null, drag: null };

// who may rewire which seat: your own seat; solo players every seat; the host also the AI-held seats
export function canEdit(role) {
  const G = SES.G, run = G.run, c = crewAt(G, role); if (!c || c.role !== role) return false;
  if (NET.role === 'solo') return true;
  if (role === SES.local) return true;
  return NET.role === 'host' && !SES.seats[role];
}
const locked = () => SES.G.run && SES.G.run.mode === 'combat';

export function openSheet(role) {
  st = { role: role || SES.local, sel: null, drag: null };
  render();
}
export function refreshSheet() { if (UI.overlay === 'crewsheet' && !st.drag) render(); }

function render() { const sc = document.querySelector('#overlay .sheet'), top = UI.overlay === 'crewsheet' && sc ? sc.scrollTop : 0; render0(); const s2 = document.querySelector('#overlay .sheet'); if (s2 && top) s2.scrollTop = top; }
function render0() {
  const G = SES.G, run = G.run, role = st.role, c = crewAt(G, role);
  const tabs = `<div class="tabs">${ROLES.map(r => { const k = crewAt(G, r), n = k && k.role === r ? picksLeft(k) : 0; return `<button class="tab ${r === role ? 'on' : ''}" data-sheet="${r}" style="border-left:3px solid ${ROLE_COLOR[r]}">${ROLE_ABBR[r]}${n ? ' <b class="pk">' + n + '</b>' : ''}</button>`; }).join('')}</div>`;
  if (!c) { openOverlay(`<h2>${ROLE_NAME[role]} panel</h2>${tabs}<p class="hint">Nobody sits here. Duties fold to another station at a penalty.</p><div class="row"><button data-x="close">Close</button></div>`, 'crewsheet'); return; }
  const own = c.role === role, ed = canEdit(role), lay = panelFor(c, role);
  const nextXp = LEVELS[c.level + 1];
  const head = `<div class="shead" style="--c:${ROLE_COLOR[c.role]}"><div><b>${esc(c.name)}</b> <small>${SPECIES[c.species].name} · ${ROLE_NAME[c.role]} · level ${c.level + 1}</small></div>
    <div class="xp"><i style="width:${nextXp ? Math.min(100, (c.xp - LEVELS[c.level]) / (nextXp - LEVELS[c.level]) * 100) : 100}%"></i></div>
    <small>${c.traits.map(t => `<span class="trait ${TRAITS[t].boon ? 'b' : 'q'}" title="${esc(TRAITS[t].desc)}">${TRAITS[t].name}</span>`).join(' ')} · stress ${c.stress}/10${c.injured ? ' · injured' : ''} · runs ${c.runs} · kills ${c.kills}</small></div>`;
  if (!own) { openOverlay(`<h2>${ROLE_NAME[role]} panel</h2>${tabs}${head}<p class="hint">${esc(c.name)} is a ${ROLE_NAME[c.role]} filling in here, so this desk runs the plain ${ROLE_NAME[role]} kit (off-station checks are halved). Their own panel waits at their own station.</p><div class="row"><button data-x="close">Close</button></div>`, 'crewsheet'); return; }
  // the panel map
  const cells = []; for (let r = 0; r < GRID.rows; r++) for (let q = 0; q < GRID.cols; q++) cells.push(`<i style="left:${q / GRID.cols * 100}%;top:${r / GRID.rows * 100}%"></i>`);
  const els = Object.keys(lay).map(id => elHTML(role, id, lay[id])).join('');
  const stowed = c.skills.filter(id => !lay[id]);
  const sel = st.sel && element(role, st.sel);
  const selK = sel && SKILLS[st.sel];
  const detail = sel ? `<div class="sdet"><b>${iconOf(sel)} ${esc(sel.name)}</b> <small>${selK ? BRANCHES[role][selK.branch] + ' ' + 'I'.repeat(selK.tier) + ' · ' + selK.ctl : 'station kit'}</small><div>${esc(selK ? selK.desc : baseDesc(role, st.sel))}</div>
    ${ed && selK ? `<div class="row">${lay[st.sel] ? `<button data-stow="${st.sel}">Stow in drawer</button>` : `<button data-mount="${st.sel}" class="go">Mount on panel</button>`}</div>` : ''}</div>`
    : `<p class="hint">${ed ? (locked() ? 'Mid-fight: the panel can\'t be rewired until the shooting stops.' : 'Drag any element to move it. Tap one to see what it does.') : `This is ${esc(c.name)}'s panel. Only they can rewire it.`}</p>`;
  const drawer = `<h4>Drawer ${stowed.length ? '' : '<small>(empty)</small>'}</h4><div class="drawer">${stowed.map(id => `<button class="chip ${st.sel === id ? 'on' : ''}" data-chip="${id}">${iconOf(element(role, id))} ${esc(SKILLS[id].name)}</button>`).join('')}</div>`;
  const picks = picksLeft(c);
  const tree = `<h4>Skills ${picks ? `<b class="pk">${picks} to learn</b>` : `<small>(one per level; next at ${nextXp ? Math.ceil(nextXp) + ' xp' : 'max'})</small>`}</h4><div class="tree">${BRANCHES[role].map((bn, b) => `<div class="br"><div class="bn">${bn}</div>${SKILLS_OF[role].filter(k => k.branch === b).map(k => {
    const has = c.skills.includes(k.id), can = ed && !locked() && canLearn(c, k.id);
    return `<div class="sk ${has ? 'has' : can ? 'can' : 'lock'}"><div><b>${ICON[k.ctl]} ${esc(k.name)}</b> <small>${'I'.repeat(k.tier)} · ${k.ctl}${k.w * k.h > 1 ? ' ' + k.w + 'x' + k.h : ''}</small></div><small>${esc(k.desc)}</small>${can ? `<button class="go" data-learn="${k.id}">Learn</button>` : has ? '<em>✓ learned</em>' : ''}</div>`;
  }).join('')}</div>`).join('')}</div>`;
  openOverlay(`<h2>${ROLE_NAME[role]} panel <small>· the character sheet</small></h2>${tabs}${head}
    <div class="sgrid-wrap"><div class="sleft"><div class="pgrid ${ed && !locked() ? 'ed' : ''}" id="pgrid" style="--c:${ROLE_COLOR[role]}">${cells.join('')}${els}</div>${detail}${drawer}</div><div class="sright">${tree}</div></div>
    <div class="row">${ed && !locked() ? '<button data-x="sheetreset">Reset layout</button>' : ''}<button data-x="close">Done</button></div>`, 'crewsheet');
  wire();
}
function elHTML(role, id, at) {
  const E = element(role, id); if (!E) return '';
  const sk = SKILLS[id];
  return `<div class="pel ${E.skill ? 'skl' : ''} ${st.sel === id ? 'on' : ''}" data-el="${id}" style="left:${at[0] / GRID.cols * 100}%;top:${at[1] / GRID.rows * 100}%;width:${E.w / GRID.cols * 100}%;height:${E.h / GRID.rows * 100}%"><span>${iconOf(E)}</span><small>${esc(sk ? sk.name : E.name)}</small></div>`;
}
const BASE_DESC = { exec: 'Ends the turn. Lift the cover, pull the lever.', orders: 'Point at a station for +2 on its next check.', resolve: 'Spend Resolve to reroll a failed check.', board: 'One lamp per station: who is ready.', throttle: 'Hexes moved this turn.', jump: 'Emergency jump out of a fight (under a cover).', spool: 'Spool the jump drive.', evasive: 'Jink and weave.', rudder: 'Turn at the end of the turn.', reactor: 'Total power to split.', purge: 'Dump heat now.', vanes: 'Radiator vanes: halve energy heat on one face.', freq: 'Tune the receiver, pick glyphs.', band: 'Radio band A to D.', jam: 'Jam their targeting.', hail: 'Open a channel, demand surrender.', respond: 'Back a Comms option, add a glyph.', broadcast: 'Ping the whole crew.', sweep: 'Sensor sweep.', mode: 'Sensor mode.', scan: 'Scan with the current mode.', probe: 'Launch a probe.', ready: 'Flip when your plan is set.' };
function baseDesc(role, id) { return BASE_DESC[id] || (id.startsWith('bus_') ? 'Power slider for this system, with its overload switch above.' : id.startsWith('weapon_') ? 'Fire tick dial and arm switch for this hardpoint.' : ''); }

function send(panel) { const c = crewAt(SES.G, st.role); dispatch({ type: 'panel', id: c.id, panel }); sfx('toggle'); render(); }

// pointer drag on the grid (elements) and from the drawer (stowed skills)
function wire() {
  const grid = document.getElementById('pgrid'); if (!grid) return;
  const ed = canEdit(st.role) && !locked();
  const cellAt = (x, y, E) => { const r = grid.getBoundingClientRect(); return [Math.round((x - r.left) / r.width * GRID.cols - E.w / 2), Math.round((y - r.top) / r.height * GRID.rows - E.h / 2)]; };
  const start = (id, ev, fromDrawer) => {
    const E = element(st.role, id); if (!E) return;
    st.drag = { id, E, x0: ev.clientX, y0: ev.clientY, moved: false, fromDrawer, ghost: null, at: null };
    ev.preventDefault();
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  grid.querySelectorAll('.pel').forEach(el => el.addEventListener('pointerdown', ev => { if (!ed) { st.sel = el.dataset.el; render(); return; } start(el.dataset.el, ev, false); }));
  document.querySelectorAll('.drawer .chip').forEach(el => el.addEventListener('pointerdown', ev => { if (!ed) { st.sel = el.dataset.chip; render(); return; } start(el.dataset.chip, ev, true); }));
  const move = ev => {
    const d = st.drag; if (!d) return;
    if (!d.moved && Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 8) return;
    d.moved = true;
    const c = crewAt(SES.G, st.role), lay = panelFor(c, st.role);
    const at = cellAt(ev.clientX, ev.clientY, d.E), ok = fits(st.role, lay, d.id, at[0], at[1]);
    if (!d.ghost) { d.ghost = document.createElement('div'); d.ghost.className = 'pel ghost'; d.ghost.innerHTML = `<span>${iconOf(d.E)}</span>`; grid.appendChild(d.ghost); const src = grid.querySelector(`.pel[data-el="${d.id}"]`); if (src) src.classList.add('lift'); }
    const g = d.ghost, cl = (v, n) => Math.max(0, Math.min(n, v));
    g.style.left = cl(at[0], GRID.cols - d.E.w) / GRID.cols * 100 + '%'; g.style.top = cl(at[1], GRID.rows - d.E.h) / GRID.rows * 100 + '%'; g.style.width = d.E.w / GRID.cols * 100 + '%'; g.style.height = d.E.h / GRID.rows * 100 + '%';
    g.classList.toggle('bad', !ok); d.at = ok ? at : null;
  };
  const up = () => {
    const d = st.drag; if (!d) return; st.drag = null;
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (!d.moved) { st.sel = st.sel === d.id ? null : d.id; render(); return; }
    if (!d.at) { sfx('deny'); render(); return; }
    const c = crewAt(SES.G, st.role), lay = panelFor(c, st.role); lay[d.id] = d.at; st.sel = d.id; send(lay);
  };
}

// buttons inside the sheet (called from ui.js's click handler); returns true when handled
export function sheetClick(d) {
  const G = SES.G, c = st.role && crewAt(G, st.role);
  if (d.sheet) { openSheet(d.sheet); sfx('knob'); return true; }
  if (UI.overlay !== 'crewsheet' || !c) return false;
  if (d.learn) { if (locked()) return toast('Rewire the panel after the fight.'), true; dispatch({ type: 'learn', id: c.id, sk: d.learn }); sfx('ok'); st.sel = d.learn; render(); const k = crewAt(SES.G, st.role); if (k && !(k.panel || {})[d.learn]) toast('No room on the panel: it waits in the drawer. Stow something or rearrange.'); return true; }
  if (d.stow) { const lay = panelFor(c, st.role); delete lay[d.stow]; send(lay); return true; }
  if (d.mount) { const lay = panelFor(c, st.role), at = firstFit(st.role, lay, d.mount); if (!at) { sfx('deny'); toast('No free spot that size. Drag it onto the panel, or stow something first.'); return true; } lay[d.mount] = at; send(lay); return true; }
  if (d.x === 'sheetreset') { const lay = defaultPanel(st.role); for (const id of c.skills) { const at = firstFit(st.role, lay, id); if (at) lay[id] = at; } send(lay); return true; }
  return false;
}
