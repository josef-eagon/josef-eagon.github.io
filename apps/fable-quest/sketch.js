/* =====================================================================
   sketch.js  -  the game rules and the screens (the "engine").

   You don't need to touch this file to add fables, encounters or
   companions: those all live in story.js. This file is the machinery
   that uses them.

   HOW THIS FILE IS ORGANIZED
     1. Settings and variables
     2. Saving and loading (the Journal, in localStorage)
     3. p5 basics: preload / setup / draw
     4. Screens (one function per screen)
     5. Game rules (planning a run, choices, camp, the end)
     6. Drawing helpers (text, buttons, health bars)
     7. Input (taps, clicks and keys)

   THE BIG IDEA: a "scene" variable says which screen we are on.
     title -> name -> companions -> encounter -> outcome -> (3 times)
           -> camp -> morning -> encounter ... -> end
     title -> journal (-> confirm reset)
   Every frame, draw() runs the function for the current scene.
   To go to another screen we call setScene("name").
   ===================================================================== */


/* ---------- 1. SETTINGS AND VARIABLES ---------- */

// Colors: a few shades of green phosphor (the same greens as sprites.js).
const COL = {
  bg:     "#020603",
  bright: "#33ff66",     // main text
  hi:     "#c8ffd6",     // pale highlight (also used for warnings)
  mid:    "#33cc55",
  dim:    "#1c7a36",
  faint:  "#0d3d1a"
};

let vt;                  // the VT323 font
let scene = "title";     // which screen are we on?
let sceneStart = 0;      // when the current screen started (for animations)
let run = null;          // everything about the current journey (see newRun)
let save = null;         // the saved Journal and unlocks (see loadSave)

// The game is laid out on an imaginary W x H canvas of "layout pixels",
// then scaled by S to fit the real window. That's what makes it work on
// both big monitors and small phones.
let W = 800, H = 560, S = 1;
let CW = 720;            // width of the content column
const PAD = 16;

// Buttons are rebuilt every frame by the screen functions.
let buttons = [];
let btnCols = 1;         // how many columns of buttons the screen wants
let pointer = { x: -1, y: -1 };   // where the mouse/finger is (layout pixels)

// Bits of state used by particular screens.
let report = [];         // lines like "Food +3" collected while rules run
let outcome = null;      // what the outcome screen shows
let notice = null;       // what the morning/notice screen shows
let camp = null;         // tonight's camp: actions left, what's been done
let pickMsg = "";        // message on the companion screen
let journalPage = 0;
let journalTab = "fables";   // "fables" or "tales" (Tortoise Tales)
let scrollX = 0;         // walking scenery scroll
let finalResult = null;  // filled in when a run ends

const SAVE_KEY = "fablequest-save-v1";   // the name of our save in localStorage (same as version 1, so old saves still load)


/* ---------- 2. SAVING AND LOADING ----------
   The save is a small object stored in the browser:
     journal:  { "fable-id": { found: true, learned: false, seen: 2, rescued: false }, ... }
               found = you have SEEN this fable. learned = you made the wise choice.
               (Saves from version 1 have no "learned" yet: they simply count as seen.)
     unlocked: [ "tortoise", "hare", ... ]
     runs:     how many journeys have been finished
     lastName: the Traveler's last name, so you don't have to retype it
   ------------------------------------------- */

function freshSave() {
  return { version: 2, journal: {}, unlocked: [], runs: 0, lastName: TEXT.names[0], tales: {}, lastEnding: null };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      const s = freshSave();
      if (data && typeof data === "object") {
        s.journal = {};
        const j = data.journal && typeof data.journal === "object" ? data.journal : {};
        for (const id in j) {
          // Old (version 1) entries are { found, rescued }; keep them, and add what's new.
          if (j[id] && typeof j[id] === "object") s.journal[id] = Object.assign({ found: true, learned: false, seen: 1, rescued: false }, j[id]);
        }
        s.unlocked = Array.isArray(data.unlocked) ? data.unlocked : [];
        s.tales = (data.tales && typeof data.tales === "object") ? data.tales : {};
        s.runs = data.runs || 0;
        s.lastEnding = typeof data.lastEnding === "string" ? data.lastEnding : null;   // old saves don't have it
        s.lastName = data.lastName || s.lastName;
      }
      return s;
    }
  } catch (e) { /* storage blocked or broken: start fresh */ }
  return freshSave();
}

function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* that's fine */ }
}

function resetSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* that's fine */ }
  save = freshSave();
}

// How many fables you have SEEN (learned ones are included).
function journalCount() {
  let n = 0;
  for (let i = 0; i < FABLES.length; i++) if (save.journal[FABLES[i].id]) n++;
  return n;
}

// How many fables you have LEARNED (made the wise choice).
function learnedCount() {
  let n = 0;
  for (let i = 0; i < FABLES.length; i++) if (isLearned(FABLES[i].id)) n++;
  return n;
}
function isLearned(id) { return !!(save.journal[id] && save.journal[id].learned); }function isUnlocked(id) { return save.unlocked.indexOf(id) >= 0; }


/* ---------- 3. P5 BASICS ---------- */

function preload() {
  // Load the font from our own folder. If it fails we quietly use a fallback.
  vt = loadFont("assets/fonts/VT323-Regular.ttf", function () {}, function () { vt = null; });
}

function setup() {
  createCanvas(100, 100).parent("game");
  frameRate(30);
  pixelDensity(window.devicePixelRatio || 1);   // sharp text on high-resolution screens
  buildSprites();
  textFont(vt || "monospace");
  save = loadSave();

  // Optional: add ?seed=123 to the address to get the same "random" game
  // every time. Handy for testing; you can ignore it.
  const seedParam = new URLSearchParams(window.location.search).get("seed");
  if (seedParam !== null) randomSeed(Number(seedParam));

  computeLayout();

  // Pointer events cover mouse, touch and pen with one listener.
  const el = document.querySelector("canvas");
  el.addEventListener("pointerdown", onPointerDown);
  el.addEventListener("pointermove", onPointerMove);
  el.addEventListener("pointerup", onPointerUp);
  el.addEventListener("pointerleave", onPointerUp);
  el.addEventListener("pointercancel", function () { gesture = null; });
  // Mouse wheel / trackpad scrolls the patch notes.
  el.addEventListener("wheel", function (e) {
    const dy = e.deltaY * (e.deltaMode === 1 ? 20 : 1) / S;
    if (scene === "patchnotes") patchScrollBy(dy);
    else if (scene === "tale") taleScrollBy(dy);
    else return;
    e.preventDefault();
  }, { passive: false });
  patchSeen = loadPatchSeen();
}

function windowResized() { computeLayout(); }

// Work out the game size so the canvas fills the window.
// Wide window -> landscape layout. Tall window (phone) -> portrait layout.
function computeLayout() {
  const barH = document.getElementById("topbar").offsetHeight;
  const aw = Math.max(200, window.innerWidth);
  const ah = Math.max(200, window.innerHeight - barH);
  if (aw >= ah) {
    H = 560;
    W = constrain(Math.round(H * aw / ah), 720, 1100);
  } else {
    W = 440;
    H = constrain(Math.round(W * ah / aw), 640, 1000);
  }
  S = Math.min(aw / W, ah / H);
  CW = Math.min(W - 2 * PAD, 760);
  resizeCanvas(Math.floor(W * S), Math.floor(H * S));
  setupPixelBuffer();
}

// draw() runs about 30 times a second: clear the screen, run the
// current screen's function, then draw its buttons.
function draw() {
  background(COL.bg);
  push();
  scale(S);
  textFont(vt || "monospace");
  buttons = [];
  btnCols = (W > H) ? 2 : 1;
  SCENES[scene]();
  layoutAndDrawButtons();
  drawPatchNewBadge();
  pop();
}

// The list of screens. Name -> function that draws it.
const SCENES = {
  title:      sceneTitle,
  name:       sceneName,
  companions: sceneCompanions,
  encounter:  sceneEncounter,
  outcome:    sceneOutcome,
  camp:       sceneCamp,
  notice:     sceneNotice,
  end:        sceneEnd,
  journal:    sceneJournal,
  confirm:    sceneConfirmReset,
  patchnotes: scenePatchNotes,
  story:      sceneStory,
  tale:       sceneTale,
  visitor:    sceneVisitor
};

function setScene(name) {
  scene = name;
  sceneStart = millis();
  buttons = [];            // old buttons are no longer valid
}

// Seconds since this screen started (drives the pixel animations).
function sceneTime() { return (millis() - sceneStart) / 1000; }
function landscape() { return W > H; }


/* ---------- 4. SCREENS ----------
   Each screen function draws its words and pictures, then calls
   addButton("label", function) for each choice. Buttons can be tapped,
   clicked, or picked with the number keys (1, 2, 3...).
   ------------------------------------------- */

function sceneTitle() {
  let y = H * 0.06;
  y = para(TEXT.title, W / 2, y, CW, landscape() ? 64 : 52, COL.bright, "center");
  y = para(TEXT.subtitle, W / 2, y + 2, CW, 24, COL.mid, "center");
  y = para(TEXT.credit, W / 2, y + 2, CW, 20, COL.dim, "center");

  // A little race on the title screen.
  const artH = landscape() ? 150 : 190;
  const artY = y + 14;
  drawArt(artY, artH, { biome: "grassland", t: sceneTime(), scroll: frameCount * 0.3,
    stage: { loop: 10, actors: [
      { sprite: "tortoise", path: [[0, 4], [10, 70]] },
      { sprite: "hare", path: [[0, 4], [1.5, 48], [6.5, 48], [7.5, 96]], swap: { from: 1.6, to: 6.5, sprite: "hareSleep" }, above: { from: 2, to: 6.4, sprite: "zzz" } },
      { sprite: "band", path: [[0, -8], [10, 40]] }
    ] } });

  y = artY + artH + 14;
  const found = journalCount();
  y = para("Journal: " + learnedCount() + " learned, " + found + " seen, of " + FABLES.length + " stories", W / 2, y, CW, 24, COL.bright, "center");
  const comp = COMPANIONS.filter(function (c) { return isUnlocked(c.id); }).length;
  y = para("Companions unlocked: " + comp + " / " + COMPANIONS.length, W / 2, y + 2, CW, 22, COL.mid, "center");
  para("Tap a button, or press the number keys.", W / 2, y + 6, CW, 20, COL.dim, "center");

  btnCols = 1;
  addButton("Begin a journey", function () { setScene("name"); }, true, true);
  addButton("Open the Journal", function () { journalTab = "fables"; journalPage = 0; setScene("journal"); });
  addButton("Patch Notes", openPatchNotes);
  patchButtonIndex = buttons.length - 1;   // so we can draw the little NEW mark on it
}

function sceneName() {
  let y = header("Who is the Traveler?");
  y = para(TEXT.intro, X0(), y + 6, CW, 23, COL.bright);
  y += 10;
  y = para("Your name:", X0(), y, CW, 22, COL.mid);
  y = para(save.lastName, X0() + 16, y + 2, CW, 40, COL.hi);

  const artH = landscape() ? 90 : 120;
  drawArt(Math.min(y + 12, buttonsTop() - artH - 10), artH, { biome: "grassland", t: sceneTime(), props: false,
    stage: { actors: [{ sprite: "traveler", path: [[0, 50]], anim: true }] } });

  btnCols = 1;
  addButton("Set out as " + save.lastName, function () { setScene("companions"); pickReset(); }, true, true);
  addButton("Type a new name", function () {
    // prompt() pops up a small text box. It works on phones too.
    const answer = window.prompt("What is the Traveler's name?", save.lastName);
    if (answer !== null) {
      const clean = answer.replace(/[^\w \-'.]/g, "").trim().slice(0, TEXT.maxNameLength);
      if (clean.length > 0) { save.lastName = clean; writeSave(); }
    }
  });
  addButton("Random name", function () {
    let n = save.lastName;
    while (n === save.lastName) n = random(TEXT.names);
    save.lastName = n;
    writeSave();
  });
}

// The companion picker. "picked" holds the ids chosen for this run.
let picked = [];
function pickReset() { picked = []; pickMsg = ""; }

function sceneCompanions() {
  let y = header("Choose your companions");
  const unlocked = COMPANIONS.filter(function (c) { return isUnlocked(c.id); });
  if (unlocked.length === 0) {
    y = para(TEXT.aloneText, X0(), y + 6, CW, 24, COL.bright);
  } else {
    y = para("Bring up to " + SETTINGS.maxCompanions + " (picked " + picked.length + "). Some friends won't travel together.", X0(), y + 4, CW, 22, COL.mid);
  }
  y += 8;
  // Every companion: unlocked ones show their perk (or why they're blocked); locked ones show ???
  const size = landscape() ? 20 : 19;
  for (let i = 0; i < COMPANIONS.length; i++) {
    const c = COMPANIONS[i];
    const isPicked = picked.indexOf(c.id) >= 0;
    if (isUnlocked(c.id)) {
      const blocker = isPicked ? null : rivalPicked(c.id);
      drawUiSprite(c.sprite, X0(), y + 2, 30, 18);
      if (blocker) {
        y = para("[-] " + c.name + ": won't travel with " + companionById(blocker).name + ".", X0() + 38, y, CW - 38, size, COL.mid);
      } else {
        y = para((isPicked ? "[X] " : "[ ] ") + c.name + ": " + c.perk, X0() + 38, y, CW - 38, size, isPicked ? COL.hi : COL.bright);
      }
    } else {
      y = para("[?] ???  (learn their fable to unlock)", X0() + 38, y, CW - 38, size, COL.dim);
    }
    y += 3;
  }
  if (pickMsg) y = para(pickMsg, X0(), y + 4, CW, 20, COL.hi);

  btnCols = landscape() ? 2 : 1;
  addButton(picked.length ? "Set out with " + picked.length + (picked.length > 1 ? " companions" : " companion") : "Set out alone",
    function () { newRun(save.lastName, picked.slice()); }, true, true);
  for (let i = 0; i < unlocked.length; i++) {
    const c = unlocked[i];
    const isPicked = picked.indexOf(c.id) >= 0;
    const blocker = isPicked ? null : rivalPicked(c.id);
    // A blocked button can still be tapped: it explains why.
    const label = isPicked ? "Leave " + c.name : (blocker ? c.name + ": blocked by " + companionById(blocker).name : "Bring " + c.name);
    addButton(label, (function (id) {
      return function () { togglePick(id); };
    })(c.id));
  }
}

// Does this companion refuse to travel with someone already picked?
// (Either side can list the other in "rivals" in story.js.)
// Returns the id of the picked companion who blocks them, or null.
function rivalPicked(id) {
  const a = companionById(id);
  for (let i = 0; i < picked.length; i++) {
    const b = companionById(picked[i]);
    if ((a.rivals && a.rivals.indexOf(b.id) >= 0) || (b.rivals && b.rivals.indexOf(a.id) >= 0)) return b.id;
  }
  return null;
}
function togglePick(id) {
  const i = picked.indexOf(id);
  if (i >= 0) { picked.splice(i, 1); pickMsg = ""; return; }
  const blocker = rivalPicked(id);
  if (blocker) {
    const c = companionById(id);
    pickMsg = c.name + " won't travel with " + companionById(blocker).name + "." + (c.rivalNote ? " " + c.rivalNote : "") + " Leave " + companionById(blocker).name + " behind to bring " + c.name + ".";
    return;
  }
  if (picked.length >= SETTINGS.maxCompanions) {
    pickMsg = "Your band is full (" + SETTINGS.maxCompanions + "). Leave someone behind first.";
    return;
  }
  picked.push(id);
  pickMsg = companionById(id).line;
}
// The top of every journey screen: biome, day, encounter number,
// supplies and the band's health. Returns the y below it.
function journeyHeader(rightText) {
  const biome = currentBiome();
  const size = landscape() ? 30 : 26;
  txt(biome.name.toUpperCase() + "   Day " + run.day + "/" + SETTINGS.days, X0(), PAD, size, COL.bright, LEFT);
  txt(rightText, X0() + CW, PAD, size, COL.mid, RIGHT);
  let y = PAD + size + 4;
  drawDayBar(X0(), y, CW);
  y += 14;
  // Supplies and band
  y = para("Food " + run.food + "    First aid " + run.aid + "    Stories this run " + run.found.length + (guestWith() ? "    " + OLD_TORTOISE.headerTag : ""), X0(), y, CW, 21, COL.mid);
  y = drawBandRows(X0(), y + 2, CW);
  return y + 4;
}

function sceneEncounter() {
  const e = run.current;
  // Buttons first, so we know how much room is left for the picture.
  encounterButtons(e);
  let y = journeyHeader("Encounter " + (run.enc + 1) + "/" + SETTINGS.encountersPerDay);

  // The words under the picture: title, status tag, story text, hint, Crow's report.
  const titleSize = landscape() ? 30 : 28, bodySize = landscape() ? 22 : 21;
  let tag = "", hint = "";
  if (e.kind === "fable") {
    if (e.isNew) tag = "* NEW STORY: choose wisely to learn it *";
    else if (isLearned(e.id)) tag = "A story you have already learned";
    else {
      tag = "You've seen this story, but haven't learned it yet";
      hint = "You remember how it ended: " + e.data.ending;
    }
  }
  const body = fillText(encounterText(e));
  const crow = (run.crowSaw && run.crowSaw.day === run.day && run.crowSaw.enc === run.enc) ? "Crow reports: next up is " + run.crowSaw.what + "." : "";
  const textH = measure(e.data.title, titleSize) + (tag ? measure(tag, 19) : 0) + 4 + measure(body, bodySize) + (hint ? 4 + measure(hint, 19) : 0) + (crow ? 4 + measure(crow, 20) : 0);

  const artH = fitArt(y, textH, landscape() ? 170 : 250);
  drawArt(y, artH, encounterArt(e));
  y += artH + 8;
  y = para(e.data.title, X0(), y, CW, titleSize, COL.hi);
  if (tag) y = para(tag, X0(), y, CW, 19, e.isNew ? COL.bright : COL.dim);
  y = para(body, X0(), y + 4, CW, bodySize, COL.bright);
  if (hint) y = para(hint, X0(), y + 4, CW, 19, COL.mid);
  if (crow) y = para(crow, X0(), y + 4, CW, 20, COL.hi);
}
// The choice buttons for an encounter, plus any companion perks.
function encounterButtons(e) {
  btnCols = 1;
  const choices = e.data.choices;
  // e.order is the (shuffled, for fables) order the choices appear in.
  for (let k = 0; k < choices.length; k++) {
    const c = choices[e.order[k]];
    addButton(c.label + costLabel(c.cost), makeChoicePicker(c), canPay(c.cost));
  }
  // Companion perks that can be used here.
  if (hasCompanion("fox") && !run.foxUsed && e.data.danger) {
    addButton("Fox: find a clever way out (once per run)", useFox);
  }
  if (hasCompanion("hare") && run.hareSkipDay !== run.day) {
    addButton("Hare: dash past this (once a day)", useHare);
  }
  if (hasCompanion("crow") && run.crowDay !== run.day && run.enc < SETTINGS.encountersPerDay - 1) {
    addButton("Crow: scout the next encounter (once a day)", useCrow);
  }
  if (buttons.length > 3) btnCols = landscape() ? 2 : 1;
}
function sceneOutcome() {
  const e = run.current;
  btnCols = 1;
  addButton("Continue", function () { afterOutcome(); }, true, true);
  if ((outcome.bad || outcome.notLearned) && outcome.snapshot && hasCompanion("tortoise") && !run.tortoiseUsed) {
    addButton("Tortoise: redo that choice (once per run)", useTortoise);
  }

  let y = journeyHeader("Encounter " + (run.enc + 1) + "/" + SETTINGS.encountersPerDay);
  const titleSize = landscape() ? 28 : 26;
  const body = fillText(outcome.text);
  let textH = measure(outcome.title, titleSize) + 4 + measure(body, 22) + 4;
  for (let i = 0; i < outcome.changes.length; i++) textH += 1 + measure("> " + outcome.changes[i], 20);
  for (let i = 0; i < outcome.extra.length; i++) textH += 3 + measure(outcome.extra[i], 20);

  const artH = fitArt(y, textH, landscape() ? 160 : 240);
  drawArt(y, artH, encounterArt(e));
  y += artH + 8;
  y = para(outcome.title, X0(), y, CW, titleSize, COL.hi);
  y = para(body, X0(), y + 4, CW, 22, COL.bright);
  y += 4;
  for (let i = 0; i < outcome.changes.length; i++) y = para("> " + outcome.changes[i], X0(), y + 1, CW, 20, COL.mid);
  for (let i = 0; i < outcome.extra.length; i++) y = para(outcome.extra[i], X0(), y + 3, CW, 20, COL.hi);
}

function sceneCamp() {
  campButtons();
  let y = journeyHeader("Camp");
  let info = camp.left > 0
    ? (camp.total === 1 ? "You only have the energy for ONE thing tonight. Choose well." : "Things you can do tonight: " + camp.left + " of " + camp.total + ".")
    : "That's all the energy you have for tonight.";
  info += " Supper costs " + (livingMembers().length * SETTINGS.foodPerMember + (guestWith() ? SETTINGS.oldTortoiseFood : 0)) + " food.";
  let textH = measure(currentBiome().camp, 22) + 2 + measure(info, 21);
  for (let i = 0; i < camp.log.length; i++) textH += 1 + measure("> " + camp.log[i], 20);
  const artH = fitArt(y, textH, landscape() ? 140 : 230);
  const campActors = [
      { sprite: "tent", path: [[0, 22]] },
      { sprite: "campfire", path: [[0, 52]], anim: true },
      { sprite: "band", path: [[0, 74]], flip: true }
    ];
  if (guestWith()) campActors.push({ sprite: "oldTortoise", path: [[0, 92]], flip: true });
  drawArt(y, artH, { biome: currentBiome().id, night: true, props: false, t: sceneTime(), band: bandSprites(),
    stage: { actors: campActors } });
  y += artH + 8;
  y = para(currentBiome().camp, X0(), y, CW, 22, COL.bright);
  y = para(info, X0(), y + 2, CW, 21, COL.mid);
  for (let i = 0; i < camp.log.length; i++) y = para("> " + camp.log[i], X0(), y + 1, CW, 20, COL.mid);
}

// How many things the band can do at camp tonight. Normally SETTINGS.campActions (1).
// HOOK for future perks: a companion with "campActionBonus: 1" in story.js adds one more.
function campActionsTonight() {
  let n = SETTINGS.campActions;
  livingMembers().forEach(function (m) {
    const c = companionById(m.id);
    if (c && c.campActionBonus) n += c.campActionBonus;
  });
  return Math.max(0, n);
}

// Camp buttons: each action once per night, up to campActionsTonight().
function campButtons() {
  btnCols = landscape() ? 2 : 1;
  const can = camp.left > 0;
  const n = livingMembers().length;
  const mealCost = n * SETTINGS.mealCostPerMember;
  addButton("Hearty meal [" + mealCost + " extra food]", campMeal, can && !camp.done.meal && run.food >= mealCost);
  addButton("Rest by the fire", campRest, can && !camp.done.rest);
  const crane = hasCompanion("crane");
  addButton("First aid" + (crane ? " [Crane: free]" : " [1 first aid]"), campFirstAid,
    can && !camp.done.aid && (crane || run.aid > 0) && anyoneNeedsAid());
  addButton("Forage nearby", campForage, can && !camp.done.forage);
  if (run.dayKind === "stay") addButton(RIVER_FIRE.label, campBuildFire, can && !camp.done.fire);
  addButton(camp.left > 0 ? "Skip it and go to sleep" : "Go to sleep", campToSleep, true, camp.left === 0);
}

function sceneNotice() {
  btnCols = 1;
  addButton("Continue", function () { notice.next(); }, true, true);
  let y = header(notice.title);
  if (notice.art) {
    let textH = (notice.text ? 4 + measure(notice.text, 23) : 0) + 6;
    for (let i = 0; i < notice.changes.length; i++) textH += 1 + measure("> " + notice.changes[i], 20);
    const artH = fitArt(y + 2, textH, landscape() ? 150 : 200);
    notice.art.t = sceneTime();
    drawArt(y + 2, artH, notice.art);
    y += artH + 10;
  }
  if (notice.text) y = para(notice.text, X0(), y + 4, CW, 23, COL.bright);
  y += 6;
  for (let i = 0; i < notice.changes.length; i++) y = para("> " + notice.changes[i], X0(), y + 1, CW, 20, COL.mid);
}

function sceneEnd() {
  const r = finalResult;
  btnCols = landscape() ? 2 : 1;
  addButton("Back to the title", function () { setScene("title"); }, true, true);
  addButton("Open the Journal", function () { journalTab = "fables"; journalPage = 0; setScene("journal"); });
  let y = header(r.title);
  const cols0 = landscape() ? 2 : 1;
  let textH = measure(r.text, 22) + 6 + 21 + 6 + Math.ceil(r.found.length / cols0) * 21 + 4 + 26 + (r.newUnlocks.length ? 50 : 0) + 26;
  const artH = fitArt(y + 2, textH, landscape() ? 110 : 150);
  drawArt(y + 2, artH, { biome: r.won ? r.biome : currentBiome().id, night: !r.won, t: sceneTime(), band: bandSprites(),
    stage: { actors: [{ sprite: "band", path: [[0, 50]], anim: false }, { sprite: "book", path: [[0, 62, 14]] }] } });
  y += artH + 10;
  y = para(r.text, X0(), y, CW, 22, COL.bright);
  y += 6;
  y = para("Days " + r.days + "  Seen " + r.found.length + "  Learned " + r.learned.length + "  Rescues " + r.rescues, X0(), y, CW, 20, COL.mid);

  // The stories found this run, NEW ones marked.
  const cols = landscape() ? 2 : 1;
  const colW = (CW - (cols - 1) * 16) / cols;
  const lineH = 21;
  const rows = Math.ceil(r.found.length / cols);
  for (let i = 0; i < r.found.length; i++) {
    const f = fableById(r.found[i]);
    const isNew = r.newFound.indexOf(f.id) >= 0;
    const got = r.learned.indexOf(f.id) >= 0;
    const cx = X0() + Math.floor(i / rows) * (colW + 16);
    const cy = y + 6 + (i % rows) * lineH;
    txt((got ? "LEARNED  " : "seen     ") + f.title + (isNew ? " (new)" : ""), cx, cy, 19, got ? COL.hi : COL.mid, LEFT);
  }
  y += 6 + rows * lineH + 4;
  if (r.newUnlocks.length) {
    const names = r.newUnlocks.map(function (id) { return companionById(id).name; }).join(", ");
    y = para("New companions unlocked: " + names + "! They can join your next journey.", X0(), y + 2, CW, 21, COL.hi);
  }
  y = para("Journal: " + learnedCount() + " learned, " + journalCount() + " seen, of " + FABLES.length + (talesHeardCount() ? "   Tortoise Tales: " + talesHeardCount() + "/" + TALES.length : ""), X0(), y + 4, CW, 22, COL.bright);
}

// The Journal: every fable, collected or not, a few per page. The last
// page lists the companions.
function journalPerPage() { return landscape() ? 5 : 6; }
function journalPages() { return Math.ceil(FABLES.length / journalPerPage()) + 1; }

function sceneJournal() {
  if (journalTab === "tales") { sceneJournalTales(); return; }
  const pages = journalPages();
  journalPage = constrain(journalPage, 0, pages - 1);
  let y = header("The Traveler's Journal");
  y = para("Learned " + learnedCount() + " / " + FABLES.length + "   Seen " + journalCount() + " / " + FABLES.length + "   Tortoise Tales " + talesHeardCount() + " / " + TALES.length + "   (page " + (journalPage + 1) + "/" + pages + ")", X0(), y + 2, CW, 19, COL.mid);
  y += 8;

  if (journalPage < pages - 1) {
    const per = journalPerPage();
    for (let i = journalPage * per; i < Math.min(FABLES.length, (journalPage + 1) * per); i++) {
      const f = FABLES[i];
      const entry = save.journal[f.id];
      const biome = biomeById(f.biome).name;
      if (entry && entry.learned) {
        y = para((i + 1) + ". " + f.title + (entry.rescued ? " *" : "") + "  [LEARNED]", X0(), y, CW, 22, COL.hi);
        y = para(f.moral, X0() + 24, y, CW - 24, 18, COL.mid);
      } else if (entry) {
        y = para((i + 1) + ". " + f.title + (entry.rescued ? " *" : "") + "  [seen]", X0(), y, CW, 22, COL.bright);
        y = para("Not learned yet. How it ended: " + f.ending, X0() + 24, y, CW - 24, 18, COL.dim);
      } else {
        y = para((i + 1) + ". ???   (" + biome + ")", X0(), y, CW, 22, COL.dim);
        y = para("an untold story", X0() + 24, y, CW - 24, 18, COL.faint);
      }
      y += 4;
    }
  } else {
    y = para("COMPANIONS", X0(), y, CW, 24, COL.bright);
    for (let i = 0; i < COMPANIONS.length; i++) {
      const c = COMPANIONS[i];
      if (isUnlocked(c.id)) {
        drawUiSprite(c.sprite, X0(), y + 4, 30, 18);
        y = para(c.name + ": " + c.perk, X0() + 38, y + 2, CW - 38, 19, COL.bright);
      } else {
        const by = FABLES.filter(function (f) { return unlockList(f).indexOf(c.id) >= 0; })[0];
        y = para("???  (learn a fable in the " + (by ? biomeById(by.biome).name : "world") + " to unlock)", X0() + 38, y + 2, CW - 38, 19, COL.dim);
      }
    }
    y = para("Journeys finished: " + save.runs, X0(), y + 8, CW, 19, COL.mid);
  }

  btnCols = 2;
  addButton("Next page", function () { journalPage = (journalPage + 1) % pages; }, true, true);
  addButton("Previous page", function () { journalPage = (journalPage - 1 + pages) % pages; });
  addButton("Tortoise Tales (" + talesHeardCount() + "/" + TALES.length + ")", function () { journalTab = "tales"; talesPage = 0; });
  addButton("Back to the title", function () { setScene("title"); });
  addButton("Reset saved progress", function () { setScene("confirm"); });
}

function sceneJournalTales() {
  const heard = heardTales();
  const list = TALES.filter(function (t) { return heard[t.id]; });
  const per = landscape() ? 4 : 4;
  const pages = Math.max(1, Math.ceil(list.length / per));
  talesPage = constrain(talesPage, 0, pages - 1);

  let y = header("Tortoise Tales");
  y = para("Tales finished with the Old Tortoise: " + list.length + " / " + TALES.length + "   (page " + (talesPage + 1) + "/" + pages + ")", X0(), y + 2, CW, 19, COL.mid);
  y += 8;

  btnCols = landscape() ? 2 : 1;
  if (list.length === 0) {
    y = para("You haven't heard a complete Tortoise Tale yet. Look for his notice on a village board in the desert.", X0(), y, CW, 22, COL.dim);
  } else {
    y = para("Tap a tale below to read it again:", X0(), y, CW, 21, COL.bright);
    const start = talesPage * per;
    for (let i = start; i < Math.min(list.length, start + per); i++) {
      const t = list[i];
      addButton("Read: " + t.title, (function (id) { return function () { rereadTale(id); }; })(t.id));
    }
  }
  if (pages > 1) {
    addButton("Next page", function () { talesPage = (talesPage + 1) % pages; });
    addButton("Previous page", function () { talesPage = (talesPage - 1 + pages) % pages; });
  }
  addButton("Back to Journal", function () { journalTab = "fables"; }, true, list.length === 0);
}

function sceneConfirmReset() {
  let y = header("Reset saved progress?");
  y = para("This erases your Journal (" + journalCount() + " stories, " + talesHeardCount() + " Tortoise Tales) and all unlocked companions in this browser. It can't be undone.", X0(), y + 8, CW, 24, COL.bright);
  btnCols = 1;
  addButton("No, keep everything", function () { setScene("journal"); }, true, true);
  addButton("Yes, erase it all", function () {
    resetSave();
    run = null;
    journalPage = 0;
    setScene("journal");
  });
}


/* ---------- 5. GAME RULES ---------- */

function companionById(id) { return COMPANIONS.filter(function (c) { return c.id === id; })[0]; }
function fableById(id) { return FABLES.filter(function (f) { return f.id === id; })[0]; }
function encounterById(id) { return ENCOUNTERS.filter(function (e) { return e.id === id; })[0]; }
function biomeById(id) { return BIOMES.filter(function (b) { return b.id === id; })[0]; }
function routeBiome(route) { return BIOMES[Math.min(BIOMES.length - 1, Math.floor((route - 1) / SETTINGS.daysPerBiome))]; }
function biomeForDay(day) { return BIOMES[Math.min(BIOMES.length - 1, Math.floor((day - 1) / SETTINGS.daysPerBiome))]; }
function currentBiome() {
  if (run.morningKind === "extra") return biomeById("desert");
  if (run.morningKind === "river") return biomeById("river");
  if (run.dayKind === "extra") return biomeById("desert");
  if (run.dayKind === "stay") return biomeById("river");
  return routeBiome(Math.min(run.route, SETTINGS.days));
}
function unlockList(f) { return !f.unlocks ? [] : (Array.isArray(f.unlocks) ? f.unlocks : [f.unlocks]); }
function hasCompanion(id) { return run && run.band.some(function (m) { return m.id === id && !m.gone; }); }
function livingMembers() { return run.band.filter(function (m) { return !m.gone; }); }
function traveler() { return run.band[0]; }
function bandSprites() { return run ? livingMembers().map(function (m) { return { sprite: m.sprite }; }) : null; }

// Start a brand new journey.
function newRun(name, companionIds) {
  run = {
    name: name,
    day: 1,
    enc: 0,
    food: SETTINGS.startFood,
    aid: SETTINGS.startAid,
    band: [{ id: "traveler", name: name, sprite: "traveler", health: SETTINGS.startHealth, maxHealth: SETTINGS.startHealth, status: "ok", gone: false }],
    plan: [],
    found: [], newFound: [], newUnlocks: [],
    learned: [], newLearned: [], lastWisePos: -1,
    finishedTales: [],   // titles of Tortoise Tales told to their end on this journey
    rescues: 0,
    tortoiseUsed: false, foxUsed: false, hareSkipDay: 0, crowDay: 0, crowSaw: null,
    ended: false,
    current: null,
    // Old Tortoise / route tracking (see section 9)
    route: 1, dayKind: "travel", slots: null, guest: null, morningKind: null
  };
  for (let i = 0; i < companionIds.length; i++) {
    const c = companionById(companionIds[i]);
    run.band.push({ id: c.id, name: c.name, sprite: c.sprite, health: SETTINGS.startHealth, maxHealth: SETTINGS.startHealth, status: "ok", gone: false });
  }
  run.plan = planRun();
  finalResult = null;
  beginDay();
}

// Weighted random pick: things with a bigger weight come up more often.
function weightedPick(list, weightOf) {
  let total = 0;
  for (let i = 0; i < list.length; i++) total += weightOf(list[i]);
  let r = random(total);
  for (let i = 0; i < list.length; i++) {
    r -= weightOf(list[i]);
    if (r <= 0) return list[i];
  }
  return list[list.length - 1];
}

// PLAN THE WHOLE RUN up front: 10 days x 3 encounter slots.
// 1. Guaranteed fables (the ones your companions "meet") go into a random
//    free slot in their biome. The Hare and the Tortoise is guaranteed when
//    the Tortoise or the Hare travels with you.
// 2. Each other day has SETTINGS.fableChancePerDay of getting one fable
//    (stopping at maxFables), then we top up to minFables.
// 3. Every other slot is an everyday encounter.
function planRun() {
  const days = SETTINGS.days, per = SETTINGS.encountersPerDay;
  const plan = [];
  for (let d = 0; d < days; d++) { plan.push([]); for (let s = 0; s < per; s++) plan[d].push(null); }
  const used = {};

  // Which days belong to a biome?
  function daysOf(biomeId) {
    const out = [];
    for (let d = 1; d <= days; d++) if (biomeForDay(d).id === biomeId) out.push(d);
    return out;
  }
  function freeSlots(dayList) {
    const out = [];
    for (let i = 0; i < dayList.length; i++) for (let s = 0; s < per; s++) if (!plan[dayList[i] - 1][s]) out.push([dayList[i], s]);
    return out;
  }
  function dayHasFable(d) { return plan[d - 1].some(function (x) { return x && x.kind === "fable"; }); }
  function fableTotal() {
    let n = 0;
    for (let d = 1; d <= days; d++) for (let s = 0; s < per; s++) if (plan[d - 1][s] && plan[d - 1][s].kind === "fable") n++;
    return n;
  }

  // 1. Guaranteed fables.
  const must = FABLES.filter(function (f) { return f.always; }).map(function (f) { return f.id; });
  for (let i = 1; i < run.band.length; i++) {
    const c = companionById(run.band[i].id);
    // "meets" can be one fable id or a list of fable ids.
    const meets = !c.meets ? [] : (Array.isArray(c.meets) ? c.meets : [c.meets]);
    for (let m = 0; m < meets.length; m++) if (must.indexOf(meets[m]) < 0) must.push(meets[m]);
  }
  for (let i = 0; i < must.length; i++) {
    const f = fableById(must[i]);
    if (!f) continue;
    const slots = freeSlots(daysOf(f.biome));
    if (!slots.length) continue;
    const pick = random(slots);
    plan[pick[0] - 1][pick[1]] = { kind: "fable", id: f.id };
    used[f.id] = true;
  }

  // Pick a fable from a biome that hasn't been used this run.
  // Fables you've never seen, or seen but not learned, are more likely.
  function pickFable(biomeId) {
    const options = FABLES.filter(function (f) { return f.biome === biomeId && !used[f.id]; });
    if (!options.length) return null;
    const f = weightedPick(options, function (x) {
      const entry = save.journal[x.id];
      const boost = !entry ? SETTINGS.unseenBoost : (entry.learned ? 1 : SETTINGS.unlearnedBoost);
      return (x.weight || 1) * boost;
    });
    used[f.id] = true;
    return { kind: "fable", id: f.id };
  }
  function addFableToDay(d) {
    const row = plan[d - 1];
    const empty = [];
    for (let s = 0; s < per; s++) if (!row[s]) empty.push(s);
    if (!empty.length) return false;
    const f = pickFable(biomeForDay(d).id);
    if (!f) return false;
    row[random(empty)] = f;
    return true;
  }

  // 2. Each day that has no fable yet gets one with a chance of
  //    SETTINGS.fableChancePerDay, until maxFables is reached.
  const order = [];
  for (let d = 1; d <= days; d++) if (!dayHasFable(d)) order.push(d);
  shuffleList(order);
  for (let i = 0; i < order.length; i++) {
    if (fableTotal() >= SETTINGS.maxFables) break;
    if (random() < SETTINGS.fableChancePerDay) addFableToDay(order[i]);
  }
  // 3. Top up to minFables if the dice were unkind.
  for (let i = 0; i < order.length && fableTotal() < SETTINGS.minFables; i++) {
    if (!dayHasFable(order[i])) addFableToDay(order[i]);
  }

  // 4. Everything else is an everyday encounter, avoiding repeats when possible.
  const usedEnc = {};
  function pickEncounter(biomeId) {
    let options = ENCOUNTERS.filter(function (e) { return e.biomes === "all" || e.biomes.indexOf(biomeId) >= 0; });
    const fresh = options.filter(function (e) { return !usedEnc[e.id]; });
    if (fresh.length) options = fresh;
    const e = weightedPick(options, function (x) { return x.weight || 1; });
    usedEnc[e.id] = true;
    return { kind: "encounter", id: e.id };
  }
  for (let d = 1; d <= days; d++) {
    const biomeId = biomeForDay(d).id;
    for (let s = 0; s < per; s++) if (!plan[d - 1][s]) plan[d - 1][s] = pickEncounter(biomeId);
  }
  // 5. Sometimes, the Old Tortoise's notice is on the village board on the last desert day.
  placeOldTortoiseNotice(plan);
  return plan;
}

// Shuffle a list in place (Fisher-Yates, using p5's random so ?seed= works).
function shuffleList(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random(i + 1));
    const t = list[i]; list[i] = list[j]; list[j] = t;
  }
  return list;
}

// The order the choice buttons appear in. Everyday encounters keep the
// order written in story.js. Fables are SHUFFLED, and the wise choice
// won't land in the same spot twice in a row.
function choiceOrder(data, isFable) {
  const n = data.choices.length;
  const order = [];
  for (let i = 0; i < n; i++) order.push(i);
  if (!isFable) return order;
  for (let tries = 0; tries < 12; tries++) {
    shuffleList(order);
    const wisePos = order.findIndex(function (idx) { return data.choices[idx].wise; });
    if (wisePos !== run.lastWisePos || n < 2) break;
  }
  run.lastWisePos = order.findIndex(function (idx) { return data.choices[idx].wise; });
  return order;
}
// Show the next planned encounter.
function startEncounter() {
  const slot = todaySlots()[run.enc];
  const data = slot.kind === "fable" ? fableById(slot.id) : (slot.kind === "notice" ? noticeEncounterData() : encounterById(slot.id));
  const alive = livingMembers();
  run.current = { kind: slot.kind, id: slot.id, data: data, targetIndex: run.band.indexOf(random(alive)), isNew: false,
                  order: choiceOrder(data, slot.kind === "fable") };
  if (slot.kind === "fable") collectFable(data);
  setScene("encounter");
}

// Witnessing a fable puts it in the Journal (saved right away) and may
// unlock companions for future runs.
// Witnessing a fable puts it in the Journal as SEEN (saved right away).
// LEARNING it (and unlocking companions) happens in applyChoice, when
// the player picks the wise choice.
function collectFable(f) {
  if (run.found.indexOf(f.id) < 0) run.found.push(f.id);
  if (!save.journal[f.id]) {
    save.journal[f.id] = { found: true, learned: false, seen: 0, rescued: false };
    run.current.isNew = true;
    if (run.newFound.indexOf(f.id) < 0) run.newFound.push(f.id);
  }
  save.journal[f.id].seen = (save.journal[f.id].seen || 0) + 1;
  writeSave();
}
// The words for an encounter, plus lines for companions who are along.
function encounterText(e) {
  let t = e.data.text;
  if (e.data.companionLines) {
    for (const id in e.data.companionLines) if (hasCompanion(id)) t += " " + e.data.companionLines[id];
  }
  return t;
}

// What picture to show for an encounter: a fable's own stage, or your
// band walking along with the encounter's prop sprite.
function encounterArt(e) {
  const biome = e.kind === "fable" ? e.data.biome : currentBiome().id;
  let stage = e.data.stage;
  if (!stage) {
    const actors = [{ sprite: "band", path: [[0, 8], [3, 38]] }];
    if (e.data.prop) actors.push({ sprite: e.data.prop, path: [[0, 62]], anim: true });
    stage = { loop: 0, actors: actors };
  }
  return { biome: biome, t: sceneTime(), stage: stage, band: bandSprites(), props: stage.props };
}

function makeChoicePicker(choice) {
  return function () { applyChoice(choice); };
}

function applyChoice(choice) {
  // Remember how things were, so the Tortoise can undo a bad result.
  const snapshot = (hasCompanion("tortoise") && !run.tortoiseUsed) ? JSON.stringify(run) : null;
  report = [];
  let bad = false;
  payCost(choice.cost);
  let text = choice.text, fx = choice.effects;
  if (choice.risk && random() < choice.risk.chance * SETTINGS.riskMultiplier) {
    text = choice.risk.text;
    fx = choice.risk.effects;
  }
  bad = applyEffects(fx, run.band[run.current.targetIndex]);
  if (choice.guest === "accept") acceptOldTortoise();
  const extra = [];
  const e = run.current;
  let notLearned = false;
  if (e.kind === "fable") {
    const entry = save.journal[e.id];
    if (choice.rescue) {
      run.rescues++;
      entry.rescued = true;
      extra.push("You stepped in. This story is marked with a * in your Journal.");
    }
    if (choice.wise) {
      // The wise choice: the fable is LEARNED.
      const first = !entry.learned;
      entry.learned = true;
      if (run.learned.indexOf(e.id) < 0) run.learned.push(e.id);
      if (first && run.newLearned.indexOf(e.id) < 0) run.newLearned.push(e.id);
      extra.push((first ? TEXT.learnedNew : TEXT.learnedAgain).replace("{moral}", e.data.moral));
      // Learning a fable unlocks its companion(s) for future journeys.
      const ul = unlockList(e.data);
      const fresh = [];
      for (let i = 0; i < ul.length; i++) {
        if (!isUnlocked(ul[i])) { save.unlocked.push(ul[i]); run.newUnlocks.push(ul[i]); fresh.push(ul[i]); }
      }
      if (fresh.length) extra.push("Unlocked for future journeys: " + fresh.map(function (id) { return companionById(id).name; }).join(" and ") + "!");
    } else {
      notLearned = true;
      extra.push(TEXT.notLearned);
    }
    writeSave();
  }
  outcome = { title: e.data.title, text: text, changes: report.slice(), extra: extra, bad: bad, notLearned: notLearned, snapshot: snapshot };
  setScene("outcome");
}
// After an outcome: is the Traveler still standing? Next encounter or camp.
function afterOutcome() {
  if (traveler().gone) { endRun(false); return; }
  run.enc++;
  if (run.enc >= SETTINGS.encountersPerDay) {
    if (run.day >= SETTINGS.days) { endRun(true); return; }
    enterCamp();
    return;
  }
  startEncounter();
}

function enterCamp() {
  const n = campActionsTonight();
  camp = { left: n, total: n, done: {}, log: [], tended: {}, fire: false };
  setScene("camp");
}

/* ----- Companion perks ----- */

function useTortoise() {
  // Put everything back the way it was before the choice, and try again.
  // (The Journal keeps what it has already written.)
  const keep = { found: run.found, newFound: run.newFound, newUnlocks: run.newUnlocks, learned: run.learned, newLearned: run.newLearned };
  run = JSON.parse(outcome.snapshot);
  run.found = keep.found; run.newFound = keep.newFound; run.newUnlocks = keep.newUnlocks;
  run.learned = keep.learned; run.newLearned = keep.newLearned;
  run.tortoiseUsed = true;
  setScene("encounter");
}
function useFox() {
  run.foxUsed = true;
  report = [];
  outcome = { title: run.current.data.title, text: "The Fox finds a clever way out that nobody else noticed. You slip past without a scratch.", changes: [], extra: [], bad: false, snapshot: null };
  setScene("outcome");
}

function useHare() {
  run.hareSkipDay = run.day;
  outcome = { title: run.current.data.title, text: "The Hare dashes ahead and you all hurry after him. He'll be too wound up to rest properly tonight.", changes: [], extra: [], bad: false, snapshot: null };
  setScene("outcome");
}

function useCrow() {
  run.crowDay = run.day;
  const next = todaySlots()[run.enc + 1];
  const data = next.kind === "fable" ? fableById(next.id) : (next.kind === "notice" ? noticeEncounterData() : encounterById(next.id));
  const known = next.kind !== "fable" || save.journal[next.id];
  run.crowSaw = { day: run.day, enc: run.enc, what: next.kind === "fable" ? (known ? data.title : "a story you haven't heard") : (next.kind === "notice" ? "a village notice board" : data.title.toLowerCase()) };
}

/* ----- Effects ----- */

// Apply an "effects" object from story.js. target = who {name} is.
// Returns true if anything bad happened (used by the Tortoise).
function applyEffects(fx, target) {
  if (!fx) return false;
  let bad = false;
  const who = fx.who === "traveler" ? traveler() : (target && !target.gone ? target : random(livingMembers()));

  if (fx.food) {
    let n = amount(fx.food);
    if (hasCompanion("ant")) n = n > 0 ? n + 1 : Math.trunc(n / 2);
    const before = run.food;
    run.food = Math.max(0, run.food + n);
    const diff = run.food - before;
    if (diff !== 0) report.push("Food " + (diff > 0 ? "+" : "") + diff);
    if (diff < 0) bad = true;
  }
  if (fx.aid) {
    const before = run.aid;
    run.aid = Math.max(0, run.aid + amount(fx.aid));
    const diff = run.aid - before;
    if (diff !== 0) report.push("First aid " + (diff > 0 ? "+" : "") + diff);
    if (diff < 0) bad = true;
  }
  if (fx.health && who) {
    const n = amount(fx.health);
    changeHealth(who, n);
    report.push(who.name + ": health " + (n > 0 ? "+" : "") + n);
    if (n < 0) bad = true;
  }
  if (fx.allHealth) {
    const n = amount(fx.allHealth);
    const people = livingMembers();
    for (let i = 0; i < people.length; i++) changeHealth(people[i], n);
    report.push("Everyone: health " + (n > 0 ? "+" : "") + n);
    if (n < 0) bad = true;
  }
  if (fx.maxHealth && who && !who.gone) {
    const n = amount(fx.maxHealth);
    const gained = raiseMaxHealth(who, n);
    if (gained > 0) report.push(who.name + ": max health +" + gained + " (now " + who.maxHealth + ")");
    else if (n > 0) report.push(who.name + ": max health is already at its limit (" + who.maxHealth + ").");
  }
  if (fx.status && who && !who.gone) {
    who.status = fx.status;
    report.push(who.name + " is " + fx.status + ".");
    bad = true;
  }
  if (fx.cure) {
    const people = livingMembers();
    for (let i = 0; i < people.length; i++) {
      if (people[i].status !== "ok") { people[i].status = "ok"; report.push(people[i].name + " is feeling better."); }
    }
  }
  checkGone();
  return bad;
}

// A number, or a random whole number between [low, high].
function amount(v) {
  if (Array.isArray(v)) return Math.floor(random(v[0], v[1] + 1));
  return v;
}

// Health is always a whole number from 0 up to the character's own max.
// (Older in-memory values are made whole and kept inside that range.)
function clampHealth(m) {
  if (typeof m.maxHealth !== "number" || !isFinite(m.maxHealth)) m.maxHealth = SETTINGS.startHealth;
  m.maxHealth = constrain(Math.round(m.maxHealth), 1, Math.max(1, SETTINGS.healthCap));
  if (typeof m.health !== "number" || !isFinite(m.health)) m.health = m.maxHealth;
  m.health = constrain(Math.round(m.health), 0, m.maxHealth);
}

function changeHealth(m, n) {
  clampHealth(m);
  m.health = constrain(m.health + Math.round(n), 0, m.maxHealth);
}

// The "maxHealth: 1" effect: raise max health AND current health by n,
// but never above SETTINGS.healthCap. Returns how much it really grew.
function raiseMaxHealth(m, n) {
  clampHealth(m);
  const before = m.maxHealth;
  m.maxHealth = constrain(m.maxHealth + Math.max(0, Math.round(n)), 1, Math.max(m.maxHealth, SETTINGS.healthCap));
  const gained = m.maxHealth - before;
  m.health = Math.min(m.maxHealth, m.health + gained);
  return gained;
}

// Anyone at 0 health leaves the band (companions go home to rest).
function checkGone() {
  for (let i = 0; i < run.band.length; i++) {
    const m = run.band[i];
    if (!m.gone && m.health <= 0) {
      m.gone = true;
      if (i > 0) report.push(TEXT.companionLeaves.replace(/\{name\}/g, m.name));
      else report.push(m.name + " can't go any further.");
    }
  }
}

// "cost" objects look like { food: 2 }. Can we afford it? Pay it.
function canPay(cost) {
  if (!cost) return true;
  for (const k in cost) {
    if (k === "aid" && hasCompanion("crane")) continue;
    if (run[k] < cost[k]) return false;
  }
  return true;
}
function payCost(cost) {
  if (!cost) return;
  for (const k in cost) {
    run[k] -= cost[k];
    report.push((k === "aid" ? "First aid" : "Food") + " -" + cost[k]);
  }
}
function costLabel(cost) {
  if (!cost) return "";
  const parts = [];
  for (const k in cost) parts.push(cost[k] + " " + (k === "aid" ? "first aid" : k));
  return " [" + parts.join(", ") + "]";
}

// Replace {name} and {traveler} in story text.
function fillText(str) {
  const t = run && run.current ? run.band[run.current.targetIndex] : null;
  const who = t ? t.name : "Someone";
  return String(str).replace(/\{name\}/g, who).replace(/\{traveler\}/g, run ? run.name : "The Traveler");
}

/* ----- Camp ----- */

function anyoneNeedsAid() {
  return livingMembers().some(function (m) { return m.status !== "ok" || m.health < m.maxHealth; });
}

function campDid(key, line) {
  camp.done[key] = true;
  camp.left--;
  camp.log.push(line);
}

function campMeal() {
  const n = livingMembers().length;
  run.food -= n * SETTINGS.mealCostPerMember;
  livingMembers().forEach(function (m) { changeHealth(m, SETTINGS.mealHeal); });
  campDid("meal", "A hearty meal. Everyone: health +" + SETTINGS.mealHeal + ".");
}

function campRest() {
  const lines = [];
  livingMembers().forEach(function (m) {
    if (m.id === "hare" && run.hareSkipDay === run.day) { lines.push("Hare is too wound up to rest."); return; }
    changeHealth(m, SETTINGS.restHeal);
    if (m.status !== "ok" && random() < SETTINGS.restRecoverChance) {
      lines.push(m.name + " rests and is no longer " + m.status + ".");
      m.status = "ok";
      camp.tended[m.id] = true;
    }
  });
  campDid("rest", "Rest by the fire. Everyone: health +" + SETTINGS.restHeal + "." + (lines.length ? " " + lines.join(" ") : ""));
}

function campFirstAid() {
  // Treat whoever needs it most: sick/injured first, then the lowest health.
  const people = livingMembers().slice().sort(function (a, b) {
    const sa = a.status !== "ok" ? 0 : 1, sb = b.status !== "ok" ? 0 : 1;
    return sa !== sb ? sa - sb : a.health - b.health;
  });
  const m = people[0];
  const crane = hasCompanion("crane");
  if (!crane) run.aid -= 1;
  const heal = SETTINGS.firstAidHeal + (crane ? SETTINGS.craneFirstAidBonus : 0);
  changeHealth(m, heal);
  const was = m.status;
  m.status = "ok";
  camp.tended[m.id] = true;
  campDid("aid", (crane ? "The Crane tends to " : "First aid for ") + m.name + ": health +" + heal + (was !== "ok" ? ", no longer " + was : "") + ".");
}

function campForage() {
  let food = amount(SETTINGS.forageFood);
  if (hasCompanion("ant")) food += 2;
  run.food += food;
  let line = "You forage nearby: food +" + food + ".";
  if (random() < SETTINGS.forageHerbChance) { run.aid += 1; line += " You also find healing herbs: first aid +1."; }
  campDid("forage", line);
}

// The night passes: supper, sickness, sleep. Then a new day.
function campSleep() {
  report = [];
  const people = livingMembers();
  // Supper
  for (let i = 0; i < people.length; i++) {
    const m = people[i];
    if (run.food >= SETTINGS.foodPerMember) {
      run.food -= SETTINGS.foodPerMember;
    } else {
      changeHealth(m, -SETTINGS.hungryDamage);
      report.push(m.name + " goes to bed hungry: health -" + SETTINGS.hungryDamage);
    }
  }
  if (guestWith()) {
    if (run.food >= SETTINGS.oldTortoiseFood) {
      run.food -= SETTINGS.oldTortoiseFood;
      report.push("Supper for " + people.length + ". " + OLD_TORTOISE.supperLine + " Food left: " + run.food);
    } else {
      report.push("Supper for " + people.length + ". " + OLD_TORTOISE.hungryGuest + " Food left: " + run.food);
    }
  } else {
    report.push("Supper for " + people.length + ". Food left: " + run.food);
  }
  // Sickness and sleep
  for (let i = 0; i < people.length; i++) {
    const m = people[i];
    if (m.status !== "ok" && !camp.tended[m.id]) {
      changeHealth(m, -SETTINGS.sickNightDamage);
      report.push(m.name + " has a rough night (" + m.status + "): health -" + SETTINGS.sickNightDamage);
    } else if (m.status === "ok" && !(m.id === "hare" && run.hareSkipDay === run.day)) {
      changeHealth(m, SETTINGS.nightHeal);
    }
  }
  checkGone();

  const oldBiome = currentBiome();
  const wasTravel = run.dayKind === "travel";
  run.day++;
  run.enc = 0;
  if (wasTravel) run.route++;
  // What kind of day is tomorrow? (Only decides the morning picture and name.)
  const g = run.guest;
  run.morningKind = null;
  if (g && (g.coming || (g.with && !g.atRiver && g.days < 2))) run.morningKind = "extra";
  if (g && g.with && !g.atRiver && g.days >= 2) run.morningKind = "river";
  if (g && g.with && g.atRiver) run.morningKind = "river";
  run.pendingNight = run.dayKind === "stay";
  showMorning(oldBiome);
}

// The "Morning comes" screen for the new day.
function showMorning(oldBiome, afterVisitor) {
  const travelerGone = traveler().gone;
  // A stay on day 10 ends the journey after the night.
  if (run.day > SETTINGS.days) {
    if (travelerGone) { endRun(false); return; }
    if (guestAtRiver()) { partAtRiver(function () { endRun(true); }); return; }
    endRun(true);
    return;
  }
  let newBiome = routeBiome(Math.min(run.route, SETTINGS.days));
  if (run.morningKind === "extra") newBiome = biomeById("desert");
  if (run.morningKind === "river") newBiome = biomeById("river");
  let text = "Morning comes.";
  if (!oldBiome || newBiome.id !== oldBiome.id) text += " " + newBiome.arrive;
  if (run.guest && run.guest.coming) text += " " + OLD_TORTOISE.joinText;
  if (run.pendingNight && !afterVisitor) {
    run.pendingNight = false;
    if (!travelerGone && nightVisitors()) return;   // the visitor screen comes first
  }
  notice = {
    title: "Day " + run.day + ": " + newBiome.name,
    text: travelerGone ? "" : text,
    changes: report.slice(),
    art: { biome: newBiome.id, t: 0, band: bandSprites(), scroll: frameCount * 0.5,
           stage: { loop: 0, actors: [{ sprite: "band", path: [[0, 20], [3, 50]] }] } },
    next: function () { if (travelerGone) endRun(false); else beginDay(); }
  };
  setScene("notice");
}

/* ----- The end ----- */

function endRun(won) {
  run.ended = true;
  save.runs = (save.runs || 0) + 1;
  writeSave();
  // Day 10 reached away from the mountain (extra days used up the time off): the back-to-work ending.
  const endBiome = currentBiome();
  const txt = !won ? TEXT.lose : (endBiome.id === "mountain" ? TEXT.win : TEXT.homeFromRoad);
  const body = won ? pickJourneyEnding(endBiome) : txt.text;
  finalResult = {
    won: won,
    biome: endBiome.id,
    title: txt.title,
    text: body.replace(/\{traveler\}/g, run.name).replace(/\{land\}/g, endBiome.name),
    days: run.day,
    found: run.found.slice(),
    newFound: run.newFound.slice(),
    learned: run.learned.slice(),
    newLearned: run.newLearned.slice(),
    newUnlocks: run.newUnlocks.slice(),
    rescues: run.rescues
  };
  setScene("end");
}


// Pick the short day-10 ending line from JOURNEY_ENDINGS (story.js).
// Land lines for the land the journey ended in, versus fable lines for fables
// LEARNED this journey plus tale lines if a tale was finished this journey.
// If the story group has anything, land or story is picked 50/50, then one
// line inside it. The line from the journey before is skipped when possible.
function pickJourneyEnding(endBiome) {
  const E = JOURNEY_ENDINGS;
  const landLines = (E.land[endBiome.id] && E.land[endBiome.id].length) ? E.land[endBiome.id].slice() : E.land.any.slice();
  const storyLines = [];
  for (let i = 0; i < run.learned.length; i++) {
    const line = E.fables[run.learned[i]];
    if (line) storyLines.push(line);
  }
  const tales = run.finishedTales || [];
  for (let t = 0; t < tales.length; t++) {
    for (let k = 0; k < E.tales.length; k++) storyLines.push(E.tales[k].replace(/\{title\}/g, tales[t]));
  }
  const fill = function (line) { return line.replace(/\{traveler\}/g, run.name); };
  let pool = landLines;
  if (storyLines.length && random() < 0.5) pool = storyLines;
  let choices = pool.filter(function (l) { return fill(l) !== save.lastEnding; });
  if (!choices.length) {
    // Only the last line is left in this group: try the other group before repeating.
    const other = pool === landLines ? storyLines : landLines;
    const alt = other.filter(function (l) { return fill(l) !== save.lastEnding; });
    choices = alt.length ? alt : pool;
  }
  const picked = fill(random(choices));
  save.lastEnding = picked;
  writeSave();
  return picked;
}

/* ---------- 6. DRAWING HELPERS ---------- */

function X0() { return (W - CW) / 2; }

// PIXEL-STYLE UI: boxes, bars and lines are made of whole "art pixels"
// (size U()), so they match the chunky pixel art.
function U() { return PX / S; }
function snap(v) { return Math.round(v * S / PX) * PX / S; }

function blockRect(x, y, w, h, col) {
  noStroke();
  fill(col);
  rect(snap(x), snap(y), Math.max(U(), snap(w)), Math.max(U(), snap(h)));
}

// A blocky frame with the corners cut off, like old pixel-art menus.
function pixelFrame(x, y, w, h, col, fillCol, t) {
  const u = U() * (t || 1);
  x = snap(x); y = snap(y); w = snap(w); h = snap(h);
  noStroke();
  if (fillCol) { fill(fillCol); rect(x + u, y + u, w - 2 * u, h - 2 * u); }
  fill(col);
  rect(x + u, y, w - 2 * u, u);
  rect(x + u, y + h - u, w - 2 * u, u);
  rect(x, y + u, u, h - 2 * u);
  rect(x + w - u, y + u, u, h - 2 * u);
}

// Health notches: ONE notch per health point. Filled notches are the
// current health; empty notches are the missing health, up to the max.
// Returns the width the notches take up.
function drawHealthNotches(x, y, health, maxHealth, col) {
  const u = U();
  x = snap(x); y = snap(y);
  const n = Math.max(1, Math.round(maxHealth));
  const cur = constrain(Math.round(health), 0, n);
  const size = 5 * u;          // each notch is a 5x5 block of art pixels
  const step = size + 2 * u;   // with a small gap between notches
  noStroke();
  for (let i = 0; i < n; i++) {
    const nx = x + i * step;
    if (i < cur) {
      fill(col);
      rect(nx, y, size, size);
    } else {
      // empty notch: a dim outline
      fill(COL.dim);
      rect(nx, y, size, u);
      rect(nx, y + size - u, size, u);
      rect(nx, y, u, size);
      rect(nx + size - u, y, u, size);
    }
  }
  return n * step - 2 * u;
}

// The 10-day journey bar: one block per day, a gap between biomes.
function drawDayBar(x, y, w) {
  const days = SETTINGS.days;
  const gap = 6;
  const groups = Math.ceil(days / SETTINGS.daysPerBiome);
  const cell = (w - gap * (groups - 1)) / days;
  for (let d = 1; d <= days; d++) {
    const g = Math.floor((d - 1) / SETTINGS.daysPerBiome);
    const cx = x + (d - 1) * cell + g * gap;
    const col = d < run.day ? COL.mid : (d === run.day ? COL.hi : COL.faint);
    blockRect(cx + 1, y, cell - 3, 6, col);
  }
}

// The band: name, status, health bar. Landscape = side by side; phone = rows.
function drawBandRows(x, y, w) {
  const members = run.band;
  const cols = landscape() ? members.length : 1;
  const colW = Math.min(280, (w - (cols - 1) * 14) / cols);
  const rowH = 24;
  for (let i = 0; i < members.length; i++) {
    const m = members[i];
    const cx = x + (i % cols) * (colW + 14);
    const cy = y + Math.floor(i / cols) * rowH;
    clampHealth(m);
    const low = m.health <= 1;   // 1 or 0 health: highlight as a warning
    const col = m.gone ? COL.dim : (low ? COL.hi : COL.bright);
    const status = m.gone ? "gone home" : (m.status === "ok" ? "" : m.status);
    // Health bar first, then the name and any problem.
    const barW = drawHealthNotches(cx, cy + 4, m.gone ? 0 : m.health, m.maxHealth, low ? COL.hi : COL.mid);
    txt(m.name + (status ? " (" + status + ")" : ""), cx + barW + 8, cy, 20, col, LEFT);
  }
  return y + Math.ceil(members.length / cols) * rowH;
}

// Text sizes that land on whole screen pixels look crisp.
function crispSize(size) { return Math.max(8, Math.round(size * S)) / S; }

function txt(str, x, y, size, col, align) {
  noStroke();
  fill(col);
  textSize(crispSize(size));
  textAlign(align || LEFT, TOP);
  text(str, snap(x), snap(y));
}

// Split text into lines that fit a width.
function wrapLines(str, size, maxW) {
  textSize(crispSize(size));
  const out = [];
  const paragraphs = String(str).split("\n");
  for (let p = 0; p < paragraphs.length; p++) {
    const words = paragraphs[p].split(" ");
    let line = "";
    for (let i = 0; i < words.length; i++) {
      const test = line === "" ? words[i] : line + " " + words[i];
      if (textWidth(test) > maxW && line !== "") { out.push(line); line = words[i]; }
      else line = test;
    }
    out.push(line);
  }
  return out;
}

// Draw a wrapped paragraph. Returns the y just below it.
// Big text gets a soft phosphor glow.
function para(str, x, y, maxW, size, col, align) {
  const lines = wrapLines(str, size, maxW);
  const lineH = size * 0.95 + 3;
  const glow = size >= 32;
  if (glow) { drawingContext.shadowBlur = 10 * S / 1.5; drawingContext.shadowColor = col; }
  for (let i = 0; i < lines.length; i++) txt(lines[i], x, y + i * lineH, size, col, align || LEFT);
  if (glow) drawingContext.shadowBlur = 0;
  return y + lines.length * lineH;
}

// How tall a wrapped paragraph will be, without drawing it.
function measure(str, size, maxW) {
  return wrapLines(str, size, maxW || CW).length * (size * 0.95 + 3);
}

// How tall the picture can be: whatever room is left between y and the
// buttons after the text, kept between 56 and maxH.
function fitArt(y, textH, maxH) {
  return constrain(Math.floor(buttonsTop() - 12 - y - 8 - textH), 56, maxH);
}

// Screen heading with a pixel line under it. Returns y below the line.
function header(title) {
  const size = landscape() ? 38 : 32;
  const y = para(title, X0(), PAD, CW, size, COL.bright);
  blockRect(X0(), y + 2, CW, U(), COL.dim);
  blockRect(X0(), y + 2 - U(), U(), 3 * U(), COL.bright);
  blockRect(X0() + CW - U(), y + 2 - U(), U(), 3 * U(), COL.bright);
  return y + 10;
}

// Draw a sprite on the REAL canvas (not the pixel buffer), enlarged to
// match the pixel size. If boxW/boxH are given, it is shrunk to fit
// inside that box instead (used for the little companion icons).
function drawUiSprite(name, x, y, boxW, boxH) {
  if (!spriteImgs[name]) return;
  const img = spriteImgs[name][0];
  let k = U();
  if (boxW) k = Math.min(k, boxW / img.width, boxH / img.height);
  noSmooth();
  drawingContext.imageSmoothingEnabled = false;
  image(img, snap(x), snap(y), img.width * k, img.height * k);
}

// Add a button for this frame. enabled and isEnter are optional.
//   isEnter = true means the Enter key picks this button.
function addButton(label, action, enabled, isEnter) {
  buttons.push({ label: label, action: action, enabled: enabled !== false, isEnter: !!isEnter });
}

function hoveredButton() {
  for (let i = 0; i < buttons.length; i++) {
    const b = buttons[i];
    if (b.enabled && b.w && pointInRect(pointer.x, pointer.y, b)) return i;
  }
  return -1;
}

function buttonHeight() { return landscape() ? 38 : 44; }

// Where the top of the button area is (layout pixels).
function buttonsTop() {
  const n = buttons.length;
  if (n === 0) return H - PAD;
  const rows = buttonRowHeights();
  let total = 0;
  for (let i = 0; i < rows.length; i++) total += rows[i] + (i ? 8 : 0);
  return H - PAD - total;
}

// Long button labels wrap onto a second line instead of shrinking, so the
// text stays readable on phones. This works out each row's height.
function buttonText(i) { return (i < 9 ? (i + 1) + ") " : "") + buttons[i].label; }
function buttonFont() { return landscape() ? 22 : 21; }
function buttonWrap(i, bw) {
  return wrapLines(buttonText(i), buttonFont(), bw - 11 * U() - 10);
}
function buttonRowHeights() {
  const n = buttons.length;
  const cols = (n === 1) ? 1 : btnCols;
  const bw = (CW - 8 * (cols - 1)) / cols;
  const rows = [];
  const lineH = buttonFont() * 0.95 + 2;
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols);
    const lines = buttonWrap(i, bw).length;
    const h = buttonHeight() + Math.max(0, lines - 1) * lineH;
    rows[r] = Math.max(rows[r] || 0, h);
  }
  return rows;
}
// Position every button, then draw them at the bottom of the screen.
function layoutAndDrawButtons() {
  const n = buttons.length;
  if (n === 0) return;
  const cols = (n === 1) ? 1 : btnCols;
  const gap = 8;
  const top = buttonsTop();
  const bw = (CW - gap * (cols - 1)) / cols;
  const rowH = buttonRowHeights();
  const rowY = [];
  let acc = top;
  for (let r = 0; r < rowH.length; r++) { rowY[r] = acc; acc += rowH[r] + gap; }

  // The pixel cursor points at the button under the mouse, or blinks
  // next to the button Enter would press.
  let marked = hoveredButton();
  if (marked < 0) {
    marked = 0;
    for (let i = 0; i < n; i++) if (buttons[i].isEnter && buttons[i].enabled) marked = i;
    if (!buttons[marked].enabled) marked = -1;
  }
  const blink = Math.floor(frameCount / 12) % 2 === 0;
  const size = buttonFont();
  const lineH = size * 0.95 + 2;

  for (let i = 0; i < n; i++) {
    const b = buttons[i];
    const r = Math.floor(i / cols);
    b.x = X0() + (i % cols) * (bw + gap);
    b.y = rowY[r];
    b.w = bw;
    b.h = rowH[r];
    const hover = b.enabled && pointInRect(pointer.x, pointer.y, b);
    pixelFrame(b.x, b.y, b.w, b.h, b.enabled ? COL.mid : COL.faint, hover ? COL.faint : COL.bg, 1);
    if (i === marked && (blink || hover)) drawUiSprite("cursor", b.x + 3 * U(), b.y + b.h / 2 - 3.5 * U());
    const lines = buttonWrap(i, bw);
    const col = b.enabled ? (hover ? COL.hi : COL.bright) : COL.dim;
    const y0 = b.y + (b.h - lines.length * lineH) / 2 + 1;
    for (let k = 0; k < lines.length; k++) txt(lines[k], b.x + 11 * U() + (k ? 3 * U() : 0), y0 + k * lineH - 1, size, col, LEFT);
  }
}
function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}


/* ---------- 7. INPUT (taps, clicks, keys) ---------- */

// Convert a screen position into layout pixels.
function toGame(e) {
  const rect = e.target.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height)
  };
}

// Which button is under a point (-1 if none).
function buttonAt(p) {
  for (let i = 0; i < buttons.length; i++) {
    const b = buttons[i];
    if (b.enabled && b.w && pointInRect(p.x, p.y, b)) return i;
  }
  return -1;
}

let gesture = null;   // a finger/mouse press in progress on the patch notes screen

function onPointerDown(e) {
  const p = toGame(e);
  pointer.x = p.x; pointer.y = p.y;
  if (scene === "patchnotes" || scene === "tale") {
    // Remember where the press started; decide between tap and swipe on release.
    gesture = { x: p.x, y: p.y, lastY: p.y, moved: false, button: buttonAt(p), onBar: scene === "tale" ? taleBarHit(p) : patchBarHit(p) };
    if (gesture.onBar) { if (scene === "tale") taleDragBar(p.y); else patchDragBar(p.y); }
    e.preventDefault();
    return;
  }
  const i = buttonAt(p);
  if (i >= 0) pressButton(i);
  e.preventDefault();
}
function onPointerMove(e) {
  const p = toGame(e);
  pointer.x = p.x; pointer.y = p.y;
  if (gesture && (scene === "patchnotes" || scene === "tale")) {
    const scrollBy = scene === "tale" ? taleScrollBy : patchScrollBy;
    if (gesture.onBar) { if (scene === "tale") taleDragBar(p.y); else patchDragBar(p.y); return; }
    if (Math.abs(p.y - gesture.y) > 6 || Math.abs(p.x - gesture.x) > 6) gesture.moved = true;
    if (gesture.moved) scrollBy(gesture.lastY - p.y);   // swipe up = read further down
    gesture.lastY = p.y;
  }
}
function onPointerUp(e) {
  if (gesture) {
    // A press that didn't move is a tap: press the button it started on.
    if ((scene === "patchnotes" || scene === "tale") && !gesture.moved && !gesture.onBar && gesture.button >= 0) {
      const rel = toGame(e);
      if (buttonAt(rel) === gesture.button) pressButton(gesture.button);
    }
    gesture = null;
  }
  // On touch screens, forget the finger so no button stays highlighted.
  if (e.pointerType !== "mouse") { pointer.x = -1; pointer.y = -1; }
}

function pressButton(i) {
  const b = buttons[i];
  if (!b || !b.enabled) return;
  buttons = [];        // so a double-press can't hit a stale button
  b.action();
}

function keyPressed() {
  if (scene === "tale") {
    const k = String(key).toLowerCase();
    if (keyCode === ENTER || key === " ") { taleScroll = 0; taleView.next(); return false; }
    if (keyCode === DOWN_ARROW || k === "s") { taleScrollBy(28); return false; }
    if (keyCode === UP_ARROW || k === "w") { taleScrollBy(-28); return false; }
    if (keyCode === 34) { taleScrollBy(200); return false; }
    if (keyCode === 33) { taleScrollBy(-200); return false; }
    return false;
  }
  if (scene === "patchnotes") {
    const k = String(key).toLowerCase();
    const page = Math.max(40, patchView.h - 30);
    if (keyCode === ESCAPE || keyCode === ENTER || key === " ") { closePatchNotes(); return false; }
    if (keyCode === DOWN_ARROW || k === "s") { patchScrollBy(28); return false; }
    if (keyCode === UP_ARROW || k === "w") { patchScrollBy(-28); return false; }
    if (keyCode === 34) { patchScrollBy(page); return false; }    // Page Down
    if (keyCode === 33) { patchScrollBy(-page); return false; }   // Page Up
    if (keyCode === 35) { patchScroll = patchMaxScroll; return false; }  // End
    if (keyCode === 36) { patchScroll = 0; return false; }               // Home
    return false;   // number keys do nothing here
  }
  if (key >= "1" && key <= "9") { pressButton(Number(key) - 1); return false; }
  if (keyCode === ENTER || key === " ") {
    let idx = 0;
    for (let i = 0; i < buttons.length; i++) if (buttons[i].isEnter && buttons[i].enabled) idx = i;
    pressButton(idx);
    return false;
  }
}


/* ---------- 8. PATCH NOTES SCREEN ----------
   A scrollable box of update notes, opened from the title screen.
   The notes themselves live in patchnotes.js (easy to edit).
   The look borrows from Noita's "Release Notes": one big framed box of
   plain text, a short welcome at the top, each version headed by its
   date, section headings, and a thin scrollbar on the right. The colors
   stay Fable Quest's green-on-black.
   ------------------------------------------- */

// Remembers the newest version the player has opened the notes for.
// This is a SEPARATE localStorage key, so the saved Journal
// (fablequest-save-v1) is never touched.
const PATCH_SEEN_KEY = "fablequest-patchnotes-seen";
let patchSeen = null;
let patchButtonIndex = -1;
let patchScroll = 0;        // how far down the notes are scrolled (layout pixels)
let patchMaxScroll = 0;
let patchView = { x: 0, y: 0, w: 0, h: 0 };   // the inside of the notes box
let patchBar = null;        // the scrollbar track, for dragging it

function latestPatchVersion() {
  return (typeof PATCH_NOTES !== "undefined" && PATCH_NOTES.length) ? String(PATCH_NOTES[0].version) : "";
}
function loadPatchSeen() {
  try { return localStorage.getItem(PATCH_SEEN_KEY); } catch (e) { return null; }
}
function patchNotesAreNew() {
  return latestPatchVersion() !== "" && patchSeen !== latestPatchVersion();
}
function markPatchNotesSeen() {
  patchSeen = latestPatchVersion();
  try { localStorage.setItem(PATCH_SEEN_KEY, patchSeen); } catch (e) { /* fine */ }
}

function openPatchNotes() {
  patchScroll = 0;
  markPatchNotesSeen();
  setScene("patchnotes");
}
function closePatchNotes() {
  gesture = null;
  setScene("title");
}

function patchScrollBy(dy) {
  patchScroll = constrain(patchScroll + dy, 0, patchMaxScroll);
}

// Is the point on the scrollbar (a bit wider than the bar, so fingers can grab it)?
function patchBarHit(p) {
  if (!patchBar || patchMaxScroll <= 0) return false;
  return p.x >= patchBar.x - 10 && p.x <= patchBar.x + patchBar.w + 8 &&
         p.y >= patchBar.y - 4 && p.y <= patchBar.y + patchBar.h + 4;
}
function patchDragBar(py) {
  if (!patchBar || patchMaxScroll <= 0) return;
  const travel = patchBar.h - patchBar.thumbH;
  if (travel <= 0) return;
  const f = constrain((py - patchBar.y - patchBar.thumbH / 2) / travel, 0, 1);
  patchScroll = f * patchMaxScroll;
}

// Build the notes as a list of drawable lines: { text, size, col, gap }
// gap = extra space above the line.
function patchNoteLines(maxW) {
  const land = landscape();
  const body = land ? 21 : 22;
  const out = [];
  // Wrapped bullet lines are indented a bit more (hanging indent), so they
  // are wrapped to a slightly narrower width to keep clear of the scrollbar.
  const HANG = 12;
  const add = function (text, size, col, gap, indent) {
    indent = indent || 0;
    let lines = wrapLines(text, size, maxW - indent);
    if (indent && lines.length > 1) {
      lines = [lines[0]].concat(wrapLines(lines.slice(1).join(" "), size, maxW - indent - HANG));
    }
    for (let i = 0; i < lines.length; i++) {
      out.push({ text: lines[i], size: size, col: col, gap: i === 0 ? (gap || 0) : 0, indent: indent + (i > 0 && indent ? HANG : 0) });
    }
  };
  if (typeof PATCH_WELCOME !== "undefined") {
    PATCH_WELCOME.forEach(function (line, i) { add(line, body, i === 0 ? COL.hi : COL.bright, i === 0 ? 0 : 1); });
  }
  const notes = (typeof PATCH_NOTES !== "undefined") ? PATCH_NOTES : [];
  notes.forEach(function (n) {
    const head = "PATCH NOTES - " + n.version + (n.date ? " - " + n.date : "");
    add(head, land ? 25 : 26, COL.hi, 22);
    if (n.title) add(n.title, body, COL.mid, 1);
    (n.sections || []).forEach(function (sec) {
      add(String(sec.heading).toUpperCase(), land ? 27 : 28, COL.bright, 12);
      (sec.lines || []).forEach(function (line) {
        add("* " + line, body, COL.bright, 2, 14);
      });
    });
  });
  add("- end of patch notes -", 19, COL.dim, 24);
  return out;
}

function scenePatchNotes() {
  const u = U();
  // Heading
  let y = header("Patch Notes");
  const newest = (typeof PATCH_NOTES !== "undefined" && PATCH_NOTES.length) ? PATCH_NOTES[0] : null;
  y = para("Fable Quest " + (newest ? newest.version : "") + (newest && newest.date ? "  -  " + newest.date : ""), X0(), y - 2, CW, 19, COL.mid);

  btnCols = 1;
  addButton("OK", closePatchNotes, true, true);

  // The big framed box, like Noita's release notes box.
  const boxX = X0(), boxY = y + 8;
  const boxW = CW, boxH = buttonsTop() - 10 - boxY;
  pixelFrame(boxX, boxY, boxW, boxH, COL.mid, "#010402", 1);
  // small bright corner ticks, a nod to the terminal frames
  [[boxX, boxY], [boxX + boxW - 3 * u, boxY], [boxX, boxY + boxH - u], [boxX + boxW - 3 * u, boxY + boxH - u]].forEach(function (c) {
    blockRect(c[0], c[1], 3 * u, u, COL.bright);
  });

  const padIn = landscape() ? 16 : 12;
  const barW = 3 * u;
  const viewX = boxX + padIn;
  const viewY = boxY + 4 * u + 6;
  // Keep the text clear of the scrollbar: leave a gap of at least 3 art
  // pixels (and at least 10 layout pixels) between the longest line and
  // the left edge of the scrollbar handle.
  const barLeft = boxX + boxW - barW - 5 * u;
  const barGap = Math.max(14, 4 * u);
  const viewW = barLeft - barGap - viewX;
  const viewH = boxH - 8 * u - 12;
  patchView = { x: viewX, y: viewY, w: viewW, h: viewH };

  const lines = patchNoteLines(viewW);
  // Lay out lines and measure total height.
  let total = 0;
  lines.forEach(function (l) { l.h = l.size * 0.95 + 3; total += l.gap + l.h; });
  patchMaxScroll = Math.max(0, total - viewH);
  patchScroll = constrain(patchScroll, 0, patchMaxScroll);

  // Draw only the lines inside the box (clip to the box).
  const ctx = drawingContext;
  ctx.save();
  ctx.beginPath();
  // The context is already scaled by S, so use layout pixels directly.
  ctx.rect(snap(boxX + 2 * u), snap(viewY - 3), snap(boxW - 4 * u), snap(viewH + 6));
  ctx.clip();
  let ly = viewY - patchScroll;
  lines.forEach(function (l) {
    ly += l.gap;
    if (ly + l.h > viewY - 4 && ly < viewY + viewH + 4) txt(l.text, viewX + l.indent, ly, l.size, l.col);
    ly += l.h;
  });
  ctx.restore();

  // Scrollbar on the right inside the frame: thin track, square handle, end caps.
  const bx = boxX + boxW - barW - 4 * u;
  const by = boxY + 4 * u;
  const bh = boxH - 8 * u;
  if (patchMaxScroll > 0) {
    blockRect(bx, by, u, bh, COL.faint);
    blockRect(bx + barW - u, by, u, bh, COL.faint);
    blockRect(bx, by, barW, u, COL.dim);
    blockRect(bx, by + bh - u, barW, u, COL.dim);
    const thumbH = Math.max(6 * u, bh * viewH / total);
    const ty = by + (bh - thumbH) * (patchScroll / patchMaxScroll);
    pixelFrame(bx - u, ty, barW + 2 * u, thumbH, COL.bright, COL.bg, 1);
    patchBar = { x: bx - u, y: by, w: barW + 2 * u, h: bh, thumbH: thumbH };
  } else {
    patchBar = null;
  }

}

// Draw the small blinking "NEW" mark on the Patch Notes button on the title screen.
function drawPatchNewBadge() {
  if (scene !== "title" || !patchNotesAreNew()) return;
  const b = buttons[patchButtonIndex];
  if (!b || !b.w) return;
  const u = U();
  const label = "NEW";
  // Like a notification sticker: sits on the button's top-right corner,
  // overlapping its top edge, with a black outline so it stands out.
  const size = landscape() ? 22 : 24;
  textSize(crispSize(size));
  const w = snap(textWidth(label) + 6 * u), h = snap(size + 4);
  const x = snap(Math.min(b.x + b.w - w + 2 * u, W - w - u));
  const y = snap(b.y - h * 0.3);   // mostly on the button, poking above its top edge
  const on = Math.floor(frameCount / 15) % 2 === 0;
  // black outline (a slightly bigger box behind), then the badge itself
  pixelFrame(x - u, y - u, w + 2 * u, h + 2 * u, COL.bg, COL.bg, 1);
  pixelFrame(x, y, w, h, COL.hi, on ? COL.hi : COL.bright, 1);
  txt(label, x + w / 2, y + (h - size) / 2 - 2, size, COL.bg, CENTER);
}


/* ---------- 9. THE OLD TORTOISE (guest), TORTOISE TALES, NIGHT VISITORS ----------
   A guest travels with the band for a while but is NOT a companion:
   no companion slot, no perk, no health bar. Only the Old Tortoise uses
   this right now, but the guest state lives in run.guest so other ways
   of meeting him can reuse it.

   run.guest:
     coming     true after you accept, until he joins at dawn the next day
     with       true while he travels with you
     atRiver    true once you reach the river with him (until you part)
     days       how many days he has been in the party so far
     tale       { id, half }  the tale he is telling (half = halves told so far), or null
   run.route    which planned day of the route (run.plan) today plays.
                Extra days with the tortoise and stays by the river don't
                move the route forward, so later lands get cut by day 10.
   run.dayKind  "travel", "extra" (extra desert day with him) or "stay" (camped by the river)
   run.slots    today's 3 encounters when today isn't a planned route day
   ------------------------------------------------------------------------------ */

let story = null;        // the story screen being shown (morning choices, goodbyes...)
let taleView = null;     // the tale screen being shown
let visitor = null;      // the night visitor screen being shown
let journalTale = null;  // a tale being reread from the Journal, or null
let talesPage = 0;

function guestWith() { return !!(run && run.guest && run.guest.with); }
function guestAtRiver() { return !!(run && run.guest && run.guest.atRiver); }

// Today's 3 encounter slots.
function todaySlots() {
  if (run.slots) return run.slots;
  return run.plan[Math.min(run.route, run.plan.length) - 1];
}

// 3 everyday desert encounters for an extra desert day (no fables).
function desertDaySlots() {
  const out = [];
  for (let i = 0; i < SETTINGS.encountersPerDay; i++) {
    let options = ENCOUNTERS.filter(function (e) {
      return (e.biomes === "all" || e.biomes.indexOf("desert") >= 0) && !out.some(function (o) { return o.id === e.id; });
    });
    out.push({ kind: "encounter", id: random(options).id });
  }
  return out;
}

// The biome of a planned route day.


/* ----- Planning: put his notice on day 4 sometimes ----- */

function placeOldTortoiseNotice(plan) {
  // The last desert day.
  let day = 0;
  for (let d = 1; d <= SETTINGS.days; d++) if (biomeForDay(d).id === "desert") day = d;
  if (!day) return;
  // Decide with a hash of the planned encounters instead of random(), so the
  // game's random sequence is untouched: runs without him play exactly as before.
  let h = 2166136261;
  const key = plan.map(function (row) { return row.map(function (x) { return x.kind[0] + x.id; }).join(","); }).join(";");
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  const roll = ((h >>> 0) % 100000) / 100000;
  if (roll >= SETTINGS.oldTortoiseChance) return;
  const row = plan[day - 1];
  let slots = [];
  for (let s = 0; s < row.length; s++) if (row[s].kind !== "fable") slots.push(s);
  if (!slots.length) for (let s = 0; s < row.length; s++) slots.push(s);
  // Pick the slot from the hash too, so no random() call is used here.
  row[slots[Math.floor((h >>> 0) / 100000) % slots.length]] = { kind: "notice", id: "old-tortoise" };
}

/* ----- The notice board encounter ----- */

function noticeEncounterData() {
  const n = OLD_TORTOISE.notice;
  return { title: n.title, text: n.text, stage: n.stage,
    choices: [
      { label: n.accept, text: n.acceptText, effects: {}, guest: "accept" },
      { label: n.decline, text: n.declineText, effects: {}, guest: "decline" }
    ] };
}

function acceptOldTortoise() {
  run.guest = { id: "oldTortoise", coming: true, with: false, atRiver: false, days: 0, tale: null, joinedDay: 0 };
}

/* ----- Tales ----- */

function taleById(id) { return (typeof TALES !== "undefined" ? TALES : []).filter(function (t) { return t.id === id; })[0]; }
function heardTales() { if (!save.tales || typeof save.tales !== "object") save.tales = {}; return save.tales; }
function talesHeardCount() { const h = heardTales(); return TALES.filter(function (t) { return h[t.id]; }).length; }

// Pick the next tale: weighted toward animal fables and fables without
// their own encounter, and toward tales not heard yet.
function pickTale() {
  const list = (typeof TALES !== "undefined") ? TALES : [];
  if (!list.length) return null;
  const heard = heardTales();
  const current = run.guest && run.guest.tale ? run.guest.tale.id : null;
  const weight = function (t) {
    let w = 1;
    if (t.animal) w *= SETTINGS.taleAnimalWeight;
    if (!t.inGame) w *= SETTINGS.taleNoEncounterWeight;
    if (!heard[t.id]) w *= SETTINGS.taleUnheardWeight;
    return w;
  };
  let options = list.filter(function (t) { return t.id !== current; });
  const unheard = options.filter(function (t) { return !heard[t.id]; });
  if (unheard.length) options = unheard;       // prefer tales not heard yet
  return weightedPick(options, weight);
}

// Which half, if any, he tells at tonight's camp. Returns 1, 2 or 0.
function taleHalfTonight() {
  const g = run.guest;
  if (!g || !g.with) return 0;
  if (run.dayKind === "extra") return g.days === 1 ? 1 : (g.days === 2 ? 2 : 0);
  if (run.dayKind === "stay") return (g.tale && g.tale.half === 1) ? 2 : 1;
  return 0;
}

// Prepare tonight's tale half and show it. next = what happens after reading.
function showTaleHalf(half, next) {
  const g = run.guest;
  const T = OLD_TORTOISE;
  let intro, tale;
  if (half === 1) {
    tale = pickTale();
    g.tale = { id: tale.id, half: 1 };
    intro = (run.dayKind === "stay" ? T.taleIntroRiverFirst : T.taleIntroFirst).replace("{title}", tale.title);
  } else {
    tale = taleById(g.tale.id);
    g.tale.half = 2;
    intro = run.dayKind === "stay" ? T.taleIntroRiverSecond : T.taleIntroSecond;
  }
  const lines = [];
  if (half === 2) {
    heardTales()[tale.id] = true;
    if (!run.finishedTales) run.finishedTales = [];
    if (run.finishedTales.indexOf(tale.title) < 0) run.finishedTales.push(tale.title);
    writeSave();
    lines.push(T.taleDone);
  } else {
    lines.push(T.taleToBeContinued);
  }
  taleView = {
    title: tale.title,
    subtitle: "Tortoise Tale  -  " + (half === 1 ? "part 1 of 2" : "part 2 of 2"),
    intro: intro,
    body: half === 1 ? tale.half1 : tale.half2,
    lines: lines,
    art: { biome: currentBiome().id, night: true, props: false, band: bandSprites(),
           stage: { actors: [{ sprite: "campfire", path: [[0, 50]], anim: true }, { sprite: "oldTortoise", path: [[0, 66]], flip: true }] } },
    next: next
  };
  taleScroll = 0;
  setScene("tale");
}

// After camp: tonight's tale (if any), then sleep.
function campToSleep() {
  const half = taleHalfTonight();
  if (half) showTaleHalf(half, campSleep);
  else campSleep();
}

/* ----- Mornings ----- */

// Called when a new day starts (after the "Morning comes" screen), and
// at the start of a run. Handles the tortoise's mornings, then starts the day.
function beginDay() {
  run.morningKind = null;
  const g = run.guest;
  if (g && g.coming && !g.with) {
    g.coming = false;
    g.with = true;
    g.joinedDay = run.day;
  }
  if (g && g.with && !g.atRiver) {
    if (g.days === 1 && run.day > g.joinedDay) {
      // Morning of his second day: keep going, or part ways.
      showStory({
        title: OLD_TORTOISE.morningChoice.title.replace("{day}", run.day),
        text: OLD_TORTOISE.morningChoice.text,
        art: tortoiseArt("desert", false),
        buttons: [
          { label: OLD_TORTOISE.keepGoing, action: function () { startExtraDay(); } },
          { label: OLD_TORTOISE.partEarly, action: partEarly }
        ]
      });
      return;
    }
    if (g.days >= 2) {
      // His third day: the river.
      g.atRiver = true;
      showRiverChoice(true);
      return;
    }
    startExtraDay();
    return;
  }
  if (g && g.with && g.atRiver) {
    if (run.day >= SETTINGS.days) {
      // Day 10 by the river: time to go home.
      partAtRiver(function () { endRun(true); });
      return;
    }
    showRiverChoice(false);
    return;
  }
  startTravelDay();
}

function startExtraDay() {
  const g = run.guest;
  g.days++;
  run.dayKind = "extra";
  run.slots = desertDaySlots();
  run.enc = 0;
  startEncounter();
}

function startTravelDay() {
  run.dayKind = "travel";
  run.slots = null;
  run.enc = 0;
  startEncounter();
}

function partEarly() {
  const g = run.guest;
  const lost = g.tale && g.tale.half === 1;
  g.with = false;
  g.tale = null;
  showStory({
    title: "Parting Ways",
    text: OLD_TORTOISE.partEarlyText + (lost ? " " + OLD_TORTOISE.taleHalfLost : ""),
    art: tortoiseArt("desert", false),
    buttons: [{ label: "Continue", action: startTravelDay }]
  });
}

function showRiverChoice(arriving) {
  run.morningKind = "river";   // the header shows the river while he is by it
  const m = arriving ? OLD_TORTOISE.riverArrive : OLD_TORTOISE.riverMorning;
  const buttons = [
    { label: OLD_TORTOISE.moveOn, action: function () { partAtRiver(startTravelDay); } },
    { label: OLD_TORTOISE.campNear, action: startStayDay }
  ];
  showStory({ title: m.title.replace("{day}", run.day), text: m.text, art: tortoiseArt("river", false), buttons: buttons });
}

function startStayDay() {
  run.dayKind = "stay";
  run.slots = null;
  run.enc = 0;
  showStory({
    title: "Day " + run.day + ": Camped by the River",
    text: OLD_TORTOISE.stayDayText,
    art: tortoiseArt("river", false),
    buttons: [{ label: "Continue to camp", action: function () {
      const n = campActionsTonight();
      camp = { left: n, total: n, done: {}, log: [], tended: {}, fire: false };
      setScene("camp");
    } }]
  });
}

// Parting at the river: he says his goodbye line (verbatim).
function partAtRiver(next) {
  const g = run.guest;
  const lost = g.tale && g.tale.half === 1;
  g.with = false;
  g.atRiver = false;
  g.tale = null;
  showStory({
    title: "Goodbye, Old Tortoise",
    text: OLD_TORTOISE.goodbyeIntro + "\n\n\"" + OLD_TORTOISE.goodbye + "\"" + (lost ? "\n\n" + OLD_TORTOISE.taleHalfLost : ""),
    art: tortoiseArt("river", false),
    buttons: [{ label: "Continue", action: next }]
  });
}

function tortoiseArt(biome, night) {
  return { biome: biome, night: night, props: biome !== "desert", band: bandSprites(),
    stage: { actors: [{ sprite: "oldTortoise", path: [[0, 62]] }, { sprite: "band", path: [[0, 30]], flip: true }] } };
}

function showStory(s) {
  story = s;
  setScene("story");
}

function sceneStory() {
  const s = story;
  btnCols = 1;
  s.buttons.forEach(function (b, i) { addButton(b.label, b.action, true, i === 0); });
  let y = journeyHeader("");
  const textH = measure(s.title, 28) + 4 + measure(s.text, 22);
  const artH = fitArt(y, textH, landscape() ? 170 : 240);
  s.art.t = sceneTime();
  drawArt(y, artH, s.art);
  y += artH + 8;
  y = para(s.title, X0(), y, CW, 28, COL.hi);
  para(s.text, X0(), y + 4, CW, 22, COL.bright);
}

/* ----- Camp by the river: building a fire ----- */

function campBuildFire() {
  camp.fire = true;
  campDid("fire", RIVER_FIRE.done);
}

/* ----- Night visitors ----- */

// Does the band have a torch tonight? A fire built at camp gives one.
// (Later, a weapon from an inventory could count here too.)
function hasTorchTonight() {
  return !!(camp && camp.fire);
}

// Chance of getting hurt in a fight with a pack of wolves.
function wolfFightRisk(pack, torch) {
  let r = torch ? SETTINGS.wolfTorchRisk : SETTINGS.wolfNoTorchRisk;
  r += (pack - 1) * SETTINGS.wolfRiskPerExtraWolf;
  r -= (livingMembers().length - 1) * SETTINGS.wolfHelpPerCompanion;
  return constrain(r, 0, SETTINGS.wolfRiskMax);
}
function wolfFoodCost(pack) { return pack * SETTINGS.wolfFoodPerWolf; }

// After the night passes on a river stay: does anyone visit?
function nightVisitors() {
  if (run.dayKind !== "stay" || traveler().gone) return false;
  if (random() >= SETTINGS.riverWolfChance) {
    report.push(NIGHT_VISITORS[0].quiet);
    return false;
  }
  const pack = Math.floor(random(SETTINGS.wolfPackMin, SETTINGS.wolfPackMax + 1));
  visitor = { id: "wolves", pack: pack, result: null, morningBiome: currentBiome() };
  setScene("visitor");
  return true;
}

function wolves() { return NIGHT_VISITORS.filter(function (v) { return v.id === "wolves"; })[0]; }

function wolfThrowFood() {
  const w = wolves();
  const cost = wolfFoodCost(visitor.pack);
  run.food -= cost;
  visitor.result = { text: w.foodText, changes: ["Food -" + cost] };
}
function wolfFight(torch) {
  const w = wolves();
  report = [];
  const risk = wolfFightRisk(visitor.pack, torch);
  let text = torch ? w.torchText : w.noTorchText;
  if (random() < risk * SETTINGS.riskMultiplier) {
    const target = random(livingMembers());
    const dmg = visitor.pack >= SETTINGS.wolfBigPackFrom ? SETTINGS.wolfInjuryBigPack : SETTINGS.wolfInjury;
    changeHealth(target, -dmg);
    report.push(target.name + ": health -" + dmg);
    text = (torch ? w.torchHurt : w.noTorchHurt).replace(/\{name\}/g, target.name);
    checkGone();
  }
  visitor.result = { text: text, changes: report.slice() };
}

function sceneVisitor() {
  const w = wolves();
  const v = visitor;
  btnCols = 1;
  if (v.result) {
    addButton("Continue", function () { visitorDone(); }, true, true);
  } else {
    const cost = wolfFoodCost(v.pack);
    const afford = run.food >= cost;
    addButton(afford ? w.food + " [" + cost + " food]" : w.foodTooLittle, wolfThrowFood, afford);
    if (hasTorchTonight()) addButton(w.torch, function () { wolfFight(true); });
    addButton(w.noTorch, function () { wolfFight(false); });
  }
  let y = journeyHeader("Night");
  const text = v.result ? v.result.text : (v.pack === 1 ? w.textOne : w.textMany.replace("{n}", v.pack));
  const changes = v.result ? v.result.changes : [];
  let textH = measure(w.title, 28) + 4 + measure(text, 22);
  changes.forEach(function (c) { textH += 1 + measure("> " + c, 20); });
  const artH = fitArt(y, textH, landscape() ? 170 : 240);
  const actors = [{ sprite: "campfire", path: [[0, 30]], anim: true }];
  for (let i = 0; i < v.pack; i++) actors.push({ sprite: "wolf", path: [[0, 86 - i * 9]], flip: true, outline: true });
  actors.push({ sprite: "oldTortoise", path: [[0, 14]] });
  drawArt(y, artH, { biome: "river", night: true, props: false, t: sceneTime(), band: bandSprites(), stage: { actors: actors } });
  y += artH + 8;
  y = para(w.title, X0(), y, CW, 28, COL.hi);
  y = para(text, X0(), y + 4, CW, 22, COL.bright);
  changes.forEach(function (c) { y = para("> " + c, X0(), y + 1, CW, 20, COL.mid); });
}

// After the visitor leaves: the morning comes (or the journey ends).
function visitorDone() {
  const b = visitor && visitor.morningBiome;
  visitor = null;
  showMorning(b || null, true);
}



/* ----- The tale screen (scrollable, also used to reread from the Journal) ----- */

let taleScroll = 0;
let taleMaxScroll = 0;
let taleBar = null;
let taleViewport = null;

function taleLines(maxW) {
  const v = taleView;
  const land = landscape();
  const body = land ? 22 : 22;
  const out = [];
  const add = function (text, size, col, gap) {
    const lines = wrapLines(text, size, maxW);
    for (let i = 0; i < lines.length; i++) out.push({ text: lines[i], size: size, col: col, gap: i === 0 ? (gap || 0) : 0 });
  };
  if (v.intro) add(v.intro, body, COL.hi, 0);
  // Keep Josef's own line breaks (poems, his notes).
  String(v.body).split("\n").forEach(function (paraLine, i) {
    if (paraLine.trim() === "") return;
    add(paraLine, body, COL.bright, i === 0 ? 14 : 10);
  });
  (v.lines || []).forEach(function (l, i) { add(l, body, COL.mid, i === 0 ? 16 : 4); });
  return out;
}

function sceneTale() {
  const v = taleView;
  btnCols = 1;
  addButton(v.buttonLabel || "Continue", function () { taleScroll = 0; v.next(); }, true, true);
  let y = header(v.title);
  y = para(v.subtitle, X0(), y - 4, CW, 19, COL.mid);

  const u = U();
  const boxX = X0(), boxY = y + 6;
  const boxW = CW, boxH = buttonsTop() - 10 - boxY;
  pixelFrame(boxX, boxY, boxW, boxH, COL.mid, "#010402", 1);
  const padIn = landscape() ? 16 : 12;
  const barW = 3 * u;
  const viewX = boxX + padIn;
  const viewY = boxY + 4 * u + 6;
  const barLeft = boxX + boxW - barW - 5 * u;
  const viewW = barLeft - Math.max(14, 4 * u) - viewX;
  const viewH = boxH - 8 * u - 12;
  taleViewport = { x: boxX, y: boxY, w: boxW, h: boxH };

  const lines = taleLines(viewW);
  let total = 0;
  lines.forEach(function (l) { l.h = l.size * 0.95 + 4; total += l.gap + l.h; });
  taleMaxScroll = Math.max(0, total - viewH);
  taleScroll = constrain(taleScroll, 0, taleMaxScroll);

  const ctx = drawingContext;
  ctx.save();
  ctx.beginPath();
  ctx.rect(snap(boxX + 2 * u), snap(viewY - 3), snap(boxW - 4 * u), snap(viewH + 6));
  ctx.clip();
  let ly = viewY - taleScroll;
  lines.forEach(function (l) {
    ly += l.gap;
    // Only draw a line if all of it fits: a line that runs past the bottom
    // stays hidden (scroll for it) instead of being sliced by the box edge.
    const fitsBelow = taleScroll >= taleMaxScroll - 0.5 || ly + l.h <= viewY + viewH + 3;
    if (fitsBelow && ly + l.h > viewY - 4 && ly < viewY + viewH + 4) txt(l.text, viewX, ly, l.size, l.col);
    ly += l.h;
  });
  ctx.restore();

  const bx = boxX + boxW - barW - 4 * u;
  const by = boxY + 4 * u;
  const bh = boxH - 8 * u;
  if (taleMaxScroll > 0) {
    blockRect(bx, by, u, bh, COL.faint);
    const thumbH = Math.max(6 * u, bh * viewH / total);
    const ty = by + (bh - thumbH) * (taleScroll / taleMaxScroll);
    pixelFrame(bx - u, ty, barW + 2 * u, thumbH, COL.bright, COL.bg, 1);
    taleBar = { x: bx - u, y: by, w: barW + 2 * u, h: bh, thumbH: thumbH };
    if (taleScroll < taleMaxScroll - 1) txt("scroll for more", boxX + boxW - 8 * u, boxY + boxH - 2, 16, COL.dim, RIGHT);
  } else {
    taleBar = null;
  }
}

function taleScrollBy(dy) { taleScroll = constrain(taleScroll + dy, 0, taleMaxScroll); }
function taleBarHit(p) {
  if (!taleBar || taleMaxScroll <= 0) return false;
  return p.x >= taleBar.x - 10 && p.x <= taleBar.x + taleBar.w + 8 && p.y >= taleBar.y - 4 && p.y <= taleBar.y + taleBar.h + 4;
}
function taleDragBar(py) {
  if (!taleBar || taleMaxScroll <= 0) return;
  const travel = taleBar.h - taleBar.thumbH;
  if (travel <= 0) return;
  taleScroll = constrain((py - taleBar.y - taleBar.thumbH / 2) / travel, 0, 1) * taleMaxScroll;
}

// Open a saved tale from the Journal.
function rereadTale(id) {
  const t = taleById(id);
  journalTale = id;
  taleView = {
    title: t.title,
    subtitle: "Tortoise Tale",
    intro: "",
    body: t.half1 + t.sep + t.half2,
    lines: [],
    buttonLabel: "Back to Tortoise Tales",
    next: function () { journalTale = null; setScene("journal"); }
  };
  taleScroll = 0;
  setScene("tale");
}
