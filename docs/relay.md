# Multiplayer signaling

Dustwake is host-authoritative peer-to-peer: the host's browser runs the game and owns the save, and each guest connects to the host over a WebRTC data channel. Game traffic never touches a server. The only thing that has to travel between players before they connect is a pair of short codes.

## Without any server (works today)

1. Host: Pause menu (or main menu) > **Host a crew** > **Make an invite code**. Copy it (or the invite link, which opens the join screen with the code filled in) and send it to a friend any way you like.
2. Guest: **Join a crew**, paste the invite, pick a name and a preferred station, tap **Make my reply code**, and send that reply back.
3. Host pastes the reply and taps **Connect**. The guest lands on the bridge at their station.

One invite seats one guest; make a fresh invite for each. Codes are `DWINV1:`/`DWANS1:` plus a checksum and the compressed WebRTC session description.

STUN servers: Google and Cloudflare public STUN. There is **no TURN** server yet, so some mobile carriers and strict networks can't connect directly. Same Wi-Fi works best.

## With a relay (optional, pluggable)

Set **Settings > Relay URL** to a `wss://` address. The host gets **Open a relay room**, which shows a 6-character room code; guests type the room code instead of swapping invite and reply codes. The relay only forwards those same codes and forgets them.

Reference server: `tools/relay-server.mjs` (Node + `ws`, about 40 lines). Protocol, JSON text frames:

| Direction | Message | Meaning |
|---|---|---|
| host -> relay | `{t:'host', room}` | Register a room code |
| guest -> relay | `{t:'join', room}` | Relay sends the host `{t:'want', from}`, or the guest `{t:'nohost'}` |
| either -> relay | `{t:'sig', to, data}` | Relay forwards `{t:'sig', from, data}` |

The host answers each `want` with a fresh invite code; the guest replies with its answer code. Rooms expire when the host disconnects or after 2 hours idle.

**Open decision (Ben)**: where to run it on btgprojects.dev (Cloudflare Worker with a Durable Object, or a small Node server), and which TURN provider to add.

## In-game messages (data channel)

Guest -> host: `hello{name, pid, pref}`, `act{a}` (any game action; the host checks that `plan`/`ready` come from the seat holder and `execute` from the Commander), `hop{role}`, `ping{from}`.
Host -> guest: `welcome{role}`, `state{G, seats, players}` (full snapshot, throttled to about 6 per second, only when changed), `ping{from}`, `full`.
Each resolution's events ride inside the state (`run.ev` with `run.evseq`), and every client animates them locally.
