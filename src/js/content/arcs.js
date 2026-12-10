// Pass 2 encounters: the four new Stake arcs, contract-chain finales, and the arrival scenes of the new contract types.
const MOTE_SAY = [{ k: 'peace', w: ['we', 'give', 'peace'], t: 'We bring peace' }, { k: 'home', w: ['you', 'go', 'home'], t: 'You are going home' }, { k: 'harm', w: ['they', 'give', 'harm'], t: 'They bring harm' }];

export const ARCS = [
  // ---------------- Stake: the lost convoy ----------------
  { id: 'conv1', arc: 1, title: 'Wreckage', scene: 'derelict', stages: {
    s: { text: 'Burned tugs hang in the haze, a whole convoy\'s worth. Your ship\'s name is painted on the manifest of the last one. You were supposed to be with them.', signal: { f: 0.48, b: 3 }, scan: 'No raider scoring. The tugs were cut with a coil lance, company issue. A black box is still pinging.',
      opts: [
        { st: 'comms', t: 'Pull the black box audio', req: { lock: 1 }, dc: 11, tags: ['talk'], ok: { text: '"...that\'s a company lance, why is a company ship..." Then nothing. You keep the recording.', flag: 'convoy_box', xp: 2 }, no: { text: 'The box\'s battery dies mid-pull.' } },
        { st: 'engineer', t: 'Salvage what\'s left', dc: 11, tags: ['rig'], ok: { text: 'Parts, and a cargo tag stamped by {company}.', res: { parts: 3 }, flag: 'convoy_tag' }, no: { text: 'A tug breaks apart as you cut.', res: { hull: -3 } } },
        { st: 'commander', t: 'Say a few words and go', ok: { text: 'You read the names off the manifest. All thirty.', resolve: 1 } },
      ] } } },
  { id: 'conv2', arc: 1, title: 'A survivor', scene: 'pod', ships: ['lancer'], stages: {
    s: { text: 'A lifepod from the convoy, under guard: a {company} gunship sits beside it. "Salvage operation. Move along." There is someone alive in that pod.', scan: 'The pod\'s occupant is a convoy pilot. The gunship\'s lance is fresh-fired.',
      opts: [
        { st: 'comms', t: 'Demand they hand over the survivor', dc: 13, tags: ['talk'], ok: { text: 'They don\'t want witnesses to a fight either. The pilot is yours. She tells you who gave the order.', flag: 'convoy_witness', recruit: 1, xp: 2 }, no: { text: 'They open fire to keep it quiet.', combat: { ships: ['lancer'], f: 'company' }, flag: 'convoy_witness' } },
        { st: 'tactical', t: 'Take the pod by force', ok: { combat: { ships: ['lancer'], f: 'company' }, flag: 'convoy_witness', att: [['company', -20]] } },
        { st: 'commander', t: 'Move along', ok: { text: 'You move along. The pod doesn\'t.', stress: 2 } },
      ] } } },
  { id: 'conv3', arc: 1, climax: 1, title: 'The director\'s cruiser', scene: 'baron', ships: ['warden'], stages: {
    s: { text: 'The regional director\'s cruiser waits at the deep passage. "{ship}. You\'ve been asking questions about a convoy. I\'ll make it simple: five hundred scrip, and you never ask again."',
      opts: [
        { st: 'comms', t: 'Broadcast the proof on every band', req: { flag: 'convoy_box', why: 'needs the black box' }, dc: 12, tags: ['talk'], ok: { text: 'The black box and the pilot\'s testimony go out on every band. The cruiser turns and runs. ENDING: THE MANIFEST.', ending: 'convoy_truth', att: [['settlement', 25], ['company', -40]] }, no: { text: 'They jam you and open fire.', combat: { ships: ['warden'], f: 'company', boss: 1 } } },
        { st: 'tactical', t: 'Make them answer for it', ok: { combat: { ships: ['warden'], f: 'company', boss: 1 }, ending: 'convoy_gun' } },
        { st: 'commander', t: 'Take the payoff', ok: { text: 'Five hundred scrip. The convoy stays lost. ENDING: HUSH MONEY.', res: { scrip: 500 }, ending: 'convoy_paid', stress: 2 } },
      ] } } },
  // ---------------- Stake: the old survey ----------------
  { id: 'surv1', arc: 1, title: 'An assayer\'s eye', scene: 'rig', stages: {
    s: { text: 'An old assayer on a passing rig sees the survey chip in your nav slot and goes pale. "Where did you get a pre-rush survey? Is it real? Let me see." Four sections of the chip read differently. One holds the true seam.', scan: 'The chip\'s sections read on the bench. The true seam is dense, and its data is still alive.', deduce: { it: 'The true seam', items: ['Section 1', 'Section 2', 'Section 3', 'Section 4'] },
      opts: [
        { st: 'science', t: 'Authenticate the seam', deduce: 1, ok: { text: 'The seam is real. The motherlode lies at the deepest passage. The assayer offers to buy it. You say no.', flag: 'survey_real', xp: 2 }, no: { text: 'You flag a ghost reading. The assayer laughs and the chip\'s secret stays half-read.' } },
        { st: 'commander', t: 'Sell the chip (350)', ok: { text: 'He pays and runs. ENDING SKIPPED: you sold the map.', res: { scrip: 350 }, flag: 'survey_sold_early' } },
        { st: 'comms', t: 'Ask what he knows', dc: 12, tags: ['talk'], ok: { text: '"The surveyors who made those chips all died rich or died quiet. Mostly quiet."', flag: 'survey_warned' }, no: { text: 'He clams up.' } },
      ] } } },
  { id: 'surv2', arc: 1, title: 'Followed', scene: 'raiders', ships: ['yacht', 'raider'], stages: {
    s: { text: '{baron}\'s yacht has been shadowing you for three jumps. Now it hails. "The Baron knows what you carry. Name a price, or we take it."',
      opts: [
        { st: 'helm', t: 'Lose them in the haze', dc: 14, tags: ['fly'], ok: { text: 'Gone. They\'ll be waiting at the passage, though.', res: { fuel: -1 }, xp: 2 }, no: { combat: { ships: ['yacht', 'raider'], f: 'baron' }, text: 'They close in.' } },
        { st: 'comms', t: 'Plant a false copy on their band', dc: 13, tags: ['talk'], ok: { text: 'They take the fake and turn for the wrong cloud.', flag: 'survey_decoy', xp: 2 }, no: { text: 'They spot the forgery.', combat: { ships: ['yacht', 'raider'], f: 'baron' } } },
        { st: 'tactical', t: 'Fight', ok: { combat: { ships: ['yacht', 'raider'], f: 'baron' } } },
      ] } } },
  { id: 'surv3', arc: 1, climax: 1, title: 'The motherlode', scene: 'cloud', ships: ['warden'], stages: {
    s: { text: 'The deep passage opens into the richest haze anyone has ever seen. {baron}\'s cruiser sits in the middle of it. "File it for the house and you\'ll never want for anything."',
      opts: [
        { st: 'comms', t: 'File it publicly for everyone', dc: 12, tags: ['talk'], ok: { text: 'The claim goes out on every band, open to all. A hundred small ships are already burning for it. ENDING: OPEN GROUND.', ending: 'survey_public', att: [['settlement', 40], ['baron', -40]] }, no: { text: 'The cruiser jams the filing and opens fire.', combat: { ships: ['warden'], f: 'baron', boss: 1 } } },
        { st: 'commander', t: 'Sell to the Baron', ok: { text: 'Six refined canisters and a deed. ENDING: A BARON\'S FORTUNE.', ending: 'survey_sold', cargo: [['refined', 4, 95]], res: { scrip: 600 }, att: [['baron', 40], ['settlement', -20]] } },
        { st: 'engineer', t: 'Run out the coil under their guns', ok: { text: 'The cruiser powers up. Let it. ENDING: FIRST COIL IN.', ending: 'survey_mined', combat: { ships: ['warden'], f: 'baron', boss: 1 } } },
      ] } } },
  // ---------------- Stake: the quiet passenger ----------------
  { id: 'pil1', arc: 1, title: 'The passenger speaks', scene: 'calm', stages: {
    s: { text: 'Your paying passenger, a preacher who hasn\'t said a word since the edge of the Reach, comes to the bridge and draws glyphs on the Comms screen with a finger. Then waits for you to answer.', tags: ['xeno'],
      glyph: { lang: 'motes', say: MOTE_SAY },
      opts: [
        { st: 'comms', t: 'Answer the preacher', req: { reply: 1 }, says: {
          peace: { text: 'The preacher smiles. "Good. You\'ll need that." They teach you the rest of the tongue.', lang: 'motes', flag: 'pil_taught', xp: 2 },
          home: { text: '"Yes. I am going home." They teach you a few more glyphs and go back to their bunk.', lang: 'motes', words: ['we', 'you', 'they', 'go', 'home', 'peace'], flag: 'pil_taught', xp: 2 },
          harm: { text: 'The preacher looks at you for a long time. "Who?" Then they leave the bridge.', flag: 'pil_warned' },
          _: { text: 'The preacher shakes their head, patient, and draws the phrase again.', go: 's' } } },
        { st: 'comms', t: 'Study the glyphs they drew', dc: 11, tags: ['xeno'], ok: { learnSome: 3, go: 's', text: 'Some of it makes sense.' }, no: { go: 's', text: 'None of it makes sense.' } },
      ] } } },
  { id: 'pil2', arc: 1, title: 'Two hunters', scene: 'military', ships: ['frigate'], stages: {
    s: { text: 'A {military} frigate hails. "You carry a cult agitator. Hand them over." On another band, the {cult} begs: "Don\'t. They are the last who can speak to the deep."',
      opts: [
        { st: 'comms', t: 'Stall the frigate', dc: 13, tags: ['talk'], ok: { text: 'You stall long enough to slip into a dense pocket.', xp: 2, att: [['cult', 15]] }, no: { combat: { ships: ['frigate'], f: 'military' }, text: 'Their patience runs out.' } },
        { st: 'commander', t: 'Hand the preacher over', ok: { text: 'They go quietly. The hold is very quiet afterward. ENDING SKIPPED.', flag: 'pil_gone', res: { scrip: 300 }, att: [['military', 20], ['cult', -50]], stress: 2 } },
        { st: 'tactical', t: 'Protect your passenger', ok: { combat: { ships: ['frigate'], f: 'military' }, att: [['cult', 20]] } },
      ] } } },
  { id: 'pil3', arc: 1, climax: 1, title: 'Where the cold sings', scene: 'motes', stages: {
    s: { text: 'At the deep passage an enormous swarm hangs in the haze, singing. The preacher puts on a suit. "Tell them I\'m coming. In their words."', tags: ['xeno'],
      glyph: { lang: 'motes', say: MOTE_SAY },
      opts: [
        { st: 'comms', t: 'Speak for the preacher', req: { reply: 1 }, says: {
          home: { text: 'The swarm opens like a door. The preacher steps out and walks into the light, and the whole cloud sings your ship\'s name. ENDING: THE PILGRIM WALKS.', ending: 'pilgrim_home', att: [['motes', 60], ['cult', 40]] },
          peace: { text: 'The swarm quiets. The preacher hesitates at the lock, then takes off the helmet. "Maybe I\'ll ride with you a while longer." ENDING: THE PILGRIM STAYS.', ending: 'pilgrim_kept', recruit: 1, att: [['motes', 20]] },
          harm: { text: 'The swarm takes it as a warning and turns on you.', compHit: 1, res: { hull: -8 }, go: 's' },
          _: { text: 'Noise. The swarm\'s song falters.', go: 's' } } },
        { st: 'comms', t: 'Study the swarm\'s song', dc: 12, tags: ['xeno'], ok: { learnSome: 3, go: 's', text: 'You hear words in it.' }, no: { go: 's', text: 'The song is too big to follow.' } },
        { st: 'commander', t: 'Keep the preacher aboard', ok: { text: 'They take the helmet off, and say nothing for a long time. ENDING: THE PILGRIM STAYS.', ending: 'pilgrim_kept' } },
      ] } } },
  // ---------------- Stake: the strike fund ----------------
  { id: 'str1', arc: 1, title: 'Company men', scene: 'military', ships: ['lancer'], stages: {
    s: { text: 'A {company} gunship. "We know you carry the miners\' strike fund. Hand it over and the company forgets your name."',
      opts: [
        { st: 'comms', t: 'Claim the fund is already spent', dc: 12, tags: ['talk'], ok: { text: '"...We\'ll be watching." They leave.', xp: 2 }, no: { text: 'They demand a "fee" for the lie.', res: { scrip: -100 } } },
        { st: 'commander', t: 'Hand over part of it (200)', cost: { scrip: 200 }, ok: { text: 'They take it. The miners will hear about this.', att: [['company', 15], ['settlement', -15]], flag: 'str_paid' } },
        { st: 'tactical', t: 'Run them off', ok: { combat: { ships: ['lancer'], f: 'company' }, att: [['settlement', 10]] } },
      ] } } },
  { id: 'str2', arc: 1, title: 'Running the blockade', scene: 'hab', ships: ['lancer', 'raider'], stages: {
    s: { text: 'The striking miners\' hab is blockaded by company hirelings. "{ship}, we\'re out of food. Can you get through?"',
      opts: [
        { st: 'helm', t: 'Run the blockade with supplies (3)', cost: { supplies: 3 }, dc: 13, tags: ['fly'], ok: { text: 'You slip through and unload to cheers.', att: [['settlement', 25]], flag: 'str_fed', deed: ['settlement', 'fed_hab'], xp: 2 }, no: { text: 'They catch you in the lane.', combat: { ships: ['lancer', 'raider'], f: 'company' }, flag: 'str_fed' } },
        { st: 'comms', t: 'Negotiate a food corridor', dc: 14, tags: ['talk'], ok: { text: 'A corridor opens for six hours. Enough.', att: [['settlement', 15], ['company', 5]], flag: 'str_fed', xp: 2 }, no: { text: '"No corridor."' } },
        { st: 'commander', t: 'Keep your distance', ok: { text: 'The hab\'s lights dim a little more.', att: [['settlement', -15]] } },
      ] } } },
  { id: 'str3', arc: 1, climax: 1, title: 'The lockout', scene: 'baron', ships: ['warden'], stages: {
    s: { text: 'At the deep passage, the company\'s cruiser and the miners\' patched skiffs face each other across the lane. Both sides hail you. You hold the fund.',
      opts: [
        { st: 'comms', t: 'Broker a deal on your deck', dc: 14, tags: ['talk'], req: { flag: 'str_fed', why: 'the miners don\'t trust you yet' }, ok: { text: 'They sign on your galley table. ENDING: A HANDSHAKE AT THE PASSAGE.', ending: 'strike_deal', att: [['settlement', 20], ['company', 20]] }, no: { combat: { ships: ['warden'], f: 'company', boss: 1 }, text: 'Talks collapse. The cruiser fires on the skiffs.' } },
        { st: 'tactical', t: 'Break the blockade', ok: { combat: { ships: ['warden'], f: 'company', boss: 1 }, ending: 'strike_won', att: [['settlement', 30]] } },
        { st: 'commander', t: 'Keep the fund and leave', ok: { text: 'You burn for the passage with the fund aboard. ENDING: THE FUND IS SPENT.', ending: 'strike_sold', res: { scrip: 600 }, att: [['settlement', -60]], stress: 2 } },
      ] } } },

  // ---------------- contract chain finales (the giver is {giver}) ----------------
  { id: 'ch_books', title: 'Quiet books, last page', scene: 'rig', stages: {
    s: { text: '{giver}\'s contact meets you at the rig with a toolbag. "The {baron} rig\'s coolant manifold is on the far side. Loosen three bolts. Their refinery goes down for a month. That\'s the job."',
      opts: [
        { st: 'engineer', t: 'Do the job', dc: 12, tags: ['rig'], ok: { text: 'Three bolts. The rig coughs and goes dark. Nobody gets hurt this time.', deliver: 1, chain: 'books', att: [['baron', -30]], deed: ['baron', 'sabotaged_rig'] }, no: { text: 'A rig tech catches you with the wrench.', kfail: 1, att: [['baron', -20]], combat: { ships: ['yacht'], f: 'baron' } } },
        { st: 'comms', t: 'Warn the rig instead', ok: { text: 'The rig\'s factor thanks you, and pays. The company won\'t.', res: { scrip: 250 }, kfail: 'warned the target', att: [['baron', 30], ['company', -20]], deed: ['company', 'turned_on_company'] } },
        { st: 'commander', t: 'Refuse the job', ok: { text: '"Your loss."', kfail: 'refused the work' } },
      ] } } },
  { id: 'ch_dowry', title: 'The ward\'s wedding', scene: 'barge', stages: {
    s: { text: 'At the wedding barge, the Baron\'s ward pulls the Commander aside. "I won\'t marry him. There\'s a settler boy at the next hab. Take me there instead. Please."',
      opts: [
        { st: 'commander', t: 'Deliver her as contracted', ok: { text: 'She walks down the aisle without looking back at you.', deliver: 1, chain: 'dowry', stress: 1 } },
        { st: 'commander', t: 'Take her to the settler', ok: { text: 'The Baron\'s house will not forgive this. The hab throws a party anyway.', kfail: 'the ward ran off', att: [['baron', -40], ['settlement', 30]], deed: ['baron', 'stole_bride'], calm: 2 } },
        { st: 'comms', t: 'Talk the groom out of it', dc: 15, tags: ['talk'], ok: { text: 'The groom calls it off himself, with dignity. The Baron pays you anyway, puzzled.', deliver: 1, chain: 'dowry', att: [['settlement', 10]], xp: 3 }, no: { text: 'The groom\'s guards escort you off the barge.', kfail: 1 } },
      ] } } },
  { id: 'ch_filters', title: 'Free hab', scene: 'hab', ships: ['frigate'], stages: {
    s: { text: 'The hab has declared itself free. A {military} frigate has arrived "to protect order". {giver}: "Stand with us. Please."',
      opts: [
        { st: 'tactical', t: 'Stand with the hab', ok: { text: 'You put your hull between the frigate and the hab.', combat: { ships: ['frigate'], f: 'military', deliver: 1 }, chain: 'filters', att: [['settlement', 30], ['military', -30]], deed: ['settlement', 'stood_with_hab'] } },
        { st: 'comms', t: 'Broker recognition', dc: 14, tags: ['talk'], ok: { text: 'The frigate\'s captain agrees to "observe" instead. The hab is free.', deliver: 1, chain: 'filters', att: [['settlement', 25], ['military', 5]], xp: 3 }, no: { text: 'The frigate opens fire on the hab\'s antenna.', combat: { ships: ['frigate'], f: 'military', deliver: 1 } } },
        { st: 'commander', t: 'Step aside', ok: { text: 'The hab\'s flag comes down by nightfall.', kfail: 'stepped aside', att: [['settlement', -30], ['military', 10]] } },
      ] } } },
  { id: 'ch_picket', title: 'The relay part', scene: 'hab', stages: {
    s: { text: 'The "relay part" for the settlement is a listening device. {giver} wants ears inside the hab. Science could tell; Science did.',
      opts: [
        { st: 'commander', t: 'Deliver it', ok: { text: 'The hab installs it gratefully. The picket hears everything now.', deliver: 1, chain: 'picket', deed: ['settlement', 'planted_bug'], stress: 1 } },
        { st: 'comms', t: 'Tell the hab what it is', ok: { text: 'They smash it on the dock and buy you a drink.', kfail: 'exposed the bug', att: [['settlement', 30], ['military', -30]], deed: ['military', 'exposed_bug'] } },
        { st: 'engineer', t: 'Deliver it, broken', dc: 12, tags: ['rig'], ok: { text: 'It "fails" a week later. Nobody can prove a thing. The picket pays.', deliver: 1, chain: 'picket', xp: 2 }, no: { text: 'Your tampering is obvious. The picket is furious.', kfail: 1 } },
      ] } } },
  { id: 'ch_assay', title: 'The true weight', scene: 'rig', stages: {
    s: { text: 'At the guild hall your Science officer weighs the reference weights against your own. They\'re heavy. Every independent miner selling here has been cheated for years.',
      opts: [
        { st: 'commander', t: 'Deliver them and say nothing', ok: { text: 'The guild pays. The scales keep lying.', deliver: 1, chain: 'assay', stress: 1 } },
        { st: 'comms', t: 'Expose it to every miner on the band', ok: { text: 'Uproar. The guild loses a fortune and its temper.', kfail: 'exposed the guild', att: [['settlement', 30], ['guild', -40]], deed: ['guild', 'exposed_scales'], resolve: 1 } },
        { st: 'comms', t: 'Quietly ask {giver} for a bigger cut', dc: 13, tags: ['talk'], ok: { text: '"Clever." Your silence gets a raise.', deliver: 1, chain: 'assay', res: { scrip: 200 } }, no: { text: '"Blackmail? From you?" The deal is off.', kfail: 1, att: [['guild', -20]] } },
      ] } } },
  { id: 'ch_hymn', title: 'The offering', scene: 'motes', stages: {
    s: { text: 'The Choir has gathered at the cloud. The offering is a canister of frost-cage, opened to the swarm so it can grow. The company owns the cloud, and its gunship is on the way.', tags: ['xeno'],
      opts: [
        { st: 'commander', t: 'Make the offering', ok: { text: 'The swarm drinks the cage and brightens like dawn. The company gunship arrives late and angry.', deliver: 1, chain: 'hymn', att: [['motes', 30], ['company', -15]], combat: { ships: ['lancer'], f: 'company' } } },
        { st: 'comms', t: 'Hold the company off with talk', dc: 13, tags: ['talk'], ok: { text: 'The gunship waits while the offering finishes. Nobody fires.', deliver: 1, chain: 'hymn', att: [['motes', 30]], xp: 2 }, no: { text: 'The gunship opens fire on the faithful.', combat: { ships: ['lancer'], f: 'company', deliver: 1 } } },
        { st: 'commander', t: 'Refuse to take part', ok: { text: '{giver} looks at you with something like pity.', kfail: 'refused the offering' } },
      ] } } },
  { id: 'ch_score', title: 'The big score', scene: 'convoy', ships: ['tug'], stages: {
    s: { text: 'Noon. The {company} convoy comes through on schedule: one tug, eight canisters, one escort. {giver}\'s skiffs are in position. "Your signal, hauler."',
      opts: [
        { st: 'tactical', t: 'Give the signal', ok: { text: 'The gang hits the convoy.', combat: { ships: ['tug', 'lancer'], f: 'company', deliver: 1 }, chain: 'score', att: [['company', -40], ['raiders', 20]], deed: ['company', 'raided_convoy'] } },
        { st: 'comms', t: 'Warn the convoy', ok: { text: 'The convoy turns its guns on the gang. The company sends a reward.', res: { scrip: 300 }, kfail: 'betrayed the gang', att: [['company', 25], ['raiders', -50]], deed: ['raiders', 'betrayed_gang'] } },
        { st: 'commander', t: 'Call it off', ok: { text: '"You lost your nerve." The gang rides off without you.', kfail: 'called it off', att: [['raiders', -10]] } },
      ] } } },

  // ---------------- contract arrival scenes ----------------
  { id: 'k_escort', title: 'The convoy', scene: 'convoy', ships: ['tug'], stages: {
    s: { text: '{giver}\'s tug waits at the meeting point, canisters strung behind it. Halfway through the run, two skiffs drop out of the haze.',
      opts: [
        { st: 'tactical', t: 'Defend the tug', ok: { combat: { ships: ['raider', 'raider'], f: 'raiders', deliver: 1 } } },
        { st: 'comms', t: 'Warn them off', dc: 13, tags: ['talk'], ok: { text: 'They weigh your guns and leave. The tug makes it.', deliver: 1, xp: 1 }, no: { combat: { ships: ['raider', 'raider'], f: 'raiders', deliver: 1 } } },
        { st: 'helm', t: 'Shepherd the tug through a dense pocket', dc: 13, tags: ['fly'], ok: { text: 'You lose them in the haze. The tug makes it.', deliver: 1, xp: 2 }, no: { combat: { ships: ['raider', 'raider'], f: 'raiders', deliver: 1 } } },
      ] } } },
  { id: 'k_salvage', title: 'The wreck', scene: 'wreck', stages: {
    s: { text: 'The wreck is in four pieces. The strongbox is in one of them, still sealed, still warm.', scan: 'The bench will find it: a sealed strongbox carries mass and a live EM lock.', deduce: { it: 'The strongbox section', items: ['Bow', 'Spine', 'Cargo bay', 'Drive'] },
      clock: { each: { text: 'The wreck groans and sheds plates.', res: { hull: -1 } }, max: 4, final: { text: 'The wreck breaks up around the strongbox. Gone.', kfail: 'the wreck broke up' } },
      opts: [
        { st: 'science', t: 'Send the boarding team there', deduce: 1, ok: { text: 'The strongbox, intact.', deliver: 1, res: { parts: 1 } }, no: { text: 'Empty section. The team comes back cold.', go: 's' } },
        { st: 'engineer', t: 'Cut through every section', dc: 15, tags: ['rig'], ok: { text: 'Slow and loud, but you find it.', deliver: 1 }, no: { text: 'A bulkhead collapses on the team.', injure: 1, go: 's' } },
      ] } } },
  { id: 'k_rescue', title: 'Stranded', scene: 'pod', stages: {
    s: { text: 'A crippled skiff, its crew of four huddled in the one warm compartment. Their air is nearly gone, and their reactor is leaking.', scan: 'The reactor leak is slow. There is time for a careful transfer, or a fast one.',
      opts: [
        { st: 'helm', t: 'Mate the locks and take them across', dc: 12, tags: ['fly'], ok: { text: 'All four aboard, frostbitten and alive.', deliver: 1, xp: 2 }, no: { text: 'The locks slip. One of the crew doesn\'t make it.', deliver: 1, stress: 1 } },
        { st: 'engineer', t: 'Patch their air and tow', dc: 13, tags: ['rig'], req: { scan: 1 }, ok: { text: 'Their skiff and their lives, both saved.', deliver: 1, res: { scrip: 80 }, xp: 2 }, no: { text: 'The patch fails. You get them across in a hurry.', deliver: 1, res: { hull: -2 } } },
      ] } } },
  { id: 'k_smuggle', title: 'Checkpoint', scene: 'military', ships: ['frigate'], stages: {
    s: { text: 'A {military} checkpoint at the drop. "Routine inspection. Open your hold."', scan: 'The unmarked canisters read hot. The inspection officer looks bored.',
      opts: [
        { st: 'comms', t: 'Bribe the officer (60)', cost: { scrip: 60 }, dc: 10, tags: ['talk'], ok: { text: 'Waved through. The drop goes smooth.', deliver: 1 }, no: { text: 'An honest officer, out here. They seize the cargo.', kfail: 'seized at the checkpoint', att: [['military', -15]] } },
        { st: 'engineer', t: 'Mask the canisters\' heat', dc: 13, tags: ['rig'], ok: { text: 'They read as ballast. The drop goes smooth.', deliver: 1, xp: 2 }, no: { text: 'Caught. The cargo is seized.', kfail: 'seized at the checkpoint', att: [['military', -15]] } },
        { st: 'helm', t: 'Run the checkpoint to the drop', dc: 14, tags: ['fly'], ok: { text: 'Delivered with a frigate on your tail.', deliver: 1, att: [['military', -20]] }, no: { combat: { ships: ['frigate'], f: 'military', deliver: 1 } } },
      ] } } },
];
