# Progress log

Newest first. Each pass: what changed, how it was checked, and what's next. The forward plan lives in [ROADMAP.md](ROADMAP.md).

## Viewscreen pass (2026-12-11)

Ben asked for external encounters to be visible on the main screen, like a starship's viewer.

**Found**: the window already drew combat ships, rounds, effects and 19 set pieces, but encounter ships never appeared (an `if`/`else` in `main.js` bound to the wrong branch), several scenes showed nothing, ships popped in, damage was invisible, and from most desk cameras the window was off screen.

**Changed**
- Look-out view (`scene.js` `setLookOut`, `cutaway`; ◉ button and V key in `ui.js`), framed for portrait and landscape; a tap returns to the desk.
- Ship arrivals, encounter-to-combat model handover, damage fire and smoke, `dmg_` reveal, radiator heat glow (`scene.js` viewscreen section).
- Hail inset (`setHail`), driven by `hailInfo` in `main.js` (giver, named faction, or unknown band).
- Placeholders: `station_post`, `rig_refinery`, `settlement_hab`, new `station_picket`, reworked `setpiece_derelict`; far set pieces get a little self-light.
- Spec section 11 and design doc 13a.

**Checks run**: new `tools/test/viewscreen.cjs` (11 encounters plus a damaged fight, portrait and landscape, no page errors); `smoke.cjs`; `node tools/sim.mjs 10`.

## Pass 3: the control panel is the character sheet (2026-12-11)

**Delivered**: Ben's pillar that a crewmember's station panel is their character sheet. New `src/js/skills.js` (grid, base elements, 36 skills, layouts, learning, AI picks) and `src/js/sheet.js` (the editor). Desks are now shells plus elements mounted on `pnl_grid` from the seated crewmember's layout. Details in ROADMAP.md and design doc 8.4; Bryn's spec is v3.0 (3.7, section 4, section 10).

**Design decisions taken in code** (awaiting Ben's review):
- One skill per level (levels 1 to 7 hold 0 to 6 skills), six skills per role in three branches of two; tier II needs tier I of its branch. A max-level crewmember gets all six, so the choice is order and layout, plus what to stow when the panel is full (it is for a veteran Engineer).
- Base controls are movable but can't be stowed. Skills can be stowed; a stowed skill does nothing.
- Skills work only at the owner's own station. Someone filling another seat gets that seat's plain kit.
- No rewiring or learning mid-fight. AI-held crew learn on jumps; human-held seats keep their picks until the player chooses (a green dot on ◫ and a toast on level-up).
- In multiplayer you rewire your own seat; the host may also fit out AI-held seats; solo players rewire anyone.
- The panel widened from 0.84 to 0.94 m to fit a 9x3 grid of 10 cm cells. In landscape the right third of the panel sits under the context card, as before, so skills auto-mount from the left.
- Passive skills are instruments with live readings (fuel, purse, stress, target, range, sensor power, hold, known glyph words) so even a passive skill is a thing on the desk that does something visible.

**Checks run**
- `node tools/sim.mjs 40`, twice with and twice without skills: depth 4.2 and 4.8 against 3.8 and 3.5; crew deaths 56 and 52 against 67 and 59.
- New `tools/test/sheet.cjs` in landscape (844x390) and portrait (390x844): learned four Engineer skills (the fourth went to the drawer: no room), dragged a skill element with the mouse to a new cell, the save and the 3D desk followed, no page errors.
- `tools/test/multiplayer.cjs` (extended): the guest Helm learned the Afterburner and moved it; the host's save and both 3D desks have it; the guest's attempt to rewire the host's Commander was refused.
- `smoke.cjs` (land/helm, port/commander) and `puzzles.cjs`: pass, no page errors. Close-ups of all six desks with every skill learned (`/tmp` screenshots): elements sit on the grid, gauges sweep, mini screens read.
- Art Lab: exported `desk_helm.glb` (shell), `el_hlm_burner.glb` and `el_throttle.glb` loaded back live with no missing nodes; the panel remounted on the loaded shell.

**Not checked yet**: real phones (drag feel on small screens), balance of individual skills with human crews.

## Pass 2: content depth, heat combat, clarity, detailed placeholders (2026-12-10)

Ben asked for a content depth and polish pass with detailed, accurate placeholder models; mid-pass he added the heat combat redesign, clearer controls and turn flow, horizontal dial drags and a shorter Execute lever. The full list is in ROADMAP.md (Pass 2).

**Design decisions taken in code** (not yet reviewed by Ben)
- Heat numbers: hauler heat cap 14, base vent 2, vent +1.5 per Radiators pip, +3 when that bus is overloaded, -2 per radiator damage; running hot at 70%; overheat burns hull 1 per point; coolant purge 8 (dry 5 plus a halved reactor next turn); 2 canisters to start, max 4, about 55 scrip.
- Energy hits do 1 hull per shot plus heat; kinetic volleys lose 2 to the hauler's riveted armour (minimum 1). Rounds beyond their speed fly; unscanned targets are led along their heading, scanned ones along their known plan. Repeater speed 3, broadside 3, cage cannon 2, torpedo 1 (homing, 3 turns).
- Radiator vanes replaced shield facing on Tactical's knob (half energy heat on that face).
- Enemy hit target raised from 12 to 13 to offset losing shields. Lancers now carry a coil lance and a scorch projector.
- Givers: 3 per faction; chain steps pay 1.25x; tier 2 and 3 pay 1.45x and 2x. Commander contract slots 3 plus half their level.
- The AI Helm plots a course when Helm is empty (players can re-plot). The Commander gets an EXECUTE button beside the lever.
- Save migration: old saves convert shields to radiators and gain heat cap, coolant and armour.

**Spec changes** (`docs/bryn-asset-spec.md` v2.4): `ctl_slider_shields` -> `ctl_slider_radiators`, `ctl_knob_shields` -> `ctl_knob_vanes`, `cmp_shields` -> `cmp_radiators`; new slots `proj_torpedo`, `proj_slug`, seven set pieces, `ship_hauler` starter; what each placeholder desk shows now.

**Checks run**
- `node tools/sim.mjs 40` (all AI): average sector 3 to 3.5, about 22 to 26 jumps, 7 endings in 40 runs, about 92 distinct encounters seen, deduction 57 right and 2 wrong, glyphs understood 16 times with none garbled, 8 to 11 contract chains finished. Combat: about 120 fights, a fifth lost.
- Playwright: `smoke.cjs` (landscape and portrait, combat from Tactical and Commander) and `puzzles.cjs` (glyph reply "WE GIVE PEACE" understood; bench suspect picked) with no page errors; hover tooltips and sideways dial drag checked; desk close-ups, the bridge room, ships and every new set piece rendered with no errors. Triangle counts within the spec budgets.

**Not checked yet**: real phones; multiplayer across devices (next pass).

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

## Dustbake art pass (2026-12-22)
- All 104 placeholder slots (6 desk shells, 68 control elements, ships, stations, set pieces, props, bridge, chair) baked through Dustbake: old, beat-up industrial, no wood, per-station palettes. Files in `art/dustbake/glb`, scripts in `tools/dustbake`.
- The art is the base game: `npm run build` packs it into `dist/dustwake.html` (about 24 MB, shared atlases stored once). Placeholders remain as fallbacks only.
- Loaded space art gets an emissive glow so it reads against black. Known rough spots: Science and Engineer desk colour, bridge/hauler/yacht/props/chair still first-pass bakes, page size, no phone testing.
