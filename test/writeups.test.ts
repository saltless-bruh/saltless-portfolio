import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "../src/build.ts";
import { loadContent, validateContent } from "../src/content.ts";
import { readOps } from "../src/ops.ts";

const c = loadContent();
const out = pathToFileURL(mkdtempSync(join(tmpdir(), "writeups-")) + "/");
await build(undefined, { out });
const read = (p: string): string => readFileSync(new URL(p, out), "utf8");
const docs = readOps(new URL("../ops/", import.meta.url)).docs.filter((d) => d.dir[0] === "writeups");
const list = read("ops/writeups/index.html");

const opsOf = (files: Record<string, string>) => {
  const root = mkdtempSync(join(tmpdir(), "ops-"));
  mkdirSync(join(root, "writeups"));
  for (const [name, src] of Object.entries(files)) writeFileSync(join(root, "writeups", name), src);
  return readOps(pathToFileURL(root + "/")).docs;
};

test("a title keeps the underscores inside a name and drops the ones that are emphasis", () => {
  const titles = opsOf({ "a.md": "# Very_Loveable\n", "b.md": "# gradient_ghost_bundle\n", "c.md": "# _Really_ __bold__ `code`\n" }).map((d) => d.title);
  assert.deepEqual(titles, ["Very_Loveable", "gradient_ghost_bundle", "Really bold code"]);
});

test("a file's tags are read from its tag line, and code is not one", () => {
  const [a, b] = opsOf({ "a.md": "# A\n\n`writeup` · `web` · `2026-10` · `x ctf 2026`\n\nSome `code` here.\n", "b.md": "# B\n\nprose\n" });
  assert.deepEqual(a!.tags, ["writeup", "web", "2026-10", "x ctf 2026"]);
  assert.deepEqual(b!.tags, []);
});

test("the list links every writeup once, with its art, under its own event", () => {
  assert.ok(docs.length >= 15);
  const sections = list.split("<section").slice(1);
  for (const d of docs) {
    const link = `<a href="${d.href}/">`;
    assert.equal(list.split(link).length, 2, d.href);
    const mine = sections.find((s) => s.includes(link))!;
    assert.ok(mine.includes(`>${d.tags[3]}</h2>`), `${d.href} is not under ${d.tags[3]}`);
    assert.ok(mine.includes(`src="${d.href}.px.png"`), `${d.href} has no art`);
  }
});

test("events run from the newest to the oldest", () => {
  const dates = [...list.matchAll(/<h2 id="([^"]+)"/g)].map(([, id]) => docs.find((d) => d.tags[3]!.replace(/ /g, "-") === id)!.tags[2]!);
  assert.ok(dates.length > 1);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test("the list has a way back that needs no keyboard, and is in the sitemap", () => {
  assert.match(list, /<a href="\/">[^<]*back to the shell<\/a>/);
  assert.ok(read("sitemap.xml").includes(`<loc>${c.site}/ops/writeups/</loc>`));
});

test("the resume's competition lines lead to their writeups, at a heading that exists", () => {
  for (const event of ["nsucrypto 2026", "redreaper ctf 2026", "tuctf 2026"]) {
    const h = c.resume.honors.find((x) => x.text.startsWith(event));
    const id = event.replace(/ /g, "-");
    assert.equal(h?.href, `/ops/writeups/#${id}`, event);
    assert.ok(list.includes(`<h2 id="${id}"`), `no heading ${id}`);
    assert.ok(read("resume/index.html").includes(`<a href="/ops/writeups/#${id}">`), event);
  }
});

test("an honor links to https or to this site's own files, and nothing else", () => {
  const raw = JSON.parse(readFileSync(new URL("../content.json", import.meta.url), "utf8"));
  for (const href of ["http://x.y", "//x.y", "/ops/../x", "javascript:0"]) {
    raw.resume.honors[0].href = href;
    assert.throws(() => validateContent(raw), /honors\[0\]\.href/, href);
  }
});

test("the list never stops in the middle of a sentence", () => {
  const words = [...list.matchAll(/<p>([^<]*)<\/p><\/div><\/li>/g)].map((m) => m[1]!);
  assert.equal(words.length, docs.length);
  for (const w of words) assert.match(w, /[^.][.!?]$/, w);
});
