// theme.js - the site's look, in one place.
//
// These are the same colours and effects as the portfolio site's style.css
// (/style.css on josef-eagon.github.io): green phosphor text on a near-black
// screen, with a soft glow. The page (style.css) and the canvas drawing
// (euler.js, sketch.js) both use these values, so later formulas can share
// the same look.

const THEME = {
  phosphor:    '#33ff66',   // main text, bright lines            (--phosphor)
  phosphorDim: '#1f9e44',   // dimmer text: notes, labels, frames (--phosphor-dim)
  background:  '#0a0f0a',   // near-black screen                  (--background)

  // Faint lines (grid, axes): the dim green, darkened toward the background.
  faint:       '#165f2c',
  grid:        '#103f1f',
};

// The site's text glow: a tight glow plus a soft wide one at 35% strength.
// Canvas text and lines get the same glow through the shadow settings.
function glowOn(strength = 8) {
  drawingContext.shadowColor = 'rgba(51, 255, 102, 0.35)';
  drawingContext.shadowBlur = strength;
}
function glowOff() {
  drawingContext.shadowBlur = 0;
}

// The site's app cards have a thin dim-green frame with a soft glow
// (30% strength). Boxes drawn on the canvas, like the Play button, use this.
function frameGlowOn() {
  drawingContext.shadowColor = 'rgba(51, 255, 102, 0.3)';
  drawingContext.shadowBlur = 8;
}

// Formulas add themselves here (see "Add a formula" in the README).
const FORMULAS = [];
