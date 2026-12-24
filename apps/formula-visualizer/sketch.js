// sketch.js - sets up the canvas, the shared controls (play/pause and speed),
// the formula menu, and touch / mouse / keyboard input.
// The picture of each formula is drawn by its own file (euler.js, ...).
//
// Every formula file adds one object to the FORMULAS list (see theme.js).
// sketch.js runs whichever one is chosen in the menu. A formula object has:
//   name        text shown in the menu
//   reset()     start again from the beginning, ending any drag
//   layout(w, h) work out positions for a canvas of this size
//   update(dt)  advance the animation by dt milliseconds (only called while playing)
//   draw()      draw the formula's picture
//   controls    optional: extra controls the formula draws and handles itself
//   press(x, y), drag(x, y), release()   optional: pointer on the picture
//   keyPressed() optional: keys for the formula; return true if the key was used
// and it reads the shared "playing" and "speed" below.

// ---------- shared state ----------
let playing = true;       // is the animation running by itself?
let speed = 1;            // speed multiplier chosen with the slider
const MIN_SPEED = 0.25, MAX_SPEED = 3;

let current;              // the formula being shown (one of FORMULAS)
let slidingSpeed = false; // dragging the speed slider?
let font;
const mouseHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// ---------- shared layout: text sizes and the bottom row of controls ----------
// Worked out the same way for every formula, so the controls stay in one place.
let ui;

function uiLayout(W, H) {
  const pad = Math.max(8, Math.round(Math.min(W, H) * 0.025));
  const s = Math.min(W, H);
  const u = {
    W, H, pad,
    fsReadout: constrain(Math.round(s * 0.058), 19, 32),
    fsSmall:   constrain(Math.round(s * 0.045), 15, 22),
  };
  // Controls along the bottom: a play/pause button and a speed slider.
  u.ctrlH = 48;                                   // touch target height
  u.ctrlY = H - pad - u.ctrlH;
  u.play = { x: pad, y: u.ctrlY, w: constrain(Math.round(W * 0.3), 112, 150), h: u.ctrlH };
  const sx = u.play.x + u.play.w + Math.max(24, Math.round(W * 0.05));
  u.speed = { x: sx, y: u.ctrlY, w: W - pad - sx - 10, h: u.ctrlH };
  return u;
}

// ---------- p5 setup ----------

function preload() {
  font = loadFont('assets/fonts/VT323-Regular.ttf');
}

function setup() {
  const size = stageSize();
  const c = createCanvas(size.w, size.h);
  c.parent('stage');
  c.elt.setAttribute('tabindex', '0');       // so the canvas can take keyboard focus
  c.elt.setAttribute('aria-label', 'Formula visualizer');
  textFont(font);
  buildMenu();
  selectFormula(0);
}

// The canvas fills the window under the top bar.
function stageSize() {
  const bar = document.getElementById('topbar');
  return { w: windowWidth, h: windowHeight - bar.offsetHeight };
}

function layoutAll() {
  ui = uiLayout(width, height);
  current.layout(width, height);
}

function windowResized() {
  const size = stageSize();
  resizeCanvas(size.w, size.h);
  layoutAll();
}

function draw() {
  // Clear to see-through, so the page's scanlines and background show through
  // the canvas and the screen looks the same as the site.
  clear();

  if (playing) current.update(Math.min(deltaTime, 100));

  current.draw();
  if (current.controls) current.controls.draw();
  drawControls();
}

// ---------- formula menu ----------

const menu = document.getElementById('formula-select');

// The menu lists every registered formula, in the order the files are loaded.
function buildMenu() {
  FORMULAS.forEach((f, i) => {
    const option = document.createElement('option');
    option.value = i;
    option.textContent = f.name;
    menu.appendChild(option);
  });
  menu.addEventListener('change', () => selectFormula(Number(menu.value)));
}

// Show a formula from its beginning. Speed stays as it is.
function selectFormula(i) {
  if (current && current.release) current.release();   // end any drag in progress
  canvasPointer = false;
  slidingSpeed = false;
  current = FORMULAS[i];
  menu.value = i;
  playing = true;
  current.reset();
  layoutAll();
  updateCanvasLabel();
}

// Tell screen readers which formula the canvas shows.
function updateCanvasLabel() {
  document.querySelector('canvas').setAttribute('aria-label', current.name + ' visualizer');
}

// While the menu (or another page control) has focus, keys belong to it.
function menuHasFocus() {
  const el = document.activeElement;
  return el && el !== document.body && el.tagName !== 'CANVAS';
}

// ---------- shared controls ----------

function drawControls() {
  const p = ui.play, s = ui.speed;
  // Invert the button while a mouse hovers over it, like the site's links.
  // Only for a real mouse: after a tap, phones leave the pointer on the button.
  const hoverPlay = mouseHover && inside(p, mouseX, mouseY);

  // Play / pause button, framed like the cards on the site's Apps page:
  // a thin dim-green border with a soft glow, square corners.
  frameGlowOn();
  stroke(THEME.phosphorDim);
  strokeWeight(1);
  if (hoverPlay) fill(THEME.phosphor); else noFill();
  rect(p.x, p.y, p.w, p.h);
  glowOff();

  const ink = hoverPlay ? THEME.background : THEME.phosphor;
  noStroke();
  fill(ink);
  const cyb = p.y + p.h / 2;
  const ix = p.x + 16;
  if (playing) {                  // pause icon: two bars
    rect(ix, cyb - 9, 5, 18);
    rect(ix + 9, cyb - 9, 5, 18);
  } else {                        // play icon: a triangle
    triangle(ix, cyb - 10, ix, cyb + 10, ix + 15, cyb);
  }
  if (!hoverPlay) glowOn(8);
  textSize(ui.fsReadout);
  textAlign(LEFT, CENTER);
  text(playing ? 'Pause' : 'Play', ix + 24, cyb + 1);
  glowOff();

  // Speed slider: dim track, bright filled part, round handle.
  const ty = s.y + s.h / 2;
  stroke(THEME.phosphorDim);
  strokeWeight(3);
  line(s.x, ty, s.x + s.w, ty);
  const t = (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
  glowOn(6);
  stroke(THEME.phosphor);
  line(s.x, ty, s.x + t * s.w, ty);
  noStroke();
  fill(THEME.phosphor);
  circle(s.x + t * s.w, ty, 20);
  glowOff();

  // Label above the slider, in the site's dim green.
  noStroke();
  fill(THEME.phosphorDim);
  textSize(ui.fsSmall);
  textAlign(LEFT, BOTTOM);
  const label = speed.toFixed(2).replace(/\.?0+$/, '');
  text('speed ' + label + 'x', s.x, s.y + 4);
}

// ---------- hit tests ----------

function inside(b, x, y, grow = 0) {
  return x >= b.x - grow && x <= b.x + b.w + grow && y >= b.y - grow && y <= b.y + b.h + grow;
}

function onSpeedSlider(x, y) {
  return inside({ x: ui.speed.x - 14, y: ui.speed.y, w: ui.speed.w + 28, h: ui.speed.h }, x, y);
}

function setSpeedFromX(x) {
  const t = constrain((x - ui.speed.x) / ui.speed.w, 0, 1);
  speed = MIN_SPEED + t * (MAX_SPEED - MIN_SPEED);
  speed = Math.round(speed * 20) / 20;          // steps of 0.05
}

// ---------- pointer input (mouse and touch both come through here) ----------

function pressAt(x, y) {
  if (inside(ui.play, x, y)) {
    playing = !playing;
    return;
  }
  if (onSpeedSlider(x, y)) {
    slidingSpeed = true;
    setSpeedFromX(x);
    return;
  }
  // A formula's own controls get the press first.
  if (current.controls && current.controls.press(x, y)) return;
  if (current.press) current.press(x, y);
}

function moveAt(x, y) {
  if (slidingSpeed) { setSpeedFromX(x); return; }
  if (current.controls && current.controls.drag && current.controls.drag(x, y)) return;
  if (current.drag) current.drag(x, y);
}

function releaseAt() {
  slidingSpeed = false;
  if (current.controls && current.controls.release) current.controls.release();
  if (current.release) current.release();
}

// p5 listens for mouse and touch events on the whole window, not just the canvas.
// Returning false cancels the browser's default action, so only do that for
// events that belong to the canvas or to a drag that began on it.
// Otherwise a tap on the "← Apps" link or the formula menu would be cancelled.
let canvasPointer = false;   // did the current press or touch begin on the canvas?

function onCanvas(x, y) {
  return x >= 0 && y >= 0 && x <= width && y <= height;
}

function mousePressed() {
  if (!onCanvas(mouseX, mouseY)) return;
  canvasPointer = true;
  pressAt(mouseX, mouseY);
  return false;
}
function mouseDragged() {
  if (!canvasPointer) return;
  moveAt(mouseX, mouseY);
  return false;
}
function mouseReleased() {
  if (!canvasPointer) return;
  canvasPointer = false;
  releaseAt();               // also ends a drag if the button is released outside the canvas
  return false;
}

function touchStarted() {
  if (touches.length === 0) return;
  if (!onCanvas(mouseX, mouseY)) return;   // e.g. the "← Apps" link or the menu: leave it to the browser
  canvasPointer = true;
  pressAt(mouseX, mouseY);
  return false;                  // stop the browser from also scrolling or zooming
}
function touchMoved() {
  if (!canvasPointer) return;
  moveAt(mouseX, mouseY);
  return false;
}
function touchEnded() {
  if (!canvasPointer) return;
  canvasPointer = false;
  releaseAt();                   // also ends a drag if the finger lifts outside the canvas
  return false;
}

// If the system cancels a touch (e.g. a notification or gesture takes over),
// end the drag too, and carry on if it was playing before.
window.addEventListener('touchcancel', () => {
  canvasPointer = false;
  releaseAt();
});

// ---------- keyboard ----------

function keyPressed() {
  if (menuHasFocus()) return;    // arrows, Space and letters belong to the menu

  const k = key;
  if (k === ' ' || k === 'p' || k === 'P') {
    playing = !playing;
    return false;
  }
  if (k === '+' || k === '=' || k === ']') {
    speed = Math.min(MAX_SPEED, Math.round((speed + 0.25) * 20) / 20);
    return false;
  }
  if (k === '-' || k === '_' || k === '[') {
    speed = Math.max(MIN_SPEED, Math.round((speed - 0.25) * 20) / 20);
    return false;
  }
  // Other keys go to the formula.
  if (current.keyPressed && current.keyPressed()) return false;
}
