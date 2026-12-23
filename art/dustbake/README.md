# Dustbake pass: every placeholder, textured

`glb/` holds all 104 starter files re-textured by Dustbake (same slot names, same node names, same pivots; geometry is the placeholder's).
Style brief: old, beat-up, industrial, no wood; each station has its own paint (commander olive and brass, helm faded teal, engineer orange-red, tactical gunmetal with hazard stripes, comms dusty violet, science pale green enamel).

- These are the game's art, not a texture pack: `npm run build` packs `glb/` into `dist/dustwake.html` (shared atlases are stored once). A slot with no file here falls back to the code placeholder in `js/models.js`, to be replaced by a Dustbake bake.
- Pipeline: `tools/dustbake/` (`sheets.py` defines the bakes, `driver.py` runs them: blender prep -> Dustbake -> blender apply). Small parts (controls) are baked together on a sheet and split back per part; moving `ctl_`/`ndl_` groups stay separate nodes. Screens, lamps, glass and emissive parts keep their placeholder meshes.
- `previews/`: Dustbake's own render per bake and in-game screenshots.
- The page loads the pack at boot (`main.js`); space art gets an emissive glow in `scene.js`. The Art Lab can still override any slot.
