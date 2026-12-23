import { readdirSync, readFileSync, statSync } from "node:fs";
import type { Node } from "./client/fs.ts";

/**
 * The repo's `ops/` folder, read at build: the offense work as files. Markdown files are the
 * documents a visitor can `ls` and `cat`; images beside them are assets the reader shows; anything
 * else is ignored. Adding a writeup is adding a file here, and nothing else.
 */
export type OpsDoc = { path: string[]; dir: string[]; href: string; title: string; about: string; tags: string[]; src: string };
export type OpsAsset = { path: string[]; file: URL; px?: [w: number, h: number] };

/** Pixel art, named `*.px.png`: one image pixel per art pixel, which the reader enlarges by a whole number. */
const PIXEL_ART = /\.px\.png$/i;
/** Width and height sit at fixed places in a PNG's first chunk. */
const pngSize = (file: URL): [number, number] => { const b = readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

const ASSET = /\.(png|jpe?g|gif|webp|svg)$/i;

/** An address segment: lowercase, spaces to dashes, nothing a URL would need escaping for. */
export const slug = (name: string): string =>
  name.replace(/\.md$/i, "").toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9._-]/g, "");

/** The tag line under a heading: nothing but code spans, "`writeup` · `web` · `2026-10` · `some ctf 2026`". */
const tagLine = (prose: string): string[] =>
  [...(/^(?:`[^`\n]+`[ \t·]*)+$/m.exec(prose)?.[0] ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1]!);

/** The longest description a preview or a search result shows whole, more or less. */
const ABOUT_MAX = 200;

/**
 * The first paragraph of plain prose, as plain text: what a shared link says about the file. Headings,
 * tag lines, tables, lists, quotes and images are not prose; a file with none gets "".
 */
function firstParagraph(prose: string): string {
  const para = prose.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !/^(#|\||```|(`[^`]*`[\s·]*)+$|>|!\[|[-*+]\s|\d+\.\s|\[[^\]]*\]\([^)]*\)$)/.test(p));
  if (!para) return "";
  const text = para
    .replace(/!\[\[[^\]]*\]\]|!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`|\*/g, "$1").replace(/\s+/g, " ").trim();
  if (text.length <= ABOUT_MAX) return text;
  return `${text.slice(0, ABOUT_MAX - 1).replace(/\s+\S*$/, "")}…`;
}

export function readOps(root: URL): { tree: Node; docs: OpsDoc[]; assets: OpsAsset[] } {
  const docs: OpsDoc[] = [];
  const taken = new Map<string, string>();
  const assets: OpsAsset[] = [];
  const walk = (dir: URL, at: string[]): Node => {
    const kids: Record<string, Node> = {};
    for (const name of readdirSync(dir).sort()) {
      if (name.startsWith(".")) continue;
      const url = new URL(name, dir);
      if (statSync(url).isDirectory()) {
        kids[name] = walk(new URL(`${name}/`, dir), [...at, name]);
      } else if (/\.md$/i.test(name)) {
        const src = readFileSync(url, "utf8");
        const parts = [...at, name].map(slug);
        if (parts.some((p) => !p)) throw new Error(`ops/${[...at, name].join("/")} has no usable address: rename it with some ASCII letters or digits`);
        const href = `/ops/${parts.join("/")}`;
        const other = taken.get(href);
        // Two pages on one address would silently overwrite each other (found in review).
        if (other) throw new Error(`ops/${other} and ops/${[...at, name].join("/")} would share the same address ${href}: rename one`);
        taken.set(href, [...at, name].join("/"));
        // The first heading outside code, without its Markdown marks: a `# comment` in a bash block is
        // not the title, and `# **Real** \`Title\`` is "Real Title" in a browser tab. An underscore inside a word is part of the name, as in Markdown.
        const prose = src.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, "");
        const heading = /^#\s+(.+)$/m.exec(prose)?.[1];
        const title = heading ? heading.replace(/[*`]|(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, "").replace(/\s+/g, " ").trim() : name.replace(/\.md$/i, "");
        docs.push({ path: [...at, name], dir: at, href, title, about: firstParagraph(prose), tags: tagLine(prose), src });
        kids[name] = { dir: false, href };
      } else if (ASSET.test(name)) {
        assets.push({ path: [...at, name], file: url, ...(PIXEL_ART.test(name) ? { px: pngSize(url) } : {}) });
      }
    }
    return { dir: true, kids };
  };
  return { tree: walk(root, []), docs, assets };
}

/** The shell's file system: home, holding `ops/`. `ls` at home shows the folder, not its contents. */
export function homeTree(root: URL): Node {
  return { dir: true, kids: { ops: readOps(root).tree } };
}
