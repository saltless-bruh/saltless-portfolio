import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "../src/build.ts";
import { loadContent } from "../src/content.ts";
import { css } from "../src/css.ts";
import { LISTS } from "../src/html.ts";
import { readOps } from "../src/ops.ts";

const out = pathToFileURL(mkdtempSync(join(tmpdir(), "lists-")) + "/");
await build(undefined, { out });
const home = readFileSync(new URL("index.html", out), "utf8");
const docs = readOps(new URL("../ops/", import.meta.url)).docs;

test("the terminal's first screen names each list page, links to it and says how much is in it", () => {
  for (const list of LISTS) {
    const at = home.indexOf(`<a href="/ops/${list}/" data-cmd="${list}">${list}</a>`);
    assert.ok(at > 0, `${list} is not on the first screen`);
    assert.ok(existsSync(new URL(`ops/${list}/index.html`, out)));
    const n = docs.filter((d) => d.dir[0] === list).length;
    assert.match(home.slice(at, at + 300), new RegExp(`>${n} [a-z]`), `${list}: the count`);
  }
  assert.ok(!home.slice(0, home.indexOf('<script type="application/json"')).includes("{n}"));
});

test("the proof comes straight after the resume", () => {
  assert.deepEqual(loadContent().screens.map((s) => s.cmd), ["resume", ...LISTS, "napping", "privacy", "contact"]);
});

test("a name that is a link keeps the colour of what it is: folders blue, files plain", () => {
  assert.match(css(""), /^a\[data-cmd\] \{[^}]*color: inherit/m);
});
