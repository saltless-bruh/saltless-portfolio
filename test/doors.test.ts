import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "../src/build.ts";
import { loadContent } from "../src/content.ts";
import { readOps } from "../src/ops.ts";

// A visitor who has never used a terminal: what to press, who this is, and the way back.
const c = loadContent();
const out = pathToFileURL(mkdtempSync(join(tmpdir(), "doors-")) + "/");
await build(undefined, { out });
const read = (p: string): string => readFileSync(new URL(p, out), "utf8");

test("every page has a way back that can be tapped, because a phone has no q key", () => {
  const docs = readOps(new URL("../ops/", import.meta.url)).docs;
  for (const p of ["resume", "privacy", "contact", "ops/writeups", "ops/labs", ...docs.map((d) => d.href.slice(1))]) {
    assert.match(read(`${p}/index.html`), /<a class="pager" href="\/">← home<\/a>/, p);
  }
  assert.match(read("404.html"), /<a href="\/"[^>]*>[^<]*back to the shell<\/a>/);
});

test("a writeup also leads to the others, and a report does not", () => {
  const up = '<a class="pager" href="/ops/writeups/">all writeups</a>';
  assert.ok(read("ops/writeups/very-loveable/index.html").includes(up));
  assert.ok(!read("ops/reports/blogcms/index.html").includes(up));
});

test("the resume opens with who this is, then what to do, then the joke", () => {
  const html = read("resume/index.html");
  const at = [c.intro.title, "graduating", "data-mail-user", "data-print", c.resume.aside[0]!, ">experience<"].map((s) => html.indexOf(s, html.indexOf("<main")));
  assert.ok(at.every((n) => n > 0), String(at));
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.ok(!html.slice(html.indexOf("<main")).includes("@"), "the email is still never whole in the page");
});

test("the paper resume leaves the buttons out", async () => {
  const { css } = await import("../src/css.ts");
  assert.match(css(""), /@media print \{[\s\S]*\.doors[^{}]*\{ display: none !important \}/);
  assert.match(css(""), /@media print \{[\s\S]*\.plate-words > \.accent-bold \{ display: none \}/, "the paper has the title in its first line already");
});

test("nothing on the site claims a pentester's job, which the owner has not held yet", () => {
  for (const p of ["index.html", "resume/index.html", "contact/index.html"]) assert.doesNotMatch(read(p), /pentester (by trade|→|to ai)|Resume of a pentester/i, p);
});

test("the way home keeps its own colors on a page whose links are all green", async () => {
  const { css } = await import("../src/css.ts");
  const s = css("");
  assert.match(s, /\.md a \{ color: var\(--accent\)/, "the rule it has to beat");
  assert.match(s, /\n\.pagebar \.pager \{ background: var\(--text\); color: var\(--bg\)/, "two classes beat one class and a tag");
  assert.match(s, /\n\.pagebar \.pager:hover, \.pagebar \.pager:focus-visible \{ background: var\(--accent\)/);
});
