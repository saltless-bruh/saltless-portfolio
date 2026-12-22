# The isometric room on the site — design (short)

Status: approved by the owner 2026-12-22 (choices 1A, 2A, drop the pulse, zZz in the loop).
Supersedes the scene, cat and LED parts of `2026-11-21-room-home-design.md`. The way in (click / Enter,
zoom, cut to the shell, `exit` zooms out, narrow = banner) is unchanged.

## Intent
`/` opens on the new isometric room the owner accepted (`art/room-iso/`): every object drawn as its own
sprite, composed as layers, animated on one calm 6 s loop. The site must show exactly that art and move
exactly as the loop moves — the owner's rule: "same vibe and flows, not random that try to get attention".

## Goals
- The scene is the composed room, 192×160, drawn pixel-exact (`image-rendering: pixelated`).
- The loop plays as ONE animation: 24 steps × 250 ms, every part in sync by construction.
- The zoom lands with the main screen filling the window exactly (no wall or desk showing at the cut).
- Art and code cannot drift: the screen corners come from the art's own `geom.json`, checked by a test.

## Non-goals / anti-goals
- No per-frame JavaScript. No random flicker. No attention device (the pulsing outline is removed).
- No change to the shell, napping, the boot, or the deferred room bugs listed in the 2026-11-21 spec.

## Approaches (owner picked A and A)
1. Loop playback — **A: still scene + one overlay sheet, CSS `steps(24)` over 6 s** (12 KB; the site's
   own rule "CSS owns frame-stepping"; reduced motion = one CSS rule). B: an animated PNG of the whole
   scene (53 KB, needs a second still for reduced motion). C: keep the canvas, draw layers in JS (most code
   for the same result).
2. Zoom landing — **A: one affine transform that scales AND straightens the slanted screen onto the
   window** (the camera "turns to face" it). B: plain zoom to the screen's bounding box (wall shows at the cut).

## Design
- **Art pipeline** (`art/room-iso/`): `items.py` → `anim.py` writes, into `art/room/`:
  `scene.png` (loop step 0), `loop.png` (24 frames side by side, each only the pixels that differ from
  step 0, transparent elsewhere), `geom.json` (scene size, both screens' corners, step count, step ms).
  `anim.py` checks that `scene + loop[t]` equals the composed frame `t` for every `t`, or fails.
  The zZz joins the loop: one Z rises per breath, on the same beat. Old `art/room/` files are removed.
- **`src/room.ts`**: `SCENE` and the screens are read from `art/room/geom.json`; a screen is a
  parallelogram `{ tl, tr, br, bl }`. `screenMatrix(screen, room, view)` returns the CSS `matrix()` that maps
  it onto the window with 2% overscan. `ROOM_ASSETS = ["scene.png", "loop.png"]`. `CAT`, `LEDS`,
  `catFrame` and `zoomTransform` are removed with their tests.
- **Markup**: `<img class="room-scene">` + `<div class="room-loop">` (the sheet as a background, stepped)
  + the two monitor buttons, each clipped to its parallelogram with `clip-path: polygon()`.
  The canvas `#room-fx` is removed. The frame's aspect ratio comes from `SCENE`; the layer's background is
  the scene's outer colour `#1e2326`, so the room sits centred with no visible edge.
- **Motion**: `.room-loop` animates `steps(24)` 6 s infinite; `prefers-reduced-motion: reduce` sets
  `animation: none` (step 0 = the still scene). The zoom keeps its 900 ms transition and 820 ms cut.
- **Copy**: `room.alt` is rewritten to describe the new room.

## Verification
- Unit: geometry equals `geom.json`; screens inside the scene; `screenMatrix` maps the four corners onto
  the window's corners (± overscan); build copies both assets.
- Art: `anim.py`'s per-step equality check.
- Real page: headless Chrome at a wide window — the room renders centred; pinned at steps 0 and 6 the
  overlay matches the art; a click on the main screen lands with the screen covering the window; Enter
  works; reduced motion shows the still scene.

## Left to the builder
How the sheet is stepped in CSS (background-position or a translated strip), as long as every step lands on
a whole scene pixel.
