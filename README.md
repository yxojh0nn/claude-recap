# claude-recap

내 Claude Code 사용 기록으로 만드는 **Spotify Wrapped 스타일 연말 리캡**. 인스타그램 스토리처럼 넘겨 보는 애니메이션 카드 한 페이지가 나옵니다.

A Claude Code skill that turns your local Claude Code history into a Spotify Wrapped–style, swipeable story page.

| 카드 | 내용 |
|---|---|
| 시작 | Claude 스파크 애니메이션 |
| 01 | 총 메시지·세션·활동일, 시간대·요일 차트 |
| 02 | TOP 3 관심사와 비율 |
| 03 | 가장 많이 부탁한 작업 유형 TOP 3 |
| 04 | 가장 길게 파고든 주제와 결정적 순간 |
| 05 | 나의 Claude 사용 페르소나 + 한 줄 총평 |
| 06 | 내년의 나에게 Claude가 건네는 한마디 |
| 07 | 토큰 사용량, 프로젝트별 비율 |
| 공유 | 핵심 수치 요약 카드 + 텍스트 복사 |

탭·스와이프로 넘기고, 꾹 누르면 멈추고, 7초마다 자동으로 넘어갑니다.

## 설치

Node.js 18 이상이 필요합니다.

```bash
git clone https://github.com/yxojh0nn/claude-recap ~/.claude/skills/claude-recap
```

Windows PowerShell:

```powershell
git clone https://github.com/yxojh0nn/claude-recap "$env:USERPROFILE\.claude\skills\claude-recap"
```

## 사용

Claude Code에서:

```
/claude-recap
/claude-recap 2025
```

Claude가 기록을 집계하고, 실제 프롬프트와 메모리를 읽어 카드 문구를 쓴 뒤 HTML 페이지를 만들어 줍니다. Artifact 발행이 가능한 환경이면 비공개 링크로, 아니면 HTML 파일로 받습니다.

### 다른 AI 에이전트에서 쓰기 (Codex, Gemini CLI 등)

실행한 에이전트 **자기 자신의 기록**으로 리캡을 만듭니다. 순서는 [AGENTS.md](AGENTS.md)에 있고, Codex는 `AGENTS.md`를, Gemini CLI는 `GEMINI.md`(→ `AGENTS.md`)를 자동으로 읽습니다.

```bash
git clone https://github.com/yxojh0nn/claude-recap
cd claude-recap
codex "올해 리캡 만들어줘"     # Codex 기록 → "Codex Recap"
gemini                        # Gemini 기록 → "Gemini Recap"
```

| 에이전트 | 읽는 기록 |
|---|---|
| Claude Code | `~/.claude/projects` |
| Codex | `~/.codex/history.jsonl`, `~/.codex/sessions` |
| Gemini CLI | `~/.gemini/tmp/*/chats`, `logs.json` |

에이전트마다 색과 표지가 다릅니다: Claude는 코랄 스파크, Codex는 그래파이트·민트 터미널(명령어가 타이핑되는 표지), Gemini는 밤하늘·블루바이올렛(서로를 도는 쌍둥이 별 표지).

여러 에이전트를 합친 리캡은 `node scripts/aggregate.mjs --source all`. 결과는 `out/claude-recap.html`에 생깁니다.

## 어떻게 동작하나

```
scripts/aggregate.mjs   ~/.claude/projects 기록 → recap-stats.json (숫자만)
        ↓  Claude가 읽고 문구 작성 (references/schema.md)
recap.json
scripts/render.mjs      recap.json + assets/template.html → claude-recap.html
```

- 숫자는 전부 스크립트가 계산합니다. Claude는 이름 짓기와 문장만 씁니다.
- 반복되는 자동화 프롬프트(같은 문장으로 시작하는 짧은 세션이 8개 이상)는 자동으로 감지해 비율 계산에서 뺍니다.
- 작업 유형은 키워드 분류라 추정치입니다.
- 글꼴(Black Han Sans, IBM Plex Sans KR, IBM Plex Mono)은 페이지에 쓰인 글자만 Google Fonts에서 받아 HTML 안에 넣습니다. 그래서 오프라인에서도 같은 글꼴로 보이고 파일은 300KB 안팎입니다. 받을 수 없으면 Google Fonts 링크로 대신합니다(`--no-fonts`로 끌 수 있음).

손으로 직접 렌더링해 보려면:

```bash
node scripts/render.mjs examples/recap.sample.json sample.html
node scripts/selftest.mjs
```

## 포함되지 않는 것

- claude.ai, chatgpt.com, gemini.google.com 같은 웹·앱 대화. 로컬 디스크에 없어서 읽을 수 없습니다.
- 다른 PC의 Claude Code 기록.

## 개인정보

모든 집계는 로컬에서만 일어납니다. 네트워크 요청은 렌더링 때 글꼴을 받는 것뿐이고, Google Fonts에는 페이지에 쓰인 글자를 정렬한 낱글자 목록만 보냅니다(문장은 보내지 않음). 결과 HTML에는 프롬프트 일부가 인용될 수 있으니 공유 전에 한 번 확인하세요. `recap-stats.json`, `recap.json`, 결과 HTML은 `.gitignore`에 들어 있습니다.

## License

MIT
