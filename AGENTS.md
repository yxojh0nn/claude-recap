# claude-recap — instructions for any coding agent

This folder is an agent skill. Claude Code loads it from `SKILL.md`; other agents (Codex CLI, Gemini CLI, Cursor, etc.) read this file.

When the user asks for a Claude recap / Claude Wrapped / 연말 결산 / 리캡, follow **`SKILL.md` steps 1–5 exactly**. Everything it needs is plain Node.js (18+) and files on disk:

1. `node scripts/aggregate.mjs --year <YEAR> --out out/recap-stats.json`
2. Read `out/recap-stats.json`.
3. Write `out/recap.json` following `references/schema.md` (see `examples/recap.sample.json`) and the writing rules in `SKILL.md`.
4. `node scripts/render.mjs out/recap.json out/claude-recap.html`
5. Give the user the path to `out/claude-recap.html`. Skip the Artifact and claude-mem parts of `SKILL.md`; those tools exist only in Claude apps.

What this recaps: the user's **Claude Code** history in `~/.claude/projects`. Running it from another agent works as long as that folder exists on this machine; it does not read Codex or Gemini history.

`out/` is git-ignored. Never commit it: it holds the user's prompts.
