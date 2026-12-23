import { PALETTES } from "./tokens.ts";
import { gridCss, GUTTER_PX, maxContentPx, COLS_WIDE } from "./grid.ts";

import { bandedFill, RAMP } from "./wordmark.ts";
import { mascotCss, MASCOT_COLS } from "./mascot.ts";
import { SCENE, LOOP, PAGE_LOOP, WAKE } from "./room.ts";

const themeVars = (theme: "dark" | "light"): string => {
  const p = PALETTES[theme];
  return [
    `--bg: ${p.bg}`, `--surface: ${p.surface}`, `--border: ${p.border}`,
    `--text: ${p.text}`, `--muted: ${p.muted}`, `--accent: ${p.accent}`,
    `--warning: ${p.warning}`, `--error: ${p.error}`, `--info: ${p.info}`,
    `--f-bg: ${RAMP.bg}`,
  ].join("; ");
};

/**
 * The font is INLINED as a data URI rather than fetched. The grid's column maths assume JetBrains
 * Mono's 0.6em advance, so a fallback face does not merely look different, it lays out wrong; and
 * the block glyphs the wordmark is built from are absent from most monospace fallbacks, where they
 * render as .notdef boxes. A subset of only the characters this site can display is small enough
 * to inline, which removes the request and with it the window where the wrong font is on screen.
 */
export function css(fontWoff2Base64: string): string {
  return `
@font-face {
  font-family: "JetBrains Mono";
  src: url(data:font/woff2;base64,${fontWoff2Base64}) format("woff2");
  font-weight: 400; font-style: normal; font-display: block;
}
:root { ${themeVars("dark")}; --gutter: ${GUTTER_PX}px; --bands: ${bandedFill("dark")}; color-scheme: dark light }
@media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) { ${themeVars("light")}; --f-bg: ${PALETTES.light.bg}; --bands: ${bandedFill("light")} } }
:root[data-theme="light"] { ${themeVars("light")}; --f-bg: ${PALETTES.light.bg}; --bands: ${bandedFill("light")} }

* { box-sizing: border-box }
html, body { margin: 0; padding: 0 }
body {
  background: var(--bg);
  color: var(--text);
  font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-synthesis: none;
  font-variant-ligatures: none;
}

${gridCss()}

/* A run states the column it starts at, so two runs cannot drift apart when the cell resizes.
   The LAST run of a row stays in flow and wraps, which is what a real terminal does when a line is
   longer than the window: at 40 columns a boot message has to go somewhere, and truncating it is
   the one thing a terminal never does. Everything before it overlays absolutely, so the structure
   (the bracket, the key, the sigil) stays on the first line where it belongs. */
.row { position: relative; min-height: var(--cell-h); white-space: pre }
.row > span { position: absolute; top: 0; left: calc(var(--c) * var(--cell-w)) }
.row > span:last-child {
  position: static;
  display: block;
  margin-left: calc(var(--c) * var(--cell-w));
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

/* The browser gives pre and code a generic "monospace", which is not this face and draws ▶ and ◀
   two cells wide, so every diagram drifted out of its columns. They inherit the site's face instead. */
pre, code, kbd, samp { font-family: inherit; font-size: 1em }
.text { color: var(--text) }
.muted { color: var(--muted) }
.accent { color: var(--accent) }
.warning { color: var(--warning) }
.error { color: var(--error) }
.info { color: var(--info) }
/* The panel's palette: each run's own colour fills its cells, so the blocks meet without the glyphs' soft seams. */
.swatches { margin-top: calc(var(--cell-h) * .5) }
.swatches > span, .swatches > span:last-child { width: max-content; background: currentColor }
.bold, .accent-bold { font-weight: 700 }
.accent-bold { color: var(--accent) }

/* The mark. Width comes from the text itself, so the bands land on the glyphs and not on the page. */
/* The mark is art, not a line of prose: it never wraps, and it must size to its own content or
   the gradient box stretches to the row and the bands land on the page instead of on the glyphs. */
.bn > span, .bn > span:last-child {
  position: static;
  display: inline-block;
  width: max-content;
  margin-left: 0;
  white-space: pre;
  color: transparent;
  background-image: var(--bands);
  -webkit-background-clip: text;
  background-clip: text;
}

/* The prompt's live half. A real input, visually hidden, so a phone raises its keyboard and a
   screen reader finds something to type into; the visible caret is drawn, not a native one. */
.io { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0 }
/* The caret is one cell and never wraps, so it opts out of the last-run rule above. */
.row > span.caret, .row > span.caret:last-child {
  position: absolute;
  display: inline-block;
  margin-left: 0;
  left: calc(var(--c) * var(--cell-w));
  width: var(--cell-w);
  height: var(--cell-h);
  white-space: pre;
}
/* Kali's right prompt: the last failure's exit status, pinned to the row's right edge. */
.row > span.rprompt, .row > span.rprompt:last-child { position: absolute; left: auto; right: 0; margin-left: 0; white-space: pre }
.caret { background: var(--accent); color: var(--bg); animation: blink 1.06s step-end infinite }
@keyframes blink { 0%, 50% { opacity: 1 } 50.01%, 100% { opacity: 0 } }
@media (prefers-reduced-motion: reduce) { .caret { animation: none } }
/* The reader: a writeup from ops/, rendered. Real HTML for readability (tables, images, wrapping),
   dressed in the terminal: one face, the palette, hard edges, no rounded corners. */
.md { max-width: 80ch; white-space: normal; line-height: 1.6 }
.md h1, .md h2, .md h3 { color: var(--accent); font-weight: 700; font-size: 1em; margin: 1.6em 0 .4em }
.md h1 { margin-top: .6em; border-bottom: 1px solid var(--border); padding-bottom: .2em }
.md h1::before { content: "# " ; color: var(--muted) } .md h2::before { content: "## "; color: var(--muted) }
.md h3::before { content: "### "; color: var(--muted) }
.md p, .md ul, .md ol, .md table, .md figure, .md aside, .md blockquote { margin: 0 0 1em }
.md a { color: var(--accent); text-underline-offset: 3px }
.md code { color: var(--warning) }
.md strong { color: var(--text); font-weight: 700 }
.md ul { padding-left: 2ch; list-style: "- " }
.md table { border-collapse: collapse }
.md th, .md td { border: 1px solid var(--border); padding: 0 1ch; text-align: left }
.md th { color: var(--accent) }
.md img { max-width: 100%; border: 1px solid var(--border); image-rendering: auto }
.md img.px { display: block; width: calc(var(--px) * 4px); height: auto; border: 0; image-rendering: pixelated }
@media (max-width: 720px) { .md img.px { width: calc(var(--px) * 2px) } }
/* A wide window: the text keeps its readable width, and the side column holds the cover and the
   sections. It stays in view while the text scrolls. The art grows by whole numbers only. A narrow
   window has one column: the cover first, then the text, and no list of sections. */
.reader { --art: 2 }
.reader-text { max-width: 80ch }
.reader-rail > .px { width: calc(var(--px) * var(--art) * 1px); margin: 0 0 1.2em }
.md :is(h1, h2, h3) { scroll-margin-top: 1em }
.toc { display: none }
@media (max-width: 1119px) { .reader:has(.reader-rail) { display: flex; flex-direction: column } .reader-rail { order: -1 } }
@media (min-width: 721px) and (max-width: 1119px) { .reader { --art: 4 } }
@media (min-width: 1120px) {
  .reader { display: grid; justify-content: center; column-gap: 6ch; grid-template-columns: minmax(0, 80ch) }
  .reader:has(.reader-rail) { grid-template-columns: minmax(0, 80ch) calc(160px * var(--art)) }
  .reader-rail { position: sticky; top: 1em; align-self: start; max-height: calc(100vh - 6em); overflow-y: auto }
  .toc { display: block }
  .toc p { color: var(--muted); margin: 0 0 .3em }
  .toc ol { list-style: none; margin: 0; padding: 0 }
  .toc a { display: block; padding: .15em 0; color: var(--text); text-decoration: none }
  .toc a:is(:hover, :focus-visible) { color: var(--accent); text-decoration: underline }
}
@media (min-width: 1280px) { .reader { --art: 3 } }
@media (min-width: 1440px) { .reader { --art: 4 } }
/* The list of writeups: art beside its words, at whole-number scale. One column, then two; on a phone
   the art sits above the words. The whole entry is the link, and the title carries it. */
.writeups { --art: 2; max-width: 84ch; margin-inline: auto }
.writeups ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 2em 5ch }
.writeups li { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 2ch; align-items: start }
.writeups li > .px { width: calc(var(--px) * var(--art) * 1px) }
.writeups h2 { margin: 2.4em 0 1em }
.writeups h3 { margin: 0 } .writeups h3::before { content: none }
.writeups li p { margin: 0 } .writeups li .muted { margin-bottom: .4em }
.writeups h3 a { text-decoration: none }
.writeups h3 a::after { content: ""; position: absolute; inset: 0 }
.writeups li:hover h3 a, .writeups h3 a:focus-visible { text-decoration: underline }
@media (max-width: 720px) { .writeups li { grid-template-columns: minmax(0, 1fr); gap: .6em } }
@media (min-width: 1000px) { .writeups { --art: 1; max-width: 150ch } .writeups ul { grid-template-columns: repeat(2, minmax(0, 1fr)) } }
@media (min-width: 1440px) { .writeups { --art: 2 } }
.md-code { border: 1px solid var(--border); margin-inline: 0 }
.md-code figcaption { color: var(--muted); border-bottom: 1px solid var(--border); padding: 0 1ch }
.md-code pre { margin: 0; padding: .5em 1ch; overflow-x: auto; white-space: pre }
.md-code code { color: var(--text) }
.md blockquote { border-left: 2px solid var(--border); padding-left: 1.5ch; color: var(--muted) }
.callout { border-left: 2px solid var(--muted); padding: .2em 1.5ch; background: var(--surface) }
.callout-title { color: var(--muted); font-weight: 700; margin: 0 0 .3em }
.callout-danger, .callout-bug, .callout-failure { border-color: var(--error) } .callout-danger .callout-title, .callout-bug .callout-title, .callout-failure .callout-title { color: var(--error) }
.callout-warning, .callout-caution { border-color: var(--warning) } .callout-warning .callout-title, .callout-caution .callout-title { color: var(--warning) }
.callout-tip, .callout-success, .callout-note, .callout-info { border-color: var(--accent) } .callout-tip .callout-title, .callout-success .callout-title, .callout-note .callout-title, .callout-info .callout-title { color: var(--accent) }
/* /effort: the profile's rainbow on lazy and shimmer on Ultrachill, stepped like everything else. */
.eff-lv, .eff-toggle { cursor: pointer }
@keyframes eff-rainbow { 0% { color: var(--accent) } 25% { color: var(--warning) } 50% { color: var(--error) } 75% { color: var(--text) } }
@keyframes eff-shimmer { 0% { color: var(--accent) } 50% { color: var(--text) } }
@media (prefers-reduced-motion: no-preference) {
  .eff-lazy { animation: eff-rainbow 1.2s step-end infinite }
  .eff-ultra { animation: eff-shimmer .9s step-end infinite }
}

.term:focus-visible, .io:focus { outline: none }
.term[data-focus="off"] .caret { animation: none; opacity: .35 }

.term { padding-bottom: calc(var(--cell-h) * 3) }

/* The room (/ only). By default a banner above the shell: phones, tall windows, no JavaScript. The
   scene is pixel art at 320x180, scaled up without smoothing; the layer is dark until it loads. */
.room-layer { background: #1e2326; margin: 0 0 var(--cell-h) }
.room-frame { position: relative; width: 100%; max-width: calc(50vh * ${SCENE.w} / ${SCENE.h}); aspect-ratio: ${SCENE.w} / ${SCENE.h}; margin: 0 auto }
.room-scene, .room-loop { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated }
/* The loop: one sheet of ${LOOP.steps} overlay steps (only the pixels that move), stepped on one clock. Step k sits at
   k/(steps-1) of the way along, so ${LOOP.steps} steps of the keyframe land exactly on whole frames. */
.room-loop { background: url(/room/loop.png) 0 0 / ${LOOP.steps * 100}% 100% no-repeat; animation: room-loop ${LOOP.steps * LOOP.stepMs / 1000}s steps(${LOOP.steps}) infinite }
@keyframes room-loop { to { background-position: ${+((LOOP.steps / (LOOP.steps - 1)) * 100).toFixed(6)}% 0 } }
@media (prefers-reduced-motion: reduce) { .room-loop { animation: none } }
/* The wake: while the camera flies into a screen its lines go out and it steps to the page's own
   background, so the cut lands on the same colour. The main one runs backwards on exit. */
/* The cues, in place of a line of text: a steady light round each monitor (the art's glow.png, shown only
   while the room covers the window), and a monitor under the mouse or keyboard focus goes blank. */
.room-glow { position: absolute; inset: 0; background: url(/room/glow.png) 0 0 / 100% 100% no-repeat; image-rendering: pixelated; pointer-events: none; display: none }
.room-wake { position: absolute; background: 0 0 no-repeat; image-rendering: pixelated; pointer-events: none }
${(["main", "side"] as const).map((m) => {
    const w = WAKE[m], run = `room-wake ${w.frames * w.frameMs}ms steps(${w.frames}, jump-none)`;
    return `.room-wake[data-mon=${m}] { background-image: url(/room/wake-${m}.png); background-size: ${w.frames * 100}% 100% }\n`
      + `html.wake-${m} .room-wake[data-mon=${m}] { animation: ${run} forwards }\n`
      + `.room-frame:has(.room-mon[data-mon=${m}]:is(:hover, :focus-visible)) .room-wake[data-mon=${m}] { background-position: ${+((w.blank / (w.frames - 1)) * 100).toFixed(4)}% 0 }\n`
      + (m === "main" ? `html.wake-out .room-wake[data-mon=main] { animation: ${run} reverse forwards }\n` : "");
  }).join("")}html.wake-hot .room-wake[data-mon] { animation-delay: -${WAKE.main.blank * WAKE.main.frameMs}ms }
@keyframes room-wake { to { background-position: 100% 0 } }
.room-mon { position: absolute; padding: 0; border: 0; background: transparent; cursor: pointer }
/* On the banner a monitor is small (the side screen is 9 art pixels wide), so its tap target grows to
   at least 24 px round its centre. The overlay clips each button to its slanted screen instead. */
.room-mon::before { content: ""; position: absolute; left: 50%; top: 50%; width: max(100%, 24px); height: max(100%, 24px); transform: translate(-50%, -50%) }
/* Focus is a tint inside the screen: the clip-path that cuts the button to its slant would cut an outline away. */
.room-mon:focus-visible { outline: none; background: rgb(131 192 146 / .35) }
/* What to do here, for a visitor who has never seen a terminal. The room is night in both themes, so
   these colors are its own. The hint is only for the overlay: on the banner the shell is right below. */
.room-doors { margin: 0; padding: 12px 0; text-align: center; color: #9da9a0; line-height: 1.5 }
.room-doors .door { --accent: #a7c080; --bg: #1e2326; --text: #d3c6aa }
.room-hint { display: none; margin-right: 2ch }
/* A door: the one thing to press, in the reverse video of a selected line. */
a.door, button.door[type] { all: unset; display: inline-block; cursor: pointer; padding: .2em 1.5ch; background: var(--accent); color: var(--bg) }
a.door:hover, button.door[type]:hover, a.door:focus-visible, button.door[type]:focus-visible { background: var(--text); text-decoration: none }
.doors { display: flex; flex-wrap: wrap; gap: 1.5ch }
/* Wide screens: the room covers the window until the monitor is clicked; once entered this session
   it is gone, so / is the shell again. */
@media (min-width: 720px) and (min-aspect-ratio: 1/1) {
  html.room { overflow: hidden }
  html.room .room-layer { position: fixed; inset: 0; z-index: 10; display: grid; place-content: center; justify-items: center; margin: 0; overflow: hidden }
  html.room .room-frame { width: min(100vw, (100dvh - 64px) * ${SCENE.w} / ${SCENE.h}); max-width: none; transform-origin: 0 0 }
  html.room .room-hint { display: inline }
  html.zooming .room-doors { visibility: hidden }
  html.room .room-glow { display: block }
  html.room .room-mon { clip-path: var(--clip) }
  html.room .room-mon::before { content: none }
  html.entered .room-layer { display: none }
}
/* man's status line, pinned to the bottom in reverse video, the way less draws it. */
/* Each picture is one sheet of whole frames side by side; the box shows one, and the loop steps along
   them (as .room-loop does). Reduced motion keeps the first frame. */
.art { display: block; image-rendering: pixelated; object-fit: cover; object-position: 0 0 }
@media (prefers-reduced-motion: no-preference) { .art { animation: art-loop ${PAGE_LOOP.steps * PAGE_LOOP.stepMs / 1000}s steps(${PAGE_LOOP.steps}) infinite } }
@keyframes art-loop { to { object-position: ${+((PAGE_LOOP.steps / (PAGE_LOOP.steps - 1)) * 100).toFixed(6)}% 0 } }
.art-box { margin-top: calc(var(--cell-h) * 1.5) }
@media (min-width: 440px) { .art-box { width: ${76 * 5}px; height: ${53 * 5}px } }
/* The plate (/privacy, /contact, /resume): the page, framed and centred. The frame is drawn in the
   art's own pixels: four hard 3px shadows leave each corner one pixel short, the way a sprite rounds one.
   An outer tray, and in it two panels: the words on the page's colour, the picture on its stage. */
.term.plated { display: grid; align-content: center; min-height: calc(100dvh - var(--gutter) * 2) }
.plate, .cell, .note { --line: var(--border); box-shadow: 0 -3px var(--line), 0 3px var(--line), -3px 0 var(--line), 3px 0 var(--line) }
.plate {
  position: relative; display: grid; gap: 6px; padding: 6px; margin: calc(var(--cell-h) * 1) auto 0;
  width: calc(100% - 6px); max-width: 1080px; background: var(--surface);
}
.plate-title { position: absolute; left: calc(var(--cell-w) * 3); top: calc(var(--cell-h) * -.5 - 1.5px); margin: 0; padding: 0 var(--cell-w); font-size: 1em; font-weight: 700; background: var(--accent); color: var(--bg) }
.plate-words { display: grid; align-content: center; background: var(--bg); padding: calc(var(--cell-h) * 2) calc(var(--cell-w) * 2) }
.plate h2 { margin: 0 0 calc(var(--cell-h) * .5); font-size: 1em; font-weight: 700 }
.plate-words p { margin: 0; max-width: 66ch; line-height: 1.6; text-wrap: pretty }
.plate-words > p + p { margin-top: var(--cell-h) }
.cells + p { margin-top: calc(var(--cell-h) * 2) }
.plate-stage { display: grid; place-items: center; padding: calc(var(--cell-h) * 1.5) var(--cell-w) }
@media (max-width: 440px) { .art-cv { width: ${111 * 2}px; height: ${70 * 2}px } .art-camera { width: ${117 * 2}px; height: ${100 * 2}px } .art-mailbox { width: ${115 * 2}px; height: ${106 * 2}px } }
@container screen (min-width: 1000px) {
  .plate { grid-template-columns: 1fr auto }
  .plate-words { padding: calc(var(--cell-h) * 3) calc(var(--cell-w) * 4) }
  .plate-stage { padding: calc(var(--cell-h) * 2) calc(var(--cell-w) * 3) }
}
/* A section of the words, in a box that fills the panel: one above the other, or side by side where the panel is wide. */
.notes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--cell-w) * 42)), 1fr)); gap: 15px; padding: 3px }
.note { background: var(--surface); padding: calc(var(--cell-h) * 1.25) calc(var(--cell-w) * 2) }
.note p { max-width: none }
/* /resume: its sections under the opening, across the whole plate. Long lines go in two columns where there is room for both. */
.plate-more { grid-column: 1 / -1; background: var(--bg); padding: calc(var(--cell-h) * 1.5) calc(var(--cell-w) * 2) }
.plate-more { gap: calc(var(--cell-h) * 1.5) 15px }
/* A section's name sits in its frame, as the page's own does, so it is not one more green line above a green job title. */
.plate-more .note { position: relative; padding-block: calc(var(--cell-h) * 1.5) var(--cell-h) }
.plate-more h2 { position: absolute; left: var(--cell-w); top: calc(var(--cell-h) * -.5 - 1.5px); margin: 0; padding: 0 var(--cell-w); background: var(--bg) }
.wide { grid-column: 1 / -1 }
.wide .entries { columns: calc(var(--cell-w) * 46) 2; column-gap: calc(var(--cell-w) * 4) }
.entry { break-inside: avoid }
.entry .row { line-height: 1.45 }
.entry.head { column-span: all }
.entry ~ .entry.head { margin-top: var(--cell-h) }
.wide .entry:not(:last-child) { padding-bottom: var(--cell-h) }
.wide .entry:not(:last-child):is(.head, :not(:has(.row + .row))) { padding-bottom: calc(var(--cell-h) * .4) }
@container screen (max-width: 520px) { .plate-more { padding: calc(var(--cell-h) * 1) 6px 6px } .plate-more .note { padding-inline: calc(var(--cell-w) * 1.5) } }
/* A way to reach the owner: the whole box is the link, whatever is inside it. */
.cells { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--cell-w) * 31)), 1fr)); gap: 15px; padding: 3px }
.cell { position: relative; background: var(--surface); padding: calc(var(--cell-h) * .75) calc(var(--cell-w) * 1.5) }
.cell .row { position: static }
.cell :is(a, button) { text-decoration: none }
.cell :is(a, button)::after { content: ""; position: absolute; inset: 0 }
.cell:hover, .cell:focus-within { --line: var(--accent) }
.cell :is(a, button):focus-visible { outline: none }
.pagebar {
  position: fixed; inset: auto 0 0; padding: calc(var(--cell-h) * .5) var(--gutter);
  background: var(--bg); border-top: 3px solid var(--border);
}
@media (max-width: 720px), (hover: none) { .keys { display: none } }
html:has(.pagebar) { scroll-padding-bottom: 4em }
.pagebar .pager { background: var(--text); color: var(--bg); text-decoration: none; white-space: pre }
.pagebar .pager:hover, .pagebar .pager:focus-visible { background: var(--accent); outline: none }

/* napping, shaped like an agent CLI. Boxes are drawn the way a terminal UI draws them, one cell of
   padding inside a rounded hairline, and every box shares the same small radius. */
.agent .welcome, .agent .box {
  border: 1px solid var(--border); border-radius: 6px;
  padding: calc(var(--cell-h) * .5) var(--cell-w);
}
.agent .welcome { border-color: var(--accent); margin-bottom: var(--cell-h) }
/* The input band: pinned to the window's bottom, the conversation scrolling above it. The client
   keeps the term's bottom padding equal to the band's height, which grows with the menu. */
#band {
  position: fixed; left: var(--gutter); right: var(--gutter); bottom: 0;
  background: var(--bg); padding-block: calc(var(--cell-h) * .5);
}
.agent .box { padding-block: calc(var(--cell-h) * .25) }
.term.agent { padding-bottom: calc(var(--cell-h) * 5) }
/* Your own turn, set apart on a faint strip, the way an agent CLI shades the user's message. */
.agent .row.you { background: var(--surface) }
/* /effort opens in the input's place as an agent CLI's picker does: no box, one lit rule across the
   full width, the title at the left, the fixed-width scale centred, the key hints at the bottom left. */
#effort { border-top: 1px solid var(--accent); padding-top: calc(var(--cell-h) * .75) }
#effort .eff-scale { margin: var(--cell-h) auto; max-width: 100% }
#effort .eff-help { margin-top: var(--cell-h) }
/* A project's talk: prose under the agent's bullet, the way an agent CLI answers. On the cell grid
   vertically (line height = one row, gaps = one row); bold lead-ins in the accent; diagrams bare. */
.talk { margin-left: calc(var(--cell-w) * 2); max-width: 100ch; white-space: normal; line-height: var(--cell-h) }
.talk p, .talk ol, .talk ul, .talk pre, .talk blockquote { margin: 0 0 var(--cell-h) }
.talk strong { color: var(--accent); font-weight: 700 }
.talk ol { padding-left: 3ch; list-style: decimal }
.talk ol li::marker { color: var(--muted) }
.talk .md-code { border: none; margin: 0 0 var(--cell-h) }
.talk .md-code figcaption { display: none }
.talk .md-code pre { padding: 0 }
.talk pre { white-space: pre; overflow-x: auto; color: var(--text); margin-block: 0 var(--cell-h) }
.talk blockquote { border-left: 2px solid var(--accent); padding-left: 1.5ch; color: var(--text) }
.talk blockquote p { margin: 0 }
.talk > p:last-child:not(:first-child) { color: var(--muted) }
.working { color: var(--muted) }
#menu { padding-block: calc(var(--cell-h) * .25) }
#menu .item { cursor: pointer }
#menu .item.sel { background: var(--surface) }
.agent .status { margin-top: calc(var(--cell-h) * .25) }
@container screen (max-width: 520px) { .agent .status .wide { display: none } }

/* The agent's startup: the Mascot with the startup block beside her, the way an agent CLI prints
   its mark and its version side by side. Below roughly ${MASCOT_COLS + 30} columns there is no room for
   both, and the block drops underneath instead of crushing either. A flex wrap, not a breakpoint,
   because the answer depends on the content's width and not on the device. */
.agent-head { display: flex; flex-wrap: wrap; align-items: center; column-gap: calc(var(--cell-w) * 3); row-gap: var(--cell-h) }
.agent-head .startup { flex: 1 1 calc(var(--cell-w) * 30); min-width: 0 }

${mascotCss()}

a { color: var(--accent) }
/* A help entry with no page of its own is a button that looks like the text around it. */
button[data-cmd], button[data-mail-user] { all: unset; cursor: pointer }
a[data-cmd] { text-decoration: none }
[data-cmd]:hover, [data-cmd]:focus-visible, [data-mail-user]:hover, [data-mail-user]:focus-visible { text-decoration: underline; text-underline-offset: 3px }
.max { max-width: ${maxContentPx(COLS_WIDE).toFixed(0)}px }

/* On paper: black on white whatever the theme, nothing that needs a screen, and no paragraph cut in
   two. Rows are flat, so a paragraph is a run of rows with no empty row between them. */
.print-head { display: none }
@media print {
  @page { margin: 12mm 14mm }
  html:root:root { --bg: #fff; --surface: #fff; --border: #8a8f8c; --text: #1c2124; --muted: #4c5659; --accent: #23613a; --warning: #6b4d00; --error: #a32623; --info: #1f5673; --f-bg: #fff; --bands: ${bandedFill("light")}; color-scheme: light }
  html.room { overflow: visible }
  .screen { padding: 0; min-height: 0 }
  .term, .term.agent { --fs: 8.5pt; padding-bottom: 0 }
  .term.plated { display: block; min-height: 0 }
  .plate, .cell, .note { box-shadow: none }
  .plate-words > .accent-bold { display: none }
  .notes { display: block; padding: 0 }
  .plate-more .note { padding: 0; break-inside: auto }
  .plate-more h2 { position: static; padding: 0; margin: var(--cell-h) 0 calc(var(--cell-h) * .3); break-after: avoid }
  .plate-more .note:not(:last-child) { margin: 0 }
  .wide .entries { columns: auto }
  .entry ~ .entry.head { margin-top: 0 }
  .entry .row { line-height: inherit }
  .wide .entry:not(:last-child):is(.head, :not(:has(.row + .row))) { padding-bottom: 0 }
  .plate p { max-width: none; line-height: inherit }
  .note { padding: 0; margin-bottom: var(--cell-h); background: none }
  .plate, .plate-words, .plate-more { display: block; padding: 0; margin: 0 }
  .plate-title { position: static; padding: 0; margin-bottom: var(--cell-h); background: none; color: var(--accent) }
  .pagebar, .art, .plate-stage, .room-layer, #band, .io, .toc, .doors { display: none !important }
  .print-head { display: block; margin: 0 0 var(--cell-h); font-weight: 700 }
  .row { break-inside: avoid }
  .row:not(:empty) + .row:not(:empty) { break-before: avoid }
  .md h1, .md h2, .md h3 { break-after: avoid }
  .md img, .md tr, .md blockquote, .callout { break-inside: avoid }
  .md-code pre { white-space: pre-wrap; overflow-wrap: anywhere }
}
`.trim();
}
