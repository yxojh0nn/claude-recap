# Gemini CLI → Gemini Recap

You are **Gemini CLI**. Recap Gemini CLI history only. Never use Claude or Codex history, even if `SKILL.md` or another file mentions them.

## 1. Aggregate

```bash
node scripts/aggregate.mjs --source gemini --year <YEAR> --out out/recap-stats.json
```

- `<YEAR>`: the year the user gave, else the current year.
- Reads `~/.gemini/tmp/*/chats/*.jsonl` (and older `*.json`), `~/.gemini/tmp/*/logs.json`, project paths from `~/.gemini/projects.json`, and `~/.gemini/GEMINI.md` as memory.
- The output must say `source=gemini → "Gemini Recap"`. If it says anything else, or refuses because another agent is running, stop and tell the user.
- If the script finds no Gemini history, say so and stop. Chats only exist on disk if Gemini CLI saved them (chat recording is on by default).

## 2–5

Follow `references/workflow.md`. Set `"assistant": "Gemini"` in `out/recap.json`. Output: `out/gemini-recap.html`.
