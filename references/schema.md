# recap.json schema

`scripts/render.mjs` validates this shape. `examples/recap.sample.json` is a complete example.
Text fields are plain text (HTML is escaped). In fields marked *multi-line*, `\n` becomes a line break.

```jsonc
{
  "year": 2026,
  "assistant": "Claude",           // optional; "Codex", "Gemini"… shown in the title, intro, persona, letter and share card
  "lang": "ko",                    // optional; ko (default) | en. Picks the template's labels, number format and token units
  "theme": "claude",               // optional; claude | codex | gemini. Defaults to the assistant name; anything else gets the claude look
  "intro":    { "sub": "one line under the title on the intro card" },

  "overview": {                       // card 1
    "messages": 1489,                 // big count-up number
    "headline": "번 말 걸었어",        // optional, multi-line
    "stats": [                        // exactly 4
      { "value": 323, "suffix": "", "label": "세션", "dec": 0 }
    ],
    "peakLabel": "피크: 밤 10시",
    "peakNote": "122회",              // optional, right-aligned
    "hours": [/* 24 numbers, 0h..23h */],
    "weekdays": [/* 7 numbers, Mon..Sun */],
    "foot": "one or two sentences"
  },

  "interests": {                      // card 2
    "title": "네 머릿속 지분율",       // optional, multi-line
    "items": [{ "pct": 44, "name": "…", "desc": "…" }],   // 1-3, pct sum <= 100; the rest shows as "other"
    "foot": "…"
  },

  "tasks": {                          // card 3
    "title": "…",                     // optional, multi-line
    "items": [{ "name": "구현·수정·배포", "pct": 41, "quote": "real prompt, one line" }],  // 1-3
    "runnersUp": "…",                 // optional
    "foot": "…"
  },

  "moment": {                         // card 4
    "eyebrow": "가장 길게 판 주제",     // optional
    "bigNumber": 38, "bigSuffix": "일",
    "title": "…",                     // multi-line
    "body": "…",
    "timeline": [{ "date": "11.11", "text": "…" }],       // optional, 2-4
    "quote": { "label": "결정적 순간", "text": "…" }       // optional
  },

  "persona": {                        // card 5
    "name": "심야의\n1인 CTO",          // multi-line
    "body": "…",
    "tags": ["…"],                    // 3-6
    "verdict": "one-line review, no quotes needed"
  },

  "letter": {                         // card 6
    "title": "Claude가 보내는 한마디",  // optional
    "paragraphs": ["…", "…"],
    "highlight": "exact substring of one paragraph",   // optional, marker-pen effect
    "date": "2026.12.07"
  },

  "tokens": {                         // card 7
    "total": 3117400000, "cacheRead": 3041600000, "output": 13700000,   // new input = total - cacheRead - output
    "projects": [{ "name": "…", "tokens": 2000800000 }],  // top 4 shown, the rest merged
    "topSessions": [{ "tokens": 635500000, "label": "…" }], // optional, up to 3
    "foot": "…"
  },

  "share": {                          // last card
    "title": "…",                     // optional, multi-line; defaults to persona.name
    "tiles": [{ "value": "1,489", "label": "메시지" }],   // even count, 6 or 8 fit best
    "text": "plain text for the copy button, \n for new lines"
  },

  "note": "scope note under the story"
}
```

Token numbers are shown in Korean units (억, 만) for `ko` and in K / M / B for `en`.
