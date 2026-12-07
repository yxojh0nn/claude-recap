# claude-recap

내 AI 코딩 에이전트 사용 기록으로 만드는 **Spotify Wrapped 스타일 연말 리캡**. Claude Code, Codex, Gemini CLI 중 **실행한 에이전트 자신의 기록**을 집계해서, 그 에이전트에 맞는 색과 표지로 인스타그램 스토리처럼 넘겨 보는 HTML 한 장을 만듭니다.

A Wrapped-style year-in-review of your own Claude Code, Codex or Gemini CLI usage, rendered as a swipeable story page themed for the agent that made it.

| 에이전트 | 읽는 기록 | 테마 · 표지 |
|---|---|---|
| Claude Code | `~/.claude/projects` | 코랄·크림, 퍼지는 스파크 |
| Codex | `~/.codex/history.jsonl`, `~/.codex/sessions` | 그래파이트·민트, 명령어가 타이핑되는 터미널 |
| Gemini CLI | `~/.gemini/tmp/*/chats`, `logs.json` | 밤하늘·블루바이올렛, 서로를 도는 쌍둥이 별 |

## 예시 화면

예시 데이터로 만든 화면입니다. 실행한 에이전트에 따라 색과 표지가 바뀝니다.

| | Claude Code | Codex | Gemini CLI |
|---|---|---|---|
| 표지 | <img src="docs/screenshots/claude-0.png" width="240" alt="Claude 표지: 코랄 스파크"> | <img src="docs/screenshots/codex-0.png" width="240" alt="Codex 표지: 터미널 타이핑"> | <img src="docs/screenshots/gemini-0.png" width="240" alt="Gemini 표지: 쌍둥이 별"> |
| 02 관심사 | <img src="docs/screenshots/claude-2.png" width="240" alt="Claude 관심사 카드"> | <img src="docs/screenshots/codex-2.png" width="240" alt="Codex 관심사 카드"> | <img src="docs/screenshots/gemini-2.png" width="240" alt="Gemini 관심사 카드"> |
| 공유 카드 | <img src="docs/screenshots/claude-8.png" width="240" alt="Claude 공유 카드"> | <img src="docs/screenshots/codex-8.png" width="240" alt="Codex 공유 카드"> | <img src="docs/screenshots/gemini-8.png" width="240" alt="Gemini 공유 카드"> |

| 카드 | 내용 |
|---|---|
| 표지 | 에이전트별 애니메이션 |
| 01 | 총 메시지·세션·활동일, 시간대·요일 차트 |
| 02 | TOP 3 관심사와 비율 |
| 03 | 가장 많이 부탁한 작업 유형 TOP 3 |
| 04 | 가장 길게 파고든 주제와 결정적 순간 |
| 05 | 사용 페르소나 + 한 줄 총평 |
| 06 | 내년의 나에게 건네는 한마디 |
| 07 | 토큰 사용량, 프로젝트별 비율 |
| 공유 | 핵심 수치 요약 카드 + 텍스트 복사 |

탭·스와이프로 넘기고, 꾹 누르면 멈추고, 7초마다 자동으로 넘어갑니다.

## 받기

[Releases](https://github.com/yxojh0nn/claude-recap/releases/latest)에서 `claude-recap.zip`을 받아 압축을 풉니다(안에 `claude-recap/` 폴더 하나). Node.js 18 이상이 필요합니다.

## 에이전트별 적용

### Claude Code

`claude-recap` 폴더를 `~/.claude/skills/` 안에 넣고(Windows: `%USERPROFILE%\.claude\skills\`), Claude Code에서:

```
/claude-recap
/claude-recap 2025
```

### Codex

`claude-recap` 폴더 안에서 Codex를 실행하고 요청합니다. Codex는 `AGENTS.md` → `agents/codex.md`를 따릅니다.

```bash
cd claude-recap
codex "올해 리캡 만들어줘"
```

### Gemini CLI

`claude-recap` 폴더 안에서 Gemini CLI를 실행하고 요청합니다. Gemini CLI는 `GEMINI.md` → `agents/gemini.md`를 따릅니다.

```bash
cd claude-recap
gemini
> 올해 리캡 만들어줘
```

결과는 `out/<에이전트>-recap.html`(예: `out/codex-recap.html`)에 생기고, 브라우저로 열면 됩니다.

## 다른 에이전트 기록이 섞이지 않게

- **에이전트별 지시 파일:** Claude는 `agents/claude.md`, Codex는 `agents/codex.md`, Gemini는 `agents/gemini.md`만 따릅니다. 각 파일에는 자기 기록을 읽는 명령 하나만 있습니다.
- **스크립트가 한 번 더 확인:** `aggregate.mjs`는 실행 환경에서 지금 돌고 있는 에이전트를 감지합니다(Claude Code `CLAUDECODE`, Codex `CODEX_*`, Gemini CLI `GEMINI_CLI`). 요청한 `--source`가 실행 중인 에이전트와 다르면 멈춥니다. 예를 들어 Gemini에서 `--source claude`를 실행하면 거부됩니다.
- **다른 에이전트 리캡이 정말 필요할 때:** 사용자가 직접 요청한 경우에만 `--force-source`를 붙입니다. 여러 에이전트를 합칠 때는 `--source all`을 씁니다.
- **결과 표시:** 집계 결과에 `source=codex → "Codex Recap"`처럼 어느 기록을 읽었는지 찍히고, 에이전트는 이걸 확인한 뒤에 진행합니다.

## 구성

```
SKILL.md              스킬 진입점: 에이전트 확인 → 자기 파일로
AGENTS.md             AGENTS.md를 읽는 에이전트용 안내(Codex 등)
CLAUDE.md, GEMINI.md  폴더에서 실행할 때 자동으로 읽히는 파일 → agents/*.md
agents/               claude.md · codex.md · gemini.md (1단계: 집계 명령)
references/           workflow.md (2~5단계 공통) · schema.md (recap.json 형식)
scripts/              aggregate.mjs (집계) · render.mjs (HTML) · selftest.mjs
assets/template.html  페이지 디자인(세 가지 테마와 표지 포함)
examples/             예시 recap.json
```

동작 흐름:

```
aggregate.mjs  에이전트 기록 → out/recap-stats.json (숫자만)
      ↓  에이전트가 읽고 문구 작성 (references/workflow.md)
out/recap.json
render.mjs     recap.json + template.html → out/<에이전트>-recap.html
```

- 숫자는 전부 스크립트가 계산하고, 에이전트는 이름 짓기와 문장만 씁니다.
- 반복되는 자동화 프롬프트(같은 문장으로 시작하는 짧은 세션이 8개 이상)는 자동으로 감지해 비율 계산에서 뺍니다.
- 작업 유형은 키워드 분류라 추정치입니다.
- 글꼴은 페이지에 쓰인 글자만 Google Fonts에서 받아 HTML 안에 넣어서, 오프라인에서도 같은 글꼴로 보입니다(300KB 안팎). 받을 수 없으면 Google Fonts 링크로 대신합니다.

직접 확인:

```bash
node scripts/selftest.mjs
node scripts/render.mjs examples/recap.sample.json out/sample.html
```

## 포함되지 않는 것

- claude.ai, chatgpt.com, gemini.google.com 같은 웹·앱 대화. 로컬 디스크에 없어서 읽을 수 없습니다.
- 다른 PC의 기록.

## 개인정보

모든 집계는 로컬에서만 일어납니다. 네트워크 요청은 렌더링 때 글꼴을 받는 것뿐이고, Google Fonts에는 페이지에 쓰인 글자를 정렬한 낱글자 목록만 보냅니다(문장은 보내지 않음). 결과 HTML에는 프롬프트 일부가 인용될 수 있으니 공유 전에 확인하세요. `out/`은 `.gitignore`에 들어 있습니다.

## 배포용 zip 만들기 (관리자용)

```bash
git archive --format=zip --prefix=claude-recap/ -o claude-recap.zip HEAD
```

## License

MIT
