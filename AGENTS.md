# claude-recap — read this first

This folder makes a Wrapped-style recap of **your own** usage history as an animated HTML story.
Each agent recaps its own history only. Pick your file and follow it; ignore the others.

| If you are | Follow |
|---|---|
| Codex (CLI, IDE or app) | [`agents/codex.md`](agents/codex.md) |
| Gemini CLI | [`agents/gemini.md`](agents/gemini.md) |
| Claude Code | [`agents/claude.md`](agents/claude.md) |
| Any other agent | ask the user which history to recap (claude, codex, gemini or all), then run step 1 with that `--source` and `--force-source`, and continue with `references/workflow.md` |

Not sure which you are? Run `node scripts/aggregate.mjs --out out/recap-stats.json` (`--source auto`): it detects the agent from its environment and stops if it cannot tell.
