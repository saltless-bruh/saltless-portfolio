/**
 * The room: `/`'s entrance, the isometric room drawn per item in art/room-iso
 * (docs/superpowers/specs/2026-12-22-room-iso-design.md). Its size, its loop and its two screens are
 * read from the art's own geom.json, so the code cannot drift from the picture. Everything is in
 * SCENE pixels, true at any size the page draws the scene.
 */
import geom from "../art/room/geom.json" with { type: "json" };

export type Pt = [number, number];
/** A screen as the room draws it: a parallelogram (the room's 2:1 slope), its corners as pixel edges. */
export type Screen = { tl: Pt; tr: Pt; br: Pt; bl: Pt };

export const SCENE: { w: number; h: number } = geom.scene;
/** The one loop every moving part steps on: 24 steps of 250 ms. */
export const LOOP: { steps: number; stepMs: number } = { steps: geom.steps, stepMs: geom.stepMs };
/** The other pages' pictures (art/room-iso/pages.py): one breath of the cat, on the room's own beat. */
export const PAGE_LOOP: { steps: number; stepMs: number } = { steps: 12, stepMs: geom.stepMs };
/** The main screen wakes the shell, the vertical one opens napping. */
export const SCREENS: { main: Screen; side: Screen } = { main: geom.main as Screen, side: geom.side as Screen };

/**
 * Each screen's wake: a sheet the art draws (lines out top first, then two hard steps to the page's own
 * background), stepped by CSS while the camera flies in, so the cut shows no jump. Both keep one beat.
 */
/** `blank` is the frame with every line out, before the colour steps: also what a hovered screen shows. */
export type Wake = { x: number; y: number; w: number; h: number; frames: number; frameMs: number; blank: number; to: string };
export const WAKE: { main: Wake; side: Wake } = geom.wake;

/** What the build copies from art/room/ to dist/room/. */
export const ROOM_ASSETS: readonly string[] = ["scene.png", "loop.png", "glow.png", "wake-main.png", "wake-side.png", "box.png", "cv.png", "camera.png", "mailbox.png"];
/** Made by the same art step (the room's sleeping cat), but served from the site's root, where browsers look. */
export const SITE_ICONS: readonly string[] = ["favicon.ico", "apple-touch-icon.png"];

/** The picture a shared link shows, drawn by art/room-iso/card.py: its size is stated in every page's tags. */
export const CARD = { file: "card.png", w: 1200, h: 630 } as const;

/** A screen's bounding box, for placing its button. */
export function screenBox(s: Screen): { x: number; y: number; w: number; h: number } {
  const xs = [s.tl[0], s.tr[0], s.br[0], s.bl[0]], ys = [s.tl[1], s.tr[1], s.br[1], s.bl[1]];
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/**
 * The CSS `matrix(a, b, c, d, e, f)` that zooms the room layer into a screen: it scales AND
 * straightens the slanted screen so its corners land on the window's corners, 2% beyond them, so the
 * cut lands on screen pixels only. `room` is the layer's box as it sits unzoomed; apply with
 * `transform-origin: 0 0`.
 */
export function screenMatrix(s: Screen, room: { left: number; top: number; width: number }, view: { width: number; height: number }): Matrix {
  const px = room.width / SCENE.w;
  const W = view.width * 1.02, H = view.height * 1.02, ox = (view.width - W) / 2, oy = (view.height - H) / 2;
  const U = (s.tr[0] - s.tl[0]) * px, V = (s.tr[1] - s.tl[1]) * px, Hh = (s.bl[1] - s.tl[1]) * px;
  const X0 = s.tl[0] * px, Y0 = s.tl[1] * px;
  const a = W / U, d = H / Hh, b = -d * (V / U), c = 0;
  return [a, b, c, d, ox - room.left - a * X0, oy - room.top - b * X0 - d * Y0];
}

export type Matrix = [number, number, number, number, number, number];
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** cubic-bezier(.7, 0, .2, 1), the zoom's ease: slow to leave, slow to land. */
function ease(t: number): number {
  const x1 = 0.7, x2 = 0.2, y1 = 0, y2 = 1;
  const bx = (s: number) => 3 * (1 - s) ** 2 * s * x1 + 3 * (1 - s) * s * s * x2 + s ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const s = (lo + hi) / 2; if (bx(s) < t) lo = s; else hi = s; }
  const s = (lo + hi) / 2;
  return 3 * (1 - s) ** 2 * s * y1 + 3 * (1 - s) * s * s * y2 + s ** 3;
}

/**
 * The zoom as evenly timed keyframes whose matrix entries move in a straight line, eased. A CSS
 * transition from `none` to a slanted matrix() splits it into rotation, skew and scale, and the screen
 * swings out of the window on the way; between keyframes this close, the split no longer shows.
 */
export function zoomKeyframes(from: Matrix, to: Matrix, n = 30): Matrix[] {
  return Array.from({ length: n + 1 }, (_, k) => {
    if (k === 0) return [...from] as Matrix;
    if (k === n) return [...to] as Matrix;
    const p = ease(k / n);
    return from.map((v, i) => v + (to[i]! - v) * p) as Matrix;
  });
}

/** Narrow: a phone, or any window taller than it is wide. The room is a banner there, never an overlay. */
export const NARROW = "(max-width: 719.98px), (max-aspect-ratio: 999/1000)";

/** Where a click on a monitor leads, and whether the camera moves to get there. */
export function planEnter(which: "main" | "side", reduced: boolean): { animate: boolean; then: "shell" | "/napping/" } {
  return { animate: !reduced, then: which === "main" ? "shell" : "/napping/" };
}

/**
 * What a key does while the room covers the window: Enter goes in; everything else is left alone,
 * so reload, find, page zoom, back and Tab keep working (focus is not in the shell's input then, so
 * nothing types into it).
 */
export function roomKey(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; repeat: boolean }): "enter" | "pass" {
  // A held Enter repeats: the one that ran `exit` must not take the room straight back in.
  return e.key === "Enter" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey ? "enter" : "pass";
}
