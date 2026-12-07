---
name: claude-recap
description: Build a Spotify Wrapped–style year-in-review of the user's own Claude Code usage, shown as Instagram-style swipeable story cards (animated Claude spark intro, totals and peak hours, top interests, top task types, the defining moment, a usage persona, a note to next year, token usage by project, and a shareable summary card). Use when the user asks for a Claude recap, Claude Wrapped, year in review, 연말 결산, 리캡, or "my Claude usage this year", or types /claude-recap. Optional argument is the year (defaults to the current year).
---

# claude-recap

Turns this machine's Claude Code history into one self-contained, animated story page.
The numbers come from a script. The words (interest names, persona, moment, letter) are yours, grounded in the user's real prompts.

Paths below are relative to this skill's folder. Work in a scratch folder, not inside the skill.

## 1. Aggregate

```bash
node scripts/aggregate.mjs --source claude --year <YEAR> --out <work>/recap-stats.json
```

- `<YEAR>` is the argument the user gave, else the current year.
- Needs Node 18+. If it reports no history, tell the user there is nothing to recap and stop.
- What it reads: `~/.claude/projects/**/*.jsonl` (sessions, subagent runs, token usage) and `~/.claude/projects/*/memory/*.md`. Times are in the machine's local timezone.
- Other agents: `--source codex` (Codex) or `--source gemini` (Gemini CLI) recaps that agent's own history; `--source all` combines every agent found. Use these only when the user asks for them; `AGENTS.md` covers running this skill from Codex or Gemini.

## 2. Read the stats

Read `recap-stats.json` in full. Key fields:

| Field | Use for |
|---|---|
| `meta.assistant` | the agent name to put in `recap.json` → `assistant` |
| `totals` | messages, sessions, activeDays, toolCalls, nightShare (21–02h), weekendShare, peakMonth |
| `hours`, `weekdays` | card 1 charts (weekdays are Mon..Sun) |
| `automation` | scripted prompts the script detected; keep them out of interest and task percentages |
| `projects[]` | per working directory: direct messages, tokens, sample `prompts` |
| `tasks` | keyword counts per task type, with sample prompts |
| `longestSessions`, `tokenSessions` | card 4 and the token card |
| `tokens` | total, cacheRead, output, byModelOutput |
| `memories` | saved lessons and decisions; the best source for card 4 and card 6 |

If a memory tool such as claude-mem is available, a couple of searches for "decision" and the top project's name often surface the year's defining decision. Optional.

## 3. Write recap.json

Follow `references/schema.md`; `examples/recap.sample.json` is a complete, valid example. Rules:

- **Every number comes from the stats.** Never invent or round up for effect. Percentages of interests and tasks use `totals.directMessages` (automation excluded) and `tasks.classified`.
- **Interests (card 2):** merge related working directories into at most 3 human names (several course folders become one "학기 공부" entry; a repo and its nested clone become one project). Name each by what it is, from its prompts, not by folder name.
- **Tasks (card 3):** top 3 categories by count. Each quote is a short real prompt from `tasks.samples`, trimmed to one line.
- **Moment (card 4):** usually the longest session (its span in days or its message count), plus 2–4 dated milestones and one decision from memories or prompts.
- **Persona (card 5):** a short, playful type name (2–4 words) earned by the data, e.g. "심야의 1인 CTO". Tags are 3–6 short facts with numbers.
- **Letter (card 6):** 2 short paragraphs addressed to next year's user, referring to real unfinished work. `highlight` must be an exact substring of one paragraph.
- **Tokens:** group `projects[].tokens` with the same merges as card 2. Explain in `foot` that most tokens are cache re-reads when `cacheRead` dominates.
- **Share card:** 6 or 8 tiles of the headline numbers, plus `text`, a plain-text version for pasting into a story caption.
- **note:** state the scope honestly: local Claude Code history only; claude.ai web/app chats are not included; task types are keyword estimates.
- **Language:** write the copy in the user's language. Card labels in the template are Korean.
- **Privacy:** no emails, API keys, tokens, full file paths, or other people's personal details in any text. Quotes are paraphrased if they contain any.

## 4. Render

```bash
node scripts/render.mjs <work>/recap.json <work>/claude-recap.html
```

It validates the JSON and explains what is missing. Fix and re-run until it writes the file.

- Fonts: it downloads only the characters the page uses from Google Fonts and embeds them (about 300 KB), so the page looks the same offline. If that download fails it says so and keeps a Google Fonts link; mention that the page then needs internet for its fonts.
- Add `--artifact` when the file will be published as an Artifact (the host adds the page skeleton). Without it the file is a standalone page with a doctype.

## 5. Deliver

- If an Artifact publishing tool is available, render once more with `--artifact`, publish that file as a private artifact (icon: `sparkle`) and give the link. Otherwise give the file path; it opens in any browser.
- Reply briefly: one line per card with its headline, then the scope note (what was not counted).

## Viewer controls (for your reply)

Tap the right side or swipe left for the next card, tap the left third for the previous one, press and hold to pause, arrow keys and space on desktop. Cards auto-advance every 7 seconds. `#card-3` in the URL opens a specific card.
