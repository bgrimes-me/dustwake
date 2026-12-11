# Dustwake: Asset Spec for Bryn (3D)

From Ben and Claude. Version 3.0, 2026-12-11. Replaces the sprite-based v1. 2.1 added the frost-cage gold-rush assets (section 5.10). 2.2 syncs the spec with the first playable build: a resolve switch on the Commander desk, a `seat_operator` empty on every desk, new set-piece slots, and section 10, the full list of slots the build loads today. 2.3 makes the code placeholders your starting primitives: it fixes the Blender axis note (front is -Y, not +Y), names control axes in Blender terms with fixed motion directions (3.1), adds the reference desk layout and the starter `.glb` files (3.6), and turns the panels to slope toward the operator. **2.4 (pass 2)**: no shields in this setting any more. Ships shed heat through **radiators**, so `ctl_slider_shields` is now `ctl_slider_radiators`, `ctl_knob_shields` is now `ctl_knob_vanes` (radiator vane facing) and `cmp_shields` is now `cmp_radiators`. The placeholders are now detailed reference models (desk personalities, bridge room, chair, eight ships with radiator panels, torpedoes, seven new set pieces, four dice cups), all exported as starter files. New slots are in section 10. **3.0 (pass 3): the control panel is the character sheet.** Players now place and rearrange every control on their panel, and each skill a crewmember learns adds a new control. So a desk file is now a **shell** with a `pnl_grid` empty, and every control group is its own small **element** file (`el_<id>.glb`) that the game mounts on that grid. Read the new section 3.7; the element list is in section 4 and the slots in section 10.
We're following your lead: the game is **real-time 3D** (Three.js in the browser). Your crunchy look comes from rendering the scene at a low resolution and scaling it up with hard pixels, plus nearest-filtered low-res textures, exactly like your chair renders. You make models; the game lights, renders and animates them.

**Short version:** please start with **Tier 0** (section 6). That's the bridge room, the Commander, Helm and Engineer desk shells and their base elements (3.7), the control kit, the player ship, one enemy, and a sky. With those, the game looks like itself.

---

## 1. How the game uses your models

- One 3D **bridge** room. Six **desks** sit in a horseshoe facing a big **window** (the viewscreen). Each player's camera sits behind their own desk, looking over the controls at the window. Crewmates are visible at their desks to the sides.
- Outside the window is real 3D space: ships, planets, asteroids, encounter set pieces.
- The game renders at about **640x360** (landscape) or **360x640** (portrait) and upscales with hard pixels. A "Crunch" slider can go lower (480x270, 320x180). You can tune it yourself in the Art Lab.
- **Screen contents** (radar, grids, text) are drawn by the game onto your screen meshes. You model the housing and the glass.
- **Controls are separate named parts** inside each desk model. The game finds them by name and moves them (turns knobs, pulls levers, lights lamps). The names are the contract between your files and the code (section 3).

## 2. Global rules

| Rule | Value |
|---|---|
| Tool / export | Blender -> glTF 2.0 Binary (`.glb`). Include: custom properties, animations. Textures embedded. Apply transforms. No cameras or lights exported (use empties named as below instead). |
| Units / axes | 1 unit = 1 metre, Z up in Blender (the glTF exporter converts to +Y up). **Front = -Y in Blender**, the side Blender's Front view (numpad 1) shows; the exporter turns it into +Z, which is what the game reads. Ships: nose toward -Y. Characters and chairs: face -Y. Desks: the operator sits on the -Y side, so Front view shows a desk as its operator sees it, with the screens and the window behind it toward +Y, and +X to the operator's right. Bridge: the window wall is toward +Y. |
| Origins | Ships, set pieces, planets: center of the object. Desks, props, characters: on the floor, centered. Every control: **at its pivot** (see 3.2). |
| Textures | PNG, power-of-two, **small**: 32 to 256 px (512 max for the bridge room atlas). Game uses nearest filtering, so keep texels chunky like your chair. One texture atlas per model if you can. Emissive maps welcome (lamps, screen glow). No normal maps needed. Vertex colors OK. |
| Materials | 1 to 3 per model (each material is a draw call on phones). Principled BSDF base color + emissive is all the game reads; roughness/metal is used loosely. |
| Transparency | Avoid where possible. If needed (glass), use a separate mesh with its own material named `*_glass`. |
| Triangle budgets | See table below. Whole frame target is about 60k triangles. |
| File size | Aim under 300 KB per desk, 200 KB per ship. Whole art pack under ~6 MB (it all lives inside one HTML file). |
| Lighting in game | Warm amber desk-lamp key, cool blue/purple fill from the window, pulsing red alert light, weapon flashes. Your textures should not bake in strong directional light; light ambient occlusion and wear are great. |
| Originality | Original designs only. No ships, insignia or logos that resemble existing franchises. |

| Model type | Triangle budget |
|---|---|
| Bridge room (shell, window frame, ceiling, floor, pipes) | 15,000 |
| Desk incl. all its controls | 5,000 |
| Single control (knob, lever...) | 50 to 300 |
| Small ship | 800 to 1,500 |
| Large ship | up to 4,000 |
| Set piece | up to 5,000 |
| Crew character | 1,500, max 24 bones |
| Prop / planet / asteroid | 100 to 500 |

## 3. The naming contract (the important part)

The game looks for nodes (objects) by name prefix. Anything else in your file is just scenery and can be named however you like.

| Prefix | What it is | What the game does |
|---|---|---|
| `ctl_` | Interactive control | Raycast for touch, moves it per its custom properties |
| `hit_` | Optional simplified touch shape for a control, named `hit_<same id>` | Used for touch instead of the visible mesh; hidden |
| `scr_` | Screen glass surface | Game paints a live canvas texture on it; touches report UV position |
| `lmp_` | Indicator lamp | Game switches its emissive on/off and color |
| `ndl_` | Gauge needle | Game rotates it (same pivot rules as knobs) |
| `bar_` | Gauge fill bar | Game scales it along its local up axis from 0 to 1 |
| `cam_` | Empty: camera pose. Point it the way a Blender camera would look (its local -Z) | Game puts the camera here. The Art Lab previews it, so any axis mix-up shows right away |
| `seat_` | Empty: where a crew character sits | |
| `hp_` | Empty on ships: weapon hardpoint / muzzle | Projectiles spawn here |
| `eng_` | Empty on ships: engine exhaust | Engine glow and trails |
| `cmp_` | Empty on ships: component location (`cmp_reactor`, `cmp_engines`, `cmp_weapons`, `cmp_radiators`, `cmp_sensors`, `cmp_bridge`, `cmp_life`, `cmp_cargo`) | Damage effects and targeting markers |
| `dmg_` | Mesh on ships: damage details (holes, scorch) | Hidden until that ship is damaged |
| `face_1` ... `face_20` | Empties on the d20 at each face center, pointing out | Game lands the die showing the rolled number |
| `dice_spot`, `dice_land` | Empties on every desk: where the dice cup sits, and where the d20 lands after hopping out (5 to 10 cm away, on a flat spot) | Places the cup and plays the roll |

### 3.1 Control custom properties
Add these as Blender **custom properties** on each `ctl_` object (they export as glTF `extras`). The rest pose you model is the **minimum** value.

| Property | Values | Example |
|---|---|---|
| `type` | `knob`, `rotary`, `lever`, `slider`, `button`, `toggle`, `cover` | `knob` |
| `axis` | the object's own **Blender** local axis it moves on: `x`, `y`, `z` (on a desk: z = out of the panel, y = away from the operator, x = to the operator's right) | `z` |
| `range` | degrees for knob/rotary/lever/toggle/cover, metres for slider/button | `270` |
| `steps` | number of click positions, 0 = smooth | `16` |

Defaults if you leave them out: knob `z`, 270 degrees smooth; rotary `z`, 6 steps over 150 degrees; lever `x`, 60 degrees; toggle `x`, 40 degrees, 2 steps; cover `x`, 100 degrees; button `z`, 0.012 m press; slider `y`, 0.16 m smooth.

Which way things move is fixed by the game, so you only model the rest pose (the minimum):

| Type | Rest pose you model | What the game does from there |
|---|---|---|
| knob, rotary | Pointer at the **minimum**. Default placement: turned anticlockwise by half the range, so the middle of the range points straight away from the operator (a 270-degree knob rests at about 7:30) | Turns **clockwise** seen from above, by `range` |
| lever, toggle | Leaning **toward the operator** | Tips **away from the operator** by `range` (pushing forward = more) |
| cover | Closed, hinged on its **far edge** (the side away from the operator), reaching toward the operator over what it guards | **Lifts** up and away by `range` |
| button | Up | Presses **down** by `range` metres |
| slider | At the **operator's end** of its slot | Pushes **away from the operator** by `range` metres; the slot runs that way |
| needle (`ndl_`) | Pointing at the gauge's zero | Sweeps **clockwise** as the operator sees it, 240 degrees by default |

In axis terms: rotations are negative (clockwise looking down the axis from its + end), buttons move toward -axis, sliders toward +axis. If a control of yours ends up moving the wrong way, rotate its object 180 degrees about the axis it moves on and re-apply, rather than changing the code.

### 3.2 Pivots
- Knobs, rotaries, needles: origin at the center of the shaft, rotating around the shaft.
- Levers, toggles, covers: origin at the hinge. Lever and toggle hinges sit on the panel surface; cover hinges on the cover's far edge.
- Sliders, buttons: origin at rest position; they translate along `axis`.
- Keep any fixed base (bezel ring, slot, housing) as a **separate, non-ctl** object so it doesn't move with the control.

### 3.3 Sizes that read on a phone
Make controls **chunky and oversized**, like toys: knobs 6 to 10 cm across, levers 20 to 30 cm, buttons 4 to 6 cm, the Ready switch and Execute lever big and unmistakable. Exaggerated silhouettes and strong pointer notches matter more than detail. The game adds invisible enlarged touch areas, but it helps if the controls are visibly grabbable.

### 3.4 Desk cameras and portrait framing
Every desk file includes three empties:
- `cam_land`: behind and above the seat, looking over the controls at the window. Desk fills roughly the bottom 45% of a 16:9 frame.
- `cam_port`: higher and tilted further down, for a 9:16 phone held upright. Window in the top third, desk below.
- `cam_scope`: close-up looking straight at `scr_main`, for detailed work.

So that portrait works, **keep every `ctl_` and `scr_main` inside a central zone about 0.9 m wide**. Wider desks are fine, but anything outside the zone should be decoration. Add a custom property `fov` (degrees, vertical) on each cam empty if you want a specific lens; default 50 landscape, 70 portrait.

### 3.5 Screens
- `scr_main`: the primary scope. Flat or slightly curved glass, **UVs filling 0 to 1 across the visible glass**, aspect about **3:2**. The game draws at 240x160 px.
- `scr_aux`: a smaller secondary screen, aspect **4:3**, drawn at 128x96 px.
- Model the CRT housing around them as normal geometry.

### 3.6 Reference desk layout and starter files
The code placeholders are meant as your primitives: same names, pivots, custom properties and proportions the game expects. **Starter files**: `art/placeholders/` in the repo (also in the project folder): `desk_commander.glb` ... `desk_science.glb` (v3.0: shells with `pnl_grid`, no controls), the 68 `el_*.glb` control elements (3.7), `bridge.glb`, `chair_1.glb`, `prop_dicecup_1.glb` ... `_4`, `prop_mug.glb`, `canister_frostcage.glb`, the eight `ship_*.glb` (with `ship_hauler`), `proj_torpedo.glb`, `proj_slug.glb` and the seven new `setpiece_*.glb`. Import one with File > Import > glTF 2.0 and model over it; every `ctl_`, `lmp_`, `scr_`, `cam_` and empty is already named and placed, with its custom properties set. Change shapes and styling freely; keep the names, the hinge/pivot points and the directions in 3.1.

Desk proportions the cameras are framed for (metres, Blender axes, origin on the floor at the desk's centre):

| Part | Placeholder |
|---|---|
| Desk top | 1.10 wide, 0.64 deep, top surface at 0.76 high. The cabinet below is 1.04 x 0.50 and set back so knees fit under the operator's edge |
| Control panel | 0.94 wide (v3.0; was 0.84), 0.38 along the slope, with the 0.9 x 0.3 m mounting grid (`pnl_grid`) centred on it, sloped **17 degrees, low edge toward the operator** and rising toward the screens (so it faces the operator). Low edge 1.5 cm above the desk top at y = -0.20; high edge at y = +0.16 |
| Screen riser | 1.04 wide, 0.12 deep, 0.56 tall, behind the panel (y = +0.18 to +0.30). Screens tilted back 8 degrees for reading |
| `scr_main` / `scr_aux` | 0.45 x 0.30 centred 1.08 high, 8 cm left of centre / 0.20 x 0.15 to its right. Engineer's heat gauge and Commander's resolve bar sit above `scr_aux` |
| Ready switch | Defaults to the right end of the panel on every desk (grid column 9), `lmp_ready` just behind it; players can move it |
| Main actions | Left of centre: in landscape the game's decision panel covers the right third of the view, so Execute, Jump, throttle and the like live on the left |
| Front shelf | The 13 cm strip of desk top between the panel and the operator's edge: `dice_spot` at its right end (x = +0.46), `dice_land` 10 cm toward the middle; a mug at the left end |
| `seat_operator` | On the floor 0.62 m in front of the desk centre (-Y) |
| `cam_land` / `cam_port` | (0, -1.00, 1.52) looking at (0, +0.90, 0.92) / (0, -0.94, 1.74) looking at (0, +0.42, 0.86) |

Guarded switches (overloads, arm switches, jammer, resolve, jump spool) have two guard rails either side of the bat. Knobs and rotaries with click steps have tick marks around them on the panel; those, bezels, slots and rails are separate non-`ctl_` objects.

### 3.7 Panels are character sheets: desk shells and elements (v3.0)
Ben's pillar: *your control panel is your character sheet*. Every crewmember owns a layout of their station's panel. Each skill they learn adds a physical control (a knob, lever, button, switch, a little gauge or screen), and the player drags controls around to arrange the panel how they like. Crewmates see each other's panels on their desks.

What that means for files:
- **Desk shell** (`desk_<role>.glb`): cabinet, panel surface, screen riser, screens, dressing, cameras, dice and seat empties, exactly as before, but **no `ctl_` controls or their lamps**. Add one empty, **`pnl_grid`**, at the centre of the panel's top surface: its local Z (Blender) points out of the panel, -Y toward the operator, +X to the operator's right. The game mounts elements under it. If an old desk file still has `ctl_` nodes and a `pnl_grid`, the game strips them; a desk with no `pnl_grid` is treated as an old fixed-layout desk.
- **The grid**: 9 columns by 3 rows of **10 cm cells** (0.9 m by 0.3 m) centred on `pnl_grid`. The panel itself is now 0.94 m wide (was 0.84) so the grid fits with a lip. Faint seams between cells are fine; players see the grid in the layout editor.
- **Elements** (`el_<id>.glb`): one file per control group, origin at the **centre of its footprint on the panel surface**, same Blender axes as `pnl_grid`. A footprint is 1x1, 1x2, 2x1, 2x2 or 1x3 cells (section 4), so keep everything inside it (a few mm of overhang for a knob skirt is fine). Inside: the same `ctl_`, `lmp_`, `ndl_` names and custom properties as before (3.1, 3.2), plus bezels, slots, guards and tick marks as plain meshes. An element is the same on every panel that mounts it, so model it once.
- **Skill elements** carry a small fitted plate in the station colour and a status lamp `lmp_sk_<id>` (green = set this turn, amber = ready, dark = spent this fight). Their controls are named `ctl_sk_<id>`. **Instrument skills** (gauges and small screens) have no control: a gauge has a needle `ndl_sk_<id>` (sweeps clockwise from its zero, 240 degrees, like `ndl_heat`), a screen has a glass `scr_sk_<id>` with UVs 0..1 (the game draws a short readout, 64x40 px, 128x40 for 2-wide). Lean their faces back toward the operator.
- The starter files now include the six desk shells and all 68 elements (32 base, 36 skills) (`art/placeholders/el_*.glb`). The Art Lab checks each element for its node names.

## 4. Desk control lists

**From v3.0 the controls below come as elements** (3.7). Base elements, with footprint (columns x rows) and contents:

| Desk | Element (`el_<id>`) | Size | Contents |
|---|---|---|---|
| every desk | `ready` | 1x2 | `ctl_toggle_ready` (big), `lmp_ready` behind it |
| Commander | `exec` | 2x2 | `ctl_lever_execute` + `ctl_cover_execute` (the hood covers the whole lever) |
| | `orders` | 2x2 | `ctl_rotary_orders` (6 steps) |
| | `resolve` | 1x1 | `ctl_toggle_resolve` (guarded) |
| | `board` | 3x1 | `lmp_station_1` ... `_6` in a row |
| Helm | `throttle` | 1x2 | `ctl_lever_throttle` (5 steps) |
| | `jump` | 1x2 | `ctl_button_jump` (big) under `ctl_cover_jump`, `lmp_jump` behind |
| | `spool`, `evasive` | 1x1 each | `ctl_toggle_jumpspool` (guarded), `ctl_toggle_evasive` |
| | `rudder` | 2x2 | `ctl_knob_rudder` (big, 5 steps, 180 degrees) |
| Engineer | `reactor` | 2x2 | `ctl_knob_reactor` (big, 9 steps) |
| | `purge` | 1x1 | `ctl_button_purge` (big red) |
| | `bus_engines`, `bus_weapons`, `bus_radiators`, `bus_sensors`, `bus_life` | 1x3 each | `ctl_slider_<bus>` at the near end, `ctl_toggle_overload_<1..5>` (guarded) at the far end, `lmp_overload_<n>` beyond it |
| Tactical | `vanes` | 2x2 | `ctl_knob_vanes` (big, 4 steps) |
| | `weapon_1` ... `weapon_4` | 1x2 each | `ctl_rotary_tick_<n>` (near), `ctl_toggle_arm_<n>` (guarded, far), `lmp_arm_<n>` |
| Comms | `freq` | 2x2 | `ctl_knob_freq` (big, 720 degrees) |
| | `band` | 1x2 | `ctl_rotary_band` (4 steps), `lmp_signal` behind |
| | `jam`, `hail`, `respond`, `broadcast` | 1x1 each | `ctl_toggle_jam` (guarded), the three buttons |
| Science | `sweep` | 2x2 | `ctl_knob_sweep` (big) |
| | `mode` | 1x1 | `ctl_rotary_mode` (4 steps) |
| | `scan` | 1x2 | `ctl_button_scan` (big), `lmp_scan` behind |
| | `probe` | 1x1 | `ctl_button_probe` |

**Skill elements** (36, six per station in three branches). All 1x1 unless noted. Control types: button, toggle (guarded where marked), lever (2 steps: off and pulled), knob, gauge (`ndl_sk_`), screen (`scr_sk_`).

| Station | Branch | Skill element (`el_<id>`) | Type | Look idea |
|---|---|---|---|---|
| Commander | Marshal | `cmd_rally` Rally horn / `cmd_board` Battle board | button / screen 2x1 | a brass bugle button; a slate with chalk lines |
| | Dealer | `cmd_ledger` Ledger gauge / `cmd_poker` Poker-face switch | gauge / guarded toggle | a cash-register dial; a card-suit toggle |
| | Shepherd | `cmd_bell` Mess bell / `cmd_reserve` Resolve reserve | button / gauge | a ship's bell push; a star-badge dial |
| Helm | Ace | `hlm_burner` Afterburner / `hlm_gyro` Attitude gyro | lever 1x2 / gauge | a short orange lever with a gate; an artificial horizon |
| | Smuggler | `hlm_dark` Dark running / `hlm_hotspool` Spool bypass | guarded toggle x2 | a blackout switch; a red bypass switch with a wire seal |
| | Navigator | `hlm_compass` Star compass / `hlm_chart` Chart table | gauge / screen 2x1 | a compass card; a lit chart strip |
| Engineer | Stoker | `eng_redline` Redline valve / `eng_governor` Overload governor | knob (3 steps) / gauge | a red valve wheel; a flyball governor dial |
| | Tinker | `eng_patch` Patch kit / `eng_jury` Jury-rig board | button / screen 2x1 | a first-aid-box button; a patch board |
| | Coolhand | `eng_bleed` Bleed valve / `eng_sink` Heat-sink gauge | lever 1x2 / gauge | a blue pull handle; a frosted thermometer dial |
| Tactical | Gunslinger | `tac_fan` Hammer fan / `tac_deadeye` Dead-eye sight | button / screen | a revolver-hammer button; a scope reticle screen |
| | Artillerist | `tac_table` Range table / `tac_guide` Guidance switch | gauge / guarded toggle | a range dial; a seeker switch |
| | Warden | `tac_flak` Flak screen / `tac_trim` Second vane set | guarded toggle / knob (4 steps) | a flak toggle; a second vane knob |
| Comms | Talker | `com_vu` Velvet VU meter / `com_parley` Parley key | gauge / button | a VU meter; a white-flag key |
| | Codebreaker | `com_cipher` Cipher screen / `com_tap` Signal tap | screen / toggle | a glyph readout; a wiretap switch |
| | Spook | `com_spoof` Spoofer / `com_burst` Static burst | guarded toggle / button | a red spoof switch; a howler button |
| Science | Analyst | `sci_scope` Long-range scope / `sci_paint` Target painter | gauge / toggle | a range-scope dial; a laser-sight switch |
| | Medic | `sci_triage` Sickbay switch / `sci_calm` Heart monitor | toggle / gauge | a red-cross switch; a heartbeat dial |
| | Prospector | `sci_assay` Assay screen / `sci_tuner` Coil tuner | screen 2x1 / knob (smooth) | an assay readout; a fine-tune knob |

Pre-v3.0 per-desk lists, still the source of node names:

Required `ctl_`/`scr_`/`lmp_` nodes per desk (ids after the prefix are fixed; layout and styling are up to you). Every desk also has `ctl_toggle_ready` (big rocker or key switch) and `lmp_ready`.

**`desk_commander.glb`**
`ctl_lever_execute` (big, heroic, range ~70), `ctl_cover_execute` (a clear hinged hood over the whole lever, lifting away from the operator), `ctl_rotary_orders` (6 steps: off, Helm, Engineer, Tactical, Comms, Science), `ctl_toggle_resolve` (spend Resolve to reroll a failed check; a brass guarded switch), `lmp_station_1` ... `lmp_station_6` (crew ready board), `bar_resolve` (morale gauge), `scr_main` (encounter decisions / crew), `scr_aux` (star chart).

**`desk_helm.glb`**
`ctl_lever_throttle` (5 steps), `ctl_knob_rudder`, `ctl_toggle_evasive`, `ctl_cover_jump` + `ctl_toggle_jumpspool`, `ctl_button_jump` (big), `lmp_jump`, `scr_main` (hex plotter), `scr_aux`.

**`desk_engineer.glb`**
`ctl_knob_reactor` (big), `ctl_slider_engines`, `ctl_slider_weapons`, `ctl_slider_radiators`, `ctl_slider_sensors`, `ctl_slider_life` (5 parallel sliders = the power bus), `ndl_heat` (round gauge), `ctl_button_purge` (big red), `ctl_toggle_overload_1` ... `_5` (guarded switches, one above each slider), `lmp_overload_1` ... `_5`, `scr_main` (ship damage schematic), `scr_aux`.

**`desk_tactical.glb`**
`ctl_toggle_arm_1` ... `_4`, `ctl_rotary_tick_1` ... `_4` (4 steps each: which tick that weapon fires), `lmp_arm_1` ... `_4`, `ctl_knob_vanes` (radiator vane facing, 4 steps: fore, starboard, aft, port; energy hits on that face add half heat), `scr_main` (targeting grid), `scr_aux` (target schematic).

**`desk_comms.glb`**
`ctl_knob_freq` (big, smooth, range 720 for fine tuning), `ctl_rotary_band` (4 steps), `ctl_button_hail`, `ctl_button_respond`, `ctl_button_broadcast`, `ctl_toggle_jam`, `lmp_signal`, `scr_main` (oscilloscope / glyph pad), `scr_aux`. Prop idea: a headset on a hook.

**`desk_science.glb`**
`ctl_knob_sweep`, `ctl_rotary_mode` (4 steps: EM, gravity, bio, chem), `ctl_button_scan`, `ctl_button_probe`, `lmp_scan`, `scr_main` (sensor scope), `scr_aux` (analysis).

**Every desk** also needs the `dice_spot` and `dice_land` empties for its dice cup (section 5.7), and a `seat_operator` empty on the floor where the operator's chair goes (the game seats the crew character there, facing the desk).

Each desk should feel like its owner: Commander raised and central; Engineer crowded with gauges and pipe junctions; Science with instrument racks; Comms with a patch bay; Tactical armored and red-trimmed; Helm with a wide flat plotting surface.

What the placeholder desks now show (pass 2), as a starting point: every desk has a cabinet with two doors and brass pulls, side louvres, a kick plate, a padded leading edge, a brass nameplate with the station colour block (no text), a CRT hood over the screens with a station-colour strip, a visor over the main screen, a cable bundle down the back and a green-shaded desk lamp on the riser's left shoulder. Commander: brass trim, low side wings, a voice pipe on the right kept below the sightline, the ship's log on the left wing, the outfit's colours on the hood. Helm: chart-table wings on both sides with a gridded chart and dividers, a brass gyro-compass. Engineer: a header pipe framing the desk with red valve wheels, three small dials on the hood, a pressure tank on the right, spare fuses on the floor. Tactical: bolted armour slabs, a red and black hazard edge, a gunsight ring on the hood, an ammo crate. Comms: a patch bay with three cords on the left, a headset on a hook, a speaker grille, a whip antenna with a red tip lamp. Science: an instrument rack on the right with lit readouts and a sensor mast, a frost-cage sample jar, specimen bottles. Keep anything tall below the hood line or at the desk's flanks: the cameras look over the panel to the window.

## 5. Asset list

### 5.1 Bridge
| File | Notes |
|---|---|
| `bridge.glb` | Room shell: floor, ceiling, walls, pipes, cables, big **window frame** with an open hole (game renders space through it), optional `window_glass` mesh. Six desk spots marked with empties `desk_commander` ... `desk_science` (the game places desk files there). Light fixture meshes with emissive so the game can flicker them. |

### 5.2 Control kit
| File | Notes |
|---|---|
| `controls_kit.glb` | One of each control type, already named and with custom properties: knob, big knob, rotary, throttle lever, execute lever + cover, slider (track + handle), round button, big red button, toggle, guarded toggle, ready switch, lamp, round gauge + needle, bar gauge. You can link-duplicate these into desks in Blender. The game also uses this kit to fill in any missing control, so even placeholder desks look like yours. |

### 5.3 Ships
| File | Notes |
|---|---|
| `ship_hauler.glb` | Player starting ship: boxy, cargo-heavy, battered, lovable. ~40 m long. With `hp_`, `eng_`, `cmp_` empties and `dmg_` meshes. |
| `ship_raider.glb` | Fast scrappy pirate skiff. ~20 m. |
| `ship_lancer.glb` | Mid-size gunship, the serious enemy. ~45 m. |
| `ship_warden.glb` | Big slow armored faction cruiser. ~120 m. |

Ships seen up close fill the window, so silhouettes should read from any angle. No separate icons needed; the game makes tactical icons from your top-down silhouette.

### 5.4 Space
| File | Notes |
|---|---|
| `sky_<n>.png` | Equirectangular sky, 1024x512, chunky. 4 moods: deep black starfield, purple nebula, dusty orange, cold blue. |
| `planet_<type>.glb` | Low-poly sphere (~300 tris) + 128 px texture. Types: rocky, banded gas giant (with optional ring mesh), ice, desert, ocean, dead/cratered. |
| `asteroid_<n>.glb` | 4 chunky rocks, ~100 tris each. |
| `station_post.glb` | Frontier trading post (the "saloon in space"), up to 5k tris, docking lights as `lmp_`. |
| `station_picket.glb` | Old-world military checkpoint platform: grey slab, sensor mast, gun turrets, searchlights as `lmp_search_1`, `lmp_search_2`, hazard buoys along the lane. Seen behind inspections and blockades. Up to 4k tris. |

### 5.5 Encounter set pieces
`setpiece_mote_choir.glb` (glittering microbe swarm; give it a core mesh plus a cluster of small chunk meshes the game animates, or a looping animation `idle`), `setpiece_derelict.glb` (dead ship, hull open), `setpiece_rift.glb`, `setpiece_beacon.glb` (alien buoy), `setpiece_wreck_field.glb`, `setpiece_leviathan.glb` (space animal, the "loomers"; animations `idle`, `attack`), `setpiece_card_barge.glb`, `setpiece_rock_lane.glb`, `setpiece_remnant_vault.glb`, `setpiece_pirate_radio.glb`, `setpiece_convoy.glb` (see section 10).
Animation clip names the game looks for: `idle`, `open`, `attack`, `hurt`, `die`. Any others are listed in the Art Lab and can be wired up later.

### 5.6 Crew
| File | Notes |
|---|---|
| `crew_<species>.glb` | Seated low-poly character, ~1.5k tris, rigged (max 24 bones). Clips: `idle`, `work` (hands on controls), `flinch`, `cheer`, `slump` (hurt). A `head` bone with an empty `attach_head` for hats and hair. Empty `cam_portrait` in front of the face: the game renders crew portrait cards from it. Start with human + 2 or 3 original alien species. |
| `crew_parts.glb` | Swappable heads, hair, hats, goggles, eyepatches, each its own object, origin at the attach point. Mixes give each procedural crewmember a unique look. |
| `chair_<style>.glb` | Your chair model is perfect here: it's placed at every desk. 1 or 2 styles. |

### 5.7 Props
**Dice cup** (one on every desk; Bryn's idea):
- `prop_dicecup_<n>.glb`: 3 or 4 cup styles so desks differ (dented tin cup, cut-down shell casing, leather cup, a mug with a chipped handle). About 6 to 8 cm tall, chunky and readable, ~300 tris. Origin on the bottom center. An empty `cup_mouth` at the opening.
- `prop_d20.glb`: the d20 that hops out, ~3 cm, with `face_1` ... `face_20` empties at each face center pointing out (so the game can land it on the real result). Numbers or pips on the texture should be big and blocky; it's charm, not the readout.
- `prop_d6.glb`: optional extra dice that stay in the cup and rattle (2 or 3 per cup), ~2 cm.
- Animation: **the game animates the roll itself** (cup wobble, the d20 hopping out, tumbling and landing on the right face, about 1 second), so no clips are required. If you'd like a hand-made feel, you can add a clip named `roll` (under 1 second) to a cup, and the game will play it for the cup wobble while it still handles where the d20 lands.

Other props: `prop_mug.glb`, `prop_lamp.glb` (desk lamp with emissive bulb, the key light), `prop_clutter_<n>.glb` (notebook, pen, tools, ashtray-type junk). Small and cheap, these sell the lived-in feel.

### 5.8 Effects
Most effects (beams, tracers, sparks, heat shimmer, engine glow) are made by the game. Optional textures that help: `fx_explosion.png` (4x4 flipbook atlas, 256x256), `fx_smoke.png` (2x2 atlas, 64x64), `fx_spark.png` (16x16).

### 5.10 Frost-cage gold rush (setting additions)
The game is set in a nebula during a gold rush for **frost-cage**, a fragile glassy crystal mined from cold gas clouds. These assets come from that.

| File | Tier | Notes |
|---|---|---|
| `canister_frostcage.glb` | 1 | Cargo canister, ~2 m, ~200 tris. A window or glowing core as an `lmp_core` (the game tints it by stability: cold blue = stable, amber, flickering red = about to crack). Also used as a prop in the hold and on cargo screens. |
| `crystal_frostcage.glb` | 1 | Raw frost-cage crystal cluster, glassy cage-like lattice, 3 sizes. Used floating in clouds, in salvage and as a desk prop. |
| `module_coil.glb` | 1 | Harvesting coil the player can bolt onto the hauler, with `lmp_coil` (glows hotter as it heats). Attach point empty `attach_coil` on `ship_hauler.glb`. |
| `ship_miner.glb` | 1 | Small independent mining ship with a big coil. A common neutral you escort, rescue or salvage. `dmg_` meshes for heat damage. |
| `ship_tug.glb` | 1 | Heavy orbital tug / convoy hauler that drags canister strings. Escort target. Empties `tow_1` ... `tow_6` for canisters. |
| `rig_refinery.glb` | 1 | Baron's mega-rig: huge refinery station, up to 8k tris, `lmp_` running lights, docking empties `dock_1`, `dock_2`. Also a port you can visit. |
| `settlement_hab.glb` | 2 | Upstart settlement station: patched-together habitat rings, flags and signage (shapes only, no text). |
| `ship_frigate.glb` | 2 | Old-world military frigate: clean, grey, disciplined, out of place in the nebula. |
| `ship_yacht.glb` | 2 | A Baron's armed yacht: gaudy brass and fins. |
| `nebula_cloud.png` | 1 | Cloud puff texture for layered billboards, 256x256, 4 variants in a 2x2 atlas, grayscale (the game tints). Makes the dense pockets you can hide in. |
| `fx_blastfurnace.png` | 2 | 4x4 flipbook, 256x256: a nebula blast-furnace event (a frost-cage cloud igniting: white-hot core, rolling fire). Seen from a distance as a world hazard. |
| `prop_contract_board.glb` | 2 | Optional: a dockside contract board for port scenes. |

Also: add an `attach_coil` empty to `ship_hauler.glb`, and treat the cargo bay as a component (`cmp_cargo`), since frost-cage in the hold can explode when hit.

### 5.9 UI
2D, crisp, at screen resolution: 9-slice panel frame PNG (32x32, 8 px corners), button frame (48x16, 4 px corners), title logo once we have a name, 32x32 role insignia for commander, helm, engineer, tactical, comms, science (also used as decals on the desks if you like).

## 6. Priority tiers

**Tier 0: first playable looks like the game**
1. `bridge.glb`
2. `controls_kit.glb`
3. `desk_commander.glb`, `desk_helm.glb`, `desk_engineer.glb` (with cameras)
4. `ship_hauler.glb`, `ship_raider.glb`
5. `sky_1.png`, 2 planets
6. `chair` (you already have it), one `prop_dicecup` + `prop_d20.glb`, `prop_lamp.glb`
7. `canister_frostcage.glb` (it's the game's "gold", so it shows up everywhere)

**Tier 1: full combat and encounters**
`desk_tactical`, `desk_comms`, `desk_science` · `ship_lancer`, `ship_warden` · `setpiece_mote_choir`, `setpiece_derelict` · `crew_human` + 1 alien + `crew_parts` · remaining planets, asteroids, `station_post` · the other dice cup styles and `prop_d6` · role insignia · the rest of the Tier 1 items in 5.10.

**Tier 2: polish**
Remaining set pieces and species · damage meshes on all ships · remaining skies · clutter props · fx textures · UI frames · title logo.

## 7. Checking your own work: the Art Lab
In the game's debug menu. Drag `.glb` files (or a zip) onto it, on desktop or phone. It shows your model live in its real place and reports:
- required nodes found or missing for that file (e.g. "desk_helm: missing ctl_button_jump"),
- triangle count, texture sizes and file size vs budget,
- a portrait/landscape toggle, orbit view, and a button to test each control,
- sliders for Crunch (render resolution), dither and lights, so you can dial in the look and tell us your settings.

Missing files are fine: the game uses a placeholder for anything not delivered yet.

## 8. If we ever need a fallback
If real-time 3D can't hold a good frame rate on phones, your offer of **8-way pre-rendered sprites (optionally with a depth map per frame for live lighting)** is the backup. Not planned; the models you make now would be the source for those renders anyway.

## 9. Delivery
Zip the files and send to Ben. If a budget or size doesn't work for a design, tell Ben: the numbers can move before code depends on them.


## 10. Slots the first playable build uses (v0.1, 2026-12-09)

Everything below is drawn today by a cheap code placeholder with the **same node names**. Drop your `.glb` with the slot's file name into the Art Lab and it replaces the placeholder live. Anything you don't deliver keeps its placeholder, so you can work in any order.

**Status key**: *live* = the Art Lab swaps it in now. *later* = specced, the game doesn't load it yet (it will in a later pass; making it now is safe).

| Slot (file name) | Status | What the game needs inside it |
|---|---|---|
| `bridge.glb` | live | Room shell with the window hole toward +Y in Blender (-Z in the game; the game puts the desks in a horseshoe in front of it; desk spots are fixed in code for now). Optional `lmp_alert` emissive mesh, pulsed red in combat. |
| `desk_commander.glb` ... `desk_science.glb` (v3.0 shells) | live (pass 3) | The desk without controls, plus `pnl_grid` (3.7), `scr_main`, `scr_aux`, `cam_land`, `cam_port`, `cam_scope`, `dice_spot`, `dice_land`, `seat_operator` (and `ndl_heat` on the Engineer, `bar_resolve` on the Commander). An old desk with fixed controls and no `pnl_grid` still loads, but then that seat's panel can't be rearranged. |
| `el_<id>.glb` (68 elements, section 4) | live (pass 3) | One control group each, origin at the footprint centre. The Art Lab lists missing `ctl_`/`lmp_` names. Replaces that element on every panel that mounts it. |
| `desk_commander.glb` (old fixed layout) | live | Section 4 list, plus `ctl_toggle_resolve`, `cam_land`, `cam_port`, `cam_scope`, `dice_spot`, `dice_land`, `seat_operator`. |
| `desk_helm.glb` | live | Section 4 list plus the common empties above. |
| `desk_engineer.glb` | live | Section 4 list (the round heat gauge's needle is `ndl_heat`, rotating on its local Z) plus the common empties. |
| `desk_tactical.glb` | live | Section 4 list plus the common empties. |
| `desk_comms.glb` | live | Section 4 list plus the common empties. |
| `desk_science.glb` | live | Section 4 list plus the common empties. |
| `ship_raider.glb`, `ship_lancer.glb`, `ship_warden.glb`, `ship_frigate.glb`, `ship_yacht.glb`, `ship_miner.glb`, `ship_tug.glb` | live | Nose toward -Y in Blender, as in section 2. `hp_1`... (muzzles), `eng_1`... (exhaust), `cmp_reactor`, `cmp_engines`, `cmp_weapons`, `cmp_radiators`, `cmp_bridge`. Give every ship visible **radiator panels** (fins or vanes with a hot edge): heat is how ships take punishment here, and players read a ship's heat from them. The Art Lab lists missing ones. The game scales ships up for readability, so model at real size. |
| `station_post.glb` | live | Trading post set piece. `lmp_` docking lights optional. |
| `rig_refinery.glb` | live | Baron's refinery rig (also a port). |
| `settlement_hab.glb` | live | Settlement habitat rings. |
| `station_picket.glb` | live (viewscreen pass) | Old-world military checkpoint platform (section 5.4). Behind inspections, line-ups, pickets and tribunal scenes. |
| `setpiece_mote_choir.glb` | live | The glittering microbe swarm. A looping `idle` clip or a cluster of chunk meshes. |
| `setpiece_derelict.glb` | live | Dead hauler, listing, cargo doors open, loose canisters, no running lights. |
| `setpiece_beacon.glb` | live | Old cult buoy broadcasting a hymn. |
| `setpiece_passage.glb` | live (new) | The "deep passage" to the next sector: a long cold channel or rings in the haze. Seen dead ahead. |
| `setpiece_lifepod.glb` | live (new) | A small lifepod with a blinking beacon (`lmp_beacon`). |
| `setpiece_furnace_ruin.glb` | live (new) | Melted mining rigs hanging in cooled haze after a blast furnace. |
| `setpiece_canister_drift.glb` | live (new) | A broken tow string of frost-cage canisters tumbling loose. |
| `setpiece_ion_squall.glb` | live (new) | Violet lightning in the haze (could be a few emissive bolt meshes; the game spins it slowly). |
| `setpiece_frost_cloud.glb` | live (new) | A rich frost-cage cloud you can mine: glassy crystal clusters plus haze. |
| `setpiece_card_barge.glb` | live (pass 2) | A floating gambling barge: flat hull, a lit dome saloon, strings of lamps. |
| `setpiece_rock_lane.glb` | live (pass 2) | A lane of tumbling rocks (ice herds and ambushes). |
| `setpiece_remnant_vault.glb` | live (pass 2) | The Remnant, an alien relic: dark monoliths in a ring with cold glyph light. Its glyphs are the ones on Comms' pad. |
| `setpiece_leviathan.glb` | live (pass 2) | A loomer: a great drifting space animal, segmented, with fins and glowing spots. `idle` clip welcome. |
| `setpiece_pirate_radio.glb` | live (pass 2) | A pirate radio mast on a rock: lattice tower, dishes, a red tip lamp. |
| `setpiece_convoy.glb` | live (pass 2) | Two convoy tugs with canister strings, seen at a distance. |
| `setpiece_wreck_field.glb` | live (pass 2) | Torn hull sections, spars and loose frost-cage canisters. |
| `proj_torpedo.glb`, `proj_slug.glb` | live (pass 2) | Kinetic rounds in flight, nose toward -Y, about 1.5 m and 0.6 m. Torpedoes chase their target and can be dodged or shot down; slugs fly straight. The game adds the exhaust glow. |
| `ship_hauler.glb` | starter only | The crew's own ship (seen in the Art Lab for now). Placeholder exported with `hp_`, `eng_`, `cmp_` (incl. `cmp_cargo`) and `attach_coil`. |
| `canister_frostcage.glb`, `prop_mug.glb` | live (placeholder used in the bridge and on desks) | Canister with an `lmp_core` window. |
| `crew_human.glb`, `crew_vesk.glb`, `crew_orrin.glb`, `crew_saelith.glb` | live (static) | Seated character, origin on the floor under the seat. The game places one at each crewed desk. Clips are not played yet (later). The four species: **Human**; **Vesk** (tall, grey-blue, cold-adapted, a ridge crest on the head); **Orrin** (small, yellow-ochre, quick hands); **Saelith** (green-teal, fin-like frills at the sides of the head). Shapes are yours to invent. |
| `chair_1.glb` | live | Your chair. Placed at every crewed desk with the character. |
| `prop_dicecup_1.glb` ... `prop_dicecup_4.glb` | live | Cup styles, spread across the six desks in order. |
| `prop_d20.glb` | live | The d20 that hops out. `face_1`...`face_20` are read later; today the die tumbles and lands at random. |
| `crystal_frostcage.glb`, `module_coil.glb`, `planet_*`, `asteroid_*`, `sky_*.png`, `nebula_cloud.png`, `fx_*.png`, `prop_lamp`, `prop_clutter_*`, `crew_parts.glb`, `setpiece_rift`, UI frames, insignia, logo | later | As specced above. The space scene uses code-drawn planets, stars and haze for now. |

**Placeholder look today** (pass 2): detailed low-poly reference models built from boxes, cylinders and pipes in brown, brass and iron with station-coloured trim, glowing CRT screens under hoods, chunky knobs and levers on a panel sloped toward the operator, and each desk dressed for its station (section 4). Budgets they use: desks 2,100 to 3,800 triangles, the bridge room about 4,400, ships 300 to 1,500. The game merges their static parts into one mesh per material at load, so you can model freely in separate objects. Start from the files in `art/placeholders/` (section 3.6). Your desks only need to match the node names and motion directions; layout and style are yours, as long as controls stay inside the 0.9 m central zone so portrait phones can see them.

**Touch areas**: the game builds an invisible, enlarged touch box around each control. If a control has an odd shape, add a simple `hit_<id>` box (for example `hit_lever_execute`) and the game will use that instead.

## 11. The viewscreen: what the game does with ships and set pieces (2026-12-11)

The bridge window is the crew's main viewer. Everything outside is drawn live there, and any station can look up at it: the ◉ button in the top bar (or V on a keyboard) leans the camera to the glass, and the game glances out on its own for about three seconds whenever something new appears (an encounter, a fight, a dock). A tap returns to the desk.

What this means for your models:
- **Ships** fly in from the haze over about 2.5 seconds when they appear, then hold station. Encounter ships sit about 60 m out, side-on; combat ships sit on their hex positions. Silhouette and radiator edges are what read at that distance.
- **Damage**: the game reveals your `dmg_` meshes one by one as hull drops (none above full hull, all of them near zero), so order them from light to heavy (`dmg_1` scorch, `dmg_2` torn plate, `dmg_3` open frame, and so on). It also puts fire and smoke at `cmp_engines`, `cmp_reactor` and `cmp_weapons` (at 80%, 50% and 25% hull). Without those empties the fire goes near the hull centre.
- **Heat**: a hot glow builds at `cmp_radiators` as the ship nears its heat cap and flickers when it is red-lining. Put that empty at the middle of the radiator panels.
- **Set pieces and stations** drift in from about 330 m to 110 m when a scene starts, slightly right of centre (the deep passage sits dead ahead), and spin slowly. Up to the tri budgets above; they are seen whole, so the outline matters more than detail.
- **Hails**: when someone hails, a small CRT inset hangs in the window showing the caller as a head-and-shoulders silhouette in their faction colour, with their name. Optional later: `portrait_<faction>.png` (64x64, one per faction kind: company, baron, settlement, military, raiders, guild, cult) to replace the silhouette.

Starter files for the new or reworked stations are in `art/placeholders/`: `station_post.glb`, `rig_refinery.glb`, `settlement_hab.glb`, `station_picket.glb`, `setpiece_derelict.glb`.

| Scene | What is outside |
|---|---|
| Port, rig, settlement docks | `station_post`, `rig_refinery`, `settlement_hab` |
| Inspections, line-ups, pickets, tribunals | `station_picket` plus the frigate or warden |
| Raiders, baron's men, bounty marks | the ships only (open space) |
| Distressed or racing miners | `ship_miner` |
| Convoys, tows | `setpiece_convoy` plus a `ship_tug` |
| Every other scene | its set piece from section 10 |
| Scenes aboard (stowaway, grumbling, a crate humming in the hold) | nothing outside, on purpose |

