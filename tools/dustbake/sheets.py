import json
STYLE=("heavily weathered, old, beat-up industrial spaceship hardware: chipped and scuffed painted steel with bare gunmetal showing through, "
       "rust streaks, oil stains, grime in the seams, worn brass and dull steel fittings, black rubber, riveted plates, stencilled markings. "
       "No wood anywhere. Evenly lit, readable mid-tone colours, bright, not too dark")
ACC={'commander':'olive-green paint with brass trim','helm':'faded teal-grey paint with brass','engineer':'faded orange-red paint, yellow-ochre pipes and dull red valve wheels',
     'tactical':'dark gunmetal armour with red and black hazard striping','comms':'dusty violet-grey paint, black cables, steel','science':'pale grey-green enamel, white and steel'}
S=[]
def add(name,files,desc,views=16,atlas=1024,scale=1.0): S.append(dict(name=name,files=files,description=desc,views=views,atlas=atlas,scale=scale))
# desks
DESK={'commander':"a commander's console desk for a battered frontier starship bridge: raised sloped dark steel work surface, brass trim and drawer pulls, cabinet doors, louvres, brass desk lamp, ",
 'helm':"a helmsman's flight console desk with wide flat steel chart-table wings, a brass gyro-compass, cabinet doors and louvres, ",
 'engineer':"an engineer's console desk crowded with pipes, valve wheels, a pressure tank and a gauge hood, cabinet doors, ",
 'tactical':"a gunnery officer's armoured console desk with bolted armour slabs, a red and black hazard edge, a gunsight ring and an ammo crate, ",
 'comms':"a communications officer's console desk with a patch bay and cords, a headset on a hook, a speaker grille and a whip antenna, ",
 'science':"a science officer's console desk with an instrument rack, a sensor mast, sample jars and specimen bottles, "}
for r,d in DESK.items(): add('desk_'+r,['desk_%s.glb'%r],d+ACC[r]+'; '+STYLE)
# elements by role
EL={'commander':['exec','orders','resolve','ready','board'],'helm':['rudder','throttle','jump','spool','evasive'],'engineer':['bus_engines','bus_life','bus_radiators','bus_sensors','bus_weapons','reactor','purge'],
    'tactical':['weapon_1','weapon_2','weapon_3','weapon_4','vanes'],'comms':['band','broadcast','freq','hail','jam','respond'],'science':['mode','probe','scan','sweep']}
PFX={'commander':'cmd','helm':'hlm','engineer':'eng','tactical':'tac','comms':'com','science':'sci'}
import glob,os
allel=[os.path.basename(f)[:-4] for f in sorted(glob.glob('/var/home/ben/Projects/Dustwake/dustwake/art/placeholders/el_*.glb'))]
for r,base in EL.items():
    files=['el_%s.glb'%b for b in base]+[e+'.glb' for e in allel if e.startswith('el_%s_'%PFX[r])]
    add('el_'+r,files,"a set of control hardware parts laid out on a bench: knobs, levers, toggle switches, push buttons, sliders, dials, gauge bezels, switch plates and small instrument housings for the %s station, "%r+ACC[r]+"; machined worn brass and steel knobs, black bakelite and rubber grips; "+STYLE,atlas=2048,scale=3.0)
# ships
SH={'hauler':"a boxy battered cargo hauler spaceship with cargo pods, radiator panels and engine bells, lovable and patched, rust-orange and cream paint",
 'raider':"a fast scrappy pirate raider skiff, mismatched salvaged plates, scorch marks, dull red and black paint",
 'lancer':"a mid-size gunship with heavy guns and armour plating, dark grey and rust-red paint, hazard markings",
 'warden':"a huge slow armoured military cruiser, dull grey plating, gun turrets, radiator fins, old-world navy markings",
 'frigate':"an old-world military frigate, grey, disciplined but worn and sun-faded, radiator panels, turrets",
 'yacht':"a baron's armed luxury yacht, gaudy tarnished brass and cream paint, swept fins, scuffed",
 'miner':"a small independent mining ship with a big harvesting coil, yellow-ochre and grey paint, dented and pitted",
 'tug':"a heavy orbital tug with tow hardpoints, yellow and grey paint, hazard stripes, scraped and grimy"}
for k,d in SH.items(): add('ship_'+k,['ship_%s.glb'%k],'a spaceship hull: '+d+'; '+STYLE.replace('No wood anywhere. ',''))
add('props',['prop_dicecup_1.glb','prop_dicecup_2.glb','prop_dicecup_3.glb','prop_dicecup_4.glb','prop_mug.glb','canister_frostcage.glb','proj_torpedo.glb','proj_slug.glb'],
    "a set of small props: four dented leather-and-steel dice cups, a chipped enamel mug, a frost-cage storage canister with glass window and steel cage, a missile torpedo and an artillery slug; "+STYLE,atlas=1024,scale=4.0)
add('chair',['chair_1.glb'],"a worn swivel crew chair with a steel five-star base, cracked dark leatherette seat and back, patched, scuffed; "+STYLE)
SET={'station_post':"a frontier trading post station, a saloon in space: patched hull modules, docking lights, signboards (no text), rusty corrugated panels",
 'station_picket':"an old-world military checkpoint platform: grey slab, sensor mast, gun turrets, searchlights, hazard buoys, faded paint",
 'rig_refinery':"a huge refinery rig station: pipes, tanks, gantries, flare stacks, scorched metal, grime",
 'settlement_hab':"a patched-together settlement habitat of rings and modules, mismatched plates, flags, jury-rigged",
 'setpiece_derelict':"a dead derelict hauler listing with its hull torn open, cargo doors open, scorched, rusted",
 'setpiece_card_barge':"a floating gambling barge, flat battered hull, a dome saloon, strings of lamps",
 'setpiece_convoy':"two convoy tugs towing strings of frost-cage canisters",
 'setpiece_pirate_radio':"a pirate radio mast on a rock: lattice tower, dishes, red tip lamp, rusty",
 'setpiece_wreck_field':"torn hull sections, spars and loose canisters, burnt and rusted",
 'setpiece_rock_lane':"tumbling dark grey rocks with ice and dust, cratered",
 'setpiece_remnant_vault':"an ancient alien relic: dark smooth monoliths in a ring with faint carved glyph grooves, cold, weathered stone and black metal",
 'setpiece_leviathan':"a great drifting space animal, segmented, with fins and pale glowing spots, leathery skin, scars"}
for k,d in SET.items(): add(k,[k+'.glb'],d+'; '+(STYLE.replace('No wood anywhere. ','') if k not in('setpiece_leviathan','setpiece_rock_lane','setpiece_remnant_vault') else 'natural, aged, evenly lit, bright'),atlas=1024)
add('bridge',['bridge.glb'],"the interior of a battered starship bridge: ribbed riveted steel walls, deck plates and grating, ceiling beams, conduit and pipes, caged lamps, a heavy window frame, a dais with steps and rails, a hatch with lockers; "+STYLE,atlas=2048)
json.dump(S,open('sheets.json','w'),indent=1); print(len(S),'sheets')
