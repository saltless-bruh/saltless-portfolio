import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "../src/build.ts";
import { loadContent, validateContent } from "../src/content.ts";
import { notFoundHtml } from "../src/html.ts";
import { readOps } from "../src/ops.ts";
import { CARD } from "../src/room.ts";

const c = loadContent();
const out = pathToFileURL(mkdtempSync(join(tmpdir(), "share-")) + "/");
await build(undefined, { out });
const page = (p: string): string => readFileSync(new URL(`${p}index.html`, out), "utf8");
const meta = (html: string, key: string): string | undefined =>
  new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)">`).exec(html)?.[1];
const PAGES = ["", "resume/", "napping/", "privacy/", "contact/", "ops/writeups/", "ops/labs/", ...readOps(new URL("../ops/", import.meta.url)).docs.map((d) => `${d.href.slice(1)}/`)];

const DOCS = readOps(new URL("../ops/", import.meta.url)).docs;
/** A document whose pixel art has its own name has a cover, and so a card of its own. */
const cover = (href: string): URL => new URL(`..${href}.px.png`, import.meta.url);
const COVERED = new Map(DOCS.filter((d) => existsSync(cover(d.href))).map((d) => [`${d.href.slice(1)}/`, d]));

test("every page has a description of its own, short enough to be shown whole", () => {
  const seen = new Map<string, string>();
  for (const p of PAGES) {
    const d = meta(page(p), "description");
    assert.ok(d, `/${p} has none`);
    // Counted as a reader sees it: a quote is one character, not the six of its escape.
    assert.ok(d.replace(/&[a-z#0-9]+;/g, "x").length <= 200, `/${p} is ${d.length} long`);
    assert.ok(!seen.has(d), `/${p} repeats /${seen.get(d)}`);
    seen.set(d, p);
  }
});

test("a shared link shows the page's own title, words and address, and the card", () => {
  for (const p of PAGES) {
    const html = page(p);
    assert.equal(meta(html, "og:title"), /<title>([^<]*)<\/title>/.exec(html)![1], p);
    assert.equal(meta(html, "og:description"), meta(html, "description"), p);
    assert.equal(meta(html, "og:url"), `${c.site}/${p}`);
    assert.ok(html.includes(`<link rel="canonical" href="${c.site}/${p}">`), p);
    const own = COVERED.has(p) ? `cards/${p.replace(/^ops\/|\/$/g, "")}.png` : "card.png";
    assert.equal(meta(html, "og:image"), `${c.site}/${own}`, "absolute: a preview fetcher has no page to resolve it against");
    assert.equal(meta(html, "twitter:card"), "summary_large_image");
  }
});

test("the card is shipped, at the size the tags state, and light enough for a chat app", () => {
  const file = new URL("card.png", out);
  assert.ok(existsSync(file));
  const png = readFileSync(file);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [CARD.w, CARD.h]);
  assert.equal(meta(page(""), "og:image:width"), String(CARD.w));
  assert.equal(meta(page(""), "og:image:height"), String(CARD.h));
  assert.ok(png.length < 300_000, `${png.length} bytes`);
});

/** The text chunks of a PNG, which art/writeups/cards.py uses to say what a card was drawn from. */
function notes(png: Buffer): Record<string, string> {
  const found: Record<string, string> = {};
  for (let i = 8; i < png.length; i += 12 + png.readUInt32BE(i)) {
    if (png.toString("latin1", i + 4, i + 8) !== "tEXt") continue;
    const [k, v] = png.toString("latin1", i + 8, i + 8 + png.readUInt32BE(i)).split("\0");
    found[k!] = v!;
  }
  return found;
}

test("every writeup and lab has a card of its own, drawn from its present title and cover", () => {
  assert.equal(COVERED.size, DOCS.filter((d) => ["writeups", "labs"].includes(d.dir[0]!)).length, "one has no cover");
  for (const [p, d] of COVERED) {
    const html = page(p), png = readFileSync(new URL(new URL(meta(html, "og:image")!).pathname.slice(1), out));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [CARD.w, CARD.h], p);
    assert.ok(png.length < 60_000, `${p} ${png.length} bytes`);
    const redraw = `${p}: run art/writeups/cards.py`;
    assert.equal(notes(png).Title, d.title, redraw);
    assert.equal(notes(png).Cover, createHash("sha256").update(readFileSync(cover(d.href))).digest("hex"), redraw);
    assert.notEqual(meta(html, "og:image:alt"), c.share.cardAlt, `${p} describes the room, and shows something else`);
    assert.ok(meta(html, "og:image:alt")!.length > 20, p);
  }
});

test("the 404 page claims no address, because it answers for all of them", () => {
  const html = notFoundHtml(c, "");
  assert.ok(meta(html, "description"));
  assert.equal(meta(html, "og:url"), undefined);
  assert.ok(!html.includes("canonical"));
});

test("a file in ops/ is described by its first paragraph, not by its heading, tags, code or table", () => {
  const root = mkdtempSync(join(tmpdir(), "ops-"));
  mkdirSync(join(root, "writeups"));
  writeFileSync(join(root, "a.md"), "# A\n\n`tag` · `web`\n\n```sh\nnot this\n\nnor this\n```\n\n| x |\n|---|\n\n![shot](s.png)\n\nThe **first** [real](https://x.y) line,\nwrapped, on [[certs|my certs]].\n\nSecond.\n");
  writeFileSync(join(root, "b.md"), "# B\n\n| only | a table |\n|---|---|\n");
  writeFileSync(join(root, "c.md"), `# C\n\n${"word ".repeat(80)}\n`);
  const [a, b, long] = readOps(pathToFileURL(root + "/")).docs;
  assert.equal(a!.about, "The first real line, wrapped, on my certs.");
  assert.equal(b!.about, "");
  assert.ok(long!.about.length <= 200 && long!.about.endsWith("word…"), long!.about);
});

test("the site's address is https with no trailing slash, or the build stops", () => {
  const raw = JSON.parse(readFileSync(new URL("../content.json", import.meta.url), "utf8"));
  for (const site of ["http://a.b", "https://a.b/", "a.b"]) assert.throws(() => validateContent({ ...raw, site }), /site/);
});

test("the privacy page describes only today: telemetry and command logging were both dropped", () => {
  assert.doesNotMatch(page("privacy/").replace(/<(style|script)[\s\S]*?<\/\1>/g, ""), /telemetry|one machine|command logging|will be recorded/i);
});

test("a description keeps a formula in code whole, and a paragraph may open with code", () => {
  const root = mkdtempSync(join(tmpdir(), "ops-"));
  writeFileSync(join(root, "a.md"), "# A\n\n`writeup` · `crypto` · `2026-10`\n\n`F` is **secret**: `a*x + b*y`.\n");
  assert.equal(readOps(pathToFileURL(`${root}/`)).docs[0]!.about, "F is secret: a*x + b*y.");
});
