import { createHash } from "node:crypto";

/**
 * The files a site has for machines and not for readers: the sitemap, robots.txt, and `_headers`,
 * which Cloudflare reads from the assets folder and applies to its answers instead of serving it.
 */

const xml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** `paths` are the canonical ones, with their trailing slash. */
export const sitemapXml = (site: string, paths: string[]): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `<url><loc>${xml(site + p)}</loc></url>`).join("\n")}
</urlset>
`;

export const robotsTxt = (site: string): string => `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`;

const hash = (gate: string): string => {
  const body = /^<script>([\s\S]*)<\/script>$/.exec(gate.trim())?.[1];
  if (body === undefined) throw new Error(`not one inline script: ${gate.slice(0, 60)}`);
  return `'sha256-${createHash("sha256").update(body).digest("base64")}'`;
};

/**
 * The security headers. `gates` are the inline scripts the pages carry (each runs before first paint,
 * so none can be a file): the browser runs those, by their hash, and /app.js, and no other script.
 * Named here rather than collected from the pages, so a script that slips into a writeup stays refused.
 *
 * Styles stay `unsafe-inline`: every run of text states its column in a style attribute.
 */
export function headersFile(gates: string[]): string {
  const csp = [
    "default-src 'none'",
    `script-src 'self' ${gates.map(hash).join(" ")}`,
    "style-src 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src data:",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
  return `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Cross-Origin-Opener-Policy: same-origin
`;
}
