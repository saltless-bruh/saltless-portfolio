import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { loadContent, validateContent } from "../src/content.ts";
import { resumeRows, contactRows } from "../src/screens.ts";
import { motdRows } from "../src/motd.ts";
import { renderRowsHtml, esc } from "../src/rows.ts";
import { shellHtml, screenHtml, notFoundHtml } from "../src/html.ts";
import { css } from "../src/css.ts";
import { ROOM_ASSETS, LOOP, PAGE_LOOP } from "../src/room.ts";

const c = loadContent();
const text = (rows: { runs: { text: string }[] }[]) => rows.map((r) => r.runs.map((x) => x.text).join("")).join("\n");

test("the one line sits right under the mark, so the first look says who this is", () => {
  const rows = motdRows(c);
  const lastMark = rows.findLastIndex((r) => r.cls === "bn");
  assert.equal(rows[lastMark + 1]!.runs[0]!.text, c.intro.line);
});

test("the résumé reads as one: about, experience, security testing, projects, honors, certs, stack, education, links", () => {
  const heads = resumeRows(c).filter((r) => r.runs.length === 1 && r.runs[0]!.style === "accent" && r.runs[0]!.col === 0).map((r) => r.runs[0]!.text);
  assert.deepEqual(heads, ["experience", "security testing", "projects", "honors", "certs", "stack", "education", "links"]);
  const all = text(resumeRows(c));
  for (const e of c.resume.experience) assert.ok(all.includes(e.role) && all.includes(e.org) && all.includes(e.dates), e.role);
});

test("every project name links to its repository", () => {
  const html = renderRowsHtml(resumeRows(c));
  for (const lane of c.resume.lanes) for (const r of lane.repos) {
    assert.ok(html.includes(`<a href="${r.href ?? `https://github.com/saltless-bruh/${r.name}`}">${r.name}</a>`), r.name);
  }
});

test("an honor may link, and the paper's points at its project", () => {
  const paper = c.resume.honors.find((h) => h.text.includes("iciit"));
  assert.ok(paper?.href?.startsWith("https://github.com/"), "the paper line has no link");
});

test("contact: real links, and the email never appears whole in the page", () => {
  const rows = contactRows(c);
  const html = renderRowsHtml(rows);
  for (const l of c.contact.links) assert.ok(html.includes(`<a href="${l.href}">`), l.label);
  assert.ok(!html.includes("@"), "a scraper's regex finds an @");
  assert.match(html, /<button type="button" data-mail-user="[^"]+" data-mail-domain="[^"]+">/);
});

test("the email is validated as two halves, with no @ allowed in either", () => {
  const raw = JSON.parse(readFileSync(new URL("../content.json", import.meta.url), "utf8"));
  raw.contact.email.user = "a@b";
  assert.throws(() => validateContent(raw), /contact.email/);
});

test("the home page's tab and preview say what the person does", () => {
  // Generated in memory: a build() here would empty dist/ under the other test files running in parallel.
  const html = shellHtml(c, "", { dir: true, kids: {} });
  assert.ok(html.includes(`<title>${esc(`${c.handle} · ${c.intro.title}`)}</title>`), "title");
  assert.ok(html.includes(`<meta name="description" content="${esc(c.intro.line)}">`), "description");
  const contact = screenHtml(c, "", "contact");
  assert.ok(!/[\w.]+@[\w.]+\.\w+/.test(contact.replace(/<script[\s\S]*?<\/script>/g, "")), "an address is readable in the contact page");
});

test("the résumé is a portfolio too: every job, test and project says what it is and then how", () => {
  const all = text(resumeRows(c));
  for (const e of c.resume.experience) { assert.ok(all.includes(e.about), e.role); assert.ok(e.did.length >= 4, e.role); }
  for (const lane of c.resume.lanes) for (const r of lane.repos) {
    assert.ok(r.did.length >= 2, `${r.name} has no depth`);
    for (const d of r.did) assert.ok(all.includes(d), d);
  }
});

test("security testing links to pages on this site, and to nothing of the lab's", () => {
  const html = renderRowsHtml(resumeRows(c));
  for (const t of c.resume.testing) {
    assert.match(t.href, /^\/ops\/(reports\/|labs\/$)/);
    assert.ok(existsSync(new URL(t.href.endsWith("/") ? `..${t.href}` : `..${t.href}.md`, import.meta.url)), `${t.href} has nothing behind it`);
    assert.ok(html.includes(`<a href="${t.href}">`));
    assert.doesNotMatch(JSON.stringify(t), /https?:|github/);
  }
});

test("404, the résumé, privacy and contact carry the room's art, decorative and at whole-number scales", () => {
  const s = css("");
  for (const [page, name] of [[notFoundHtml(c, ""), "box"], [screenHtml(c, "", "resume"), "cv"],
    [screenHtml(c, "", "privacy"), "camera"], [screenHtml(c, "", "contact"), "mailbox"]] as const) {
    assert.ok(ROOM_ASSETS.includes(`${name}.png`), name);
    const png = readFileSync(new URL(`../art/room/${name}.png`, import.meta.url));
    const [w, h] = [png.readUInt32BE(16) / PAGE_LOOP.steps, png.readUInt32BE(20)];
    assert.ok(Number.isInteger(w), `${name}: a sheet of whole frames`);
    assert.ok(page.includes(`<img class="art art-${name}" src="/room/${name}.png" width="${w * 3}" height="${h * 3}" alt="">`), name);
  }
  for (const name of ["cv", "camera", "mailbox"]) {
    const w = readFileSync(new URL(`../art/room/${name}.png`, import.meta.url)).readUInt32BE(16) / PAGE_LOOP.steps;
    assert.ok(s.includes(`.art-${name} { width: ${w * 2}px`), `${name} on a phone: exactly twice its own size`);
  }
  assert.match(s, /\.art \{[^}]*image-rendering: pixelated/);
});

test("the résumé is the same plate, and every section after the opening is a box of its own", () => {
  const html = screenHtml(c, "", "resume");
  assert.equal(html.match(/<h1 /g)?.length, 1);
  assert.ok(html.includes('<h1 class="plate-title">resume</h1>'));
  assert.ok(html.includes('<div class="plate-stage"><img class="art art-cv"'));
  const opening = html.slice(html.indexOf('<div class="plate-words">'), html.indexOf('<div class="plate-stage">'));
  assert.equal(opening.match(/<p>/g)?.length, 2, "who, then why: two paragraphs");
  const heads = [...html.matchAll(/<section class="note( wide)?">\n<h2 class="accent">([^<]+)<\/h2>/g)].map((m) => [m[2], !!m[1]]);
  assert.deepEqual(heads, [["experience", true], ["security testing", true], ["projects", true], ["honors", true],
    ["certs", false], ["stack", false], ["education", false], ["links", false]]);
});

test("the way back has a strip of its own, so the page scrolls under it and never through its words", () => {
  for (const cmd of ["resume", "privacy", "contact"] as const) assert.match(screenHtml(c, "", cmd), /<nav class="pagebar"><a class="pager" href="\/">← home<\/a>/);
  const s = css("");
  assert.match(s, /\.pagebar \{[^}]*position: fixed; inset: auto 0 0;[^}]*background: var\(--bg\)/, "edge to edge, and not see-through");
  assert.match(s, /html:has\(\.pagebar\) \{ scroll-padding-bottom:/, "a link reached with Tab stops above it");
});

test("a cert's date comes first, where no phone can break it in two: only the last run of a row wraps", () => {
  const rows = resumeRows(c);
  for (const x of c.resume.certs) {
    const row = rows.find((w) => w.runs.some((q) => q.text === x.name))!;
    assert.deepEqual(row.runs.map((q) => q.text), [x.state, x.name]);
    assert.ok(row.runs[1]!.col >= row.runs[0]!.col + x.state.length + 2);
  }
});

test("nothing the résumé says is lost in its boxes, and each job and project stays in one piece", () => {
  const html = screenHtml(c, "", "resume");
  for (const row of resumeRows(c).slice(2 + c.resume.role.length)) for (const run of row.runs) assert.ok(html.includes(esc(run.text)), run.text);
  for (const l of c.resume.role) assert.ok(html.includes(esc(l)), l);
  const entries = html.split('<div class="entry">').slice(1);
  for (const lane of c.resume.lanes) for (const repo of lane.repos) {
    const e = entries.find((x) => x.includes(`>${repo.name}</a>`));
    assert.ok(e && [repo.blurb, ...repo.did].every((t) => e.includes(esc(t))), repo.name);
  }
  assert.match(css(""), /\.entry \{[^}]*break-inside: avoid/);
  assert.equal(html.match(/<div class="entry head">/g)?.length, c.resume.testing.length, "a test's name runs over both columns of what was done");
  assert.match(css(""), /\.entry\.head \{[^}]*column-span: all/);
  assert.equal(css("").match(/\.entry ~ \.entry\.head \{[^}]*\}/g)?.join(), ".entry ~ .entry.head { margin-top: var(--cell-h) }", "a line between two tests, in print too");
});

test("the pages' pictures step on the room's beat, whole frames only, and hold still for reduced motion", () => {
  const s = css("");
  assert.equal(PAGE_LOOP.stepMs, LOOP.stepMs, "one clock for every picture on the site");
  assert.equal(LOOP.steps % PAGE_LOOP.steps, 0, "a page's loop fits the room's a whole number of times");
  assert.match(s, /\.art \{[^}]*object-fit: cover; object-position: 0 0/, "without motion: the first frame");
  assert.match(s, new RegExp(`@media \\(prefers-reduced-motion: no-preference\\) \\{ \\.art \\{ animation: art-loop ${PAGE_LOOP.steps * PAGE_LOOP.stepMs / 1000}s steps\\(${PAGE_LOOP.steps}\\) infinite`));
});

test("the shell's panel ends in the page's own palette, one block per role", () => {
  const rows = motdRows(c), i = rows.findIndex((r) => r.cls === "swatches");
  assert.equal(rows[i - 1]!.runs[0]!.text, "uptime:");
  assert.deepEqual(rows[i]!.runs.map((r) => r.style), ["error", "warning", "accent", "info", "muted", "text"]);
  assert.ok(rows[i]!.runs.every((r, k) => r.text === "\u2588\u2588\u2588" && r.col === k * 3));
});

test("the two short pages are one framed plate: a title, the words, and the picture on its stage", () => {
  for (const cmd of ["privacy", "contact"] as const) {
    const html = screenHtml(c, "", cmd);
    assert.equal(html.match(/<h1 /g)?.length, 1, cmd);
    assert.match(html, new RegExp(`<h1 class="plate-title">${cmd}</h1>`));
    assert.match(html, /<div class="plate-stage"><img class="art /);
  }
  const privacy = screenHtml(c, "", "privacy");
  for (const s of c.privacy) assert.ok(privacy.includes(`<section class="note">\n<h2 class="accent">${s.heading}</h2>\n<p>${s.lines.join(" ")}</p>\n</section>`), "a box of its own, so the words fill the panel; one paragraph, so a phone wraps it where it likes");
});

test("contact: every way to reach the owner is a box of its own, email first", () => {
  const cells = [...screenHtml(c, "", "contact").matchAll(/<div class="cell">([\s\S]*?)<\/div>\n<\/div>/g)].map((m) => m[1]!);
  assert.equal(cells.length, c.contact.links.length + 1);
  assert.match(cells[0]!, /data-mail-user/);
  c.contact.links.forEach((l, i) => assert.ok(cells[i + 1]!.includes(`href="${l.href}"`), l.label));
});
