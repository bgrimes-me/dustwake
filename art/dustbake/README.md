# Dustbake pass: every placeholder, textured

`glb/` holds all 104 starter files re-textured by Dustbake (same slot names, same node names, same pivots; geometry is the placeholder's).
Style brief: old, beat-up, industrial, no wood; each station has its own paint (commander olive and brass, helm faded teal, engineer orange-red, tactical gunmetal with hazard stripes, comms dusty violet, science pale green enamel).

- Try it: `npm run build && node tools/build-art.mjs` then open `dist/dustwake-dustbake.html` (the art is packed into the page; shared atlases are stored once).
- Pipeline: `tools/dustbake/` (`sheets.py` defines the bakes, `driver.py` runs them: blender prep -> Dustbake -> blender apply). Small parts (controls) are baked together on a sheet and split back per part; moving `ctl_`/`ndl_` groups stay separate nodes. Screens, lamps, glass and emissive parts keep their placeholder meshes.
- `previews/`: Dustbake's own render per bake and in-game screenshots.
- Not wired into `npm run build`; `dist/dustwake.html` is unchanged apart from the pack hook in `main.js` and the space-art glow in `scene.js`.
