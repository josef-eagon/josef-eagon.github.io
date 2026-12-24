// fourier.js - draws the Fourier series of a square wave:
//
//   f(x) = (4/pi) * ( sin x + sin 3x / 3 + sin 5x / 5 + ... )
//
// Each term is a circle. The circles spin, each faster than the one before
// (1x, 3x, 5x ...), and each starts where the previous one ends (tip to tail).
// The height of the very last tip is the sum. As x moves on, that height is
// traced out as a wave to the right, which looks more and more like a square wave.
//
// The small overshoot just before and after each jump is real: it is called the
// Gibbs phenomenon, and it stays (getting narrower) however many terms you add.
//
// Play/pause, speed and the shared controls live in sketch.js.
// The colours come from THEME in theme.js.

// ---------- Fourier's own state ----------
let fx = 0;                 // x, in radians. Keeps growing.
let fTerms = 5;             // how many circles (terms) are used, 1 to 15
const F_MIN_TERMS = 1, F_MAX_TERMS = 15;
const F_SPEED = Math.PI * 2 / 8;   // radians of x per second at speed 1

let fTrace = [];            // the heights of the last tip, newest first
let fL;                     // layout
let fSliderDrag = false;

// The sum of the first `terms` terms at x: (4/pi) * sum sin(nx)/n for odd n.
function fourierSum(x, terms) {
  let sum = 0;
  for (let k = 0; k < terms; k++) {
    const n = 2 * k + 1;
    sum += Math.sin(n * x) / n;
  }
  return 4 / Math.PI * sum;
}

// The square wave itself: +1 for 0 < x < pi, -1 for pi < x < 2pi.
function squareWave(x) {
  const w = ((x % TWO_PI) + TWO_PI) % TWO_PI;
  if (w < 0.0001 || Math.abs(w - PI) < 0.0001 || Math.abs(w - TWO_PI) < 0.0001) return 0;
  return w < PI ? 1 : -1;
}

// Positions of the centre of each circle and the final tip, in maths units.
function fourierChain(x, terms) {
  const pts = [{ x: 0, y: 0 }];
  let px = 0, py = 0;
  for (let k = 0; k < terms; k++) {
    const n = 2 * k + 1;
    const r = 4 / (Math.PI * n);
    px += r * Math.cos(n * x);
    py += r * Math.sin(n * x);
    pts.push({ x: px, y: py });
  }
  return pts;
}

// ---------- layout ----------
// Portrait: circles on top, the wave below them.
// Wide screens: circles on the left, the wave to the right.
function fourierLayout(W, H) {
  const F = { W, H, portrait: H >= W * 0.95 };
  const pad = ui.pad;
  const fs = ui.fsSmall;
  F.fs = fs;
  const s = Math.min(W, H);
  F.fsFormula = constrain(Math.round(s * 0.07), 22, 40);

  // Header: the formula and the readout.
  F.formulaY = pad + F.fsFormula * 0.9;
  F.readoutY = F.formulaY + ui.fsReadout * 1.2;
  const top = F.readoutY + ui.fsSmall * 0.8 + pad * 0.5;

  // The formula's own control (number of circles) sits just above the shared controls.
  F.ownH = 48;
  F.ownY = ui.ctrlY - pad * 0.5 - F.ownH;
  const bottom = F.ownY - pad * 0.5;

  if (F.portrait) {
    const availH = bottom - top;
    const circH = availH * 0.46;
    F.circles = { x0: pad, x1: W - pad, y0: top, y1: top + circH };
    F.wave = { x0: pad + fs * 1.6, x1: W - pad - fs * 0.4, y0: top + circH + fs * 1.2, y1: bottom };
  } else {
    const circW = Math.min((W - 2 * pad) * 0.36, (bottom - top) * 0.95);
    F.circles = { x0: pad, x1: pad + circW, y0: top, y1: bottom };
    F.wave = { x0: pad + circW + fs * 2.2, x1: W - pad - fs * 0.4, y0: top + fs * 0.8, y1: bottom };
  }
  F.circles.cx = (F.circles.x0 + F.circles.x1) / 2;
  F.circles.cy = (F.circles.y0 + F.circles.y1) / 2;
  // Scale: the chain is at most about 2.9 units long, and circles swing around.
  // Use a fixed scale so the picture doesn't jump when the number of circles changes.
  F.scale = Math.min(F.circles.x1 - F.circles.x0, F.circles.y1 - F.circles.y0) / 3.4;

  F.wave.yc = (F.wave.y0 + F.wave.y1) / 2;
  F.wave.amp = (F.wave.y1 - F.wave.y0) / 2 / 1.3;   // room for a little over 1

  // Terms slider, to the right of a "circles" label.
  const labelW = fs * 5.2;
  F.terms = { x: pad + labelW, y: F.ownY, w: W - pad - labelW - fs * 1.8, h: F.ownH };
  return F;
}

// ---------- drawing ----------

function drawFourierHeader() {
  const F = fL;
  noStroke();
  glowOn(8);
  fill(THEME.phosphor);
  textAlign(CENTER, BASELINE);
  // f(x) = (4/pi) [ sin x + sin 3x / 3 + sin 5x / 5 + ... ]
  let fs = F.fsFormula;
  const text1 = 'f(x) = (4/π) [ sin x + sin 3x / 3 + sin 5x / 5 + ... ]';
  textSize(fs);
  while (textWidth(text1) > F.W - 2 * ui.pad && fs > 14) { fs -= 1; textSize(fs); }
  text(text1, F.W / 2, F.formulaY);

  textSize(ui.fsReadout);
  const sum = fourierSum(fx, fTerms);
  text('terms = ' + fTerms + '    f(x) = ' + sum.toFixed(2), F.W / 2, F.readoutY);
  glowOff();
}

function drawFourierCircles() {
  const c = fL.circles, sc = fL.scale;
  const pts = fourierChain(fx, fTerms);
  const sx = (p) => c.cx + p.x * sc;
  const sy = (p) => c.cy - p.y * sc;

  // Each circle, centred where the previous one ended, and the arrow to its tip.
  for (let k = 0; k < fTerms; k++) {
    const n = 2 * k + 1;
    const r = 4 / (Math.PI * n) * sc;
    noFill();
    stroke(k === 0 ? THEME.phosphorDim : THEME.faint);
    strokeWeight(1);
    circle(sx(pts[k]), sy(pts[k]), 2 * r);
    stroke(THEME.phosphorDim);
    line(sx(pts[k]), sy(pts[k]), sx(pts[k + 1]), sy(pts[k + 1]));
  }

  // The last tip.
  const tip = pts[pts.length - 1];
  glowOn(10);
  noStroke();
  fill(THEME.phosphor);
  circle(sx(tip), sy(tip), 9);
  glowOff();

  // Guide line from the tip across to the start of the wave.
  const w = fL.wave;
  stroke(THEME.phosphorDim);
  strokeWeight(1);
  if (fL.portrait) {
    // down to the wave: the wave starts at its left? In portrait the wave is below.
    dashedLine(sx(tip), sy(tip), sx(tip), w.yc - tip.y * w.amp, 3, 4);
  } else {
    dashedLine(sx(tip), sy(tip), w.x0, sy(tip), 3, 4);
  }
}

function drawFourierWave() {
  const w = fL.wave, fs = fL.fs;
  const len = w.x1 - w.x0;
  // Show about 3 turns of the wave.
  const span = 3 * TWO_PI;
  const k = len / span;                 // pixels per radian

  // Axes and the +1 / -1 lines.
  stroke(THEME.grid);
  strokeWeight(1);
  line(w.x0, w.yc - w.amp, w.x1, w.yc - w.amp);
  line(w.x0, w.yc + w.amp, w.x1, w.yc + w.amp);
  stroke(THEME.faint);
  line(w.x0, w.yc, w.x1, w.yc);
  line(w.x0, w.yc - w.amp - 4, w.x0, w.yc + w.amp + 4);

  noStroke();
  fill(THEME.phosphorDim);
  textSize(fs);
  textAlign(RIGHT, BOTTOM);
  text('1', w.x0 - fs * 0.3, w.yc - w.amp - fs * 0.15);   // above the line, clear of the start dot
  textAlign(RIGHT, TOP);
  text('-1', w.x0 - fs * 0.3, w.yc + w.amp - fs * 0.45);

  // The true square wave, faint, for comparison.
  stroke(THEME.faint);
  strokeWeight(1.5);
  noFill();
  beginShape();
  for (let d = 0; d <= len; d += 1.5) {
    const x = fx - d / k;
    vertex(w.x0 + d, w.yc - w.amp * squareWave(x));
  }
  endShape();

  // The sum, traced out: at distance d to the right, show the height the tip
  // had d radians ago. So the left end is "now" and the wave unrolls to the right.
  glowOn(8);
  stroke(THEME.phosphor);
  strokeWeight(2);
  noFill();
  beginShape();
  for (let d = 0; d <= len; d += 1.5) {
    vertex(w.x0 + d, w.yc - w.amp * fourierSum(fx - d / k, fTerms));
  }
  endShape();
  glowOff();

  // Where the trace starts now.
  noStroke();
  fill(THEME.phosphor);
  circle(w.x0, w.yc - w.amp * fourierSum(fx, fTerms), 7);

  // Small legend at the left, above the wave: the faint line is the true square wave.
  textSize(fs);
  const ly = w.y0 - fs * 0.35;
  stroke(THEME.faint);
  strokeWeight(1.5);
  line(w.x0, ly - fs * 0.3, w.x0 + fs * 1.2, ly - fs * 0.3);
  noStroke();
  fill(THEME.phosphorDim);
  textAlign(LEFT, BOTTOM);
  text('square wave', w.x0 + fs * 1.6, ly);
}

// Guide from the last tip to the start of the traced wave.
function drawFourierGuide() {
  const c = fL.circles, sc = fL.scale, w = fL.wave;
  const pts = fourierChain(fx, fTerms);
  const tip = pts[pts.length - 1];
  const tx = c.cx + tip.x * sc, ty = c.cy - tip.y * sc;
  const wy = w.yc - w.amp * tip.y;
  stroke(THEME.phosphorDim);
  strokeWeight(1);
  if (fL.portrait) {
    // Down from the tip, then across to the start of the wave if needed.
    dashedLine(tx, ty, tx, wy, 3, 4);
    dashedLine(tx, wy, w.x0, wy, 3, 4);
  } else {
    dashedLine(tx, ty, w.x0, ty, 3, 4);
    dashedLine(w.x0, ty, w.x0, wy, 3, 4);
  }
}

// ---------- the terms control ----------

function drawFourierControls() {
  const t = fL.terms;
  const ty = t.y + t.h / 2;
  noStroke();
  fill(THEME.phosphorDim);
  textSize(fL.fs);
  textAlign(RIGHT, CENTER);
  text('circles', t.x - fL.fs * 0.6, ty + 1);

  stroke(THEME.phosphorDim);
  strokeWeight(3);
  line(t.x, ty, t.x + t.w, ty);
  const f = (fTerms - F_MIN_TERMS) / (F_MAX_TERMS - F_MIN_TERMS);
  glowOn(6);
  stroke(THEME.phosphor);
  line(t.x, ty, t.x + f * t.w, ty);
  noStroke();
  fill(THEME.phosphor);
  circle(t.x + f * t.w, ty, 20);
  glowOff();

  noStroke();
  fill(THEME.phosphorDim);
  textAlign(LEFT, CENTER);
  text(String(fTerms), t.x + t.w + fL.fs * 0.5, ty + 1);
}

function setTermsFromX(x) {
  const t = fL.terms;
  const f = constrain((x - t.x) / t.w, 0, 1);
  fTerms = Math.round(F_MIN_TERMS + f * (F_MAX_TERMS - F_MIN_TERMS));
}

function onTermsSlider(x, y) {
  const t = fL.terms;
  return inside({ x: t.x - 14, y: t.y, w: t.w + 28, h: t.h }, x, y);
}

// ---------- the formula object that sketch.js runs ----------

const fourierFormula = {
  name: 'Fourier series',

  reset() {
    fx = 0;
    fTerms = 5;
    fSliderDrag = false;
  },

  layout(w, h) {
    fL = fourierLayout(w, h);
  },

  update(dt) {
    fx += F_SPEED * speed * dt / 1000;
  },

  draw() {
    drawFourierHeader();
    drawFourierWave();
    drawFourierCircles();
    drawFourierGuide();
  },

  controls: {
    draw: drawFourierControls,
    press(x, y) {
      if (!onTermsSlider(x, y)) return false;
      fSliderDrag = true;
      setTermsFromX(x);
      return true;
    },
    drag(x, y) {
      if (!fSliderDrag) return false;
      setTermsFromX(x);
      return true;
    },
    release() {
      fSliderDrag = false;
    },
  },

  keyPressed() {
    if (keyCode === LEFT_ARROW || keyCode === DOWN_ARROW) {
      fTerms = Math.max(F_MIN_TERMS, fTerms - 1);
      return true;
    }
    if (keyCode === RIGHT_ARROW || keyCode === UP_ARROW) {
      fTerms = Math.min(F_MAX_TERMS, fTerms + 1);
      return true;
    }
    return false;
  },
};

FORMULAS.push(fourierFormula);
