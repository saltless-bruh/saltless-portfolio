import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "../src/build.ts";
import { loadContent } from "../src/content.ts";
import { readOps } from "../src/ops.ts";

const c = loadContent();
const out = pathToFileURL(mkdtempSync(join(tmpdir(), "labs-")) + "/");
await build(undefined, { out });
const read = (p: string): string => readFileSync(new URL(p, out), "utf8");
const labs = readOps(new URL("../ops/", import.meta.url)).docs.filter((d) => d.dir[0] === "labs");

test("the labs have a page of their own, and each lab is on it once, with its art", () => {
  assert.equal(labs.length, 6);
  const list = read("ops/labs/index.html");
  assert.match(list, /<h1>Labs<\/h1>/);
  assert.match(list, />ls ops\/labs</);
  for (const d of labs) {
    assert.equal(list.split(`<a href="${d.href}/">`).length, 2, d.href);
    assert.ok(list.includes(`src="${d.href}.px.png"`), `${d.href} has no art`);
  }
  assert.ok(!list.includes("/ops/writeups/very-loveable"), "a writeup is not a lab");
  assert.ok(!read("ops/writeups/index.html").includes(labs[0]!.href), "a lab is not a writeup");
  assert.ok(read("sitemap.xml").includes(`<loc>${c.site}/ops/labs/</loc>`));
});

test("the two lists lead to each other, and a lab leads to the other labs", () => {
  assert.match(read("ops/writeups/index.html"), /<a class="pager" href="\/ops\/labs\/">labs<\/a>/);
  assert.match(read("ops/labs/index.html"), /<a class="pager" href="\/ops\/writeups\/">writeups<\/a>/);
  for (const d of labs) assert.match(read(`${d.href.slice(1)}/index.html`), /<a class="pager" href="\/ops\/labs\/">all labs<\/a>/);
});

test("a lab names its source, says how to fix the flaw, and keeps the lab's own secrets out", () => {
  for (const d of labs) {
    assert.match(d.src, /\]\(https:\/\/portswigger\.net\/web-security\/[a-z0-9/-]+\)/, `${d.href} does not link its lab`);
    assert.match(d.src, /^## How to fix it$/m, d.href);
    assert.doesNotMatch(d.src, /web-security-academy\.net|exploit-server\.net|session=/, d.href);
  }
});

test("the resume leads to the labs, and its count of them is right", () => {
  const t = c.resume.testing.find((x) => x.href === "/ops/labs/");
  assert.ok(t, "no labs entry under security testing");
  assert.ok(t.name.startsWith("seven web security labs"), "six pages, and the cookie page covers two labs");
  assert.ok(read("resume/index.html").includes('<a href="/ops/labs/">'));
  assert.equal(labs.flatMap((d) => d.src.match(/\]\(https:\/\/portswigger\.net\/web-security\//g) ?? []).length, 7);
});
