// Reference signaling relay for Dustwake (optional). About 40 lines; forwards invite/reply codes, never game data.
// Run anywhere with Node 18+:  npm i ws && node tools/relay-server.mjs   (listens on PORT, default 8787)
// Put it behind TLS (wss://) e.g. at wss://btgprojects.dev/dustwake/signal, then paste that URL in the game's Settings.
// Protocol (JSON text frames):
//   host -> relay  {t:'host', room}           registers a room code (6 chars)
//   guest -> relay {t:'join', room}           relay tells the host {t:'want', from:<guestId>}, or the guest {t:'nohost'}
//   either -> relay {t:'sig', to, data}       relay forwards {t:'sig', from, data} to the other side
// Rooms are forgotten when the host disconnects or after 2 hours idle.
import { WebSocketServer } from 'ws';
const wss = new WebSocketServer({ port: +process.env.PORT || 8787 });
const rooms = new Map(); const socks = new Map(); let seq = 0;
wss.on('connection', ws => {
  const id = 'c' + (++seq); socks.set(id, ws); ws.id = id; ws.seen = Date.now();
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    ws.seen = Date.now();
    if (m.t === 'host' && /^[A-Z0-9]{6}$/.test(m.room)) { rooms.set(m.room, id); ws.room = m.room; }
    else if (m.t === 'join') { const h = rooms.get(m.room); if (!h || !socks.has(h)) return ws.send(JSON.stringify({ t: 'nohost' })); socks.get(h).send(JSON.stringify({ t: 'want', from: id })); }
    else if (m.t === 'sig' && socks.has(m.to) && typeof m.data === 'string' && m.data.length < 20000) socks.get(m.to).send(JSON.stringify({ t: 'sig', from: id, data: m.data }));
  });
  ws.on('close', () => { socks.delete(id); if (ws.room && rooms.get(ws.room) === id) rooms.delete(ws.room); });
});
setInterval(() => { const cut = Date.now() - 2 * 3600e3; for (const [id, ws] of socks) if (ws.seen < cut) ws.terminate(); }, 60e3);
console.log('Dustwake relay on', wss.options.port);
