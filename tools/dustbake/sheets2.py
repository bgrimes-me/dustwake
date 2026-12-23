import json,os,glob,collections
STYLE=("heavily weathered, old, beat-up industrial spaceship hardware: chipped and scuffed painted steel with bare grey metal showing through, "
       "light rust streaks, oil stains, grime in the seams, worn brass and steel fittings, black rubber, riveted plates. "
       "Evenly lit, readable mid-tone colours with good contrast between the parts, bright, not too dark")
NEG="wood, wooden, timber, planks, text, letters, words, writing, lettering, labels, logo, watermark, numbers"
NEG_DESK=NEG+", buttons, switches, knobs, dials, keys, circuit lines"
PLAIN="the sloped control panel is a plain, blank, flat plate of worn steel with no buttons, switches, labels, lines or markings on it"
S=[]
def add(name,files,desc,neg=NEG,views=16,atlas=1024,scale=1.0): S.append(dict(name=name,files=files,description=desc,moss_neg=neg,views=views,atlas=atlas,scale=scale))
ACC={'commander':'olive-drab green paint worn through to grey steel, polished brass trim',
 'helm':'faded teal-grey paint with a cream stripe, brass fittings',
 'engineer':'dull brick-oxide red paint, dusty and faded, dark iron valve wheels, yellow-ochre pipes',
 'tactical':'light battleship-grey painted armour plates with bright bare steel at the worn edges, red and black hazard stripes, brass rivets',
 'comms':'dusty slate-violet paint with pale grey panels, black cables, steel and brass',
 'science':'pale sage-green enamel with white and steel, brass'}
DESK={'commander':"a commander's console desk for a battered frontier starship bridge: raised sloped work surface, brass trim and drawer pulls, cabinet doors, louvres, a brass desk lamp",
 'helm':"a helmsman's flight console desk with wide flat chart-table wings, a brass gyro-compass, cabinet doors and louvres",
 'engineer':"an engineer's console desk crowded with pipes, valve wheels, a pressure tank and a gauge hood, cabinet doors",
 'tactical':"a gunnery officer's armoured console desk with bolted armour slabs, a hazard-striped edge, a gunsight ring and an ammo crate",
 'comms':"a communications officer's console desk with a patch bay and cords, a headset on a hook, a speaker grille and a whip antenna",
 'science':"a science officer's console desk with an instrument rack, a sensor mast, sample jars and specimen bottles"}
for r,d in DESK.items(): add('desk_'+r,['desk_%s.glb'%r],d+'; '+ACC[r]+'; '+PLAIN+'; '+STYLE,neg=NEG_DESK)
# elements in small sheets
EL={'commander':['exec','orders','resolve','ready','board'],'helm':['rudder','throttle','jump','spool','evasive'],'engineer':['bus_engines','bus_life','bus_radiators','bus_sensors','bus_weapons','reactor','purge'],
    'tactical':['weapon_1','weapon_2','weapon_3','weapon_4','vanes'],'comms':['band','broadcast','freq','hail','jam','respond'],'science':['mode','probe','scan','sweep']}
PFX={'commander':'cmd','helm':'hlm','engineer':'eng','tactical':'tac','comms':'com','science':'sci'}
ep=json.load(open('elparts.json'))
for r,base in EL.items():
    files=['el_%s.glb'%b for b in base]+sorted(f for f in ep if f.startswith('el_%s_'%PFX[r]))
    files=[f if f.endswith('.glb') else f+'.glb' for f in files]
    chunks=[];cur=[];n=0
    for f in files:
        k=max(1,len(ep.get(f,{1:1})))
        if cur and n+k>9: chunks.append(cur);cur=[];n=0
        cur.append(f);n+=k
    if cur: chunks.append(cur)
    for i,c in enumerate(chunks):
        add('el_%s_%d'%(r,i+1),c,"a few pieces of control hardware laid out on a bench for the %s station: knobs, levers, toggle switches, push buttons, sliders, dials, switch plates and small instrument housings; "%r+ACC[r]+"; machined worn brass and steel knobs, black bakelite and rubber grips; "+STYLE,atlas=2048,scale=4.0)
SH={'raider':"a fast scrappy pirate raider skiff, mismatched salvaged plates in dull red, black and grey, scorch marks, bare metal patches",
 'lancer':"a mid-size gunship with heavy guns and armour plating, dark blue-grey steel with ochre-yellow hazard markings, scorched muzzles",
 'warden':"a huge slow armoured military cruiser, light grey plating with darker panel lines, gun turrets, radiator fins, faded old-world navy markings",
 'frigate':"an old-world military frigate, pale grey-blue hull, sun-faded and disciplined but worn, radiator panels, turrets",
 'miner':"a small independent mining ship with a big harvesting coil, yellow-ochre and grey paint, dented and pitted, scraped",
 'tug':"a heavy orbital tug with tow hardpoints, yellow and grey paint, hazard stripes, scraped and grimy"}
for k,d in SH.items(): add('ship_'+k,['ship_%s.glb'%k],'a spaceship hull: '+d+'; '+STYLE)
SET={'station_post':"a frontier trading post station, a saloon in space: patched hull modules in rust-red and ochre painted corrugated panels, a cream signboard panel, warm docking lights",
 'station_picket':"an old-world military checkpoint platform: pale grey-green slab, sensor mast, gun turrets, searchlights, yellow and black hazard buoys",
 'rig_refinery':"a huge refinery rig: charcoal and safety-orange steel tanks, yellow gantries, flare stacks, scorched and sooty",
 'settlement_hab':"a patched-together settlement habitat of rings and modules, mismatched hand-painted panels in green, ochre, white and brick red, flags, jury-rigged",
 'setpiece_derelict':"a dead derelict hauler listing with its hull torn open, charred dark plating, rust-orange patches, cream cargo pods, scorched",
 'setpiece_card_barge':"a floating gambling barge with a faded burgundy and brass painted flat hull, a glass dome saloon, strings of lamps",
 'setpiece_wreck_field':"torn hull sections, spars and loose canisters, scorched grey plating with rust-orange",
 'setpiece_convoy':"two convoy tugs towing strings of frost-cage canisters, yellow and grey paint with hazard stripes"}
for k,d in SET.items(): add(k,[k+'.glb'],d+'; '+STYLE)
add('setpiece_remnant_vault',['setpiece_remnant_vault.glb'],"an ancient alien relic: tall smooth monoliths of polished black basalt-like stone in a ring, with faint cold teal carved glyph grooves, weathered and chipped at the edges; cold blue-grey light, evenly lit, bright",neg=NEG)
add('setpiece_rock_lane',['setpiece_rock_lane.glb'],"tumbling mid-grey rocks dusted with pale ice and frost, cratered and cracked, lighter and brighter, evenly lit",neg=NEG)
add('setpiece_leviathan',['setpiece_leviathan.glb'],"a great drifting space animal, segmented body with fins, pale mottled grey-pink leathery hide with old scars and rows of pale glowing spots, evenly lit, bright",neg=NEG)
json.dump(S,open('sheets.json','w'),indent=1); print(len(S),'sheets'); print([ (s['name'],len(s['files'])) for s in S if s['name'].startswith('el_')])
