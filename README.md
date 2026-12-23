# The Living Comic Page — *The Rooftop Lantern*

A playable, touch-friendly, wordless 6-panel browser comic where each illustrated panel runs an independent 2D physics and ink-and-halftone print simulation connected by **typed cross-panel border portals**.

**Play live:** https://westkitty.github.io/living-comic-page/

## Cross-Panel Physics Leaks
Solving later panels causally requires triggering leaks across the comic gutters from earlier panels:
1. **Fluid (`fluid`)** — Uncapping the rooftop rain-spout in Panel 1 drips rain across the gutter into Panel 4's attic waterwheel.
2. **Object Transfer (`object`)** — Filling the waterwheel releases a brass marble that rolls out of Panel 4 into Panel 5 preserving velocity; later, a brass wind-up key drops from Panel 3 into Panel 6.
3. **Vibration / Sound (`sound`)** — Launching the marble into Panel 5's hanging brass bell sends concentric ink shockwaves across the gutters, rattling Panel 2's rusted shutter pin loose and waking Panel 6's clockwork wren.
4. **Lighting / Time-of-Day (`light`)** — Opening Panel 2's storm shutter aligns a sun-prism that shifts the page from stormy blue-grey dusk to warm golden sunlight, propagating across linked panels to unfold Panel 3's sun-dial clasp and warm Panel 6's moonflower lantern.

## Features
- **Tactile Ink-and-Halftone Print Aesthetic:** Newsprint backdrop, Ben-Day halftone dot shading, hand-drawn wobbly ink frames, cross-hatching, and expressive comic SFX starbursts (`"DRIP!"`, `"ROLL!"`, `"CLANG!"`, `"RATTLE!"`, `"SHINE!"`, `"CLICK!"`, `"WHIRR!"`, `"BLOOM!"`).
- **Gutter X-Ray Mode:** Toggle blueprint portal wiring across the gutters showing every typed portal and live signal pulses.
- **Data-Driven JSON Page Schema:** Pages are authored as JSON data (`src/data/page-01.json`) conforming to [`docs/page-schema.json`](./docs/page-schema.json). See [`docs/PAGE_SCHEMA.md`](./docs/PAGE_SCHEMA.md).
- **Responsive Touch-Friendly Layout:** Adapts cleanly between desktop widescreens (3×2 grid) and portrait phones (2×3 grid).
- **Procedural WebAudio Foley:** Zero external audio assets; synthesized raindrops, metallic clanks, bell harmonics, and finale bloom chord.

## Local Development & Verification

```bash
npm install
npm run dev
npm run build
npm run playthrough
```
