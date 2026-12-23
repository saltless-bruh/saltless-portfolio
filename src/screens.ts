import type { Content } from "./content.ts";
import type { Row } from "./rows.ts";
import { COLS_NARROW } from "./grid.ts";
import type { NappingCfg } from "./napping.ts";
import { readFileSync } from "node:fs";
import { train } from "./client/brain.ts";
import { renderDoc } from "./reader.ts";
import type { Talk } from "./napping.ts";


const blank = (): Row => ({ runs: [] });
const line = (text: string, style?: Row["runs"][number]["style"], col = 0): Row =>
  ({ runs: [{ col, text, style }] });

/**
 * Panels are COLS_NARROW wide, which is the authoring floor rather than a taste.
 *
 * A box drawn 70 columns across puts its right edge off-screen at 40 columns, where a border is
 * structure and cannot wrap the way prose does. A narrow panel in a wide window is also what an
 * unmaximised TUI actually looks like, so the constraint and the aesthetic agree for once.
 */
const W = COLS_NARROW;

function panel(title: string, body: Row[]): Row[] {
  const head = `┌─ ${title} `;
  const top = head + "─".repeat(Math.max(0, W - [...head].length - 1)) + "┐";
  const bottom = "└" + "─".repeat(W - 2) + "┘";
  const wrapped = body.map((r): Row => ({
    cls: r.cls,
    runs: [
      { col: 0, text: "│", style: "muted" },
      ...r.runs.map((run) => ({ ...run, col: run.col + 2 })),
      { col: W - 1, text: "│", style: "muted" },
    ],
  }));
  return [line(top, "muted"), ...wrapped, line(bottom, "muted")];
}

/**
 * The résumé, in the order a recruiter reads: who, what they did, what they built, what
 * proves it, then the tools. Everything on it comes from the owner's own CVs or the repository.
 */
export function resumeRows(c: Content): Row[] {
  const r = c.resume;
  const rows: Row[] = [line("resume", "accent-bold"), blank()];
  const bullets = (did: string[], col: number) => { for (const d of did) rows.push({ runs: [{ col, text: "-", style: "muted" }, { col: col + 2, text: d }] }); };
  rows.push(line(c.intro.title, "accent-bold"), blank());
  for (const l of r.role) rows.push(l ? line(l) : blank());
  rows.push(blank(), ...r.aside.map((l) => line(l, "muted")));

  rows.push(blank(), line("experience", "accent"));
  for (const job of r.experience) {
    rows.push(line(job.role, "accent", 2), line(`${job.org} · ${job.dates}`, "muted", 4));
    rows.push(line(job.about, "text", 4));
    bullets(job.did, 4);
    rows.push(blank());
  }
  rows.pop();

  rows.push(blank(), line("security testing", "accent"));
  for (const t of r.testing) {
    rows.push({ runs: [{ col: 2, text: t.name, href: t.href }] }, line(t.meta, "muted", 4));
    bullets(t.did, 4);
  }

  rows.push(blank(), line("projects", "accent"));
  for (const lane of r.lanes) {
    rows.push(line(lane.label, "info", 2));
    // Name and blurb stack rather than sharing a line. A blurb set beside the longest repo name
    // starts past column 30 and runs to 90, which no terminal shows and 40 columns cannot wrap
    // without tearing the name off its description.
    for (const repo of lane.repos) {
      rows.push({ runs: [{ col: 4, text: repo.name, style: "text", href: repo.href ?? `https://${c.napping.repoBase}${repo.name}` }] });
      rows.push(line(repo.blurb, "text", 4));
      bullets(repo.did, 4);
      rows.push(blank());
    }
  }
  rows.pop();

  rows.push(blank(), line("honors", "accent"));
  for (const h of r.honors) rows.push({ runs: [{ col: 2, text: h.text, style: "text", ...(h.href ? { href: h.href } : {}) }] });

  rows.push(blank(), line("certs", "accent"));
  const certPad = Math.max(...r.certs.map((x) => x.state.length)) + 2;
  // The name is a row's last run, the one that wraps when the box is narrow; the date before it never breaks.
  for (const x of r.certs) rows.push({ runs: [{ col: 2, text: x.state, style: "muted" }, { col: 2 + certPad, text: x.name }] });

  rows.push(blank(), line("stack", "accent"));
  const pad = Math.max(...r.stack.map((s) => s.label.length)) + 2;
  for (const s of r.stack) {
    rows.push({ runs: [
      { col: 2, text: s.label, style: "muted" },
      { col: 2 + pad, text: s.items.join("  ") },
    ] });
  }

  rows.push(blank(), line("education", "accent"));
  for (const e of r.education) rows.push(line(e, "text", 2));

  rows.push(blank(), line("links", "accent"));
  for (const l of r.links) rows.push({ runs: [
    { col: 2, text: l.label, style: "muted" },
    { col: 12, text: l.href, style: "text", href: l.href },
  ] });
  return rows;
}


/** The note is prose, so it is pre-wrapped to the panel width rather than left to the browser. */
function wrapNote(text: string): string[] {
  const out: string[] = [];
  let cur = "";
  for (const word of text.split(" ")) {
    if (cur && [...cur].length + 1 + [...word].length > W) { out.push(cur); cur = word; }
    else cur = cur ? `${cur} ${word}` : word;
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * What this site records, which today is nothing.
 *
 * The page states the CURRENT truth and keeps the future in its own section. A privacy page that
 * describes behaviour the code does not have is a false statement however good the intention behind
 * it, and this is the one screen where that matters most.
 */
export function privacyRows(c: Content): Row[] {
  const rows: Row[] = [line("privacy", "accent-bold"), blank()];
  for (const section of c.privacy) {
    rows.push(line(section.heading, "accent"));
    for (const l of section.lines) rows.push(l ? line(l, "text", 2) : blank());
    rows.push(blank());
  }
  rows.pop();
  return rows;
}

/** The funnel's end: every way to reach the owner, the email behind one click (see ContactContent). */
export function contactRows(c: Content): Row[] {
  const rows: Row[] = [line("contact", "accent-bold"), blank()];
  const pad = Math.max(5, ...c.contact.links.map((l) => l.label.length)) + 4;
  rows.push({ runs: [
    { col: 2, text: "email", style: "muted" },
    { col: 2 + pad, text: "click to show", style: "accent", mail: c.contact.email },
  ] });
  for (const l of c.contact.links) {
    rows.push({ runs: [
      { col: 2, text: l.label, style: "muted" },
      { col: 2 + pad, text: l.href.replace(/^https:\/\/(www\.)?/, ""), style: "accent", href: l.href },
    ] });
  }
  rows.push(blank());
  for (const l of c.contact.note) rows.push(line(l, "muted", 2));
  return rows;
}

/**
 * The agent's runtime config, with every command's output PRECOMPUTED at build time.
 *
 * The client renders the same exchanges the prerendered page already contains, so composing them
 * from the full content model twice, once here and once in the browser, would be two chances to
 * disagree. It also keeps the bundle from needing the content model at all.
 */
/**
 * A project's scripted talk, from `talks/<repo>.md`: the first paragraph is the agent's opening
 * line, the rest renders as the body. A listed repo without one stops the build, so a new project
 * cannot ship mute.
 */
function talk(name: string): Talk {
  const file = new URL(`../talks/${name}.md`, import.meta.url);
  let src: string;
  try { src = readFileSync(file, "utf8"); } catch { throw new Error(`talks/${name}.md is missing: every listed repo needs a talk`); }
  const [lead, ...rest] = src.trim().split(/\n\s*\n/);
  return { lead: lead!.replace(/\s+/g, " ").trim(), html: renderDoc(rest.join("\n\n"), { dir: [], links: {} }), source: `${name}/README.md` };
}

export function nappingCfg(c: Content): NappingCfg {
  const n = c.napping;
  const talks: Record<string, Talk> = {};
  const output: Record<string, string[]> = {
    "/status": [`model:  ${n.model}`, `status: ${n.status}`],
    "/help": n.commands.map((x) => `${x.cmd.padEnd(14)}${x.blurb}`),
  };
  // A group lists its repos by name; `group name` gives the repo's line and where it lives. The
  // offense lane is the terminal's, so no group names it.
  for (const g of n.groups) {
    const lane = c.resume.lanes.find((l) => l.label === g.lane);
    if (!lane) throw new Error(`content.json: napping.groups ${g.cmd} names lane ${g.lane}, which resume.lanes lacks`);
    const repos = lane.repos;
    const pad = Math.max(...repos.map((r) => r.name.length)) + 2;
    output[g.cmd] = [...repos.map((r) => `${r.name.padEnd(pad)}${r.blurb}`), n.groupHint.replace("{cmd}", g.cmd)];
    for (const r of repos) {
      output[`${g.cmd} ${r.name}`] = [r.blurb, `${n.repoBase}${r.name}`];
      talks[`${g.cmd} ${r.name}`] = talk(r.name);
    }
  }
  const examples = JSON.parse(readFileSync(new URL("../brain/examples.json", import.meta.url), "utf8")) as { train: Record<string, string[]> };
  return {
    version: n.version, model: n.model, status: n.status, verbs: n.verbs, boot: n.boot,
    placeholder: n.placeholder, cwd: n.cwd, tips: n.tips, shortcutsHint: n.shortcutsHint,
    shortcuts: n.shortcuts, exitConfirm: n.exitConfirm, interrupted: n.interrupted, talkDone: n.talkDone, interruptHint: n.interruptHint, talks,
    commands: n.commands, calls: n.calls, deflect: n.deflect, output, brain: train(examples.train), effort: n.effort,
  };
}
