# Progress log

Newest first. Each pass: what changed, how it was checked, and what's next. The forward plan lives in [ROADMAP.md](ROADMAP.md).

## Pass 1: first playable (2026-12-09)

**Delivered**: the whole game loop in one HTML file. 3D bridge with six working desks, simultaneous turns, encounters with control-driven puzzles, hex combat, mining, ports, contracts, factions with memory, four stake arcs with endings, permadeath crew and memorial, solo AI crew with station hopping, WebRTC co-op with copy-paste codes and an optional relay, save codes, synthesized audio, Art Lab. Full list in ROADMAP.md.

**Includes PR 2** (dice cups and roll readout, merged into this branch): dice cups on every desk and the PASS/FAIL/CRIT/BUST banner are implemented.

**Spec changes made while building** (all reflected in `docs/bryn-asset-spec.md` v2.2):
- Commander desk gained `ctl_toggle_resolve` (spend Resolve on rerolls).
- Every desk gained a `seat_operator` empty.
- New set-piece slots: `setpiece_passage`, `setpiece_lifepod`, `setpiece_furnace_ruin`, `setpiece_canister_drift`, `setpiece_ion_squall`, `setpiece_frost_cloud`.

**Design decisions taken in code** (not yet reviewed by Ben):
- Power is in pips: reactor 2 to 10, each bus 0 to 4. Reactor above 6 adds heat. Shields per face = shield pips + 1, the chosen face doubled.
- Helm plots by tapping a destination hex; the path is greedy within throttle steps and can turn one notch per step; the rudder turns at the end of the turn.
- One d20 roll per weapon per turn (shots multiply damage on a hit).
- An AI Commander executes when all human stations are ready; any player can plot a course or back an option.
- Players operate seats, not crewmembers: the crewmember at a seat does the rolling whoever is playing it.
- Supplies and fuel cost 1 each per jump; out of fuel you limp across for hull damage.

**Checks run**
- `node tools/sim.mjs 40` (all-AI runs): average sector about 4, about 22 jumps, about 2 crew deaths per run.
- Playwright smoke tests in portrait (390x844) and landscape (844x390): menu, new run, port, chart plotting, lifting the cover and pulling the execute lever by drag, encounters, six turns of combat from Tactical, Helm and Commander, no page errors.
- Multiplayer: host and guest in two browser contexts connected by invite/reply codes; the guest's plot and ready reached the host and the host's jump reached the guest.
- Art Lab: a `.glb` desk exported from Three.js loaded live; the missing-node report listed the right nodes and placeholders filled them.

**Not checked yet**: real phones, mobile data between two phones, frame rate on a mid-range phone.
