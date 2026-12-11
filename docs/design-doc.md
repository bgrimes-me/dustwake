# Design Doc: Dustwake (working title)

Living document. Update it as decisions change. Last updated 2026-12-11 (pass 3: the control panel is the character sheet, section 8.4). Before that 2026-12-10 (pass 2: heat replaces shields, kinetic rounds fly and can be dodged, named mission givers with chains, Comms glyph and Science bench puzzles, turn-flow and tooltip clarity).
Team: Ben Grimes (design, build with Claude), Bryn Evans (all art and assets).
Required credit line (main menu, pause menu, and save export screen):
`2026 Bryn Evans and Ben Grimes · btgprojects · btgprojects.dev · All rights reserved · Built with Claude by Anthropic`

**Build status (2026-12-10)**: pass 2 is playable (`dist/dustwake.html`). What's built, what's not yet, and the design choices made in code are in [ROADMAP.md](ROADMAP.md) and [PROGRESS.md](PROGRESS.md). Where this doc and the code differ, PROGRESS.md lists the choice taken and it awaits Ben's review.

---

## 1. Pitch

A co-op, turn-based starship game for 1 to 6 players. Each player sits at one bridge station and plays their role by working that station's knobs, levers, buttons and screens. Everyone looks at the same viewscreen. It's a gold rush. A cold, far-off nebula is the only place in known space where **frost-cage** forms, a fragile crystal worth a fortune, and everyone has come for it: companies, barons, upstart settlement governments, old-world militaries, and drifters like you. Your crew has a beat-up hauler and no home base. Nobody back home is coming to help. You take whatever contracts you want from whoever is paying, and you mine, haul, escort, smuggle, bluff and fight your way deeper into the nebula. The people and things out there remember what you did.

Tone: space trucker meets frontier Western. Warm, worn cockpit. Coffee mugs and dice on the console. Gunfights at the edge of the map, handshake deals, rumors that travel faster than you do.

## 2. Pillars

1. **You are your station.** Every role action is done through a physical control. No generic menus for core play.
2. **Plan together, resolve together.** Simultaneous planning, live-shared intentions, one dramatic resolution.
3. **Every role matters every turn.** Combat, diplomacy and puzzles all need several stations to cooperate.
4. **Not every problem is a fight.** Many encounters are communication and logic puzzles with several valid solutions.
5. **The frontier remembers.** Choices change factions, rumors, prices and future encounters.
6. **Story through play.** No lore dumps. Story arrives via transmissions, scans, wreckage, cargo, and consequences.
7. **Drop in, drop out.** A run survives an irregular group. Play 20 minutes or 5 hours.

## 3. Hard constraints (from the project brief)

- One self-contained HTML file. Mobile-first and performant, but works on desktop.
- Portrait and landscape both fully supported.
- Save import/export that is easy (copy code or download file).
- Fullscreen button on the main menu and the pause menu. On iPhone Safari (no Fullscreen API for pages), show "Share > Add to Home Screen" instructions instead.
- All names, places, ships, species and art are original. Avoid real franchise terms (note: the concept mockup's "Kessel Run" title is a Star Wars term and must not ship).
- Credit line shown as above.

## 3a. Setting: the nebula and frost-cage

Story through play: none of this is explained in a lore dump. Players learn it from cargo manifests, Science scans, contract text, bar rumors, and things exploding.

**The nebula** (name TBD; "the Reach" is the placeholder) is cold, thin and huge. It's the only place where **Cryo-Cage Silazane** (boro-silazane clathrate; crews call it *frost-cage* or *void-glass*) forms. On a warm, wet planet its strained boron-silicon-nitrogen cages break apart before they can set. In the slow cold of the nebula they lock into place.

**Why everyone wants it** (each use is also a game mechanic, see 7.3):
- **Propellant catalyst**: cracked open in a reaction chamber it gives huge thrust for its mass. Heavy haulers, warships and tug fleets run on it.
- **Thermal sink**: unbroken, it soaks up heat bursts and changes structure reversibly. Used in radiators, weapon barrels and reactor containment.
- **Energy storage**: those strained bonds hold a lot of energy per kilo, for capacitors, coil guns and emergency power.

**The catch**:
- **Fragile**: heat shocks, radiation spikes or sloppy refining make it collapse early. Damaged or unstable cargo is a hazard, not free loot.
- **Industrial bottleneck**: getting raw vapor is easy. Stabilizing and refining it takes giant, expensive rigs. That's why the map is full of mega-rigs, convoy routes and turf wars.
- **Blast furnaces**: mining it is dangerous. One misstep, like an overheated coil, can set off a chain reaction that turns the whole area into a blast furnace. It's a world hazard and a fact of life in the nebula, not a weapon the crew controls.

**The nebula as terrain**: dense pockets cut sensor range (good for ambushes and hiding), ion squalls disrupt Comms and radiators, and rich frost-cage clouds are dangerous to fight in because any hit can set them off.

**Who is here** (mission givers; see 6.6): mining and shipping **Companies**, rich **Barons** who own the rigs, young human **Settlements** setting up new governments, **Old-world militaries** guarding their nations' interests, and **Individuals** with their own business (revenge, passage, secrets). Beyond them are the nebula's own strange entities and civilizations, like the Mote Choir (6.4), which don't care about the rush, or care far too much.

## 4. Roles (stations)

Six stations, max six players. **Commander, Helm and Engineer are required seats** (filled by a player or an AI crewmate). Tactical, Comms and Science are optional; if no one sits there, their duties fold into other stations at reduced effectiveness:

| Missing station | Folds into | Penalty |
|---|---|---|
| Tactical | Helm (gets a small targeting sub-panel) | One weapon group per turn, -1 to hit |
| Comms | Commander (gets the frequency knob) | Puzzles get one fewer hint |
| Science | Commander (gets the sensor sweep) | Scans take one extra turn |

Folded panels are the same widgets, just added to the other station's layout. AI crewmates can also fill any empty seat (see section 9).

Each station has: one **primary scope** (a CRT screen the game draws), a set of **controls**, a **Ready toggle**, and the **crew status strip**.

### 4.1 Commander
Purpose: leads, decides, keeps the crew together.
- **Execute lever** (with flip-up safety cover). Pulling it ends the ship's turn. Works any time; un-readied stations get a warning flash first.
- **Ready board**: six lights, one per station, showing planning / ready / AI.
- **Orders dial**: once per turn, point the dial at a station to give it an Order (+1 to that station's checks this turn, or a role-specific boost).
- **Morale gauge** (Resolve): crew-wide resource. Spent to reroll a failed check or push through panic. Refilled by wins, good deals, rest.
- **Decision panel** in encounters: any player can *propose* a response (it shows with their name); the Commander *commits* one.
- **Star chart** (shared with Helm) for choosing the next jump.
- Traits feed into: crew stress, negotiation leverage, intimidation.

### 4.2 Helm
Purpose: positioning, evasion, travel.
- Primary scope: **hex plotter** (shows all ships, terrain, arcs).
- **Throttle lever** (0 to 4): hexes of movement this turn. Higher throttle draws more engine power.
- **Rudder knob**: facing changes along the path (each turn step costs movement).
- **Path plotting**: drag on the plotter to lay waypoints; the path is split across the 4 ticks of the turn.
- **Evasive toggle**: harder to hit, but Tactical gets -1 to hit.
- **Jump drive**: spool switch (takes 2 turns, needs power), then jump key. Used to escape combat or travel.
- Outside combat: docking/landing approach mini-sequences, navigating hazards (asteroid fields, storms).

### 4.3 Engineer
Purpose: power, repair, pushing the ship past limits.
- **Reactor output dial**: total power this turn. Above the green zone adds Heat.
- **Power bus sliders**: Engines, Weapons, Radiators, Sensors, Life Support. The sum can't exceed output. These caps limit what every other station can do, so the Engineer sees everyone's pending plans and their power cost live.
- **Heat gauge + coolant purge button**: heat is the ship's only defence (4.8). Purge with a coolant canister dumps 8 heat; a dry purge dumps 5 and halves the reactor next turn.
- **Overload switches** per system: double effect for one turn, chance of component damage.
- **Damage control board**: drag repair-crew tokens onto damaged components (ship schematic).
- Outside combat: jury-rig salvaged parts, fix hull, fabricate (with traits).

### 4.4 Tactical
Purpose: weapons and the radiator vanes.
- Primary scope: **targeting grid** (same hex map, but with line-of-sight cones, weapon arcs, and Helm's planned path drawn as a ghost track with tick markers).
- **Weapon bank arm switches** (one per mounted weapon).
- **Fire timing slider** per weapon: choose which tick (1 to 4) to fire. Because Helm's path is visible, you can fire at the moment your ship clears an asteroid or swings into arc.
- **Component targeting**: tap an enemy to open its schematic (if Science scanned it, weak points are highlighted). Aim at engines, weapons, radiators, bridge, reactor, cargo.
- **Radiator vane knob**: four faces (fore, starboard, aft, port). Energy hits on the face the vanes point at add half heat.
- Outside combat: boarding defense, warning shots, threat posture (affects some negotiations).

### 4.5 Comms
Purpose: talking to the unknown.
- Primary scope: **oscilloscope / glyph pad**.
- **Frequency tuner knob + band switch**: find and lock signals (some hidden).
- **Decipher puzzles**: build a model of an alien language from patterns (section 6.3).
- **Hail / Respond / Broadcast** buttons; **Jam** switch in combat (degrades enemy coordination, blocks reinforcements, costs Sensors power).
- **Bluff, negotiate, trade**: Comms checks back the Commander's chosen line.
- Outside combat: market haggling, contract negotiation, picking up rumors.

### 4.6 Science
Purpose: understanding the universe and its weak points.
- Primary scope: **sensor scope** with mode switches (EM, Gravimetric, Bio, Chem).
- **Sweep knob**: sweep angle; narrow is detailed, wide is fast.
- **Scan button**: reveals enemy components, weak points, cargo, hidden ships, hazards.
- **Analysis bench**: deduction puzzles (section 6.3) that produce weaknesses or solutions.
- **Probe launcher**: limited probes for scouting the next system or inside anomalies.
- Outside combat: anomalies, biology, artifacts, medical care of injured crew.

### 4.8 Heat, not shields (Ben, 2026-12-10)
Shields don't fit the setting. **Heat** is the defensive resource every station touches.
- **Two kinds of weapon.** *Energy* (coil lance, scorch projector, sunlamp array) lands at once and does little hull damage, but piles **heat** on the target, and warms the firing ship too. *Kinetic* (repeater, flak, broadside, cage cannon, thumper torpedo) does hull damage, blunted by riveted plating (armour 2 on the hauler), and has a **speed**: inside its speed in hexes it hits at once; beyond, the round **flies**. A flying round is aimed at a hex (where the gunner expects the target to be, leading along its heading, or exactly if Science scanned its plan) and only hits what sits on that hex when it arrives, so ships dodge by turning or burning off the line. Torpedoes are homing: they re-aim at the end of each turn for a few turns and can be shot down by flak within 2 hexes or pulled off by a decoy probe.
- **Radiators** vent heat at the end of each turn: base vent, plus 1.5 per point on the Radiators bus, plus 3 if that bus is overloaded, minus 2 per point of radiator damage. Engineer trades engines and guns against cooling.
- **Heat capacity** is the ship's limit (14 on the hauler, +4 with a thermal liner). At 70% or more the ship **runs hot**: -2 to fire and scans, and the frost-cage in the hold warms. Past the cap, the excess burns the hull point for point, can burn out a system, stresses the crew and shocks the cargo.
- **Coolant canisters** are a consumable (bought at ports, sometimes salvaged): one canister makes a purge worth 8 heat.
- Enemies run on the same rules: they have heat caps and vents, hold energy guns when hot, hang back to vent, break off or surrender when cooked. Cooking an enemy is a real alternative to breaking its hull.
- On every scope: flying rounds show as a diamond with a dotted track to a pulsing red **aim hex**. Helm's AI and players read it the same way: get off the marked hex.

### 4.7 Role synergy examples
- Science reveals the reactor is exposed from aft. Helm plots a swing behind the enemy. Tactical times a shot to tick 3. Engineer overloads weapons for that turn.
- Comms decodes that the microbe swarm communicates through heat pulses. Engineer modulates reactor heat as a "voice". Commander picks what to say.

## 5. Turn structure

### 5.1 Flow
1. **Planning phase** (no timer by default; optional timer setting for groups who want pressure). All stations plan at once. Every plan is broadcast live to every station.
2. Stations flip their **Ready toggle**. It can be flipped back any time.
3. The **Commander pulls Execute** (the lever under the safety cover, or the EXECUTE button on the panel). If anyone is not ready, the lever needs a second pull within 2 seconds (prevents accidents).
4. **Resolution**: the turn plays out in **4 ticks**. All ships (player and enemy) act simultaneously per tick: movement step, then weapons scheduled for that tick, then effects. Animated on the viewscreen and on every scope.
5. **Aftermath**: damage reports, stress, morale. Back to planning.

**Making the flow visible** (Ben, 2026-12-10: solo players couldn't tell how to progress). A strip under the crew bar always shows the situation and turn number, the four phases PLAN, READY, EXECUTE, RESOLVE with the current one lit, who the turn is waiting on, and one line telling *this* station what to do next. Every control explains itself on mouse hover or a long press on touch (its current value and what it does, worded for the situation). Dials follow a sideways drag; sliders and levers an upward drag. If nobody is at Helm, the AI Helm plots the next jump toward open jobs (players can re-plot from the Star chart), so a lone player at any station can always move on. Open jobs show under the map card with jumps to go and jumps left.

Enemy ships plan with the same rules (AI picks plans at the start of planning; their *intent* is hidden unless Science scans or Comms intercepts).

### 5.2 Live pending actions
- Every station's in-progress plan is a small, serializable "intent" object, sent on change (throttled to 10 per second).
- Each station renders others' intents in its own language: Tactical sees Helm's ghost path with tick marks; Engineer sees power costs from everyone's plans on the bus sliders (over-budget glows red); Helm sees Tactical's firing arcs; Commander sees everything compressed on the ready board.
- If plans conflict (over power budget), the conflicting widgets blink on both stations, and Execute shows a warning. On execute, over-budget plans are cut in a fixed priority order (Life Support, Radiators, Engines, Weapons, Sensors) so nothing is ambiguous.

### 5.3 Checks and the dice cups
Uncertain actions roll d20 + station skill + trait mods vs a difficulty. Commander's Resolve can buy a reroll. Natural 20 / natural 1 have flavorful side effects.

**Dice cup (the charm, Bryn's idea).** Every desk has a small cup of dice (a tin cup, a cut-down shell casing, whatever suits the owner). When that station makes a roll:
- the cup gives a short rattle and the d20 hops out, tumbles and lands next to it, showing the rolled number (about 1 second);
- it stays there until the next roll, when it hops back in;
- crewmates' cups are visible on their desks in the periphery, so you can catch someone else's roll out of the corner of your eye;
- a Resolve reroll rattles the cup again. A natural 20 gets a little extra bounce; a natural 1 rolls off the desk edge and the cup "spits out" a new one.
It's decoration and feedback only. It never blocks input, never needs a tap, and is skipped (instant) if the "Reduce motion" setting is on. **The dice are never the place to read the result.**

**Roll readout (where the result is shown).** As the die lands, a **tally banner** prints across the bottom of that station's main screen (`scr_main`), in the same phosphor style as the screen:
```
HELM · EVASIVE BURN
d20 14  +3 skill  +1 Steady Hands  = 18  vs 15
                 [ PASS ]
```
- The verdict is one big word: **PASS**, **FAIL**, **CRIT** (natural 20) or **BUST** (natural 1), with color *and* an icon (green check, red cross, gold star, cracked skull) so it reads for color-blind players and at a glance on a small phone.
- The banner holds about 3 seconds, or until tapped, then folds into a one-line entry on the station's `scr_aux` roll log. Tap any entry for the full breakdown.
- Rolls made by other stations show as a one-line entry on everyone's crew strip ("TACTICAL · warning shot · PASS 17") and in the ship's log.
- During resolution, rolls that happen at the same tick are shown together, in station order, so the playback stays readable.

## 6. Encounters and puzzles

### 6.1 Structure
Each node on the map holds an **encounter**. Encounters are data-driven **scenes**: a small state machine of **stages**. Each stage shows:
- what's on the viewscreen (set piece),
- station-specific actions available (each station gets its own options, driven by its controls),
- a clock (some stages escalate every turn you don't resolve them).

Actions have requirements (power, skill, items, flags, known language), checks, and outcomes. Outcomes can: change stage, set run flags, change faction attitude, add a **Deed** to faction memory, give/take resources, injure/kill crew, schedule an **Echo** (a future encounter caused by this one).

### 6.2 Encounter types
- Combat (ships, stations, creatures).
- Contact (first contact, communication puzzle).
- Anomaly (science puzzle, hazard).
- Trade post / settlement (market, contracts, recruits, repairs).
- Derelict / salvage (risk vs reward, boarding).
- Distress / dilemma (moral choices with no clean answer).
- Echo (consequence of an earlier choice).

### 6.3 Puzzle generators
Parametric, so each instance differs. Each is played through a station's real controls.
- **Signal lock** (Comms): tune frequency and band to match a drifting waveform.
- **Glyph grammar** (Comms): an alien language as a small rule system (order, repetition, symbols for self/other/danger/trade). Learn by observing exchanges, then compose a reply. Learned languages persist for the run, so later contacts with the same people are easier. *Built (pass 2)*: 12 words (we, you, they; give, take, go, stay; peace, harm, food, home, cage). Each alien people (motes, the Remnant, the loomers) gets a fresh glyph set and word order per run. Overheard phrases appear on the Comms pad; Comms composes up to three glyphs with the frequency knob, RESPOND and HAIL, and what the reply *means* decides the outcome. Words understood are learned for the run.
- **Deduction grid** (Science): logic grid from scan results (which strain reacts to what). *Built (pass 2)*: a 4x4 bench of suspects against EM, gravimetric, bio and chem. Clues describe the answer's readings; each scan in a mode reveals that column. The sweep knob selects a suspect; the Science option commits with no dice, right or wrong.
- **Resonance** (Science + Engineer): match a target frequency profile using sensor sweep and reactor output.
- **Power routing** (Engineer): route around damaged nodes under constraints.
- **Maneuver** (Helm + Tactical): move through hazard fields while timing actions.

### 6.4 Worked example: the Mote Choir (microbe swarm)
A shimmering cloud of rock-dwelling microbes drifts toward the ship. Each turn untreated, it covers one more hull component (disabling it). At full coverage the ship is lost.
Possible solutions:
- **Talk**: Comms finds it "speaks" in heat pulses. Engineer pulses reactor heat in the pattern. Commander chooses the message: "we are not food" (it leaves, and its cousins in this region become friendly), or "follow us" (it becomes a hazard you can lure into enemies later).
- **Study**: Science runs Bio scans, solves a deduction grid, finds a resonance that kills it. Huge salvage (rare biomass), but nearby colonies that revered it turn hostile.
- **Run**: Helm spools jump while Engineer keeps the heat down. You escape with damage, it follows rumors of you.
- **Burn it**: Tactical fires on the swarm core (hard to find without scans). Messy, costs hull, and you lose a crew member if unlucky.
Each path records a different Deed.

### 6.5 Factions and memory
- Each run generates 8 to 12 factions from templates, with generated names, values and a relationships graph. Human templates follow the gold rush: mining/shipping companies, barons, settlement governments, old-world militaries, raider gangs, claim-jumpers, a guild of assayers/refiners, preachers and cults. Non-human templates: hive swarms, machine remnants, nomad entities, ancient caretakers. Non-human factions each have their own language (6.3).
- Each faction has **Attitude** (-100 to 100) and a list of **Deeds** (tags like `spared_crew`, `broke_deal`, `killed_sacred`).
- **Word travels**: deeds spread to allied factions with a delay (a few jumps). Rumors appear in bars and intercepted chatter.
- Encounters filter and branch on attitude and deeds. Bounties appear when you're hated enough. Prices shift.

### 6.6 Mission givers and contracts
The heart of the gold-rush loop: **you choose who you work for.** Contracts are how story, money and faction consequences reach you.

**Givers** are named characters who belong to a faction: a Company dispatcher, a Baron's factor, a settlement magistrate, a military attaché, an individual in a bar. Each has a personality, a standing with you, and a short memory of how past jobs went.

**Contract types**: escort/protection, delivery (normal, fragile, volatile frost-cage, passengers, no-questions-asked), transport a person, revenge (find or hurt someone), intel gathering, sabotage, claim survey or mining quota, salvage recovery, bounty hunting, blockade running, rescue.

**Each contract has**: giver, pay (some paid in advance), deadline in jumps, destination, requirements (cargo space, a minimum standing), a penalty for failure, and often a hidden **complication** rolled when it's generated (the passenger is wanted, the cargo is unstable, the target has friends, the giver is lying). Science scans and Comms checks can reveal complications before you sign.

**Where you find them**: contract boards at ports and rigs, direct hails over Comms, intros in bars, and Echoes from earlier jobs.

**Opening up new givers**: you start knowing only small fry at the nebula's edge. New givers appear when you:
- explore new sectors and dock at new settlements and rigs,
- reach a standing threshold with a faction (its bigger players start calling),
- get vouched for by a giver you did good work for (an introduction),
- become notorious enough that some givers seek you out.
Each giver tier offers richer, riskier work, and chains of connected contracts that grow into story arcs.

**Consequences**: every contract creates Deeds. Sabotage for a Company is a Deed against its rival. Escorting a Baron's convoy makes the claim-jumpers remember you. Taking a job and dropping it angers the giver. Two givers can offer conflicting jobs on the same convoy, and the crew has to choose.

**Limits**: active contracts are limited by hold space, passenger berths, and the Commander's contract slots (more slots with Commander levels).

**Built (pass 2)**: each faction has three named givers (tier 1 open from the start, tier 2 at attitude 25, tier 3 at 50, or sooner when a giver vouches for you after two good jobs). Givers have a manner (gruff, warm, oily, nervous, pious, precise) and greet you by your record with them (new, good, burned, loyal); they count jobs done and failed, and burned givers stop offering work. Tier 2 and 3 givers run a three-step **contract chain** per faction (company books, a baron's dowry, a settlement's filters, a military picket, the assay guild, a cult hymn, a raider score) that ends in its own encounter and a reward; the next step arrives as a hail. Science (Scan) or Comms (Read) can vet a job before signing to reveal its complication. New contract types: escort, salvage, rescue and smuggle, each with its own arrival scene.

## 7. Run structure

### 7.1 Premise (fixed) and stake (varies)
You crew a battered hauler *(ship name generated)* that just made it to the edge of the nebula with an empty hold and big ideas. Each run deals a random **Stake**, which is your reason to be here. It seeds the first contacts and arcs, and the game never explains it. You find out what it means by playing. Examples:
- You owe a Baron for the ship, with interest due every few sectors.
- You hold a filed claim on a rich cloud, and someone else holds a forged copy.
- There's a bounty on one crewmember's head from an old-world military.
- The previous owner left a sealed crate in the hold, and people keep hailing you about it.
- A settlement council paid you in advance for a job you haven't started yet.
- *Built so far*: the note on the ship, the sealed crate, a price on a head, the disputed claim, and (pass 2) the convoy, the survey, the pilgrims and the strike, each a three-beat arc with several endings.

### 7.2 Map
- The nebula is a chain of **sectors** (deeper = denser, richer, more dangerous). Each sector is a node graph of about 12 to 20 systems.
- One jump = one node. Fuel limits how far you can go; you can backtrack.
- Danger rises with **Depth** (sectors traveled). Each sector has a dominant faction mix.
- Arcs: every run has 2 or 3 **story arcs** seeded by the Stake, contract chains and the factions, each with a climax. Completing the main arc is a "win" (an ending), after which you can keep flying endlessly.

### 7.3 Economy
Resources: **Scrip** (money), **Fuel**, **Hull**, **Supplies** (crew upkeep), **Parts** (repairs/fabrication), **Probes**, **Frost-cage** (cargo, by grade), other cargo and passengers.
Earn by contracts, mining, trade, salvage, bounties, discoveries. Spend on repairs, modules, hiring, fuel, bribes, claim fees.

### 7.3a Frost-cage: mining, hauling and using it
**Grades**: *Raw vapor* (cheap, fairly stable), *Crude* (partly set, moderately unstable), *Refined* (stable, very valuable, only from refinery rigs). Each canister in the hold has a **Stability** value.

**Instability** goes up from: weapon hits on the cargo bay, reactor heat above the green zone, emergency jumps, radiation (squalls, some weapons), and rough docking. At zero stability a canister **cracks**: a burst of heat and damage inside your hold, and a chain-reaction check on the canisters next to it. The Engineer can spend power on **cargo cooling** (a sixth draw on the power bus whenever volatile cargo is aboard). Science can scan canisters to read stability. The cargo makes the trip harder, so hauling it is a game in itself.

**Mining** (with a harvesting coil module, or on mining contracts): a station co-op minigame inside a frost-cage cloud.
- Helm holds position in drifting density currents.
- Science picks the richest pocket and reads its temperature.
- Engineer feeds and cools the coil: more power = faster yield, more heat.
- Tactical (or Helm) shoots away debris and keeps watch for claim-jumpers.
- Over the heat line, the coil goes critical: the crew has a few turns to vent, cut the coil loose, or jump out before the area around them goes up.

**Blast furnace events (world hazard)**: anywhere frost-cage is being mined, a misstep can ignite the surrounding cloud and turn the whole area into a blast furnace. The player can't trigger one as an attack. They show up as:
- warning signs Science can read (rising cloud temperature, a rig's coolant alarms on open Comms), giving a chance to leave or help before it goes,
- encounters already under way: a burning claim to escape, a rescue of miners trapped at the edge, salvage in the cooled ruins of an old one,
- the price of sloppy mining by the crew themselves, through the coil overheat above,
- a lasting mark on the map: burned-out zones that change routes, prices and faction moods afterward.

**Using it aboard** (installed as modules, or burned from cargo):
- **Catalyst burn**: spend frost-cage for a big Helm boost this turn, or a long jump.
- **Thermal liner**: heat-sink modules let the Engineer run hot without damage.
- **Cage capacitor**: stored power the Engineer can dump for one huge shot or emergency shields.
Selling: raw sells anywhere for little; refined sells high but only rigs make it. Prices move with the faction situation and your reputation.

### 7.4 Ship progression
- Ship hulls with module slots (weapon hardpoints, utility, engine, reactor).
- Modules are found, bought, or salvaged. Some only work with certain stations or traits.
- Later: buy or steal a bigger hull and transfer modules.

## 8. Crew, roguelike rules, persistence

### 8.1 Crewmembers
- Name, species (original), portrait, **Role** (class), **Level**, **Skills**, 1 to 2 **Traits** (one boon, one quirk), **Stress**, **Injuries**.
- Leveling: XP per check and per won fight. Each level gained is one skill to learn from the role's 3-branch tree (section 8.4).
- Example traits: Steady Hands (+1 Tactical timing), Gambler (can double-or-nothing any check once per encounter), Xenophile (+2 with new species, -1 morale after killing them), Old Injury (-1 when stressed), Superstitious (dice reroll on 13s, panics near derelicts), Hothead.
- Cross-training: a crewmember can learn a secondary role at reduced skill.

### 8.4 The control panel is the character sheet (Ben, 2026-12-11)
Ben: *"Your control panel is your character sheet. Every new skill you get is an element you can place, rearrange. Screens, knobs, dials, levers."*

There is no separate stats page. A crewmember's sheet is their station's panel, and you read who they are by looking at their desk.
- **The panel is a grid**: 9 columns by 3 rows of 10 cm cells. Every control is an **element** with a footprint (1x1 up to 2x2, the Engineer's power buses are 1x3). The station's **base kit** (Execute lever, throttle, reactor dial, sliders and so on) is always mounted but can be moved anywhere. Each learned **skill** adds one element.
- **Skills**: six per role in three branches of two. Level up, learn one (tier II needs tier I of the same branch). A level-7 veteran has all six; anyone younger has made choices. Crew start at level 1 or 2 with zero or one skill, so most panels start nearly bare and fill up over a long career. That's the arc: a bare rookie desk becomes a crowded, personal veteran's panel, and when they die the desk goes back to bare for their replacement.
- **Space is the constraint**: the Engineer's base kit fills 22 of 27 cells, so a veteran Engineer can't mount everything and must stow something in the **drawer** (a stowed skill does nothing). Other stations have room, but a 2x1 screen or a 1x2 lever only fits where there's a gap. Where you put things is your call: main actions where your thumb rests, instruments where you glance.
- **Active skills are controls you work each turn** (a once-per-fight Rally horn, an Afterburner lever, a Spoofer switch, a Coil tuner knob). **Passive skills are instruments** that read something live (the Star compass reads fuel, the Dead-eye sight shows the target, the Heart monitor reads crew stress) and give a standing bonus. Every element has a status lamp: green = set this turn, amber = ready, dark = spent this fight.
- **Skills only work at the owner's own station** with the element mounted. A crewmember filling another seat runs that seat's plain kit.
- **The 36 skills** (effects are in code in `src/js/skills.js`, hooks in combat, jumps, mining, ports and checks):

| Role | Branch I / II | Skills (tier I, tier II) |
|---|---|---|
| Commander | Marshal | Rally horn (button: once a fight, every station +1 this turn); Battle board (screen: orders give +3) |
| | Dealer | Ledger gauge (+2 talk, reads the purse); Poker-face switch (first failed talk check of each scene is rerolled free) |
| | Shepherd | Mess bell (out of a fight, once a jump: all crew -2 stress); Resolve reserve (Resolve rerolls +2, won fights give 2 Resolve) |
| Helm | Ace | Afterburner (lever: +1 hex this turn past the cap, +2 heat); Attitude gyro (evasive +2 more, no aim penalty) |
| | Smuggler | Dark running (switch: shots from beyond 3 hexes -3, no hailing); Spool bypass (switch: jump spools twice as fast, +2 heat a turn) |
| | Navigator | Star compass (+2 flying, reads fuel); Chart table (every third jump burns no fuel) |
| Engineer | Stoker | Redline valve (knob: reactor 1 or 2 past its limit, as much heat a turn); Overload governor (burnout 8% instead of 22%) |
| | Tinker | Patch kit (button: once a fight, +4 hull); Jury-rig board (+2 repairs, no-parts fixes DC 12) |
| | Coolhand | Bleed valve (lever: vent 3 more, one hex less); Heat-sink gauge (vent +1, purges dump 11) |
| Tactical | Gunslinger | Hammer fan (button: weapon 1 fires again on the next tick at -2); Dead-eye sight (fire crits on 19-20) |
| | Artillerist | Range table (no long-range penalty, flying rounds +1); Guidance switch (our slugs re-aim once like torpedoes) |
| | Warden | Flak screen (switch: any armed kinetic gun shoots down torpedoes, 7+); Second vane set (knob: a second face takes half heat) |
| Comms | Talker | Velvet VU meter (+2 talk, reads local attitude); Parley key (once a fight: they hold fire for ticks 1-2, hail +3) |
| | Codebreaker | Cipher screen (+3 xeno, counts known glyph words); Signal tap (switch: each turn a scan-check off their chatter) |
| | Spook | Spoofer (switch: their launched rounds aim one hex off); Static burst (once a fight: they are -3 to hit this turn) |
| Science | Analyst | Long-range scope (+2 scans, reads sensor power); Target painter (switch: +2 hull on hits on scanned contacts) |
| | Medic | Sickbay switch (injuries heal twice as fast, 1 supply a jump); Heart monitor (a quarter of crew stress never lands) |
| | Prospector | Assay screen (frost-cage sells 15% higher); Coil tuner (knob: up to +30% mining yield, up to +1 coil heat) |

- **The editor** (◫ button in the top bar, "Your panel" in the pause menu, "Panel" per seat in Crew and seats): a top-down map of the panel. Drag an element to move it (a green ghost where it fits, red where it doesn't), tap to read what it does, stow and mount skills, learn new ones from the three branches. Portrait stacks map and skill tree; landscape puts them side by side. The 3D desk behind rebuilds live as you drop. Panels can't be rewired mid-fight.
- **Who edits**: you rewire the crewmember at your own seat. Solo players can rewire anyone. The host can also fit out AI-held seats. Crewmates' sheets open read-only (tabs across the top).
- **How it shows to crewmates**: each desk in the bridge is built from the panel of whoever sits at it, so in multiplayer everyone sees each other's layouts and skills in the room; skill effects print in the ticker ("Afterburner lit.", "Patch kit: 4 hull slapped back on."); levelling up flashes a pick-a-skill prompt on your own seat.
- **AI crew** learn their own picks when the ship jumps (leaning toward the branch their boon suggests: Steady Hands to Gunslinger, Silver Tongue to Talker, and so on), auto-mount them, and work their skill controls in fights. A human-held seat keeps its picks until that player chooses.
- **Persistence**: `skills` (learned ids, in order) and `panel` (`{ element: [col, row] }`) live on the crewmember in the roster, so they travel through save codes and across runs until the crewmember dies. Old saves load with no skills and a pick per level waiting.
- **Art**: desks are now shells with a `pnl_grid` empty, and every control group is a separate element file Bryn can make once (asset spec 3.7).

### 8.2 Death and loss
- Crew can be injured (temporary debuff, needs Science/medical care) and killed. Dead is gone forever; a name in the ship's log.
- **Ship destroyed = run over.** Each crewmember rolls for escape pods (modified by Engineer level and traits). Survivors stay in the roster and can start the next run with a new hull.
- Harsh but fair: telegraphed threats, retreat always possible, autosave can't be scummed (one save slot per run, written at each node).

### 8.3 Roster and seats
- The save holds the **roster** (all living crew) and the current **run**.
- On joining, a player **claims** a crewmember (or recruits a new one if the ship has a free bunk and the run allows it, e.g. at a settlement).
- A crewmember is not locked to one player. The save remembers who played them last and suggests that pairing.

## 9. Co-op, drop-in/drop-out, AI crew

- Solo play is fully supported: AI crewmates fill every empty seat, and the solo player can **hop stations** freely (station switcher in the crew strip).
- A player can hop to any seat that no human is in. An AI fills the seat they left.
- **Drop-in**: join any time via join code; you take an AI seat at the start of the next planning phase.
- **Drop-out**: your seat becomes AI immediately. Nothing pauses unless the host leaves.
- **AI crewmates** plan competently but plainly, colored by traits (a Hothead tactical AI fires early). They always ready up fast. The Commander can set an AI "posture" (cautious / balanced / aggressive).
- Sessions: every node is a save point. A 20-minute session can be 2 or 3 nodes; a 5-hour session can cross several sectors.

## 10. Netcode

### 10.1 Model
- **Host-authoritative peer-to-peer over WebRTC data channels.** The host's browser runs the simulation and owns the save. Clients send inputs (intents, control changes); the host validates, applies, and broadcasts state.
- Star topology: each client connects to the host only. Max 5 clients.
- Two channels per peer: `reliable` (ordered: state, events, chat) and `fast` (unordered, no retransmit: live control positions like a knob being turned).

### 10.2 Joining (must be easy)
1. Host taps **Host Game**. Gets a 6-character code (no ambiguous characters) and a QR code linking to `https://<game-url>#join=CODE`.
2. Friend scans the QR or types the code. Picks a name and a seat.
3. Done. No accounts.

### 10.3 Signaling relay on btgprojects.dev
- A tiny WebSocket service (about 100 lines; Cloudflare Worker with Durable Objects, or a small Node `ws` server). Holds rooms by code, forwards SDP offers/answers and ICE candidates, then forgets. No game data passes through it.
- Endpoint: `wss://btgprojects.dev/<game>/signal`. Rooms expire after 2 hours idle.
- STUN: public STUN servers. **TURN**: needed for roughly 10-20% of connections (some mobile carriers and strict NATs). v1 ships with a TURN fallback configured from a hosted TURN provider's free tier; Ben picks the provider when the relay is set up. If no TURN is set, the join screen says "couldn't connect directly, try the same Wi-Fi".
- Local option: same-device play (pass the phone / hop stations) works with no network at all.

### 10.4 Messages (sketch)
`hello{name, profileId, version}` · `seat.claim{station, crewId}` · `intent{station, plan}` · `ctrl{station, widgetId, value}` · `ready{station, bool}` · `execute{}` · `state{full|delta, turn}` · `resolve{events[]}` · `chat{}` · `ping{}`.
Resolution results are sent as an ordered event list; clients animate them locally.

### 10.5 Disconnects
- Client drop: seat goes AI; reconnecting with the same profileId reclaims it.
- Host drop: clients see "Host lost, waiting". The run is safe in the host's autosave. No host migration in v1. The host can export the save to let someone else host next time.

## 11. Saves

- **Autosave** to IndexedDB at every node and turn end (localStorage fallback).
- **Format**: JSON `{v, created, roster, run, settings, artPackHash}` -> deflate (CompressionStream) -> base64url, prefixed `BTGSAVE1:` with a checksum.
- **Export**: "Copy save code" and "Download save file" (`.btgsave` text file). **Import**: paste code or pick file. Version migrations run on load.
- The host's save is canonical. Clients keep only a local profile (name, color, preferred station, profileId).

## 12. Tech architecture

- **Source vs build**: develop in modules in the repo; a build script inlines JS, CSS, fonts, Three.js and the art pack (GLB models as base64) into one `index.html`. The shipped file makes no external requests except signaling/STUN/TURN.
- **Engine**: real-time 3D with **Three.js** (WebGL2; current release line is r18x, pin the version at build time). Adds roughly 700 KB minified to the file, which is fine.
- **The crunchy look** (Bryn's direction, 2026-12-09): render the 3D scene into a **low-resolution render target** and upscale it with nearest-neighbor filtering. Textures use nearest filtering too. Default render size: **640x360 landscape / 360x640 portrait**; a "Crunch" setting (tunable in the Art Lab) can drop it to 480x270 or 320x180. Optional cheap post-pass: palette quantize + ordered dither, to match Bryn's renders.
- **Lighting**: real lights. Warm amber desk-lamp key, cool fill from the viewscreen, red-alert light that pulses during combat, flashes from weapon hits. One small shadow map on the local desk only (off on low-end phones).
- **Scene**: one 3D bridge with all six desks in a horseshoe facing a big window (the viewscreen). Outside the window is the real 3D space scene: ships, planets, asteroids, set pieces, effects. Every player sees the same space, from their own seat.
- **Cameras**: each station has two camera poses authored in its desk model, one for landscape (`cam_land`) and one for portrait (`cam_port`, higher and tilted further down so the window sits at the top and the desk fills the bottom). Tapping the primary scope zooms the camera to it (`cam_scope`) for detailed work; tap again to return. Crewmates (or their AI) are visible at their desks in the periphery.
- **Screens**: every console screen is a mesh whose texture is a canvas the game draws on each frame it changes (hex plotter, targeting grid, oscilloscope...). Tapping a screen gives UV coordinates, so screens are touch surfaces.
- **Controls**: knobs, levers, sliders, buttons and switches are separate named nodes in the desk model. The game binds to them by name and moves them in code (rotate, translate, light up). See the asset spec for the naming contract.
- **Text**: dense text (dialogue, menus, tooltips, logs) goes on a crisp 2D overlay layer at screen resolution with a pixel font, so it stays readable however crunchy the 3D render is.
- **Input**: pointer events with raycasting against controls. Drag for knobs (vertical or circular drag), levers and sliders; tap for buttons and switches; long-press for tooltips. Each control gets an invisible, enlarged hit proxy so it's never smaller than about 32 screen-pixels on a phone.
- **Tactical icons** on scopes are generated by the game from each ship model's top-down silhouette, so no separate icon art is needed.
- **Audio**: WebAudio synth placeholders for clicks, clunks, alarms, hum. (Audio assets can be specced later.)
- **Performance budget** (mid-range phone, 30 fps minimum, 60 target): about 60k triangles on screen, about 120 draw calls, about 16 MB of texture memory. Desks not visible from your seat use a low-detail stand-in. Screens only redraw when their data changes.

## 13. Art pipeline: swapping placeholders for Bryn's models

- **Format**: glTF 2.0 binary (`.glb`), exported from Blender, textures embedded. Full rules in `bryn-asset-spec.md`.
- **Asset slots**: every model has a stable slot ID matching its file name (`desk_helm.glb`, `ship_raider.glb`). An **asset manifest** maps slots to files; the game never hard-codes paths.
- **Naming contract**: interactive and functional parts are found by node name (`ctl_`, `scr_`, `lmp_`, `ndl_`, `bar_`, `cam_`, `hp_`...). Motion limits ride along as Blender custom properties (glTF `extras`). As long as the names match, Bryn's model drops in with no code change.
- **Placeholders**: if a slot is missing, the game builds a cheap stand-in from boxes and cylinders with the same node names. If a desk model is missing a required control, the game spawns a placeholder control at a default spot and the Art Lab flags it. Placeholders are deliberately low effort.
- **Art Lab** (in-game, debug menu): drag-and-drop `.glb` files (or a zip). Bryn sees them live, in place, on any device, and gets a report: required nodes found/missing, triangle count and texture size against budget, a portrait/landscape toggle, orbit camera, and live sliders for Crunch, dither and light levels. Overrides persist in IndexedDB.
- **Build**: `art/` folder -> optional mesh optimization -> base64 into the HTML. Target: whole art pack under ~6 MB.
- **Fallback (only if 3D can't hit performance on phones)**: Bryn offered 8-way pre-rendered sprites, optionally with a depth buffer per sprite for real-time lighting. The asset manifest could point a slot at a sprite sheet instead of a model. Not planned.

## 13a. The viewscreen (2026-12-11)

Ben: external encounters should be visible on the main screen, like a starship's main viewer. The bridge window is that viewer.
- Everything outside is live 3D: encounter ships, stations, set pieces, combat ships, torpedoes and slugs, tracers and explosions.
- **Look out**: a top-bar button (◉, key V) leans any station's camera to the glass; the game glances out by itself for about 3 seconds when an encounter, fight or dock begins. A tap returns to the desk. Portrait and landscape framings keep the view clear of the HUD and the decision panel.
- **Arrivals**: ships fly in from the haze; set pieces drift in. Encounter ships become the same models when a fight starts and glide to their hexes.
- **Damage you can read**: fire and smoke at component spots as hull drops, Bryn's `dmg_` meshes revealed in order, a radiator glow that builds with heat and flickers near the cap.
- **Hails**: a CRT inset in the window shows the caller (faction-colour silhouette and name) for any stage that hails you.
- Every scene maps to something outside (asset spec section 11); scenes set aboard the ship show open space on purpose.

## 14. UI and screens

Main menu (Host, Join, Solo, Continue, Roster, Settings, Art Lab, Fullscreen, credits) · Lobby (seats, crew claim, ready) · Bridge (main game) · Star chart · Port screen (market, repairs, recruits, contracts) · Ship log (diary of deeds, rumors, the dead) · Pause menu (Resume, Settings, Fullscreen, Export save, Quit) · Run end (memorial and survivors).

## 15. Open questions

- Game name: **Dustwake** chosen as the working title (2026-12-09). Nebula name still TBD.
- Bryn: final Crunch level (render resolution) and whether to use the dither pass. Tune live in the Art Lab.
- Relay: a Cloudflare Worker like Ben's other games (decided 12-10; built in the multiplayer pass). TURN provider still open.
- Optional planning timer default (off?).
- Text chat only, or also quick "pings" on scopes? (Planned: tap-and-hold ping on any scope.)
- Audio: does Bryn also do sound, or do we source/generate it?

## 16. Glossary
Reach (placeholder name for the nebula) · Frost-cage (Cryo-Cage Silazane, the resource everyone is here for) · Stake (the run's random reason to be here) · Giver (a mission-giver character) · Complication (a contract's hidden twist) · Depth (how far in) · Deed (a remembered act) · Echo (a consequence encounter) · Resolve (Commander morale resource) · Tick (one of 4 sub-steps of a turn) · Intent (a station's live pending plan) · Scrip (money).
