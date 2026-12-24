# Formula Visualizer

A small interactive picture of a maths formula, built with p5.js.
The first (and so far only) formula is **Euler's formula**:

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
| Play / pause | Tap the Play / Pause button | Space or P |
| Speed (0.25x to 3x) | Drag or tap the speed slider | + or - |

Dragging pauses the motion while you hold; when you let go it carries on if it
was playing before.

## Files

- index.html: the page. Loads the files below and has the small "← Apps" link.
- style.css: the page's look (same colours, glow, scanlines and vignette as the site).
- theme.js: the site's colours in one place, used by the canvas drawing.
- euler.js: draws the Euler's formula picture and works out the layout.
- sketch.js: sets up the canvas, draws the controls, handles touch, mouse and keyboard.
- lib/p5.min.js: p5.js 1.9.4 (licence in lib/p5.LICENSE.txt).
- assets/fonts/VT323-Regular.ttf: the VT323 font (licence in assets/fonts/OFL.txt).

Everything is static and works offline. Nothing is loaded from the internet.

## Things to tweak

- **Speed**: `BASE_SPEED` in sketch.js is how fast x grows at speed 1
  (one full turn every 8 seconds). `MIN_SPEED` and `MAX_SPEED` set the slider range.
- **Start**: `angle = 0` and `playing = true` at the top of sketch.js.
- **Colours**: change them in theme.js. Sine is bright and solid, cosine is dimmer
  and dashed, so they look different even without colour.
- **Sizes**: the text sizes and circle size are worked out in `eulerLayout()` in euler.js.
- **How much wave is shown**: `waveSpan()` in euler.js.
- **Explanation line**: the two versions of `note` in `drawEulerHeader()` in euler.js.

## Try it locally

Open index.html in a browser, or serve the folder, for example:

    python3 -m http.server 8000

then visit http://localhost:8000/ .
