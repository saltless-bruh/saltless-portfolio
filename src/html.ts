import { layoutDoc } from "./reader.ts";
import type { OpsDoc } from "./ops.ts";
import type { Content } from "./content.ts";
import { css } from "./css.ts";
import { renderRowsHtml } from "./rows.ts";
import { motdRows } from "./motd.ts";
import { promptRows, INPUT_COL } from "./shell.ts";
import { resumeRows, privacyRows, contactRows, nappingCfg } from "./screens.ts";
import type { Node } from "./client/fs.ts";
import { run, type Cfg } from "./client/commands.ts";
import { bootSchedule, bootCss, BOOT_GATE } from "./boot.ts";
import { startupRows, exchangeRows, nappingRows, AGENT_INPUT_COL, statusRight } from "./napping.ts";
import { mascotSvg } from "./mascot.ts";
import { PROMPT as AGENT_PROMPT } from "./napping.ts";
import type { Row } from "./rows.ts";
import { CARD, SCREENS, SCENE, NARROW, WAKE, screenBox } from "./room.ts";

/**
 * Every page, before first paint: a session that entered through the room (which is night) stays
 * dark on every page it visits. A direct visit sets nothing and keeps following the system theme.
 */
export const THEME_GATE = `<script>try{if(sessionStorage.getItem("lazie:dark"))document.documentElement.dataset.theme="dark"}catch(e){}</script>`;

/**
 * Runs before first paint, before BOOT_GATE. On a wide screen it puts the room up for a tab that has
 * not entered yet (`room`), or marks a tab that has (`entered`), so the layer is hidden and `/` is
 * the shell again. Narrow screens and no-JavaScript visitors get the banner and the shell together.
 * If the page's script never brings the room to life (`room-live`) within 4 s (blocked, failed,
 * broken), the room comes down by itself: nobody is ever locked out of the shell behind it.
 */
export const ROOM_GATE = `<script>try{var d=document.documentElement;if(!matchMedia("${NARROW}").matches){d.classList.add(sessionStorage.getItem("lazie:entered")?"entered":"room");setTimeout(function(){if(!d.classList.contains("room-live"))d.classList.remove("room")},4000)}}catch(e){}</script>`;

const pct = (v: number, of: number): string => `calc(${v}/${of}*100%)`;

/** The room: the still scene, the loop layered on it, the light round the monitors, each screen's wake, the two screens as buttons cut to their slant, and the hint. */
function roomHtml(c: Content): string {
  const mon = (which: "main" | "side", label: string) => {
    const s = SCREENS[which], m = screenBox(s);
    const at = ([x, y]: [number, number]) => `${+(((x - m.x) / m.w) * 100).toFixed(4)}% ${+(((y - m.y) / m.h) * 100).toFixed(4)}%`;
    return `<button class="room-mon" data-mon="${which}" aria-label="${esc(label)}" style="left:${pct(m.x, SCENE.w)};top:${pct(m.y, SCENE.h)};width:${pct(m.w, SCENE.w)};height:${pct(m.h, SCENE.h)};--clip:polygon(${[s.tl, s.tr, s.br, s.bl].map(at).join(", ")})"></button>`;
  };
  const wake = (which: "main" | "side") => {
    const w = WAKE[which];
    return `<div class="room-wake" data-mon="${which}" aria-hidden="true" style="left:${pct(w.x, SCENE.w)};top:${pct(w.y, SCENE.h)};width:${pct(w.w, SCENE.w)};height:${pct(w.h, SCENE.h)}"></div>`;
  };
  return `  <div id="room" class="room-layer">
    <div class="room-frame">
      <img class="room-scene" src="/room/scene.png" width="${SCENE.w}" height="${SCENE.h}" fetchpriority="high" alt="${esc(c.room.alt)}">
      <div class="room-loop" aria-hidden="true"></div>
      <div class="room-glow" aria-hidden="true"></div>
      ${wake("main")}
      ${wake("side")}
      ${mon("main", c.room.wake)}
      ${mon("side", c.room.napping)}
    </div>
    <p class="room-doors"><span class="room-hint">${esc(c.room.hint)}</span> <a class="door" href="/resume/">open resume</a></p>
  </div>
`;
}

const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** What a page says of itself to a search engine or a link preview. No `path`: it has no one address (404). */
type About = { text: string; path?: string; card?: Card };
/** The picture of a shared link where it is not the site's own: a writeup or lab shows its cover. */
export type Card = { file: string; alt: string };

/** Every address is absolute: whatever fetches a preview has no page to resolve a relative one against. */
function shareTags(c: Content, title: string, about: About): string {
  const og = (key: string, value: string | number) => `<meta property="og:${key}" content="${esc(String(value))}">\n`;
  const url = about.path === undefined ? undefined : `${c.site}${about.path}`;
  return `<meta name="description" content="${esc(about.text)}">
${url ? `<link rel="canonical" href="${esc(url)}">\n${og("url", url)}` : ""}${og("type", "website")}${og("site_name", c.handle)}${og("title", title)}${og("description", about.text)}${og("image", `${c.site}/${about.card?.file ?? CARD.file}`)}${og("image:width", CARD.w)}${og("image:height", CARD.h)}${og("image:alt", about.card?.alt ?? c.share.cardAlt)}<meta name="twitter:card" content="summary_large_image">`;
}

/**
 * The Shell as a real document (ADR 0001 here): the content is in the first response, and the
 * client script attaches behaviour to this same DOM afterwards. That is what makes 400ms possible,
 * and it is also the plain linear presentation a full-screen terminal interface owes a screen
 * reader, so there is no second accessible version to build or to let rot.
 */
function doc(c: Content, font: string, title: string, about: About, bodyHtml: string, cfg: string, head = ""): string {
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${THEME_GATE}
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
${head}<title>${esc(title)}</title>
${shareTags(c, title, about)}
<style>${css(font)}</style>
<body>
<div class="screen">
${bodyHtml}
</div>
<script type="application/json" id="cfg">${cfg.replace(/</g, "\\u003c")}</script>
<script type="module" src="/app.js"></script>
</body>
</html>
`;
}

/** The ops/ tree, read once per build: the shell walks it in the browser. */

const config = (c: Content, active: string | null, fs?: Node, bootEnd = 0): string =>
  JSON.stringify({
    screens: c.screens, notFound: c.notFound, sudo: c.sudo,
    hint: c.hint, back: c.back, inputCol: INPUT_COL, active,
    ...(active === null ? { bootEnd, fs, emptyNote: c.emptyDir, home: `~/${c.login}`, filesHelp: c.filesHelp } : {}),
    napping: active === "napping" ? { ...nappingCfg(c), inputCol: AGENT_INPUT_COL } : undefined,
  });

/** The agent screen. Its boot exchange is already in the document; the timeline only reveals it. */
export function nappingHtml(c: Content, font: string): string {
  const cfg = nappingCfg(c);
  const right = statusRight(cfg);
  const body = `  <main class="term agent" id="term" data-focus="off">
    <div id="head" class="welcome">
      <div class="agent-head">
        ${mascotSvg()}
        <div class="startup">
${renderRowsHtml(startupRows(cfg))}
        </div>
      </div>
      <div class="row"></div>
      <div class="row tips"><span class="muted" style="--c:0">${esc(cfg.tips)}</span></div>
    </div>
    <div id="log" aria-live="polite">
${renderRowsHtml(exchangeRows(cfg, cfg.boot, "boot"))}
      <div class="row"></div>
    </div>
    <div id="band">
      <div id="prompt" class="box">
        <div class="row cmdline"><span class="accent" style="--c:0">${esc(AGENT_PROMPT)}</span><span class="muted ph" style="--c:${AGENT_INPUT_COL + 1}">${esc(cfg.placeholder)}</span></div>
      </div>
      <div id="menu" role="listbox" aria-label="commands" hidden></div>
      <div class="row status"><span class="muted" id="status-left" style="--c:0">${esc(cfg.shortcutsHint)}</span><span class="muted rprompt">${esc(right.text)}<span class="wide">${esc(right.wide)}</span></span></div>
    </div>
  </main>
  <label class="io" for="io">command</label>
  <input class="io" id="io" autocomplete="off" autocapitalize="off" autocorrect="off"
         spellcheck="false" enterkeyhint="go">`;
  return doc(c, font, `napping \u00b7 ${c.handle}`, { text: c.share.napping, path: "/napping/" }, body, config(c, "napping"));
}

/** The way home, said the same on every page: a phone has no q key, and not every visitor knows man. */
export const HOME = "← home";
const pagebar = (says: string, up?: { href: string; text: string }): string =>
  `    <nav class="pagebar"><a class="pager" href="/">${HOME}</a>${up ? ` <a class="pager" href="${up.href}">${esc(up.text)}</a>` : ""} <span class="muted">${says ? `${esc(says)} ` : ""}<span class="keys">(press q to quit)</span></span></nav>`;

/** A focused screen: content, then the window bar, then the way back out. */
export type StaticScreen = "resume" | "privacy" | "contact";
const COMPOSE: Record<StaticScreen, (c: Content) => Row[]> = {
  resume: resumeRows, privacy: privacyRows, contact: contactRows,
};

/**
 * The room's art on a text page: decoration, so no alt text. The attributes carry the 3x size (the
 * layout never jumps); the CSS may pick another whole-number scale.
 */
const ART = { box: [76, 53], cv: [111, 70], camera: [117, 100], mailbox: [115, 106] } as const;
const art = (name: keyof typeof ART): string =>
  `    <img class="art art-${name}" src="/room/${name}.png" width="${ART[name][0] * 3}" height="${ART[name][1] * 3}" alt="">`;

/** Each text page's own picture. The camera is unplugged because nothing is recorded; the mailbox is full because replies are slow. */
const SCREEN_ART: Record<StaticScreen, keyof typeof ART> = { resume: "cv", privacy: "camera", contact: "mailbox" };

/** On paper only: whose resume this is and where to answer it, which on screen the site itself says. */
const printHead = (c: Content): string =>
  `    <p class="print-head">${esc(`${c.handle} · ${c.intro.title}`)}<br>${esc(`${c.site}/contact`)}</p>`;

/**
 * The words of a plate, from the same rows the build checks. A row of two runs (a label and its link) is
 * a box, and so is a heading with its paragraph; the lines of a paragraph are joined, so a narrow window wraps it in its own places.
 */
function plateWords(rows: Row[]): string {
  const out: string[] = [];
  let para: Row["runs"] = [], cells: string[] = [], heading = "", notes: string[] = [];
  const flush = () => {
    if (para.length) {
      const p = `<p${para[0]!.style && para[0]!.style !== "text" ? ` class="${para[0]!.style}"` : ""}>${esc(para.map((r) => r.text).join(" "))}</p>`;
      if (heading) notes.push(`<section class="note">\n<h2 class="accent">${esc(heading)}</h2>\n${p}\n</section>`);
      else out.push(p);
      heading = "";
    }
    if (cells.length) out.push(`<div class="cells">\n${cells.join("\n")}\n</div>`);
    para = []; cells = [];
  };
  for (const { runs } of rows) {
    if (runs.length === 2) cells.push(`<div class="cell">${renderRowsHtml(runs.map((r) => ({ runs: [{ ...r, col: 0 }] })))}\n</div>`);
    else if (runs[0]?.style === "accent") { flush(); heading = runs[0].text; }
    else if (runs[0]) para.push(runs[0]);
    else flush();
  }
  flush();
  if (notes.length) out.push(`<div class="notes">\n${notes.join("\n")}\n</div>`);
  return out.join("\n");
}

/** The sections whose lines are long: they take the panel's whole width and set their entries in two columns. */
const WIDE = ["experience", "security testing", "projects", "honors"];

/**
 * The résumé's sections, from the same rows the build checks: a box each, and in it one entry per job or
 * project, which a column never splits. The indents that drew the outline are dropped, since the boxes draw it now.
 */
function resumeBoxes(rows: Row[]): string {
  const boxes: { heading: string; entries: Row[][] }[] = [];
  for (const { runs } of rows) {
    const [first] = runs, box = boxes.at(-1);
    if (first?.style === "accent" && first.col === 0) { boxes.push({ heading: first.text, entries: [[]] }); continue; }
    if (!box) continue;
    const bullet = first?.text === "-";
    // A blank line ends an entry. An honor is one line, and so is each thing done in a test, under the test's name.
    if (!first || box.heading === "honors" || (box.heading === "security testing" && (bullet || first.href))) box.entries.push([]);
    if (!first) continue;
    const dent = runs.length === 1 || bullet ? 4 : 2;
    box.entries.at(-1)!.push({ runs: runs.map((r) => ({ ...r, col: Math.max(0, r.col - dent) })) });
  }
  return boxes.map(({ heading, entries }) => `<section class="note${WIDE.includes(heading) ? " wide" : ""}">
<h2 class="accent">${esc(heading)}</h2>
<div class="entries">
${entries.filter((e) => e.length).map((e) => `<div class="entry${heading === "security testing" && e[0]!.runs[0]!.href ? " head" : ""}">\n${renderRowsHtml(e)}\n</div>`).join("\n")}
</div>
</section>`).join("\n");
}

/** A page of a few lines, framed so it does not float in an empty window: the words, and the picture on its stage. */
const plate = (cmd: StaticScreen, words: string, more = ""): string =>
  `    <section class="plate">
<h1 class="plate-title">${cmd}</h1>
<div class="plate-words">
${words}
</div>
<div class="plate-stage">${art(SCREEN_ART[cmd]).trim()}</div>${more && `\n<div class="plate-more notes">\n${more}\n</div>`}
    </section>`;

/** What a recruiter does next. The printer's own dialog saves the PDF, from the paper layout, so no second file can go stale. */
const doors = (c: Content): string => `<p class="doors"><button type="button" class="door" data-mail-user="${esc(c.contact.email.user)}" data-mail-domain="${esc(c.contact.email.domain)}">email me</button> <button type="button" class="door" data-print>save as pdf</button></p>`;

export function screenHtml(c: Content, font: string, cmd: StaticScreen): string {
  const rows: Row[] = COMPOSE[cmd](c);
  // These pages are the ones a CV links to, so a visitor may never have seen the shell's `help`.
  // The way back is a link home beside man's own status line, what `man resume` would print.
  const end = cmd === "resume" ? rows.findIndex((r) => r.runs[0]?.style === "accent") : rows.length;
  const joke = rows.findIndex((r) => r.runs[0]?.text === c.resume.aside[0]);
  const body = `  <main class="term plated" id="term">
${cmd === "resume"
    ? `${printHead(c)}\n${plate(cmd, [plateWords(rows.slice(2, joke)), doors(c), plateWords(rows.slice(joke, end))].join("\n"), resumeBoxes(rows.slice(end)))}`
    : plate(cmd, plateWords(rows.slice(2)))}
${pagebar(`Manual page ${cmd}(1)`)}
  </main>`;
  return doc(c, font, `${cmd} \u00b7 ${c.handle}`, { text: c.share[cmd], path: `/${cmd}/` }, body, config(c, cmd));
}

/** The folders under `ops/` with a page that lists everything in them. */
export const LISTS = ["writeups", "labs"] as const;
export type OpsList = (typeof LISTS)[number];

/**
 * A document from `ops/`, rendered: the page `cat file.md` opens. A focused screen, so `q` or Esc
 * goes back to the shell, and its own address, so a writeup can be linked straight from a CV.
 */
export function readerHtml(c: Content, font: string, title: string, bodyHtml: string, path: string, about: { text: string; href: string; card?: Card }): string {
  const { body: text, rail } = layoutDoc(bodyHtml, about.href);
  const list = LISTS.find((l) => about.href.startsWith(`/ops/${l}/`));
  const body = `  <main class="term reader" id="term">
    <div class="reader-text">
    <div class="row"><span class="muted" style="--c:0">${esc(`cat ${path}`)}</span></div>
    <article class="md">
${text}
    </article>
    </div>${rail ? `\n    <aside class="reader-rail md">${rail}</aside>` : ""}
${pagebar("", list ? { href: `/ops/${list}/`, text: `all ${list}` } : undefined)}
  </main>`;
  return doc(c, font, `${title} \u00b7 ${c.handle}`, { text: about.text || `${title}: a file from ${c.handle}'s ops folder.`, path: `${about.href}/`, card: about.card }, body, config(c, "reader"));
}

/** A description cut for length ends in "…"; here there is room to stop at the last full sentence instead. */
const wholeSentences = (about: string): string => about.replace(/^(.*[.!?])(\s.*)?…$/, "$1");

/**
 * Every writeup (or lab) on one page, so one link can stand for all of them: what `ls ops/writeups`
 * prints, with each file's art and first words. Grouped by event, newest first; an event's heading is an
 * address the resume links to. The tag line is `writeup` · category · date · event, then anything else.
 */
export function listHtml(c: Content, font: string, list: OpsList, docs: OpsDoc[], px: Record<string, [number, number]>): string {
  const other = LISTS.find((l) => l !== list)!;
  const events = new Map<string, OpsDoc[]>();
  for (const d of docs) {
    const [, category, date, event] = d.tags;
    if (!category || !date || !event) throw new Error(`ops/${d.path.join("/")} needs a tag line: \`${list.slice(0, -1)}\` · \`category\` · \`date\` · \`event\``);
    events.set(event, [...(events.get(event) ?? []), d]);
  }
  const newest = (ds: OpsDoc[]) => ds.map((d) => d.tags[2]!).sort().at(-1)!;
  const groups = [...events].sort(([, a], [, b]) => newest(b).localeCompare(newest(a)) || b.length - a.length);
  const entry = (d: OpsDoc): string => {
    const src = `${d.href}.px.png`, size = px[src];
    // The picture says nothing the title beside it does not, so it has no alt text of its own.
    const img = size ? `<img class="px" src="${esc(src)}" style="--px:${size[0]}" width="${size[0]}" height="${size[1]}" loading="lazy" alt="">` : "";
    return `<li>${img}<div><h3><a href="${esc(d.href)}/">${esc(d.title)}</a></h3>
<p class="muted">${esc([d.tags[1], ...d.tags.slice(4)].join(", "))}</p>
<p>${esc(wholeSentences(d.about))}</p></div></li>`;
  };
  const body = `  <main class="term writeups md" id="term">
    <div class="row"><span class="muted" style="--c:0">ls ops/${list}</span></div>
    <h1>${list[0]!.toUpperCase()}${list.slice(1)}</h1>
${groups.map(([event, ds]) => {
    const id = event.replace(/[^a-z0-9]+/gi, "-");
    return `<section aria-labelledby="${esc(id)}">\n<h2 id="${esc(id)}">${esc(event)}</h2>\n<ul>\n${ds.map(entry).join("\n")}\n</ul>\n</section>`;
  }).join("\n")}
${pagebar("", { href: `/ops/${other}/`, text: other })}
  </main>`;
  return doc(c, font, `${list} \u00b7 ${c.handle}`, { text: c.share[list], path: `/ops/${list}/` }, body, config(c, "reader"));
}

/**
 * What Cloudflare serves for an address nothing lives at (`not_found_handling: "404-page"`). One
 * page answers every depth, so it names no path and loads its script absolutely; a focused screen,
 * so `q` or Esc is the way home.
 */
export function notFoundHtml(c: Content, font: string): string {
  const body = `  <main class="term" id="term">
${renderRowsHtml([
    { runs: [{ col: 0, text: "zsh: no such file or directory", style: "error" }] },
    { runs: [] },
    { runs: [{ col: 0, text: "q / Esc · back to the shell", style: "muted", href: "/" }] },
  ])}
${art("box")}
  </main>`;
  return doc(c, font, `404 · ${c.handle}`, { text: c.share.notFound }, body, config(c, "404"));
}

/**
 * The shell page, with its boot already written in: the MOTD under the wordmark, then `help` typed
 * and answered, then the live prompt. Each revealed piece carries a class the boot schedule times;
 * the wordmark carries none, so it is on screen at first paint.
 */
export function shellHtml(c: Content, fontWoff2Base64: string, fs: Node): string {
  const typed = "help";
  const cfg: Cfg = {
    screens: c.screens, notFound: c.notFound, sudo: c.sudo, hint: c.hint, back: c.back, inputCol: INPUT_COL,
    fs, emptyNote: c.emptyDir, home: `~/${c.login}`, filesHelp: c.filesHelp,
  };
  const answer = run(typed, cfg);
  const helpRows = answer.kind === "rows" ? answer.rows : [];

  const motdAll = motdRows(c);
  const mast = motdAll.map((r) => r.cls === "bn").lastIndexOf(true);
  let m = 0;
  const motdTagged = motdAll.map((r, i) => (i <= mast || r.runs.length === 0 ? r : { ...r, cls: [r.cls, "b", `bm-${m++}`].filter(Boolean).join(" ") }));
  const [head, cmdline] = promptRows(c);
  const echo: Row[] = [
    { cls: "b be", runs: head!.runs.map((r) => ({ ...r, cls: undefined })) },
    { runs: [
      { ...cmdline!.runs[0]!, cls: "b be" },
      ...[...typed].map((ch, i) => ({ col: INPUT_COL + i, text: ch, style: "accent" as const, cls: `b bt-${i}` })),
    ] },
    ...helpRows.map((r, i) => ({ ...r, cls: [r.cls, "b", `bh-${i}`].filter(Boolean).join(" ") })),
    { runs: [] },
  ];
  const s = bootSchedule({ motd: m, typed: [...typed].length, help: helpRows.length });

  const motd = renderRowsHtml(motdTagged);
  const prompt = renderRowsHtml(promptRows(c));
  const body = `${roomHtml(c)}  <main class="term" id="term" data-focus="off">
    <div id="motd" role="group" aria-label="login message">
${motd}
    </div>
    <div class="row"></div>
    <div id="log" aria-live="polite" aria-atomic="false">
${renderRowsHtml(echo)}
    </div>
    <div id="prompt" class="b bp">
${prompt}
    </div>
    <div class="row"></div>
    <div class="row hint b bk" id="hint"><span class="muted" style="--c:0">${esc(c.hint)}</span></div>
  </main>
  <label class="io" for="io">command</label>
  <input class="io" id="io" autocomplete="off" autocapitalize="off" autocorrect="off"
         spellcheck="false" enterkeyhint="go" aria-describedby="hint">`;
  return doc(c, fontWoff2Base64, `${c.handle} \u00b7 ${c.intro.title}`, { text: c.intro.line, path: "/" }, body, config(c, null, fs, s.prompt), `${ROOM_GATE}\n${BOOT_GATE}\n<style>${bootCss(s)}</style>\n`);
}


