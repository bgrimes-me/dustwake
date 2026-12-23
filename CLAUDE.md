# Dustwake: orientation for Claude sessions

A co-op, turn-based starship bridge game (1 to 6 players, one per station) in crunchy low-poly 3D. Ben Grimes designs and builds with Claude; art is baked with Bryn Evans's Dustbake service. Read this, then `docs/ROADMAP.md` (what exists, what's next) and `docs/PROGRESS.md` (history).

## Ben's standing rules (from the project brief)
1. Ships as **one self-contained HTML file**, mobile-first (portrait and landscape), works on desktop.
2. Story told through gameplay, not exposition.
3. Easy save import/export; the host owns the save.
4. Complete, polished, deep; each pass must be complete and working.
5. Keep the design doc (`docs/design-doc.md`) and these docs current.
6. All names, places, ships, models original. No franchise terms.
7. Footer credit line, exactly: `2026 Bryn Evans and Ben Grimes · btgprojects · btgprojects.dev · All rights reserved · Built with Claude by Anthropic` (main menu, pause menu, save screen).
8. A Fullscreen button on the main menu and pause menu, with iPhone Add to Home Screen instructions.
Also: tokens are precious; placeholder art stays cheap because Bryn's models replace it. Audio is synthesized (no bleeps: dark synth with a western feel).

## Build and test
- `npm install` then `npm run build` -> `dist/dustwake.html` (commit the built file; it is the deliverable).
- `node tools/sim.mjs 40`: headless all-AI balance sim (pure logic).
- `tools/test/*.cjs`: Playwright smoke and multiplayer tests (see `tools/test/README.md`). In Claude cloud sessions Playwright and Chromium are preinstalled; launch Chromium with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader` for WebGL.
- Debug hooks in the page: `window.__dw` (session), `window.__dbg` (`startEncounter`, `startCombat`, `dispatch`, `ctlPos`, `loadArt`, `S` scene state; `S.camOverride` and `ctl.pin` are used by `tools/test/inspect.cjs` for close-ups).
- `node tools/export-placeholders.mjs` -> `art/placeholders/*.glb`: the placeholder models as Bryn's starter files. Re-run it whenever a placeholder desk, ship or the bridge changes.

## Code map (`src/`)
- `index.html`, `style.css`: shell and DOM overlay styles; the build inlines everything.
- `js/data.js`: all content tables (roles, species, traits, weapons, hulls, modules, factions, stakes, endings, contracts, givers' titles and manners, contract chains, rumors) and the first 18 **encounters**. Add content here first.
- `js/content/events.js`, `js/content/arcs.js` (gathered by `js/encounters.js`): the pass-2 encounters: events and reactions; stake beats, chain finales and contract arrival scenes.
- `js/skills.js`: **the panel is the character sheet** (pass 3): the 9x3 panel grid, base elements per station, the 36 skills (6 per role, 3 branches), layouts per crewmember (`c.skills`, `c.panel`), learning, AI picks. Effects are hooked where they act, via `hasSk`/`skRunVal` (rules.js, `run.skl` cache). `js/sheet.js`: the drag-and-drop panel editor overlay.
- `js/puzzles.js`: Comms glyph languages (words, glyph strokes, per-run languages, parse and learn) and the Science deduction bench.
- `js/rules.js`: crew lookup, d20 checks with modifier breakdowns, stress, injury, death, faction attitude, deeds, rumors.
- `js/combat.js`: hex arena, power and **heat** math (no shields: radiators vent, energy hits add heat, overheat burns), paths, kinetic projectiles that fly and can be dodged, enemy AI, crew AI for combat, 4-tick resolution.
- `js/game.js`: game state (`G`), run and sector generation, jumping and arrival, encounters engine, mining, ports, contracts, endings, run loss, crew AI outside combat, and `act()`, the reducer every action goes through.
- `js/kit.js`: primitive helpers and `mergeStatic` (bakes static parts into one mesh per material). `js/models.js`: the detailed placeholder models (desk dressing per station, bridge room, chair, ships, projectiles, set pieces, props).
- `js/scene.js`: Three.js renderer (low-res target + dither post), bridge, desk shells plus control elements mounted on `pnl_grid` from the seated crewmember's layout (`setDeskLayout`), binding of named nodes, space scene, ships, effects, dice cups, cameras, raycast picking, Art Lab loading.
- `js/screens.js`: canvas drawing for every desk's main and aux screens.
- `js/ui.js`: DOM HUD, the turn-flow strip and next-step line, menus, encounter decision panel, port, chart, log, saves, settings, multiplayer and Art Lab overlays.
- `js/main.js`: session, control bindings (`BIND`: desk control name -> plan field; `HELP`: what each control does, shown on hover or long press), input, host loop (AI crew, auto-execute), resolution playback, network glue, boot.
- `js/net.js`: WebRTC host/guest with copy-paste codes, optional relay. `js/save.js`: save codes, autosave, Art Lab storage. `js/audio.js`: Web Audio synthesis (from `docs/audio/audio-sampler.html`).

## How state flows
The host (or solo player) holds `G` (`{roster, memorial, run, ...}`, plain JSON). Every input becomes an action passed to `act(G, a, ctx)`. Guests send actions to the host and receive full snapshots. Each Execute resolves the turn and leaves an event list in `run.ev` (with `run.evseq`); clients animate those events (tracers, dice, banners, sounds). Plans per station live in `run.plans`; AI-held stations are filled by `aiPlan`.

## Art contract
The game art is baked with Dustbake (`art/dustbake/glb`, pipeline in `tools/dustbake/`, packed into the page by `npm run build`); code placeholders in `js/models.js` remain only for slots with no baked file yet. Art `.glb` files replace placeholders by slot name; interactive parts are found by node name. The contract is `docs/bryn-asset-spec.md` (section 3 for prefixes, section 4 per desk, section 10 for every slot the build loads). If you add a control or slot, update that spec in the same change. Desk frame: operator on +Z (Blender -Y), window -Z, +X = operator's right; `ctl_` axes are Blender local axes with fixed motion directions per type (spec 3.1, `AXIS`/`ROT_SIGN`/`MOVE_SIGN` in scene.js).

## Conventions
- Keep everything JSON-serializable in `G`; use the seeded RNG in `run.rng` for game logic (never `Math.random` in rules).
- Content text is short, in-world, and terse; no lore dumps.
- Update `docs/ROADMAP.md` and add a `docs/PROGRESS.md` entry at the end of each pass.
