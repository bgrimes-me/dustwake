# Progress log

Newest first. Each pass: what changed, how it was checked, and what's next. The forward plan lives in [ROADMAP.md](ROADMAP.md).

## Pass 1.1: placeholder desks as Bryn's primitives (2026-12-10)

Bryn is now modelling from the code placeholders, so their layout, proportions and orientation were inspected close up and fixed.

**Fixed**
- Control panels sloped **away** from the operator on all six desks (`panel.rotation.x` had the wrong sign). They now rise toward the screens on a wedge, 17 degrees, facing the operator. Screens tilt back 8 degrees.
- The dice cup sat half off the panel corner; it and the mug now stand on a 13 cm front shelf. A natural 1 still rolls off the edge.
- Levers dipped through the panel at full travel; they now lean toward the operator at rest and tip away, in a short gate. Covers hinged on the near edge and flipped toward the operator; they are now hoods hinged on the far edge that lift away (the Execute hood covers the whole lever). Toggle bats, knob pointers (rest at the minimum, middle of the range straight ahead), rotary chicken-heads, tick marks, guard rails on guarded switches, slider slots running away from the operator.
- Main actions (Execute, Jump, throttle) moved left of centre so the landscape decision panel no longer hides them. Ready stays at the right end on every desk.
- **Axis conventions**: the spec said forward is +Y in Blender, but the glTF exporter maps Blender -Y to +Z. Desks now put the operator on +Z (Blender -Y, the Front view side, +X to the operator's right); `ctl_` `axis` is named in Blender local axes and every type has one fixed motion direction (spec 3.1). Controls now rotate and slide about their own local axis (quaternion), so rotated controls in Bryn's files move correctly.

**Added**: `tools/export-placeholders.mjs` writes `art/placeholders/*.glb` (six desks, bridge, dice cup, seven ships) with names, pivots and custom properties for Bryn to import. `tools/test/inspect.cjs` takes isolated close-ups of each desk from fixed cameras with controls at rest, half or full travel and the dice mid-roll. Debug: `__dbg.S` (scene state) and `S.camOverride`.

**Spec**: v2.3 (section 2 axes, 3.1 motion table, new 3.6 reference layout and starter files).

**Checks run**: close-ups of all six desks at rest, half and full travel, covers open, dice mid-hop; in-game portrait (390x844) and landscape (844x390) on every station; tap/drag picking of 12 controls across all desks in both orientations; every exported desk `.glb` loaded back through the Art Lab with no missing nodes and the same look; smoke tests (land/helm, port/commander) and the multiplayer test pass with no page errors.

![Before and after](img/before-after.png)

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
