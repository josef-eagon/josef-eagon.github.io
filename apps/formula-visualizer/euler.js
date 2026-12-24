// euler.js - draws Euler's formula:  e^(ix) = cos x + i sin x
//
// The idea: a point goes around the unit circle (a circle of radius 1).
// Its angle from the positive real axis is x.
//   - its sideways position is cos x  ->  drawn as the cosine wave below the circle
//   - its height is sin x             ->  drawn as the sine wave to the right
// Thin guide lines join the point to the start of each wave.
//
// Maths on screen: increasing x turns the point COUNTER-clockwise,
// the real axis points right, and the imaginary axis points up.
// (Screen y grows downward, so every height is drawn as  -sin x  in pixels.)
//
// This file holds Euler's state, its dragging and its keys.
// Play/pause, speed and the shared controls live in sketch.js.
// The colours come from THEME in theme.js.


// ---------- Euler's own state ----------
let angle = 0;            // x, in radians. It keeps growing past 2pi (the readout wraps it).
const BASE_SPEED = Math.PI * 2 / 8;   // radians per second at speed 1

let dragging = false;     // dragging the point around the circle?
let dragOffset = 0;       // keeps the point from jumping when you grab it a bit off-centre
let lastDragAngle = 0;
let wasPlaying = false;

// Sine and cosine differ by brightness AND line style,
// so you can tell them apart without relying on colour:
//   sine   = bright phosphor green, solid line
//   cosine = dimmer phosphor green, dashed line
const SINE_COLOR = () => THEME.phosphor;
const COS_COLOR  = () => THEME.phosphorDim;

// Format a number with 2 decimals. Tiny values (like cos(pi/2)) print as 0.00, not -0.00.
function fmt2(v) {
  if (Math.abs(v) < 0.005) v = 0;
  return v.toFixed(2);
}

// The angle x within one turn: 0 up to (but not including) 2pi.
function wrapAngle(x) {
  return ((x % TWO_PI) + TWO_PI) % TWO_PI;
}

// Write the angle x as a multiple of pi when it is very close to one,
// e.g. "π/2" or "3π/2". Otherwise show it as a plain number like "1.23".
function angleLabel(x) {
  if (x < 0.004) return '0';
  const k = x / PI;
  const whole = Math.round(k);
  if (whole >= 1 && Math.abs(k - whole) < 0.004) {
    return (whole === 1 ? '' : whole) + 'π';
  }
  for (const d of [2, 3, 4, 6]) {
    const n = Math.round(k * d);
    if (n >= 1 && Math.abs(k * d - n) < 0.004 && n % d !== 0) {
      return (n === 1 ? '' : n) + 'π/' + d;
    }
  }
  return x.toFixed(2);
}

// True when x is at (or very near) pi, 3pi, 5pi ... where e^(ix) = -1.
function nearOddPi(x) {
  const k = x / PI;
  const whole = Math.round(k);
  return Math.abs(whole) % 2 === 1 && Math.abs(k - whole) < 0.03;
}

// ---------- layout ----------
// Works out where everything goes, in canvas pixels.
// Portrait (taller than wide): sine wave to the right of the circle,
//                              cosine wave below it.
// Landscape (wider than tall): both waves go to the right of the circle,
//                              the sine wave above the cosine wave.
function eulerLayout(W, H) {
  const L = { W, H, portrait: H >= W * 0.95 };
  const pad = ui.pad;
  L.pad = pad;

  // Text sizes grow a little on bigger screens. The shared sizes come from sketch.js.
  const s = Math.min(W, H);
  L.fsFormula = constrain(Math.round(s * 0.085), 26, 46);
  L.fsReadout = ui.fsReadout;
  L.fsNote    = constrain(Math.round(s * 0.048), 16, 24);
  L.fsSmall   = ui.fsSmall;

  // The shared play/pause and speed controls sit along the bottom (see sketch.js).
  L.ctrlY = ui.ctrlY;

  // Header at the top: formula, readout, one line of explanation.
  L.formulaY = pad + L.fsFormula * 0.8;
  L.readoutY = L.formulaY + L.fsReadout * 1.25;
  L.noteY    = L.readoutY + L.fsNote * 1.25;
  const top = L.noteY + L.fsNote * 0.6 + pad * 0.5;
  const bottom = L.ctrlY - pad - L.fsSmall * 1.4;  // room for labels under the plot
  L.plotTop = top;
  L.plotBottom = bottom;

  const fs = L.fsSmall;

  if (L.portrait) {
    // Leave room on the left for the "-1" and "-i" labels.
    const left = pad + fs * 1.3;
    // The sine wave needs room on the right for its "1" / "-1" labels? No:
    // those sit just left of the wave's start. Leave a little at the right edge.
    const right = W - pad;

    // Size the circle so the sine wave beside it is at least as wide as the circle,
    // and the cosine wave below it gets plenty of height.
    const availW = right - left;
    const availH = bottom - top;
    let R = Math.min(availW * 0.25, availH * 0.25, 170);
    R = Math.max(R, 36);
    L.R = R;
    L.cx = left + R;
    L.cy = top + fs * 1.2 + R;

    L.sine = { x0: L.cx + R + fs * 1.6, x1: right, yc: L.cy };
    L.cos  = { y0: L.cy + R + fs * 1.6, y1: bottom, xc: L.cx };
  } else {
    // Circle on the left, vertically centred.
    const left = pad + fs * 1.3;
    const availH = bottom - top;
    const availW = W - left - pad;
    let R = Math.min(availH * 0.34, availW * 0.16, 170);
    R = Math.max(R, 36);
    L.R = R;
    L.cx = left + R;
    L.cy = (top + bottom) / 2;

    // Room between the circle and the waves for the waves' "1" / "-1" labels.
    const x0 = L.cx + R + fs * 2.6;
    const gap = fs * 1.7;
    const bandTop = top + fs * 1.3;                 // room for "sin x" above
    const band = (bottom - bandTop - gap) / 2;
    const amp = Math.min(R * 1.3, band / 2 - 2);
    L.sine = { x0, x1: W - pad - fs * 0.5, yc: bandTop + band / 2, amp };
    L.cos  = { x0, x1: W - pad - fs * 0.5, yc: bandTop + band + gap + band / 2, amp, horizontal: true };
  }
  return L;
}

// How many radians of wave fit in a given length of pixels.
// About 2.2 radians per circle radius, at least half a turn, at most 2.5 turns.
function waveSpan(pixels, R) {
  const perRadian = Math.max(R / 2.2, 14);        // pixels per radian
  return constrain(pixels / perRadian, PI, 5 * PI);
}

// ---------- small drawing helpers ----------

function dashedLine(x1, y1, x2, y2, dash = 6, gap = 5) {
  const len = dist(x1, y1, x2, y2);
  if (len < 0.5) return;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  for (let d = 0; d < len; d += dash + gap) {
    const e = Math.min(d + dash, len);
    line(x1 + ux * d, y1 + uy * d, x1 + ux * e, y1 + uy * e);
  }
}

// Label for a tick n half-turns along a wave: "π", "2π", "3π" ...
function tickLabel(n) {
  const k = n / 2;
  return (k === 1 ? '' : k) + 'π';
}

// ---------- the picture ----------

function drawEuler(L, x) {
  const R = L.R, cx = L.cx, cy = L.cy;
  const px = cx + R * Math.cos(x);      // the point on screen
  const py = cy - R * Math.sin(x);      // minus: screen y grows downward

  drawCirclePart(L, x, px, py);
  drawSineWave(L, x, px, py);
  drawCosineWave(L, x, px, py);

  // The moving point, drawn last so it sits on top.
  glowOn(10);
  noStroke();
  fill(THEME.phosphor);
  circle(px, py, Math.max(10, R * 0.12));
  glowOff();
}

function drawCirclePart(L, x, px, py) {
  const R = L.R, cx = L.cx, cy = L.cy;
  const fs = L.fsSmall;

  // Axes: real (horizontal) and imaginary (vertical).
  stroke(THEME.faint);
  strokeWeight(1);
  line(cx - R - fs * 0.6, cy, cx + R + fs * 0.6, cy);
  line(cx, cy - R - fs * 0.6, cx, cy + R + fs * 0.6);

  // The unit circle.
  glowOn(6);
  noFill();
  stroke(THEME.phosphorDim);
  strokeWeight(1.5);
  circle(cx, cy, 2 * R);
  glowOff();

  // Axis tick labels, in the site's dim green.
  noStroke();
  fill(THEME.phosphorDim);
  textSize(fs);

  // Tick labels -1, i, -i, placed outside the circle so they never sit on
  // the outline, the axes or the moving point.
  const gap = 4;
  if (L.portrait) {
    // Portrait: all three sit in the margin to the left of the circle.
    // -1 just above the real axis; i and -i level with the top and bottom.
    textAlign(RIGHT, BOTTOM);
    text('-1', cx - R - gap, cy - 2);
    textAlign(RIGHT, CENTER);
    text('i', cx - R - gap, cy - R);
    text('-i', cx - R - gap, cy + R);
  } else {
    // Wide screens: -1 to the left, just above the real axis;
    // i above the circle and -i below it, just left of the imaginary axis.
    textAlign(RIGHT, BOTTOM);
    text('-1', cx - R - gap, cy - 2);
    text('i', cx - gap, cy - R - gap);
    textAlign(RIGHT, TOP);
    text('-i', cx - gap, cy + R + gap);
  }
  // "1" on the real axis: below the axis in portrait? It would clash with the
  // cosine wave's start, so put it above the axis instead.
  textAlign(CENTER, BOTTOM);
  text('1', cx + R + fs * 0.45, cy - fs * 0.2);

  // The angle x: a small arc from the real axis to the radius.
  const a = wrapAngle(x);
  const arcR = Math.max(12, R * 0.28);
  noFill();
  stroke(THEME.phosphor);
  strokeWeight(1.5);
  // p5 measures arc angles clockwise on screen, so we go from -a to 0.
  if (a > 0.01 && a < TWO_PI - 0.01) arc(cx, cy, 2 * arcR, 2 * arcR, -a, 0);
  if (a > 0.3 && a < TWO_PI - 0.1) {
    noStroke();
    fill(THEME.phosphor);
    textSize(fs);
    textAlign(CENTER, CENTER);
    text('x', cx + arcR * 1.6 * Math.cos(a / 2), cy - arcR * 1.6 * Math.sin(a / 2));
  }

  // The radius from the centre to the point.
  glowOn(6);
  stroke(THEME.phosphor);
  strokeWeight(1.5);
  line(cx, cy, px, py);
  glowOff();

  // Shadows of the point on the two axes (thin dotted lines).
  strokeWeight(1);
  stroke(SINE_COLOR());
  dashedLine(px, py, px, cy, 2, 4);      // to the real axis: the height is sin x
  stroke(COS_COLOR());
  dashedLine(px, py, cx, py, 2, 4);      // to the imaginary axis: the side is cos x

  // Marks where the shadows land on the axes.
  noStroke();
  fill(SINE_COLOR());
  circle(px, cy, 6);                    // cos x on the real axis
  fill(COS_COLOR());
  circle(cx, py, 6);                    // sin x on the imaginary axis

  // Quietly show Euler's identity when the point passes -1.
  // (Only when the angle label "x" isn't sitting in the same spot.)
  if (nearOddPi(x)) {
    glowOn(8);
    noStroke();
    fill(THEME.phosphor);
    textSize(Math.round(fs * 1.2));
    textAlign(CENTER, CENTER);
    text('e^(iπ) = -1', cx, cy + R * 0.52);
    glowOff();
  }
}

// Sine wave to the right of the circle (portrait), or top-right (landscape).
function drawSineWave(L, x, px, py) {
  const R = L.R;
  const w = L.sine;
  const amp = w.amp || R;
  const yc = w.yc;
  const len = w.x1 - w.x0;
  const span = waveSpan(len, amp);      // radians shown
  const k = len / span;                 // pixels per radian
  const fs = L.fsSmall;

  // Faint lines at +1 and -1, and the axis.
  stroke(THEME.grid);
  strokeWeight(1);
  line(w.x0, yc - amp, w.x1, yc - amp);
  line(w.x0, yc + amp, w.x1, yc + amp);
  stroke(THEME.faint);
  line(w.x0, yc, w.x1, yc);
  line(w.x0, yc - amp - 4, w.x0, yc + amp + 4);

  // Ticks every half turn, labelled in multiples of pi (distance along the wave).
  noStroke();
  fill(THEME.phosphorDim);
  textSize(fs);
  textAlign(CENTER, TOP);
  for (let n = 1; n * PI / 2 <= span + 0.001; n++) {
    const tx = w.x0 + n * (PI / 2) * k;
    stroke(THEME.faint);
    line(tx, yc - 3, tx, yc + 3);
    noStroke();
    if (n % 2 === 0 && tx < w.x1 - fs) text(tickLabel(n), tx, yc + amp + fs * 0.35);
  }
  textAlign(RIGHT, BOTTOM);
  text('1', w.x0 - fs * 0.3, yc - amp + fs * 0.45);
  textAlign(RIGHT, TOP);
  text('-1', w.x0 - fs * 0.3, yc + amp - fs * 0.45);

  // The wave: at distance d to the right, show the height the point had d radians ago.
  // So the left end is "now" and the wave unrolls to the right.
  glowOn(8);
  noFill();
  stroke(SINE_COLOR());
  strokeWeight(2);
  beginShape();
  for (let d = 0; d <= len; d += 1.5) {
    vertex(w.x0 + d, yc - amp * Math.sin(x - d / k));
  }
  vertex(w.x1, yc - amp * Math.sin(x - len / k));
  endShape();

  // Guide line: from the point straight across to the start of the wave.
  glowOff();
  stroke(SINE_COLOR());
  strokeWeight(1);
  dashedLine(px, py, w.x0, py, 3, 4);
  noStroke();
  fill(THEME.phosphor);
  circle(w.x0, yc - amp * Math.sin(x), 7);

  // Label, above the right end of the wave.
  noStroke();
  fill(SINE_COLOR());
  textSize(fs * 1.1);
  textAlign(RIGHT, BOTTOM);
  text('sin x', w.x1, yc - amp - fs * 0.2);
}

// Cosine wave. Portrait: below the circle, unrolling downward.
// Landscape: to the right, under the sine wave.
function drawCosineWave(L, x, px, py) {
  if (L.cos.horizontal) return drawCosineWaveRight(L, x, px, py);

  const R = L.R;
  const w = L.cos;
  const xc = w.xc;
  const len = w.y1 - w.y0;
  const span = waveSpan(len, R);
  const k = len / span;
  const fs = L.fsSmall;

  stroke(THEME.grid);
  strokeWeight(1);
  line(xc - R, w.y0, xc - R, w.y1);
  line(xc + R, w.y0, xc + R, w.y1);
  stroke(THEME.faint);
  line(xc, w.y0, xc, w.y1);
  line(xc - R - 4, w.y0, xc + R + 4, w.y0);

  noStroke();
  fill(THEME.phosphorDim);
  textSize(fs);
  textAlign(RIGHT, CENTER);
  for (let n = 1; n * PI / 2 <= span + 0.001; n++) {
    const ty = w.y0 + n * (PI / 2) * k;
    stroke(THEME.faint);
    line(xc - 3, ty, xc + 3, ty);
    noStroke();
    if (n % 2 === 0 && ty < w.y1 - fs * 0.5) text(tickLabel(n), xc - R - fs * 0.35, ty);
  }
  // -1 and 1 at the ends of the starting line, just above it.
  textAlign(RIGHT, BOTTOM);
  text('-1', xc - R - fs * 0.2, w.y0 - 2);
  textAlign(LEFT, BOTTOM);
  text('1', xc + R + fs * 0.2, w.y0 - 2);

  // Dashed, dimmer line for cosine.
  glowOn(6);
  noFill();
  stroke(COS_COLOR());
  strokeWeight(2.5);
  drawingContext.setLineDash([7, 5]);
  beginShape();
  for (let d = 0; d <= len; d += 1.5) {
    vertex(xc + R * Math.cos(x - d / k), w.y0 + d);
  }
  vertex(xc + R * Math.cos(x - len / k), w.y1);
  endShape();
  drawingContext.setLineDash([]);
  glowOff();

  // Guide line: from the point straight down to the start of the wave.
  stroke(COS_COLOR());
  strokeWeight(1);
  dashedLine(px, py, px, w.y0, 3, 4);
  noStroke();
  fill(THEME.phosphor);
  circle(xc + R * Math.cos(x), w.y0, 7);

  // Label to the right of the wave's top.
  noStroke();
  fill(COS_COLOR());
  textSize(fs * 1.1);
  textAlign(LEFT, TOP);
  text('cos x', xc + R + fs * 0.3, w.y0 + fs * 0.4);
}

function drawCosineWaveRight(L, x, px, py) {
  const w = L.cos;
  const amp = w.amp;
  const yc = w.yc;
  const len = w.x1 - w.x0;
  const fs = L.fsSmall;
  // Use the same scale as the sine wave above so the two line up.
  const span = waveSpan(L.sine.x1 - L.sine.x0, L.sine.amp || L.R);
  const k = len / span;

  stroke(THEME.grid);
  strokeWeight(1);
  line(w.x0, yc - amp, w.x1, yc - amp);
  line(w.x0, yc + amp, w.x1, yc + amp);
  stroke(THEME.faint);
  line(w.x0, yc, w.x1, yc);
  line(w.x0, yc - amp - 4, w.x0, yc + amp + 4);

  noStroke();
  fill(THEME.phosphorDim);
  textSize(fs);
  textAlign(CENTER, TOP);
  for (let n = 1; n * PI / 2 <= span + 0.001; n++) {
    const tx = w.x0 + n * (PI / 2) * k;
    stroke(THEME.faint);
    line(tx, yc - 3, tx, yc + 3);
    noStroke();
    if (n % 2 === 0 && tx < w.x1 - fs) text(tickLabel(n), tx, yc + amp + fs * 0.35);
  }
  textAlign(RIGHT, BOTTOM);
  text('1', w.x0 - fs * 0.3, yc - amp + fs * 0.45);
  textAlign(RIGHT, TOP);
  text('-1', w.x0 - fs * 0.3, yc + amp - fs * 0.45);

  glowOn(6);
  noFill();
  stroke(COS_COLOR());
  strokeWeight(2.5);
  drawingContext.setLineDash([7, 5]);
  beginShape();
  for (let d = 0; d <= len; d += 1.5) {
    vertex(w.x0 + d, yc - amp * Math.cos(x - d / k));
  }
  vertex(w.x1, yc - amp * Math.cos(x - len / k));
  endShape();
  drawingContext.setLineDash([]);
  glowOff();

  // Guide line: cosine is the sideways position, so drop from the point to the
  // real axis, then go across at the height that matches cos x on this wave.
  stroke(COS_COLOR());
  strokeWeight(1);
  const target = yc - amp * Math.cos(x);
  dashedLine(px, L.cy, px, target, 3, 4);
  dashedLine(px, target, w.x0, target, 3, 4);
  noStroke();
  fill(THEME.phosphor);
  circle(w.x0, target, 7);

  noStroke();
  fill(COS_COLOR());
  textSize(fs * 1.1);
  textAlign(RIGHT, BOTTOM);
  text('cos x', w.x1, yc - amp - fs * 0.2);
}

// Header: the formula, the live numbers, and one line of explanation.
function drawEulerHeader(L, x) {
  const W = L.W;
  noStroke();

  // Formula with a raised "ix":  e^(ix) = cos x + i sin x
  glowOn(8);
  const fs = L.fsFormula;
  const parts = [
    { t: 'e', sup: false },
    { t: 'ix', sup: true },
    { t: ' = cos x + i sin x', sup: false },
  ];
  // Measure, so the whole formula can be centred.
  let total = 0;
  for (const p of parts) {
    textSize(p.sup ? fs * 0.62 : fs);
    p.w = textWidth(p.t);
    total += p.w;
  }
  let tx = W / 2 - total / 2;
  fill(THEME.phosphor);
  textAlign(LEFT, BASELINE);
  for (const p of parts) {
    textSize(p.sup ? fs * 0.62 : fs);
    text(p.t, tx, p.sup ? L.formulaY - fs * 0.45 : L.formulaY);
    tx += p.w;
  }

  // Live readout. x is shown within one turn (0 to 2pi).
  const shown = wrapAngle(x);
  textSize(L.fsReadout);
  textAlign(CENTER, BASELINE);
  const gap = W < 420 ? '   ' : '    ';
  text('x = ' + angleLabel(shown) + gap + 'cos x = ' + fmt2(Math.cos(x)) + gap + 'sin x = ' + fmt2(Math.sin(x)), W / 2, L.readoutY);
  glowOff();

  // One line of explanation, in the site's dim green (no glow, like its notes).
  fill(THEME.phosphorDim);
  let ns = L.fsNote;
  const note = W < 600
    ? "The point's height draws sin x; its side position draws cos x."
    : 'As the point goes round the circle, its height draws the sine wave and its sideways position draws the cosine wave.';
  textSize(ns);
  while (textWidth(note) > W - 2 * L.pad && ns > 12) {
    ns -= 1;
    textSize(ns);
  }
  text(note, W / 2, L.noteY);
}

// ---------- dragging the point (called by sketch.js) ----------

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

// ---------- the formula object that sketch.js runs ----------

const eulerFormula = {
  name: "Euler's formula",

  reset() {
    angle = 0;
    dragging = false;
  },

  layout(w, h) {
    L = eulerLayout(w, h);
    L.play = ui.play;      // the shared controls, kept here with the rest of the layout
    L.speed = ui.speed;
  },

  update(dt) {
    if (!dragging) angle += BASE_SPEED * speed * dt / 1000;
  },

  draw() {
    drawEulerHeader(L, angle);
    drawEuler(L, angle);
  },

  // Grab the point. It jumps to the finger's direction,
  // unless the finger lands close to the point, in which case it keeps its offset.
  press(x, y) {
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
  },

  drag(x, y) {
    if (dragging) turnTo(pointerAngle(x, y) - dragOffset);
  },

  release() {
    if (dragging) {
      dragging = false;
      playing = wasPlaying;       // carry on if it was playing before the drag
    }
  },

  keyPressed() {
    const step = keyIsDown(SHIFT) ? PI / 12 : PI / 60;
    if (keyCode === LEFT_ARROW || keyCode === DOWN_ARROW) {
      angle -= step;               // clockwise
      return true;
    }
    if (keyCode === RIGHT_ARROW || keyCode === UP_ARROW) {
      angle += step;               // counter-clockwise
      return true;
    }
    return false;
  },
};

FORMULAS.push(eulerFormula);
