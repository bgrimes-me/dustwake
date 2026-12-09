// Multiplayer: host-authoritative WebRTC data channels, star topology (host <-> each guest).
// Signaling with no server: the host makes an invite code, the guest answers with a reply code (copy/paste or share link).
// Optional relay: if a relay URL is set (wss://...), codes are swapped automatically through it (see docs/relay.md).
import { packText, unpackText } from './save.js';
import { uid } from './util.js';

const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
export const NET = { role: 'solo', peers: {}, hostPc: null, hostCh: null, onMsg: null, onPeer: null, onStatus: null, relay: null, room: null, pending: {} };

function waitIce(pc, ms = 4000) { return new Promise(res => { if (pc.iceGatheringState === 'complete') return res(); const t = setTimeout(res, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); }); }
const status = s => NET.onStatus && NET.onStatus(s);
function wire(ch, id) {
  ch.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } NET.onMsg && NET.onMsg(m, id); };
  ch.onclose = () => { if (NET.role === 'host') { delete NET.peers[id]; NET.onPeer && NET.onPeer('leave', id); } else { status('Lost the host. The run is safe in the host\'s save.'); NET.onPeer && NET.onPeer('hostlost'); } };
}
export function supported() { return typeof RTCPeerConnection !== 'undefined'; }

// ---- host ----
export async function hostInvite() {
  NET.role = 'host'; const id = uid();
  const pc = new RTCPeerConnection({ iceServers: ICE });
  const ch = pc.createDataChannel('dw', { ordered: true });
  NET.pending[id] = { pc, ch };
  ch.onopen = () => { NET.peers[id] = { pc, ch, name: '?' }; delete NET.pending[id]; wire(ch, id); NET.onPeer && NET.onPeer('join', id); };
  await pc.setLocalDescription(await pc.createOffer()); await waitIce(pc);
  const code = await packText(JSON.stringify({ i: id, s: pc.localDescription.sdp }), 'DWINV');
  return { id, code };
}
export async function hostAccept(code) {
  const { tag, text } = await unpackText(code); if (tag !== 'DWANS') throw new Error('That is not a reply code. Ask your crewmate for the code their screen shows.');
  const m = JSON.parse(text); const p = NET.pending[m.i]; if (!p) throw new Error('This reply is for an old invite. Make a fresh invite.');
  await p.pc.setRemoteDescription({ type: 'answer', sdp: m.s });
}
export function send(id, msg) { const p = NET.peers[id]; if (p && p.ch.readyState === 'open') try { p.ch.send(JSON.stringify(msg)); } catch (e) { } }
export function broadcast(msg) { const s = JSON.stringify(msg); for (const id in NET.peers) { const p = NET.peers[id]; if (p.ch.readyState === 'open') try { p.ch.send(s); } catch (e) { } } }
export function peerCount() { return Object.keys(NET.peers).length; }

// ---- guest ----
export async function guestAnswer(code) {
  const { tag, text } = await unpackText(code); if (tag !== 'DWINV') throw new Error('That is not an invite code.');
  const m = JSON.parse(text); NET.role = 'guest';
  const pc = new RTCPeerConnection({ iceServers: ICE }); NET.hostPc = pc;
  pc.ondatachannel = e => { NET.hostCh = e.channel; e.channel.onopen = () => { status('Connected to the host.'); NET.onPeer && NET.onPeer('connected'); }; wire(e.channel, 'host'); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') status('Could not connect directly. Try the same Wi-Fi, or set a relay in Settings.'); };
  await pc.setRemoteDescription({ type: 'offer', sdp: m.s });
  await pc.setLocalDescription(await pc.createAnswer()); await waitIce(pc);
  return packText(JSON.stringify({ i: m.i, s: pc.localDescription.sdp }), 'DWANS');
}
export function toHost(msg) { if (NET.hostCh && NET.hostCh.readyState === 'open') try { NET.hostCh.send(JSON.stringify(msg)); } catch (e) { } }

// ---- optional relay (pluggable URL). Protocol in docs/relay.md ----
const ROOM_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function roomCode() { let s = ''; for (let i = 0; i < 6; i++) s += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)]; return s; }
export function relayHost(url, room) {
  NET.role = 'host'; NET.room = room;
  const ws = new WebSocket(url); NET.relay = ws;
  ws.onopen = () => { ws.send(JSON.stringify({ t: 'host', room })); status(`Room ${room} open on the relay.`); };
  ws.onmessage = async e => { const m = JSON.parse(e.data); if (m.t === 'want') { const inv = await hostInvite(); ws.send(JSON.stringify({ t: 'sig', to: m.from, data: inv.code })); } else if (m.t === 'sig') { try { await hostAccept(m.data); } catch (x) { } } };
  ws.onerror = () => status('Relay unreachable. Use invite codes instead.');
}
export function relayJoin(url, room) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url); NET.relay = ws;
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', room }));
    ws.onmessage = async e => { const m = JSON.parse(e.data); if (m.t === 'sig') { try { const ans = await guestAnswer(m.data); ws.send(JSON.stringify({ t: 'sig', to: m.from, data: ans })); res(); } catch (x) { rej(x); } } else if (m.t === 'nohost') rej(new Error('No game with that code.')); };
    ws.onerror = () => rej(new Error('Relay unreachable.'));
  });
}
export function leave() { for (const id in NET.peers) try { NET.peers[id].pc.close(); } catch (e) { } NET.peers = {}; if (NET.hostPc) try { NET.hostPc.close(); } catch (e) { } NET.hostPc = null; NET.hostCh = null; if (NET.relay) try { NET.relay.close(); } catch (e) { } NET.relay = null; NET.role = 'solo'; }
