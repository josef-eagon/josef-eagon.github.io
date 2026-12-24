# Fable Quest (version 0.1.6)

A small pixel-art journey game built from Josef Eagon's fables (@josefeagon).
The Traveler sets out on a 10-day quest to find the stories that go untold.
Every fable you meet is a little scene where **you, the Traveler, take part** and
make a choice. Make the **wise choice** and you **learn** the fable: it goes into your
**Journal** with its lesson, and **companions** it unlocks can join later journeys.
Make a different choice and the story plays out the cautionary way; you've only
**seen** it, and it can come back so you can try again.

It's made with [p5.js](https://p5js.org) and runs entirely in the browser,
so it works on a static site like GitHub Pages: no server, no accounts, and
no internet calls. Mouse, keyboard (number keys and Enter) and phone taps all work.

## Run it on your computer

Browsers won't load some files if you double-click `index.html`, so use a tiny
local web server:

1. Open a terminal in this folder (`apps/fable-quest`).
2. Run: `python3 -m http.server 8000`
3. Open <http://localhost:8000> in your browser.
4. Stop the server any time with Ctrl+C.

After you edit a file, refresh the page. If you don't see your change, do a hard
refresh (Ctrl+Shift+R, or Cmd+Shift+R on a Mac).

## How a journey works

1. **Title screen.** Begin a journey, or open the Journal.
2. **Name the Traveler.** Keep the name, type a new one, or roll a random one.
3. **Choose companions.** The first journey is always alone. After that you can
   bring up to **3** companions you've unlocked, but **some won't travel together**
   (Hare and Tortoise, Fox and Crow). Tap a blocked one and the game tells you why.
4. **10 days, 2 per land:** Grassland, Desert, River, Ocean, Mountain.
   Each day has exactly **3 encounters**. Roughly **2 to 5** of a journey's 30
   encounters are fable scenes. The rest
   are everyday things: berries, mushrooms, herbs, fishing, and a lot of
   *risky choices* (wasp nests, rickety bridges, thin ice, jellyfish...).
5. **Camp** at the end of days 1 to 9. You get **ONE action** a night: Hearty meal,
   Rest by the fire, First aid, or Forage nearby. Then everyone eats supper
   (1 food each). Anyone sick or injured who wasn't treated loses health overnight.

### Health

Health is counted in **whole points**, and each notch on a character's health bar is
worth **1 health point**. The Traveler and every companion start each journey with
**3 health** (3 notches). Events, risks, hunger and sickness take away 1 or 2 points,
and rest, meals, herbs and first aid give back 1 or 2. Empty notches show the health
that's missing, up to that character's maximum.

A new effect, `maxHealth: 1`, raises one character's maximum health by 1 (and their
current health by 1 too), up to `healthCap` in `SETTINGS`. No story uses it yet; it's
there so events, perks and story unlocks can let health grow a little later on.
### The Old Tortoise

Sometimes, on the **last desert day (day 4)**, you pass a desert village of elegant
tents by an oasis, with a notice board: *"Tortoise requests escort to river across
desert. Great company!"* If you agree, the **Old Tortoise** meets you at dawn and
travels with you from day 5. He is a **guest**, not a companion: he takes no
companion slot and has no perk, and he is not the Tortoise from the race.

- **Each day with him is an extra day in the desert.** Days 5 and 6 are extra desert
  days, and on day 7 (his third day) you reach the river. There are **no fable
  encounters** while he is with you; everyday desert encounters carry on.
- He eats **1 food** at each supper.
- At camp on his first day he slowly tells the **first half** of a tale, and on his
  second day the **second half** of the same tale. On the morning of day 6 you can
  **part ways**: he goes back to the village to wait, you go on to the river, and the
  ending is missed.
- At the river you can **move on**, or **camp nearby** to hear more stories. Each stay
  takes a whole day and supper, and tells another half tale. Some nights **wolves**
  come, a pack of 1 to 4. You can throw them food (2 food per wolf), fight with a
  torch (only if you built a fire that night, using the night's camp action), or
  fight without one. More wolves are riskier; more companions help.
- Every journey still ends on **day 10**, because the Traveler is on time off and has
  to get back to work. Lands stay in order, so extra days cut later lands short.

**Tortoise Tales** are a separate category in the Journal. A tale is saved there only
when you hear both halves, and you can read it again. Tales don't count as seen or
learned, and unlock no companions. The tales are in `tales.js`.

6. **The end.** On day 10 the journey ends, on the mountaintop or wherever you've got to. If the Traveler's health
   hits 0 earlier, the journey is cut short (companions who run out of health just
   go home to rest). The summary lists each story as **LEARNED** or **seen**.

### Seen vs learned

Every fable has 3 choices and exactly one is the **wise choice** (`wise: true` in
`story.js`), the one that matches the fable's lesson. The buttons are shuffled every
time, and the wise one is never in the same spot twice in a row.

- Pick the wise choice: the fable is **LEARNED**. You see its moral, get the better
  outcome, and any companion it unlocks becomes available for future journeys.
- Pick anything else: the story usually plays out like the fable's cautionary ending.
  The fable is **seen** only. In the Journal it shows how it ended, which can help you
  choose better next time. Fables you haven't learned are more likely to come back.
- The Tortoise's redo also works on a wrong fable choice.
- Companions are unlocked by **learning** fables (version 1 unlocked them by just seeing
  them). Companions already unlocked in an old save stay unlocked.

**The Hare and the Tortoise is guaranteed on a journey only when the Tortoise or the
Hare travels with you** (somewhere in the Grassland). Otherwise it can still show up
like any other fable. Some companions also guarantee a fable when they come along
(the Tortoise always meets the Eagle and the Crow, for example).

## Which file do I edit?

| File | What's in it | Edit it? |
| --- | --- | --- |
| `story.js` | All the words and numbers: settings, biomes, companions, fables, everyday encounters | **Yes, this is the main one** |
| `tales.js` | The Tortoise Tales: published fables the Old Tortoise tells, each split into two halves | Yes, to add or fix a tale |
| `patchnotes.js` | The patch notes: what changed in each version | Yes, to add a new update (see below) |
| `sprites.js` | The pixel art, drawn with text characters | Yes, to draw new characters |
| `pixel.js` | Draws the backdrops and runs the "stage" that animates fable scenes | Only to change how lands look |
| `sketch.js` | The rules and screens (the engine) | Rarely |
| `style.css`, `index.html` | The page around the game | Rarely |
| `lib/p5.min.js`, `assets/fonts/` | The p5 library and the VT323 font, stored here so it works offline | No |

## How to add a new fable scene

Open `story.js` and find the `FABLES` list. Each fable is one block between
`{ ... },`. The easiest way is to copy an existing fable and change it.

```js
{ id: "the-two-frogs", title: "The Two Frogs", biome: "desert",
  weight: 2,
  moral: "Look before you leap.",
  ending: "\"And what if this dries up?\"",
  stage: { actors: [
    { sprite: "well", path: [[0, 50]] },
    { sprite: "frog", path: [[0, 30], [2, 40]] },
    { sprite: "band", path: [[0, 10], [2, 20]] }
  ] },
  text: "Two Frogs have found a deep well, and so have you. One is about to jump in.",
  choices: [
    { label: "Climb down for a soak", text: "Lovely, but a long climb out.", effects: { allHealth: 2 } },
    { label: "Lower your water skin on a rope first", wise: true,
      text: "Cold water, and you never left the surface.", effects: { allHealth: 2 } },
    { label: "Give up and walk on thirsty", text: "A dry afternoon.", effects: { allHealth: -1 } }
  ] },
```

What the parts mean:

- **id**: a short unique name (use the fable's folder name from your archive).
- **biome**: `"grassland"`, `"desert"`, `"river"`, `"ocean"` or `"mountain"`.
- **weight**: how often it comes up compared to others (bigger = more often).
- **moral**: the lesson, shown in the Journal once the fable is **learned**.
- **ending**: how the fable ends (a short quote or line), shown in the Journal once it's **seen**.
- **text**: what the player reads. Write it so the Traveler is *in* the story.
- **choices**: exactly 3, and exactly ONE with `wise: true` (the one that matches the
  lesson). The order is shuffled in the game. The top of `story.js` lists every effect
  you can use (food, first aid, health, max health, sick, injured, cure...).
- Optional extras: `unlocks: "ant"` (learning it unlocks a companion), `always: true`
  (appears every journey; no fable uses this right now), `rescue: true` on a choice (counts as stepping in to help,
  and puts a \* next to the story in the Journal), `risk` on a choice (a chance it goes
  badly), `danger: true` (the Fox can get you out of it), and `companionLines`
  (an extra sentence if that companion is in your band).

### The stage (the little pixel scene)

A stage is a list of **actors**. Each actor is a sprite moving along a **path**:

```js
{ sprite: "hare", path: [[0, 10], [1.5, 55], [4, 55]] }
```

Each point is `[seconds, x, lift]`:
- **x** goes from 0 (left edge) to 100 (right edge).
- **lift** is how many pixels above the ground (leave it out for 0; use a negative
  number to sink into the river). Keep it under about 20.

So that hare starts at the left, dashes to the middle by 1.5 seconds, then stays.
Extra options: `flip: true` (face left), `turnAt: 3` (turn around at 3 s),
`anim: true` (keep animating while standing still), `show: [1, 4]` (only visible
from 1 s to 4 s), `swap: { from, to, sprite }` (switch pictures for a while, like the
napping hare), and `above: { from, to, sprite }` (float something above them, like "zzz").
The special sprite `"band"` draws your Traveler and companions.
Put `loop: 8` on the stage to replay every 8 seconds, and `props: false` to hide the
background trees.

**Tip:** while testing a new scene, you can jump straight to it. Open the browser's
developer console (F12) on the game page and type:

```js
newRun("Test", []); run.plan[0][0] = { kind: "fable", id: "the-two-frogs" }; startEncounter();
```

## How to draw a new character

Open `sprites.js`, copy a block like the `frog`, give it a new name, and redraw it.
Each character in the text is one pixel: `.` is see-through, `0` black, `1` dark green,
`2` mid green, `3` bright green, `4` pale. Every row in a sprite must be the same
length (the game prints a warning in the console if not). Two pictures in a row make
a two-frame animation. Characters should face right; the game can mirror them.

## Companions

Companions are listed in `COMPANIONS` in `story.js` (name, sprite, perk text, and an
optional `meets` fable that is guaranteed when they come along; it can be a list). A fable unlocks a
companion with `unlocks: "id"` (you must *learn* it).

**Who won't travel together:** give a companion `rivals: ["hare"]` (and an optional
`rivalNote` joke). It works both ways, so you only need to list a pair once.

**Bonus camp actions (a hook for a future perk):** add `campActionBonus: 1` to a companion
and the band gets one extra camp action each night while they're along. Nobody uses it yet. The perk *descriptions* are just text, but what each
perk actually *does* lives in `sketch.js` (search for the companion's id, like
`hasCompanion("crane")`). Adding a brand-new kind of perk means a small change there.

In this version:

| Companion | Unlocked by | Perk |
| --- | --- | --- |
| Tortoise | The Hare and the Tortoise | Once per run: redo a choice that went badly |
| Hare | The Hare and the Tortoise | Once a day: dash past an encounter (but no rest for him that night) |
| Ant | The Ant and the Cricket | Food you find +1, food you lose halved, camp foraging finds more |
| Crane | The Wolf and the Crane | First aid heals 1 more and never uses up supplies |
| Fox | The Lion and the Fox | Once per run: a clever way out of a dangerous encounter |
| Crow | The Fox and the Crow | Once a day: see what the next encounter is |

## Tuning the game

The `SETTINGS` block at the top of `story.js` holds the numbers:

| Setting | What it does | Now |
| --- | --- | --- |
| `campActions` | things you can do at camp each night | 1 |
| `maxCompanions` | companions per journey | 3 |
| `fableChancePerDay` | chance each day (without a guaranteed fable) gets a fable | 0.45 |
| `minFables` / `maxFables` | fables per journey | 2 / 5 |
| `unseenBoost` / `unlearnedBoost` | how much more often new / not-yet-learned fables show up | 3 / 2 |
| `riskMultiplier` | scales EVERY risk chance at once (0.5 = half as risky) | 1 |
| `startHealth` | health (and max health) everyone starts a journey with | 3 |
| `healthCap` | the most a character's max health can grow to | 6 |
| `hungryDamage` | health lost by someone who goes without supper | 1 |
| `sickNightDamage` | health lost overnight while sick or injured and untreated | 1 |
| `nightHeal` | a night's sleep heals anyone who is well | 1 |
| `mealHeal` / `restHeal` | "Hearty meal" / "Rest by the fire" heal everyone | 2 / 2 |
| `firstAidHeal` | "First aid" heals one person (and cures them) | 2 |
| `craneFirstAidBonus` | extra healing from the Crane's first aid | 1 |
| `oldTortoiseChance` | chance his notice is on the board on the last desert day | 0.35 |
| `oldTortoiseFood` | food the Old Tortoise eats at each supper | 1 |
| `taleAnimalWeight` / `taleNoEncounterWeight` / `taleUnheardWeight` | how much he prefers animal fables / fables without their own encounter / tales not heard yet | 3 / 3 / 4 |
| `riverWolfChance` | chance wolves visit on a night camped by the river | 0.4 |
| `wolfPackMin` / `wolfPackMax` | wolf pack size | 1 / 4 |
| `wolfFoodPerWolf` | food to make one wolf leave | 2 |
| `wolfTorchRisk` / `wolfNoTorchRisk` | chance of getting hurt fighting one wolf, with / without a torch | 0.15 / 0.35 |
| `wolfRiskPerExtraWolf` | extra chance of getting hurt for each extra wolf | 0.1 |
| `wolfHelpPerCompanion` | chance of getting hurt taken off for each companion | 0.07 |
| `wolfInjury` / `wolfInjuryBigPack` | health lost when hurt by 1-2 wolves / 3-4 wolves | 1 / 2 |

Each risky choice has its own `risk: { chance: 0.3, ... }` in `story.js` (0.3 = 30%).
The game is deliberately on the easy side. For a harder game: raise `riskMultiplier`, lower
the healing numbers, or lower `startFood`.

## Reset the Journal (start over)

- **In the game:** Title screen, then *Open the Journal*, then *Reset saved progress*,
  then *Yes, erase it all*. There's a confirm step so it can't happen by accident.
- **By hand:** progress is saved in the browser's localStorage under the key
  `fablequest-save-v1`. In the developer console you can run
  `localStorage.removeItem("fablequest-save-v1")` and refresh.

Progress is per browser, so your phone and computer each have their own Journal.

## For testing

Add `?seed=123` to the address (for example `http://localhost:8000/?seed=123`) to get
the same "random" journey every time. Players never need this.

## What changed in version 2

Saves from version 1 still load (same storage key). Old Journal entries count as **seen**.
Version 1 files are kept in `fable-quest-versions/v1/`.

## Patch notes

The title screen has a **Patch Notes** button. It opens a scrollable box of update
notes, newest version first. Scroll with the mouse wheel, by swiping or dragging,
with the arrow keys or W/S (Page Up/Down, Home and End also work). Close it with
**OK**, Esc, Enter or Space. A small blinking **NEW** mark sits on the button until
the player opens the notes after an update.

To add an update, open `patchnotes.js`, copy the example block at the top, paste it
at the TOP of the `PATCH_NOTES` list, and change the words. The NEW mark comes back
by itself when the newest `version` changes. The game remembers the last version
seen in a separate browser key, `fablequest-patchnotes-seen`; the saved Journal
(`fablequest-save-v1`) is not touched.
