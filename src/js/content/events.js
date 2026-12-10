// Pass 2 encounters: random events, dockside scenes, first contacts, faction reactions and echoes.
// Format: see the comment above ENCOUNTERS in data.js. Extras used here:
//   need:{att|below|flag|noflag|deed|cargo|stress|injured|hurt} gates an encounter on the run's history; once: 1; dock: 1 (plays
//   before a port opens); w: weight. Stage glyph:{lang, say:[{k, w:[actor, verb, object], t}]} + an option with says:{k: outcome,
//   _: outcome} (Comms composes the reply); stage deduce:{it, items} + an option with deduce:1 (Science's bench decides).
//   Outcomes may also use calm, heal, chill, fixAll, learnSome, upgrade, loseWeapon, module, weapon, vouch, rich (with mine).
const MOTE_SAY = [{ k: 'peace', w: ['we', 'give', 'peace'], t: 'We bring peace' }, { k: 'home', w: ['we', 'go', 'home'], t: 'We are going home' }, { k: 'harm', w: ['we', 'give', 'harm'], t: 'We bring harm' }];

export const EVENTS = [
  // ---------------- frontier life ----------------
  { id: 'card_barge', where: ['event', 'port'], dock: 1, title: 'The Lucky Lantern', scene: 'barge', stages: {
    s: { text: 'A gambling barge strung with amber lamps hangs off the lane. "Table\'s open, hauler. House plays fair. Mostly."', scan: 'The dealer\'s shoe is wired to a hidden transmitter. Someone upstairs is reading every card.',
      opts: [
        { st: 'commander', t: 'Sit down and play (100 scrip)', cost: { scrip: 100 }, dc: 13, tags: ['talk'], ok: { text: 'You leave with the pot and a bad reputation upstairs.', res: { scrip: 260 }, xp: 1 }, no: { text: 'The house wins. The house always wins.', stress: 1 } },
        { st: 'science', t: 'Jam the dealer\'s transmitter and play', req: { scan: 1 }, dc: 12, tags: ['scan'], ok: { text: 'Blind, the house loses badly. The pit boss smiles with every tooth.', res: { scrip: 320 }, att: [['baron', -10]], deed: ['baron', 'beat_the_house'], xp: 2 }, no: { text: 'They notice the jam. You are invited to leave.', att: [['baron', -5]] } },
        { st: 'comms', t: 'Buy the bartender a drink and listen', cost: { scrip: 20 }, ok: { text: 'Gossip, and a chart of the lanes ahead scrawled on a napkin.', reveal: 4 } },
        { st: 'commander', t: 'Keep flying', ok: {} },
      ] } } },
  { id: 'high_noon', where: ['hostile', 'event'], title: 'Called out', scene: 'raiders', ships: ['lancer'], stages: {
    s: { text: 'A lone gunship drifts broadside, guns cold, captain on open channel. "I hear you\'re quick. Let\'s see. One pass. Nobody else interferes."',
      opts: [
        { st: 'tactical', t: 'Take the quick-draw', dc: 14, tags: ['fire'], ok: { text: 'Your shot lands first, square in their drive. They tip their running lights and limp off. The whole band heard it.', att: [['raiders', 10]], deed: ['raiders', 'won_duel'], resolve: 1, xp: 3 }, no: { text: 'Their round cracks your plating before yours clears the rail.', res: { hull: -5 }, combat: { ships: ['lancer'], f: 'raiders', solo: 1 } } },
        { st: 'commander', t: 'Accept a fair fight, ship to ship', ok: { text: 'You come about. So do they.', combat: { ships: ['lancer'], f: 'raiders', solo: 1 } } },
        { st: 'comms', t: 'Decline with style', dc: 12, tags: ['talk'], ok: { text: '"Another day, then." They sound almost disappointed.', xp: 1 }, no: { text: '"Coward." The word follows you down the lane.', stress: 1, att: [['raiders', -5]] } },
        { st: 'helm', t: 'Burn away', dc: 11, tags: ['fly'], ok: { text: 'Laughter on the channel as you go.', res: { fuel: -1 }, stress: 1 }, no: { combat: { ships: ['lancer'], f: 'raiders', solo: 1 }, text: 'They don\'t let you leave.' } },
      ] } } },
  { id: 'wedding', where: ['hab', 'event'], dock: 1, title: 'A wedding in the haze', scene: 'barge', stages: {
    s: { text: 'A settler barge decked in foil streamers. "{settlement} to passing ship! We need one more witness. Custom says a stranger brings luck."',
      opts: [
        { st: 'commander', t: 'Stand witness', ok: { text: 'You stand in a cargo bay full of paper lanterns and sign your ship\'s name. Then the music stops.', calm: 2, resolve: 1, att: [['settlement', 10]], go: 'crash' } },
        { st: 'comms', t: 'Play them a song on every band', dc: 10, tags: ['talk'], ok: { text: 'Half the sector dances to your crew\'s fiddle recording. Then the music stops.', calm: 3, att: [['settlement', 15]], go: 'crash' }, no: { text: 'Feedback howls across the hab. They laugh it off. Then the music stops.', go: 'crash' } },
        { st: 'commander', t: 'Send congratulations and go', ok: { text: 'They wave you off.' } },
      ] },
    crash: { text: 'Two raider skiffs coast in, guns on the barge. "Nice party. Dowry\'s ours."',
      opts: [
        { st: 'tactical', t: 'Put yourself between them and the barge', ok: { text: 'You open fire.', combat: { ships: ['raider', 'raider'], f: 'raiders' }, deed: ['settlement', 'defended_wedding'], att: [['settlement', 20]] } },
        { st: 'comms', t: 'Shame them on open channel', dc: 13, tags: ['talk'], ok: { text: 'Every hab in range hears it. The skiffs slink off. The bride sends you a slice of cake in a vacuum tin.', att: [['settlement', 25]], deed: ['settlement', 'defended_wedding'], calm: 2, xp: 2 }, no: { text: '"Nice speech." They open fire.', combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
        { st: 'commander', t: 'Pay the dowry yourself (120)', cost: { scrip: 120 }, ok: { text: 'They take your money and leave the barge alone. The families never forget it.', att: [['settlement', 30]], deed: ['settlement', 'defended_wedding'] } },
      ] } } },
  { id: 'ice_herd', where: ['event', 'cloud'], title: 'Ice herd', scene: 'rocks', stages: {
    s: { text: 'A drift of house-sized ice rocks tumbles across the lane, moving together like cattle. One of them is pulling the rest.', scan: 'Gravimetric coupling between the rocks. Find the dense one and the herd follows it.', deduce: { it: 'The lead rock', items: ['Rock A', 'Rock B', 'Rock C', 'Rock D'] },
      clock: { each: { text: 'A rock grinds along your flank.', res: { hull: -2 } }, max: 4, final: { text: 'You claw out of the herd, scraped raw.', res: { hull: -4 } } },
      opts: [
        { st: 'science', t: 'Mark the lead rock for Tactical', deduce: 1, ok: { text: 'Tactical cracks the lead rock. The herd scatters like spooked steers, and you shave the shards for water.', res: { supplies: 3 }, xp: 2 }, no: { text: 'Wrong rock. It shatters and the herd closes in.', res: { hull: -4 }, go: 's' } },
        { st: 'helm', t: 'Weave through the herd', dc: 14, tags: ['fly'], ok: { text: 'Through with paint to spare.', xp: 2 }, no: { text: 'Ice hammers the hull.', res: { hull: -4 }, go: 's' } },
        { st: 'engineer', t: 'Rope a small one for water', dc: 12, tags: ['rig'], ok: { text: 'A clean little rock in the cargo net. Water for weeks.', res: { supplies: 4 }, go: 's' }, no: { text: 'The line parts and whips the hull.', res: { hull: -2 }, go: 's' } },
      ] } } },
  { id: 'strain_bloom', where: ['event', 'cloud', 'hostile'], title: 'Something in the lines', scene: 'calm', stages: {
    s: { text: 'Coolant pressure is dropping. The Engineer pulls a panel and finds the lines furred grey-green. Four kinds of mold, and one is eating the seals.', tags: ['eerie'], scan: 'Cultures logged from four lines. The Bio and Chem modes will tell them apart.', deduce: { it: 'The seal-eater', items: ['Line 1 culture', 'Line 2 culture', 'Line 3 culture', 'Line 4 culture'] },
      clock: { each: { text: 'Another seal weeps. The hold warms.', cargoShock: 8 }, max: 4, final: { text: 'The seals go. You vent the coolant and limp on warm.', cargoShock: 25, compHit: 1 } },
      opts: [
        { st: 'science', t: 'Dose the culture on the bench', deduce: 1, ok: { text: 'The seal-eater shrivels. The others are harmless, and one of them smells like bread.', res: { parts: 1 }, calm: 1, xp: 2 }, no: { text: 'Wrong culture. The real one spreads to the next line.', cargoShock: 10, go: 's' } },
        { st: 'engineer', t: 'Flush every line with hot coolant', cost: { parts: 1 }, dc: 13, tags: ['rig'], ok: { text: 'The bloom cooks off. So does a little of your hold\'s chill.', cargoShock: 10 }, no: { text: 'The flush cracks a weak seal.', cargoShock: 15, go: 's' } },
      ] } } },
  { id: 'smuggler_lineup', where: ['event', 'hostile', 'port'], minDepth: 1, title: 'The line-up', scene: 'military', ships: ['frigate'], stages: {
    s: { text: '"{military} picket. Four haulers held for inspection, one carrying contraband cage. Your sensors are better than ours out here. Point to it and we pay."', scan: 'Readings from all four holds coming in. The picket\'s tip: the smuggler\'s hold is shielded, and its crew can\'t hide that they\'re alive.', deduce: { it: 'The smuggler', items: ['The red hauler', 'The tug', 'The skiff', 'The ore barge'] },
      opts: [
        { st: 'science', t: 'Point out the smuggler', deduce: 1, ok: { text: 'They find false walls stuffed with cage. The picket pays, and a frightened crew is led away.', res: { scrip: 200 }, att: [['military', 15], ['raiders', -10]], deed: ['military', 'helped_picket'], xp: 2 }, no: { text: 'The tug was clean. Its crew curses you on every band while the real smuggler slips off.', att: [['military', -10], ['settlement', -5]] } },
        { st: 'comms', t: 'Tip off the smugglers on a private band', dc: 12, tags: ['talk'], ok: { text: 'The skiff bolts. The picket gives chase and forgets you.', att: [['raiders', 15], ['military', -5]], deed: ['raiders', 'tipped_smuggler'] }, no: { text: 'The picket hears the tip. "Interesting choice, hauler."', att: [['military', -20]], deed: ['military', 'tipped_smuggler'] } },
        { st: 'commander', t: 'Not our business', ok: { text: '"Noted," says the picket.', att: [['military', -3]] } },
      ] } } },
  { id: 'rigged_canister', where: ['event', 'cloud', 'hostile'], need: { cargo: 2 }, title: 'Ticking hold', scene: 'calm', stages: {
    s: { text: 'A sound in the hold that doesn\'t belong: a slow tick against the canister racks. Somebody at the last post planted a charge on one of your canisters.', scan: 'Four racks. The charge has a live battery and a chemical trigger.', deduce: { it: 'The rigged rack', items: ['Rack 1', 'Rack 2', 'Rack 3', 'Rack 4'] },
      clock: { each: { text: 'The ticking speeds up.', stress: 1 }, max: 3, final: { text: 'The charge blows in the hold.', res: { hull: -6 }, cargoShock: 40 } },
      opts: [
        { st: 'science', t: 'Send the Engineer to that rack', deduce: 1, ok: { text: 'A palm-sized charge, pulled and spaced. Good wiring, too. You keep the battery.', res: { parts: 1 }, xp: 2, deed: ['raiders', 'found_charge'] }, no: { text: 'Wrong rack. The charge goes off two racks down.', res: { hull: -5 }, cargoShock: 25 } },
        { st: 'commander', t: 'Jettison two canisters and hope', ok: { text: 'You blow two canisters out the lock. One of them detonates a kilometre astern. Lucky.', loseCargo: 2 } },
      ] } } },
  { id: 'ghost_signal', where: ['event', 'hostile'], title: 'A voice on a dead band', scene: 'derelict', stages: {
    s: { text: 'A distress call on a band nobody uses anymore. A woman\'s voice, out of breath. "Hull\'s going. Please. Anyone."', signal: { f: 0.33, b: 2 }, scan: 'The call loops every forty seconds. Same breath, same sob. Two cold engine signatures behind the wreck.',
      opts: [
        { st: 'helm', t: 'Close in to help', ok: { text: 'The wreck lights up with gunfire. It was bait.', combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
        { st: 'comms', t: 'Trace the source of the loop', req: { lock: 1 }, dc: 11, tags: ['talk'], ok: { text: 'The loop is fed from a relay hidden in a rock. A wreckers\' nest.', go: 'nest', xp: 2 }, no: { text: 'The trace dies in the static.' } },
        { st: 'commander', t: 'Log it and steer wide', ok: { text: 'The voice keeps begging behind you, forty seconds at a time.', stress: 1 } },
      ] },
    nest: { text: 'Inside the rock: a wreckers\' cache, two skiffs powered down, and a lot of other people\'s cargo.',
      opts: [
        { st: 'tactical', t: 'Torch the nest', ok: { text: 'The nest burns. Haulers in this lane will sleep easier.', res: { scrip: 120 }, att: [['raiders', -15], ['settlement', 10], ['company', 10]], deed: ['raiders', 'burned_nest'] } },
        { st: 'engineer', t: 'Slip in and take their loot', dc: 13, tags: ['rig'], req: { space: 2 }, ok: { text: 'Two canisters and a crate of parts, gone before anyone wakes.', cargo: [['crude', 2, 70]], res: { parts: 2 }, xp: 1 }, no: { text: 'A guard wakes. You leave with nothing and holes in your plating.', res: { hull: -4 } } },
      ] } } },
  { id: 'preacher_hitch', where: ['event'], once: 1, title: 'A preacher on the road', scene: 'pod', stages: {
    s: { text: 'A battered shuttle with a hymn painted down its side. Its drive is dead. A soft voice: "I go where the cold sings. Will you carry me a while?"',
      opts: [
        { st: 'commander', t: 'Take them aboard', ok: { text: 'They sit in the galley and hum. The crew sleeps better.', calm: 2, att: [['cult', 15]], echo: ['preacher_sermon', 2] } },
        { st: 'comms', t: 'Ask for a blessing and move on', ok: { text: 'They bless the ship and its "brave, quiet machines".', resolve: 1 } },
        { st: 'commander', t: 'Leave them', ok: { text: 'They wave anyway.', att: [['cult', -5]] } },
      ] } } },
  { id: 'preacher_sermon', echo: 1, title: 'The preacher\'s lesson', scene: 'calm', stages: {
    s: { text: 'Before they leave at the next stop, the preacher draws glyphs in spilled coffee. "This is how the cold talks. We. You. Peace. Home. Remember them."',
      opts: [{ st: 'comms', t: 'Copy them into the glyph pad', ok: { text: 'The preacher smiles and walks off into the dock crowd.', lang: 'motes', words: ['we', 'you', 'peace', 'home', 'go'], calm: 1 } }] } } },
  { id: 'remnant_probe', where: ['event', 'cloud'], minDepth: 1, title: 'The caretaker', scene: 'remnant', stages: {
    s: { text: 'Something old unfolds out of the haze: a machine the size of a rig, pitted, patient. It pulses glyphs at you and waits. Older than the rush. Older than anyone.', tags: ['xeno', 'eerie'], scan: 'No crew, no heat. Its glyphs repeat in fixed phrases, like it is teaching.',
      glyph: { lang: 'remnant', say: [{ k: 'peace', w: ['we', 'give', 'peace'], t: 'We bring peace' }, { k: 'trade', w: ['we', 'give', 'cage'], t: 'We offer frost-cage' }, { k: 'home', w: ['we', 'go', 'home'], t: 'We are going home' }] },
      opts: [
        { st: 'comms', t: 'Transmit the reply', req: { reply: 1 }, says: {
          peace: { text: 'It sweeps you with a gentle light, then paints a chart into your nav computer.', reveal: 8, att: [['remnant', 30]], deed: ['remnant', 'spoke_to_caretaker'], flag: 'remnant_friend', echo: ['remnant_vault', 4], xp: 3 },
          trade: { text: 'An arm takes a canister from your lock and returns a core of blue glass. Your reactor sings.', loseCargo: 1, module: 'core', att: [['remnant', 15]], deed: ['remnant', 'traded_caretaker'], xp: 3 },
          home: { text: 'It folds away into the haze, satisfied.', att: [['remnant', 5]], xp: 1 },
          _: { text: 'Your glyphs land as noise. A pulse of static rolls over the ship.', compHit: 1, go: 's' } } },
        { st: 'comms', t: 'Study its phrases', dc: 12, tags: ['xeno'], ok: { text: 'Some glyphs click into place.', learnSome: 3, go: 's' }, no: { text: 'Patterns everywhere, and none of them sit still.', go: 's' } },
        { st: 'tactical', t: 'Cut it apart for salvage', dc: 13, tags: ['fire'], ok: { text: 'It doesn\'t fight back. It just stops. You strip ancient parts in silence.', res: { parts: 5, scrip: 200 }, att: [['remnant', -60]], deed: ['remnant', 'shot_caretaker'], stress: 1 }, no: { text: 'A shield you never saw flicks your round back at you.', res: { hull: -6 }, go: 's' } },
        { st: 'helm', t: 'Back away slowly', ok: { text: 'It watches you go.' } },
      ] } } },
  { id: 'remnant_vault', echo: 1, title: 'The caretaker\'s gift', scene: 'remnant', stages: {
    s: { text: 'The caretaker is waiting at the next system, holding a sealed cradle out toward you like an open hand.', opts: [
      { st: 'engineer', t: 'Let it work on the ship', ok: { text: 'Its arms move over your hull for an hour. Every system comes back green.', fixAll: 1, res: { hull: 12 } } },
      { st: 'science', t: 'Ask for its maps', ok: { text: 'Every system in the sector lights up on your chart.', reveal: 30, res: { probes: 2 } } },
      { st: 'commander', t: 'Ask it to come with you', ok: { text: 'It considers, then drifts away. Some things stay where they belong.', resolve: 2 } },
    ] } } },
  { id: 'loomer_calf', where: ['event', 'cloud'], title: 'Loomers', scene: 'loomer', stages: {
    s: { text: 'Shapes the size of rigs glide through the haze, slow and huge, calling to each other in long low notes. A calf is snarled in abandoned mining cable. The herd circles it.', tags: ['xeno'], scan: 'The calf is healthy but trapped. The adults are agitated and watching you. Their calls carry glyph patterns.',
      glyph: { lang: 'loomers', say: [{ k: 'peace', w: ['we', 'give', 'peace'], t: 'We bring peace' }, { k: 'food', w: ['we', 'give', 'food'], t: 'We bring food' }, { k: 'harm', w: ['you', 'take', 'harm'], t: 'You will be hurt' }] },
      opts: [
        { st: 'engineer', t: 'Cut the calf free', dc: 12, tags: ['rig'], ok: { text: 'The cable parts. The calf rolls free and the whole herd sings at once. Your hull rings like a bell.', att: [['loomers', 30]], deed: ['loomers', 'freed_calf'], flag: 'loomer_friend', echo: ['loomer_guide', 3], xp: 2 }, no: { text: 'An adult thinks you\'re hurting it and shoulders the ship aside.', res: { hull: -5 } } },
        { st: 'comms', t: 'Call to the herd', req: { reply: 1 }, says: {
          peace: { text: 'The herd lets you near. You cut the calf free with the adults watching.', att: [['loomers', 35]], deed: ['loomers', 'freed_calf'], flag: 'loomer_friend', echo: ['loomer_guide', 3], xp: 3 },
          food: { text: 'You vent two crates of meal. The herd feeds, calms, and frees the calf themselves.', res: { supplies: -2 }, att: [['loomers', 20]], xp: 2 },
          harm: { text: 'They understood you. The herd charges.', res: { hull: -9 }, att: [['loomers', -30]] },
          _: { text: 'Your call comes out wrong. The adults bristle.', res: { hull: -2 }, go: 's' } } },
        { st: 'comms', t: 'Listen to their calls', dc: 11, tags: ['xeno'], ok: { text: 'You start to hear words in the notes.', learnSome: 3, go: 's' }, no: { text: 'Beautiful, and meaningless to you.', go: 's' } },
        { st: 'tactical', t: 'Take the calf for its oil', dc: 10, tags: ['fire'], ok: { text: 'It is worth a fortune at any rig. The herd\'s calls follow you for a long time.', res: { scrip: 380 }, att: [['loomers', -70], ['cult', -20], ['settlement', -10]], deed: ['loomers', 'killed_calf'], stress: 2 }, no: { text: 'The adults turn on you.', res: { hull: -8 }, injure: 1, att: [['loomers', -40]] } },
      ] } } },
  { id: 'loomer_guide', echo: 1, title: 'A long call', scene: 'loomer', stages: {
    s: { text: 'The herd you helped falls in alongside, calling low. They know every current in this haze.', opts: [
      { st: 'helm', t: 'Follow them', ok: { text: 'They lead you through currents you never knew. Every system in the sector shows on your chart, and the drift fills your tanks.', reveal: 30, res: { fuel: 2 }, calm: 2 } },
    ] } } },
  { id: 'loomer_stampede', where: ['event', 'cloud'], need: { below: ['loomers', -30] }, title: 'They remember', scene: 'loomer', stages: {
    s: { text: 'Long low calls from every side. The herd has your scent, and it is not forgiving.', opts: [
      { st: 'helm', t: 'Outrun the herd', dc: 14, tags: ['fly'], ok: { text: 'You break free into thinner haze.', res: { fuel: -1 } }, no: { text: 'They ram you broadside. Again. And again.', res: { hull: -10 } } },
      { st: 'engineer', t: 'Kill the engines and play dead', dc: 13, tags: ['rig'], ok: { text: 'They pass over you like a slow storm.' }, no: { text: 'They aren\'t fooled.', res: { hull: -8 } } },
    ] } } },
  { id: 'mote_nursery', where: ['cloud'], minDepth: 1, title: 'A nursery', scene: 'motes', stages: {
    s: { text: 'A pocket of the cloud glitters with new motes, thousands of them, too small to sing yet. The older swarm at the edge pulses glyphs at you. A question.', tags: ['xeno'], scan: 'Young motes are rich in living cage. Harvesting them would pay. It would also be noticed.',
      glyph: { lang: 'motes', say: MOTE_SAY },
      opts: [
        { st: 'comms', t: 'Answer the question', req: { reply: 1 }, says: {
          peace: { text: 'The swarm lets you drift through the nursery. Motes cling to your hull and cool it for days.', chill: 25, att: [['motes', 25], ['cult', 10]], deed: ['motes', 'not_food'], xp: 2 },
          home: { text: 'The swarm parts to let you go.', att: [['motes', 5]] },
          harm: { text: 'The swarm takes you at your word.', compHit: 1, res: { hull: -6 }, att: [['motes', -30]] },
          _: { text: 'The swarm doesn\'t understand. It thickens around you.', compHit: 1, go: 's' } } },
        { st: 'comms', t: 'Study the swarm\'s pulses', dc: 12, tags: ['xeno'], ok: { text: 'Patterns resolve into words.', learnSome: 3, go: 's' }, no: { go: 's', text: 'It keeps asking.' } },
        { st: 'engineer', t: 'Harvest the young', dc: 11, tags: ['rig'], req: { space: 2 }, ok: { text: 'You fill two canisters with living cage. The swarm goes silent.', cargo: [['refined', 2, 80]], att: [['motes', -60], ['cult', -30]], deed: ['motes', 'killed_choir'], stress: 1 }, no: { text: 'The swarm drives you off.', compHit: 1, res: { hull: -5 } } },
      ] } } },
  { id: 'tithe', where: ['event'], title: 'The tithe boat', scene: 'beacon', ships: ['raider'], stages: {
    s: { text: 'A skiff painted with eyes heaves to. "The {cult} asks a tithe of all who pass the singing cold. Sixty scrip, and the Choir keeps you."',
      opts: [
        { st: 'commander', t: 'Pay the tithe', cost: { scrip: 60 }, ok: { text: 'They sing a verse over your hull number.', att: [['cult', 12]], resolve: 1 } },
        { st: 'comms', t: 'Politely decline', dc: 11, tags: ['talk'], ok: { text: '"The cold will remember you, regardless." They leave.' }, no: { text: 'They pray at you for an hour on every band.', stress: 1, att: [['cult', -5]] } },
        { st: 'tactical', t: 'Warning shot', ok: { text: 'They scatter, still singing.', att: [['cult', -20]], deed: ['cult', 'shot_pilgrims'] } },
      ] } } },
  { id: 'pirate_radio', where: ['event', 'hostile'], title: 'Dusty Kay\'s', scene: 'radio', stages: {
    s: { text: 'An outlaw relay hidden in a rock, broadcasting music and gossip to every hab in the sector. "This is Dusty Kay! Hauler, you got a story for the folks at home?"',
      opts: [
        { st: 'comms', t: 'Tell them your story', dc: 10, tags: ['talk'], ok: { text: 'You\'re on every speaker in the sector by supper.', att: [['settlement', 10], ['raiders', 5]], flag: 'on_radio', deed: ['settlement', 'on_radio'], calm: 2 }, no: { text: 'You stammer through it. Dusty plays it anyway, for laughs.', calm: 1 } },
        { st: 'commander', t: 'Sell them picket schedules', ok: { text: 'Dusty pays cash. Raiders will be listening tonight.', res: { scrip: 130 }, att: [['military', -15], ['raiders', 15]], deed: ['military', 'sold_schedules'] } },
        { st: 'tactical', t: 'Shut the relay down', ok: { text: 'The music stops across the sector. Somewhere, a military attache smiles.', att: [['military', 20], ['raiders', -20], ['settlement', -10]], deed: ['settlement', 'silenced_radio'] } },
      ] } } },
  { id: 'deserters', where: ['event'], minDepth: 1, title: 'Deserters', scene: 'pod', stages: {
    s: { text: 'A stolen military launch, three people aboard in torn uniforms. "Please. They\'ll hang us at the picket. We can work."',
      opts: [
        { st: 'commander', t: 'Take one aboard as crew, drop the others', ok: { text: 'One stays. Two vanish into the next dock crowd.', recruit: 1, att: [['military', -15]], deed: ['military', 'hid_deserters'] } },
        { st: 'comms', t: 'Call the picket', ok: { text: 'The picket pays the reward. Nobody aboard says anything for a while.', res: { scrip: 200 }, stress: 1, att: [['military', 15], ['settlement', -5]], deed: ['military', 'turned_in'] } },
        { st: 'commander', t: 'Give them supplies and a heading', cost: { supplies: 2 }, ok: { text: 'They salute you, badly, and burn for the settlements.', att: [['settlement', 8]], deed: ['military', 'hid_deserters'], resolve: 1 } },
      ] } } },
  { id: 'assay_fraud', where: ['rig', 'port'], dock: 1, need: { cargo: 1 }, title: 'A friendly stamp', scene: 'rig', stages: {
    s: { text: 'A guild assayer sidles up at the lock. "Crude like yours, a little paperwork, and it sells as refined. Sixty scrip for my stamp. Everyone does it."',
      opts: [
        { st: 'commander', t: 'Pay for the stamp', cost: { scrip: 60 }, ok: { text: 'Your crude now sells as refined. The stamp is still wet.', upgrade: 1, flag: 'stamped', echo: ['assay_caught', 3] } },
        { st: 'comms', t: 'Report them to the guild', dc: 11, tags: ['talk'], ok: { text: 'The guild hauls them off and thanks you with a fee.', res: { scrip: 80 }, att: [['guild', 15]], deed: ['guild', 'reported_fraud'] }, no: { text: 'The guild doesn\'t believe you. The assayer does, and remembers.', att: [['guild', -5]] } },
        { st: 'commander', t: 'Wave them off', ok: {} },
      ] } } },
  { id: 'assay_caught', echo: 1, title: 'Guild inspectors', scene: 'military', ships: ['lancer'], stages: {
    s: { text: '"{guild} inspection. We have reason to believe you carry a forged assay stamp."',
      opts: [
        { st: 'commander', t: 'Pay the fine (150)', cost: { scrip: 150 }, ok: { text: 'They take the fine and a long look at your face.', att: [['guild', -5]] } },
        { st: 'comms', t: 'Talk your way through', dc: 14, tags: ['talk'], ok: { text: '"Our mistake." They don\'t believe it either.', xp: 2 }, no: { text: 'They confiscate a canister and fine you anyway.', loseCargo: 1, res: { scrip: -80 }, att: [['guild', -15]], deed: ['guild', 'forged_stamp'] } },
        { st: 'helm', t: 'Run', dc: 13, tags: ['fly'], ok: { text: 'Gone. The guild adds you to a list.', att: [['guild', -20]], deed: ['guild', 'forged_stamp'], res: { fuel: -1 } }, no: { combat: { ships: ['lancer'], f: 'guild' } } },
      ] } } },
  { id: 'frozen_rider', where: ['event', 'cloud'], title: 'A rider in the cold', scene: 'derelict', stages: {
    s: { text: 'A body in a raider\'s suit tumbles past, frozen mid-gesture. Someone scratched a map onto the visor before the air ran out.', tags: ['eerie'],
      opts: [
        { st: 'engineer', t: 'Recover the body', dc: 10, tags: ['rig', 'eerie'], ok: { text: 'The map points to a cache two systems on.', flag: 'rider_map', echo: ['rider_cache', 2] }, no: { text: 'The suit cracks open as you grab it. Nobody sleeps tonight.', stress: 2 } },
        { st: 'comms', t: 'Broadcast the death on the gang\'s band', ok: { text: '"We\'ll come get him. Thanks, hauler." Something like respect.', att: [['raiders', 10]], deed: ['raiders', 'honored_dead'] } },
        { st: 'commander', t: 'Let them drift', ok: {} },
      ] } } },
  { id: 'rider_cache', echo: 1, title: 'The rider\'s cache', scene: 'derelict', ships: ['raider'], stages: {
    s: { text: 'The cache is real: a hollowed rock full of loot. A single skiff sits beside it. "That\'s Dell\'s stash. Dell\'s dead, I hear. Your call, hauler."',
      opts: [
        { st: 'commander', t: 'Take it all', ok: { text: 'You load up. The skiff watches.', res: { scrip: 240, parts: 2 }, att: [['raiders', -10]] } },
        { st: 'comms', t: 'Split it with Dell\'s crew', ok: { text: '"Fair." They raise a toast on open channel.', res: { scrip: 120 }, att: [['raiders', 15]], deed: ['raiders', 'honored_dead'] } },
        { st: 'tactical', t: 'Take the skiff too', ok: { combat: { ships: ['raider'], f: 'raiders' }, res: { scrip: 240 }, att: [['raiders', -20]] } },
      ] } } },
  { id: 'hull_breach', where: ['event', 'hostile', 'cloud'], title: 'Sandblasted', scene: 'squall', stages: {
    s: { text: 'A micrometeor stream sweeps the lane. Something pings the cargo bay, then something bigger. The hold alarm starts.', scan: 'The stream has a gap, sweeping to starboard every half minute.',
      clock: { each: { text: 'The breach widens. Cold air screams out of the hold.', cargoShock: 10 }, max: 3, final: { text: 'You seal it at last, short a canister.', loseCargo: 1 } },
      opts: [
        { st: 'engineer', t: 'Suit up and seal the breach', cost: { parts: 1 }, dc: 12, tags: ['rig'], ok: { text: 'Welded shut. The hold warms back up to cold.', xp: 1 }, no: { text: 'The patch blows out. Try again.', go: 's' } },
        { st: 'helm', t: 'Turn the armored side into the stream', dc: 12, tags: ['fly'], ok: { text: 'The stream rattles harmlessly off the bow plates.' }, no: { text: 'Wrong side. The bow plates were the thin ones.', res: { hull: -3 }, go: 's' } },
        { st: 'helm', t: 'Slip into the gap', req: { scan: 1 }, ok: { text: 'You ride the gap out of the stream.' } },
      ] } } },
  { id: 'medic_ship', where: ['event', 'port', 'hab'], dock: 1, need: { injured: 1 }, title: 'Sister Mercy', scene: 'barge', stages: {
    s: { text: 'A white hospital tug with a red lamp. "Sister Mercy, travelling doctor. I hear you have wounded. I take scrip, food or a good story."',
      opts: [
        { st: 'commander', t: 'Pay the doctor (80)', cost: { scrip: 80 }, ok: { text: 'Stitched, splinted, scolded. Everyone walks out.', heal: 1 } },
        { st: 'commander', t: 'Pay in supplies (3)', cost: { supplies: 3 }, ok: { text: 'She takes the food for the habs and treats everyone.', heal: 1, att: [['settlement', 5]] } },
        { st: 'comms', t: 'Pay her in stories', dc: 13, tags: ['talk'], ok: { text: 'She laughs until she cries, and treats everyone for free.', heal: 1, calm: 2 }, no: { text: 'She\'s heard better. She treats one patient anyway, out of pity.', calm: 1 } },
      ] } } },
  { id: 'stowaway', where: ['event'], once: 1, title: 'Stowaway', scene: 'calm', stages: {
    s: { text: 'The Engineer drags a skinny Orrin kid out of the air vents by the collar. "Found it eating our biscuits. Says it can fix anything."',
      opts: [
        { st: 'commander', t: 'Sign them on', ok: { text: 'They grin with all of their very small teeth.', recruit: 1 } },
        { st: 'commander', t: 'Drop them at the next hab', ok: { text: 'They leave a fixed coffee maker and a thank-you note.', att: [['settlement', 8]], res: { parts: 1 } } },
        { st: 'engineer', t: 'Put them to work for passage', dc: 10, tags: ['rig'], ok: { text: 'They really can fix anything. Almost.', res: { parts: 2, hull: 3 } }, no: { text: 'They fixed the toilet into a hazard.', stress: 1 } },
      ] } } },
  { id: 'beacon_war', where: ['cloud', 'event'], title: 'Two flags, one cloud', scene: 'beacon', stages: {
    s: { text: 'Two claim beacons blink in the same rich cloud. One belongs to {settlement}, one to {company}. Both hail you at once, asking for a witness.', scan: 'One beacon\'s solar cells are scorched from months out here. The other\'s are fresh from the factory.',
      opts: [
        { st: 'science', t: 'Survey the beacons and tell the truth', dc: 11, tags: ['scan'], req: { scan: 1 }, ok: { text: 'The settlers were here first. The company man grumbles. Both thank you for the honesty, and the settlers let you mine a corner.', att: [['settlement', 15], ['company', 5]], deed: ['settlement', 'honest_witness'], mine: 1 }, no: { text: 'Your readings are muddled. Both sides accuse you of lying.', att: [['settlement', -5], ['company', -5]] } },
        { st: 'comms', t: 'Back {settlement}', ok: { text: 'The settlers cheer. The company files a complaint.', att: [['settlement', 15], ['company', -10]] } },
        { st: 'comms', t: 'Back {company}', ok: { text: 'The company pays your witness fee. The settlers go quiet.', res: { scrip: 120 }, att: [['company', 15], ['settlement', -15]], deed: ['settlement', 'sold_witness'] } },
      ] } } },
  { id: 'prospector_will', where: ['event', 'cloud'], once: 1, title: 'An old prospector', scene: 'pod', stages: {
    s: { text: 'A one-man mining pod, air almost gone. The old man inside won\'t make the next post and knows it. "Sit with me a while? I\'ll make it worth it."',
      opts: [
        { st: 'commander', t: 'Sit with him', cost: { supplies: 1 }, ok: { text: 'He talks about his wife, his first strike, the cold. Before the end he gives you coordinates. "Richest pocket I ever found. Never told a soul."', flag: 'pocket', echo: ['motherlode', 3], calm: 1 } },
        { st: 'engineer', t: 'Try to fix his air', dc: 15, tags: ['rig'], ok: { text: 'He lives. He weeps. He gives you coordinates anyway.', flag: 'pocket', echo: ['motherlode', 3], recruit: 1, xp: 3 }, no: { text: 'Too far gone. He dies thanking you, and the coordinates go with him.', stress: 1 } },
        { st: 'commander', t: 'Take his cargo when he\'s gone', ok: { text: 'One canister of crude, stable. Nobody talks at supper.', cargo: [['crude', 1, 80]], stress: 1 } },
      ] } } },
  { id: 'motherlode', echo: 1, title: 'The old man\'s pocket', scene: 'cloud', stages: {
    s: { text: 'The coordinates hold true. The haze here is thick, cold and glittering. The old man was right.',
      opts: [
        { st: 'engineer', t: 'Run out the coil', ok: { text: 'It\'s the richest haze you have ever seen.', mine: 1, rich: 2 } },
        { st: 'comms', t: 'Sell the coordinates to {company}', ok: { text: 'They pay handsomely. You wonder what he would have wanted.', res: { scrip: 320 }, att: [['company', 10]] } },
      ] } } },
  { id: 'convoy_ask', where: ['event', 'hostile'], title: 'A convoy asks', scene: 'convoy', ships: ['tug'], stages: {
    s: { text: 'A {company} tug dragging eight canisters hails you. "Raiders on our tail. Ride with us to the next system, half now, half on arrival."',
      opts: [
        { st: 'commander', t: 'Ride with them', ok: { text: 'Half the fee lands in your account. The raiders show up an hour later.', res: { scrip: 120 }, go: 'raid' } },
        { st: 'commander', t: 'Wish them luck', ok: { text: 'They go on alone.', att: [['company', -3]] } },
      ] },
    raid: { text: 'Two skiffs fall in behind the tug. "Cut the canisters loose, tug. You too, escort."',
      opts: [
        { st: 'tactical', t: 'Defend the tug', ok: { text: 'You swing around between them.', combat: { ships: ['raider', 'raider'], f: 'raiders' }, att: [['company', 15]], deed: ['company', 'defended_convoy'] } },
        { st: 'comms', t: 'Bluff a warship on the way', dc: 13, tags: ['talk'], ok: { text: 'They check their scopes and peel off. The tug pays the rest with a bonus.', res: { scrip: 160 }, att: [['company', 15]], deed: ['company', 'defended_convoy'], xp: 2 }, no: { text: 'They don\'t buy it.', combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
        { st: 'helm', t: 'Cut loose and run', ok: { text: 'You leave the tug to them. The company will hear.', att: [['company', -25]], deed: ['company', 'abandoned_convoy'] } },
      ] } } },
  { id: 'raid_offer', where: ['hostile'], need: { att: ['raiders', -10] }, title: 'An offer from the riders', scene: 'raiders', ships: ['raider', 'raider'], stages: {
    s: { text: '"Hauler. A {company} convoy comes through here at noon, lightly guarded. Ride with us and a third of the take is yours."',
      opts: [
        { st: 'tactical', t: 'Ride with the gang', ok: { text: 'The convoy\'s guns come up.', combat: { ships: ['tug'], f: 'company' }, res: { scrip: 150 }, att: [['raiders', 20], ['company', -30]], deed: ['company', 'raided_convoy'] } },
        { st: 'comms', t: 'Warn the convoy on a tight band', dc: 11, tags: ['talk'], ok: { text: 'The convoy diverts. The company sends thanks and scrip. The gang sends something else.', res: { scrip: 100 }, att: [['company', 20], ['raiders', -20]], deed: ['raiders', 'warned_convoy'] }, no: { text: 'The gang hears your warning.', combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
        { st: 'commander', t: 'Not our fight', ok: { text: '"Your loss."' } },
      ] } } },
  { id: 'rig_fire', where: ['rig'], dock: 1, title: 'Fire on the rig', scene: 'rig', stages: {
    s: { text: 'A refinery module is burning on {local}\'s rig, and the docking arms are locked. "All ships, we need help or we lose the module!"', scan: 'The fire is feeding on a ruptured coolant line. Starve the line and it dies.',
      opts: [
        { st: 'engineer', t: 'Bleed off their coolant line', dc: 13, tags: ['rig'], req: { scan: 1 }, ok: { text: 'The fire chokes and dies. The rig\'s crew cheer you into dock.', res: { scrip: 180 }, att: [['local', 20]], deed: ['local', 'saved_rig'], port: 1, xp: 2 }, no: { text: 'The line bursts the wrong way. Flames lick your bow.', res: { hull: -4 } } },
        { st: 'helm', t: 'Tow the burning module clear', dc: 14, tags: ['fly'], ok: { text: 'You drag the module off and cut it loose to burn out alone.', res: { scrip: 150 }, att: [['local', 25]], deed: ['local', 'saved_rig'], port: 1, xp: 2 }, no: { text: 'The tow parts and the module swings into you.', res: { hull: -6 }, port: 1 } },
        { st: 'commander', t: 'Wait for the arms to unlock', ok: { text: 'Their own crew gets it out after an hour. They noticed who helped.', att: [['local', -5]], port: 1 } },
      ] } } },
  { id: 'envoy_pouch', where: ['event', 'port'], dock: 1, minDepth: 1, title: 'A sealed pouch', scene: 'military', ships: ['frigate'], stages: {
    s: { text: 'A {military} envoy in a pressed coat. "Carry this pouch to any of our pickets further in. One hundred now. Don\'t open it."',
      opts: [
        { st: 'commander', t: 'Take the pouch', ok: { text: 'It is heavier than paper should be.', res: { scrip: 100 }, flag: 'pouch', att: [['military', 8]], echo: ['pouch_offer', 2] } },
        { st: 'commander', t: 'Decline', ok: {} },
      ] } } },
  { id: 'pouch_offer', echo: 1, title: 'A look inside', scene: 'calm', stages: {
    s: { text: 'A {company} agent hails on a private band. "That pouch you carry. Three hundred scrip for an hour with it. Nobody will know."',
      opts: [
        { st: 'commander', t: 'Sell them the hour', ok: { text: 'They give it back an hour later, resealed. Mostly.', res: { scrip: 300 }, att: [['company', 10], ['military', -25]], deed: ['military', 'sold_pouch'] } },
        { st: 'science', t: 'Read it yourselves, then reseal', dc: 14, tags: ['scan'], ok: { text: 'Picket positions and a plan for the settlements. You know something now. You sell the copy anyway.', res: { scrip: 300 }, flag: 'read_pouch', xp: 2 }, no: { text: 'The seal tears. That will be noticed.', att: [['military', -25]], deed: ['military', 'sold_pouch'] } },
        { st: 'comms', t: 'Refuse and report the offer', ok: { text: 'The military notes your loyalty, and pays for it.', res: { scrip: 80 }, att: [['military', 15], ['company', -10]] } },
      ] } } },
  { id: 'heat_ghosts', where: ['cloud', 'hostile'], minDepth: 1, title: 'Heat ghosts', scene: 'ruin', stages: {
    s: { text: 'Four ship-shaped heat signatures in the haze. Three are pockets of trapped heat that fool every scope. One is a raider, waiting.', scan: 'Bench readings incoming. A real drive leaks EM and carries mass.', deduce: { it: 'The raider', items: ['Contact 1', 'Contact 2', 'Contact 3', 'Contact 4'] },
      opts: [
        { st: 'science', t: 'Give Tactical the real contact', deduce: 1, ok: { text: 'Tactical fires first into the right patch of haze.', combat: { ships: ['raider'], f: 'raiders', first: 1, solo: 1 } }, no: { text: 'You light up a heat pocket. The real raider lights you up.', res: { hull: -3 }, combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
        { st: 'helm', t: 'Ease out of the cloud', dc: 13, tags: ['fly'], ok: { text: 'You slip away from all four.' }, no: { combat: { ships: ['raider', 'raider'], f: 'raiders' }, text: 'You brush a pocket and the raider hears it.' } },
      ] } } },
  { id: 'tug_tow', where: ['event'], title: 'Dead in the water', scene: 'convoy', ships: ['tug'], stages: {
    s: { text: 'A {company} tug, drive dark, running lights on battery. "We can pay for a tow. Or a mechanic, if you\'ve got one."',
      opts: [
        { st: 'engineer', t: 'Fix their drive', cost: { parts: 1 }, dc: 12, tags: ['rig'], ok: { text: 'The drive coughs and lights. They pay and pass your name around.', res: { scrip: 140 }, att: [['company', 15]], deed: ['company', 'helped_tug'], xp: 2 }, no: { text: 'You make it worse. They wait for someone else.', att: [['company', -3]] } },
        { st: 'helm', t: 'Tow them to the next system', cost: { fuel: 1 }, ok: { text: 'A slow day\'s work. They pay well.', res: { scrip: 170 }, att: [['company', 10]], deed: ['company', 'helped_tug'] } },
        { st: 'commander', t: 'Keep flying', ok: {} },
      ] } } },
  { id: 'crew_past', where: ['event'], title: 'An old voice', scene: 'calm', stages: {
    s: { text: 'A hail for {crew}, by name, on a private band. "It\'s me. I found the money. Come get your share before they find me."',
      opts: [
        { st: 'commander', t: 'Let {crew} take the call', ok: { text: '{crew} talks quietly for a long time.', go: 'call' } },
        { st: 'comms', t: 'Block the band', ok: { text: '{crew} says nothing about it. Not a word.', stress: 1 } },
      ] },
    call: { text: '{crew} comes back to the bridge. "Old partner. We robbed a company payroll ship together, a long time ago. They\'re being hunted. Half is mine if we go get it."',
      opts: [
        { st: 'commander', t: 'Go get the money', dc: 12, tags: ['talk'], ok: { text: 'A quick meet in a quiet rock. {crew} comes back with a bag of scrip and a lighter step.', res: { scrip: 260 }, calm: 2, att: [['company', -10]] }, no: { text: 'Company hunters were waiting. {crew} gets out with a wound and no money.', injureCrew: 1, att: [['company', -10]] } },
        { st: 'commander', t: 'Tell {crew} to let it lie', ok: { text: '{crew} nods. Maybe it\'s a relief.', resolve: 1 } },
      ] } } },
  { id: 'quarantine', where: ['hab', 'event'], dock: 1, title: 'Quarantine flag', scene: 'hab', stages: {
    s: { text: 'A yellow flag on the hab\'s beacon. "{settlement}. Fever in the lower rings. Twenty sick. We can\'t find what\'s carrying it."', scan: 'Samples from four of the hab\'s systems. The carrier will be alive, and it rides on the cage dust.', deduce: { it: 'The carrier', items: ['The water', 'The air scrubbers', 'The food stores', 'The cage dust'] },
      opts: [
        { st: 'science', t: 'Name the carrier', deduce: 1, ok: { text: 'They purge it and the fever breaks in two days. The whole hab turns out at the lock to see you off.', att: [['settlement', 30]], deed: ['settlement', 'cured_fever'], resolve: 1, xp: 3, port: 1 }, no: { text: 'Wrong guess. The fever spreads, and one of your crew catches it.', injure: 1, att: [['settlement', -5]] } },
        { st: 'commander', t: 'Leave supplies at the lock (2)', cost: { supplies: 2 }, ok: { text: 'They thank you from behind glass.', att: [['settlement', 12]], deed: ['settlement', 'fed_hab'] } },
        { st: 'commander', t: 'Keep your distance', ok: { text: 'The flag blinks behind you.' } },
      ] } } },
  { id: 'false_beacon', where: ['event', 'hostile'], title: 'A post where none should be', scene: 'port', stages: {
    s: { text: 'A trading post beacon lights up the scope: "{local} post, all welcome." Your chart says there is nothing here.', signal: { f: 0.58, b: 1 },
      opts: [
        { st: 'comms', t: 'Check its ident against the charts', req: { lock: 1 }, dc: 10, tags: ['talk'], ok: { text: 'The ident belongs to a post that burned two years ago. Wreckers.', go: 'wreck', xp: 1 }, no: { text: 'The ident looks clean enough.' } },
        { st: 'helm', t: 'Dock', ok: { text: 'The "post" is three skiffs and a painted tarp.', combat: { ships: ['raider', 'raider'], f: 'raiders' } } },
        { st: 'commander', t: 'Steer clear', ok: {} },
      ] },
    wreck: { text: 'Three skiffs hide behind a painted tarp, waiting for a hauler to dock.', opts: [
      { st: 'comms', t: 'Rebroadcast the warning on every band', ok: { text: 'Every hauler in the sector will know. The skiffs scatter.', att: [['settlement', 10], ['company', 10], ['raiders', -10]], deed: ['raiders', 'exposed_wreckers'] } },
      { st: 'tactical', t: 'Hit them first', ok: { combat: { ships: ['raider', 'raider'], f: 'raiders', first: 1 } } },
    ] } } },
  { id: 'gunrunners', where: ['event', 'hostile'], need: { scrip: 250 }, title: 'Hot iron', scene: 'raiders', ships: ['raider'], stages: {
    s: { text: '"Hauler! Military surplus, barely used. Rimfire broadside, two hundred scrip. Don\'t ask where it\'s from."',
      opts: [
        { st: 'commander', t: 'Buy it (200)', cost: { scrip: 200 }, ok: { text: 'They bolt it to your hull in twenty minutes flat.', weapon: 'broadside', flag: 'hot_gun', echo: ['hot_gun', 3] } },
        { st: 'comms', t: 'Haggle', dc: 14, tags: ['talk'], ok: { text: 'A hundred and forty, and they throw in parts.', res: { scrip: -140, parts: 1 }, weapon: 'broadside', flag: 'hot_gun', echo: ['hot_gun', 3] }, no: { text: '"Two-fifty now. Take it or leave it." You leave it.' } },
        { st: 'commander', t: 'No thanks', ok: {} },
      ] } } },
  { id: 'hot_gun', echo: 1, title: 'Stolen property', scene: 'military', ships: ['frigate'], stages: {
    s: { text: '"{military} to {ship}. That broadside on your hull was stolen from our depot. Surrender it."',
      opts: [
        { st: 'commander', t: 'Hand it over', ok: { text: 'They cut it off your hull with professional care.', loseWeapon: 'broadside', att: [['military', 5]] } },
        { st: 'comms', t: 'Claim you bought it clean', dc: 14, tags: ['talk'], ok: { text: '"...Keep it. Find the sellers for us."', att: [['military', -5]], xp: 2 }, no: { text: 'They don\'t believe you.', combat: { ships: ['frigate'], f: 'military' } } },
        { st: 'tactical', t: 'Try it out on them', ok: { combat: { ships: ['frigate'], f: 'military' }, att: [['military', -25]] } },
      ] } } },
  { id: 'cage_storm', where: ['cloud'], title: 'Cage storm', scene: 'squall', stages: {
    s: { text: 'A storm of frost-cage dust sweeps through the cloud, glittering and cold. It sandblasts the hull. It also leaves rich haze in its wake.', scan: 'The gusts come in waves. Between them the dust settles thick enough to mine.',
      clock: { each: { text: 'Dust grinds at the hull.', res: { hull: -2 } }, max: 3, final: { text: 'The storm blows through. The haze it leaves is already thinning.' } },
      opts: [
        { st: 'science', t: 'Time the gusts and mine between them', dc: 12, tags: ['scan'], req: { scan: 1 }, ok: { text: 'You run the coil out in the lull.', mine: 1, rich: 1.6, xp: 1 }, no: { text: 'A gust catches you with the coil out.', res: { hull: -3 }, go: 's' } },
        { st: 'engineer', t: 'Radiators out and mine through it', dc: 13, tags: ['rig'], ok: { text: 'Ugly but rich.', mine: 1, rich: 1.4, res: { hull: -2 } }, no: { text: 'A radiator vane cracks.', res: { hull: -4 }, go: 's' } },
        { st: 'helm', t: 'Get out of the storm', ok: { text: 'You run for clear haze.' } },
      ] } } },
  { id: 'crew_grumble', where: ['event'], need: { stress: 4 }, title: 'Grumbling', scene: 'calm', stages: {
    s: { text: 'Voices in the galley go quiet when the Commander walks in. Somebody has been counting rations and doing sums about the odds.',
      opts: [
        { st: 'commander', t: 'Give them a straight talk', dc: 12, tags: ['talk'], ok: { text: 'No speeches, just the truth and a plan. The galley gets loud again.', calm: 4, resolve: 1 }, no: { text: 'It comes out wrong. Somebody slams a door.', stress: 1 } },
        { st: 'commander', t: 'Break out the good rations', cost: { supplies: 2 }, ok: { text: 'Real coffee and canned peaches. Morale is a cheap fix.', calm: 3 } },
        { st: 'comms', t: 'Put music on the ship\'s speakers', ok: { text: 'Somebody starts singing along. Then everyone does.', calm: 2 } },
      ] } } },

  // ---------------- the frontier remembers: reactions to standing and deeds ----------------
  { id: 'company_offer', where: ['event', 'port'], dock: 1, need: { att: ['company', 40] }, once: 1, title: 'A preferred vendor', scene: 'convoy', ships: ['tug'], stages: {
    s: { text: '"{company} to {ship}. Our records show you as reliable. We\'d like to make you a preferred vendor. Plating, at cost."',
      opts: [
        { st: 'commander', t: 'Accept the plating', ok: { text: 'Riveted plating, fitted free. A company logo, too, small.', module: 'plating', att: [['company', 5], ['settlement', -5]] } },
        { st: 'comms', t: 'Ask for a contact instead', ok: { text: 'A name and a private band.', vouch: 'company' } },
      ] } } },
  { id: 'baron_gun', where: ['event', 'hostile'], need: { below: ['baron', -40] }, title: 'The Baron\'s gun', scene: 'baron', ships: ['yacht', 'raider'], stages: {
    s: { text: 'A gilded yacht and a hired skiff box you in. "{baron} sends a gun. He also sends a price: two hundred and fifty scrip to call it off."',
      opts: [
        { st: 'commander', t: 'Pay (250)', cost: { scrip: 250 }, ok: { text: 'They take it and leave. Your grudge stays.', att: [['baron', 15]] } },
        { st: 'tactical', t: 'Fight', ok: { combat: { ships: ['yacht', 'raider'], f: 'baron' } } },
        { st: 'comms', t: 'Offer to carry the Baron\'s cargo for free', dc: 13, tags: ['talk'], ok: { text: '"The Baron likes a bargain." The grudge cools.', att: [['baron', 25]], xp: 1 }, no: { combat: { ships: ['yacht', 'raider'], f: 'baron' }, text: '"The Baron likes blood more."' } },
      ] } } },
  { id: 'marque', where: ['event'], need: { att: ['military', 40] }, once: 1, title: 'A letter of marque', scene: 'military', ships: ['frigate'], stages: {
    s: { text: '"{military} commends your conduct. We can offer a letter of marque: you hunt raiders, we pay, and our pickets wave you through."',
      opts: [
        { st: 'commander', t: 'Sign it', ok: { text: 'Official. The raiders will hear about it, too.', res: { scrip: 200 }, flag: 'marque', att: [['raiders', -25], ['military', 10]], deed: ['raiders', 'took_marque'], vouch: 'military' } },
        { st: 'commander', t: 'Stay independent', ok: { text: '"As you wish."', resolve: 1 } },
      ] } } },
  { id: 'hab_gift', where: ['event', 'hab'], dock: 1, need: { att: ['settlement', 40] }, title: 'A barge of thanks', scene: 'hab', stages: {
    s: { text: 'A settler barge flashes your hull number. "From {settlement}. Folks wanted you to have this."',
      opts: [{ st: 'commander', t: 'Accept with thanks', ok: { text: 'Fuel, food, a quilt and a pie. Everyone eats well tonight.', res: { supplies: 4, fuel: 2 }, calm: 2 } }] } } },
  { id: 'rider_salute', where: ['hostile'], need: { att: ['raiders', 20] }, title: 'Riders\' salute', scene: 'raiders', ships: ['raider', 'raider'], stages: {
    s: { text: 'Two skiffs come alongside and flash their lights twice. "Thought that was you. Riding through? Need anything?"',
      opts: [
        { st: 'comms', t: 'Trade for fuel', cost: { scrip: 40 }, ok: { text: 'Two cells of fuel, no questions.', res: { fuel: 2 } } },
        { st: 'comms', t: 'Ask what\'s ahead', ok: { text: 'They mark the pickets and the soft targets on your chart.', reveal: 6 } },
        { st: 'commander', t: 'Wave and ride on', ok: {} },
      ] } } },
  { id: 'pilgrims', where: ['event', 'port'], dock: 1, need: { att: ['cult', 30] }, title: 'Pilgrims', scene: 'barge', stages: {
    s: { text: 'A dozen pilgrims in grey robes, travelling deeper to hear the cold sing. "The Choir says you are kind. Would you carry us?"',
      opts: [
        { st: 'commander', t: 'Carry them a stretch', cost: { supplies: 1 }, ok: { text: 'They sing in the hold. They pay in scrip and in quiet.', res: { scrip: 140 }, calm: 2, att: [['cult', 10]] } },
        { st: 'commander', t: 'No room', ok: {} },
      ] } } },
  { id: 'motes_mend', where: ['event', 'cloud'], need: { att: ['motes', 40] }, title: 'Cold hands', scene: 'motes', stages: {
    s: { text: 'A swarm drifts out of the haze and settles on your hull, humming the phrase you taught their kin.',
      opts: [{ st: 'commander', t: 'Let them', ok: { text: 'They drink the heat from your hold and seal your hull\'s cracks with living cage.', chill: 30, res: { hull: 8 } } }] } } },
  { id: 'hollis', where: ['event', 'port'], dock: 1, need: { deed: 'saved_miners' }, once: 1, title: 'Hollis pays up', scene: 'miner', ships: ['miner'], stages: {
    s: { text: 'A mining skiff flashes its lights. "That you? It\'s Hollis! From the cloud! Got something for you."',
      opts: [{ st: 'commander', t: 'Say hello', ok: { text: 'Hollis sends over parts, scrip, and a chart of every safe cloud in the sector.', res: { parts: 3, scrip: 100 }, reveal: 5, calm: 1 } }] } } },
  { id: 'widow', where: ['event', 'port'], dock: 1, need: { deed: 'left_miners' }, once: 1, title: 'A widow\'s hail', scene: 'calm', stages: {
    s: { text: '"You\'re the ship that left them. In the cloud. My husband was on that skiff." The line stays open.',
      opts: [
        { st: 'comms', t: 'Apologize, and mean it', dc: 13, tags: ['talk'], ok: { text: 'A long silence. "...Thank you for saying it." The line closes.', calm: 2, resolve: 1 }, no: { text: '"Save it." The line closes.', stress: 2 } },
        { st: 'commander', t: 'Send what you can (100)', cost: { scrip: 100 }, ok: { text: 'She doesn\'t thank you. She doesn\'t send it back, either.', att: [['local', 10]], calm: 1 } },
        { st: 'commander', t: 'Close the line', ok: { stress: 2, text: 'The crew doesn\'t look at you for a day.' } },
      ] } } },
  { id: 'bluff_called', where: ['hostile'], need: { deed: 'bluffed' }, once: 1, title: 'They found out', scene: 'raiders', ships: ['raider', 'lancer'], stages: {
    s: { text: '"Running for the Wardens, were you? We asked around." The skiffs you bluffed are back, with a bigger friend.',
      opts: [
        { st: 'tactical', t: 'Fight', ok: { combat: { ships: ['raider', 'lancer'], f: 'raiders' } } },
        { st: 'commander', t: 'Pay for the insult (150)', cost: { scrip: 150 }, ok: { text: '"That\'s more like it."', att: [['raiders', 10]] } },
        { st: 'comms', t: 'Bluff again, bigger', dc: 16, tags: ['talk'], ok: { text: 'You claim the Wardens are your cousins. Somehow, it works. Again.', xp: 3, resolve: 1 }, no: { combat: { ships: ['raider', 'lancer'], f: 'raiders' }, text: '"Not twice."' } },
      ] } } },
  { id: 'mourners', where: ['event'], need: { deed: 'killed_choir' }, once: 1, title: 'Mourners', scene: 'beacon', ships: ['raider', 'raider'], stages: {
    s: { text: 'Robed figures block the lane with their skiffs, singing a slow hymn. "You burned a choir. The cold does not forget. Neither do we."',
      opts: [
        { st: 'commander', t: 'Pay for a requiem (150)', cost: { scrip: 150 }, ok: { text: 'They sing for an hour and part.', att: [['cult', 20]] } },
        { st: 'comms', t: 'Explain yourselves', dc: 14, tags: ['talk'], ok: { text: 'They don\'t forgive you. They let you pass.', att: [['cult', 5]] }, no: { text: 'They turn their guns on you.', combat: { ships: ['raider', 'raider'], f: 'cult' } } },
        { st: 'tactical', t: 'Push through', ok: { combat: { ships: ['raider', 'raider'], f: 'cult' }, att: [['cult', -20]] } },
      ] } } },
  { id: 'stargazing', where: ['event'], title: 'A clear patch', scene: 'calm', w: 0.6, stages: {
    s: { text: 'The haze opens into a rare clear pocket. Real stars, sharp and white, the way they look from home.',
      opts: [
        { st: 'commander', t: 'Kill the lights and look', ok: { text: 'Everyone crowds the window. Somebody names a constellation after the cook.', calm: 3, resolve: 1 } },
        { st: 'science', t: 'Take a navigation fix', dc: 10, tags: ['scan'], ok: { text: 'A clean fix. The chart sharpens.', reveal: 5 }, no: { text: 'Pretty, but no help.' } },
      ] } } },
];
