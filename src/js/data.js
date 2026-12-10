// Game content: roles, crew generation tables, ships, weapons, modules, factions, stakes, encounters.
// Everything here is original. Add content by appending to these tables.

export const ROLES = ['commander', 'helm', 'engineer', 'tactical', 'comms', 'science'];
export const ROLE_NAME = { commander: 'Commander', helm: 'Helm', engineer: 'Engineer', tactical: 'Tactical', comms: 'Comms', science: 'Science' };
export const ROLE_ABBR = { commander: 'CMD', helm: 'HLM', engineer: 'ENG', tactical: 'TAC', comms: 'COM', science: 'SCI' };
export const ROLE_COLOR = { commander: '#e8b04a', helm: '#5fd0c8', engineer: '#e07a3a', tactical: '#e0504a', comms: '#b88ae8', science: '#7ed060' };
export const REQUIRED = ['commander', 'helm', 'engineer'];
// Where an empty optional station's duties fold to (design doc 4)
export const FOLD = { tactical: 'helm', comms: 'commander', science: 'commander' };

export const SPECIES = {
  human: { name: 'Human', skin: ['#c98d6a', '#8a5a3c', '#e0b48f', '#5b3a28'], first: ['Mara', 'Jett', 'Odile', 'Cass', 'Ruben', 'Hollis', 'Wren', 'Abel', 'Ines', 'Tobiah', 'Della', 'Silas', 'June', 'Amos', 'Petra', 'Colt', 'Nadia', 'Ezra', 'Lupe', 'Hank', 'Yara', 'Dov', 'Kit', 'Reya'], last: ['Calloway', 'Brannick', 'Oyelaran', 'Szabo', 'Marchetti', 'Quill', 'Haverty', 'Achterberg', 'Vance', 'Okonkwo', 'Delacroix', 'Rusk', 'Teller', 'Ibarra', 'Lindqvist', 'Moraine', 'Pike', 'Whitlow'] },
  vesk: { name: 'Vesk', skin: ['#8fa3b0', '#6d8594', '#a9b9c2'], first: ['Tharn', 'Ussk', 'Velar', 'Krell', 'Ossa', 'Brenn', 'Ylva', 'Harrow'], last: ['of Cold Shelf', 'Nine-Winters', 'Glassback', 'Longhaul', 'Stillwater', 'Rimeborn'] },
  orrin: { name: 'Orrin', skin: ['#b8a14c', '#9c8a3e', '#c9b45e'], first: ['Pip', 'Tocka', 'Mimsel', 'Quodd', 'Lisk', 'Bexa', 'Nub', 'Tiv'], last: ['Thrice-Counted', 'Smallhands', 'Pocket', 'Oddwire', 'Quickmend', 'Burrow'] },
  saelith: { name: 'Saelith', skin: ['#5c8a6e', '#4a7a8a', '#6a9a7a'], first: ['Ael', 'Sereth', 'Ivo', 'Lhan', 'Morrow', 'Teyl', 'Nai', 'Esh'], last: ['who Listens', 'of the Long Drift', 'Half-Song', 'Dimwater', 'Farcaller', 'Lowlight'] },
};

// Trait mods apply to checks carrying the matching tag ("all" = every check).
export const TRAITS = {
  steady: { name: 'Steady Hands', boon: 1, desc: '+2 to weapon fire', mods: { fire: 2 } },
  silver: { name: 'Silver Tongue', boon: 1, desc: '+2 to talk, bluff and haggle', mods: { talk: 2 } },
  grease: { name: 'Grease Monkey', boon: 1, desc: '+2 to repairs and rigging', mods: { rig: 2 } },
  hawk: { name: 'Hawk-Eyed', boon: 1, desc: '+2 to scans and spotting', mods: { scan: 2 } },
  ace: { name: 'Born Pilot', boon: 1, desc: '+2 to flying and evading', mods: { fly: 2 } },
  gambler: { name: 'Gambler', boon: 1, desc: 'Crits on 19-20, but busts on 1-2', crit: 19, bust: 2 },
  xeno: { name: 'Xenophile', boon: 1, desc: '+3 with strange life and signals', mods: { xeno: 3 } },
  oldhand: { name: 'Old Hand', boon: 1, desc: '+1 to everything when hull is under half', cond: 'hurt', mods: { all: 1 } },
  calm: { name: 'Cool Head', boon: 1, desc: 'Gains stress half as often', stressHalf: 1 },
  hothead: { name: 'Hothead', boon: 0, desc: '+1 to fire, -2 to talk', mods: { fire: 1, talk: -2 } },
  oldinjury: { name: 'Old Injury', boon: 0, desc: '-2 to everything when stressed', cond: 'stressed', mods: { all: -2 } },
  superst: { name: 'Superstitious', boon: 0, desc: '-2 near derelicts and anomalies', mods: { eerie: -2 } },
  jumpy: { name: 'Jumpy', boon: 0, desc: '-2 when hull is under a third', cond: 'dire', mods: { all: -2 } },
  greedy: { name: 'Greedy', boon: 0, desc: 'Gains stress when scrip runs low', greedy: 1 },
  bottle: { name: 'Bottle Habit', boon: 0, desc: '-1 to everything when supplies are low', cond: 'lowsup', mods: { all: -1 } },
  rusty: { name: 'Rusty', boon: 0, desc: '-1 to their own station, learns fast (+50% xp)', mods: { own: -1 }, xp: 1.5 },
};

// Two families (Ben, 12-10). ENERGY weapons hit at light speed and mostly pour HEAT into the target (heat per shot), plus a
// little hull damage; firing them warms your own ship (self). KINETIC weapons do hull damage but fly at spd hexes per tick:
// anything that can't reach its aim hex in the tick it fires becomes a projectile in flight that ships can dodge by leaving
// the aim hex. Torpedoes (homing) re-aim at the start of each turn until their fuel (ttl turns) runs out. Flak shoots down
// torpedoes that come within 2 hexes.
export const WEAPONS = {
  repeater: { name: 'Sixgun Repeater', kind: 'kinetic', arc: 'turret', rmin: 1, rmax: 4, dmg: 2, shots: 2, pow: 1, acc: 0, spd: 3, snd: 'shot', cost: 220 },
  coil: { name: 'Coil Lance', kind: 'energy', arc: 'fore', rmin: 1, rmax: 6, dmg: 1, heat: 6, shots: 1, pow: 2, acc: 1, self: 2, snd: 'lance', cost: 420 },
  scorcher: { name: 'Scorch Projector', kind: 'energy', arc: 'turret', rmin: 0, rmax: 3, dmg: 0, heat: 2, shots: 2, pow: 1, acc: 1, self: 1, snd: 'lance', cost: 300 },
  flak: { name: 'Buckshot Flak', kind: 'kinetic', arc: 'turret', rmin: 0, rmax: 2, dmg: 1, shots: 4, pow: 1, acc: 2, spd: 4, pd: 1, snd: 'fan', cost: 260 },
  thumper: { name: 'Thumper Torpedo', kind: 'kinetic', arc: 'fore', rmin: 2, rmax: 7, dmg: 9, shots: 1, pow: 1, acc: 2, spd: 1, homing: 1, ttl: 3, snd: 'torp', cost: 520 },
  cagecannon: { name: 'Cage Cannon', kind: 'kinetic', arc: 'fore', rmin: 1, rmax: 6, dmg: 10, shots: 1, pow: 3, acc: 0, spd: 2, snd: 'torp', cost: 900, depth: 2 },
  broadside: { name: 'Rimfire Broadside', kind: 'kinetic', arc: 'broad', rmin: 1, rmax: 3, dmg: 3, shots: 3, pow: 2, acc: 0, spd: 3, snd: 'fan', cost: 620, depth: 1 },
  sunlamp: { name: 'Sunlamp Array', kind: 'energy', arc: 'broad', rmin: 1, rmax: 4, dmg: 1, heat: 4, shots: 2, pow: 3, acc: 0, self: 3, snd: 'lance', cost: 760, depth: 1 },
};

export const COMPONENTS = ['reactor', 'engines', 'weapons', 'radiators', 'sensors', 'bridge', 'life', 'cargo'];
export const COMP_NAME = { reactor: 'Reactor', engines: 'Engines', weapons: 'Weapons', radiators: 'Radiators', sensors: 'Sensors', bridge: 'Bridge', life: 'Life support', cargo: 'Cargo bay' };

// Enemy and neutral hulls. slot = art slot used for the 3D model.
export const HULLS = {
  raider: { name: 'Raider skiff', slot: 'ship_raider', hull: 9, cap: 8, vent: 2, speed: 4, def: 10, weapons: ['repeater'], loot: 120, size: 1 },
  lancer: { name: 'Lancer gunship', slot: 'ship_lancer', hull: 18, cap: 12, vent: 3, speed: 3, def: 9, weapons: ['coil', 'scorcher'], loot: 260, size: 1.6 },
  warden: { name: 'Warden cruiser', slot: 'ship_warden', hull: 34, cap: 22, vent: 5, speed: 2, def: 7, weapons: ['coil', 'thumper', 'repeater', 'flak'], loot: 520, size: 3 },
  frigate: { name: 'Frigate', slot: 'ship_frigate', hull: 24, cap: 16, vent: 4, speed: 3, def: 9, weapons: ['coil', 'thumper'], loot: 380, size: 2 },
  yacht: { name: 'Armed yacht', slot: 'ship_yacht', hull: 14, cap: 10, vent: 3, speed: 4, def: 10, weapons: ['scorcher', 'flak'], loot: 400, size: 1.4 },
  miner: { name: 'Mining skiff', slot: 'ship_miner', hull: 10, cap: 10, vent: 2, speed: 2, def: 8, weapons: [], loot: 90, size: 1.2 },
  tug: { name: 'Convoy tug', slot: 'ship_tug', hull: 22, cap: 14, vent: 2, speed: 2, def: 6, weapons: ['repeater'], loot: 300, size: 2.2 },
};

export const MODULES = {
  plating: { name: 'Riveted plating', desc: '+6 max hull', cost: 300, apply: s => { s.hullMax += 6; s.hull += 6; } },
  liner: { name: 'Thermal liner', desc: '+4 heat capacity (a frost-cage sink in the hull)', cost: 450, apply: s => { s.heatCap += 4; } },
  racks: { name: 'Canister racks', desc: '+3 cargo canisters', cost: 260, apply: s => { s.cargoCap += 3; } },
  emitter: { name: 'Radiator vanes', desc: 'Vents 2 more heat every turn', cost: 400, apply: s => { s.cool += 2; } },
  mast: { name: 'Sensor mast', desc: '+2 to scans, +1 to hit', cost: 350, apply: s => { s.senBonus += 1; } },
  hardpoint: { name: 'Extra hardpoint', desc: 'Mount one more weapon (max 4)', cost: 380, apply: s => { s.hardpoints = Math.min(4, s.hardpoints + 1); } },
  coil2: { name: 'Hot coil', desc: 'Mining yields +50%', cost: 500, apply: s => { s.coilBonus += 0.5; } },
  core: { name: 'Uprated core', desc: '+2 reactor output', cost: 650, apply: s => { s.reactorMax += 2; } },
  bunks: { name: 'Extra bunks', desc: 'Room for 2 more crew', cost: 240, apply: s => { s.bunks += 2; } },
};

// Faction templates. kind drives behavior and which encounters/contracts they show up in.
export const FACTION_KINDS = {
  company: { label: 'Company', names: ['{A}-{B} Extraction', '{A} & {B} Haulage', 'Consolidated {A}', '{A} Cryogenics'], color: '#5fa8d8', hostileHull: 'lancer' },
  baron: { label: 'Baron', names: ['House {L}', 'The {L} Holdings', 'Baron {F} {L}'], color: '#d8a24a', hostileHull: 'yacht' },
  settlement: { label: 'Settlement', names: ['Free Hab of {P}', '{P} Compact', 'Council of {P}'], color: '#7ec27e', hostileHull: 'raider' },
  military: { label: 'Old-world military', names: ['{N} Expeditionary Wing', 'Picket Fleet of {N}', '{N} Survey Command'], color: '#9aa4b0', hostileHull: 'frigate' },
  raiders: { label: 'Raiders', names: ['the {G} Riders', 'the {G} Gang', '{F}\'s {G}s'], color: '#e05a4a', hostileHull: 'raider' },
  guild: { label: 'Assayers guild', names: ['Assayers of {P}', 'The {A} Guild of Refiners'], color: '#c0a0e0', hostileHull: 'lancer' },
  cult: { label: 'Cult', names: ['Choir of the {C}', 'Children of the {C}', 'Watchers of the {C}'], color: '#e080b8', hostileHull: 'raider' },
  motes: { label: 'The motes', names: ['the Mote Choir'], color: '#a0e8ff', alien: 1 },
  remnant: { label: 'The Remnant', names: ['the Caretakers'], color: '#e0d090', alien: 1 },
  loomers: { label: 'Loomers', names: ['the Loomer herds'], color: '#8aa8ff', alien: 1 },
};
export const FNAME = {
  A: ['Halloway', 'Strand', 'Kettering', 'Ardent', 'Morrow', 'Blackwater', 'Tessaly', 'Vantage', 'Oakhurst', 'Pellam'],
  B: ['Strand', 'Coyle', 'Sons', 'Rowe', 'Daugherty', 'Lisle'],
  L: ['Vell', 'Okafor-Pryce', 'Castellane', 'Drummond', 'Ashgrove', 'Merriweather', 'Saltonstall'],
  F: ['Oskar', 'Lavinia', 'Bartholo', 'Magda', 'Corwin', 'Ysolde', 'Jedediah'],
  P: ['Cinderlee', 'New Harrowgate', 'Tallow Ring', 'Saint Brigid\'s Reach', 'Hopewell', 'Fennick Station', 'Lark'],
  N: ['Tarsis', 'the Ostmark Union', 'Caldera Republic', 'the Southern Concord', 'Meridian'],
  G: ['Scorch', 'Rimeshot', 'Dust Devil', 'Cold Iron', 'Hollowpoint', 'Snakeeye'],
  C: ['Cold Light', 'Glass Dawn', 'Seventh Cage', 'Unmelting'],
};

// Run Stakes: the run's hidden reason to be here. beats = encounter ids placed one per sector, last is the climax.
export const STAKES = {
  debt: { name: 'The note on the ship', beats: ['debt1', 'debt2', 'debt3'], start: { scrip: 150 } },
  crate: { name: 'The sealed crate', beats: ['crate1', 'crate2', 'crate3'], start: { scrip: 250 }, cargo: [{ g: 'crate', stab: 100 }] },
  bounty: { name: 'A price on a head', beats: ['bounty1', 'bounty2', 'bounty3'], start: { scrip: 300 } },
  claim: { name: 'The disputed claim', beats: ['claim1', 'claim2', 'claim3'], start: { scrip: 200 } },
  convoy: { name: 'The lost convoy', beats: ['conv1', 'conv2', 'conv3'], start: { scrip: 220 } },
  survey: { name: 'The old survey', beats: ['surv1', 'surv2', 'surv3'], start: { scrip: 180 } },
  pilgrim: { name: 'The quiet passenger', beats: ['pil1', 'pil2', 'pil3'], start: { scrip: 320 } },
  strike: { name: 'The strike fund', beats: ['str1', 'str2', 'str3'], start: { scrip: 400 } },
};
// Endings: [title, epilogue]
export const ENDINGS = {
  free: ['Free and clear', 'The note is paid. The ship is yours, every rivet and every rattle.'],
  favors: ['The frontier\'s debt', 'The people you helped came when it counted. The Baron learned what a reputation is worth.'],
  seed: ['The seed goes home', 'The crate\'s cold light rejoined the swarm. Somewhere deep in the Reach, something sings your ship\'s name.'],
  guild: ['Sold to the guild', 'You are rich. The motes will remember what you sold.'],
  truth: ['The record set straight', 'Every relay in the sector carried the truth. Your crewmate walks free.'],
  outlaw: ['Outlaws forever', 'You broke the tribunal\'s blockade. There is no going back, and nobody aboard wants to.'],
  claim: ['Staked and held', 'The court ruled for you. Your claim, your cloud, your fortune.'],
  claimgun: ['Held by force', 'The claim is yours because nobody can take it from you. For now.'],
  convoy_truth: ['The manifest', 'The company\'s books went out on every band. Thirty dead haulers got their names back.'],
  convoy_gun: ['Settled in fire', 'The director\'s cruiser burns at the passage. Nobody will ever prove why. You know.'],
  convoy_paid: ['Hush money', 'You took the payoff. The convoy stays lost, and your hold stays full.'],
  survey_public: ['Open ground', 'You filed the old survey on every band. A hundred small ships race for the motherlode, and none of them is a baron\'s.'],
  survey_sold: ['A baron\'s fortune', 'The Baron paid for the survey in refined cage. You will never haul again unless you want to.'],
  survey_mined: ['First coil in', 'You mined the motherlode under fire. Your name is on the oldest claim in the Reach.'],
  pilgrim_home: ['The pilgrim walks', 'The preacher stepped out into the swarm and the swarm sang back. The Choir names a hymn for your ship.'],
  pilgrim_kept: ['The pilgrim stays', 'The preacher stayed aboard, quiet and grateful. Some arrivals are their own kind of ending.'],
  strike_won: ['The lockout breaks', 'The blockade lifts. The miners go back to work on their own terms, and they paint your hull number on the rig.'],
  strike_sold: ['The fund is spent', 'You kept the strike fund. The rigs went quiet in a different way.'],
  strike_deal: ['A handshake at the passage', 'Company and miners signed on your deck. Both sides grumble. Nobody starves.'],
};

// Frost-cage grades: base sale price per canister.
export const GRADES = { raw: { name: 'Raw vapor', price: 60, decay: 0.5 }, crude: { name: 'Crude frost-cage', price: 160, decay: 1 }, refined: { name: 'Refined frost-cage', price: 420, decay: 0.3 }, crate: { name: 'Sealed crate', price: 0, decay: 0 } };

export const NODE_TYPES = {
  port: { name: 'Trading post', icon: 'P', slot: 'station_post' },
  rig: { name: 'Refinery rig', icon: 'R', slot: 'rig_refinery' },
  hab: { name: 'Settlement', icon: 'S', slot: 'settlement_hab' },
  cloud: { name: 'Frost-cage cloud', icon: '*', slot: 'nebula_cloud' },
  event: { name: 'Unknown', icon: '?' },
  hostile: { name: 'Contested space', icon: '!' },
  gate: { name: 'Deep passage', icon: '>' },
};

/* ======================= ENCOUNTERS =======================
 Each encounter: { id, kind, where:[node types], minDepth, title, scene (3D set piece), ships (shown outside), stages }
 stage: { text, scan (revealed by Science scan button), signal:{f,b} (Comms lock), reso:{r,s} (reactor+sweep resonance),
          clock:{ each: outcome, max, final: outcome }, opts:[option] }
 option: { st: station, t: label, dc, tags, cost:{res}, req:{scan|lock|reso|cargo|scrip...}, ok:outcome, no:outcome }
 outcome: { text, go: stage | undefined (ends), res:{scrip,fuel,supplies,parts,probes,hull}, stress, cargo:[[grade,n,stab]],
            att:[[factionRef, n], ...], deed:[factionRef, tag], combat:{ships, f}, injure:1, recruit:1, flag, echo:[encId, delay], mine:1, port:1 }
 factionRef: 'local' | a faction kind ('raiders', 'company', ...)
*/
import { MORE_ENCOUNTERS } from './encounters.js';
export const ENCOUNTERS = [
  { id: 'distress_miner', where: ['cloud', 'event'], title: 'Coolant alarm', scene: 'miner', stages: {
    s: { text: 'A mining skiff hangs in the cloud, coil glowing white. Their alarm bleeds onto open channel. Behind it, the cloud is warming.', scan: 'Cloud temperature climbing 3 degrees a minute. About four minutes before it catches. The skiff\'s coil is jammed on.',
      clock: { each: { text: 'The cloud brightens.', stress: 1 }, max: 3, final: { text: 'The cloud goes up. A wall of white heat rolls over you.', res: { hull: -8 }, cargoShock: 30, deed: ['local', 'fled_furnace'] } },
      opts: [
        { st: 'comms', t: 'Talk their engineer through a manual vent', dc: 13, tags: ['talk'], ok: { text: 'The coil dies. A shaky voice: "We owe you. Ask for Hollis at any post."', res: { scrip: 120 }, att: [['local', 15]], deed: ['local', 'saved_miners'], xp: 2 }, no: { text: 'Static. The coil keeps climbing.', go: 's' } },
        { st: 'helm', t: 'Grapple the skiff and drag it clear', dc: 14, tags: ['fly'], ok: { text: 'You haul them out as the cloud flashes behind you. Their crew bangs on the hull in thanks.', res: { scrip: 160 }, att: [['local', 20]], deed: ['local', 'saved_miners'], xp: 2 }, no: { text: 'The tow line snaps. Heat scorches the hull.', res: { hull: -3 }, go: 's' } },
        { st: 'engineer', t: 'Cut their coil loose with a power spike', dc: 12, tags: ['rig'], req: { scan: 1 }, ok: { text: 'The coil tumbles free and fizzles out. The skiff limps away, flashing its lights.', res: { parts: 2 }, att: [['local', 10]], deed: ['local', 'saved_miners'], xp: 2 }, no: { text: 'The spike bounces off their shielding.', go: 's' } },
        { st: 'commander', t: 'Leave them to it and jump clear', ok: { text: 'You burn away. Behind you, the cloud blooms white, then dark. Nobody hails.', res: { fuel: -1 }, deed: ['local', 'left_miners'], att: [['local', -10]], stress: 1 } },
      ] } } },
  { id: 'claim_jumpers', where: ['cloud', 'event', 'hostile'], title: 'Claim jumpers', scene: 'raiders', ships: ['raider', 'raider'], stages: {
    s: { text: 'Two skiffs drop out of the haze, guns already warm. "Canisters or your hide, hauler. Your pick."', scan: 'Lead skiff is running on a cracked reactor. One good hit would finish it.',
      opts: [
        { st: 'comms', t: 'Bluff: claim you\'re running for the Wardens', dc: 14, tags: ['talk'], ok: { text: 'A long pause. "...Not worth it." They peel off.', deed: ['raiders', 'bluffed'], xp: 1 }, no: { text: '"Nice try." The lead skiff opens up.', combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
        { st: 'commander', t: 'Hand over two canisters', req: { cargo: 2 }, ok: { text: 'They take the canisters and whoop off into the haze.', loseCargo: 2, deed: ['raiders', 'paid_off'], att: [['raiders', 5]] } },
        { st: 'tactical', t: 'Put a warning round across their nose', dc: 12, tags: ['fire'], req: { scan: 1 }, ok: { text: 'The round clips the cracked reactor housing. They scatter.', deed: ['raiders', 'faced_down'], att: [['raiders', -5]], xp: 2 }, no: { text: 'The warning starts the fight.', combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
        { st: 'tactical', t: 'Open fire', ok: { combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
      ] } } },
  { id: 'derelict', where: ['event', 'hostile', 'cloud'], title: 'Derelict hauler', scene: 'derelict', stages: {
    s: { text: 'A hauler like yours drifts with its cargo doors open. The name on the hull has been scraped off by hand.', scan: 'One life sign, weak. Two canisters still racked, stability poor. Something rigged to the airlock.', tags: ['eerie'],
      opts: [
        { st: 'science', t: 'Scan before anyone goes over', ok: { text: 'You run a full sweep.', scanNow: 1, go: 's' }, hide: { scan: 1 } },
        { st: 'engineer', t: 'Board and strip it for parts', dc: 12, tags: ['rig', 'eerie'], ok: { text: 'You come back with parts, a log tape, and the feeling of being watched.', res: { parts: 3 }, flag: 'derelict_tape', xp: 1 }, no: { text: 'The airlock was rigged. The blast throws your boarding team.', injure: 1, res: { parts: 1 } } },
        { st: 'engineer', t: 'Disarm the airlock, then board', dc: 13, tags: ['rig'], req: { scan: 1 }, ok: { text: 'Trap pulled. Inside: a survivor in a cold-sleep pod, and racked canisters.', go: 'pod', xp: 2 }, no: { text: 'It blows. Shrapnel rattles off the hull.', res: { hull: -3 }, injure: 1 } },
        { st: 'commander', t: 'Mark it and move on', ok: { text: 'You log the position. Someone might pay for it later.' } },
      ] },
    pod: { text: 'The pod reads one living person, wanted by nobody you know of. The canisters hum, unstable.',
      opts: [
        { st: 'science', t: 'Wake the sleeper', dc: 11, tags: ['scan'], ok: { text: 'They wake gasping, and ask if they can work for passage.', recruit: 1, xp: 1 }, no: { text: 'The revival fails. You give them a spacer\'s burial.', stress: 1 } },
        { st: 'engineer', t: 'Haul the canisters across', dc: 12, tags: ['rig'], req: { space: 2 }, ok: { text: 'Two crude canisters, cold enough. For now.', cargo: [['crude', 2, 55]] }, no: { text: 'One cracks in the transfer. The flash scorches your hull.', res: { hull: -4 }, cargo: [['crude', 1, 40]] } },
        { st: 'commander', t: 'Take the pod and the canisters, then go', ok: { text: 'Everything aboard. Nobody sleeps easy.', recruit: 1, cargo: [['crude', 2, 45]], stress: 1 } },
      ] } } },
  { id: 'mote_choir', where: ['event', 'cloud'], title: 'The glittering cloud', scene: 'motes', stages: {
    s: { text: 'A shimmer drifts toward you, thick as smoke and singing on every band. Where it touches the hull, systems go dark.', scan: 'Microbial swarm. It pulses heat in a repeating pattern. Its core is buried in the middle.', signal: { f: 0.27, b: 3 }, reso: { r: 0.7, s: 0.35 }, tags: ['xeno'],
      clock: { each: { text: 'The swarm settles on another system.', compHit: 1 }, max: 4, final: { text: 'The swarm blankets the ship. You jump blind and lose half the night to repairs.', res: { hull: -6, fuel: -1 }, deed: ['motes', 'fled'] } },
      opts: [
        { st: 'comms', t: 'Answer its heat-song with the reactor', req: { lock: 1, reso: 1 }, tags: ['xeno'], dc: 10, ok: { text: 'The song changes key. The shimmer withdraws, and a few motes trail behind like a wake.', go: 'talk', xp: 3 }, no: { text: 'The song falters. The swarm presses closer.', go: 's' } },
        { st: 'science', t: 'Find the resonance that kills it', dc: 14, tags: ['scan', 'xeno'], req: { scan: 1 }, ok: { text: 'The swarm shatters into dust. You scoop rare biomass, worth a fortune to someone.', res: { scrip: 380 }, deed: ['motes', 'killed_choir'], att: [['motes', -60], ['cult', -30]], xp: 2 }, no: { text: 'Wrong pitch. It only agitates it.', go: 's' } },
        { st: 'tactical', t: 'Burn through to the core', dc: 15, tags: ['fire'], ok: { text: 'The core bursts. The cloud goes dim and silent. Hull scorched from the backwash.', res: { hull: -4 }, deed: ['motes', 'killed_choir'], att: [['motes', -60], ['cult', -30]], xp: 2 }, no: { text: 'You miss the core. The backwash scorches the hull.', res: { hull: -4 }, injure: 1, go: 's' } },
        { st: 'helm', t: 'Spool and outrun it', dc: 12, tags: ['fly'], ok: { text: 'You slip out of the shimmer. It does not follow. Not yet.', res: { fuel: -1 }, deed: ['motes', 'fled'], echo: ['mote_return', 4] }, no: { text: 'It clings to the hull as you burn.', compHit: 1, go: 's' } },
      ] },
    talk: { text: 'The swarm holds still, waiting. Your reactor hums its last phrase back at you.',
      opts: [
        { st: 'commander', t: 'Say: we are not food', ok: { text: 'It drifts away. Later, you notice other swarms part for you.', deed: ['motes', 'not_food'], att: [['motes', 50], ['cult', 20]], flag: 'motes_friend' } },
        { st: 'commander', t: 'Say: follow us', ok: { text: 'It falls in behind you like a hound. For a while.', deed: ['motes', 'follow'], att: [['motes', 20]], flag: 'motes_follow', echo: ['mote_ally', 3] } },
      ] } } },
  { id: 'mote_return', echo: 1, title: 'The shimmer returns', scene: 'motes', stages: {
    s: { text: 'You know this song. The swarm found you again, and it\'s bigger.', signal: { f: 0.27, b: 3 }, reso: { r: 0.7, s: 0.35 }, tags: ['xeno'],
      clock: { each: { text: 'It settles on another system.', compHit: 1 }, max: 3, final: { text: 'You jump blind with the swarm still on you.', res: { hull: -8, fuel: -1 } } },
      opts: [
        { st: 'comms', t: 'Answer its heat-song', req: { lock: 1, reso: 1 }, dc: 11, tags: ['xeno'], ok: { text: 'It falls quiet, considers, and lets you go.', deed: ['motes', 'not_food'], att: [['motes', 30]] }, no: { go: 's', text: 'It doesn\'t understand you.' } },
        { st: 'helm', t: 'Run again', dc: 14, tags: ['fly'], ok: { text: 'You lose it in a dense pocket.', res: { fuel: -1 } }, no: { compHit: 1, go: 's', text: 'It keeps pace.' } },
      ] } } },
  { id: 'mote_ally', echo: 1, title: 'A hound in the haze', scene: 'motes', stages: {
    s: { text: 'Raiders hail you, then their channel fills with singing. The swarm that follows you is eating their hull.', opts: [
      { st: 'commander', t: 'Watch, then pick through what\'s left', ok: { text: 'Their wreck is picked clean by the motes, but they leave you the cargo.', cargo: [['crude', 2, 60]], res: { scrip: 150 }, deed: ['raiders', 'mote_master'], att: [['raiders', -15]] } },
    ] } } },
  { id: 'toll_post', where: ['event', 'hostile'], title: 'Toll gate', scene: 'gate', ships: ['yacht'], stages: {
    s: { text: 'A gaudy yacht sits across the lane beside a painted buoy. "This lane belongs to {baron}. Forty scrip, or turn around."', scan: 'Their main gun is cold. They are bluffing about something.',
      opts: [
        { st: 'commander', t: 'Pay the toll', cost: { scrip: 40 }, ok: { text: 'They wave you through with a little salute.', att: [['baron', 5]] } },
        { st: 'comms', t: 'Haggle it down', dc: 12, tags: ['talk'], ok: { text: '"Twenty, and tell nobody." Done.', res: { scrip: -20 }, att: [['baron', 2]], xp: 1 }, no: { text: '"Sixty now. For the attitude."', res: { scrip: -60 } } },
        { st: 'helm', t: 'Run the gate', dc: 13, tags: ['fly'], ok: { text: 'You blow past before their guns come up. They\'ll remember the hull number.', deed: ['baron', 'ran_toll'], att: [['baron', -15]], xp: 1 }, no: { text: 'They were ready for that.', combat: { ships: ['yacht'], f: 'baron' } } },
        { st: 'tactical', t: 'Shoot the buoy and dare them', dc: 14, tags: ['fire'], req: { scan: 1 }, ok: { text: 'The buoy goes dark. The yacht stays very still while you pass.', deed: ['baron', 'shot_buoy'], att: [['baron', -20], ['settlement', 10]], xp: 2 }, no: { combat: { ships: ['yacht'], f: 'baron' }, text: 'They take it personally.' } },
      ] } } },
  { id: 'inspection', where: ['event', 'hostile', 'port'], minDepth: 1, title: 'Inspection', scene: 'military', ships: ['frigate'], stages: {
    s: { text: 'A clean grey frigate locks on. "Hauler, this is {military}. Heave to for inspection. Any frost-cage aboard will be logged and taxed."',
      opts: [
        { st: 'commander', t: 'Submit to inspection', ok: { text: 'They tax a canister and leave a stamp on your log.', loseCargo: 1, att: [['military', 10]], flag: 'inspected' } },
        { st: 'comms', t: 'Forge a clearance from a rival flag', dc: 15, tags: ['talk'], req: { lock: 1 }, signal: { f: 0.62, b: 1 }, ok: { text: 'Their officer squints at the code and lets you pass.', deed: ['military', 'forged_papers'], xp: 2 }, no: { text: '"That code is two years dead." Guns come up.', combat: { ships: ['frigate'], f: 'military' }, deed: ['military', 'forged_papers'] } },
        { st: 'helm', t: 'Spool and bolt', dc: 15, tags: ['fly'], ok: { text: 'You outrun them, and now you are on a list somewhere.', deed: ['military', 'fled_inspection'], att: [['military', -20]], res: { fuel: -1 } }, no: { combat: { ships: ['frigate'], f: 'military' } } },
      ] } } },
  { id: 'beacon', where: ['event'], title: 'A hymn on the wire', scene: 'beacon', stages: {
    s: { text: 'A buoy spins slowly, broadcasting the same eleven notes on a band nobody uses.', signal: { f: 0.81, b: 2 }, scan: 'The buoy is old. Its antenna is tuned to a band you could reach with the Comms band switch.',
      opts: [
        { st: 'comms', t: 'Lock the signal and decode it', req: { lock: 1 }, dc: 11, tags: ['xeno'], ok: { text: 'Coordinates and a hymn verse. Someone hid something nearby.', go: 'cache', xp: 2 }, no: { text: 'You lose the thread of it.', go: 's' } },
        { st: 'tactical', t: 'Shoot it for salvage', ok: { text: 'You crack it open. A few parts, and a feeling you broke something holy.', res: { parts: 2 }, deed: ['cult', 'shot_beacon'], att: [['cult', -25]] } },
        { st: 'commander', t: 'Leave it singing', ok: { text: 'The notes fade behind you.' } },
      ] },
    cache: { text: 'The coordinates lead to a cold drift of rock. Something is welded to it.', opts: [
      { st: 'engineer', t: 'Cut the cache free', dc: 12, tags: ['rig'], ok: { text: 'A strongbox: scrip, a refined canister, and a cult tract.', res: { scrip: 200 }, cargo: [['refined', 1, 90]], deed: ['cult', 'took_tithe'], att: [['cult', -10]] }, no: { text: 'The cutting torch sparks the box. Half of it burns.', res: { scrip: 80 } } },
      { st: 'comms', t: 'Rebroadcast the verse and wait', dc: 12, tags: ['talk'], ok: { text: 'A cult shuttle arrives, blesses you, and pays for the courtesy.', res: { scrip: 140, supplies: 2 }, att: [['cult', 25]], deed: ['cult', 'kept_faith'] }, no: { text: 'Nobody comes.' } },
    ] } } },
  { id: 'ion_squall', where: ['event', 'cloud', 'hostile'], title: 'Ion squall', scene: 'squall', stages: {
    s: { text: 'The haze ahead crawls with violet lightning. Comms dissolve into hiss. Your canisters tick louder.', scan: 'There is a calm lane through it, if Helm can hold the line.',
      clock: { each: { text: 'Lightning rakes the hull.', res: { hull: -2 }, cargoShock: 10 }, max: 3, final: { text: 'You finally break out, smoking.', res: { hull: -3 } } },
      opts: [
        { st: 'helm', t: 'Thread the calm lane', dc: 13, tags: ['fly'], req: { scan: 1 }, ok: { text: 'You slip through without a scratch.', xp: 2 }, no: { text: 'You lose the lane.', res: { hull: -2 }, go: 's' } },
        { st: 'engineer', t: 'Open the radiators and plow through', dc: 11, tags: ['rig'], ok: { text: 'The radiators glow white but hold.', res: { fuel: -1 }, xp: 1 }, no: { text: 'A radiator vane snaps.', res: { hull: -4 }, cargoShock: 15 } },
        { st: 'commander', t: 'Wait it out', ok: { text: 'You drift for a day. The squall passes. Supplies don\'t.', res: { supplies: -2 } } },
      ] } } },
  { id: 'drift_canisters', where: ['cloud', 'event'], title: 'Loose canisters', scene: 'canisters', stages: {
    s: { text: 'Canisters tumble through the haze, a broken tow string. No tug in sight. Their cores flicker amber.', scan: 'Three still hold. The rest will crack within the hour. The tug\'s owner is {company}.',
      opts: [
        { st: 'engineer', t: 'Net the good ones and cool them', dc: 12, tags: ['rig'], req: { scan: 1, space: 1 }, ok: { text: 'Three canisters racked and chilled.', cargo: [['crude', 3, 70]], xp: 1 }, no: { text: 'One cracks in the net.', res: { hull: -3 }, cargo: [['crude', 2, 50]] } },
        { st: 'helm', t: 'Scoop as many as you can', dc: 10, tags: ['fly'], req: { space: 1 }, ok: { text: 'You grab what you can.', cargo: [['crude', 3, 45]] }, no: { text: 'A canister pops against the hull.', res: { hull: -4 }, cargo: [['crude', 1, 40]] } },
        { st: 'comms', t: 'Hail the owner and report it', dc: 10, tags: ['talk'], ok: { text: '{company} thanks you, and pays a finder\'s fee.', res: { scrip: 90 }, att: [['company', 15]], deed: ['company', 'honest_finder'] }, no: { text: 'No answer. The canisters drift on.' } },
      ] } } },
  { id: 'settlement_plea', where: ['hab', 'event'], dock: 1, title: 'Short rations', scene: 'hab', stages: {
    s: { text: 'A patched-together hab blinks its lights at you in slow pulses. "{settlement} to passing ship. We are out of filters. Anything helps."',
      opts: [
        { st: 'commander', t: 'Give them supplies (3)', cost: { supplies: 3 }, ok: { text: 'They send back a jar of something homemade and a crewmember\'s name to remember you by.', att: [['settlement', 25]], deed: ['settlement', 'fed_hab'], resolve: 1 } },
        { st: 'engineer', t: 'Patch their filters yourself', dc: 13, tags: ['rig'], cost: { parts: 1 }, ok: { text: 'Their air clears. A kid waves at your viewport.', att: [['settlement', 30]], deed: ['settlement', 'fed_hab'], resolve: 1, xp: 2 }, no: { text: 'You make it worse before you make it better. They thank you anyway.', att: [['settlement', 5]] } },
        { st: 'comms', t: 'Sell them supplies at a fair price', cost: { supplies: 2 }, ok: { text: 'They pay what they can.', res: { scrip: 70 }, att: [['settlement', 8]] } },
        { st: 'commander', t: 'Wish them luck', ok: { text: 'The lights stop blinking as you pass.', att: [['settlement', -5]] } },
      ] } } },
  { id: 'ambush', where: ['hostile'], title: 'Something in the pocket', scene: 'raiders', ships: ['raider', 'lancer'], stages: {
    s: { text: 'The haze here is thick as milk. Your sensors show nothing. That\'s the problem.', scan: 'Two engine signatures, cold-running, dead ahead.',
      opts: [
        { st: 'science', t: 'Sweep the pocket', ok: { scanNow: 1, go: 's', text: 'You sweep it.' }, hide: { scan: 1 } },
        { st: 'tactical', t: 'Fire first into the haze', req: { scan: 1 }, ok: { text: 'You catch them cold.', combat: { ships: ['raider', 'lancer'], f: 'raiders', first: 1 } } },
        { st: 'helm', t: 'Back out slow and quiet', dc: 13, tags: ['fly'], ok: { text: 'You back away. Engines flare in the haze, searching, then go cold again.' }, no: { text: 'They light you up.', combat: { ships: ['raider', 'lancer'], f: 'raiders' } } },
        { st: 'commander', t: 'Push on through', ok: { combat: { ships: ['raider', 'lancer'], f: 'raiders' }, text: 'The haze erupts with gunfire.' } },
      ] } } },
  { id: 'pod', where: ['event'], title: 'Lifepod', scene: 'pod', stages: {
    s: { text: 'A lifepod beacon, three days old. Inside, someone knocks twice on the glass.', scan: 'One occupant. The pod has a bounty flag from {military}.',
      opts: [
        { st: 'commander', t: 'Bring them aboard as crew', ok: { text: 'They thank you, and don\'t talk about how they got there.', recruit: 1, flag: 'wanted_recruit' } },
        { st: 'comms', t: 'Call it in for the bounty', req: { scan: 1 }, ok: { text: '{military} pays well and asks no questions back.', res: { scrip: 250 }, att: [['military', 15], ['raiders', -10]], deed: ['military', 'turned_in'] } },
        { st: 'commander', t: 'Leave it', ok: { text: 'The knocking stops when you\'re out of range.', stress: 1 } },
      ] } } },
  { id: 'furnace_ruin', where: ['cloud', 'event'], minDepth: 1, title: 'Burned-out claim', scene: 'ruin', stages: {
    s: { text: 'A blast furnace burned here months ago. Melted rigs hang in the cooled haze like sculpture.', scan: 'Pockets of trapped heat. One wrong move cracks your hold. Refined canisters in a half-melted vault.',
      opts: [
        { st: 'helm', t: 'Weave in to the vault', dc: 14, tags: ['fly'], req: { scan: 1 }, ok: { go: 'vault', text: 'You thread between the heat pockets.' }, no: { text: 'A pocket flares against the hull.', res: { hull: -4 }, cargoShock: 20 } },
        { st: 'engineer', t: 'Salvage the outer rigs', dc: 11, tags: ['rig'], ok: { text: 'Good scrap.', res: { parts: 3 } }, no: { text: 'A strut snaps and pins a crewmember.', injure: 1 } },
        { st: 'commander', t: 'Too hot. Leave.', ok: {} },
      ] },
    vault: { text: 'The vault door is warped shut. Inside, refined frost-cage, still stable.', opts: [
      { st: 'engineer', t: 'Cut it open slow', dc: 13, tags: ['rig'], req: { space: 2 }, ok: { cargo: [['refined', 2, 85]], text: 'Two refined canisters. A fortune.', xp: 2 }, no: { text: 'The heat from the torch cracks one.', res: { hull: -5 }, cargo: [['refined', 1, 60]] } },
      { st: 'tactical', t: 'Blow the hinges', dc: 12, tags: ['fire'], req: { space: 1 }, ok: { cargo: [['refined', 1, 70]], text: 'One canister survives the blast.' }, no: { text: 'The vault cracks wide, and so does everything in it.', res: { hull: -6 } } },
    ] } } },
  { id: 'rival_race', where: ['event', 'cloud'], title: 'Race to the claim', scene: 'race', ships: ['miner'], stages: {
    s: { text: 'A fresh rich pocket pings both your sensors and a {company} skiff\'s. Claims go to the first coil in.', opts: [
      { st: 'helm', t: 'Floor it', dc: 13, tags: ['fly'], ok: { text: 'You plant your coil first. The skiff flashes its lights rudely and leaves.', mine: 1, att: [['company', -5]], xp: 1 }, no: { text: 'They beat you by a hull length.' } },
      { st: 'engineer', t: 'Burn a canister for a catalyst kick', req: { cargo: 1 }, ok: { text: 'The catalyst burn kicks you into the pocket first.', loseCargo: 1, mine: 1 } },
      { st: 'comms', t: 'Offer to split it', dc: 11, tags: ['talk'], ok: { text: 'They agree to share. You mine side by side.', mine: 1, att: [['company', 10]], deed: ['company', 'shared_claim'] }, no: { text: 'They laugh and take it all.' } },
    ] } } },
  { id: 'hunters', echo: 1, title: 'Bounty hunters', scene: 'raiders', ships: ['lancer', 'raider'], stages: {
    s: { text: '"{ship}. There\'s paper on you from {hater}. Power down and come quiet."', opts: [
      { st: 'comms', t: 'Offer to buy out the paper', dc: 13, tags: ['talk'], cost: { scrip: 150 }, ok: { text: 'They take the money, tear up the paper, and keep the grudge.' }, no: { combat: { ships: ['lancer', 'raider'], f: 'raiders' }, text: 'They take the money and shoot anyway.' } },
      { st: 'tactical', t: 'Fight', ok: { combat: { ships: ['lancer', 'raider'], f: 'raiders' } } },
      { st: 'helm', t: 'Jump before they close', dc: 14, tags: ['fly'], ok: { text: 'Gone before they spool.', res: { fuel: -1 } }, no: { combat: { ships: ['lancer', 'raider'], f: 'raiders' } } },
    ] } } },
  { id: 'quiet', where: ['event'], title: 'Dead calm', scene: 'calm', stages: {
    s: { text: 'Nothing here but the slow drift of the nebula, and your own engines ticking as they cool.', opts: [
      { st: 'commander', t: 'Rest the crew a while', cost: { supplies: 1 }, ok: { text: 'Coffee, cards, a little sleep. Everyone breathes easier.', rest: 1 } },
      { st: 'engineer', t: 'Use the calm for repairs', cost: { parts: 1 }, ok: { text: 'Hull patched.', res: { hull: 5 } } },
      { st: 'science', t: 'Launch a probe ahead', cost: { probes: 1 }, ok: { text: 'The probe maps the next few systems.', reveal: 3 } },
      { st: 'commander', t: 'Move on', ok: {} },
    ] } } },

  // ---- Stake arcs (one beat per sector, the third is the climax). ----
  { id: 'debt1', arc: 1, title: 'A friendly reminder', scene: 'baron', ships: ['yacht'], stages: {
    s: { text: 'A gilded yacht matches your course. "{baron} sends regards, and a reminder: the note on your ship comes due. 300 scrip by the next sector, or we take it back in pieces."', opts: [
      { st: 'commander', t: 'Pay 300 now', cost: { scrip: 300 }, ok: { text: '"Pleasure doing business." One third of the note, cleared.', flag: 'debt_paid1', att: [['baron', 10]] } },
      { st: 'comms', t: 'Ask for more time', dc: 12, tags: ['talk'], ok: { text: '"Next sector, then. With interest."', flag: 'debt_late' }, no: { text: '"The Baron doesn\'t do extensions." They rake your hull as a reminder.', res: { hull: -4 }, flag: 'debt_late' } },
    ] } } },
  { id: 'debt2', arc: 1, title: 'Collectors', scene: 'baron', ships: ['yacht', 'raider'], stages: {
    s: { text: '"{ship}. The Baron\'s note. 500 scrip, or the collectors earn their wage."', opts: [
      { st: 'commander', t: 'Pay 500', cost: { scrip: 500 }, ok: { text: 'They take it. "Last installment at the deep passage."', flag: 'debt_paid2' } },
      { st: 'comms', t: 'Offer intel on the Baron\'s rivals instead', dc: 14, tags: ['talk'], ok: { text: 'They like what they hear. The note shrinks.', flag: 'debt_paid2', deed: ['company', 'sold_out'], att: [['company', -15]] }, no: { combat: { ships: ['yacht', 'raider'], f: 'baron' }, text: '"Intel is cheap. Scrip isn\'t."' } },
      { st: 'tactical', t: 'Send the collectors home in pieces', ok: { combat: { ships: ['yacht', 'raider'], f: 'baron' }, deed: ['baron', 'killed_collectors'], att: [['baron', -30]] } },
    ] } } },
  { id: 'debt3', arc: 1, climax: 1, title: 'The Baron\'s table', scene: 'baron', ships: ['warden'], stages: {
    s: { text: 'The Baron\'s own cruiser waits at the deep passage. "Final accounting, hauler. 800 scrip, or the ship."', opts: [
      { st: 'commander', t: 'Pay off the note in full', cost: { scrip: 800 }, ok: { text: 'The Baron signs it over personally. The ship is yours, every rivet. ENDING: FREE AND CLEAR.', ending: 'free', att: [['baron', 20]] } },
      { st: 'comms', t: 'Call in every favor you\'ve earned', dc: 16, tags: ['talk'], ok: { text: 'Settlements, miners and a few guns you helped show up on scope. The Baron tears up the note in front of them. ENDING: THE FRONTIER\'S DEBT.', ending: 'favors' }, no: { combat: { ships: ['warden'], f: 'baron', boss: 1 }, text: 'Nobody came. The cruiser powers up.' } },
      { st: 'tactical', t: 'Settle it with guns', ok: { combat: { ships: ['warden'], f: 'baron', boss: 1 } } },
    ] } } },
  { id: 'crate1', arc: 1, title: 'Somebody wants the crate', scene: 'calm', stages: {
    s: { text: 'A hail on a private band: "Hauler, you carry a sealed crate. 400 scrip for it, no questions." The crate in your hold hums softly.', signal: { f: 0.44, b: 0 }, scan: 'The crate is shielded. Something inside reads warm, and steady, like a heartbeat.', opts: [
      { st: 'commander', t: 'Sell the crate', ok: { text: 'They pay and take it. The hold feels emptier than it should. ENDING SKIPPED: you sold the mystery.', res: { scrip: 400 }, loseCrate: 1, flag: 'crate_sold' } },
      { st: 'comms', t: 'Trace the caller', req: { lock: 1 }, dc: 12, tags: ['talk'], ok: { text: 'The call came from a {guild} rig. They want it badly.', flag: 'crate_traced' }, no: { text: 'The line goes dead.' } },
      { st: 'commander', t: 'Refuse', ok: { text: '"You\'ll regret that." The band goes silent.' } },
    ] } } },
  { id: 'crate2', arc: 1, title: 'The crate wakes', scene: 'calm', stages: {
    s: { text: 'At ship\'s midnight the crate opens itself an inch. Cold light spills out, and a voice in no language anyone knows.', signal: { f: 0.71, b: 3 }, reso: { r: 0.4, s: 0.8 }, tags: ['xeno', 'eerie'], opts: [
      { st: 'comms', t: 'Listen and answer', req: { lock: 1 }, dc: 13, tags: ['xeno'], ok: { text: 'It is a seed of the motes, asking to go home to the deep passage. Everyone hunting it wants to grow a living coolant.', flag: 'crate_knows', att: [['motes', 20]], xp: 3 }, no: { text: 'The lid closes. The hold is very cold.' } },
      { st: 'science', t: 'Study the light', dc: 12, tags: ['scan', 'xeno'], ok: { text: 'Living frost-cage. Valuable beyond reason, to the wrong people.', flag: 'crate_knows', xp: 2 }, no: { text: 'Your instruments ice over.', stress: 1 } },
    ] } } },
  { id: 'crate3', arc: 1, climax: 1, title: 'Where the crate goes', scene: 'motes', ships: ['lancer', 'lancer'], stages: {
    s: { text: 'At the deep passage, two guild gunships and a vast shimmering swarm are waiting. Both want the crate.', opts: [
      { st: 'commander', t: 'Release the crate to the swarm', ok: { text: 'The seed drifts out and the swarm sings. The gunships turn their guns on you. ENDING: THE SEED GOES HOME.', ending: 'seed', att: [['motes', 60]], combat: { ships: ['lancer', 'lancer'], f: 'guild', boss: 1 } } },
      { st: 'comms', t: 'Sell it to the guild', ok: { text: 'They pay a fortune. Behind you the swarm\'s song turns sharp. ENDING: SOLD TO THE GUILD.', ending: 'guild', res: { scrip: 1500 }, att: [['motes', -80], ['guild', 40]], loseCrate: 1 } },
    ] } } },
  { id: 'bounty1', arc: 1, title: 'Wanted poster', scene: 'calm', stages: {
    s: { text: 'A trading post rebroadcast shows one of your crew\'s faces. "Wanted by {military}. Alive."', opts: [
      { st: 'comms', t: 'Scrub the broadcast', dc: 13, tags: ['talk'], req: { lock: 1 }, signal: { f: 0.55, b: 1 }, ok: { text: 'You corrupt the poster across three relays.', flag: 'bounty_scrubbed', xp: 2 }, no: { text: 'Too late. It\'s out.' } },
      { st: 'commander', t: 'Ask them what they did', ok: { text: 'They tell you. It was a long time ago, and it was the right thing.', resolve: 1 } },
    ] } } },
  { id: 'bounty2', arc: 1, title: 'The picket', scene: 'military', ships: ['frigate', 'raider'], stages: {
    s: { text: '"{military} to {ship}. Surrender your wanted crewmember and continue unmolested."', opts: [
      { st: 'commander', t: 'Hand them over', ok: { text: 'They take your crewmember away. Nobody meets anyone\'s eyes for a week.', loseCrew: 1, stress: 2, att: [['military', 20]] } },
      { st: 'helm', t: 'Run the picket', dc: 15, tags: ['fly'], ok: { text: 'You leave them in your wake.', att: [['military', -15]] }, no: { combat: { ships: ['frigate', 'raider'], f: 'military' } } },
      { st: 'tactical', t: 'Fight for your own', ok: { combat: { ships: ['frigate', 'raider'], f: 'military' }, resolve: 1 } },
    ] } } },
  { id: 'bounty3', arc: 1, climax: 1, title: 'The tribunal ship', scene: 'military', ships: ['warden'], stages: {
    s: { text: 'A tribunal cruiser blocks the deep passage. "Last chance."', opts: [
      { st: 'comms', t: 'Broadcast the truth of what happened', dc: 15, tags: ['talk'], ok: { text: 'Every channel in the sector hears it. The tribunal stands down. ENDING: THE RECORD SET STRAIGHT.', ending: 'truth', att: [['settlement', 30]] }, no: { combat: { ships: ['warden'], f: 'military', boss: 1 }, text: 'They jam you and open fire.' } },
      { st: 'tactical', t: 'Break the blockade', ok: { combat: { ships: ['warden'], f: 'military', boss: 1 }, text: 'ENDING: OUTLAWS FOREVER (if you survive).', ending: 'outlaw' } },
    ] } } },
  { id: 'claim1', arc: 1, title: 'Two copies of one claim', scene: 'calm', stages: {
    s: { text: 'Your filed claim on a rich cloud just pinged a second registration: same cloud, different owner, {company}.', opts: [
      { st: 'science', t: 'Survey the cloud to prove your filing date', dc: 12, tags: ['scan'], ok: { text: 'Your survey beacon is older. You have proof.', flag: 'claim_proof', xp: 2 }, no: { text: 'Their beacon looks older. Forged, but convincing.' } },
      { st: 'comms', t: 'Hail {company} and complain', dc: 12, tags: ['talk'], ok: { text: 'They admit nothing, but now they know you\'ll fight.', att: [['company', -5]] }, no: { text: 'They laugh.' } },
    ] } } },
  { id: 'claim2', arc: 1, title: 'Claim jumpers with paperwork', scene: 'raiders', ships: ['lancer'], stages: {
    s: { text: 'A {company} gunship is mining your claim. "Move along, this is company ground."', opts: [
      { st: 'comms', t: 'Show your proof on open channel', req: { flag: 'claim_proof' }, ok: { text: 'Other miners hear it. The gunship leaves under a chorus of jeers.', att: [['settlement', 15]], flag: 'claim_public' } },
      { st: 'tactical', t: 'Run them off', ok: { combat: { ships: ['lancer'], f: 'company' } } },
      { st: 'commander', t: 'Let it go for now', ok: {} },
    ] } } },
  { id: 'claim3', arc: 1, climax: 1, title: 'The assay court', scene: 'baron', ships: ['warden'], stages: {
    s: { text: 'At the deep passage, an assayers\' court ship convenes over your claim. {company}\'s cruiser waits outside, guns warm.', opts: [
      { st: 'comms', t: 'Argue your case', dc: 13, tags: ['talk'], req: { flag: 'claim_proof' }, ok: { text: 'The court rules for you. The cloud is yours, and so is its fortune. ENDING: STAKED AND HELD.', ending: 'claim', res: { scrip: 1200 } }, no: { combat: { ships: ['warden'], f: 'company', boss: 1 }, text: 'The court rules against you. The cruiser moves to evict.' } },
      { st: 'tactical', t: 'Hold the claim with guns', ok: { combat: { ships: ['warden'], f: 'company', boss: 1 }, ending: 'claimgun' } },
    ] } } },
];
ENCOUNTERS.push(...MORE_ENCOUNTERS);

// Contract types. cargo: carries canisters for the job. enc: encounter that plays on arrival at the destination.
export const CONTRACT_TYPES = {
  deliver: { label: 'Delivery', desc: 'Carry {n} sealed canisters to {dest}.', pay: 140, cargo: 1 },
  fragile: { label: 'Fragile delivery', desc: 'Carry {n} volatile frost-cage canisters to {dest}. Keep them cold.', pay: 260, cargo: 1 },
  bounty: { label: 'Bounty', desc: 'A {hull} has been raiding near {dest}. Destroy it.', pay: 300 },
  survey: { label: 'Survey', desc: 'Scan the cloud at {dest} and report back to any post of the giver.', pay: 160 },
  passenger: { label: 'Passage', desc: 'Carry a passenger to {dest}. They keep to themselves.', pay: 200 },
  escort: { label: 'Escort', desc: 'Meet a convoy tug at {dest} and see it through.', pay: 240, enc: 'k_escort' },
  salvage: { label: 'Salvage', desc: 'Recover a strongbox from a wreck at {dest}.', pay: 210, enc: 'k_salvage' },
  rescue: { label: 'Rescue', desc: 'A crew is stranded at {dest}. Bring them home alive.', pay: 230, enc: 'k_rescue' },
  smuggle: { label: 'No questions', desc: 'Carry {n} unmarked canisters to {dest}. Avoid inspections.', pay: 320, cargo: 1, enc: 'k_smuggle' },
};
// what each faction tends to offer
export const CONTRACT_POOL = {
  company: ['deliver', 'fragile', 'survey', 'escort', 'salvage'], baron: ['fragile', 'passenger', 'bounty', 'escort', 'deliver'],
  settlement: ['deliver', 'rescue', 'passenger', 'escort'], military: ['bounty', 'survey', 'rescue', 'passenger'],
  guild: ['fragile', 'survey', 'salvage', 'deliver'], cult: ['passenger', 'deliver', 'rescue'],
};
export const COMPLICATIONS = ['unstable', 'wanted', 'ambush', 'lying', 'none', 'none', 'none'];

// Mission givers: three tiers per faction. Tier 1 is open from the start; tier 2 at Friendly standing (25) or an
// introduction; tier 3 at 50 or an introduction from tier 2. Tier 2 and 3 givers run a contract chain.
export const GIVER_TITLES = {
  company: ['dispatcher', 'claims agent', 'regional director'], baron: ['factor', 'steward', 'the Baron'],
  settlement: ['quartermaster', 'magistrate', 'first speaker'], military: ['supply sergeant', 'attache', 'commodore'],
  guild: ['assayer', 'master refiner', 'guildmaster'], cult: ['deacon', 'preacher', 'Choirmother'], raiders: ['fence', 'lieutenant', 'gang boss'],
};
// Personality: what they say depending on how your jobs for them went (new, good, burned, loyal)
export const PERSONAS = {
  gruff: { new: 'Don\'t waste my time. Here\'s the work.', good: 'You again. Good. I\'ve got more.', burned: 'You dropped my last job. Convince me.', loyal: 'Best crew I know. Pick anything.' },
  warm: { new: 'Sit, sit. Coffee? Let\'s talk work.', good: 'There\'s my favorite hauler!', burned: 'I\'m not angry. I\'m disappointed.', loyal: 'For you, the good jobs. Always.' },
  oily: { new: 'A fresh face. Lucrative opportunities.', good: 'Reliable. I do so value reliable.', burned: 'My associates noticed the lapse. As did I.', loyal: 'Partners, you and I. Practically family.' },
  nervous: { new: 'You\'re the hauler? You look... capable. Good.', good: 'Thank the haze. You came back.', burned: 'Please don\'t do that to me again.', loyal: 'I only trust you now. Only you.' },
  pious: { new: 'The cold provides. Perhaps through you.', good: 'Blessed hands. More work awaits them.', burned: 'Even the faithless get a second hymn.', loyal: 'You walk in the long light, friend.' },
  precise: { new: 'Terms are posted. Read them twice.', good: 'On time and intact. Noted.', burned: 'Your record shows a failure. One.', loyal: 'Your record is spotless. Priority access.' },
};
// Contract chains (three steps; the last plays an encounter at the destination). reward pays out when the chain ends.
export const CHAINS = {
  books: { kind: 'company', title: 'Quiet books', steps: [
    { type: 'deliver', desc: 'Carry {n} sealed ledger canisters to {dest}. Don\'t open them.' },
    { type: 'survey', desc: 'Survey the cloud at {dest} before {baron} files on it. Quietly.' },
    { type: 'deliver', enc: 'ch_books', desc: 'Meet {giver}\'s contact at {dest}. Bring tools.' }], reward: { text: 'The company fits you with a thermal liner, gratis.', module: 'liner', scrip: 150 } },
  dowry: { kind: 'baron', title: 'The Baron\'s ward', steps: [
    { type: 'passenger', desc: 'Carry the Baron\'s ward to {dest}. Treat her like cargo you can\'t replace.' },
    { type: 'fragile', desc: 'Carry {n} dowry canisters of refined cage to {dest}.', comp: 'none' },
    { type: 'passenger', enc: 'ch_dowry', desc: 'Bring the ward to her wedding at {dest}.' }], reward: { text: 'The house pays like a house.', scrip: 500 } },
  filters: { kind: 'settlement', title: 'Air for the hab', steps: [
    { type: 'deliver', desc: 'Carry {n} canisters of filter stock to {dest}.' },
    { type: 'escort', desc: 'Escort the water tug through {dest}.' },
    { type: 'rescue', enc: 'ch_filters', desc: 'The hab at {dest} is declaring itself free. Be there.' }], reward: { text: 'The settlers weld extra bunks into your hold.', module: 'bunks', scrip: 120 } },
  picket: { kind: 'military', title: 'Quiet picket', steps: [
    { type: 'survey', desc: 'Survey {dest} for the picket\'s charts.' },
    { type: 'bounty', desc: 'A {hull} shadows our pickets near {dest}. Remove it.' },
    { type: 'deliver', enc: 'ch_picket', desc: 'Carry a "relay part" to the settlement at {dest}.' }], reward: { text: 'The wing signs over a surplus coil lance.', weapon: 'coil', scrip: 150 } },
  assay: { kind: 'guild', title: 'The true weight', steps: [
    { type: 'fragile', desc: 'Carry {n} sample canisters to {dest}. Every gram counts.' },
    { type: 'survey', desc: 'Read the deep strata at {dest}.' },
    { type: 'deliver', enc: 'ch_assay', desc: 'Bring the reference weights to the guild hall at {dest}.' }], reward: { text: 'The guild fits a sensor mast to your spine.', module: 'mast', scrip: 150 } },
  hymn: { kind: 'cult', title: 'The long hymn', steps: [
    { type: 'passenger', desc: 'Carry a silent pilgrim to {dest}.' },
    { type: 'deliver', desc: 'Carry {n} canisters of hymn-buoy parts to {dest}.' },
    { type: 'deliver', enc: 'ch_hymn', desc: 'Attend the Choir\'s offering at {dest}.' }], reward: { text: 'The Choir fits new radiator vanes. They hum now.', module: 'emitter' } },
  score: { kind: 'raiders', title: 'The big score', steps: [
    { type: 'smuggle', desc: 'Run {n} hot canisters to {dest}. No inspections.' },
    { type: 'bounty', desc: 'A rival gang\'s {hull} works {dest}. Send it home in pieces.' },
    { type: 'escort', enc: 'ch_score', desc: 'Meet the gang at {dest}. The convoy comes through at noon.' }], reward: { text: 'The gang leaves a crate of torpedoes in your hold.', weapon: 'thumper', scrip: 200 } },
};

// Rumors: deed tag -> bar talk.
export const RUMORS = {
  saved_miners: 'Heard a hauler dragged some miners out of a furnace. Hollis won\'t shut up about it.',
  left_miners: 'Some hauler watched a claim burn and didn\'t lift a finger.',
  bluffed: 'Raiders say a hauler talked them out of a sure thing. They\'re sore about it.',
  paid_off: 'Easy marks out there. Paid the riders without a shot.',
  faced_down: 'The riders got their noses bloodied by a hauler with a mean gunner.',
  killed_choir: 'Somebody burned a whole mote swarm. The Choir folk are in mourning.',
  not_food: 'The motes are parting for one ship. Like they know it.',
  ran_toll: 'Somebody ran the Baron\'s toll. Bold.',
  shot_buoy: 'Somebody shot out a toll buoy. Drinks are on the settlers tonight.',
  forged_papers: 'The military\'s looking for a hauler with forged clearance.',
  fled_inspection: 'There\'s a hauler on the military\'s list now.',
  fed_hab: 'A hauler fed a starving hab. Folks out there remember kindness.',
  turned_in: 'Somebody turned in a pod-runner for the bounty.',
  killed_collectors: 'The Baron\'s collectors didn\'t come back.',
  honest_finder: 'A hauler reported loose canisters instead of taking them. Strange days.',
  shared_claim: 'A company skiff and a hauler split a claim. Nobody got shot.',
  broke_contract: 'Word is a certain hauler doesn\'t finish its jobs.',
  finished_contract: 'There\'s a hauler out there that always delivers.',
  destroyed_ship: 'Another ship went dark out in the haze. Somebody\'s guns did that.',
  spared_crew: 'A hauler let a beaten crew go. Soft, or smart.',
};
export const FILLER_RUMORS = [
  'Rig prices are up. Everyone wants refined, nobody wants to refine.',
  'Don\'t mine near the white pockets. That\'s how Tallow Ring burned.',
  'They say the deep passage leads somewhere colder still.',
  'A Vesk told me the haze sings if you tune low enough.',
  'Military frigates are sniffing around for unlicensed cage.',
  'Coffee\'s gone up again. Everything\'s gone up again.',
];
