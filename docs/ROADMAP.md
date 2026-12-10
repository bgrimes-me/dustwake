# Dustwake roadmap

What each pass delivers, and what is planned next. Update this file at the end of every pass. The running history is in [PROGRESS.md](PROGRESS.md).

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

- **Content depth**: 18 encounters and 4 stakes is a solid start, not 20+ hours. Repeats show up within two sectors. This is the biggest lever for the next passes.
- **Glyph grammar and deduction puzzles** (design doc 6.3) are not built yet; only signal lock and resonance are.
- **Mission givers** are factions, not named characters with their own memory and contract chains; no vouching or giver tiers yet.
- **Contracts**: no Science/Comms vetting of hidden complications before signing; no conflicting-contract dilemmas.
- **Crew**: no talent trees, cross-training or per-player crew claiming (players operate seats; crew stay at their seats).
- **Tactical icons** on screens are triangles, not silhouettes from ship models.
- **Ship progression**: modules and weapons only; no hull upgrades.
- **Multiplayer**: tested host plus one guest in two browser contexts on one machine. Not yet tested across real phones on mobile data. No TURN server, so some carrier networks will fail to connect. No QR code yet. No reconnect-by-profile after a drop.
- **Artifact preview**: the claude.ai artifact sandbox blocks WebRTC and downloads, so multiplayer and "Download .btgsave" only work when the file is hosted normally (for example on btgprojects.dev or opened locally). Copy-code saves work everywhere.
- **Performance**: not yet measured on a mid-range phone. About 250 meshes, no merging; screens redraw at 4 Hz for other desks.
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
- 40+ more encounters, more stakes and endings, echo chains, faction-specific events, and named givers with tiers, vouching and contract chains.
- Glyph-grammar languages (Comms) and deduction grids (Science); persistent learned languages per run.
- Science/Comms vetting of contract complications before signing.
- Talent trees, cross-training, crew claiming per player profile, crew portraits rendered from `cam_portrait`.
- Ship hulls you can buy or steal, with module transfer; the harvesting coil as a visible module.
- Multiplayer: QR codes, the signaling relay on btgprojects.dev (decision pending: Cloudflare Worker or small Node server), a TURN fallback, reconnect by profile, text pings on scopes, an optional planning timer.
- Art Lab: zip drop, orbit view, per-control test buttons, animation clip browser.

**Replace**
- Every placeholder model with Bryn's `.glb` files as they arrive (see `docs/bryn-asset-spec.md` section 10). The naming contract means no code changes are needed for desks, ships and set pieces.
- Code-drawn planets, stars and haze with Bryn's skies, planets and cloud textures.
- Triangle tactical icons with silhouettes generated from ship models.
