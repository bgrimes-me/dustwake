// Web Audio synthesis. Ported from the audio sampler (docs/audio/audio-sampler.html):
// layered osc+noise, crunch waveshapers, generated IRs, canyon slapback, "through the hull" bus, Karplus-Strong twang.
let SR = 48000;
const cache = {};
const rnd = (a, b) => a + Math.random() * (b - a);
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
let AC = null, MIX = null, MUS = null, amb = null, ambTimer = null, musTimer = null, musStep = 0, musNext = 0;
export const A = { sfx: 0.9, music: 0.5, on: true, intensity: 0 };

function mkBuf(len, ch = 1) { return AC.createBuffer(ch, len, SR); }
function noiseBuf(kind) {
  const k = 'n_' + kind; if (cache[k]) return cache[k];
  const len = SR * 3, b = mkBuf(len), d = b.getChannelData(0);
  let l = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') d[i] = w;
    else if (kind === 'brown') { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; }
    else if (kind === 'pink') { b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
    else if (kind === 'crackle') d[i] = Math.random() < 0.0016 ? (Math.random() * 2 - 1) * (Math.random() < 0.2 ? 1 : 0.4) : 0;
  }
  return cache[k] = b;
}
function makeIR(name, secs, decay, f0, f1, early) {
  const k = 'ir_' + name; if (cache[k]) return cache[k];
  const len = Math.floor(SR * secs), b = mkBuf(len, 2);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let y = 0;
    for (let i = 0; i < len; i++) { const t = i / SR, fc = f0 * Math.pow(f1 / f0, t / secs), a = Math.exp(-2 * Math.PI * fc / SR); y = (1 - a) * (Math.random() * 2 - 1) + a * y; d[i] = y * Math.exp(-t * decay) * (t < 0.004 ? t / 0.004 : 1); }
    if (early) for (let j = 0; j < early; j++) { const p = Math.floor(SR * rnd(0.002, 0.045)), amp = rnd(0.3, 0.9) * (1 - j / early); for (let q = 0; q < 40; q++) if (p + q < len) d[p + q] += amp * (Math.random() * 2 - 1) * Math.exp(-q / 8); }
  }
  return cache[k] = b;
}
const curves = {};
function shaper(c, kind, k) {
  const key = kind + k; let cv = curves[key];
  if (!cv) { cv = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = i / 1023.5 - 1; if (kind === 'tanh') cv[i] = Math.tanh(k * x) / Math.tanh(k); else if (kind === 'crunch') cv[i] = x > 0 ? Math.tanh(k * x) / Math.tanh(k) : Math.tanh(k * 0.6 * x) / Math.tanh(k * 0.6) * 0.85; else if (kind === 'crush') cv[i] = Math.round(Math.tanh(2 * x) * k) / k; } curves[key] = cv; }
  const w = c.createWaveShaper(); w.curve = cv; w.oversample = 'none'; return w;
}
const G = (c, v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
const O = (c, type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; return o; };
const F = (c, type, f, q = 0.707, gain = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; };
function N(c, kind, t, dur, rate = 1) { const s = c.createBufferSource(); s.buffer = noiseBuf(kind); s.loop = true; s.playbackRate.value = rate; s.start(t, Math.random() * 2); if (dur) s.stop(t + dur); return s; }
function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
function env(p, t, a, peak, d, floor = 0.0001) { p.cancelScheduledValues(t); p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(peak, t + a); p.exponentialRampToValueAtTime(floor, t + a + d); }
function sweep(p, t, from, to, dur) { p.setValueAtTime(from, t); p.exponentialRampToValueAtTime(to, t + dur); }
function send(node, dest, amt) { const g = G(node.context, amt); node.connect(g); g.connect(dest); return g; }
function play(src, t, dur) { src.start(t); src.stop(t + dur); return src; }

function makeMix(c) {
  const m = {}; m.out = G(c, 0.9);
  const glue = c.createDynamicsCompressor(); glue.threshold.value = -18; glue.knee.value = 10; glue.ratio.value = 3; glue.attack.value = 0.006; glue.release.value = 0.2;
  const sat = shaper(c, 'tanh', 1.4);
  const lim = c.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
  m.master = G(c, 0.9); m.sfx = G(c, A.sfx); m.sfx.connect(m.out);
  chain(m.out, F(c, 'highpass', 28, 0.6), glue, sat, lim, m.master); m.master.connect(c.destination);
  m.room = c.createConvolver(); m.room.buffer = makeIR('room', 0.7, 5, 6000, 700, 10); chain(m.room, G(c, 0.55), m.out);
  m.hall = c.createConvolver(); m.hall.buffer = makeIR('hall', 2.0, 2.2, 3500, 250, 4); chain(m.hall, G(c, 0.5), m.out);
  m.slap = c.createDelay(1); m.slap.delayTime.value = 0.118;
  const fb = G(c, 0.3), slp = F(c, 'lowpass', 2600), shp = F(c, 'highpass', 250); chain(m.slap, slp, shp, fb, m.slap); chain(shp, G(c, 0.7), m.out); send(shp, m.room, 0.3);
  m.hull = G(c, 1); const hl = F(c, 'lowpass', 420, 0.9), hp = F(c, 'peaking', 95, 1.2, 7); chain(m.hull, hl, hp, m.sfx); send(hp, m.room, 0.35);
  return m;
}
function tick(c, dest, t, f, amp, len = 0.006) { const n = N(c, 'white', t, len + 0.02), bp = F(c, 'bandpass', f, 2.2), g = G(c, 0); env(g.gain, t, 0.0005, amp, len); chain(n, bp, g, dest); }
function thunk(c, dest, t, f0, f1, amp, d) { const o = O(c, 'sine', f0), g = G(c, 0); sweep(o.frequency, t, f0, f1, d * 0.6); env(g.gain, t, 0.001, amp, d); chain(o, g, dest); play(o, t, d + 0.05); }
function metalRing(c, dest, t, freqs, amp, bw = 2) { const ex = N(c, 'white', t, 0.04), eg = G(c, 0); env(eg.gain, t, 0.0005, 1, 0.02); ex.connect(eg); freqs.forEach((f, i) => { const bp = F(c, 'bandpass', f, f / bw), g = G(c, amp * (1 - i * 0.08) * Math.sqrt(f / bw) * 0.9); chain(eg, bp, g, dest); }); }
function ping(c, dest, t, f, amp) { metalRing(c, dest, t, [f, f * 2.76, f * 5.4], amp, f / 40); }
function beep(c, dest, t, f, d, amp, type = 'square') { const o = O(c, type, f), o2 = O(c, type, f * 1.003), lp = F(c, 'lowpass', 2400, 1), g = G(c, 0); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.004); g.gain.setValueAtTime(amp, t + d); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.04); o.connect(lp); chain(o2, G(c, 0.6), lp); chain(lp, g, dest); play(o, t, d + 0.06); play(o2, t, d + 0.06); }
const bus = (c, room = 0.3, slap = 0) => { const b = G(c, 1); b.connect(MIX.sfx); send(b, MIX.room, room); if (slap) send(b, MIX.slap, slap); return b; };

function shot(c, t, o = {}) {
  const p = o.pitch || rnd(0.93, 1.07), b = G(c, o.gain || 1);
  if (o.hull) b.connect(MIX.hull); else { b.connect(MIX.sfx); send(b, MIX.room, 0.3); send(b, MIX.slap, 0.3); send(b, MIX.hall, 0.1); }
  tick(c, b, t, 3800, 0.5, 0.004); t += 0.014;
  { const n = N(c, 'white', t, 0.15), hp = F(c, 'highpass', 1400), sh = shaper(c, 'crunch', 8), g = G(c, 0); env(g.gain, t, 0.0006, 1.2, 0.07); chain(n, hp, sh, g, b); }
  { const n = N(c, 'pink', t, 0.5), bp = F(c, 'bandpass', 1000 * p, 1.1), g = G(c, 0); sweep(bp.frequency, t, 1100 * p, 170 * p, 0.3); env(g.gain, t, 0.002, 0.9, 0.3); chain(n, bp, g, b); }
  { const s = O(c, 'sine', 190 * p), g = G(c, 0); sweep(s.frequency, t, 190 * p, 38 * p, 0.13); env(g.gain, t, 0.002, 1.1, 0.35); chain(s, g, b); play(s, t, 0.45); }
  { const lp = F(c, 'lowpass', 7000, 9), g = G(c, 0); sweep(lp.frequency, t, 7500, 150, 0.3); env(g.gain, t, 0.003, 0.5, 0.45); const s = O(c, 'sawtooth', 100 * p); sweep(s.frequency, t, 104 * p, 44 * p, 0.32); s.connect(lp); play(s, t, 0.5); chain(lp, g, b); }
  if (o.hull) metalRing(c, b, t, [83, 131, 197, 288, 410], 0.9, 3);
}
function lance(c, t, o = {}) { // coil lance: charged whine then a heavy crack
  const b = o.hull ? MIX.hull : bus(c, 0.3, 0.25);
  const s = O(c, 'sawtooth', 200), lp = F(c, 'lowpass', 800, 6), g = G(c, 0); sweep(s.frequency, t, 180, 1400, 0.22); sweep(lp.frequency, t, 600, 5000, 0.22); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26); chain(s, lp, g, b); play(s, t, 0.3);
  shot(c, t + 0.22, { pitch: 0.7, gain: 1.1, hull: o.hull });
}
function torp(c, t) { const b = bus(c, 0.4, 0.2); const n = N(c, 'brown', t, 1.2), f = F(c, 'bandpass', 300, 1), g = G(c, 0); sweep(f.frequency, t, 200, 900, 1); env(g.gain, t, 0.05, 0.8, 1); chain(n, f, g, b); thunk(c, b, t, 90, 40, 0.8, 0.3); }
function fan(c, t) { for (let i = 0; i < 4; i++) shot(c, t + i * 0.12 + rnd(0, 0.03), { gain: 0.7, pitch: rnd(1.05, 1.2) }); }
function boom(c, t, far) {
  const a = far ? 0.55 : 1, b = G(c, a); const lp = F(c, 'lowpass', far ? 240 : 520, 0.8); chain(b, lp, MIX.sfx); send(lp, MIX.room, 0.4); send(lp, MIX.hall, far ? 0.25 : 0.15);
  { const s = O(c, 'sine', 72), g = G(c, 0); sweep(s.frequency, t, far ? 55 : 78, 30, 0.5); env(g.gain, t, 0.006, 1.0, far ? 0.6 : 0.9); chain(s, shaper(c, 'tanh', 2.2), g, b); play(s, t, 1.1); }
  { const n = N(c, 'brown', t, 3.4), f = F(c, 'lowpass', 110, 0.7), g = G(c, 0); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.4, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + (far ? 2 : 3)); chain(n, f, g, b); }
  { const n = N(c, 'brown', t, 4.5), f = F(c, 'lowpass', 1500, 1.2), g = G(c, 0); sweep(f.frequency, t, far ? 600 : 1600, 90, 4); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.1, t + 0.02); g.gain.exponentialRampToValueAtTime(0.35, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.2); chain(n, f, shaper(c, 'crunch', 6), g, b); }
  { const n = N(c, 'crackle', t + 0.1, 3, 0.7), bp = F(c, 'bandpass', 260, 0.7), g = G(c, 0); env(g.gain, t + 0.1, 0.1, far ? 1.5 : 3.5, 2.6); chain(n, bp, g, b); }
  metalRing(c, b, t + 0.01, [97, 151, 229, 331, 487], far ? 0.5 : 1.0, 5);
  const k = far ? 3 : 8; for (let i = 0; i < k; i++) ping(c, MIX.hull, t + rnd(0.35, 3), rnd(600, 2600), rnd(0.25, 0.6));
}
function hullHit(c, t, big) { shot(c, t, { hull: true, gain: big ? 1.4 : 1.1, pitch: 0.8 }); const n = N(c, 'brown', t, 1.2), lp = F(c, 'lowpass', 600), g = G(c, 0); sweep(lp.frequency, t, 700, 90, 1); env(g.gain, t, 0.004, 0.9, 1); chain(n, lp, shaper(c, 'crunch', 4), g, MIX.hull); for (let i = 0; i < 3; i++) ping(c, MIX.hull, t + rnd(0.2, 1), rnd(700, 1900), 0.4); }
function cToggle(c, t) { const b = bus(c, 0.25); tick(c, b, t, 3200, 0.7, 0.004); thunk(c, b, t, 220, 110, 0.5, 0.03); tick(c, b, t + 0.009, 5200, 0.35, 0.003); }
function cKnob(c, t) { const b = bus(c, 0.2); tick(c, b, t, rnd(2000, 2600), 0.4, 0.003); thunk(c, b, t, 160, 120, 0.15, 0.015); }
function cLever(c, t) { const b = bus(c, 0.4); const n = N(c, 'pink', t, 0.3), bp = F(c, 'bandpass', 700, 3), g = G(c, 0); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.25, t + 0.12); g.gain.linearRampToValueAtTime(0.0001, t + 0.24); chain(n, bp, g, b); const tt = t + 0.24; thunk(c, b, tt, 110, 48, 1.0, 0.22); tick(c, b, tt, 1400, 0.8, 0.01); metalRing(c, b, tt, [1830, 2410, 3270], 0.25, 25); for (let i = 0; i < 4; i++) tick(c, b, tt + 0.14 + i * 0.035, 2600, 0.3, 0.003); const s = O(c, 'sawtooth', 55), lp = F(c, 'lowpass', 300, 4), sg = G(c, 0); sweep(lp.frequency, tt + 0.12, 120, 900, 0.5); env(sg.gain, tt + 0.12, 0.08, 0.3, 0.6); chain(s, lp, sg, b); play(s, tt + 0.12, 0.85); }
function cSlide(c, t) { const b = bus(c, 0.2); const n = N(c, 'pink', t, 0.12), bp = F(c, 'bandpass', 1200, 4), g = G(c, 0); env(g.gain, t, 0.01, 0.12, 0.08); chain(n, bp, g, b); tick(c, b, t + 0.08, 1800, 0.3); }
function cButton(c, t) { const b = bus(c, 0.25); tick(c, b, t, 2600, 0.6, 0.005); thunk(c, b, t, 300, 150, 0.35, 0.04); }
function cOk(c, t) { const b = bus(c, 0.3, 0.12); beep(c, b, t + 0.01, 659, 0.06, 0.14); beep(c, b, t + 0.08, 988, 0.11, 0.14); }
function cDeny(c, t) { const b = bus(c, 0.3); [0, 0.15].forEach(d => { beep(c, b, t + 0.01 + d, 98, 0.11, 0.2, 'sawtooth'); beep(c, b, t + 0.01 + d, 104, 0.11, 0.16, 'sawtooth'); }); }
function alarm(c, t) { const b = bus(c, 0.4); for (let i = 0; i < 3; i++) { beep(c, b, t + i * 0.36, 440, 0.16, 0.12, 'sawtooth'); beep(c, b, t + i * 0.36 + 0.17, 330, 0.16, 0.12, 'sawtooth'); } }
function dice(c, t) { const b = bus(c, 0.3); for (let i = 0; i < 7; i++) { const tt = t + i * rnd(0.04, 0.08); tick(c, b, tt, rnd(2500, 4800), rnd(0.2, 0.45), 0.004); ping(c, b, tt, rnd(1800, 3200), 0.05); } thunk(c, b, t + 0.55, 260, 200, 0.2, 0.03); tick(c, b, t + 0.55, 3000, 0.5); }
function jumpFx(c, t) { const b = bus(c, 0.2); const n = N(c, 'brown', t, 2.2), f = F(c, 'lowpass', 100, 2), g = G(c, 0); sweep(f.frequency, t, 80, 2200, 1.6); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1); chain(n, f, shaper(c, 'crunch', 3), g, b); const s = O(c, 'sawtooth', 40), lp = F(c, 'lowpass', 400, 6), sg = G(c, 0); sweep(s.frequency, t, 40, 160, 1.6); env(sg.gain, t, 0.8, 0.25, 1.2); chain(s, lp, sg, b); play(s, t, 2.2); thunk(c, b, t + 1.5, 120, 30, 1, 0.5); }
function scanFx(c, t) { const b = bus(c, 0.4, 0.2); for (let i = 0; i < 5; i++) beep(c, b, t + i * 0.09, 1200 + i * 220, 0.04, 0.05, 'sine'); }
function crack(c, t) { const b = G(c, 1); b.connect(MIX.hull); const n = N(c, 'white', t, 0.4), hp = F(c, 'highpass', 2500), g = G(c, 0); env(g.gain, t, 0.001, 0.9, 0.3); chain(n, hp, g, MIX.sfx); metalRing(c, b, t, [1900, 2700, 4100], 0.7, 30); boom(c, t + 0.05, true); }
function cash(c, t) { const b = bus(c, 0.3, 0.2); [1568, 2093, 2637].forEach((f, i) => ping(c, b, t + i * 0.06, f, 0.25)); }

const ONE = { shot: t => shot(AC, t), lance: t => lance(AC, t), torp: t => torp(AC, t), fan: t => fan(AC, t), boom: t => boom(AC, t, false), boomfar: t => boom(AC, t, true), hullhit: t => hullHit(AC, t, false), hullhitbig: t => hullHit(AC, t, true), toggle: t => cToggle(AC, t), knob: t => cKnob(AC, t), lever: t => cLever(AC, t), slide: t => cSlide(AC, t), button: t => cButton(AC, t), ok: t => cOk(AC, t), deny: t => cDeny(AC, t), alarm: t => alarm(AC, t), dice: t => dice(AC, t), jump: t => jumpFx(AC, t), scan: t => scanFx(AC, t), crack: t => crack(AC, t), cash: t => cash(AC, t), incoming: t => lance(AC, t, { hull: true }) };
let lastKnob = 0;
export function sfx(name, delay = 0) {
  if (!AC || !A.on || AC.state !== 'running') return;
  if (name === 'knob') { const n = performance.now(); if (n - lastKnob < 45) return; lastKnob = n; }
  try { ONE[name] && ONE[name](AC.currentTime + 0.02 + delay); } catch (e) { }
}
export function unlock() {
  if (!AC) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    const Ctor = window.AudioContext || window.webkitAudioContext; if (!Ctor) return;
    AC = new Ctor({ latencyHint: 'balanced' }); SR = AC.sampleRate; MIX = makeMix(AC); MUS = makeMusic(AC); setVolumes();
    ambStart();
  }
  if (AC.state !== 'running') AC.resume();
}
export function setVolumes() { if (!MIX) return; MIX.sfx.gain.value = A.on ? A.sfx : 0; MUS.vol.gain.value = A.on ? A.music : 0; if (amb) amb.bus.gain.value = A.on ? 0.11 : 0; }

/* ambience */
function ambStart() {
  const c = AC, t = c.currentTime + 0.05, b = G(c, 0); b.gain.setValueAtTime(0, t); b.gain.linearRampToValueAtTime(0.11, t + 2.5); b.connect(MIX.out); send(b, MIX.room, 0.15);
  chain(N(c, 'brown', t), F(c, 'lowpass', 320), G(c, 0.45), b);
  chain(N(c, 'pink', t), F(c, 'bandpass', 1400, 0.6), G(c, 0.03), b);
  const h = O(c, 'sawtooth', 60); chain(h, F(c, 'lowpass', 380, 2), G(c, 0.05), b); h.start(t);
  const r = O(c, 'sine', 41), lfo = O(c, 'sine', 0.62), lg = G(c, 0.22), rg = G(c, 0.4); chain(lfo, lg, rg.gain); r.connect(rg); chain(rg, G(c, 0.7), b); r.start(t); lfo.start(t);
  amb = { bus: b };
  const kinds = ['creak', 'tick', 'tick', 'thruster', 'beep', 'relay'];
  const loop = () => { if (document.hidden || !A.on) { ambTimer = setTimeout(loop, 4000); return; } ambEvent(kinds[Math.floor(Math.random() * kinds.length)]); ambTimer = setTimeout(loop, rnd(3000, 8000)); };
  ambTimer = setTimeout(loop, 2500);
}
function ambEvent(kind) {
  const c = AC, t = c.currentTime + 0.05;
  if (kind === 'creak') { const s = O(c, 'sawtooth', rnd(18, 40)), g = G(c, 0), d = rnd(0.7, 1.6); s.frequency.linearRampToValueAtTime(rnd(14, 55), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(rnd(0.2, 0.4), t + d * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + d); const base = rnd(280, 520); [1, 1.83, 2.71].forEach((r, i) => { chain(s, F(c, 'bandpass', base * r, 18), G(c, 1.4 / (i + 1)), g); }); chain(g, MIX.hull); play(s, t, d + 0.05); }
  else if (kind === 'tick') { const n = 1 + Math.floor(rnd(0, 3)); for (let i = 0; i < n; i++) ping(c, MIX.hull, t + i * rnd(0.05, 0.25), rnd(900, 2400), rnd(0.15, 0.4)); }
  else if (kind === 'thruster') { const n = N(c, 'brown', t, 2.6), g = G(c, 0); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.25); g.gain.linearRampToValueAtTime(0.0001, t + 2.5); chain(n, F(c, 'lowpass', 200, 1.5), g, MIX.hull); }
  else if (kind === 'beep') { const b = G(c, 1); chain(b, F(c, 'lowpass', 1800), MIX.sfx); send(b, MIX.room, 0.6); beep(c, b, t, Math.random() < 0.5 ? 1175 : 880, 0.05, 0.03); }
  else if (kind === 'relay') { const b = G(c, 0.5); b.connect(MIX.sfx); for (let i = 0; i < 3; i++) tick(c, b, t + i * 0.04, 2600, 0.25, 0.003); }
}

/* music: "Dead Reckoning", 100 BPM, E minor. Intensity adds drums/lead in combat. */
const BPM = 100, STEP = 60 / BPM / 4, LOOP = 128;
const CH = [[52, 55, 59, 64], [48, 52, 55, 60], [45, 48, 52, 57], [47, 51, 54, 59]], ROOT = [40, 36, 33, 35];
const LEAD = [[0, 64, 3, 0], [3, 67, 1, 0], [4, 71, 6, 2], [12, 69, 2, 0], [14, 67, 2, 0], [16, 64, 6, 0], [22, 62, 2, 0], [24, 64, 4, 0], [28, 67, 4, 1], [32, 69, 3, 0], [35, 72, 1, 0], [36, 76, 6, 2], [42, 74, 2, 0], [44, 72, 4, 0], [48, 71, 6, 1], [54, 69, 2, 0], [56, 67, 2, 0], [58, 66, 2, 0], [60, 63, 4, 0]];
function ksBuf(midi) { const k = 'ks' + midi; if (cache[k]) return cache[k]; const f = mtof(midi), Np = Math.round(SR / f), len = Math.floor(SR * 2), b = mkBuf(len), d = b.getChannelData(0); let pr = 0; for (let i = 0; i < Np; i++) { pr = pr * 0.35 + (Math.random() * 2 - 1) * 0.65; d[i] = pr; } const pick = Math.max(1, Math.round(Np * 0.12)); for (let i = Np - 1; i >= pick; i--) d[i] -= 0.7 * d[i - pick]; for (let i = Np; i < len; i++) d[i] = 0.9975 * (0.55 * d[i - Np] + 0.45 * (d[i - Np - 1] || 0)); let pk = 0; for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(d[i])); for (let i = 0; i < len; i++) d[i] *= 0.9 / pk; b._tune = f / (SR / (Np + 0.45)); return cache[k] = b; }
function makeMusic(c) {
  const M = {}; M.vol = G(c, A.music); M.vol.connect(MIX.out); M.bus = G(c, 0.0001); M.bus.connect(M.vol); M.duck = G(c, 1); M.duck.connect(M.bus);
  ['drums', 'bass', 'pad', 'arp', 'lead'].forEach(l => { M[l] = G(c, 1); });
  M.drums.connect(M.bus); M.bass.connect(M.duck); M.pad.connect(M.duck); M.arp.connect(M.bus); M.lead.connect(M.bus);
  send(M.drums, MIX.room, 0.12); send(M.pad, MIX.hall, 0.5); send(M.arp, MIX.hall, 0.3); send(M.lead, MIX.slap, 0.45); send(M.lead, MIX.hall, 0.25);
  M.bassIn = G(c, 1); chain(M.bassIn, shaper(c, 'crunch', 3), M.bass); M.arpIn = G(c, 1); chain(M.arpIn, shaper(c, 'crush', 8), M.arp); M.leadIn = G(c, 1); chain(M.leadIn, shaper(c, 'crunch', 2.6), F(c, 'lowpass', 4200), M.lead);
  return M;
}
function kick(c, M, t, v = 1) { const o = O(c, 'sine', 150), g = G(c, 0); sweep(o.frequency, t, 155, 42, 0.09); env(g.gain, t, 0.001, v, 0.4); chain(o, g, M.drums); play(o, t, 0.45); const d = M.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(0.35, t, 0.004); d.setTargetAtTime(1, t + 0.03, 0.06); }
function snare(c, M, t, v = 1) { const n = N(c, 'white', t, 0.25), bp = F(c, 'bandpass', 1900, 0.7), g = G(c, 0); env(g.gain, t, 0.001, 0.5 * v, 0.18); chain(n, bp, g, M.drums); send(g, MIX.hall, 0.4 * v); }
function hat(c, M, t, v) { const n = N(c, 'white', t, 0.06), hp = F(c, 'highpass', 7500), g = G(c, 0); env(g.gain, t, 0.001, 0.2 * v, 0.03); chain(n, hp, g, M.drums); }
function bassNote(c, M, t, midi, d) { const f = mtof(midi), s = O(c, 'sawtooth', f), sub = O(c, 'sine', f / 2), lp = F(c, 'lowpass', 1000, 5), g = G(c, 0); sweep(lp.frequency, t, 1400, 170, d * 0.9); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d); chain(s, lp, g, M.bassIn); chain(sub, G(c, 0.9), g); play(s, t, d + 0.02); play(sub, t, d + 0.02); }
function padChord(c, M, t, notes, d) { const lp = F(c, 'lowpass', 700, 1.5), g = G(c, 0); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.15, t + 0.5); g.gain.setValueAtTime(0.15, t + d - 0.1); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.8); notes.slice(0, 3).forEach((n, i) => { const o = O(c, 'sawtooth', mtof(n - 12)); o.detune.value = i % 2 ? -8 : 8; o.connect(lp); play(o, t, d + 0.9); }); chain(lp, g, M.pad); }
function arpNote(c, M, t, midi, v, cut) { const o = O(c, 'square', mtof(midi)), lp = F(c, 'lowpass', cut, 6), g = G(c, 0); env(g.gain, t, 0.002, 0.08 * v, 0.1); chain(o, lp, g, M.arpIn); play(o, t, 0.15); }
function leadNote(c, M, t, midi, d, bend) { const b = ksBuf(midi), s = c.createBufferSource(); s.buffer = b; const r = b._tune; if (bend) { s.playbackRate.setValueAtTime(r * Math.pow(2, -bend / 12), t); s.playbackRate.exponentialRampToValueAtTime(r, t + 0.14); } else s.playbackRate.value = r; const g = G(c, 0); g.gain.setValueAtTime(0.5, t); g.gain.setValueAtTime(0.5, t + d); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.12); chain(s, F(c, 'peaking', 2600, 1.5, 6), F(c, 'highpass', 90), g, M.leadIn); s.start(t); s.stop(t + d + 0.15); }
function musicStep(c, M, step, t) {
  const st = step % LOOP, bar = Math.floor(st / 16), s = st % 16, ch = bar % 4, I = A.intensity;
  if (I >= 1) { if ([0, 7, 10].includes(s)) kick(c, M, t, s === 0 ? 1 : 0.85); if (s === 4 || s === 12) snare(c, M, t, 1); hat(c, M, t, s % 4 === 2 ? 1 : 0.4); }
  else if (s === 0 && bar % 2 === 0) kick(c, M, t, 0.6);
  if (s % 4 === 0) bassNote(c, M, t, ROOT[ch], STEP * 1.8);
  if (I >= 1 && (s % 4 === 2 || s % 4 === 3)) bassNote(c, M, t, ROOT[ch], STEP * 0.9);
  if (s === 0) padChord(c, M, t, CH[ch], STEP * 16);
  if (I >= 1 || s % 2 === 0) { const pat = [0, 2, 1, 3, 2, 1, 3, 2]; arpNote(c, M, t, CH[ch][pat[s % 8]] + 24, s % 4 === 0 ? 1 : 0.6, 900 + 1500 * (0.5 + 0.5 * Math.sin(st / LOOP * Math.PI * 4))); }
  if (st >= 64 && I !== 1) { for (const n of LEAD) if (n[0] === st - 64) leadNote(c, M, t, n[1] - 12, n[2] * STEP, n[3]); }
}
export function music(on) {
  if (!AC) return;
  const g = MUS.bus.gain, t = AC.currentTime;
  if (!on) { if (musTimer) { clearInterval(musTimer); musTimer = null; } g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.0001, t + 0.8); return; }
  if (musTimer) return;
  g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(0.85, t + 1.5);
  musStep = 0; musNext = 0;
  const sched = () => { if (AC.state !== 'running' || document.hidden) return; if (musNext < AC.currentTime + 0.02) musNext = AC.currentTime + 0.06; let n = 0; while (musNext < AC.currentTime + 0.3 && n++ < 4) { musicStep(AC, MUS, musStep, musNext); musStep++; musNext += STEP; } };
  musTimer = setInterval(sched, 40);
}
