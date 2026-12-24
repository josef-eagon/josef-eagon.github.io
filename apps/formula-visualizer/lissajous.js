// lissajous.js - draws Lissajous curves:
//
//   x = sin(a t + delta)      y = sin(b t)
//
// A point moves sideways with frequency a and up and down with frequency b.
// delta is the phase difference between the two motions.
// Together they trace a knot. Faint guides beside the curve show the two
// separate vibrations: the sideways one above, the up-down one to the left.
//
// a and b are whole numbers from 1 to 7. If they share a factor, the curve
// just retraces a simpler one, which is correct.
// The curve closes after t = 2 pi (one full cycle of the slower motion's unit).
//
// Play/pause, speed and the shared controls live in sketch.js.
// The colours come from THEME in theme.js.

// ---------- Lissajous's own state ----------
let lt = 0;                  // t, in radians
let lA = 3, lB = 2;          // whole numbers 1 to 7
let lDelta = Math.PI / 2;    // phase difference, 0 to 2pi
const L_MIN = 1, L_MAX = 7;
const L_SPEED = Math.PI * 2 / 6;   // radians of t per second at speed 1

let lL;                      // layout
let lDrag = null;            // which own control is being dragged

function lissX(t) { return Math.sin(lA * t + lDelta); }
function lissY(t) { return Math.sin(lB * t); }

// ---------- layout ----------
function lissajousLayout(W, H) {
  const Q = { W, H, portrait: H >= W * 0.95 };
  const pad = ui.pad;
  const fs = ui.fsSmall;
  Q.fs = fs;
  const s = Math.min(W, H);
  Q.fsFormula = constrain(Math.round(s * 0.07), 22, 40);

  Q.formulaY = pad + Q.fsFormula * 0.9;
  Q.readoutY = Q.formulaY + ui.fsReadout * 1.2;
  const top = Q.readoutY + fs * 0.8 + pad * 0.5;

  // Own controls: one row with a, b and delta, just above the shared controls.
  Q.ownH = 48;
  // Leave room under the row for the shared "speed" label.
  Q.ownY = ui.ctrlY - ui.fsSmall * 1.1 - Q.ownH;
  const bottom = Q.ownY - pad * 0.5;

  // Space for the side guides.
  const guide = Math.max(26, Math.round(Math.min(W, H) * 0.07));
  const left = pad + guide + 10;   // room for the left guide, clear of the edge
  const topIn = top + guide;
  const size = Math.min(W - pad - left, bottom - topIn);
  Q.size = size;
  Q.cx = left + (W - pad - left) / 2;
  Q.cy = topIn + (bottom - topIn) / 2;
  Q.R = size / 2 - 2;
  Q.guide = guide;

  // Own controls row: two steppers (a and b) and a delta slider.
  const y = Q.ownY;
  const stepW = Math.min(150, Math.round(W * 0.27));
  Q.aCtl = { x: pad, y, w: stepW, h: Q.ownH };
  Q.bCtl = { x: pad + stepW + 8, y, w: stepW, h: Q.ownH };
  const dx = Q.bCtl.x + stepW + fs * 1.6;
  Q.dCtl = { x: dx, y, w: Math.max(40, W - pad - dx - 4), h: Q.ownH };
  return Q;
}

// ---------- drawing ----------

function drawLissajousHeader() {
  noStroke();
  glowOn(8);
  fill(THEME.phosphor);
  textAlign(CENTER, BASELINE);
  let fs = lL.fsFormula;
  const f = 'x = sin(a t + delta)    y = sin(b t)';   // VT323 has no Greek delta
  textSize(fs);
  while (textWidth(f) > lL.W - 2 * ui.pad && fs > 14) { fs -= 1; textSize(fs); }
  text(f, lL.W / 2, lL.formulaY);

  textSize(ui.fsReadout);
  text('a = ' + lA + '    b = ' + lB + '    delta = ' + deltaLabel(lDelta), lL.W / 2, lL.readoutY);
  glowOff();
}

// delta as a multiple of pi when close, otherwise a number.
function deltaLabel(d) {
  const k = d / Math.PI;
  for (const den of [1, 2, 3, 4, 6]) {
    const n = Math.round(k * den);
    if (Math.abs(k * den - n) < 0.01) {
      if (n === 0) return '0';
      const top = n === 1 ? 'π' : n + 'π';
      return den === 1 ? top : top + '/' + den;
    }
  }
  return d.toFixed(2);
}

function drawLissajousCurve() {
  const Q = lL, R = Q.R;
  const px = (t) => Q.cx + R * lissX(t);
  const py = (t) => Q.cy - R * lissY(t);

  // The whole curve, faint.
  noFill();
  stroke(THEME.faint);
  strokeWeight(1.5);
  beginShape();
  const steps = 600;
  for (let i = 0; i <= steps; i++) {
    const t = TWO_PI * i / steps;
    vertex(px(t), py(t));
  }
  endShape();

  // The part drawn so far in this cycle, bright.
  const tNow = ((lt % TWO_PI) + TWO_PI) % TWO_PI;
  glowOn(8);
  stroke(THEME.phosphor);
  strokeWeight(2.5);
  beginShape();
  const n = Math.max(2, Math.round(steps * tNow / TWO_PI));
  for (let i = 0; i <= n; i++) {
    const t = tNow * i / n;
    vertex(px(t), py(t));
  }
  endShape();
  glowOff();

  // The moving point.
  glowOn(10);
  noStroke();
  fill(THEME.phosphor);
  circle(px(lt), py(lt), 11);
  glowOff();

  // Sideways vibration guide: above the curve, showing x over time as a wave.
  const gw = Q.guide;
  const gx0 = Q.cx - R, gx1 = Q.cx + R;
  const gy = Q.cy - R - gw / 2;
  stroke(THEME.phosphorDim);
  strokeWeight(1);
  noFill();
  beginShape();
  for (let i = 0; i <= 200; i++) {
    const u = i / 200;
    // one cycle of t across the width
    const t = TWO_PI * u;
    vertex(gx0 + u * (gx1 - gx0), gy - (gw * 0.38) * lissX(t));
  }
  endShape();
  // Marker at the current x.
  noStroke();
  fill(THEME.phosphorDim);
  circle(Q.cx + R * lissX(lt), gy - gw * 0.38 * 0, 1);
  // dashed guide from marker down to the point? keep simple: vertical dashed line at current x
  stroke(THEME.phosphorDim);
  strokeWeight(1);
  const mx = Q.cx + R * lissX(lt);
  dashedLine(mx, gy + gw * 0.45, mx, py(lt), 2, 4);

  // Up-down vibration guide: left of the curve.
  const gy0 = Q.cy - R, gy1 = Q.cy + R;
  const gx = Q.cx - R - gw / 2 - 2;
  stroke(THEME.phosphorDim);
  noFill();
  beginShape();
  for (let i = 0; i <= 200; i++) {
    const u = i / 200;
    const t = TWO_PI * u;
    vertex(gx + gw * 0.38 * lissY(t), gy0 + u * (gy1 - gy0));
  }
  endShape();
  stroke(THEME.phosphorDim);
  const my = Q.cy - R * lissY(lt);
  dashedLine(gx + gw * 0.45, my, px(lt), my, 2, 4);
}

// ---------- own controls: steppers for a and b, slider for delta ----------

function drawStepper(box, label, value) {
  frameGlowOn();
  stroke(THEME.phosphorDim);
  strokeWeight(1);
  noFill();
  rect(box.x, box.y, box.w, box.h);
  glowOff();
  const cy = box.y + box.h / 2;
  noStroke();
  fill(THEME.phosphor);
  textSize(ui.fsReadout);
  textAlign(CENTER, CENTER);
  text('−', box.x + box.h / 2, cy);
  text('+', box.x + box.w - box.h / 2, cy);
  glowOn(6);
  text(label + ' ' + value, box.x + box.w / 2, cy + 1);
  glowOff();
}

function drawLissajousControls() {
  drawStepper(lL.aCtl, 'a', lA);
  drawStepper(lL.bCtl, 'b', lB);

  const d = lL.dCtl;
  const ty = d.y + d.h / 2 + 6;
  stroke(THEME.phosphorDim);
  strokeWeight(3);
  line(d.x, ty, d.x + d.w, ty);
  const f = lDelta / TWO_PI;
  glowOn(6);
  stroke(THEME.phosphor);
  line(d.x, ty, d.x + f * d.w, ty);
  noStroke();
  fill(THEME.phosphor);
  circle(d.x + f * d.w, ty, 20);
  glowOff();

  noStroke();
  fill(THEME.phosphorDim);
  textSize(ui.fsSmall);
  textAlign(LEFT, BOTTOM);
  text('delta', d.x, d.y + 16);
}

function stepperHit(box, x, y) {
  if (!inside(box, x, y)) return 0;
  if (x < box.x + box.h) return -1;
  if (x > box.x + box.w - box.h) return 1;
  return 0;
}

function setDeltaFromX(x) {
  const d = lL.dCtl;
  const f = constrain((x - d.x) / d.w, 0, 1);
  lDelta = Math.round(f * 24) / 24 * TWO_PI;   // steps of pi/12
}

function onDeltaSlider(x, y) {
  const d = lL.dCtl;
  return inside({ x: d.x - 12, y: d.y, w: d.w + 24, h: d.h }, x, y);
}

// ---------- the formula object that sketch.js runs ----------

const lissajousFormula = {
  name: 'Lissajous curves',

  reset() {
    lt = 0;
    lA = 3;
    lB = 2;
    lDelta = Math.PI / 2;
    lDrag = null;
  },

  layout(w, h) {
    lL = lissajousLayout(w, h);
  },

  update(dt) {
    lt += L_SPEED * speed * dt / 1000;
  },

  draw() {
    drawLissajousHeader();
    drawLissajousCurve();
  },

  controls: {
    draw: drawLissajousControls,
    press(x, y) {
      const ha = stepperHit(lL.aCtl, x, y);
      if (ha !== 0) { lA = constrain(lA + ha, L_MIN, L_MAX); lt = 0; return true; }
      if (inside(lL.aCtl, x, y)) return true;
      const hb = stepperHit(lL.bCtl, x, y);
      if (hb !== 0) { lB = constrain(lB + hb, L_MIN, L_MAX); lt = 0; return true; }
      if (inside(lL.bCtl, x, y)) return true;
      if (onDeltaSlider(x, y)) {
        lDrag = 'delta';
        setDeltaFromX(x);
        return true;
      }
      return false;
    },
    drag(x, y) {
      if (lDrag !== 'delta') return false;
      setDeltaFromX(x);
      return true;
    },
    release() {
      lDrag = null;
    },
  },

  // Keyboard: left/right change a, up/down change b, [ and ] change delta.
  keyPressed() {
    if (keyCode === LEFT_ARROW) { lA = Math.max(L_MIN, lA - 1); lt = 0; return true; }
    if (keyCode === RIGHT_ARROW) { lA = Math.min(L_MAX, lA + 1); lt = 0; return true; }
    if (keyCode === DOWN_ARROW) { lB = Math.max(L_MIN, lB - 1); lt = 0; return true; }
    if (keyCode === UP_ARROW) { lB = Math.min(L_MAX, lB + 1); lt = 0; return true; }
    if (key === ',' || key === '<') { lDelta = Math.max(0, lDelta - Math.PI / 12); return true; }
    if (key === '.' || key === '>') { lDelta = Math.min(TWO_PI, lDelta + Math.PI / 12); return true; }
    return false;
  },
};

FORMULAS.push(lissajousFormula);
