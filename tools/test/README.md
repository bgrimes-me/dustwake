# Test scripts

Run from the repo root after `npm run build`. They use the Playwright and Chromium preinstalled in Claude's cloud sessions
(`require('playwright')`); locally, `npm i -D playwright && npx playwright install chromium`.

- `node tools/sim.mjs 40`: headless balance sim. Plays 40 whole runs with every seat on AI and prints average depth, jumps, endings, crew deaths, distinct encounters, puzzle results, chains, contract types and combat stats (fights, losses, hull damage, projectile hits). Pure game logic, no browser.
- `node tools/test/smoke.cjs [land|port] [station]`: loads the built game, starts a run, forces a fight and plays 6 turns from the chosen station. Prints state per turn and any page errors; writes screenshots to /tmp.
- `node tools/test/viewscreen.cjs [land] [encounterIds...]`: starts encounters and a fight, checks what shows outside the window (ships, set piece, hail inset, damage fx) and screenshots the look-out view to /tmp/vs-*.png.
- `node tools/test/multiplayer.cjs`: two browser contexts, one hosts, one joins with invite/reply codes, then the guest plots and readies and the host executes a jump.
- `node tools/test/inspect.cjs [outdir] [roles] [views] [rest|mid|max|roll]`: isolated close-ups of each desk from fixed desk-local cameras (op, side, top, dice, close, wide), with every control pinned at rest, half or full travel (covers open), or the dice frozen mid-hop. Default outdir /tmp/insp.
- `node tools/test/puzzles.cjs`: plays a Comms glyph scene (composes a reply with the knob and RESPOND, checks it was understood) and a Science bench scene (scans by mode, selects with the sweep, commits). Screenshots to /tmp/pz-*.png.
- `node tools/test/sheet.cjs [land|port] [station]`: opens the crew sheet (the panel editor), learns skills, drags a skill element across the grid with the mouse, prints the crewmember's saved layout and checks for page errors. Screenshots to /tmp/dw-*-sheet*.png and /tmp/dw-*-desk.png.
