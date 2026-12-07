# Claude Code → Claude Recap

You are **Claude Code**. Recap Claude Code history only.

## 1. Aggregate

```bash
node scripts/aggregate.mjs --source claude --year <YEAR> --out out/recap-stats.json
```

- `<YEAR>`: the year the user gave, else the current year.
- Reads `~/.claude/projects/**/*.jsonl` (sessions, subagent runs, tokens) and `~/.claude/projects/*/memory/*.md`.
- The output must say `source=claude → "Claude Recap"`. If it says anything else, or refuses because another agent is running, stop and tell the user.
- Use `--source codex` / `gemini` / `all` only when the user explicitly asks for that agent's recap; add `--force-source` then.

Optional: if a memory tool such as claude-mem is available, a search for "decision" and for the top project's name often surfaces the year's defining moment.

## 2–5

Follow `references/workflow.md`. Output: `out/claude-recap.html`.

Claude-only delivery: if an Artifact publishing tool is available, render once more with `--artifact` (`node scripts/render.mjs out/recap.json out/claude-recap.artifact.html --artifact`), publish that file as a private artifact (icon `sparkle`) and give the link as well as the file path.
