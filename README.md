# claude-recap

A **Spotify Wrapped–style year-in-review** of your own AI coding-agent usage. Run it from Claude Code, Codex or Gemini CLI and it reads **only that agent's own history**, then renders a single HTML page you swipe through like Instagram stories, themed and with a cover for the agent that made it.

The recap is in Korean by default; pass `language=en` for English.

| Agent | History it reads | Theme · cover |
|---|---|---|
| Claude Code | `~/.claude/projects` | Coral and cream, a bursting spark |
| Codex | `~/.codex/history.jsonl`, `~/.codex/sessions` | Graphite and mint, a terminal typing the command |
| Gemini CLI | `~/.gemini/tmp/*/chats`, `logs.json` | Night sky in blue-violet, twin stars orbiting each other |

## Screenshots

Rendered from the example data. Colors and cover change with the agent that runs it.

| | Claude Code | Codex | Gemini CLI |
|---|---|---|---|
| Cover | <img src="docs/screenshots/claude-0.png" width="240" alt="Claude cover: coral spark"> | <img src="docs/screenshots/codex-0.png" width="240" alt="Codex cover: terminal typing"> | <img src="docs/screenshots/gemini-0.png" width="240" alt="Gemini cover: twin stars"> |
| 02 Interests | <img src="docs/screenshots/claude-2.png" width="240" alt="Claude interests card"> | <img src="docs/screenshots/codex-2.png" width="240" alt="Codex interests card"> | <img src="docs/screenshots/gemini-2.png" width="240" alt="Gemini interests card"> |
| Share card | <img src="docs/screenshots/claude-8.png" width="240" alt="Claude share card"> | <img src="docs/screenshots/codex-8.png" width="240" alt="Codex share card"> | <img src="docs/screenshots/gemini-8.png" width="240" alt="Gemini share card"> |

| Card | What it shows |
|---|---|
| Cover | Animated cover per agent |
| 01 | Total messages, sessions, active days; charts by hour and weekday |
| 02 | Top 3 interests and their share |
| 03 | Top 3 kinds of tasks you asked for |
| 04 | The topic you dug into longest, and the defining moment |
| 05 | Your usage persona + a one-line verdict |
| 06 | A note to next year's you |
| 07 | Token usage and its split by project |
| Share | Summary card of the headline numbers + copy-as-text |

Tap or swipe to move, press and hold to pause; cards advance every 7 seconds.

## Download

Get `claude-recap.zip` from [Releases](https://github.com/yxojh0nn/claude-recap/releases/latest) and unzip it (it holds one `claude-recap/` folder). Requires Node.js 18+.

## Setup per agent

### Claude Code

Put the `claude-recap` folder in `~/.claude/skills/` (Windows: `%USERPROFILE%\.claude\skills\`), then in Claude Code:

```
/claude-recap
/claude-recap 2025
/claude-recap language=en
/claude-recap 2025 language=en
```

### Codex

Run Codex inside the `claude-recap` folder and ask. Codex follows `AGENTS.md` → `agents/codex.md`.

```bash
cd claude-recap
codex "make my recap for this year"
codex "make my recap for this year, language=en"
```

### Gemini CLI

Run Gemini CLI inside the `claude-recap` folder and ask. Gemini CLI follows `GEMINI.md` → `agents/gemini.md`.

```bash
cd claude-recap
gemini
> make my recap for this year, language=en
```

The result lands in `out/<agent>-recap.html` (e.g. `out/codex-recap.html`); open it in any browser.

## Language

| Option | Result |
|---|---|
| (none) or `language=ko` | Korean copy and labels, token counts in 억 / 만 |
| `language=en` (or "in English") | English copy and labels, token counts in K / M / B |

The agent sets `"lang"` in `out/recap.json` and writes every text in that language; the template switches its own labels, number format and token units to match.

## Keeping other agents' history out

- **One instruction file per agent:** Claude follows only `agents/claude.md`, Codex only `agents/codex.md`, Gemini only `agents/gemini.md`. Each holds the one command that reads its own history.
- **The script checks again:** `aggregate.mjs` detects which agent is running from its environment (Claude Code `CLAUDECODE`, Codex `CODEX_*`, Gemini CLI `GEMINI_CLI`). If the requested `--source` does not match, it stops. For example, `--source claude` run from Gemini is refused.
- **When you really want another agent's recap:** add `--force-source`, only when the user asked for it. Use `--source all` to combine every agent.
- **It says what it read:** the aggregate output prints e.g. `source=codex → "Codex Recap"`, and the agent checks it before going on.

## Layout

```
SKILL.md              Skill entry point: identify the agent → its own file
AGENTS.md             For agents that read AGENTS.md (Codex and others)
CLAUDE.md, GEMINI.md  Read automatically when run inside the folder → agents/*.md
agents/               claude.md · codex.md · gemini.md (step 1: the aggregate command)
references/           workflow.md (shared steps 2–5) · schema.md (recap.json format)
scripts/              aggregate.mjs (stats) · render.mjs (HTML) · selftest.mjs
assets/template.html  Page design (three themes and covers, Korean and English labels)
examples/             Example recap.json
```

How it flows:

```
aggregate.mjs  agent history → out/recap-stats.json (numbers only)
      ↓  the agent reads it and writes the copy (references/workflow.md)
out/recap.json
render.mjs     recap.json + template.html → out/<agent>-recap.html
```

- Every number is computed by the script; the agent only names things and writes sentences.
- Repeated automation prompts (8+ short sessions starting with the same text) are detected and left out of the percentages.
- Task types come from keyword matching, so they are estimates.
- Fonts: only the characters the page uses are fetched from Google Fonts and embedded in the HTML, so it looks the same offline (about 300 KB). If the download fails, the page keeps a Google Fonts link instead.

Check it yourself:

```bash
node scripts/selftest.mjs
node scripts/render.mjs examples/recap.sample.json out/sample.html
```

## Not included

- Web and app chats such as claude.ai, chatgpt.com or gemini.google.com. They are not on the local disk, so they cannot be read.
- History from other computers.

## Privacy

All aggregation happens locally. The only network request is fetching fonts at render time, and Google Fonts only receives a sorted list of single characters used on the page (never sentences). The HTML may quote parts of your prompts, so review it before sharing. `out/` is in `.gitignore`.

## Building the release zip (maintainers)

```bash
git archive --format=zip --prefix=claude-recap/ -o claude-recap.zip HEAD
```

## License

MIT
