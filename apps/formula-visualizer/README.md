# Formula Visualizer

Small interactive pictures of maths formulas, built with p5.js.
Pick a formula from the **Formula** menu at the top right.
There are three formulas:

- **Euler's formula**: a point circling a unit circle, with sine and cosine waves.
- **Fourier series**: spinning circles that add up to a square wave.
- **Lissajous curves**: a point drawing a knot from two vibrations.

## Euler's formula

    e^(ix) = cos x + i sin x

A point travels around the unit circle (radius 1). Its angle from the
right-hand axis is x.
- The point's **height** is sin x. A dashed guide line carries it across to the
  **sine wave** on the right, which unrolls as the point moves.
- The point's **sideways position** is cos x. A dashed guide line carries it down
  to the **cosine wave** below the circle (on wide screens, below the sine wave).

When the point passes -1 (x = π, 3π, ...), the circle quietly shows
**e^(iπ) = -1**, Euler's identity.

Increasing x turns the point counter-clockwise, the real axis points right and
the imaginary (i) axis points up.

## Controls

| Action | Touch / mouse | Keyboard |
| --- | --- | --- |
| Move the point | Drag it around the circle (drag anywhere except the controls) | Left / Down arrow: back, Right / Up arrow: forward. Hold Shift for bigger steps |
| Fourier series: number of circles (1 to 15) | Drag or tap the "circles" slider | Left / Down arrow: fewer, Right / Up arrow: more |
| Lissajous curves: a and b (1 to 7) | Tap - or + beside a or b | Left / Right arrow: a, Down / Up arrow: b |
| Lissajous curves: delta (phase) | Drag or tap the "delta" slider | , (less) or . (more) |
| Play / pause | Tap the Play / Pause button | Space or P |
| Speed (0.25x to 3x) | Drag or tap the speed slider | + or - |

Dragging pauses the motion while you hold; when you let go it carries on if it
was playing before.

## Files

- index.html: the page. Loads the files below, and has the small "← Apps" link
  and the Formula menu.
- style.css: the page's look (same colours, glow, scanlines and vignette as the site),
  including the Formula menu.
- theme.js: the site's colours in one place, used by the canvas drawing.
  It also holds `FORMULAS`, the list of formulas in the menu.
- euler.js: Euler's formula: its state, its picture, dragging the point and its keys.
- fourier.js: the Fourier series of a square wave, with its "circles" slider.
- lissajous.js: Lissajous curves, with its a, b and delta controls.
- sketch.js: sets up the canvas, the menu, the shared play/pause and speed controls,
  and handles touch, mouse and keyboard. It runs whichever formula is chosen.
- lib/p5.min.js: p5.js 1.9.4 (licence in lib/p5.LICENSE.txt).
- assets/fonts/VT323-Regular.ttf: the VT323 font (licence in assets/fonts/OFL.txt).

Everything is static and works offline. Nothing is loaded from the internet.

## Add a formula

Each formula lives in its own file and adds itself to the `FORMULAS` list.
The menu lists whatever is in that list, in the order the files are loaded.

1. Copy the example below into a new file, for example `my-formula.js`, and change it.
2. In `index.html`, add one line for it **before** `sketch.js`:

       <script src="my-formula.js"></script>

A formula is an object with a `name` (shown in the menu) and these functions:

| Function | When it is called |
| --- | --- |
| `reset()` | when the formula is chosen: start again from the beginning |
| `layout(w, h)` | when the canvas size is known or changes |
| `update(dt)` | every frame while playing; `dt` is milliseconds since the last frame |
| `draw()` | every frame: draw the picture |
| `press(x, y)`, `drag(x, y)`, `release()` | optional: pointer on the picture (not on the shared controls) |
| `keyPressed()` | optional: a key was pressed; return `true` if the formula used it |
| `controls` | optional: `{ draw, press, drag, release }` for the formula's own controls |

The formula can read the shared `playing` and `speed`, and use `ui` for the
shared layout: `ui.pad`, `ui.ctrlY` (top of the play/speed row), `ui.fsSmall`
and `ui.fsReadout`. Colours come from `THEME` in theme.js.

A tiny working example, a dot that moves across the screen:

```js
// example.js - a dot moving from left to right.
let exampleX = 0;          // how far the dot has gone, in pixels

const exampleFormula = {
  name: 'Example',

  reset() {
    exampleX = 0;
  },

  layout(w, h) {
    // nothing to work out here
  },

  update(dt) {
    exampleX += 60 * speed * dt / 1000;      // 60 pixels per second at speed 1
  },

  draw() {
    noStroke();
    fill(THEME.phosphor);
    glowOn(8);
    circle(exampleX % width, height / 2, 16);
    glowOff();
  },
};

FORMULAS.push(exampleFormula);
```

## Things to tweak

- **Speed**: `BASE_SPEED` in euler.js is how fast x grows at speed 1
  (for Euler, one full turn every 8 seconds). `MIN_SPEED` and `MAX_SPEED` set the slider range.
- **Start**: `angle = 0` in euler.js, and `playing = true` at the top of sketch.js.
- **Colours**: change them in theme.js. Sine is bright and solid, cosine is dimmer
  and dashed, so they look different even without colour.
- **Sizes**: the text sizes and circle size are worked out in `eulerLayout()` in euler.js.
- **How much wave is shown**: `waveSpan()` in euler.js.
- **Explanation line**: the two versions of `note` in `drawEulerHeader()` in euler.js.

## Try it locally

Open index.html in a browser, or serve the folder, for example:

    python3 -m http.server 8000

then visit http://localhost:8000/ .
