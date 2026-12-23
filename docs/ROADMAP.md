# Dustwake roadmap

**Art (2026-12-22):** Dustbake bakes are the base game art (see `art/dustbake/README.md`). Next: captain's chair, bridge interior, re-bake Science/Engineer desks, shrink the page.

What each pass delivers, and what is planned next. Update this file at the end of every pass. The running history is in [PROGRESS.md](PROGRESS.md).

## Viewscreen pass (2026-12-11): encounters on the main viewer
- Any station can look out the window (◉ button, V key); the game glances out when something new appears.
- Encounter ships actually show now (a code bug hid them), fly in from the haze and turn side-on; miners and bounty marks get ships.
- Combat ships show fire, smoke and radiator heat; Bryn's `dmg_` meshes are revealed as hull drops.
- Hails put a CRT inset with the caller in the window.
- Detailed placeholders and starter files for the trading post, refinery rig, settlement hab, a new military picket station and the derelict.
- Still to do: combat ships are small at fight range in the look-out view (a zoom toward the target would help); glTF clips on set pieces; caller portraits.

## Pass 3 (2026-12-11): the control panel is the character sheet

Ben: *"Your control panel is your character sheet. Every new skill you get is an element you can place, rearrange. Screens, knobs, dials, levers."* Full design in design doc 8.4.
- **Panels are grids of elements**: 9x3 cells of 10 cm. Each station's base kit is a set of elements (the Execute lever and cover, the throttle, each power bus with its overload switch, each weapon's tick dial and arm switch, and so on), all movable.
- **36 skills**, six per role in three branches (Commander: Marshal, Dealer, Shepherd; Helm: Ace, Smuggler, Navigator; Engineer: Stoker, Tinker, Coolhand; Tactical: Gunslinger, Artillerist, Warden; Comms: Talker, Codebreaker, Spook; Science: Analyst, Medic, Prospector). One per level. Each adds a physical control: active ones are buttons, switches, levers and knobs you work each turn (some once per fight); passive ones are gauges and small screens with a live reading and a standing bonus. Each has a status lamp.
- **The crew sheet editor** (◫ in the top bar): drag elements on a top-down map of the panel, tap to read, stow skills in the drawer or mount them, learn from the branch tree. Portrait and landscape layouts, touch and mouse. The 3D desk rebuilds live. Locked mid-fight. Crewmates' sheets open read-only.
- **Per crewmember, in the save**: `skills` and `panel` on each roster entry, through save codes and across runs until death. Old saves migrate with picks waiting.
- **Seen by crewmates**: every desk shows the panel of the crewmember sitting at it; multiplayer snapshots carry it; skill effects print in the ticker.
- **AI crew** pick and mount their own skills on jumps and work the skill controls in fights.
- **Art contract v3.0**: desks are shells with a `pnl_grid` empty; 68 element files (`el_<id>.glb`) for Bryn, exported as starters; the Art Lab loads both live.
- All-AI sim (40 runs, two batches each): average sector reached about 4.5 with skills against about 3.7 before, fewer crew deaths. Veteran crews are noticeably stronger, as intended.

## Pass 2 (2026-12-10): content depth, heat combat, clarity, detailed placeholders

**Content**
- **About 110 encounters** (pass 1 had 18): 55 new events (card barges, high-noon standoffs, weddings, ice herds, preachers, deserters, assay fraud, frozen riders, beacon wars, rig fires, quarantines, cage storms, crew moments and more), reactions that only fire after earlier deeds, 12 stake beats, 7 chain finales and 4 contract arrival scenes. Encounters can require flags, deeds, attitude, cargo, scrip, injuries or stress, and some fire once per run. Docking at a new port, rig or settlement can start a dock scene first.
- **Four new stakes** (the convoy, the survey, the pilgrims, the strike) with 11 new endings, for eight in all.
- **Named mission givers**: three per faction in tiers (attitude 25 and 50 open the next, or a vouch after two good jobs), six manners, greetings that follow your record, done and failed counts, burned givers stop hiring. Each faction has a three-step **contract chain** with a hail for the next step, a finale scene and a reward. Jobs can be vetted by Science (Scan) or Comms (Read) to reveal complications. New contract types: escort, salvage, rescue, smuggle. A raiders' fence appears at ports once you're tolerated.
- **Comms glyph puzzles**: three alien peoples (motes, the Remnant, the loomers), each with a fresh 12-word glyph language and word order per run; overheard phrases on the pad; compose a reply with the knob, RESPOND and HAIL; meaning decides the outcome; learned words carry through the run.
- **Science deduction bench**: suspects against four sensor modes; scan columns, read clues, select with the sweep knob, commit with no dice.
- Two alien factions added (the Remnant, the loomers).

**Combat (Ben's redesign): heat replaces shields**
- Energy weapons pile heat on the target and warm the shooter; kinetic rounds do hull damage (blunted by armour) and, beyond their speed, **fly** to an aim hex and can be dodged; homing torpedoes re-aim for a few turns, can be shot down by flak or decoyed by a probe.
- Radiators bus on the Engineer's sliders vents heat; radiator vanes on Tactical's knob halve energy heat on one face; heat cap, running hot (-2 to fire and scans), overheat burns hull and cargo; coolant canisters for big purges (sold at ports, salvaged).
- Enemies have heat too: they hold fire when hot, hang back to vent, cook, break off and surrender.
- Scopes show rounds in flight, their dotted tracks and the pulsing red aim hex; the 3D view shows torpedoes and slugs flying. New weapons: scorch projector, sunlamp array. Enemy loadouts reworked.

**Clarity (Ben: "I'm not sure how to progress")**
- Every control explains itself on hover (mouse) or long press (touch): current value plus what it does in this situation.
- A turn-flow strip under the crew bar: situation and turn number, PLAN, READY, EXECUTE, RESOLVE with the current phase lit, who the turn waits on, and the next step for your station.
- An EXECUTE button on the Commander's card (same as the lever). The AI Helm plots a jump when nobody flies, so a lone player at any station can always move on. Open jobs show under the map card with jumps to go and jumps left.
- Dials follow a sideways drag; sliders and levers an upward drag. The Execute lever was shortened so it no longer pokes through its closed cover.

**Placeholder models (Bryn's primitives)**
- Desks dressed per station (spec section 4): cabinets with doors, louvres, nameplates, CRT hoods, lamps, cable runs, plus the Commander's brass and voice pipe, Helm's chart wings and gyro-compass, Engineer's pipes, valves, dials and tank, Tactical's armour and hazard edge, Comms' patch bay and headset, Science's instrument rack and sample jar.
- Bridge room: deck plates and grating, the Commander's dais with steps and side rails, ceiling beams, conduit and caged lights, a heavy window frame with struts and bolts, ribbed walls with valve pipes, a hatch with lockers, a coffee station and cargo in the back corner.
- A proper chair, four dice cups, a mug, a frost-cage canister; eight ships with radiator panels, guns, engines and every `hp_`/`eng_`/`cmp_` empty (the tug tows six canisters); torpedo and slug models; seven new set pieces (card barge, rock lane, Remnant vault, loomer, pirate radio, convoy, wreck field).
- Static parts are merged into one mesh per material at load. Desks 2,100 to 3,800 triangles, bridge about 4,400. 31 starter `.glb` files in `art/placeholders/`. Spec v2.4.

## Pass 1 (2026-12-09): first playable. What it accomplishes

**Build**: one self-contained file, `dist/dustwake.html` (about 790 KB with Three.js inlined). Source modules in `src/`, built with `npm run build` (esbuild).

**The bridge (3D)**
- Real-time low-poly 3D in Three.js, rendered into a low-resolution target (360 px on the short side by default, "Crunch" setting 180 to 540) and scaled up with hard pixels, plus an optional ordered-dither pass.
- One bridge room with six desks in a horseshoe facing a big window. Space outside is real 3D: stars, tinted nebula haze per sector, a planet, set pieces per encounter, enemy ships, tracers, explosions and hit flashes, red-alert light in combat.
- Every desk is a placeholder built in code with Bryn's node names (`ctl_`, `scr_`, `lmp_`, `ndl_`, `bar_`, `cam_`, `dice_`, `seat_`). Controls work by touch and mouse: knobs and sliders drag, rotaries tap or drag, toggles and covers flip, buttons press, levers pull. Each control has an enlarged invisible touch box. Placeholder desks follow the reference layout in spec 3.6 (panel sloped toward the operator, fixed motion directions per control type) and export as starter `.glb` files for Bryn (`art/placeholders/`, `node tools/export-placeholders.mjs`).
- Each desk has a live main screen (240x160) and aux screen (128x96) drawn on canvases, and tapping the main screen leans in (scope view) so you can plot, target or repair on it.
- Portrait and landscape both work: separate camera poses, and in portrait the 3D view shrinks above the context card so the desk stays visible.
- Dice cups on every desk: the d20 hops out and lands for that station's rolls; the roll readout banner (PASS, FAIL, CRIT, BUST with colour and icon) prints on that station's screen and folds into a roll log on the aux screen; everyone's rolls also show in the ticker.

**Roles and turns**
- Six stations: Commander (execute lever with safety cover, orders dial for +2, resolve switch for rerolls, ready board, resolve gauge), Helm (throttle, rudder, evasive, jump spool + covered jump button, hex plotter), Engineer (reactor dial, five power sliders, five overload switches, purge, heat needle, damage control by tapping the schematic), Tactical (four arm switches, four fire-tick rotaries, shield-facing knob, targeting grid with system aiming), Comms (frequency knob, band switch, hail, respond, broadcast, jammer), Science (sweep knob, mode switch, scan, probe).
- Simultaneous planning, a READY toggle per station (can be flipped back), Commander executes; un-ready stations make the lever warn and need a second pull. An AI Commander pulls the lever once every human is ready.
- Live intents: Helm's planned path with tick numbers appears on Tactical, Commander and Science screens; Tactical's fire ticks show as rings on that path; Engineer sees each station's power demand in red on the bus; the Commander sees the ready board.
- Over-budget power is cut in a fixed priority order.
- Folding: if a station has no crewmember at all, its checks fold to another station at -1 (Tactical folds to Helm with one weapon per turn).

**Game loop**
- Roguelike runs through sectors of the nebula ("the Reach"), each a node graph of 10 to 20 systems: trading posts, refinery rigs, settlements, frost-cage clouds, unknown signals, contested space and the deep passage onward.
- Each jump costs fuel and supplies; frost-cage canisters lose stability over time, from heat, hits and hard jumps, and crack (hull damage, chain reactions).
- 18 hand-written encounters plus utility scenes, each a small state machine with station-specific options, d20 checks, costs, requirements, escalation clocks and outcomes. Puzzles use the real controls: a **signal lock** (Comms band switch + frequency knob), a **resonance** match (Engineer reactor + Science sweep), and **scans** that reveal hidden options.
- Four run Stakes (Baron's debt, the sealed crate, a bounty on a crewmember, a disputed claim), each a three-beat arc placed at each sector's deep passage, with 2 to 3 endings each. After an ending, the run continues endlessly.
- Hex combat with 4-tick simultaneous resolution, weapon arcs and ranges, timed fire, shield faces, system damage on both sides, enemy morale and fleeing, surrender by hail, emergency jumps, escaping off the edge, salvage. Seven enemy and neutral hulls. Enemy AI plans paths and fire ticks.
- Mining minigame in frost-cage clouds: Science finds the density peak, Engineer feeds and cools the coil, Helm holds station; overheat the coil for three turns and the cloud becomes a blast furnace. Claim jumpers can interrupt.
- Ports: market (fuel, supplies, parts, probes, sell frost-cage by grade and stability, refine at rigs), dock (hull and system repairs, weapons, nine modules), crew (doctor, shore leave, hiring), contract board (deliveries, fragile cargo, bounties, surveys, passage, each with possible hidden complications), and a bar with rumors drawn from your own deeds.
- Eight generated factions per run with attitudes, deeds, allies and rivals; word spreads to allies and rivals a couple of jumps later; vengeful factions send hunters; hostile ports refuse you.
- Crew: four original species, levels and XP, 16 traits (boons and quirks) that modify checks, stress, injuries, permanent death and a memorial. If the ship is destroyed, crew roll for escape pods; survivors carry into the next run.

**Co-op**
- Solo with AI crew in every other seat, hopping between stations by tapping the crew strip.
- Host-authoritative peer-to-peer WebRTC (one host, up to 5 guests, one per station). No server needed: the host makes an invite code, the guest pastes it and sends back a reply code. An optional relay URL in Settings swaps codes automatically by 6-letter room code; the reference relay is `tools/relay-server.mjs` (see [relay.md](relay.md)). Guests' stations become AI when they drop.

**Saves**: autosave to localStorage after every resolution and port action; export as a `BTGSAVE1:` code (deflate + base64url + checksum) to copy or download; import by paste or file. The host's save is the real one.

**Audio**: all synthesized with Web Audio, ported from the sampler: six-shooter shots, coil lance, torpedo, flak, hull hits through the hull bus, full explosions, console clicks per control type, dice rattle, jump spool, scan, canister crack, alarm, ambience bed with hull creaks, and the "Dead Reckoning" music loop with a combat intensity layer.

**Other**: main menu and pause menu with Fullscreen (with iPhone Add to Home Screen instructions), credit line on main menu, pause menu and save screen; settings (name, crunch, dither, reduce motion, sound, volumes, relay URL); ship's log; roster and memorial; how-to-play; Art Lab (drop `.glb` by slot name, live swap, missing-node report, triangle budget, crunch and dither controls, stored on the device).

**Balance check**: `node tools/sim.mjs 40` plays whole runs with every seat on AI. At the end of pass 1: average sector reached about 4, about 22 jumps per run, about 2 crew deaths per run, and an ending reached in about a third of runs. Human crews choosing routes and options should do better.

## Known gaps and rough edges after pass 1

- **Content depth** (after pass 2): about 110 encounters and 8 stakes. Still room for more echo chains, faction-specific events and conflicting-contract dilemmas.
- **Combat balance** (after pass 2): the all-AI sim loses about a fifth of fights; AI gunners rarely land long-range kinetic rounds. Human crews should do better; tune after playtests.
- **Tutorial**: the turn-flow strip and tooltips explain the controls, but there is no guided first fight yet.
- **Crew** (after pass 3): skill trees live on the panel. Still no cross-training or per-player crew claiming (players operate seats; crew stay at their seats). Skill balance is first-pass: tune after playtests.
- **Tactical icons** on screens are triangles, not silhouettes from ship models.
- **Ship progression**: modules and weapons only; no hull upgrades.
- **Multiplayer**: tested host plus one guest in two browser contexts on one machine. Not yet tested across real phones on mobile data. No TURN server, so some carrier networks will fail to connect. No QR code yet. No reconnect-by-profile after a drop.
- **Artifact preview**: the claude.ai artifact sandbox blocks WebRTC and downloads, so multiplayer and "Download .btgsave" only work when the file is hosted normally (for example on btgprojects.dev or opened locally). Copy-code saves work everywhere.
- **Performance**: not yet measured on a mid-range phone. Static geometry is merged per material since pass 2; screens redraw at 4 Hz for other desks.
- **Controls on small phones**: knobs are small in portrait. A "lean in" close-up for the control panel (like the scope view) would help.
- **Animation**: crew figures and set pieces are static or simply spun; no glTF clips played yet.
- **Audio**: no positional audio; music has one tune.

## Next passes: planned

**Sharpen**
- Phone pass on real devices: frame rate, touch sizes, a lean-in view for the control panel, haptics on controls.
- First-run tutorial told through play (a quiet first sector with a guided first fight), replacing the help text.
- Balance pass with the sim plus human playtests; tune contract pay and port prices by depth.
- Better AI crew: personalities from traits, the Commander's AI posture setting (cautious, balanced, aggressive).

**Add**
- More encounters, echo chains and conflicting-contract dilemmas; more glyph peoples and bench puzzles.
- Talent trees, cross-training, crew claiming per player profile, crew portraits rendered from `cam_portrait`.
- Ship hulls you can buy or steal, with module transfer; the harvesting coil as a visible module.
- **Multiplayer pass (next)**: a Cloudflare Worker relay like Ben's other games, smooth and not janky (state deltas, interpolation, predicted local controls), QR codes, a TURN fallback, reconnect by profile, text pings on scopes, an optional planning timer.
- Art Lab: zip drop, orbit view, per-control test buttons, animation clip browser.

**Replace**
- Every placeholder model with Bryn's `.glb` files as they arrive (see `docs/bryn-asset-spec.md` section 10). The naming contract means no code changes are needed for desks, ships and set pieces.
- Code-drawn planets, stars and haze with Bryn's skies, planets and cloud textures.
- Triangle tactical icons with silhouettes generated from ship models.
