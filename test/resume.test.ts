import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadContent, validateContent } from "../src/content.ts";
import { resumeRows, contactRows } from "../src/screens.ts";
import { motdRows } from "../src/motd.ts";
import { renderRowsHtml, esc } from "../src/rows.ts";
import { shellHtml, screenHtml } from "../src/html.ts";

const c = loadContent();
const text = (rows: { runs: { text: string }[] }[]) => rows.map((r) => r.runs.map((x) => x.text).join("")).join("\n");

test("the one line sits right under the mark, so the first look says who this is", () => {
  const rows = motdRows(c);
  const lastMark = rows.findLastIndex((r) => r.cls === "bn");
  assert.equal(rows[lastMark + 1]!.runs[0]!.text, c.intro.line);
});

test("the résumé reads as one: about, experience, projects, honors, certs, stack, education, links", () => {
  const heads = resumeRows(c).filter((r) => r.runs.length === 1 && r.runs[0]!.style === "accent" && r.runs[0]!.col === 0).map((r) => r.runs[0]!.text);
  assert.deepEqual(heads, ["experience", "projects", "honors", "certs", "stack", "education", "links"]);
  const all = text(resumeRows(c));
  for (const e of c.resume.experience) assert.ok(all.includes(e.role) && all.includes(e.org) && all.includes(e.dates), e.role);
});

test("every project name links to its repository", () => {
  const html = renderRowsHtml(resumeRows(c));
  for (const lane of c.resume.lanes) for (const r of lane.repos) {
    assert.ok(html.includes(`<a href="https://github.com/saltless-bruh/${r.name}">${r.name}</a>`), r.name);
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
