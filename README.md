# LAZIE

[![LAZIE: the site's room with the lights off, lit by two monitors, a cat asleep on the server rack beside them](art/room/card.png)](https://portfolio.lazie.workers.dev)

My portfolio: **[portfolio.lazie.workers.dev](https://portfolio.lazie.workers.dev)**

In a hurry? The CV is one page: **[/resume](https://portfolio.lazie.workers.dev/resume/)**

The site is a terminal. It opens on a room, a click on the main monitor drops you into the shell, and
the shell is how you get around: `help`, `ls ops`, `cat`, `resume`. The second monitor opens
`napping`, a pretend agent CLI that talks about my real agent projects.

## How it works

```
content.json ─┐
ops/*.md ─────┼─▶ src/build.ts ─▶ dist/ ─▶ Cloudflare
talks/*.md ───┤   (Node, esbuild)  one HTML file per page,
art/room/ ────┘                    one small script on top
```

- **Every page is real HTML.** `/resume` is readable with JavaScript off. The script only adds the
  typing. The reasons are in [docs/adr/0001](docs/adr/0001-prerendered-screens-with-a-repl-on-top.md).
- **No UI framework and no backend.** The deployed site is static files.
- **Nothing is recorded.** No cookies, no analytics, no third-party requests: the font is in the page.
- **The agent is not an LLM.** A tiny naive Bayes classifier, trained at build time on
  [brain/examples.json](brain/examples.json), decides how it dodges your question.
- **The room is drawn item by item** in [art/room-iso](art/room-iso), then animated on one shared
  six-second clock.

## Run it

Needs Node 26. `npm run serve` also uses Python 3.

```sh
npm ci
npm test
npm run typecheck
npm run serve     # builds, then http://127.0.0.1:8787
```

A push to `master` runs the tests, the type check and the build. It deploys only if all of them pass.

## Where things are

| Path | What |
|---|---|
| `content.json` | the words on the site, checked at build |
| `ops/` | security reports, writeups, labs, tools and certs, as Markdown; each file becomes a page |
| `talks/` | what `napping` says about each project |
| `src/`, `src/client/` | the generator, and the code that runs in the browser |
| `art/` | the room and the cat, with the scripts that draw them |
| `docs/adr/` | the decisions, and why |

## Credits

[JetBrains Mono](https://www.jetbrains.com/lp/mono/) under the [OFL](vendor/OFL.txt),
[anime.js](https://animejs.com), and the [Everforest](https://github.com/sainnhe/everforest) palette.
The room started from [PixelLab](https://www.pixellab.ai) output and was redrawn from there.

## License

The code is [MIT](LICENSE). The art and the words (the room, the cat, the resume, the reports) are
[all rights reserved](LICENSE-CONTENT.md): learn from the code, but bring your own cat.
