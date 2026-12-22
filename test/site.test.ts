import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "../src/build.ts";
import { loadContent } from "../src/content.ts";
import { css } from "../src/css.ts";

const c = loadContent();
const dir = mkdtempSync(join(tmpdir(), "site-"));
const out = pathToFileURL(dir + "/");
await build(undefined, { out });
const read = (p: string): string => readFileSync(new URL(p, out), "utf8");
const pages = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".html"));

test("the sitemap lists every page once, at its canonical address, and not the 404", () => {
  const listed = [...read("sitemap.xml").matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]!);
  const canonical = pages.map((p) => /<link rel="canonical" href="([^"]*)">/.exec(read(p))?.[1]).filter((u) => u !== undefined);
  assert.equal(canonical.length, pages.length - 1, "all but the 404");
  assert.deepEqual([...listed].sort(), canonical.sort());
});

test("robots.txt lets every crawler in and points at the sitemap", () => {
  assert.equal(read("robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${c.site}/sitemap.xml\n`);
});

const policy = (): Map<string, string[]> => {
  const line = /^  Content-Security-Policy: (.*)$/m.exec(read("_headers"))?.[1];
  assert.ok(line, "no policy");
  assert.ok(line.length < 1900, "Cloudflare drops a header line past 2,000 characters");
  return new Map(line.split("; ").map((d) => { const [k, ...v] = d.split(" "); return [k!, v]; }));
};

test("the security headers cover every address", () => {
  const h = read("_headers");
  assert.match(h, /^\/\*\n/);
  for (const line of ["X-Content-Type-Options: nosniff", "X-Frame-Options: DENY", "Referrer-Policy: strict-origin-when-cross-origin", "Strict-Transport-Security: max-age=31536000"]) {
    assert.ok(h.includes(`\n  ${line}\n`), line);
  }
  const p = policy();
  assert.deepEqual(p.get("default-src"), ["'none'"], "what is not named is refused");
  assert.deepEqual(p.get("frame-ancestors"), ["'none'"]);
  assert.ok(!p.get("script-src")!.some((s) => /unsafe/.test(s)), "injected script must not run");
});

test("the policy allows every inline script a page carries, by its hash, and no other", () => {
  const allowed = new Set(policy().get("script-src")!.filter((s) => s.startsWith("'sha256-")));
  const used = new Set<string>();
  for (const p of pages) {
    for (const [, body] of read(p).matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      const hash = `'sha256-${createHash("sha256").update(body!).digest("base64")}'`;
      assert.ok(allowed.has(hash), `${p} has a script the browser would refuse: ${body!.slice(0, 60)}`);
      used.add(hash);
    }
    assert.doesNotMatch(read(p).replace(/<style>[\s\S]*?<\/style>/g, ""), /<[a-z][^>]* on[a-z]+="/i, `${p}: an inline handler would be refused`);
    assert.doesNotMatch(read(p), /<(?:img|script|iframe)[^>]* src="https?:/, `${p}: loads from another site`);
  }
  assert.deepEqual(used, allowed);
});

test("the printed resume says whose it is and where it lives; the screen does not repeat it", () => {
  const html = read("resume/index.html");
  const head = /<p class="print-head">([\s\S]*?)<\/p>/.exec(html)?.[1];
  assert.ok(head?.includes(c.handle) && head.includes(`${c.site}/contact`), "no name or no address on the paper");
  const s = css("");
  assert.match(s, /\n\.print-head \{ display: none \}/);
  const print = s.slice(s.indexOf("@media print {"));
  assert.match(print, /\.print-head \{ display: block/);
  assert.match(print, /\.pagebar[^{]*\{ display: none !important \}/, "a fixed bar prints over the text of every page");
  assert.match(print, /--bg: #fff\b/, "paper is white, in the dark theme too");
});

test("the certs page says what the certs are, for a search result", () => {
  assert.match(read("ops/certs/index.html"), /<meta name="description" content="[^"]*SSCP[^"]*CPTS[^"]*">/);
  assert.ok(existsSync(new URL("ops/certs/index.html", out)));
});
