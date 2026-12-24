// sketch.js - sets up the canvas, the controls, and touch / mouse / keyboard input.
// The Euler picture itself is drawn by euler.js.

// ---------- the state of the app ----------
let angle = 0;            // x, in radians. It keeps growing past 2pi (the readout wraps it).
let playing = true;       // is the point moving by itself?
let speed = 1;            // 1 = one full turn every 8 seconds
const BASE_SPEED = Math.PI * 2 / 8;   // radians per second at speed 1
const MIN_SPEED = 0.25, MAX_SPEED = 3;

let L;                    // layout worked out by eulerLayout()
let dragging = false;     // dragging the point around the circle?
let slidingSpeed = false; // dragging the speed slider?
let dragOffset = 0;       // keeps the point from jumping when you grab it a bit off-centre
let lastDragAngle = 0;
let wasPlaying = false;
let font;
const mouseHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// ---------- p5 setup ----------

function preload() {
  font = loadFont('assets/fonts/VT323-Regular.ttf');
}

function setup() {
  const size = stageSize();
  const c = createCanvas(size.w, size.h);
  c.parent('stage');
  c.elt.setAttribute('tabindex', '0');       // so the canvas can take keyboard focus
  c.elt.setAttribute('aria-label', 'Euler formula visualizer');
  textFont(font);
  L = eulerLayout(width, height);
}

// The canvas fills the window under the "Apps" bar.
function stageSize() {
  const bar = document.getElementById('topbar');
  return { w: windowWidth, h: windowHeight - bar.offsetHeight };
}

function windowResized() {
  const size = stageSize();
  resizeCanvas(size.w, size.h);
  L = eulerLayout(width, height);
}

function draw() {
  // Clear to see-through, so the page's scanlines and background show through
  // the canvas and the screen looks the same as the site.
  clear();

  // Move the point while playing (deltaTime is milliseconds since the last frame).
  if (playing && !dragging) {
    angle += BASE_SPEED * speed * Math.min(deltaTime, 100) / 1000;
  }

  drawEulerHeader(L, angle);
  drawEuler(L, angle);
  drawControls();
}

// ---------- controls ----------

function drawControls() {
  const p = L.play, s = L.speed;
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
  textSize(L.fsReadout);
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
  textSize(L.fsSmall);
  textAlign(LEFT, BOTTOM);
  const label = speed.toFixed(2).replace(/\.?0+$/, '');
  text('speed ' + label + 'x', s.x, s.y + 4);
}

// ---------- hit tests ----------

function inside(b, x, y, grow = 0) {
  return x >= b.x - grow && x <= b.x + b.w + grow && y >= b.y - grow && y <= b.y + b.h + grow;
}

function onSpeedSlider(x, y) {
  return inside({ x: L.speed.x - 14, y: L.speed.y, w: L.speed.w + 28, h: L.speed.h }, x, y);
}

function setSpeedFromX(x) {
  const t = constrain((x - L.speed.x) / L.speed.w, 0, 1);
  speed = MIN_SPEED + t * (MAX_SPEED - MIN_SPEED);
  speed = Math.round(speed * 20) / 20;          // steps of 0.05
}

// Angle of the pointer around the circle's centre (maths angle, counter-clockwise).
function pointerAngle(x, y) {
  return Math.atan2(L.cy - y, x - L.cx);
}

// Move "angle" so that its position on the circle becomes "target",
// taking the short way round. This keeps the wave smooth across the 0 / 2pi seam.
function turnTo(target) {
  let diff = target - lastDragAngle;
  while (diff > PI) diff -= TWO_PI;
  while (diff < -PI) diff += TWO_PI;
  angle += diff;
  lastDragAngle = target;
}

// ---------- pointer input (mouse and touch both come through here) ----------

function pressAt(x, y) {
  if (inside(L.play, x, y)) {
    playing = !playing;
    return;
  }
  if (onSpeedSlider(x, y)) {
    slidingSpeed = true;
    setSpeedFromX(x);
    return;
  }
  // Anywhere else: grab the point. It jumps to the finger's direction,
  // unless the finger lands close to the point, in which case it keeps its offset.
  dragging = true;
  wasPlaying = playing;
  playing = false;
  const a = pointerAngle(x, y);
  const current = ((angle % TWO_PI) + TWO_PI) % TWO_PI;
  let off = a - current;
  while (off > PI) off -= TWO_PI;
  while (off < -PI) off += TWO_PI;
  const near = dist(x, y, L.cx + L.R * Math.cos(angle), L.cy - L.R * Math.sin(angle)) < Math.max(30, L.R * 0.35);
  dragOffset = near ? off : 0;
  // Start measuring from where the point is now, then turn it to the finger.
  lastDragAngle = near ? a - off : current;
  if (!near) turnTo(a);
  lastDragAngle = a - dragOffset;
}

function moveAt(x, y) {
  if (slidingSpeed) setSpeedFromX(x);
  if (dragging) turnTo(pointerAngle(x, y) - dragOffset);
}

function releaseAt() {
  if (dragging) {
    dragging = false;
    playing = wasPlaying;       // carry on if it was playing before the drag
  }
  slidingSpeed = false;
}

// p5 listens for mouse and touch events on the whole window, not just the canvas.
// Returning false cancels the browser's default action, so only do that for
// events that belong to the canvas or to a drag that began on it.
// Otherwise a tap on the "← Apps" link would be cancelled and go nowhere.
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
  if (!onCanvas(mouseX, mouseY)) return;   // e.g. the "← Apps" link: leave it to the browser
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
  const k = key;
  if (k === ' ' || k === 'p' || k === 'P') {
    playing = !playing;
    return false;
  }
  const step = keyIsDown(SHIFT) ? PI / 12 : PI / 60;
  if (keyCode === LEFT_ARROW || keyCode === DOWN_ARROW) {
    angle -= step;               // clockwise
    return false;
  }
  if (keyCode === RIGHT_ARROW || keyCode === UP_ARROW) {
    angle += step;               // counter-clockwise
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
}
