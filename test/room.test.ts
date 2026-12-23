import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync, mkdtempSync, copyFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { SCENE, SCREENS, LOOP, WAKE, screenMatrix, screenBox, zoomKeyframes, IDENTITY, ROOM_ASSETS, type Screen, type Pt } from "../src/room.ts";
import { PALETTES } from "../src/tokens.ts";
import { loadContent } from "../src/content.ts";
import geom from "../art/room/geom.json" with { type: "json" };

const corners = (s: Screen): Pt[] => [s.tl, s.tr, s.br, s.bl];

test("the room's size, loop and screens come from the art", () => {
  assert.deepEqual(SCENE, geom.scene);
  assert.deepEqual(LOOP, { steps: geom.steps, stepMs: geom.stepMs });
  assert.deepEqual(SCREENS, { main: geom.main, side: geom.side });
  for (const which of ["main", "side"] as const) {
    const s = SCREENS[which];
    for (const [x, y] of corners(s)) assert.ok(x >= 0 && x <= SCENE.w && y >= 0 && y <= SCENE.h, `${which} corner inside the scene`);
    assert.ok(Math.abs((s.tr[1] - s.tl[1]) - (s.tr[0] - s.tl[0]) / 2) <= 1, `${which}: the room's 2:1 slope`);
  }
});

test("the zoom straightens the screen onto the window, with 2% to spare", () => {
  const room = { left: 37, top: 12, width: 1000 };
  const px = room.width / SCENE.w;
  for (const view of [{ width: 1920, height: 1080 }, { width: 900, height: 1400 }]) {
    for (const which of ["main", "side"] as const) {
      const s = SCREENS[which];
      const [a, b, c, d, e, f] = screenMatrix(s, room, view);
      const at = ([x, y]: Pt): Pt => [room.left + a * x * px + c * y * px + e, room.top + b * x * px + d * y * px + f];
      const W = view.width * 1.02, H = view.height * 1.02, ox = (view.width - W) / 2, oy = (view.height - H) / 2;
      const near = (p: Pt, q: Pt, tol: number, what: string) =>
        assert.ok(Math.abs(p[0] - q[0]) <= tol && Math.abs(p[1] - q[1]) <= tol, `${which} ${view.width}x${view.height} ${what}: ${p} vs ${q}`);
      near(at(s.tl), [ox, oy], 1e-6, "top left");
      near(at(s.tr), [ox + W, oy], 1e-6, "top right");
      near(at(s.bl), [ox, oy + H], 1e-6, "bottom left");
      near(at(s.br), [ox + W, oy + H], 0.02 * Math.max(view.width, view.height), "bottom right");
    }
  }
});

test("the build ships the room's art, and fails loudly without it", async () => {
  const { build } = await import("../src/build.ts");
  // Each build here goes to a folder of its own: test files run in parallel, and one emptying dist/
  // (or moving the repo's art away) under another was the deploy tests' old flake.
  const out = pathToFileURL(mkdtempSync(join(tmpdir(), "room-out-")) + "/");
  const repoDist = new URL("../dist/index.html", import.meta.url), before = existsSync(repoDist) ? statSync(repoDist).mtimeMs : -1;
  await build(undefined, { out });
  for (const name of ROOM_ASSETS) assert.ok(existsSync(new URL(`room/${name}`, out)), `room/${name} missing`);
  assert.equal(existsSync(repoDist) ? statSync(repoDist).mtimeMs : -1, before, "the repo's dist/ is not touched");
  const art = pathToFileURL(mkdtempSync(join(tmpdir(), "room-art-")) + "/");
  for (const name of ROOM_ASSETS.filter((n) => n !== "scene.png")) copyFileSync(new URL(`../art/room/${name}`, import.meta.url), new URL(name, art));
  await assert.rejects(build(undefined, { out, art }), /art\/room\/scene\.png is missing/);
  assert.ok(existsSync(new URL("../art/room/scene.png", import.meta.url)), "the repo's art stays where it is");
  rmSync(fileURLToPath(out), { recursive: true }); rmSync(fileURLToPath(art), { recursive: true });
});

test("the room's words say how to get in, without a dash", () => {
  const r = loadContent().room;
  assert.match(r.hint, /monitor/);
  assert.match(r.hint, /monitor/);
  assert.ok(r.alt.length > 30 && r.wake && r.napping);
  for (const v of Object.values(r)) assert.ok(!/[—–]/.test(v), v);
});

/** Runs an inline gate script against a stub page; returns the classes it put on <html>. */
async function gate(opts: { entered?: boolean; narrow?: boolean; reduced?: boolean; booted?: boolean }): Promise<string[]> {
  const { ROOM_GATE } = await import("../src/html.ts");
  const { BOOT_GATE } = await import("../src/boot.ts");
  const classes = new Set<string>();
  const doc = { documentElement: { classList: { add: (c: string) => classes.add(c), contains: (c: string) => classes.has(c) } } };
  const store: Record<string, string> = { ...(opts.entered ? { "lazie:entered": "1" } : {}), ...(opts.booted ? { "lazie:booted": "1" } : {}) };
  const sessionStorage = { getItem: (k: string) => store[k] ?? null };
  const matchMedia = (q: string) => ({ matches: q.includes("reduced-motion") ? !!opts.reduced : !!opts.narrow });
  for (const tag of [ROOM_GATE, BOOT_GATE]) {
    const js = tag.replace(/^<script>/, "").replace(/<\/script>$/, "");
    new Function("document", "sessionStorage", "matchMedia", "setTimeout", js)(doc, sessionStorage, matchMedia, () => 0);
  }
  return [...classes].sort();
}

test("the gate puts the room up on a wide screen for a tab that has not entered, and holds the boot back", async () => {
  assert.deepEqual(await gate({}), ["room"]);
  assert.deepEqual(await gate({ reduced: true }), ["room"], "reduced motion still gets the room, as a still");
  assert.deepEqual(await gate({ entered: true }), ["booting", "entered"], "entered this session: straight into the shell, which boots as before");
  assert.deepEqual(await gate({ entered: true, booted: true }), ["entered"]);
  assert.deepEqual(await gate({ narrow: true }), ["booting"], "narrow: no overlay; the banner sits above a shell that boots as before");
});

test("the room layer comes before the shell and takes none of its rows away", async () => {
  const { shellHtml } = await import("../src/html.ts");
  const c = loadContent();
  const html = shellHtml(c, "", { dir: true, kids: {} });
  const room = html.indexOf('id="room"'), main = html.indexOf("<main");
  assert.ok(room > 0 && room < main, "the room layer opens the page, before <main>");
  const rows = (h: string) => [...h.matchAll(/<div class="row[^"]*">[\s\S]*?<\/div>/g)].map((m) => m[0]);
  const shell = html.slice(main);
  assert.ok(rows(shell).length > 20, "the MOTD, the help exchange and the prompt are still in the document");
  for (const needle of ["Started", "motivation.service", "resume", "napping", "the offense work"]) assert.ok(shell.includes(needle), needle);
});

test("the monitors are labelled buttons, placed where the scene draws them", async () => {
  const { shellHtml } = await import("../src/html.ts");
  const c = loadContent();
  const html = shellHtml(c, "", { dir: true, kids: {} });
  for (const [which, label] of [["main", c.room.wake], ["side", c.room.napping]] as const) {
    const b = new RegExp(`<button class="room-mon" data-mon="${which}" aria-label="${label}" style="([^"]+)"`).exec(html);
    assert.ok(b, `${which} button`);
    const m = screenBox(SCREENS[which]);
    for (const part of [`left:calc(${m.x}/${SCENE.w}*100%)`, `top:calc(${m.y}/${SCENE.h}*100%)`, `width:calc(${m.w}/${SCENE.w}*100%)`, `height:calc(${m.h}/${SCENE.h}*100%)`]) assert.ok(b![1]!.includes(part), `${which}: ${part}`);
    const clip = /--clip:polygon\(([^)]+)\)/.exec(b![1]!);
    assert.ok(clip, `${which}: clipped to the slanted screen`);
    const pts = clip![1]!.split(",").map((p) => p.trim().split(/\s+/).map(parseFloat));
    assert.equal(pts.length, 4, `${which}: four corners`);
    const s = SCREENS[which];
    for (const [k, [x, y]] of [s.tl, s.tr, s.br, s.bl].entries())
      assert.ok(Math.abs(pts[k]![0]! - ((x - m.x) / m.w) * 100) < 0.01 && Math.abs(pts[k]![1]! - ((y - m.y) / m.h) * 100) < 0.01, `${which}: corner ${k} in % of its box`);
  }
  assert.ok(html.includes(c.room.hint), "the hint is on the page");
});

test("review focus 5: the scene has fixed dimensions, loads first, and is described", async () => {
  const { shellHtml } = await import("../src/html.ts");
  const c = loadContent();
  const img = /<img class="room-scene"[^>]*>/.exec(shellHtml(c, "", { dir: true, kids: {} }))![0];
  for (const attr of ['src="/room/scene.png"', 'width="192"', 'height="160"', 'fetchpriority="high"', `alt="${c.room.alt}"`]) assert.ok(img.includes(attr), attr);
});

test("the overlay is only for wide screens; pixels stay crisp; the layer is dark while the scene loads", async () => {
  const { css } = await import("../src/css.ts");
  const s = css("");
  const wide = /@media \(min-width: 720px\) and \(min-aspect-ratio: 1\/1\) \{([\s\S]*?)\n\}/.exec(s);
  assert.ok(wide, "a wide-screen block");
  assert.match(wide![1]!, /html\.room \.room-layer \{[^}]*position: fixed/);
  assert.match(wide![1]!, /html\.entered \.room-layer \{[^}]*display: none/);
  assert.doesNotMatch(s.replace(wide![0], ""), /html\.room \.room-layer \{[^}]*position: fixed/, "no overlay outside the wide block");
  assert.match(s, /\.room-scene, \.room-loop \{[^}]*image-rendering: pixelated/);
  assert.match(s, /\.room-layer \{[^}]*background: #1e2326/);
});

test("only / has a room: direct links open straight into their page", async () => {
  const { screenHtml, nappingHtml, notFoundHtml } = await import("../src/html.ts");
  const c = loadContent();
  for (const page of [screenHtml(c, "", "resume"), screenHtml(c, "", "privacy"), nappingHtml(c, ""), notFoundHtml(c, "")]) {
    assert.ok(!page.includes('id="room"') && !page.includes("lazie:entered"), "no room off the home page");
  }
});

test("entering: the main monitor wakes the shell, the side one opens napping; reduced motion cuts", async () => {
  const { planEnter } = await import("../src/room.ts");
  assert.deepEqual(planEnter("main", false), { animate: true, then: "shell" });
  assert.deepEqual(planEnter("side", false), { animate: true, then: "/napping/" });
  assert.deepEqual(planEnter("main", true), { animate: false, then: "shell" });
});

test("the gate's idea of narrow is the exact opposite of the overlay's wide block", async () => {
  const { NARROW } = await import("../src/room.ts");
  const { ROOM_GATE } = await import("../src/html.ts");
  assert.equal(NARROW, "(max-width: 719.98px), (max-aspect-ratio: 999/1000)");
  assert.ok(ROOM_GATE.includes(NARROW));
});

test("review focus 1: a session that entered through the room stays dark on every page, before first paint", async () => {
  const { shellHtml, screenHtml, nappingHtml, notFoundHtml, THEME_GATE } = await import("../src/html.ts");
  const c = loadContent();
  for (const page of [shellHtml(c, "", { dir: true, kids: {} }), screenHtml(c, "", "resume"), nappingHtml(c, ""), notFoundHtml(c, "")]) {
    const head = page.slice(0, page.indexOf("<body>"));
    assert.ok(head.includes(THEME_GATE), "every page reads the session's theme in its head");
  }
  const set: Record<string, string> = {};
  const doc = { documentElement: { dataset: set } };
  const run = (stored: Record<string, string>) => new Function("document", "sessionStorage", THEME_GATE.replace(/^<script>/, "").replace(/<\/script>$/, ""))(doc, { getItem: (k: string) => stored[k] ?? null });
  run({});
  assert.equal(set.theme, undefined, "a direct visit keeps the system theme");
  run({ "lazie:dark": "1" });
  assert.equal(set.theme, "dark");
});

test("the room's controls are declared before bootShell runs, so the bundler's var cannot reset them to null", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/client/shell.ts", import.meta.url), "utf8");
  const decl = src.indexOf("let roomCtl"), call = src.indexOf("bootShell(io);");
  assert.ok(decl > 0 && call > 0 && decl < call, "found exit doing nothing: roomCtl was declared after the call that set it");
});

test("review fix: while the room is up only Enter is the room's; shortcuts and other keys pass", async () => {
  const { roomKey } = await import("../src/room.ts");
  const k = (key: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; repeat: boolean }> = {}) => roomKey({ key, ctrlKey: false, metaKey: false, altKey: false, repeat: false, ...mods });
  assert.equal(k("Enter"), "enter");
  for (const [key, mods] of [["r", { ctrlKey: true }], ["f", { ctrlKey: true }], ["+", { ctrlKey: true }], ["0", { metaKey: true }], ["ArrowLeft", { altKey: true }], ["F5", {}], ["Tab", {}], ["a", {}]] as const) {
    assert.equal(k(key, mods), "pass", `${key} must reach the browser`);
  }
  assert.equal(k("Enter", { ctrlKey: true }), "pass", "a modified Enter is the browser's");
  assert.equal(k("Enter", { repeat: true }), "pass", "a held Enter (the one that typed `exit`) does not go straight back in");
});

test("review fix: if the page's script never brings the room to life, the gate takes the room down", async () => {
  const { ROOM_GATE } = await import("../src/html.ts");
  const classes = new Set<string>(); let timer: (() => void) | undefined; let ms = 0;
  const doc = { documentElement: { classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c), contains: (c: string) => classes.has(c) } } };
  new Function("document", "sessionStorage", "matchMedia", "setTimeout", ROOM_GATE.replace(/^<script>/, "").replace(/<\/script>$/, ""))(
    doc, { getItem: () => null }, () => ({ matches: false }), (f: () => void, t: number) => { timer = f; ms = t; });
  assert.ok(classes.has("room") && timer && ms > 0 && ms <= 4000, "the room is up, with a deadline");
  timer!();
  assert.ok(!classes.has("room"), "no room-live by the deadline: the room comes down and the shell shows");
  classes.add("room"); classes.add("room-live"); timer!();
  assert.ok(classes.has("room"), "a room the client brought to life stays");
});

test("the room says what to do in one quiet line under it, beside the light and the blank screen", async () => {
  const { css } = await import("../src/css.ts");
  const { shellHtml } = await import("../src/html.ts");
  const s = css(""), html = shellHtml(loadContent(), "", { dir: true, kids: {} });
  assert.match(s, /\.room-hint \{[^}]*display: none/, "hidden by default: the banner and no-JS pages cannot use it");
  const wide = /@media \(min-width: 720px\) and \(min-aspect-ratio: 1\/1\) \{([\s\S]*?)\n\}/.exec(s)![1]!;
  assert.match(wide, /html\.room \.room-hint \{ display: inline \}/, "on the overlay it can be read");
  assert.match(wide, /html\.zooming \.room-doors \{ visibility: hidden \}/, "it does not hang over the zoom");
  assert.match(html, /<a class="door" href="\/resume\/">open resume<\/a>/, "a visitor who wants only the resume needs no terminal");
  // the light: a steady ring round each monitor, drawn by the art, shown only while the room covers the window
  assert.match(html, /<div class="room-loop"[^>]*><\/div>\s*<div class="room-glow" aria-hidden="true"><\/div>/);
  assert.match(s, /\.room-glow \{[^}]*background: url\(\/room\/glow\.png\) 0 0 \/ 100% 100% no-repeat[^}]*display: none/);
  assert.match(wide, /html\.room \.room-glow \{ display: block \}/);
  assert.doesNotMatch(s, /\.room-glow \{[^}]*animation/, "steady: it never pulses for attention");
  assert.ok(ROOM_ASSETS.includes("glow.png"));
  // the blank: a mouse on a monitor, or keyboard focus, takes its lines out (the wake's blank frame)
  for (const which of ["main", "side"] as const) {
    const w = WAKE[which], at = +((w.blank / (w.frames - 1)) * 100).toFixed(4);
    assert.match(s, new RegExp(`\\.room-frame:has\\(\\.room-mon\\[data-mon=${which}\\]:is\\(:hover, :focus-visible\\)\\) \\.room-wake\\[data-mon=${which}\\] \\{ background-position: ${at}% 0 \\}`));
  }
  // a click from the blank goes on from the blank: the lines do not flash back
  const W = WAKE.main;
  // as specific as the rules that start the wake (their animation shorthand resets the delay), and after them
  const hot = s.search(new RegExp(`html\\.wake-hot \\.room-wake\\[data-mon\\] \\{ animation-delay: -${W.blank * W.frameMs}ms \\}`));
  assert.ok(hot > 0, "the blank-start rule matches .room-wake[data-mon]");
  assert.ok(hot > s.lastIndexOf("html.wake-side .room-wake[data-mon=side]"), "and comes after the rules it must override");
  assert.match(s, /\.room-mon:focus-visible \{[^}]*background: rgb\(131 192 146 \/ \.35\)/, "focus is drawn inside the clip-path, where it can be seen");
  assert.doesNotMatch(s, /\.room-mon:focus-visible \{[^}]*outline: 2px/, "an outline is cut away by the clip-path");
});

test("review fix: coming Back from napping resets a room left mid-zoom (back/forward cache)", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/client/room.ts", import.meta.url), "utf8");
  assert.match(src, /addEventListener\("pageshow"/, "the client listens for a restored page");
});

test("the loop steps on one clock, sits apart from the scene, and stops for reduced motion", async () => {
  const { css } = await import("../src/css.ts");
  const { shellHtml } = await import("../src/html.ts");
  const s = css(""), html = shellHtml(loadContent(), "", { dir: true, kids: {} });
  assert.match(s, /\.room-loop \{[^}]*background: url\(\/room\/loop\.png\) 0 0 \/ 2400% 100% no-repeat/);
  assert.match(s, /\.room-loop \{[^}]*animation: room-loop 6s steps\(24\) infinite/);
  assert.match(s, /@keyframes room-loop \{ to \{ background-position: 104\.347826% 0 \} \}/, "24 steps of 1/23 land on whole frames");
  assert.match(s, /@media \(prefers-reduced-motion: reduce\) \{[^@]*\.room-loop \{ animation: none \}/);
  assert.doesNotMatch(html, /room-fx|<canvas/, "the canvas is gone");
  assert.match(html, /<img class="room-scene"[^>]*>\s*<div class="room-loop" aria-hidden="true"><\/div>/, "the loop is a sibling: if it fails to load the still scene still shows");
  assert.match(s, new RegExp(`\\.room-frame \\{[^}]*aspect-ratio: ${SCENE.w} / ${SCENE.h}`));
});

test("the client draws nothing per frame and zooms with the straightening matrix", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/client/room.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /getContext|setInterval|requestAnimationFrame|cat-sheet/, "no ambient drawing: the loop is CSS");
  assert.match(src, /screenMatrix\(SCREENS\[which\]/, "the zoom aims at the screen's parallelogram");
  assert.match(src, /zoomKeyframes\(/, "and flies there along a straight line");
  assert.match(src, /frame\.animate\(/, "as one keyframed animation");
  assert.match(src, /classList\.add\(`wake-\$\{which\}`\)/, "the screen flown into wakes on the way in");
  assert.match(src, /classList\.add\("zooming", "wake-out"\)/, "and runs backwards on exit");
  const out = /const zoomOut = \(\) => \{([\s\S]*?)\n  \};/.exec(src)![1]!;
  assert.match(out, /busy = true/, "no way in while the camera pulls out: it would aim from a moving box");
  assert.match(/const land = \(\) => \{([^\n]*)\}/.exec(src)![1]!, /busy = false/, "landing frees the room again");
  assert.match(src, /matches\(":hover, :focus-visible"\)/, "a screen already blank goes on from blank");
  assert.match(src, /classList\.add\("wake-hot"\)/);
});

test("the zoom flies in a straight line: the screen stays in the window the whole way", () => {
  const room = { left: 260, top: 0, width: 1080 }, view = { width: 1600, height: 900 };
  const px = room.width / SCENE.w;
  for (const which of ["main", "side"] as const) {
    const s = SCREENS[which], m = screenMatrix(s, room, view);
    const frames = zoomKeyframes(IDENTITY, m);
    assert.ok(frames.length >= 20, "enough keyframes that the browser's own interpolation between them is short");
    assert.deepEqual(frames[0], IDENTITY); assert.deepEqual(frames.at(-1), m);
    const c: Pt = [((s.tl[0] + s.br[0]) / 2) * px, ((s.tl[1] + s.br[1]) / 2) * px];
    const at = ([a, b, cc, d, e, f]: number[]): Pt => [room.left + a * c[0] + cc * c[1] + e, room.top + b * c[0] + d * c[1] + f];
    const p0 = at(IDENTITY), p1 = at(m);
    for (const [k, fr] of frames.entries()) {
      const p = at(fr);
      assert.ok(p[0] >= 0 && p[0] <= view.width && p[1] >= 0 && p[1] <= view.height, `${which} keyframe ${k}: the screen's centre is in the window (${p})`);
      const cross = (p1[0] - p0[0]) * (p[1] - p0[1]) - (p1[1] - p0[1]) * (p[0] - p0[0]);
      assert.ok(Math.abs(cross) < 1e-6 * Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) ** 2, `${which} keyframe ${k}: on the straight line`);
    }
    const back = zoomKeyframes(m, IDENTITY);
    assert.deepEqual(back[0], m); assert.deepEqual(back.at(-1), IDENTITY);
  }
});

test("both screens wake into the terminal's own colour before the cut", () => {
  for (const which of ["main", "side"] as const) {
    const w = WAKE[which], b = screenBox(SCREENS[which]);
    assert.ok(w.blank > 0 && w.blank < w.frames - 1, `${which}: a blank frame between the lines and the colour steps`);
    assert.equal(w.to, PALETTES.dark.bg, `${which}: the last wake frame is the page's own background, so the cut shows no jump`);
    assert.ok(w.frames * w.frameMs <= 820, `${which}: the wake is over before the cut at 820 ms`);
    assert.ok(w.x <= b.x && w.y <= b.y && w.x + w.w >= b.x + b.w && w.y + w.h >= b.y + b.h, `${which}: the wake covers the whole screen`);
    assert.ok(ROOM_ASSETS.includes(`wake-${which}.png`), `the build ships ${which}'s wake sheet`);
  }
  assert.deepEqual([WAKE.main.frames, WAKE.main.frameMs], [WAKE.side.frames, WAKE.side.frameMs], "both wake on the same beat");
});

test("each screen's wake layer sits on it, steps on the way in, and the main one runs backwards on the way out", async () => {
  const { css } = await import("../src/css.ts");
  const { shellHtml } = await import("../src/html.ts");
  const s = css(""), html = shellHtml(loadContent(), "", { dir: true, kids: {} });
  for (const which of ["main", "side"] as const) {
    const W = WAKE[which], ms = W.frames * W.frameMs;
    const w = new RegExp(`<div class="room-wake" data-mon="${which}" aria-hidden="true" style="([^"]+)"></div>`).exec(html);
    assert.ok(w, `${which}: a wake layer`);
    for (const part of [`left:calc(${W.x}/${SCENE.w}*100%)`, `top:calc(${W.y}/${SCENE.h}*100%)`, `width:calc(${W.w}/${SCENE.w}*100%)`, `height:calc(${W.h}/${SCENE.h}*100%)`]) assert.ok(w![1]!.includes(part), `${which}: ${part}`);
    assert.match(s, new RegExp(`\\.room-wake\\[data-mon=${which}\\] \\{ background-image: url\\(/room/wake-${which}\\.png\\); background-size: ${W.frames * 100}% 100% \\}`));
    assert.match(s, new RegExp(`html\\.wake-${which} \\.room-wake\\[data-mon=${which}\\] \\{ animation: room-wake ${ms}ms steps\\(${W.frames}, jump-none\\) forwards \\}`));
  }
  const M = WAKE.main;
  assert.match(s, new RegExp(`html\\.wake-out \\.room-wake\\[data-mon=main\\] \\{ animation: room-wake ${M.frames * M.frameMs}ms steps\\(${M.frames}, jump-none\\) reverse forwards \\}`));
  assert.match(html, /<div class="room-loop"[^>]*><\/div>\s*<div class="room-glow"[^>]*><\/div>\s*<div class="room-wake"/, "above the loop and the light, so the moving parts go under it");
  assert.match(s, /\.room-wake \{[^}]*background: 0 0 no-repeat/);
  assert.match(s, /@keyframes room-wake \{ to \{ background-position: 100% 0 \} \}/);
  assert.doesNotMatch(s, /\.room-frame \{ transition/, "the zoom is the client's keyframed flight, not a CSS transition that curves");
});

test("on the phone banner each monitor is a tap target of at least 24 px; the slant clip is the overlay's", async () => {
  const { css } = await import("../src/css.ts");
  const { shellHtml } = await import("../src/html.ts");
  const s = css(""), html = shellHtml(loadContent(), "", { dir: true, kids: {} });
  assert.doesNotMatch(html, /class="room-mon"[^>]*clip-path:/, "an inline clip would also cut the banner's bigger target");
  const wide = /@media \(min-width: 720px\) and \(min-aspect-ratio: 1\/1\) \{([\s\S]*?)\n\}/.exec(s)![1]!;
  assert.match(wide, /html\.room \.room-mon \{ clip-path: var\(--clip\) \}/);
  assert.match(s, /\.room-mon::before \{[^}]*width: max\(100%, 24px\)[^}]*height: max\(100%, 24px\)/);
  assert.match(wide, /html\.room \.room-mon::before \{ content: none \}/, "the overlay keeps the exact slant");
  // the two grown targets never overlap, down to a 280 px wide banner
  const px = 280 / SCENE.w, m = screenBox(SCREENS.main), sd = screenBox(SCREENS.side);
  const sideLeft = (sd.x + sd.w / 2) * px - Math.max(sd.w * px, 24) / 2;
  assert.ok(sideLeft > (m.x + m.w) * px, `side target starts at ${sideLeft.toFixed(1)} px, main ends at ${((m.x + m.w) * px).toFixed(1)} px`);
});

test("the favicon is the room's own sleeping cat, on the terminal's colour, at 16 and 32 px", () => {
  const ico = readFileSync(new URL("../art/room/favicon.ico", import.meta.url));
  assert.equal(ico.readUInt16LE(2), 1, "an icon file");
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16] || 256).sort((a, b) => a - b);
  assert.deepEqual(sizes, [16, 32]);
  const png = readFileSync(new URL("../art/room/apple-touch-icon.png", import.meta.url));
  assert.equal(png.readUInt32BE(16), 180, "apple-touch-icon is 180 px wide");
});

test("while the room covers the window, Tab cannot reach the shell hidden under it", async () => {
  const src = readFileSync(new URL("../src/client/room.ts", import.meta.url), "utf8");
  assert.match(src, /const cover = \(on: boolean\) => \{[^\n]*\.inert = on/, "the shell is made inert, not just hidden behind");
  const { shellHtml } = await import("../src/html.ts");
  const html = shellHtml(loadContent(), "", { dir: true, kids: {} });
  const outside = [...html.slice(html.indexOf("</main>")).matchAll(/<(?:input|a|button|textarea|select)\b[^>]*\bid="([^"]+)"/g)].map((m) => m[1]!);
  for (const id of outside) assert.match(src, new RegExp(`querySelectorAll<HTMLElement>\\("[^"]*#${id}\\b`), `#${id} sits outside #term and must be made inert too`);
  assert.match(src, /cover\(true\);\s*\/\/ the room is up/, "inert from the moment the room is alive");
  const out = /const zoomOut = \(\) => \{([\s\S]*?)\n  \};/.exec(src)![1]!;
  assert.match(out, /cover\(true\)/, "and again when exit brings the room back");
  assert.ok((src.match(/cover\(false\)/g) ?? []).length >= 2, "freed on the cut into the shell and on the drop to the banner");
});

test("turning narrow mid-zoom finishes the click's own entry once, instead of entering a second time", () => {
  const src = readFileSync(new URL("../src/client/room.ts", import.meta.url), "utf8");
  const narrowBody = /narrow\.addEventListener\("change", \(\) => \{([\s\S]*?)\n  \}\);/.exec(src)![1]!;
  const finish = narrowBody.search(/if \(pending\) \{ clearTimeout\(pending\.timer\); pending\.done\(\); return; \}/);
  assert.ok(finish >= 0, "a zoom in flight is finished now, and its timer cancelled");
  assert.ok(finish < narrowBody.indexOf("opts.onEnter()"), "before the banner's own way in");
  assert.match(src, /pending = \{ timer: setTimeout\(done, plan\.animate \? 820 : 0\), done \}/, "the entry keeps a handle on its timer");
  assert.match(src, /const done = \(\) => \{\s*pending = null;/, "and a finished entry clears it");
});
