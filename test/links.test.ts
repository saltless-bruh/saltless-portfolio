import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderRowsHtml } from "../src/rows.ts";
import { shellHtml } from "../src/html.ts";
import { loadContent } from "../src/content.ts";
import { resumeRows, contactRows } from "../src/screens.ts";

test("a run with an href renders as a real link inside its positioned span", () => {
  const html = renderRowsHtml([{ runs: [{ col: 4, text: "a<b", style: "accent", href: "https://x.test/?a=1&b=2" }] }]);
  assert.equal(html, `<div class="row"><span class="accent" style="--c:4"><a href="https://x.test/?a=1&amp;b=2">a&lt;b</a></span></div>`);
});

test("the resume's and contact's addresses are links a recruiter can click", () => {
  const c = loadContent();
  for (const [name, rows] of [["resume", resumeRows(c)], ["contact", contactRows(c)]] as const) {
    for (const l of c.resume.links.concat(c.contact.links)) {
      const run = rows.flatMap((r) => r.runs).find((r) => r.text === l.href);
      if (run) assert.equal(run.href, l.href, `${name}: ${l.href} is text, not a link`);
    }
    assert.ok(renderRowsHtml(rows).includes(`<a href="https://github.com/saltless-bruh">`), `${name} has no GitHub link`);
  }
});

// The click that wants the prompt must take focus after the browser's own mousedown focus step,
// or that step moves focus to <body> and every key typed next is lost. Found by a recruiter-eyed
// test: click the terminal, type, nothing appears. Browser-verified; this guards the event choice.
for (const file of ["shell.ts", "agent.ts"]) {
  test(`${file}: a click anywhere focuses the prompt on click, not on pointerdown`, () => {
    const src = readFileSync(new URL(`../src/client/${file}`, import.meta.url), "utf8");
    const line = src.indexOf("if (!window.getSelection()?.toString()) focus();");
    assert.ok(line > 0, "the click-to-focus line is gone");
    const reg = src.lastIndexOf("addEventListener(", line);
    assert.match(src.slice(reg, reg + 30), /addEventListener\("click"/);
  });
}

test("a run with a cmd is a link to its page when it has one, and a button when it has none", () => {
  assert.equal(renderRowsHtml([{ runs: [{ col: 0, text: "resume", style: "accent", cmd: "resume", href: "/resume" }] }]),
    `<div class="row"><span class="accent" style="--c:0"><a href="/resume" data-cmd="resume">resume</a></span></div>`);
  assert.equal(renderRowsHtml([{ runs: [{ col: 0, text: "ls", cmd: "ls \"x\"" }] }]),
    `<div class="row"><span class="text" style="--c:0"><button type="button" data-cmd="ls &quot;x&quot;">ls</button></span></div>`);
});

test("the shell runs a clicked [data-cmd] as if it were typed, before the link check lets an <a> go", () => {
  const src = readFileSync(new URL("../src/client/shell.ts", import.meta.url), "utf8");
  const handler = src.lastIndexOf('document.addEventListener("click"', src.indexOf("#log [data-cmd]"));
  const body = src.slice(handler, src.indexOf("\n});", handler));
  const cmd = body.indexOf("[data-cmd]"), link = body.indexOf('closest("a');
  assert.ok(cmd > 0 && link > 0 && cmd < link, "a help entry that is an <a> would just navigate, skipping the echo");
  assert.match(body, /apply\(run\(/);
});

test("the built help, the one the boot types, carries the clickable entries", () => {
  // In memory: a build() here would empty dist/ under the other test files running in parallel.
  const html = shellHtml(loadContent(), "", { dir: true, kids: {} });
  assert.ok(html.includes(`<a href="/resume" data-cmd="resume">resume</a>`));
  assert.ok(html.includes(`data-cmd="ls ops"`));
});
