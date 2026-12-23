import { esc } from "../rows.ts";
import type { Row } from "../rows.ts";
import { ls, cd, cat, displayPath, nodeAt, type Node } from "./fs.ts";

/** `href` is set where the page is not at `/<cmd>`: a list page, which has a folder of the same path. */
export type ScreenEntry = { cmd: string; blurb: string; href?: string };
export type Cfg = {
  screens: ScreenEntry[];
  notFound: string;
  sudo: string[];
  hint: string;
  /** The way out of every focused screen; `help` ends with it, since no page shows a menu. */
  back: string;
  inputCol: number;
  /** The offense work as files, built from the repo's `ops/` folder. */
  fs: Node;
  emptyNote: string;
  /** The line `help` adds for the file commands, so visitors find ops/. */
  filesHelp: { cmd: string; blurb: string; run: string };
  /** The prompt's own path for the file system's top, `~/<login>`. */
  home: string;
  /** True on `/` when the room is there to go back to (a wide screen): `exit` then zooms out. */
  room?: boolean;
};

export type Outcome =
  | { kind: "rows"; rows: Row[]; status: number; cwd?: string[] }
  | { kind: "go"; to: string }
  | { kind: "clear" }
  | { kind: "correct"; from: string; to: string }
  | { kind: "nothing" }
  /** Back out to the room (`exit` on `/`, where there is one). */
  | { kind: "room" };

const line = (text: string, style?: Row["runs"][number]["style"]): Row => ({
  runs: [{ col: 0, text, style }],
});

/**
 * Edit distance where swapping two neighbouring letters costs one edit, not two (optimal string
 * alignment). Typing `hepl` for `help` is the commonest typo there is, and zsh's own spell checker
 * treats a transposition as cheap for the same reason. The strings are one shell word long.
 */
export function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  }
  return d[a.length]![b.length]!;
}

export const BUILTINS = ["help", "ls", "cd", "cat", "pwd", "clear", "exit", "sudo"] as const;

/**
 * Near enough to mean, far enough not to be. Short words get one edit: at four letters, two edits
 * is half the word, which is how `nope` became `top`. Longer words get two.
 */
export const correctWithin = (typed: string): number => (typed.length <= 4 ? 1 : 2);

export function nearest(typed: string, known: string[]): string | undefined {
  let best: string | undefined;
  let bestD = Infinity;
  for (const k of known) {
    const d = distance(typed, k);
    if (d < bestD) { bestD = d; best = k; }
  }
  return bestD > 0 && bestD <= correctWithin(typed) ? best : undefined;
}

const pageOf = (s: ScreenEntry): string => s.href ?? `/${s.cmd}`;

/** A list page's blurb with the number of files in its folder, so the words cannot fall behind the work. */
function blurbOf(s: ScreenEntry, cfg: Cfg): string {
  const n = s.href ? nodeAt(cfg.fs, s.href.split("/").filter(Boolean)) : null;
  return n?.dir ? s.blurb.replace("{n}", String(Object.keys(n.kids).length)) : s.blurb;
}

/**
 * What a click on a name in `ls` runs: a list page's own command, `ls` for another folder, `cat` for a
 * file. The path starts at home, because an old listing is still there to click after a later `cd`.
 */
function opens(at: string[], cfg: Cfg): { cmd: string; href?: string } {
  const page = cfg.screens.find((s) => s.href === `/${at.join("/")}/`);
  if (page) return { cmd: page.cmd, href: page.href! };
  const n = nodeAt(cfg.fs, at)!, path = `~/${at.join("/")}`;
  return n.dir ? { cmd: `ls ${path}` } : { cmd: `cat ${path}`, href: n.href };
}

/** Every first word `run` answers, the short spellings of help and exit included. */
const isCommand = (word: string, cfg: Cfg): boolean =>
  [...BUILTINS, "-h", "--help", "?", "q"].includes(word) || cfg.screens.some((s) => s.cmd === word);

/** The typed line as HTML: its first word is green once it is a command, the way Kali's zsh highlights it. */
export function typedHtml(line: string, cfg: Cfg): string {
  const [, pad, word, rest] = /^(\s*)(\S*)([\s\S]*)$/.exec(line)!;
  return pad + (isCommand(word!, cfg) ? `<span class="accent">${esc(word!)}</span>` : esc(word!)) + esc(rest!);
}

export function run(input: string, cfg: Cfg, cwd: string[] = []): Outcome {
  const typed = input.trim();
  if (!typed) return { kind: "nothing" };
  const word = typed.split(/\s+/)[0]!;
  // A path may hold spaces (`cat ops/My Writeup.md`), so a file command takes the rest of the line.
  const arg = typed.slice(word.length).trim() || undefined;
  const known = [...cfg.screens.map((s) => s.cmd), ...BUILTINS];

  if (word === "sudo") {
    return { kind: "rows", status: 1, rows: [line(cfg.sudo[0]!, "error"), line(cfg.sudo[1]!, "muted")] };
  }
  if (word === "clear") return { kind: "clear" };
  if (word === "exit" && cfg.room) return { kind: "room" };
  if (word === "exit" || word === "q") return { kind: "nothing" };
  if (word === "help" || word === "-h" || word === "--help" || word === "?") {
    // Each entry is clickable: a screen runs its own command (and is a link to its page without
    // the script); the files entry names three commands, so it runs the one its content picks.
    const entries = [...cfg.screens.map((s) => ({ cmd: s.cmd, blurb: blurbOf(s, cfg), run: s.cmd, href: pageOf(s) as string | undefined })), { ...cfg.filesHelp, href: undefined }];
    const pad = Math.max(...entries.map((s) => s.cmd.length)) + 2;
    return {
      kind: "rows",
      status: 0,
      rows: [
        ...entries.map((s) => ({
          runs: [
            { col: 0, text: s.cmd, style: "accent" as const, cmd: s.run, ...(s.href ? { href: s.href } : {}) },
            { col: pad, text: s.blurb, style: "muted" as const },
          ],
        })),
        line(cfg.back, "muted"),
      ],
    };
  }
  if (word === "ls") {
    const r = ls(cfg.fs, cwd, arg, cfg.emptyNote);
    if (r.error) return { kind: "rows", status: r.status, rows: [line(r.error, "error")] };
    if (r.note) return { kind: "rows", status: 0, rows: [line(r.note, "muted")] };
    const pad = Math.max(...r.entries.map((e) => e.length)) + 2;
    const rows: Row[] = [];
    // As many columns as fit the narrowest screen (40), at least one: the last entry needs only its own width.
    const per = Math.max(1, Math.floor((40 + 2) / pad));
    for (let i = 0; i < r.entries.length; i += per) {
      rows.push({ runs: r.entries.slice(i, i + per).map((e, j) => ({ col: j * pad, text: e, style: e.endsWith("/") ? "info" as const : "text" as const, ...opens(r.at![i + j]!, cfg) })) });
    }
    return { kind: "rows", status: 0, rows };
  }
  if (word === "cd") {
    const r = cd(cfg.fs, cwd, arg);
    return r.error ? { kind: "rows", status: r.status, rows: [line(r.error, "error")] } : { kind: "rows", status: 0, rows: [], cwd: r.cwd };
  }
  if (word === "cat") {
    const r = cat(cfg.fs, cwd, arg);
    return r.go ? { kind: "go", to: r.go } : { kind: "rows", status: r.status, rows: [line(r.error!, "error")] };
  }
  if (word === "pwd") {
    return { kind: "rows", status: 0, rows: [line(cfg.home + displayPath(cwd).slice(1), "info")] };
  }
  const screen = cfg.screens.find((s) => s.cmd === word);
  if (screen) return { kind: "go", to: pageOf(screen) };

  const did = nearest(word, known);
  if (did) return { kind: "correct", from: word, to: did };

  return {
    kind: "rows",
    status: 127,
    rows: [line(`zsh: command not found: ${word}`, "error"), line(cfg.notFound, "muted")],
  };
}
