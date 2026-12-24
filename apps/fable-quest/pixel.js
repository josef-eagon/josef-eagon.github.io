/* =====================================================================
   pixel.js  -  the pixel-art screen, the biome backdrops, and the STAGE
                that plays out fable scenes.

   HOW THE PIXEL LOOK WORKS
   1. Pictures are drawn onto a SMALL hidden canvas called "pg" (the
      "pixel buffer"). It is only about 130-260 pixels wide, so
      everything on it is chunky.
   2. That small picture is copied onto the real canvas and enlarged by a
      whole number (3x, 5x ...) with smoothing turned off. That is
      what makes the pixels big, square and crisp.
   3. Words and buttons are drawn on the real canvas at full resolution,
      so they stay sharp and readable on phones.

   P  = how many screen pixels one art pixel becomes (the "pixel size").
   AW = width of the small buffer, in art pixels.
   AH = height of the small buffer, in art pixels.

   THE STAGE (for fable scenes)
   A fable's "stage" in story.js lists ACTORS. Each actor is a sprite
   that walks along a PATH over time. drawStage() below reads that list
   and moves everyone. See the README for a walk-through.
   ===================================================================== */

let pg;                  // the small offscreen buffer (a p5 graphics object)
let spriteImgs = {};     // sprites turned into tiny images once, for speed
let P = 3;               // screen pixels per art pixel
let AW = 320, AH = 180;  // buffer size in art pixels
let PX = 1;              // size of one art pixel on the canvas (same as P)

// The "band" is the strip of the buffer the current picture is drawn in.
let bandTop = 0, bandBottom = 100;
let bandGround = 70;     // y of the horizon line inside the band


/* ---------- Turning the text sprites into images ---------- */

// Build one small image per sprite frame, so drawing a sprite is one
// image() call instead of hundreds of little squares.
function buildSprites() {
  for (const name in SPRITES) {
    spriteImgs[name] = SPRITES[name].map(function (rows, frameNumber) {
      const w = rows[0].length, h = rows.length;
      // Friendly warning if a row is the wrong length (easy typo to make).
      for (let r = 0; r < h; r++) {
        if (rows[r].length !== w) {
          console.warn("Sprite '" + name + "' frame " + frameNumber + ", row " + r + " is " + rows[r].length + " wide, but should be " + w);
        }
      }
      const img = createImage(w, h);
      img.loadPixels();
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const ch = rows[y][x];
          const i = 4 * (y * w + x);
          if (ch === undefined || ch === "." || !PALETTE[ch]) {
            img.pixels[i + 3] = 0;            // see-through
          } else {
            const c = color(PALETTE[ch]);
            img.pixels[i] = red(c);
            img.pixels[i + 1] = green(c);
            img.pixels[i + 2] = blue(c);
            img.pixels[i + 3] = 255;
          }
        }
      }
      img.updatePixels();
      return img;
    });
  }
}

// Draw a sprite on the pixel buffer. x, y = top-left corner, in art pixels.
// frame = which animation frame (0, 1, ...). flip = true to face left.
function sprite(name, x, y, frame, flip) {
  const frames = spriteImgs[name];
  if (!frames) return;
  const img = frames[(frame || 0) % frames.length];
  x = Math.round(x); y = Math.round(y);
  if (flip) {
    pg.push();
    pg.translate(x + img.width, y);
    pg.scale(-1, 1);
    pg.image(img, 0, 0);
    pg.pop();
  } else {
    pg.image(img, x, y);
  }
}

// Size of a sprite in art pixels.
function spriteW(name) { return spriteImgs[name] ? spriteImgs[name][0].width : 0; }
function spriteH(name) { return spriteImgs[name] ? spriteImgs[name][0].height : 0; }

// Draw a filled rectangle of art pixels.
function pixRect(x, y, w, h, col) {
  pg.noStroke();
  pg.fill(col);
  pg.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// A tiny repeatable "random" number from 0 to 1, based on a number n.
// Used so stars and trees stay in the same place every frame.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}


/* ---------- The pixel buffer size ---------- */

// Pick the pixel size and make the buffer. Called whenever the window changes.
function setupPixelBuffer() {
  const dpr = window.devicePixelRatio || 1;
  // Chunky pixels: about 256 art pixels across on desktop, about 130 on phones.
  const across = window.innerWidth > 700 ? 256 : 130;
  let p = Math.round(window.innerWidth / across);
  p = constrain(p, 2, 8);
  // One art pixel should be a whole number of real screen pixels,
  // otherwise some pixels look wider than others.
  while (p > 1 && Math.abs(p * dpr - Math.round(p * dpr)) > 0.01) p--;
  P = p;
  PX = P;
  AW = Math.ceil(width / P);
  AH = Math.ceil(height / P);
  if (pg) pg.remove();
  pg = createGraphics(AW, AH);
  pg.pixelDensity(1);
  pg.noSmooth();
}


/* ---------- Drawing a picture strip ("art band") ----------

   drawArt(y, h, opts) draws one picture across the screen, starting at
   layout position y and h layout pixels tall. Scenes in sketch.js call it.

   opts can contain:
     biome:  "grassland", "desert", "river", "ocean" or "mountain"
     night:  true for a starry sky (camp)
     stage:  a list of actors to animate (see drawStage)
     band:   the travelers in your band (so "band" actors know who to draw)
     t:      seconds since the picture started (for animation)
     scroll: how far the scenery has slid by (for walking)
     props:  false to hide the background trees/rocks/cactus
   ------------------------------------------------------------ */

function drawArt(yLayout, hLayout, opts) {
  const top = Math.max(0, Math.round(yLayout * S / PX));
  const bottom = Math.min(AH, Math.round((yLayout + hLayout) * S / PX));
  if (bottom - top < 16) return;               // too small to bother
  bandTop = top;
  bandBottom = bottom;
  const biome = opts.biome || "grassland";
  // How much of the picture is ground. River country gets extra, for the water.
  let depth = Math.round(constrain((bottom - top) * 0.32, 14, 26));
  if (biome === "river") depth = Math.min(depth + 6, Math.round((bottom - top) * 0.55));
  bandGround = bottom - depth;

  const scroll = opts.scroll || 0;
  pixRect(0, top, AW, bottom - top, PALETTE["0"]);
  drawSky(biome, !!opts.night, scroll);
  drawLand(biome, scroll, !!opts.night);
  if (opts.props !== false) drawProps(biome, scroll);
  if (opts.stage) drawStage(opts.stage, opts.t || 0, opts.band);
  // Thin frame lines at the top and bottom of the picture.
  pixRect(0, top, AW, 1, PALETTE["1"]);
  pixRect(0, bottom - 1, AW, 1, PALETTE["1"]);

  // Copy just this strip onto the real canvas, enlarged, with crisp pixels.
  noSmooth();
  drawingContext.imageSmoothingEnabled = false;
  image(pg, 0, top * PX / S, AW * PX / S, (bottom - top) * PX / S, 0, top, AW, bottom - top);
}

// The row where characters' feet touch the ground.
function feetY() { return bandGround + 8; }


/* ---------- Sky ---------- */

function drawSky(biome, night, scroll) {
  const skyH = Math.max(4, bandGround - bandTop);
  if (night) {
    const count = Math.round(AW * skyH / 220);
    for (let i = 0; i < count; i++) {
      const sx = Math.floor(hash(i * 3.1) * AW);
      const sy = bandTop + 2 + Math.floor(hash(i * 7.7) * Math.max(1, skyH - 14));
      const twinkle = Math.floor(frameCount / 20 + i) % 5 === 0;
      pixRect(sx, sy, 1, 1, twinkle ? PALETTE["4"] : PALETTE["2"]);
    }
    sprite("moon", AW - 26, bandTop + 4);
    return;
  }
  sprite("sun", AW - 28, bandTop + 4);
  if (biome === "desert") return;              // no clouds in the desert
  const drift = Math.floor(frameCount / 12);
  for (let i = 0; i < 3; i++) {
    const cx = ((i * 130 + 40 - drift - Math.floor(scroll * 0.15)) % (AW + 40) + (AW + 40)) % (AW + 40) - 20;
    sprite("cloud", cx, bandTop + 4 + (i % 2) * 7);
  }
}


/* ---------- Land: a different look for each biome ---------- */

const GROUND = "#0c3f1c";
const GROUND_DOT = "#16602c";
const WATER = "#0a3318";

// A bumpy line of hills. Returns the y of the hill top at column x.
function hillTop(x, baseY, amp, shift, seed) {
  const t = x + shift;
  const n = Math.sin(t * 0.045 + seed) * 0.6 + Math.sin(t * 0.11 + seed * 2.3) * 0.3 + Math.sin(t * 0.023 + seed * 0.7) * 0.4;
  return Math.round(baseY - amp * (n * 0.5 + 0.5));
}

function drawLand(biome, scroll, night) {
  const g = bandGround;
  const skyH = g - bandTop;

  if (biome === "mountain") {
    // Big jagged peaks with snowy tops.
    const maxH = Math.max(10, Math.min(skyH - 4, 40));
    for (let x = 0; x < AW; x++) {
      let h = 0;
      for (let k = 0; k < 6; k++) {
        const px = ((k * 71 + 23 - scroll * 0.2) % (AW + 80) + (AW + 80)) % (AW + 80) - 40;
        const ph = maxH * (0.55 + 0.45 * hash(k + 4));
        h = Math.max(h, ph - Math.abs(x - px) * (0.9 + hash(k) * 0.5));
      }
      h = Math.round(h);
      if (h > 0) {
        pixRect(x, g - h, 1, h, PALETTE["1"]);
        if (h > maxH * 0.62) pixRect(x, g - h, 1, 2, PALETTE["4"]);
      }
    }
  } else if (biome === "ocean") {
    // The sea runs from the horizon down to the beach.
    const horizon = g - 6;
    pixRect(0, horizon, AW, g + 5 - horizon, WATER);
    pixRect(0, horizon, AW, 1, PALETTE["2"]);
    waves(horizon + 2, g + 4, 14);
  } else if (biome === "desert") {
    for (let x = 0; x < AW; x++) {
      const top = Math.round(g - 2 - 7 * (Math.sin((x + scroll * 0.25) * 0.03) * 0.5 + 0.5));
      pixRect(x, top, 1, g - top, PALETTE["1"]);
    }
  } else {
    // Grassland and river country: rolling hills.
    for (let x = 0; x < AW; x++) {
      const top = hillTop(x, g - 3, Math.min(14, skyH - 6), scroll * 0.25, 1.0);
      pixRect(x, top, 1, g - top, PALETTE["1"]);
    }
  }

  // Nearer hills (not on the beach).
  if (biome !== "ocean") {
    const amp = biome === "desert" ? 4 : 7;
    for (let x = 0; x < AW; x++) {
      const top = hillTop(x, g + 2, amp, scroll * 0.5, 4.0);
      pixRect(x, top, 1, g + 5 - top, biome === "desert" ? PALETTE["1"] : PALETTE["2"]);
    }
  }

  // The ground strip.
  pixRect(0, g + 5, AW, bandBottom - g - 5, GROUND);
  pixRect(0, g + 5, AW, 1, PALETTE[biome === "desert" || biome === "ocean" ? "2" : "3"]);
  const off = Math.floor(scroll);
  for (let i = 0; i < AW / 2; i++) {
    const sx = ((i * 11 - off) % (AW + 14) + (AW + 14)) % (AW + 14) - 7;
    const sy = g + 7 + Math.floor(hash(i * 1.7) * Math.max(1, bandBottom - g - 8));
    pixRect(sx, sy, biome === "desert" || biome === "ocean" ? 3 : 2, 1, hash(i) > 0.5 ? GROUND_DOT : PALETTE["0"]);
  }

  // River country: a river along the bottom of the picture.
  if (biome === "river") {
    const top = g + 10;
    if (top < bandBottom - 1) {
      pixRect(0, top, AW, bandBottom - top, WATER);
      pixRect(0, top, AW, 1, PALETTE["3"]);
      waves(top + 2, bandBottom - 1, 12);
    }
  }
}

// Little wave dashes that drift sideways, between rows y0 and y1.
function waves(y0, y1, spacing) {
  const drift = Math.floor(frameCount / 5);
  for (let y = y0; y < y1; y += 3) {
    for (let x = -10; x < AW + 10; x += spacing) {
      const sx = ((x + drift * (y % 2 === 0 ? 1 : -1) + y * 3) % (AW + 20) + (AW + 20)) % (AW + 20) - 10;
      pixRect(sx, y, 4, 1, PALETTE["2"]);
    }
  }
}

// Background scenery for each biome (drawn behind the actors).
const BIOME_PROPS = {
  grassland: ["tree", "pine", "tree"],
  desert:    ["cactus", "rock", "cactus"],
  river:     ["reeds", "tree", "reeds"],
  ocean:     ["rock"],
  mountain:  ["pine", "rock", "pine"]
};

function drawProps(biome, scroll) {
  const kinds = BIOME_PROPS[biome] || BIOME_PROPS.grassland;
  const spacing = 58;
  const off = Math.floor(scroll * 0.8);
  const first = Math.floor(off / spacing) - 1;
  for (let i = first; i < first + Math.ceil(AW / spacing) + 3; i++) {
    if (hash(i * 5.3 + 1) < 0.35) continue;            // leave some gaps
    const name = kinds[Math.floor(hash(i * 9.1) * kinds.length)];
    const x = i * spacing - off + Math.floor(hash(i * 2.2) * 14);
    sprite(name, x, bandGround + 6 - spriteH(name));
  }
}


/* ---------- THE STAGE: actors moving over time ----------

   An actor looks like this (all parts except "sprite" are optional):

     { sprite: "hare",                 which picture (from sprites.js)
       path: [[0, 10], [1.5, 55]],     [seconds, x, lift]:
                                         x    = 0 (left edge) to 100 (right edge)
                                         lift = pixels above the ground (negative = lower,
                                                e.g. in the river). Keep it under about 20
                                                so it stays inside the picture.
       flip: true,                     face left instead of right
       turnAt: 3,                      turn around at 3 seconds
       anim: true,                     keep flipping frames even when standing still
       frame: 0,                       always use this frame
       show: [1, 4],                   only visible from 1 s to 4 s
       swap: { from: 2, to: 5, sprite: "hareSleep" },   use another picture for a while
       above: { from: 2, to: 5, sprite: "zzz" } }       float a picture above them

   The special sprite name "band" draws the Traveler and companions.
   A stage can also say  loop: 8  to replay the whole scene every 8 seconds.
   ------------------------------------------------------------ */

function drawStage(stage, t, band) {
  const loop = stage.loop || (stageLength(stage) + 2);
  const tt = loop > 0 ? t % loop : t;
  const actors = stage.actors || [];
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (a.show && (tt < a.show[0] || tt >= a.show[1])) continue;
    const pos = actorPos(a, tt);
    let name = a.sprite;
    if (a.swap && tt >= a.swap.from && tt < a.swap.to) name = a.swap.sprite;
    let flip = !!a.flip;
    if (a.turnAt !== undefined && tt >= a.turnAt) flip = !flip;

    if (name === "band") {
      drawBand(pos.x, pos.lift, pos.moving || a.anim, flip, band, a.keepInside);
      continue;
    }
    if (!spriteImgs[name]) continue;
    let frame = 0;
    if (pos.moving || a.anim) frame = Math.floor(tt * 5) % spriteImgs[name].length;
    if (a.frame !== undefined) frame = a.frame;
    const w = spriteW(name), h = spriteH(name);
    const x = Math.round(AW * pos.x / 100 - w / 2);
    const y = feetY() - Math.round(pos.lift) - h + 1;
    if (a.outline) spriteOutline(name, x, y, frame, flip);
    sprite(name, x, y, frame, flip);
    if (a.above && tt >= a.above.from && tt < a.above.to) {
      const bobUp = Math.floor(tt * 2) % 2;
      sprite(a.above.sprite, x + (flip ? -2 : w - 2), y - spriteH(a.above.sprite) - 1 - bobUp, 0);
    }
  }
}

// How long a stage's longest path is, in seconds.
function stageLength(stage) {
  let longest = 0;
  const actors = stage.actors || [];
  for (let i = 0; i < actors.length; i++) {
    const p = actors[i].path || [];
    if (p.length) longest = Math.max(longest, p[p.length - 1][0]);
    if (actors[i].show) longest = Math.max(longest, actors[i].show[1]);
  }
  return longest;
}

// Where an actor is at time tt: slide in a straight line between the
// points of its path.
function actorPos(a, tt) {
  const p = a.path && a.path.length ? a.path : [[0, a.x !== undefined ? a.x : 50, a.lift || 0]];
  if (tt <= p[0][0]) return { x: p[0][1], lift: p[0][2] || 0, moving: false };
  for (let i = 0; i < p.length - 1; i++) {
    const A = p[i], B = p[i + 1];
    if (tt >= A[0] && tt < B[0]) {
      const f = (tt - A[0]) / Math.max(0.001, B[0] - A[0]);
      const ax = A[1], bx = B[1], al = A[2] || 0, bl = B[2] || 0;
      return { x: ax + (bx - ax) * f, lift: al + (bl - al) * f, moving: ax !== bx || al !== bl };
    }
  }
  const L = p[p.length - 1];
  return { x: L[1], lift: L[2] || 0, moving: false };
}

// The Traveler with any companions walking behind (in a little row).
// Draw a dark outline (1 art pixel) around a sprite, so it stands out
// against bright ground.
function spriteOutline(name, x, y, frame, flip) {
  const frames = SPRITES[name];
  if (!frames) return;
  const rows = frames[(frame || 0) % frames.length];
  const w = rows[0].length, h = rows.length;
  const solid = function (xx, yy) {
    if (xx < 0 || yy < 0 || xx >= w || yy >= h) return false;
    const ch = rows[yy][flip ? w - 1 - xx : xx];
    return ch !== undefined && ch !== "." && !!PALETTE[ch];
  };
  for (let yy = -1; yy <= h; yy++) {
    for (let xx = -1; xx <= w; xx++) {
      if (solid(xx, yy)) continue;
      if (solid(xx - 1, yy) || solid(xx + 1, yy) || solid(xx, yy - 1) || solid(xx, yy + 1)) {
        pixRect(x + xx, y + yy, 1, 1, PALETTE["0"]);
      }
    }
  }
}

// keepInside: slide the whole band left or right so nobody is cut off at an edge.
function drawBand(xPct, lift, moving, flip, band, keepInside) {
  const members = (band && band.length) ? band : [{ sprite: "traveler" }];
  const gap = 3;
  let total = 0;
  for (let i = 0; i < members.length; i++) total += spriteW(members[i].sprite) + gap;
  total -= gap;
  let center = AW * xPct / 100;
  if (keepInside) center = constrain(center, 1 + total / 2, AW - 1 - total / 2);
  // The Traveler leads: rightmost when facing right, leftmost when facing left.
  let x = Math.round(center + total / 2);
  for (let i = 0; i < members.length; i++) {
    const name = members[i].sprite;
    const w = spriteW(name), h = spriteH(name);
    const frames = spriteImgs[name] ? spriteImgs[name].length : 1;
    const frame = moving ? (Math.floor(frameCount / 6) + i) % frames : 0;
    const drawX = flip ? Math.round(center - total / 2) + (Math.round(center + total / 2) - x) : x - w;
    sprite(name, drawX, feetY() - Math.round(lift) - h + 1, frame, flip);
    x -= w + gap;
  }
}
