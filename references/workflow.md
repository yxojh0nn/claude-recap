# Recap workflow (shared by every agent)

Step 1 (which history to aggregate) is in your agent's file: `agents/claude.md`, `agents/codex.md` or `agents/gemini.md`.
Paths are relative to the skill folder. Everything goes in `out/` there; it is git-ignored and holds the user's prompts, so never commit or upload it.

## Check step 1 before going on

The aggregate script prints `source=<agent> → "<Name> Recap"`. That name must be **you** (or the agent the user explicitly asked for). If it is another agent, stop: you are about to recap the wrong history. Fix the `--source` and run it again.

## 2. Read the stats

Read `out/recap-stats.json` in full. Key fields:

| Field | Use for |
|---|---|
| `meta.source`, `meta.assistant` | which agent this is; copy `meta.assistant` into `recap.json` → `assistant` (it picks the page's theme and cover) |
| `totals` | messages, sessions, activeDays, toolCalls, nightShare (21–02h), weekendShare, peakMonth |
| `hours`, `weekdays` | card 1 charts (weekdays are Mon..Sun) |
| `automation` | scripted prompts the script detected; keep them out of interest and task percentages |
| `projects[]` | per working directory: direct messages, tokens, sample `prompts` |
| `tasks` | keyword counts per task type, with sample prompts |
| `longestSessions`, `tokenSessions` | card 4 and the token card |
| `tokens` | total, cacheRead, output, byModelOutput |
| `memories` | saved notes and decisions; the best source for card 4 and card 6 |

## 3. Write out/recap.json

Follow `references/schema.md`; `examples/recap.sample.json` is a complete, valid example.

- **assistant:** exactly `meta.assistant` from the stats.
- **Every number comes from the stats.** Never invent or round up for effect. Percentages of interests and tasks use `totals.directMessages` (automation excluded) and `tasks.classified`.
- **This conversation is in the history too.** Leave the session that asked for this recap out of interests and the moment card.
- **Interests (card 2):** merge related working directories into at most 3 human names (several course folders become one "학기 공부" entry; a repo and its nested clone become one project). Name each by what it is, from its prompts, not by folder name.
- **Tasks (card 3):** top 3 categories by count. Each quote is a short real prompt from `tasks.samples`, trimmed to one line.
- **Moment (card 4):** usually the longest session (its span in days or its message count), plus 2–4 dated milestones and one decision from memories or prompts.
- **Persona (card 5):** a short, playful type name (2–4 words) earned by the data, e.g. "심야의 1인 CTO". Tags are 3–6 short facts with numbers, each written as a full label ("밤 9시~새벽 2시 37%", not "37%").
- **Letter (card 6):** 2 short paragraphs addressed to next year's user, referring to real unfinished work. `highlight` must be an exact substring of one paragraph.
- **Tokens:** group `projects[].tokens` with the same merges as card 2. Explain in `foot` that most tokens are cache re-reads when `cacheRead` dominates.
- **Share card:** 6 or 8 tiles of the headline numbers, plus `text`, a plain-text version for pasting into a story caption.
- **note:** state the scope honestly: this agent's local history only; web/app chats are not included; task types are keyword estimates.
- **Language:** Korean by default. If the user asked for English (`language=en`, `en`, "in English"), set `"lang": "en"` and write every text field in English; otherwise set `"lang": "ko"` and write in Korean. The template's own labels, number format and token units follow `lang`.
- **Privacy:** no emails, API keys, tokens, full file paths, or other people's personal details in any text. Paraphrase quotes that contain any.

## 4. Render

```bash
node scripts/render.mjs out/recap.json out/<source>-recap.html
```

`<source>` is `meta.source` (e.g. `out/codex-recap.html`). The script validates the JSON and says what is missing; fix and re-run until it writes the file.

- Fonts: it downloads only the characters the page uses from Google Fonts and embeds them (about 300 KB), so the page looks the same offline. If it prints "Could not embed fonts" (often a sandbox without network), ask the user to allow network for this one command and run it again; if they decline, say the page needs internet for its fonts.
- Theme and cover follow `assistant`: Claude = coral spark, Codex = graphite/mint terminal, Gemini = night sky with twin stars.

## 5. Deliver

Give the path of the HTML file; it opens in any browser. Reply briefly: one line per card with its headline, then the scope note (what was not counted).

Viewer controls: tap the right side or swipe left for the next card, tap the left third for the previous one, press and hold to pause, arrow keys and space on desktop. Cards auto-advance every 7 seconds. `#card-3` in the URL opens a specific card.
