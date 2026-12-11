// Saves: JSON -> deflate -> base64url, prefixed BTGSAVE1: with a checksum. Autosave to localStorage.
import { refreshSk } from './rules.js';
const KEY = 'dustwake.save.v1', PKEY = 'dustwake.profile', SKEY = 'dustwake.settings';
function b64u(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const b = atob(str), out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out; }
function sum(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
async function pipe(bytes, Stream, mode) { const s = new Blob([bytes]).stream().pipeThrough(new Stream(mode)); return new Uint8Array(await new Response(s).arrayBuffer()); }
export async function packText(text, tag = 'BTGSAVE') {
  const raw = new TextEncoder().encode(text);
  if (typeof CompressionStream !== 'undefined') { const z = b64u(await pipe(raw, CompressionStream, 'deflate')); return `${tag}1:${sum(z)}:${z}`; }
  const z = b64u(raw); return `${tag}0:${sum(z)}:${z}`;
}
export async function unpackText(code) {
  code = code.trim().replace(/\s+/g, '');
  const m = /^([A-Z]+)([01]):([0-9a-z]+):(.+)$/.exec(code); if (!m) throw new Error('That is not a save code.');
  if (sum(m[4]) !== m[3]) throw new Error('The code is damaged (checksum mismatch). Copy it again in full.');
  const bytes = unb64u(m[4]);
  const raw = m[2] === '1' ? await pipe(bytes, DecompressionStream, 'deflate') : bytes;
  return { tag: m[1], text: new TextDecoder().decode(raw) };
}
export async function exportSave(G) { return packText(JSON.stringify(G)); }
export async function importSave(code) {
  const { text } = await unpackText(code); const G = JSON.parse(text);
  if (!G || !Array.isArray(G.roster)) throw new Error('Save data is missing its roster.');
  return migrate(G);
}
export function migrate(G) {
  G.v = G.v || 1; G.memorial = G.memorial || [];
  for (const c of G.roster) { if (!Array.isArray(c.skills)) c.skills = []; if (c.panel === undefined) c.panel = null; } // pass 3: the panel is the character sheet
  const r = G.run;
  if (r && r.plans) for (const k of ['commander', 'helm', 'engineer', 'tactical', 'comms', 'science']) if (r.plans[k] && !r.plans[k].sk) r.plans[k].sk = {};
  if (r) { // pass 2: heat replaces shields; givers, languages, projectiles
    const s = r.ship;
    if (s.comps && s.comps.shields != null) { s.comps.radiators = s.comps.shields; delete s.comps.shields; }
    if (s.heatCap == null) s.heatCap = 14 + (s.shBonus || 0) * 2;
    if (s.coolant == null) s.coolant = 2; if (s.armor == null) s.armor = 2;
    delete s.shBonus;
    const pw = r.plans && r.plans.engineer && r.plans.engineer.power;
    if (pw && pw.shd != null) { pw.rad = pw.shd; delete pw.shd; }
    if (r.plans && r.plans.comms && !r.plans.comms.reply) r.plans.comms.reply = [];
    r.givers = r.givers || []; r.langs = r.langs || {}; r.flags = r.flags || {};
    if (r.combat) { r.combat.proj = r.combat.proj || []; r.combat.pn = r.combat.pn || 0; for (const e of r.combat.ships) { if (e.heat == null) e.heat = 0; if (!e.cap) e.cap = 12; if (!e.vent) e.vent = 3; if (e.comps && e.comps.shields != null) { e.comps.radiators = e.comps.shields; delete e.comps.shields; } } }
  }
  refreshSk(G);
  return G;
}
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } } };
let mem = null;
export function autosave(G) { const t = JSON.stringify(G); if (!ls.set(KEY, t)) mem = t; }
export function loadAuto() { const t = ls.get(KEY) || mem; if (!t) return null; try { return migrate(JSON.parse(t)); } catch (e) { return null; } }
export function loadProfile() { try { return JSON.parse(ls.get(PKEY)) || null; } catch (e) { return null; } }
export function saveProfile(p) { ls.set(PKEY, JSON.stringify(p)); }
export function loadSettings(def) { try { return Object.assign(def, JSON.parse(ls.get(SKEY)) || {}); } catch (e) { return def; } }
export function saveSettings(s) { ls.set(SKEY, JSON.stringify(s)); }
// Art overrides (Art Lab): IndexedDB, name -> ArrayBuffer
function idb() { return new Promise((res, rej) => { try { const r = indexedDB.open('dustwake-art', 1); r.onupgradeneeded = () => r.result.createObjectStore('glb'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); }
export async function artPut(name, buf) { try { const db = await idb(); await new Promise((res, rej) => { const tx = db.transaction('glb', 'readwrite'); tx.objectStore('glb').put(buf, name); tx.oncomplete = res; tx.onerror = rej; }); } catch (e) { } }
export async function artDel(name) { try { const db = await idb(); await new Promise(res => { const tx = db.transaction('glb', 'readwrite'); tx.objectStore('glb').delete(name); tx.oncomplete = res; }); } catch (e) { } }
export async function artAll() { try { const db = await idb(); return await new Promise(res => { const out = {}; const tx = db.transaction('glb'); const st = tx.objectStore('glb'); const rq = st.openCursor(); rq.onsuccess = () => { const c = rq.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); }; rq.onerror = () => res(out); }); } catch (e) { return {}; } }
