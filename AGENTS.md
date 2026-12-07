# claude-recap — instructions for any coding agent

This folder is an agent skill. Claude Code loads it from `SKILL.md`; other agents (Codex, Gemini CLI, Cursor, etc.) read this file.

When the user asks for a recap / Wrapped / 연말 결산 / 리캡 of their AI usage, follow **`SKILL.md` steps 1–5**, with these changes.

## Recap your own history

Recap the history of the agent that is running now, unless the user names another one:

| You are | Step 1 command |
|---|---|
| Codex (CLI or app) | `node scripts/aggregate.mjs --source codex --year <YEAR> --out out/recap-stats.json` |
| Gemini CLI | `node scripts/aggregate.mjs --source gemini --year <YEAR> --out out/recap-stats.json` |
| Claude Code | `node scripts/aggregate.mjs --source claude --year <YEAR> --out out/recap-stats.json` |
| Anything else | ask the user which history to use; `--source all` combines every agent found |

- `--source codex` reads `~/.codex/history.jsonl` and `~/.codex/sessions/`. `--source gemini` reads `~/.gemini/tmp/*/chats/` and `logs.json`.
- The session you are running in right now is part of the history; leave it out of interests and the moment card.
- If the script says there is no history, tell the user and stop. Do not fall back to another agent's history.

## Then

2. Read `out/recap-stats.json`.
3. Write `out/recap.json` following `references/schema.md` and the writing rules in `SKILL.md`. Set `"assistant"` to `meta.assistant` from the stats (e.g. `"Codex"`), so the page says "Codex Recap", not "Claude Recap".
4. `node scripts/render.mjs out/recap.json out/claude-recap.html`
   If it prints "Could not embed fonts" because your sandbox blocks network access, ask the user to allow network for this one command and run it again, so the page keeps its fonts offline.
5. Give the user the path to `out/claude-recap.html`. Skip the Artifact and claude-mem parts of `SKILL.md`; those tools exist only in Claude apps.

`out/` is git-ignored. Never commit it: it holds the user's prompts.
