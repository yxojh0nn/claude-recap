# Codex → Codex Recap

You are **Codex** (CLI, IDE or app). Recap Codex history only. Never use Claude or Gemini history, even if `SKILL.md` or another file mentions them.

## 1. Aggregate

```bash
node scripts/aggregate.mjs --source codex --year <YEAR> --out out/recap-stats.json
```

- `<YEAR>`: the year the user gave, else the current year.
- Reads `~/.codex/history.jsonl` (every typed prompt), `~/.codex/sessions/**/rollout-*.jsonl` (folder, model, tools, tokens) and, on Node 22+, Codex's state DB for folders of pruned sessions.
- The output must say `source=codex → "Codex Recap"`. If it says anything else, or refuses because another agent is running, stop and tell the user.
- The sandbox may block reading `~/.codex` or the network. If a command fails for that reason, ask the user to approve it rather than switching to another source.

## 2–5

Follow `references/workflow.md`. Set `"assistant": "Codex"` in `out/recap.json`. Output: `out/codex-recap.html`.
