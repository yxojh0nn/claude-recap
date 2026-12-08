---
name: claude-recap
description: Build a Spotify Wrapped–style year-in-review of the user's own AI coding-agent usage (Claude Code, Codex or Gemini CLI — whichever agent is running), shown as Instagram-style swipeable story cards with an agent-specific theme and animated cover, totals and peak hours, top interests, top task types, the defining moment, a usage persona, a note to next year, token usage by project, and a shareable summary card. Use when the user asks for a recap, Wrapped, year in review, 연말 결산, 리캡, or "my usage this year", or types /claude-recap. Optional arguments: the year (defaults to the current year) and the output language, `language=en` or `language=ko` (defaults to Korean), e.g. "/claude-recap 2025 language=en".
---

# claude-recap

Turns this machine's history **of the agent that is running** into one self-contained, animated HTML story.
The numbers come from a script. The words (interest names, persona, moment, letter) are yours, grounded in the user's real prompts.
Paths are relative to this skill's folder.

## Step 0. Which agent are you?

Follow only your own file. It holds the one aggregate command that reads your history, so you never pick up another agent's conversations.

| You are | Follow |
|---|---|
| Claude Code | `agents/claude.md` |
| Codex | `agents/codex.md` |
| Gemini CLI | `agents/gemini.md` |
| Unsure | `node scripts/aggregate.mjs --out out/recap-stats.json` detects the running agent and stops if it cannot tell; then continue with `references/workflow.md` |

The script also refuses a `--source` that does not match the agent it is running in, unless the user explicitly asked for another agent's recap (`--force-source`).

**Language:** Korean unless the user gives `language=en` (or `en`, or asks for English). It sets `lang` in `out/recap.json`; see `references/workflow.md` step 3.

Steps 2–5 (read stats, write `out/recap.json`, render, deliver) are in `references/workflow.md`. Needs Node 18+.
