/* =====================================================================
   story.js  -  ALL THE CONTENT for Fable Quest (version 2).
   =====================================================================

   This is the file you'll edit most. It holds the words and numbers:
     1. SETTINGS     - how long a run is, how many fables, healing, risk...
     2. TEXT         - title, intro, endings, default names
     3. BIOMES       - the five lands, in travel order
     4. COMPANIONS   - who can join you, perks, and who won't travel together
     5. FABLES       - the fable scenes (these fill up the Journal)
     6. ENCOUNTERS   - everyday things on the road (foraging, weather, risks)

   The game rules live in sketch.js. You can change everything in here
   without touching that file.

   ---------------------------------------------------------------------
   SEEN vs LEARNED (how the Journal works)

   Every fable scene has 3 choices. EXACTLY ONE choice is marked
   "wise: true". That is the choice that matches what the fable teaches.
     * Pick the wise choice -> you LEARN the fable. It goes in the Journal
       as learned, with its moral, you get a better outcome, and any
       companion the fable unlocks becomes available.
     * Pick another choice -> the story usually plays out the way it does
       in the fable (the cautionary ending). The fable is only SEEN. It
       can come back in a later journey so you can try to learn it.
   The game shuffles the order of the buttons each time, so the wise
   choice is never in the same spot.

   ---------------------------------------------------------------------
   HOW A CHOICE WORKS (fables and encounters both use this)

     { label: "Climb the trellis",          the button text
       text: "You climb up...",              what happens (shown afterwards)
       wise: true,                           (fables only) the choice that matches the lesson
       cost: { food: 2 },                    optional: needs this to pick it,
                                             and it gets spent
       effects: { food: 3 },                 what changes (see list below)
       risk: { chance: 0.25,                 optional: a chance it goes differently.
               text: "The trellis breaks.",   0.25 means 1 time in 4.
               effects: { health: -2 } },     If it happens, THIS text and
                                             THESE effects replace the normal ones.
       rescue: true }                        optional: picking this counts as
                                             stepping in to save someone

   EFFECTS you can use:
     food: 3          add 3 food (use a negative number to lose food)
     food: [1, 6]     a random amount from 1 to 6
     aid: 1           first-aid supplies
     health: -2       one band member's health (the "someone" in {name}).
                      Health is counted in whole points: everyone starts with 3.
     health: 1        heal one band member by 1
     allHealth: -1    everyone's health
     maxHealth: 1     raise one band member's MAX health by 1, and their
                      current health by 1 too, up to healthCap in SETTINGS.
                      (Not used by any story yet.) Same target rules as health.
     status: "sick"   make someone sick (or "injured")
     cure: true       cure whoever is sick or injured
     who: "traveler"  make health/maxHealth/status/cure hit the Traveler, not someone random

   Words in curly brackets get filled in:
     {name}      a random member of your band (could be the Traveler)
     {traveler}  the Traveler's name
   ===================================================================== */


/* ---------- 1. SETTINGS ----------
   All the numbers you might want to tune are here. */

const SETTINGS = {
  days: 10,                 // days in one run
  encountersPerDay: 3,      // things that happen each day, before camp
  daysPerBiome: 2,          // 5 biomes x 2 days = 10 days

  // --- How many fables show up in one run ---
  // Fables your companions guarantee are placed first (see "meets" in
  // COMPANIONS). The Hare and the Tortoise is guaranteed when the Tortoise
  // or the Hare is with you. Then each remaining day has this chance
  // of getting one fable. The other slots are everyday encounters.
  fableChancePerDay: 0.45,
  minFables: 2,             // top up to at least this many fables per run
  maxFables: 5,             // stop adding random fables at this many
  unseenBoost: 3,           // fables you have never seen are this many times more likely
  unlearnedBoost: 2,        // fables you have seen but not learned are this many times more likely

  // --- The band ---
  maxCompanions: 3,         // how many companions can come along on one run
  startFood: 8,
  startAid: 2,              // first-aid supplies

  // --- Health (whole points; each notch on the health bar = 1 point) ---
  startHealth: 3,           // everyone (the Traveler and each companion) starts a run with this much health, and this max
  healthCap: 6,             // the most a character's max health can grow to (with maxHealth effects)

  // --- Risk ---
  // Every "risk" in a choice has its own chance. This number scales ALL of
  // them at once: 1 = as written, 0.5 = half as risky, 1.5 = riskier.
  riskMultiplier: 1,

  // --- Camp ---
  // How many things you can do at camp each night. (A companion can add
  // more: see "campActionBonus" in COMPANIONS.)
  campActions: 1,
  foodPerMember: 1,         // each band member eats this much at supper
  hungryDamage: 1,          // health lost by someone who goes without supper
  sickNightDamage: 1,       // health lost overnight while sick or injured (if not treated)
  nightHeal: 1,             // a night's sleep heals anyone who is well this much
  mealHeal: 2,              // "Hearty meal" heals everyone this much
  mealCostPerMember: 1,     // ...and costs this much extra food per member
  restHeal: 2,              // "Rest by the fire" heals everyone this much
  restRecoverChance: 0.5,   // ...and each sick/injured member has this chance to recover
  firstAidHeal: 2,          // "First aid" heals one person this much (and cures them)
  craneFirstAidBonus: 1,    // ...the Crane's first aid heals this much more (was 10 when max health was 100)
  forageFood: [2, 4],       // "Forage nearby" finds this much food
  forageHerbChance: 0.2,    // ...and maybe a first-aid herb

  // --- The Old Tortoise (desert village notice board) ---
  // He is a guest, not a companion: no companion slot and no perk.
  oldTortoiseChance: 0.35,      // chance that his notice is on the board on the last desert day (day 4). 0.35 = about 1 journey in 3
  oldTortoiseFood: 1,           // food he eats at each supper while he travels with you
  taleAnimalWeight: 3,          // mostly animal fables: an animal tale is this many times more likely than a non-animal one
  taleNoEncounterWeight: 3,     // fables that have no encounter of their own in the game are this many times more likely
  taleUnheardWeight: 4,         // tales you haven't heard yet are this many times more likely

  // --- Camping by the river with the Old Tortoise, and wolves ---
  riverWolfChance: 0.4,         // chance that wolves visit on a night you camp by the river to hear more stories. 0.4 = 2 nights in 5. Some nights nothing happens.
  wolfPackMin: 1,               // smallest wolf pack
  wolfPackMax: 4,               // largest wolf pack
  wolfFoodPerWolf: 2,           // food it takes to make ONE wolf leave (a pack of 4 costs 8)
  wolfTorchRisk: 0.15,          // chance of getting hurt fighting ONE wolf WITH a torch (needs a fire built that night)
  wolfNoTorchRisk: 0.35,        // chance of getting hurt fighting ONE wolf WITHOUT a torch
  wolfRiskPerExtraWolf: 0.1,    // each extra wolf in the pack adds this much to the chance of getting hurt
  wolfHelpPerCompanion: 0.07,   // each companion with you takes this much off the chance of getting hurt
  wolfRiskMax: 0.9,             // the chance of getting hurt never goes above this
  wolfInjury: 1,                // health lost when hurt by a pack of 1 or 2 wolves
  wolfInjuryBigPack: 2,         // health lost when hurt by a pack of 3 or 4 wolves
  wolfBigPackFrom: 3            // a pack this big (or bigger) counts as a big pack
};


/* ---------- 2. TEXT ---------- */

const TEXT = {
  title: "FABLE QUEST",
  subtitle: "A journey to find the stories that go untold",
  credit: "Fables by @josefeagon",

  intro: "Some stories go untold. Ten days of road, five lands, and fables that wander across the path. Make the wise choice in a fable and you LEARN it. Learned fables go in your Journal with their lesson, and the Journal remembers, even after the journey ends.",

  // The Traveler's name: the first one is the default. "Random name" picks from these.
  names: ["Wanderer", "Wren", "Rook", "Sparrow", "Tamsin", "Ash", "Juniper", "Moss", "Pip", "Quill", "Bramble", "Sorrel"],
  maxNameLength: 14,

  aloneText: "You travel alone this time. Learn fables to bring friends along on future journeys.",

  // Titles of the two day-10 endings. The words under them are picked from
  // JOURNEY_ENDINGS below.
  win: { title: "Journey's End" },
  homeFromRoad: { title: "Back to Work" },
  lose: {
    title: "Journey Cut Short",
    text: "{traveler} is too worn out to go on and turns for home. The stories you found are safe in the Journal, and the road will still be there."
  },

  // When a companion runs out of health they don't die, they go home.
  companionLeaves: "{name} is worn out and heads home to rest. They'll be ready for the next journey.",

  // Shown after fable choices. {moral} is the fable's moral.
  learnedNew: "LEARNED: {moral}",
  learnedAgain: "You remembered the lesson: {moral}",
  notLearned: "You saw it, but didn't learn it. This story may come again."
};

/* -------------------------------------------------------------
   JOURNEY ENDINGS: the short lines shown when day 10 arrives.

   To add a line, copy a line in the right list and change the words.
   Keep the quotes and the comma at the end of each line.
     land.river / land.ocean / land.mountain: lines for the land the
       journey ended in.
     land.any: used if the journey ends in a land with no lines.
     fables: one line per fable, named by the fable's id. It can show
       up only if that fable was LEARNED on this journey.
     tales: lines about a Tortoise Tale. They can show up only if a
       tale was told to its end on this journey.
   {traveler} becomes the Traveler's name, and {title} becomes the
   tale's title.
   ------------------------------------------------------------- */
const JOURNEY_ENDINGS = {
  land: {
    river: [
      "{traveler} listens to the frogs argue, then turns for home. \"I'll miss them at work.\"",
      "\"The river doesn't have to be back by morning,\" {traveler} says, and starts walking home.",
      "{traveler} fills a water skin for the road home. A frog watches, offering no help."
    ],
    ocean: [
      "\"The sea is still going,\" {traveler} says. \"I have to be at work tomorrow.\"",
      "{traveler} shakes the sand out of one boot, then the other. Some of it is coming home anyway.",
      "A gull eyes {traveler}'s pack the whole way up the beach. It has no work to get back to."
    ],
    mountain: [
      "\"Good view,\" {traveler} says at the top, and sits down for a while.",
      "{traveler} looks back at the whole road from the top of the mountain. It looked longer from the bottom.",
      "\"It's very quiet up here,\" {traveler} says, and ruins it."
    ],
    any: [
      "{traveler} takes one last look around, then turns for home."
    ]
  },
  fables: {
    "the-hare-and-the-tortoise": "\"I thought about napping on the way home,\" {traveler} says. \"Then I thought about the Hare.\"",
    "the-ant-and-the-cricket": "{traveler} counts what's left in the pack and thinks of the Ant. She would have brought more.",
    "the-fox-and-the-grapes": "\"The grapes weren't sour at all,\" {traveler} says, to no one in particular.",
    "the-nut-tree": "{traveler} finds one last walnut in a pocket, and quietly thanks the Tree.",
    "the-wolf-and-the-crane": "{traveler} cleans the long tongs before packing them away. They earned it.",
    "the-fox-and-the-crow": "\"Nice cloak,\" says a stranger on the road. {traveler} holds on to supper a little tighter.",
    "the-boastful-traveler": "{traveler} decides to tell everyone at work about the trip, including the part about getting lost.",
    "jupiter-and-the-camel": "{traveler} thinks about asking the sky for one more day off, then remembers the Camel. Ten days was plenty.",
    "the-fly-and-the-camel": "Something buzzes in {traveler}'s hood. \"Stay as long as you like,\" {traveler} says.",
    "the-traveler-and-the-truth": "Someone at work will ask how it went. {traveler} plans to tell the truth, and to mention that they've met.",
    "the-fox-and-the-goat": "{traveler} passes a well on the way home, and checks for a rope first.",
    "the-two-frogs": "{traveler} looks at a puddle for a long time before stepping over it. The careful Frog would approve.",
    "the-child-in-the-river": "\"Help first, lecture later,\" {traveler} says. It seems worth remembering.",
    "the-dog-and-the-ferryman": "{traveler} says thank you to the road, in case nobody else has.",
    "the-geese-and-the-crane": "{traveler} thinks of the Geese, and decides the pack could stand to be lighter.",
    "the-astronomer": "{traveler} stops walking, looks up at one very good star, and then starts walking again. In that order.",
    "the-dolphin-and-the-monkey": "If anyone asks, {traveler} was rescued by a Dolphin. It is the truth, which helps.",
    "the-driftwood": "{traveler} spots something grand in the distance and keeps walking. It's probably a stick.",
    "the-shepherd-and-the-sea": "\"The sea looked very calm,\" {traveler} says. \"I didn't trust it for a second.\"",
    "the-lion-and-the-fox": "{traveler} passes a cave on the way home and counts the footprints going in. Then the ones coming out.",
    "eagle-and-the-crow": "A shadow passes overhead. {traveler} thinks of the Tortoise, and walks a little faster.",
    "the-north-wind-and-the-sun": "The sun comes out, and {traveler} takes off the cloak without being asked."
  },
  tales: [
    "{traveler} is still thinking about {title}. It was a good story, and it only took two days.",
    "\"I should tell someone about {title},\" {traveler} says. \"But faster than the Old Tortoise did.\""
  ]
};


/* ---------- 3. BIOMES (in travel order) ---------- */

const BIOMES = [
  { id: "grassland", name: "Grassland",
    arrive: "Rolling hills and long grass. A gentle start.",
    camp: "You make camp in the long grass." },
  { id: "desert", name: "Desert",
    arrive: "The grass gives way to sand. It is hot, and very quiet.",
    camp: "You make camp in the lee of a dune. The night is cold." },
  { id: "river", name: "River",
    arrive: "River country: reeds, frogs, and a great deal of water.",
    camp: "You make camp on the riverbank. Frogs offer opinions all night." },
  { id: "ocean", name: "Ocean",
    arrive: "The river spills into the sea. Salt wind and a wide sky.",
    camp: "You make camp above the tide line, with a driftwood fire." },
  { id: "mountain", name: "Mountain",
    arrive: "The coast road climbs into the mountains. The air gets thin and honest.",
    camp: "You make camp between the rocks, out of the wind." }
];


/* ---------- 4. COMPANIONS ----------
   id:       a short name the code uses
   name:     what the player sees
   sprite:   which picture in sprites.js
   perk:     the short description shown when you pick them
   line:     a flavor line
   meets:    (optional) a fable that is GUARANTEED to show up when this
             companion is in your band. It can also be a list of fables,
             e.g. meets: ["a", "b"]
   rivals:   (optional) ids of companions who will NOT travel with this
             one. You only need to list the pair on one side (the game
             checks both ways), but listing both is fine.
   rivalNote:(optional) a funny reason, shown when you try to bring both.
   campActionBonus: (optional, nobody uses it yet) a number of EXTRA camp
             actions this companion gives the band each night. Try adding
             "campActionBonus: 1" to a companion and play a journey with them.
   The fable that UNLOCKS a companion is set on the fable itself
   ("unlocks" in the FABLES list below). You unlock a companion by
   LEARNING that fable.
   ------------------------------------------- */

const COMPANIONS = [
  { id: "tortoise", name: "Tortoise", sprite: "tortoise",
    perk: "Once per run: redo a choice that went badly.",
    line: "Slow is fine. Slow arrives.",
    meets: ["eagle-and-the-crow", "the-hare-and-the-tortoise"],
    rivals: ["hare"], rivalNote: "Not one more word about the race." },
  { id: "hare", name: "Hare", sprite: "hare",
    perk: "Once a day: dash past an encounter. Hare skips his rest that night.",
    line: "I could nap here. I won't. Probably.",
    meets: "the-hare-and-the-tortoise",
    rivals: ["tortoise"], rivalNote: "He has heard enough about the race." },
  { id: "ant", name: "Ant", sprite: "ant",
    perk: "Food you find +1. Food you lose is halved. Forage at camp finds more.",
    line: "I stored this in summer. You're welcome.",
    meets: "the-ant-and-the-cricket" },
  { id: "crane", name: "Crane", sprite: "crane",
    perk: "First aid heals 1 more and never uses up supplies.",
    line: "The reward is not being lunch. I'll take it.",
    meets: "the-geese-and-the-crane" },
  { id: "fox", name: "Fox", sprite: "fox",
    perk: "Once per run: find a clever way out of a dangerous encounter.",
    line: "I see many tracks going in. I'll wait out here.",
    meets: "the-fox-and-the-grapes",
    rivals: ["crow"], rivalNote: "There was an incident involving flattery and fruit." },
  { id: "crow", name: "Crow", sprite: "crow",
    perk: "Once a day: fly ahead and see what the next encounter is.",
    line: "Compliments are noted. Fruit stays in the beak.",
    meets: "the-fox-and-the-crow",
    rivals: ["fox"], rivalNote: "She remembers the fruit." }
];


/* ---------- 5. FABLES ----------
   Each fable is one scene with 3 choices, exactly ONE of them wise.

   id:        matches the fable's folder name in the fable archive
   title:     shown on screen and in the Journal
   biome:     where it can happen
   always:    true = happens in EVERY run (no fable uses this right now)
   unlocks:   companion id(s) that LEARNING this fable unlocks
   moral:     the lesson, shown in the Journal once you have learned it
   ending:    how the fable ended (a short line). Shown in the Journal
              once you have SEEN it, to help you choose better next time
   weight:    how likely it is compared to other fables (bigger = more often)
   stage:     the little pixel scene (see the top of pixel.js for how actors work)
   text:      what the player reads. The Traveler is IN the story.
   companionLines: extra sentence added if that companion is in your band
   choices:   3 choices (see the top of this file). One has wise: true.
   ------------------------------------------- */

const FABLES = [

  /* ===== GRASSLAND ===== */

  { id: "the-hare-and-the-tortoise", title: "The Hare and the Tortoise", biome: "grassland",
    unlocks: ["tortoise", "hare"], weight: 3,
    moral: "Natural ability is ruined by idleness. Steady progress wins.",
    ending: "The Hare slept in the sun and woke up second.",
    stage: { loop: 9, props: false, actors: [
      { sprite: "fox", path: [[0, 90]], flip: true },
      { sprite: "tortoise", path: [[0, 8], [8, 80]] },
      { sprite: "hare", path: [[0, 8], [1.2, 52], [5.6, 52], [6.4, 84], [9, 84]],
        swap: { from: 1.3, to: 5.6, sprite: "hareSleep" },
        above: { from: 1.6, to: 5.5, sprite: "zzz" } },
      { sprite: "band", path: [[0, 4], [8, 72]] }
    ] },
    text: "A Hare is teasing a Tortoise about his slow feet. The Tortoise wagers he would win a race, the Hare is delighted, and the Fox agrees to set the course and judge. Then the Hare turns to you. \"You too, Traveler? Race us! Loser buys supper.\"",
    companionLines: {
      tortoise: "Your own Tortoise watches the rematch with professional interest.",
      hare: "Your own Hare pretends not to know anyone involved."
    },
    choices: [
      { label: "Sprint after the Hare", 
        text: "You and the Hare dash far ahead, get winded, and lie down in the sun for a short rest. You wake up second. Behind you, the Tortoise plods past, nodding politely.",
        effects: { who: "traveler", health: -1 } },
      { label: "Plod along beside the Tortoise", wise: true,
        text: "Steady feet, steady breathing. The Hare wakes suddenly and sprints to the finish, only to find you and the Tortoise already there. The Fox pays out honestly, which surprises everyone, including the Fox.",
        effects: { food: 3, allHealth: 1 } },
      { label: "Bet food on the Hare", cost: { food: 1 },
        text: "The Hare is much faster. The Hare is also asleep. The Fox collects honestly, and for some reason that stings.",
        effects: {} }
    ] },

  { id: "the-ant-and-the-cricket", title: "The Ant and the Cricket", biome: "grassland",
    unlocks: "ant", weight: 3,
    moral: "Toil today so tomorrow might be easier.",
    ending: "\"A fool that sings all summer should prepare to dance the winter away.\"",
    stage: { actors: [
      { sprite: "grain", path: [[0, 46]] },
      { sprite: "ant", path: [[0, 38]], anim: true },
      { sprite: "cricket", path: [[0, 66]], flip: true, anim: true, above: { from: 0, to: 99, sprite: "note" } },
      { sprite: "band", path: [[0, 12]] }
    ] },
    text: "A chilly wind has you pulling on your cloak. An Ant is enjoying grain she stored away over the summer. A Cricket, who spent the summer singing for no wage, begs her to share. The Ant laughs: \"A fool that sings all summer should prepare to dance the winter away.\" They both look at your pack.",
    companionLines: { ant: "Your own Ant nods along, a little too hard." },
    choices: [
      { label: "Give the Cricket some of your food", cost: { food: 2 },
        text: "The Cricket plays you a song and eats the lot before it ends. It is a very good song. It is also two meals fewer in your pack.",
        effects: {} },
      { label: "Offer to haul grain for the Ant, for a share", wise: true,
        text: "An hour of hauling. The Ant pays you in grain and shows you how she stores it for winter. Tomorrow will be easier than today.",
        effects: { food: 3 } },
      { label: "Join the Cricket for a song",
        text: "A lovely afternoon. You stay late, eat more than you should, and the sun sets on a very short supply of food. The Cricket begins a sad little dance.",
        effects: { food: -1, allHealth: 1 } }
    ] },

  { id: "the-fox-and-the-grapes", title: "The Fox and the Grapes", biome: "grassland",
    weight: 3,
    moral: "Don't sneer at what you couldn't reach. Find a better way to reach it.",
    ending: "\"Alas, those grapes are clearly sour.\"",
    stage: { loop: 6, actors: [
      { sprite: "vine", path: [[0, 58]] },
      { sprite: "fox", path: [[0, 28], [1, 50], [1.2, 50, 6], [1.5, 50], [2.2, 50], [2.4, 50, 8], [2.7, 50], [3.4, 50], [5, 22]], turnAt: 3.4 },
      { sprite: "band", path: [[0, 86]], flip: true }
    ] },
    text: "A Fox spots fine grapes high up on a vine. She climbs a fence, leaps with all her strength, and tumbles into the dirt. \"Alas,\" she says to you, brushing herself off, \"those grapes are clearly sour. Even if I had them I wouldn't eat them.\" Your stomach disagrees.",
    companionLines: { fox: "Your own Fox says nothing. Loudly." },
    choices: [
      { label: "Leap for them like the Fox",
        text: "You miss, land in the dirt, and walk away with an air of great dignity and no grapes.",
        effects: { who: "traveler", health: -1 } },
      { label: "Stack up some stones and reach them properly", wise: true,
        text: "It takes a while, and it works. The grapes are not sour at all. The Fox looks away, then looks back, then asks for one.",
        effects: { food: 3 } },
      { label: "Agree they must be sour and walk on",
        text: "You both leave with dignity. Nobody eats anything, and the grapes hang there, looking ripe.",
        effects: {} }
    ] },

  { id: "the-nut-tree", title: "The Nut Tree", biome: "grassland",
    weight: 2,
    moral: "Ask nicely, or reach properly. Don't beat up the one who feeds you.",
    ending: "\"O wretched me. I give them my fruit and shade freely, yet this is how they repay me!\"",
    stage: { loop: 4, props: false, actors: [
      { sprite: "bigtree", path: [[0, 55]] },
      { sprite: "nut", path: [[0, 52, 16], [1.4, 52, 16], [1.8, 52, 0], [4, 52, 0]] },
      { sprite: "nut", path: [[0, 60, 13], [2.6, 60, 13], [3, 60, 0], [4, 60, 0]] },
      { sprite: "band", path: [[0, 22]] }
    ] },
    text: "A Walnut Tree stands proudly by the road, giving shade and a light snack to everyone who passes. The other travelers repay it by throwing sticks and stones at the higher branches. \"O wretched me,\" cries the Tree. A traveler hands you a stick. \"Go on. Higher nuts are better nuts.\"",
    choices: [
      { label: "Throw the stick at the high branches",
        text: "A great many walnuts come down, and so does the stick. \"O wretched me,\" says the Tree, with feeling.",
        effects: { food: 3 },
        risk: { chance: 0.5, text: "The stick bounces off the Tree and straight back. {name} is not the first to find out that this is how it goes.", effects: { food: 1, health: -2 } } },
      { label: "Climb up and pick the high nuts by hand", wise: true,
        text: "It's a very climbable tree. The Tree seems relieved to be asked, and shades you while you eat.",
        effects: { food: 4, allHealth: 1 } },
      { label: "Shake the trunk hard",
        text: "Nuts rain down. So do a few branches.",
        effects: { food: 3, who: "traveler", health: -1 } }
    ] },

  { id: "the-wolf-and-the-crane", title: "The Wolf and the Crane", biome: "grassland",
    unlocks: "crane", weight: 3, rescue: true,
    moral: "Cruel creatures give poor rewards. Help with care, or keep your neck.",
    ending: "\"You continue to avoid being lunch, my delicious friend.\"",
    stage: { loop: 2, actors: [
      { sprite: "wolf", path: [[0, 56]] },
      { sprite: "band", path: [[0, 12], [1.2, 30], [2, 30]] }
    ] },
    text: "A Wolf is gnawing on the remains of his last meal when a bone lodges in his throat. He spots you and offers a reward to anyone who can help. His teeth are the first thing you notice. His mouth is the second.",
    companionLines: { crane: "Your own Crane makes a small, worried honk." },
    choices: [
      { label: "Reach in and pull it out by hand", rescue: true,
        text: "You remove the bone. The Wolf coughs, glares, and snarls, \"You continue to avoid being lunch, my delicious friend.\" That is the whole reward. Your arm is sore from the grip.",
        effects: { who: "traveler", health: -1 } },
      { label: "Use your long tongs, standing well back", wise: true, rescue: true,
        text: "You never put a hand near his mouth. The bone comes out, and with an arm's length of safe passage between you. The Wolf, grudgingly, leaves part of his dinner as a reward.",
        effects: { food: 3 } },
      { label: "Say you're not that foolish and walk on",
        text: "The Wolf's wheezing follows you for a mile. It's hard not to feel a bit guilty.",
        effects: { allHealth: -1 } }
    ] },

  { id: "the-fox-and-the-crow", title: "The Fox and the Crow", biome: "grassland",
    unlocks: "crow", weight: 3,
    moral: "Not all compliments are worth heed. Kindness can be used to deceive.",
    ending: "\"Dear Crow, a voice you have, but wits you are lacking.\"",
    stage: { loop: 5, props: false, actors: [
      { sprite: "bigtree", path: [[0, 70]] },
      { sprite: "crow", path: [[0, 74, 10]], flip: true },
      { sprite: "fox", path: [[0, 60], [1.5, 30], [5, 30]], flip: true },
      { sprite: "band", path: [[0, 12]] }
    ] },
    text: "You are enjoying a piece of fruit by the road when a Fox strolls up, eyes you, and begins: \"Who is this magnificent traveler I see before me? Their cloak is without compare, and a voice, I'm sure, as sweet as they are fair!\" Up in the tree, a Crow rolls her eyes.",
    companionLines: { crow: "Your own Crow covers her ears, which is hard for a crow." },
    choices: [
      { label: "Sing a verse for the Fox",
        text: "You open your mouth, and the fruit hits the ground. The Fox snatches it up. \"Dear Traveler, a voice you have, but wits you are lacking.\"",
        effects: { food: -2 } },
      { label: "Return the compliment, warmly",
        text: "The Fox is so startled that he stays for supper, and eats most of it.",
        effects: { food: -1, allHealth: 1 } },
      { label: "Thank him, pocket the fruit, and say compliments are noted", wise: true,
        text: "The Fox bows and wanders off, a little hurt. The Crow, in the tree, drops you a spare plum to say thank you.",
        effects: { food: 2 } }
    ] },

  { id: "the-boastful-traveler", title: "The Boastful Traveler", biome: "grassland",
    weight: 2,
    moral: "Tell good stories, but don't make claims that are easily challenged.",
    ending: "\"Pretend you are there and leap for us once again.\"",
    stage: { loop: 5, actors: [
      { sprite: "person", path: [[0, 44], [1.5, 44, 14], [2.4, 44], [3, 50], [5, 50]] },
      { sprite: "person", path: [[0, 70]], flip: true },
      { sprite: "band", path: [[0, 10], [2, 22]] }
    ] },
    text: "In the village green, a man back from far lands is bragging that in one city, before many witnesses, he once leapt a distance nobody could come close to. The villagers turn to you. \"You look well traveled too, Traveler. What's the greatest thing you ever did on the road?\"",
    choices: [
      { label: "Claim you once leapt a great river",
        text: "\"Witnesses are not needed,\" says a villager. \"Pretend you are there and leap for us once again.\" You leap. The pond is closer than it looks.",
        effects: { who: "traveler", health: -1 } },
      { label: "Tell a true story, including the part where you got lost", wise: true,
        text: "It's a good story, and nobody can challenge it. The villagers feed you and ask for another.",
        effects: { food: 3, allHealth: 1 } },
      { label: "Challenge the boaster to leap for you",
        text: "He leaps, badly. The crowd turns on you for ruining a good story, and on him for telling it. Nobody offers supper.",
        effects: { food: -1 } }
    ] },

  /* ===== DESERT ===== */

  { id: "jupiter-and-the-camel", title: "Jupiter and the Camel", biome: "desert",
    weight: 3, rescue: true,
    moral: "It is improper to ask for more when we fail to appreciate what we have.",
    ending: "Jupiter cropped the Camel's ears instead.",
    stage: { loop: 4, actors: [
      { sprite: "camel", path: [[0, 48]] },
      { sprite: "bolt", path: [[0, 70, 16]], show: [1.6, 2.1] },
      { sprite: "sparkle", path: [[0, 78, 18]], show: [1.7, 2.3] },
      { sprite: "band", path: [[0, 14]] }
    ] },
    text: "A Camel sits in the dunes, thinking it unfair that bulls and lions have horns and claws and teeth while he has nothing of the kind. He is going to ask Jupiter for horns, and he'd like you to carry the request, since you're going that way. The sky looks like it is listening.",
    choices: [
      { label: "Carry the request to Jupiter",
        text: "Jupiter finds the request ridiculous and crops the Camel's ears as punishment for such foolishness. You also get a very stern look from the sky.",
        effects: { who: "traveler", health: -1 } },
      { label: "Ask the Camel what he can do that no one else can", wise: true, rescue: true,
        text: "He can cross a desert without a drop of water, for days. He had forgotten that. He drops the horn idea, and shares his water with you.",
        effects: { allHealth: 2 } },
      { label: "Ask Jupiter for a few things for yourself too",
        text: "You say a few things for yourself. The sky says nothing, for a long time.",
        effects: {},
        risk: { chance: 0.5, text: "A small bolt singes the hem of your cloak, and {name} jumps a foot in the air.", effects: { health: -2 } } }
    ] },

  { id: "the-fly-and-the-camel", title: "The Fly and the Camel", biome: "desert",
    weight: 3,
    moral: "The burdens of the mind often outweigh the labors of the flesh.",
    ending: "\"I did not notice you were here, and I doubt I will notice once you've gone.\"",
    stage: { loop: 7, actors: [
      { sprite: "palm", path: [[0, 82]] },
      { sprite: "camel", path: [[0, 8], [5, 66]] },
      { sprite: "fly", path: [[0, 6, 12], [5, 64, 12], [5.6, 70, 14]], anim: true },
      { sprite: "band", path: [[0, 92]], flip: true }
    ] },
    text: "You reach an oasis at last, just behind a Camel who is drinking calmly. Then a Fly buzzes out of your hood. \"I've stowed away in your cloak since the dunes,\" she says, wracked with guilt. \"I've taxed your journey for too long. I fear I've made it more tiresome.\" The Camel flicks an ear and keeps drinking.",
    choices: [
      { label: "Scold the Fly for the sneaking about",
        text: "The Fly flits off in tears. Now you notice every itch and every buzz in the oasis. The whole walk feels longer than it did.",
        effects: { allHealth: -1 } },
      { label: "Say, like the Camel, that you hadn't noticed her", wise: true,
        text: "\"You may come or go,\" you tell her. And you mean it. The guilt drains out of both of you, and the water tastes sweet.",
        effects: { allHealth: 2 } },
      { label: "Hurry on, flapping at her",
        text: "In your hurry you leave a water skin on the bank. The Fly rides along anyway.",
        effects: { food: -1 } }
    ] },

  { id: "the-traveler-and-the-truth", title: "The Traveler and the Truth", biome: "desert",
    weight: 3,
    moral: "It's easy to complain when we are sad, but we choose where we focus our attention.",
    ending: "\"When Falsehood is preferred to Truth, people are at their most vile.\"",
    stage: { actors: [
      { sprite: "robed", path: [[0, 64]], flip: true },
      { sprite: "band", path: [[0, 4], [2.5, 40]] }
    ] },
    text: "Alone in the desert, you come across a woman sitting by herself. \"Speak your name,\" you say, and then, \"Why have you left the people to live out here?\" She is the Truth. \"In the times before, lies were few,\" she says. \"Now they are found on the lips of many. When Falsehood is preferred to Truth, people are at their most vile.\" She looks at you. \"What do you say?\"",
    choices: [
      { label: "Agree that the world is full of liars",
        text: "You spend the evening listing them. By the end you both feel worse. The desert agrees with everything.",
        effects: { allHealth: -1 } },
      { label: "Tell her a small lie to cheer her up",
        text: "She sighs. \"You see.\" You feel worse. So does she.",
        effects: { allHealth: -1 } },
      { label: "Tell her you came looking for her, and that some people still do", wise: true,
        text: "She looks at you for a long time, and then she smiles. It's the most honest smile you've ever seen. She gives you a sprig of desert herbs for the road.",
        effects: { aid: 1, allHealth: 1 } }
    ] },

  { id: "the-fox-and-the-goat", title: "The Fox and the Goat", biome: "desert",
    weight: 3, rescue: true,
    moral: "Think things through, and always have a way out.",
    ending: "\"You should have thought it through before jumping into a well, dear Goat!\"",
    stage: { loop: 3, actors: [
      { sprite: "well", path: [[0, 50]] },
      { sprite: "fox", path: [[0, 48, 2], [1, 48, 4], [2, 48, 2]], frame: 0 },
      { sprite: "band", path: [[0, 74]], flip: true }
    ] },
    text: "You're parched from the heat of the day when you hear a voice from a dry desert well. It's a Fox, stuck down there. \"How's the water up there? Down here it's wonderful! Come and have a refreshing drink.\" She sounds a little too pleased. You are very thirsty.",
    choices: [
      { label: "Hop down for a drink",
        text: "The Fox hops from your shoulders to the rim and trots off. \"You should have thought it through before jumping into a well, dear Traveler!\" Getting out takes all afternoon and most of your supper.",
        effects: { food: -1, who: "traveler", health: -1 } },
      { label: "Tie a rope to a rock first and lower the other end", wise: true, rescue: true,
        text: "The rope is anchored, the Fox climbs out, and your way out is already built. She's mildly offended to be rescued fairly. She shows you where the real water is.",
        effects: { allHealth: 2 } },
      { label: "Ask how she got down there in the first place",
        text: "The Fox has no good answer and an increasingly bad temper. You leave her to think about it. She'll be fine.",
        effects: {} }
    ] },

  { id: "the-two-frogs", title: "The Two Frogs", biome: "desert",
    weight: 2,
    moral: "Look before you leap.",
    ending: "\"And what if this dries up? How might we escape such a deep prison?\"",
    stage: { loop: 5, actors: [
      { sprite: "well", path: [[0, 50]] },
      { sprite: "frog", path: [[0, 30], [1.2, 38, 5], [2, 40], [5, 40]] },
      { sprite: "frog", path: [[0, 62]], flip: true },
      { sprite: "band", path: [[0, 10], [2, 20]] }
    ] },
    text: "After a hot summer, a pond has dried up and two Frogs have gone looking for a new home. They have come upon a deep well, as have you, and you're all thirsty. One Frog is about to jump straight in. The other is saying: \"And what if this dries up? How might we escape such a deep prison?\"",
    choices: [
      { label: "Climb down for a good soak",
        text: "It's cool and lovely down there, and the climb back out is only a little undignified. The Frogs applaud from the rim.",
        effects: { allHealth: 1 },
        risk: { chance: 0.7, text: "It is cool, and lovely, and a very long climb back out. {name} takes a tumble on the way.", effects: { health: -2 } } },
      { label: "Lower your water skin on a rope and look before you leap", wise: true,
        text: "Cold, clear water, and you never left the surface. The Frogs nod, and the careful one finds a mudhole nearby with room for two.",
        effects: { allHealth: 2 } },
      { label: "Give up on the well and press on, thirsty",
        text: "A dry afternoon. The Frogs watch you go, still arguing.",
        effects: { allHealth: -1 } }
    ] },

  /* ===== RIVER ===== */

  { id: "the-child-in-the-river", title: "The Child in the River", biome: "river",
    weight: 3, rescue: true,
    moral: "Nobody wants an advisor when the situation calls for a lifeguard.",
    ending: "\"Maybe you could help me now and lecture me later.\"",
    stage: { loop: 6, actors: [
      { sprite: "child", path: [[0, 20, -5], [6, 70, -5]], anim: true },
      { sprite: "splash", path: [[0, 20, -6], [6, 70, -6]], anim: true },
      { sprite: "band", path: [[0, 90], [2, 56]], flip: true }
    ] },
    text: "\"HELP! HELP ME!\" A sudden storm has flooded the creek, and a child who can't swim has fallen in and is being swept along, screaming. You are the only one on the bank. The current is fast and the water is brown and swollen. The child is already past you.",
    choices: [
      { label: "Call out: \"Are you brave or foolish to be in swollen waters?\"",
        text: "The child, spluttering, shouts back, \"Maybe you could help me now and lecture me later!\" By the time you run downstream, the child is blue and exhausted. You get them out, but it is later than it should have been.",
        effects: { allHealth: -1 } },
      { label: "Run alongside and hold out your staff from the bank", wise: true, rescue: true,
        text: "You keep your feet on solid ground and the staff in the water. The child grabs hold and you haul them in. Soaked, safe, and lectured by no one. A grateful family gives you a loaf of bread.",
        effects: { food: 2, allHealth: 1 } },
      { label: "Dive in after the child, no plan", rescue: true,
        text: "You grab the child and the current grabs you both. You make it to a sandbar, coughing and half-drowned, and carry the child to safety.",
        effects: { who: "traveler", health: -2 },
        risk: { chance: 0.4, text: "You grab the child and the current grabs you both. It takes everything you have to reach the bank, and you are chilled to the bone.", effects: { who: "traveler", health: -2, status: "sick" } } }
    ] },

  { id: "the-dog-and-the-ferryman", title: "The Dog and the Ferryman", biome: "river",
    weight: 2,
    moral: "Helping everyone, without asking if they deserve it, may get you called a fool. Say thank you anyway.",
    ending: "\"No need for guilt, it seems. This man is clearly mad from his endless trade.\"",
    stage: { loop: 6, actors: [
      { sprite: "boat", path: [[0, 22, -5], [4, 70, -5], [6, 70, -5]] },
      { sprite: "person", path: [[0, 20, -2], [4, 68, -2], [6, 68, -2]] },
      { sprite: "dog", path: [[0, 27, -2], [4, 75, -2], [6, 75, -2]] },
      { sprite: "band", path: [[0, 10]] }
    ] },
    text: "A Dog stood before this roaring river, perplexed, until a Ferryman took him across for nothing. On the far shore the Dog wondered how to say thank you, but the Ferryman had already rushed back to help another traveler. That's you, standing wide-eyed at the churn. \"Allow me,\" says the Ferryman.",
    choices: [
      { label: "Mutter that he must be mad from his endless trade",
        text: "The Ferryman hears, shrugs, and rows you across anyway. It makes you feel much worse than if he'd argued.",
        effects: { allHealth: -1 } },
      { label: "Thank him, and help him load the next passenger", wise: true,
        text: "The Ferryman is more surprised than he has been in his entire career. He pushes a roll of bandages into your hands as you leave.",
        effects: { aid: 1, allHealth: 1 } },
      { label: "Wade across yourself and spare him the bother",
        text: "The river is cold and opinionated, and you get across.",
        effects: {},
        risk: { chance: 0.4, text: "The river is cold and opinionated. {name} catches a chill.", effects: { status: "sick" } } }
    ] },

  { id: "the-geese-and-the-crane", title: "The Geese and the Crane", biome: "river",
    weight: 2, rescue: true,
    moral: "Possessions and comfort weigh us down when danger approaches.",
    ending: "The Geese honked triumphantly as the hunters moved closer.",
    stage: { loop: 6, actors: [
      { sprite: "reeds", path: [[0, 86]] },
      { sprite: "goose", path: [[0, 50], [3, 52], [6, 50]] },
      { sprite: "goose", path: [[0, 60], [3, 58], [6, 60]], flip: true },
      { sprite: "goose", path: [[0, 70]] },
      { sprite: "crane", path: [[0, 10, 18], [1.6, 38, 0], [6, 38, 0]] },
      { sprite: "band", path: [[0, 14]] }
    ] },
    text: "A Crane lands in a flock of Geese, hissing that hunters are creeping toward them through the reeds. The Geese, stuffed from breakfast and warm in the sun, accuse him of coveting their abundance and chase him off. You can see the hunters from here. You are carrying a heavy pack.",
    companionLines: { crane: "Your own Crane steps up beside him without a word." },
    choices: [
      { label: "Gather up the grain the Geese are too stuffed to eat",
        text: "Your pack is heavier and the hunters are closer. You are slow when everyone bolts, and the Geese go on honking triumphantly.",
        effects: { food: 3 },
        risk: { chance: 0.6, text: "Your pack is heavier and the hunters are closer. You are slow when everyone bolts, and {name} trips in the reeds.", effects: { health: -2 } } },
      { label: "Drop your pack and run through the flock waving your cloak", wise: true, rescue: true,
        text: "Light on your feet, you scatter the Geese just in time. The hunters give up for the day, and you go back for your pack. The Crane gives you a short, dignified nod.",
        effects: { allHealth: 1 } },
      { label: "Hide in the reeds until it's over",
        text: "You keep quiet and the hunters get what they came for. It isn't your fault. It isn't your story either.",
        effects: { allHealth: -1 } }
    ] },

  { id: "the-astronomer", title: "The Astronomer", biome: "river",
    weight: 2, rescue: true,
    moral: "Watch where you are going, as well as the stars.",
    ending: "\"How have you managed to stare so long at what is above, and forget what is happening below?\"",
    stage: { loop: 6, actors: [
      { sprite: "sparkle", path: [[0, 55, 18]], anim: true },
      { sprite: "robed", path: [[0, 22], [2, 50], [2.4, 50, -6], [6, 50, -6]] },
      { sprite: "splash", path: [[0, 50, -6]], show: [2.4, 3.6], anim: true },
      { sprite: "band", path: [[0, 80]], flip: true }
    ] },
    text: "An Astronomer is wandering along the stream at dusk, fixated on the twinkling of one particular star, and heading straight for the water. \"Look!\" she says to you, pointing up. \"You must see this one.\" It is a very good star. The stream is just in front of you both.",
    choices: [
      { label: "Look up at the star with her",
        text: "It's the best star you have ever seen, and you both walk right into the stream. You come out with scrapes and bruises, and nobody has anything wise to say.",
        effects: { who: "traveler", health: -2 } },
      { label: "Shout at her to watch where she's going",
        text: "She ignores you and falls in anyway, now insulted too. You fish her out, and she goes straight back to stargazing.",
        effects: { who: "traveler", health: -1 } },
      { label: "Watch your step, then the stars, and lead her around the stream", wise: true, rescue: true,
        text: "You take a careful look at the ground first, and then admire the star together from a dry bank. She thanks you, and shows you which stars point toward the mountains.",
        effects: { allHealth: 2 } }
    ] },

  /* ===== OCEAN ===== */

  { id: "the-dolphin-and-the-monkey", title: "The Dolphin and the Monkey", biome: "ocean",
    weight: 3,
    moral: "It is unwise to be dishonest towards those lending you assistance.",
    ending: "The Dolphin shook the Monkey off and vanished into the deep.",
    stage: { loop: 6, actors: [
      { sprite: "ship", path: [[0, 88, 9]] },
      { sprite: "dolphin", path: [[0, 76, 4], [5, 42, 4], [6, 42, 4]], flip: true, anim: true },
      { sprite: "traveler", path: [[0, 75, 8], [5, 41, 8], [6, 41, 8]] }
    ] },
    text: "A wave knocks you off the end of the pier, and a Dolphin, thinking you are in need of rescue, scoops you up and swims toward shore. \"Do you know of a village nearby?\" he asks. \"Along the coast?\" The Dolphin knows every fisherman here and has a working relationship with most of them.",
    choices: [
      { label: "Claim you are renowned in the area and settle disputes",
        text: "The Dolphin, who knows every fisherman here, doesn't recognize you. He shakes you off in the shallows and vanishes into the deep. You paddle in, wet and embarrassed.",
        effects: { who: "traveler", health: -2 } },
      { label: "Admit you're just a traveler who fell off the pier", wise: true,
        text: "\"Honesty,\" says the Dolphin. \"Rare, from a passenger.\" He carries you to a beach near a real village and herds a few fish your way.",
        effects: { food: 3, allHealth: 1 } },
      { label: "Say nothing and hope he doesn't ask again",
        text: "He asks again. You confess, eventually. He drops you in the shallows, unimpressed, and you swim the rest.",
        effects: { allHealth: -1 },
        risk: { chance: 0.3, text: "He asks again. You confess, eventually. He drops you in the shallows, and {name} swallows a lot of seawater.", effects: { health: -1, status: "sick" } } }
    ] },

  { id: "the-driftwood", title: "The Driftwood", biome: "ocean",
    weight: 3,
    moral: "Things seen from a distance are often much less than they seem.",
    ending: "\"We waited all this time only to watch a stick wash ashore!\"",
    stage: { loop: 7, actors: [
      { sprite: "ship", path: [[0, 86, 9], [3, 70, 7]], show: [0, 3] },
      { sprite: "driftwood", path: [[3, 70, 5], [6, 52, 1], [7, 52, 1]], show: [3, 7] },
      { sprite: "band", path: [[0, 22]] }
    ] },
    text: "Walking along the coast, you and another traveler spot a large ship far out on the water. \"Let's wait and watch it pull into harbor!\" says your companion, already sitting down. The ship gets smaller, the longer you look at it.",
    choices: [
      { label: "Sit down and wait to watch it come in",
        text: "It gets smaller. Then smaller still. The wind finally brings it to shore. \"We waited all this time only to watch a stick wash ashore!\" The afternoon, and your lunch, are gone.",
        effects: { food: -1, allHealth: -1 } },
      { label: "Walk down to the water for a closer look", wise: true,
        text: "A stick. A very good stick, as it turns out, and you find shellfish on the way down. It makes a fine fire.",
        effects: { food: 1, allHealth: 1 } },
      { label: "Signal to the ship with your lantern",
        text: "You wave at it for an hour. It does not wave back. It is not a ship, and has not been one for some time.",
        effects: { allHealth: -1 } }
    ] },

  { id: "the-shepherd-and-the-sea", title: "The Shepherd and the Sea", biome: "ocean",
    weight: 3,
    moral: "Try again if you're unhappy, but not just because the sea invites you.",
    ending: "\"Or are you simply hungry for more dates?\"",
    stage: { actors: [
      { sprite: "goat", path: [[0, 20]], anim: true },
      { sprite: "goat", path: [[0, 30]], flip: true },
      { sprite: "person", path: [[0, 44]] },
      { sprite: "band", path: [[0, 80]], flip: true }
    ] },
    text: "A Shepherd stands on the shore with his flock, glaring at a very calm sea. Years ago he sold everything to ship dates to a merchant city, and a storm took the lot. Now the sea gently pats the sand, inviting him to try again. He turns to you. \"Traveler. You've seen the world. Should I go?\"",
    choices: [
      { label: "Tell him to sell up and sail: fortune favors the bold",
        text: "He sells the flock by morning and sails by noon. Later you hear that the sea got his dates again.",
        effects: { allHealth: -1 } },
      { label: "Ask him if he is unhappy with the flock", wise: true,
        text: "He thinks about it a long time, which is more than the sea expected, and decides he isn't. He pays you in dates for the question.",
        effects: { food: 3, allHealth: 1 } },
      { label: "Tell him the sea is only hungry for more dates",
        text: "He laughs, then stops laughing, then spends the evening telling you exactly what happened to his dates.",
        effects: { allHealth: -1 } }
    ] },

  /* ===== MOUNTAIN ===== */

  { id: "the-lion-and-the-fox", title: "The Lion and the Fox", biome: "mountain",
    unlocks: "fox", weight: 3, danger: true,
    moral: "Cleverness recognizes itself. Be wary of powerful summons.",
    ending: "\"I see the prints of many a beast entering, yet none appear to leave.\"",
    stage: { loop: 6, actors: [
      { sprite: "rock", path: [[0, 16]] },
      { sprite: "lion", path: [[0, 26]] },
      { sprite: "fox", path: [[0, 92], [2, 60], [4, 60], [5, 80]], flip: true, turnAt: 4 },
      { sprite: "band", path: [[0, 96], [2, 70]], flip: true }
    ] },
    text: "An old Lion has summoned every animal in the mountains to his cave to pay respects to his legacy. A Fox stops at the entrance, curious. The Lion calls from the dark, \"You must have traveled far. Do come in and rest.\" Then he spots you. \"You too, Traveler. Rest your feet.\"",
    companionLines: { fox: "Your own Fox is already standing well back." },
    choices: [
      { label: "Go in and rest your feet",
        text: "The Lion is a very gracious host, right up until you stop being useful. You leave very quickly.",
        effects: { allHealth: 1 },
        risk: { chance: 0.6, text: "The Lion gets up. You leave very quickly, and {name} is scraped up in the scramble.", effects: { health: -2, status: "injured" } } },
      { label: "Look at the prints at the entrance first, and decline politely", wise: true,
        text: "Plenty of paw prints going in, none at all coming out. The Fox gives you a professional nod, and points out a safer path around the mountain.",
        effects: { allHealth: 1 } },
      { label: "Bring the Lion a gift of food, but wait outside", cost: { food: 2 },
        text: "The Lion keeps the gift and keeps the invitation. You stay outside, and it's a very long, tense afternoon.",
        effects: { allHealth: -1 } }
    ] },

  { id: "eagle-and-the-crow", title: "The Eagle and the Crow", biome: "mountain",
    weight: 3, rescue: true, danger: true,
    moral: "Some will return to their base nature if the opportunity allows for it.",
    ending: "The Eagle and the Crow enjoyed a nice meal together.",
    stage: { loop: 6, actors: [
      { sprite: "rock", path: [[0, 60]] },
      { sprite: "rock", path: [[0, 70]] },
      { sprite: "eagle", path: [[0, 4, 18], [3, 50, 20], [6, 96, 18]], anim: true },
      { sprite: "tortoise", path: [[0, 4, 13], [3, 50, 15], [6, 96, 13]] },
      { sprite: "crowFly", path: [[0, 90, 22], [3, 60, 20], [6, 98, 22]], flip: true, anim: true },
      { sprite: "band", path: [[0, 16]] }
    ] },
    text: "On a rocky outcrop, a Tortoise has asked an Eagle for a lift over the rocks, and the Eagle, having nothing better to do, has taken him by the shell. A Crow flies up alongside: \"Eagle, my good friend, in your talons is a rare delicacy. If you agree to share, I can show you how to bash the shell on the rocks below.\" You are the only one who can see all this. The Eagle looks down at you, thinking it over.",
    companionLines: { tortoise: "Your own Tortoise has gone very quiet inside his shell." },
    choices: [
      { label: "Offer the Crow your food to look the other way", cost: { food: 2 }, rescue: true,
        text: "The Crow takes the snack and keeps talking. The opportunity is still there, so the Eagle drops the Tortoise onto a soft patch of moss. Close enough, this time.",
        effects: {} },
      { label: "Shout up that everyone on the mountain is watching, so he'd better set him down", wise: true, rescue: true,
        text: "Nobody likes an audience. The Eagle sets the Tortoise gently on the rocks, and the Crow flaps off in a huff. The Tortoise thanks you, very slowly.",
        effects: { allHealth: 1 } },
      { label: "Look away",
        text: "When you look back, only the Eagle and the Crow are there, looking pleased. You decide the Tortoise got away. You decide this firmly.",
        effects: { allHealth: -1 } }
    ] },

  { id: "the-north-wind-and-the-sun", title: "The North Wind and the Sun", biome: "mountain",
    weight: 3,
    moral: "A lighter touch can be more powerful than brute strength.",
    ending: "The traveler bundled up tighter against the wind, then bathed in the stream when the Sun came out.",
    stage: { loop: 7, actors: [
      { sprite: "wind", path: [[0, 82, 12]], flip: true, anim: true, show: [0, 3.5] },
      { sprite: "wind", path: [[0, 88, 6]], flip: true, anim: true, show: [0.5, 3.5] },
      { sprite: "band", path: [[0, 8], [7, 56]] }
    ] },
    text: "On the mountain road, the North Wind and the Sun are holding a contest: whoever strips a traveler of their cloak first is the stronger. The traveler, as it turns out, is you. The North Wind has the first go, howling and freezing.",
    choices: [
      { label: "Push on through the wind with your head down",
        text: "Brute force against brute force. You make good time, and lose all feeling in your ears.",
        effects: { allHealth: -2 } },
      { label: "Bundle up tighter and wait for the Sun", wise: true,
        text: "The Wind grows weary. The Sun, rested behind a cloud, comes out so warm that you all go and bathe in a nearby stream.",
        effects: { allHealth: 2 } },
      { label: "Take your cloak off right away to end it",
        text: "Nobody wins, and you are very cold. {name} catches a chill.",
        effects: { status: "sick" } }
    ] }
];


/* ---------- 6. ENCOUNTERS ----------
   Everyday things on the road. They don't go in the Journal.
   Many of them are RISKY: a choice with a "risk" might go wrong. Some are
   safe but cost a little food. Change the chance numbers to tune difficulty
   (or use SETTINGS.riskMultiplier to scale them all at once).
   biomes:  which lands they can happen in ("all" = everywhere)
   prop:    a sprite shown beside your band (optional)
   danger:  true = the Fox can talk you out of it
   ------------------------------------------- */

const ENCOUNTERS = [
  { id: "berries", title: "Berry Bushes", biomes: ["grassland", "river", "mountain"], weight: 3, prop: "bush",
    text: "A bush heavy with berries. They look like the friendly kind.",
    choices: [
      { label: "Pick as many as you can", text: "Your pockets are purple, but full.", effects: { food: [2, 4] } },
      { label: "Eat some right now", text: "Delicious. Everyone perks up.", effects: { food: 1, allHealth: 1 } }
    ] },

  { id: "mushrooms", title: "A Ring of Mushrooms", biomes: ["grassland", "river", "mountain"], weight: 3, prop: "mushroom",
    text: "A ring of mushrooms. Some are plain and brown. Some are spotted and look very pleased with themselves.",
    choices: [
      { label: "Gather them all", text: "A big, varied haul.", effects: { food: 4 },
        risk: { chance: 0.35, text: "One of the spotted ones was not friendly. {name} is sick.", effects: { food: 2, status: "sick" } } },
      { label: "Only the plain brown ones", text: "Boring, safe, edible.", effects: { food: 2 },
        risk: { chance: 0.08, text: "Even a plain brown one can lie. {name} feels queasy.", effects: { food: 1, status: "sick" } } },
      { label: "Leave them be", text: "The spotted ones look disappointed.", effects: {} }
    ] },

  { id: "herbs", title: "Healing Herbs", biomes: "all", weight: 2, prop: "herbs",
    text: "A patch of healing herbs grows beside the path.",
    choices: [
      { label: "Gather them for later", text: "You tuck them into your pack.", effects: { aid: 1 } },
      { label: "Brew a tea right now", text: "Bitter, but everyone feels better. Whoever was unwell is on the mend.", effects: { cure: true, allHealth: 1 } }
    ] },

  { id: "quiet", title: "A Quiet Stretch", biomes: "all", weight: 2,
    text: "The road is quiet for a while. Nothing tries to eat you. It's lovely.",
    choices: [
      { label: "Keep walking", text: "You make good time.", effects: {} },
      { label: "Take a long break and a snack", text: "Feet up, snack out.", effects: { food: -1, allHealth: 2 } }
    ] },

  { id: "hedge", title: "Thorny Hedge", biomes: ["grassland"], weight: 2, prop: "bush", danger: true,
    text: "A thick, thorny hedge blocks the road.",
    choices: [
      { label: "Push straight through", text: "Scratched, but through.", effects: { allHealth: -1 },
        risk: { chance: 0.4, text: "The hedge wins this round. {name} is cut up by the thorns.", effects: { health: -2, status: "injured" } } },
      { label: "Go the long way around", text: "It takes ages. You eat while you walk.", effects: { food: -1 } }
    ] },

  { id: "field", title: "A Gleaned Field", biomes: ["grassland"], weight: 2,
    text: "An old field with a little wheat still standing at the edges.",
    choices: [
      { label: "Gather the leftovers", text: "Enough for a loaf, more or less.", effects: { food: [2, 3] } },
      { label: "Nap in the stubble", text: "Scratchy, but restful.", effects: { allHealth: 1 } }
    ] },

  { id: "heat", title: "Midday Heat", biomes: ["desert"], weight: 4, prop: "cactus", danger: true,
    text: "The midday sun is fierce. The sand shimmers, and so do you.",
    choices: [
      { label: "Press on", text: "You keep going. It is very hot.", effects: { allHealth: -2 } },
      { label: "Wait it out in the shade of a dune", text: "You wait for the heat to pass, snacking to keep your spirits up.", effects: { food: -1, allHealth: -1 } }
    ] },

  { id: "oasis", title: "A Tiny Oasis", biomes: ["desert"], weight: 2, prop: "palm",
    text: "A palm tree, a little shade, and a pool of real water.",
    choices: [
      { label: "Drink and rest", text: "The best water you have ever tasted.", effects: { allHealth: 2 } },
      { label: "Pick dates", text: "The palm is generous.", effects: { food: 3 } }
    ] },

  { id: "sandstorm", title: "Sandstorm", biomes: ["desert"], weight: 2, danger: true,
    text: "A wall of sand is rolling across the dunes toward you.",
    choices: [
      { label: "Hunker down and cover up", text: "It passes over. Sand is now in everything.", effects: { allHealth: -1 } },
      { label: "Try to outrun it", text: "You outrun it. Mostly.", effects: {},
        risk: { chance: 0.5, text: "You do not outrun it. {name} takes a tumble in the blowing sand.", effects: { health: -2, status: "injured" } } }
    ] },

  { id: "fishing", title: "A Good Fishing Spot", biomes: ["river", "ocean"], weight: 3, prop: "fish",
    text: "A quiet stretch of water. Fish flick their tails just under the surface.",
    choices: [
      { label: "Fish for a while", text: "You sit and fish. Some bite, some don't.", effects: { food: [1, 6] } },
      { label: "Wade in and grab one", text: "Fast hands! A fine fish.", effects: { food: 3 },
        risk: { chance: 0.4, text: "The fish are faster. {name} gets soaked and catches a chill.", effects: { status: "sick" } } },
      { label: "Not today", text: "The fish carry on, relieved.", effects: {} }
    ] },

  { id: "stones", title: "Stepping Stones", biomes: ["river"], weight: 2, prop: "rock", danger: true,
    text: "The path crosses the river on a line of slippery stepping stones.",
    choices: [
      { label: "Hop across carefully", text: "Hop, hop, hop. Dry feet!", effects: {},
        risk: { chance: 0.3, text: "One stone wobbles. {name} slips and twists an ankle.", effects: { health: -2, status: "injured" } } },
      { label: "Walk upstream to a shallow ford", text: "A long detour. You snack on the way.", effects: { food: -1 } }
    ] },

  { id: "cloudy-water", title: "Cloudy Water", biomes: ["river", "desert"], weight: 1, danger: true,
    text: "You're thirsty, and the only water here looks cloudy.",
    choices: [
      { label: "Drink it anyway", text: "It was fine! Refreshing, even.", effects: { allHealth: 1 },
        risk: { chance: 0.45, text: "It was not fine. {name} is sick.", effects: { status: "sick" } } },
      { label: "Go thirsty until you find better", text: "Dry mouths all round.", effects: { allHealth: -1 } }
    ] },

  { id: "tidepools", title: "Tide Pools", biomes: ["ocean"], weight: 3, prop: "rock",
    text: "Tide pools full of shellfish, seaweed and one very busy crab.",
    choices: [
      { label: "Gather shellfish", text: "A salty feast.", effects: { food: [2, 4] } },
      { label: "Bother the crab", text: "The crab is unimpressed.", effects: {},
        risk: { chance: 0.5, text: "The crab pinches {name}. It seems fair.", effects: { health: -1 } } }
    ] },

  { id: "squall", title: "Sudden Squall", biomes: ["ocean"], weight: 2, danger: true,
    text: "A squall blows in off the sea, all wind and sideways rain.",
    choices: [
      { label: "Shelter behind the rocks", text: "Cold and cramped, but dry-ish.", effects: { allHealth: -1 } },
      { label: "Keep walking the beach", text: "Wet, but you cover ground.", effects: {},
        risk: { chance: 0.4, text: "Soaked through. {name} catches a chill.", effects: { status: "sick" } } }
    ] },

  { id: "scree", title: "Loose Scree", biomes: ["mountain"], weight: 3, prop: "rock", danger: true,
    text: "The path crosses a steep slope of loose stones.",
    choices: [
      { label: "Climb straight across", text: "Quick and only slightly terrifying.", effects: {},
        risk: { chance: 0.4, text: "The stones slide. {name} goes with them, briefly.", effects: { health: -2, status: "injured" } } },
      { label: "Take the slow switchbacks", text: "Slow and steady. The Tortoise would approve.", effects: { food: -1, allHealth: -1 } }
    ] },

  { id: "cold", title: "Cold Wind", biomes: ["mountain"], weight: 2, danger: true,
    text: "A cold wind comes whistling down from the peaks.",
    choices: [
      { label: "Huddle together", text: "Warmer together. Mostly.", effects: { allHealth: -1 } },
      { label: "Build a quick fire and eat", text: "Toasty, and a little poorer in food.", effects: { food: -1, allHealth: 1 } }
    ] },

  { id: "view", title: "A Wonderful View", biomes: ["mountain", "ocean"], weight: 1,
    text: "The trail opens onto a view so wide you can see the whole journey behind you.",
    choices: [
      { label: "Stop and admire it", text: "You can see the grassland from here. It looks very small.", effects: { allHealth: 1 } },
      { label: "Hurry along", text: "Views are for people with time.", effects: {} }
    ] },

  /* ---- more risky situations (added in version 2) ---- */

  /* GRASSLAND */
  { id: "wasps", title: "A Honeyed Hollow", biomes: ["grassland"], weight: 2, prop: "bush", danger: true,
    text: "A hollow tree is dripping with honey. It is also humming. Loudly.",
    choices: [
      { label: "Smoke them out and take the honey", text: "A smoky, sticky success. The honey is wonderful.", effects: { food: 4 },
        risk: { chance: 0.3, text: "The wasps are not fooled by smoke. {name} is stung several times.", effects: { food: 1, health: -2 } } },
      { label: "Grab a handful and run", text: "Fast hands, faster feet. Sticky fingers.", effects: { food: 2 },
        risk: { chance: 0.5, text: "The whole hollow gives chase. {name} is stung several times.", effects: { health: -2 } } },
      { label: "Admire the honey from far away", text: "You admire it. It admires you back, in a threatening way.", effects: {} }
    ] },

  { id: "bog", title: "The Boggy Bit", biomes: ["grassland"], weight: 2, danger: true,
    text: "The path ahead dips into a bog. Tufts of grass make a wobbly trail across it.",
    choices: [
      { label: "Cut straight across", text: "Squelch, squelch, squelch. You are across.", effects: {},
        risk: { chance: 0.4, text: "Up to the knees in mud. {name} gets out, but your food bag floats off.", effects: { food: -2, health: -1 } } },
      { label: "Hop the grass tufts", text: "You hop like a hare. Nobody has ever looked so proud.", effects: {},
        risk: { chance: 0.25, text: "One tuft was only a hat of grass. {name} sinks in up to the waist.", effects: { health: -2 } } },
      { label: "Walk all the way around", text: "A long walk. You snack as you go.", effects: { food: -1 } }
    ] },

  { id: "empty-camp", title: "An Empty Camp", biomes: ["grassland", "river"], weight: 2, prop: "campfire", danger: true,
    text: "An abandoned camp. A pot of stew is still warm. Nobody is around, and nobody answers when you call.",
    choices: [
      { label: "Eat the stew", text: "Warm, thick and delicious. Everyone has seconds.", effects: { food: 2, allHealth: 1 },
        risk: { chance: 0.35, text: "The stew was perhaps a day or two older than it looked. {name} is sick.", effects: { status: "sick" } } },
      { label: "Take only the sealed bread", text: "Bread is bread.", effects: { food: 2 } },
      { label: "Leave everything and move on", text: "A quiet and tidy conscience.", effects: {} }
    ] },

  { id: "goose-bridge", title: "The Goose on the Bridge", biomes: ["grassland", "river"], weight: 2,
    text: "A very large goose stands in the middle of a very small bridge. It looks you up and down.",
    choices: [
      { label: "Shoo it off", text: "The goose steps aside, offended, and honks at your back.", effects: {},
        risk: { chance: 0.5, text: "The goose did not shoo. {name} is chased all the way off the bridge.", effects: { health: -1 } } },
      { label: "Offer it some food", cost: { food: 1 }, text: "The goose accepts the toll with great dignity and steps aside.", effects: {} },
      { label: "Wait until it gets bored", text: "It doesn't. But eventually you do, and you wade across.", effects: { allHealth: -1 } }
    ] },

  /* DESERT */
  { id: "scorpion", title: "Something in the Boot", biomes: ["desert"], weight: 2, danger: true,
    text: "You shake out a boot. Something shakes out of it. It has a tail, and it is not pleased.",
    choices: [
      { label: "Flick it away with a stick", text: "It scuttles off, insulted.", effects: {},
        risk: { chance: 0.2, text: "It does not flick. {name} is stung.", effects: { health: -2, status: "sick" } } },
      { label: "Stomp on it", text: "Stomp! It goes quickly. Nobody feels very good about it.", effects: { allHealth: -1 },
        risk: { chance: 0.4, text: "Stomp! It was faster. {name} is stung.", effects: { health: -2, status: "sick" } } },
      { label: "Pack up and move away from the spot", text: "You leave the scorpion its boot. Nothing else is lost.", effects: { allHealth: -1 } }
    ] },

  { id: "mirage", title: "A Shimmering Lake", biomes: ["desert"], weight: 2,
    text: "A big, blue lake shimmers at the foot of the next dune. It wasn't there a moment ago.",
    choices: [
      { label: "Hurry toward it", text: "It's sand. Sand all the way down. You walk a long way for nothing.", effects: { allHealth: -1, food: -1 },
        risk: { chance: 0.3, text: "It's a real pond, small and muddy and wonderful. Everyone drinks and rests.", effects: { allHealth: 2, food: 1 } } },
      { label: "Check by throwing a stone at it", text: "The stone lands on sand. You keep your strength. Your pride's a little bruised.", effects: { allHealth: -1 } },
      { label: "Ignore it and keep on", text: "You walk on. It follows you for an hour, then gets bored.", effects: {} }
    ] },

  { id: "dry-gully", title: "The Dry Gully", biomes: ["desert"], weight: 2, danger: true,
    text: "Dark clouds are piling up over the far hills. A dry gully makes an easy road through the dunes.",
    choices: [
      { label: "Take the gully, quickly", text: "A smooth road. Not a drop falls.", effects: { allHealth: 1 },
        risk: { chance: 0.35, text: "A wall of water comes down the gully from the hills! {name} clings to a rock while it rushes past, and you lose some food.", effects: { food: -2, health: -2, status: "injured" } } },
      { label: "Take the ridge instead", text: "A long, rocky walk, and a view of the clouds going somewhere else.", effects: { allHealth: -1 } }
    ] },

  /* RIVER */
  { id: "raft", title: "An Abandoned Raft", biomes: ["river"], weight: 2, danger: true,
    text: "An old raft is tied up at the bank, and the river runs the way you're going. It looks only a little rotten.",
    choices: [
      { label: "Ride it downstream", text: "A lazy, lovely float. Everyone gets a rest and a bit of sun.", effects: { allHealth: 2 },
        risk: { chance: 0.4, text: "The raft comes apart on a snag. Everyone swims for it, and {name} loses some food in the water.", effects: { food: -3, status: "sick" } } },
      { label: "Poke at it, then walk on", text: "It sags when you poke it. You made the right choice.", effects: {} }
    ] },

  { id: "mud-bank", title: "The Mussel Bank", biomes: ["river"], weight: 2, prop: "fish",
    text: "A deep, sticky mud bank. Mussels shine at the edge of the water.",
    choices: [
      { label: "Wade in and gather them", text: "Squelchy, but a good haul.", effects: { food: 4 },
        risk: { chance: 0.4, text: "{name} gets stuck in the mud, and twists a knee getting out.", effects: { food: 2, health: -2, status: "injured" } } },
      { label: "Reach with a long stick from firm ground", text: "Fewer, but safely yours.", effects: { food: 2 } },
      { label: "Not worth the mud", text: "The mud is relieved.", effects: {} }
    ] },

  { id: "rotten-bridge", title: "The Plank Bridge", biomes: ["river"], weight: 2, danger: true,
    text: "A plank bridge over a fast river. About one plank in three is missing, and the others look tired.",
    choices: [
      { label: "Run across", text: "You made it! Your heart makes it a moment later.", effects: {},
        risk: { chance: 0.5, text: "A plank snaps. {name} falls through and lands in the river.", effects: { health: -2, status: "injured" } } },
      { label: "Test each plank before you step", text: "Slow, careful, and perfectly fine.", effects: { food: -1 },
        risk: { chance: 0.1, text: "Even a tested plank can be a liar. {name} drops through.", effects: { health: -2 } } },
      { label: "Search for another way across", text: "Hours later, you find a fine ford. You eat while you walk.", effects: { food: -2 } }
    ] },

  /* OCEAN */
  { id: "jellyfish", title: "The Jellyfish Shallows", biomes: ["ocean"], weight: 2, danger: true,
    text: "The shallows are full of pale, drifting jellyfish, and the rock pools beyond are shining.",
    choices: [
      { label: "Wade straight through", text: "You pick your way between them. A tingle, no more.", effects: { food: 2 },
        risk: { chance: 0.45, text: "The jellyfish find {name}. It stings a great deal.", effects: { health: -2, status: "sick" } } },
      { label: "Pick a path over the dry rocks", text: "Slow, rocky, and dry.", effects: { food: 1 },
        risk: { chance: 0.15, text: "A rock is slippery. {name} takes a tumble.", effects: { health: -1 } } },
      { label: "Leave them to their business", text: "The jellyfish drift on, serenely.", effects: {} }
    ] },

  { id: "tide", title: "The Rising Tide", biomes: ["ocean"], weight: 2, prop: "fish", danger: true,
    text: "The tide is on its way in, but the sand flats are covered in mussels, and the way ahead gets narrower by the minute.",
    choices: [
      { label: "Gather mussels quickly", text: "A quick, sandy haul, and you're clear in time.", effects: { food: 4 },
        risk: { chance: 0.4, text: "The tide comes in faster than you thought. You wade out with some food missing, and {name} is chilled.", effects: { food: -2, status: "sick" } } },
      { label: "Cross the flats at once", text: "Dry boots and no snacks.", effects: {} },
      { label: "Wait on high ground for the tide to turn", text: "A long, cold, boring wait.", effects: { allHealth: -1 } }
    ] },

  { id: "sea-cave", title: "The Sea Cave", biomes: ["ocean"], weight: 2, prop: "rock", danger: true,
    text: "A sea cave in the cliffs, with something shiny winking from inside. The sea breathes in and out of the entrance.",
    choices: [
      { label: "Go in for the shiny thing", text: "A real find: a crate of tinned fish, washed in by some storm.", effects: { food: 4, aid: 1 },
        risk: { chance: 0.4, text: "A surge fills the cave. {name} scrabbles out, bruised, and you leave a bit of food behind.", effects: { food: -1, health: -2, status: "injured" } } },
      { label: "Look from the entrance only", text: "It's a bottle. Probably. It winks at you for a mile.", effects: {} }
    ] },

  /* MOUNTAIN */
  { id: "marmots", title: "Marmots", biomes: ["mountain"], weight: 2, danger: true,
    text: "A family of marmots watches your food pack from a rock. They are plump, and very, very patient.",
    choices: [
      { label: "Share a little food", text: "The marmots whistle thanks. It sounds like a very small fanfare.", effects: { food: -1 } },
      { label: "Guard the pack all night", text: "A long night, but nobody touches anything.", effects: { allHealth: -1 },
        risk: { chance: 0.4, text: "You nod off. By morning, the marmots are plumper, and you are less fed.", effects: { food: -3 } } },
      { label: "Leave a decoy pack full of pebbles", text: "The marmots study the decoy for an hour, with respect. You are long gone.", effects: {},
        risk: { chance: 0.3, text: "The marmots can tell pebbles from pasta. They take a bit of everything.", effects: { food: -2 } } }
    ] },

  { id: "rope-bridge", title: "The Rope Bridge", biomes: ["mountain"], weight: 2, danger: true,
    text: "A rope bridge sways across a deep gorge. It has been here a long time. So has the rope.",
    choices: [
      { label: "Cross one at a time", text: "One by one, you all cross. The bridge makes noises you'll remember.", effects: {},
        risk: { chance: 0.2, text: "A rope snaps under {name}, who catches the rail and gets across, but not unscathed.", effects: { health: -2, status: "injured" } } },
      { label: "Cross quickly, all together", text: "Everyone pounds across at once. The bridge is not delighted.", effects: {},
        risk: { chance: 0.45, text: "The bridge sags. {name} dangles by one hand before the others pull them over.", effects: { health: -2, status: "injured" } } },
      { label: "Climb round the gorge the long way", text: "Two hours and a lot of switchbacks later, you're across.", effects: { food: -1, allHealth: -1 } }
    ] },

  { id: "thin-ice", title: "The Frozen Tarn", biomes: ["mountain"], weight: 2, danger: true,
    text: "A frozen mountain lake lies right across your path. Going around would take most of the day.",
    choices: [
      { label: "Cross the ice", text: "Crunch, creak, crunch. The ice holds.", effects: {},
        risk: { chance: 0.35, text: "The ice cracks. {name} goes through up to the waist, and you're all quite shaken.", effects: { health: -2, status: "sick" } } },
      { label: "Test the ice with a long stick first", text: "Tap, tap, tap. Safe enough, in the end.", effects: { allHealth: -1 },
        risk: { chance: 0.1, text: "The ice is thin at the far edge. {name} gets a boot wet and a chill.", effects: { status: "sick" } } },
      { label: "Walk all the way around", text: "A long, cold walk, and a lot of snacks.", effects: { food: -1, allHealth: -1 } }
    ] }
];


/* ---------- 7. THE OLD TORTOISE (a guest) AND NIGHT VISITORS ----------
   A GUEST travels with you for a while but is not a companion: no
   companion slot, no perk. This block holds the words for the Old
   Tortoise. Lines marked VERBATIM are Josef's own words: don't reword.
   The numbers are in SETTINGS above.
   --------------------------------------------------------------------- */

const OLD_TORTOISE = {
  name: "Old Tortoise",
  sprite: "oldTortoise",

  // The notice board in the desert village (last desert day only).
  notice: {
    title: "The Village Notice Board",
    text: "A village of camps spreads out beside an oasis: tall, elegant tents with pennants on top, and palms along the water. By the path stands a notice board. One notice reads: \"Tortoise requests escort to river across desert. Great company!\" Beside the board, an extremely old tortoise waits, very slowly.",
    stage: { props: false, actors: [
      { sprite: "oasisPool", path: [[0, 39]], lift: -7 },
      { sprite: "palm", path: [[0, 15]] },
      { sprite: "palm", path: [[0, 40]], flip: true },
      { sprite: "fancyTent", path: [[0, 8.5]] },
      { sprite: "fancyTent", path: [[0, 18.5]] },
      { sprite: "noticeBoard", path: [[0, 32]] },
      { sprite: "oldTortoise", path: [[0, 46]] },
      { sprite: "band", path: [[0, 94]], keepInside: true }
    ] },
    accept: "Offer to escort him",
    acceptText: "You take the notice down. The Old Tortoise looks at you for a long moment. \"Ah... good... good. I will meet you... at dawn. I am... very good company. You will see.\"",
    decline: "Leave the notice and walk on",
    declineText: "You leave the notice where it hangs. The Old Tortoise watches you go, slowly, as he does everything."
  },

  joinText: "At dawn, the Old Tortoise is waiting by the path, just as he said. He falls in behind you. It will be slow going.",

  taleIntroFirst: "At camp, the Old Tortoise settles down beside the fire. \"Let me... tell you... a story,\" he says, slowly. \"It is called... {title}.\"",
  taleIntroSecond: "At camp, the Old Tortoise picks up the story where he left off. \"Now... where was I... ah, yes.\"",
  taleIntroRiverFirst: "By the river, the Old Tortoise settles down. \"One more... story,\" he says, slowly. \"It is called... {title}.\"",
  taleIntroRiverSecond: "The Old Tortoise goes on with the story from last night. \"Now... where was I... ah, yes.\"",
  taleDone: "\"...and that... is the end.\" The tale is saved in your Journal, under Tortoise Tales.",
  taleToBeContinued: "\"...to be continued...\" he says, and slowly closes his eyes.",
  taleHalfLost: "The rest of the story stays with him. A tale heard only halfway is not saved.",

  // Morning of his second day: keep going, or part ways.
  morningChoice: {
    title: "Day {day}: Still the Desert",
    text: "Morning in the desert. The Old Tortoise blinks at you, slowly. \"Shall we... go on together?\" he asks. \"I have not... finished... my story.\""
  },
  keepGoing: "Keep going with the Old Tortoise",
  partEarly: "Part ways here",
  partEarlyText: "You say goodbye. The Old Tortoise nods, slowly, and turns back toward the village, to wait. You go on to the river.",

  // His third day: the river.
  riverArrive: {
    title: "Day {day}: The River",
    text: "On his third day with you, the Old Tortoise finally reaches the river. Reeds, frogs, and a great deal of water. He looks at the water for a long time. You can move on, or camp nearby and listen to more of his stories. Staying costs a day and supper, and staying still can attract visitors at night."
  },
  riverMorning: {
    title: "Day {day}: By the River",
    text: "Morning by the river. The Old Tortoise is still here. \"There are... more stories,\" he says, slowly. \"If you have... the time.\""
  },
  moveOn: "Move on",
  campNear: "Camp nearby and listen to his stories",
  goodbye: "I think I forgot something back at that village. Oh no...",   // VERBATIM
  goodbyeIntro: "You say goodbye to the Old Tortoise. He thinks for a while, then says, slowly:",
  stayDayText: "You spend the day camped by the river with the Old Tortoise. It is slow, and pleasant.",

  supperLine: "The Old Tortoise eats his supper too.",
  hungryGuest: "There wasn't enough supper for the Old Tortoise.",
  headerTag: "with the Old Tortoise"
};

// NIGHT VISITORS: who might come to a camp at night. Right now only the
// wolves, and only on nights camped by the river with the Old Tortoise.
// To add another visitor later, add it to this list with its own words.
const NIGHT_VISITORS = [
  { id: "wolves", name: "Wolves", sprite: "wolf",
    title: "Wolves in the Night",
    textOne: "A wolf pads into the edge of the firelight and stares at the camp.",
    textMany: "A pack of {n} wolves pads into the edge of the firelight and stares at the camp.",
    quiet: "The night by the river is quiet. Nothing comes prowling.",
    food: "Throw them food",
    foodText: "You toss food out past the firelight. The wolves snap it up and trot away into the dark.",
    foodTooLittle: "Throw them food (not enough food)",
    torch: "Fight with a torch",
    torchText: "You pull a burning branch from the fire and wave it. The wolves think better of it and slink away.",
    torchHurt: "You wave the torch, but a wolf darts in and bites {name} before the pack gives up.",
    noTorch: "Fight without a torch",
    noTorchText: "You shout, stamp and swing sticks. The wolves back off.",
    noTorchHurt: "You shout and swing sticks, but a wolf gets past and bites {name} before the pack gives up."
  }
];

// Camp action on nights by the river: building a fire gives you a torch.
const RIVER_FIRE = {
  label: "Build a fire with the Old Tortoise",
  done: "You and the Old Tortoise build a fire. Slowly. There will be a torch handy if anything comes."
};
