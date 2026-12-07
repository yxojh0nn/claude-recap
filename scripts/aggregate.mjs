#!/usr/bin/env node
// Aggregates one year of local AI coding-agent history into recap-stats.json.
// Usage: node aggregate.mjs [--source auto|claude|codex|gemini|all] [--year 2026] [--out recap-stats.json] [--home <dir>] [--force-source]
//   auto    (default) the agent running this script, detected from its environment
//   claude  ~/.claude/projects/**/*.jsonl            (Claude Code)
//   codex   ~/.codex/history.jsonl + sessions/**/*.jsonl (Codex CLI / app)
//   gemini  ~/.gemini/tmp/*/chats/*.jsonl|.json + logs.json, projects.json (Gemini CLI)
//   all     every source found, combined
// Reads only local files; writes one JSON file. Times use this machine's local timezone.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const YEAR = +arg('year', new Date().getFullYear());
const HOME = arg('home', os.homedir());
const OUT = arg('out', 'recap-stats.json');
const NAMES = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini' };
const SOURCE = resolveSource(arg('source', 'auto').toLowerCase(), detectAgents(process.env), argv.includes('--force-source'));

// Agents mark the shells they spawn. A nested agent (Codex started from Claude Code) inherits its parent's marks too.
export function detectAgents(env) {
  const found = [];
  if (env.CLAUDECODE === '1') found.push('claude');
  if (env.CODEX_THREAD_ID || env.CODEX_SESSION_ID || env.CODEX_SANDBOX || env.CODEX_SANDBOX_NETWORK_DISABLED || env.CODEX_CI) found.push('codex');
  if (env.GEMINI_CLI === '1') found.push('gemini');
  return found;
}
// Guard against recapping the wrong agent: an explicit source must be one of the agents actually running,
// unless the user asked for another agent's recap (--force-source).
function resolveSource(requested, running, force) {
  const fail = msg => { console.error(msg); process.exit(2); };
  if (requested !== 'auto' && requested !== 'all' && !NAMES[requested]) fail('--source must be auto, claude, codex, gemini or all');
  if (requested === 'auto') {
    if (running.length === 1) { console.log(`Detected agent: ${NAMES[running[0]]}`); return running[0]; }
    fail(running.length
      ? `Several agents found in this environment (${running.map(a => NAMES[a]).join(', ')}), probably one started inside another. Re-run with --source set to the agent you are: claude, codex or gemini.`
      : 'Could not tell which agent is running. Re-run with --source claude, codex or gemini (the agent you are), or --source all.');
  }
  if (requested !== 'all' && running.length && !running.includes(requested) && !force)
    fail(`--source ${requested} was requested, but this is running inside ${running.map(a => NAMES[a]).join(', ')}. ` +
      `Use --source ${running.length === 1 ? running[0] : 'auto'} for your own history. Only if the user explicitly asked for the ${NAMES[requested]} recap, re-run with --force-source.`);
  return requested;
}

const TASKS = [
  ['기획·설계', /기획|설계|명세|계획|아키텍|구조|방안|\bspec\b|\bplan\b|architecture/i],
  ['요약·학습 정리', /요약|정리|설명|시험|개념|레포트|풀이|퀴즈|summar|explain|quiz|study/i],
  ['리뷰·보안 점검', /리뷰|취약|보안|감사|점검|검토|review|audit|security/i],
  ['디자인·UI', /디자인|UI|UX|애니메이션|아이콘|로고|뱃지|design|animation|icon|logo/i],
  ['구현·수정·배포', /구현|수정|추가|제거|배포|마이그레이션|커밋|푸시|버그|오류|에러|빌드|적용|만들어|implement|fix|deploy|migrat|commit|push|bug|error|build|create/i],
];
const clip = (s, n) => String(s).replace(/\s+/g, ' ').trim().slice(0, n);
const inYear = at => at instanceof Date && !isNaN(at) && at.getFullYear() === YEAR;
const isHumanMsg = t => t.trim() && !(t.startsWith('<') && !t.includes('command-name')) && !t.startsWith('[Request interrupted');
const readLines = f => { try { return fs.readFileSync(f, 'utf8').split('\n'); } catch { return []; } };
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const parseLines = f => readLines(f).flatMap(l => { try { return l.trim() ? [JSON.parse(l)] : []; } catch { return []; } });
function listFiles(dir, ext, deep = true) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory() && deep) out.push(...listFiles(p, ext, true));
    else if (f.isFile() && f.name.endsWith(ext)) out.push(p);
  }
  return out;
}
const newTok = () => ({ total: 0, output: 0, cacheRead: 0, fresh: 0 });
const addTok = (t, fresh, cacheRead, output) => { t.fresh += fresh; t.cacheRead += cacheRead; t.output += output; t.total += fresh + cacheRead + output; };

// Every loader returns { sessions: [{ agent, project, msgs:[{at,text}], tok, models:{}, tools:{} }], memories: [] }.
// project is a working directory when known, else a stable label.

function loadClaude() {
  const root = path.join(HOME, '.claude', 'projects');
  const sessions = [], memories = [], seen = new Set();
  if (!fs.existsSync(root)) return { sessions, memories };
  const usage = (d, s) => {
    const u = d.message?.usage;
    if (d.type !== 'assistant' || !u || !inYear(new Date(d.timestamp))) return;
    const id = (d.message.id || '') + ':' + (d.requestId || d.uuid);
    if (seen.has(id)) return; // streamed responses repeat the same usage block
    seen.add(id);
    const o = u.output_tokens || 0;
    addTok(s.tok, (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0), u.cache_read_input_tokens || 0, o);
    const m = d.message.model;
    if (m && m !== '<synthetic>') s.models[m] = (s.models[m] || 0) + o;
  };
  for (const dirName of fs.readdirSync(root)) {
    const dir = path.join(root, dirName);
    if (!fs.statSync(dir).isDirectory()) continue;
    let cwd = null;
    for (const file of listFiles(dir, '.jsonl', false)) {
      const s = { agent: 'claude', project: dirName, msgs: [], tok: newTok(), models: {}, tools: {} };
      for (const d of parseLines(file)) {
        if (d.cwd && !cwd) cwd = d.cwd;
        usage(d, s);
        const at = new Date(d.timestamp);
        if (d.type === 'assistant' && inYear(at) && Array.isArray(d.message?.content))
          for (const x of d.message.content) if (x?.type === 'tool_use') s.tools[x.name] = (s.tools[x.name] || 0) + 1;
        if (d.type !== 'user' || d.isMeta || d.isSidechain || !inYear(at)) continue;
        const c = d.message?.content;
        const t = typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x?.type === 'text').map(x => x.text).join(' ') : '';
        if (isHumanMsg(t)) s.msgs.push({ at, text: clip(t, 200) });
      }
      // subagent transcripts live in <session-id>/ next to the session file
      for (const f of listFiles(path.join(dir, path.basename(file, '.jsonl')), '.jsonl')) for (const d of parseLines(f)) usage(d, s);
      sessions.push(s);
    }
    if (cwd) for (const s of sessions) if (s.project === dirName) s.project = cwd;
    for (const f of listFiles(path.join(dir, 'memory'), '.md', false))
      memories.push({ agent: 'claude', project: cwd || dirName, file: path.basename(f), text: fs.readFileSync(f, 'utf8').slice(0, 1500) });
  }
  return { sessions, memories };
}

function loadCodex() {
  const root = path.join(HOME, '.codex');
  const sessions = new Map(), memories = [];
  if (!fs.existsSync(root)) return { sessions: [], memories };
  const get = id => { if (!sessions.has(id)) sessions.set(id, { agent: 'codex', project: null, msgs: [], tok: newTok(), models: {}, tools: {}, typed: false }); return sessions.get(id); };
  const skip = t => !t.trim() || t.startsWith('<') || t.startsWith('The following is the Codex agent history') || t.startsWith('# AGENTS.md');

  // Rollout files: cwd, model, tool calls, tokens, and user messages when history.jsonl lacks them.
  for (const f of [...listFiles(path.join(root, 'sessions'), '.jsonl'), ...listFiles(path.join(root, 'archived_sessions'), '.jsonl')]) {
    let s = null, last = null, model = null;
    const fallbackMsgs = [];
    for (const d of parseLines(f)) {
      const p = d.payload || {};
      if (d.type === 'session_meta') { s = get(p.id || p.session_id || f); s.project ||= p.cwd; continue; }
      if (!s) s = get(f);
      const at = new Date(d.timestamp);
      if (d.type === 'turn_context') { s.project ||= p.cwd; model = p.model || model; }
      if (d.type === 'event_msg' && p.type === 'thread_settings_applied') model = p.thread_settings?.model || model;
      if (!inYear(at)) continue;
      if (d.type === 'response_item' && /function_call$|custom_tool_call$|local_shell_call$/.test(p.type || ''))
        s.tools[p.name || p.type] = (s.tools[p.name || p.type] || 0) + 1;
      if (d.type === 'event_msg' && p.type === 'token_count' && p.info?.total_token_usage) last = p.info.total_token_usage; // cumulative per session
      const text = p.type === 'user_message' ? p.message
        : p.type === 'item_completed' && p.item?.type === 'UserMessage' ? (p.item.content || []).map(x => x.text || '').join(' ') : null;
      if (d.type === 'event_msg' && text && !skip(text)) fallbackMsgs.push({ at, text: clip(text, 200) });
    }
    if (!s) continue;
    if (last) {
      const cached = last.cached_input_tokens || 0, out = last.output_tokens || 0;
      addTok(s.tok, Math.max(0, (last.input_tokens || 0) - cached), cached, out);
      if (model) s.models[model] = (s.models[model] || 0) + out;
    }
    s.fallback = (s.fallback || []).concat(fallbackMsgs);
  }

  // history.jsonl: every prompt the user typed, kept even after rollouts are pruned.
  for (const d of parseLines(path.join(root, 'history.jsonl'))) {
    const at = new Date((d.ts || 0) * 1000);
    if (!inYear(at) || skip(d.text || '')) continue;
    const s = get(d.session_id || 'unknown'); s.typed = true; s.msgs.push({ at, text: clip(d.text, 200) });
  }
  for (const s of sessions.values()) { if (!s.typed) s.msgs = s.fallback || []; s.msgs.sort((a, b) => a.at - b.at); delete s.fallback; delete s.typed; }

  // Optional: thread cwd from Codex's state DB (node:sqlite, Node 22.5+) for sessions whose rollout is gone.
  const db = listFiles(root, '.sqlite', false).find(f => /state_\d+\.sqlite$/.test(f));
  if (db) {
    try {
      const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
      const conn = new DatabaseSync(db, { readOnly: true });
      for (const r of conn.prepare('select id, cwd from threads').all()) if (sessions.has(r.id)) sessions.get(r.id).project ||= r.cwd;
      conn.close();
    } catch { /* older Node or schema change: projects stay unknown */ }
  }
  for (const s of sessions.values()) s.project ||= 'Codex (폴더 미상)';
  for (const f of listFiles(path.join(root, 'memories'), '.md', false))
    memories.push({ agent: 'codex', project: 'codex', file: path.basename(f), text: fs.readFileSync(f, 'utf8').slice(0, 1500) });
  return { sessions: [...sessions.values()], memories };
}

function loadGemini() {
  const root = path.join(HOME, '.gemini');
  const sessions = [], memories = [];
  const tmp = path.join(root, 'tmp');
  if (!fs.existsSync(tmp)) return { sessions, memories };
  // ~/.gemini/projects.json maps project paths to the short ids that name tmp/<id>; its exact shape varies, so search it.
  const registry = readJson(path.join(root, 'projects.json'));
  const projectPath = id => {
    let found = null;
    (function walk(o) {
      if (!o || typeof o !== 'object' || found) return;
      for (const [k, v] of Object.entries(o)) {
        if (v === id && /[\\/]/.test(k)) { found = k; return; }
        if (v && typeof v === 'object' && Object.values(v).includes(id)) { found = v.path || v.root || v.projectRoot || (/[\\/]/.test(k) ? k : null); if (found) return; }
        walk(v);
      }
    })(registry);
    return found;
  };
  // A chat is either a legacy single JSON object or (current) JSONL: a metadata line, message lines, and $set/$rewindTo/$patch lines.
  const readChat = f => {
    if (f.endsWith('.json')) { const c = readJson(f); return c && Array.isArray(c.messages) ? c : null; }
    const lines = parseLines(f);
    const meta = lines.find(l => l.sessionId && !l.type) || {};
    const byId = new Map();
    // shortcut: $rewindTo/$patch are ignored; rewound turns still happened, so they still count. Revisit if counts look inflated.
    for (const l of lines) if (l.type && l.timestamp) byId.set(l.id || byId.size, l);
    return { ...meta, messages: [...byId.values()] };
  };
  for (const dirName of fs.readdirSync(tmp)) {
    const dir = path.join(tmp, dirName);
    if (!fs.statSync(dir).isDirectory()) continue;
    const rootFile = path.join(dir, '.project_root');
    const project = projectPath(dirName) || (fs.existsSync(rootFile) ? fs.readFileSync(rootFile, 'utf8').trim() : `Gemini 프로젝트 ${dirName.slice(0, 8)}`);
    const covered = new Set();
    const chatFiles = [...listFiles(path.join(dir, 'chats'), '.json'), ...listFiles(path.join(dir, 'chats'), '.jsonl')];
    for (const f of chatFiles) {
      const chat = readChat(f);
      if (!chat) continue;
      const s = { agent: 'gemini', project, msgs: [], tok: newTok(), models: {}, tools: {} };
      covered.add(chat.sessionId);
      const subagent = chat.kind === 'subagent' || path.basename(path.dirname(f)) !== 'chats';
      for (const m of chat.messages) {
        const at = new Date(m.timestamp || chat.startTime);
        if (!inYear(at)) continue;
        const text = typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(x => x?.text || '').join(' ') : '';
        // subagent chats hold prompts written by the main agent, not the user: count their tokens only
        if (m.type === 'user' && !subagent && isHumanMsg(text) && !text.startsWith('/')) s.msgs.push({ at, text: clip(text, 200) });
        if (m.type === 'gemini') {
          const t = m.tokens || {};
          const cached = t.cached || 0, out = (t.output || 0) + (t.thoughts || 0);
          addTok(s.tok, Math.max(0, (t.input || 0) - cached) + (t.tool || 0), cached, out);
          if (m.model) s.models[m.model] = (s.models[m.model] || 0) + out;
          for (const c of m.toolCalls || []) s.tools[c.name] = (s.tools[c.name] || 0) + 1;
        }
      }
      sessions.push(s);
    }
    // logs.json has user prompts only; use it for sessions with no saved chat file.
    const bySession = {};
    for (const e of readJson(path.join(dir, 'logs.json')) || []) {
      const at = new Date(e.timestamp);
      if (e.type !== 'user' || covered.has(e.sessionId) || !inYear(at) || !isHumanMsg(e.message || '') || e.message.startsWith('/')) continue;
      (bySession[e.sessionId] ||= { agent: 'gemini', project, msgs: [], tok: newTok(), models: {}, tools: {} }).msgs.push({ at, text: clip(e.message, 200) });
    }
    sessions.push(...Object.values(bySession));
  }
  const ctx = path.join(root, 'GEMINI.md');
  if (fs.existsSync(ctx)) memories.push({ agent: 'gemini', project: 'global', file: 'GEMINI.md', text: fs.readFileSync(ctx, 'utf8').slice(0, 1500) });
  return { sessions, memories };
}

const LOADERS = { claude: loadClaude, codex: loadCodex, gemini: loadGemini };
const picked = SOURCE === 'all' ? Object.keys(LOADERS) : [SOURCE];
const loaded = picked.map(k => ({ k, ...LOADERS[k]() }));
const allSessions = loaded.flatMap(l => l.sessions);
const memories = loaded.flatMap(l => l.memories);
const found = loaded.filter(l => l.sessions.some(s => s.msgs.length)).map(l => l.k);
if (!found.length) {
  console.error(`No ${SOURCE === 'all' ? '' : NAMES[SOURCE] + ' '}history for ${YEAR} under ${HOME}. Try --source claude, codex or gemini, or another --year.`);
  process.exit(1);
}

// ---------- aggregate ----------
const sessions = allSessions.filter(s => s.msgs.length);
const prefixOf = t => t.slice(0, 24);
// Automation: many sessions opening with the same prompt prefix and only a few messages each.
const byPrefix = {};
for (const s of sessions) (byPrefix[prefixOf(s.msgs[0].text)] ||= []).push(s.msgs.length);
const autoPrefixes = new Set(Object.entries(byPrefix)
  .filter(([, n]) => n.length >= 8 && n.sort((a, b) => a - b)[n.length >> 1] <= 3).map(([p]) => p));

const projects = new Map();
const proj = key => {
  if (!projects.has(key)) projects.set(key, { key, name: path.basename(key) || key, agents: [], sessions: 0, messages: 0, autoMessages: 0, firstDate: null, lastDate: null, tokens: newTok(), prompts: [] });
  return projects.get(key);
};
const tools = {}, models = {}, tokens = newTok();
for (const s of allSessions) {
  const p = proj(s.project);
  if (!p.agents.includes(s.agent)) p.agents.push(s.agent);
  for (const k in s.tok) { p.tokens[k] += s.tok[k]; tokens[k] += s.tok[k]; }
  for (const [k, v] of Object.entries(s.tools)) tools[k] = (tools[k] || 0) + v;
  for (const [k, v] of Object.entries(s.models)) models[k] = (models[k] || 0) + v;
}

const hours = Array(24).fill(0), weekdays = Array(7).fill(0), months = {}, days = new Set(), taskCounts = {}, taskSamples = {}, automation = {}, byAgent = {};
let all = 0, direct = 0, night = 0, weekend = 0, unclassified = 0, first = null, last = null;
for (const s of sessions) {
  const p = proj(s.project);
  p.sessions++;
  byAgent[s.agent] ||= { sessions: 0, messages: 0 }; byAgent[s.agent].sessions++;
  for (const m of s.msgs) {
    all++; byAgent[s.agent].messages++;
    const h = m.at.getHours(), wd = (m.at.getDay() + 6) % 7, mo = m.at.getMonth() + 1, day = m.at.toLocaleDateString('sv-SE');
    hours[h]++; weekdays[wd]++; months[mo] = (months[mo] || 0) + 1; days.add(day);
    if (!first || m.at < first) first = m.at; if (!last || m.at > last) last = m.at;
    if (!p.firstDate || day < p.firstDate) p.firstDate = day;
    if (!p.lastDate || day > p.lastDate) p.lastDate = day;
    if (h >= 21 || h <= 2) night++;
    if (wd >= 5) weekend++;
    if (autoPrefixes.has(prefixOf(m.text))) {
      p.autoMessages++;
      (automation[prefixOf(m.text)] ||= { prefix: prefixOf(m.text), project: s.project, messages: 0 }).messages++;
      continue;
    }
    direct++; p.messages++;
    const cat = TASKS.find(([, re]) => re.test(m.text));
    if (!cat) { unclassified++; continue; }
    taskCounts[cat[0]] = (taskCounts[cat[0]] || 0) + 1;
    const list = (taskSamples[cat[0]] ||= []);
    if (list.length < 6 && m.text.length > 15) list.push(clip(m.text, 120));
  }
  if (!autoPrefixes.has(prefixOf(s.msgs[0].text)) && p.prompts.length < 8) p.prompts.push(clip(s.msgs[0].text, 140));
}

const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
const peakMonth = Object.entries(months).sort((a, b) => b[1] - a[1])[0] || ['0', 0];
const sessInfo = s => ({
  agent: s.agent, project: s.project,
  start: s.msgs[0].at.toISOString(), end: s.msgs.at(-1).at.toISOString(),
  spanHours: Math.round((s.msgs.at(-1).at - s.msgs[0].at) / 36e5 * 10) / 10,
  messages: s.msgs.length, tokens: s.tok.total, firstPrompt: clip(s.msgs[0].text, 160),
});
const human = sessions.filter(s => !autoPrefixes.has(prefixOf(s.msgs[0].text)));

const stats = {
  meta: {
    year: YEAR, source: SOURCE, agentsFound: found,
    assistant: SOURCE === 'all' ? (found.length === 1 ? NAMES[found[0]] : 'AI') : NAMES[SOURCE],
    generatedAt: new Date().toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    range: [first.toLocaleDateString('sv-SE'), last.toLocaleDateString('sv-SE')],
    note: 'Local agent history only. Web/app chats (claude.ai, chatgpt.com, gemini.google.com) are not on disk and are not included.',
  },
  totals: {
    messages: all, directMessages: direct, autoMessages: all - direct, sessions: sessions.length, activeDays: days.size,
    toolCalls: Object.values(tools).reduce((a, b) => a + b, 0), nightShare: pct(night, all), weekendShare: pct(weekend, all),
    peakMonth: { month: +peakMonth[0], messages: peakMonth[1], share: pct(peakMonth[1], all) },
  },
  byAgent,
  hours, weekdays, weekdayOrder: 'Mon..Sun', months,
  topTools: Object.entries(tools).sort((a, b) => b[1] - a[1]).slice(0, 10),
  automation: Object.values(automation),
  tasks: { counts: taskCounts, classified: direct - unclassified, unclassified, samples: taskSamples },
  projects: [...projects.values()].filter(p => p.sessions || p.tokens.total).sort((a, b) => b.messages - a.messages),
  longestSessions: [...human].sort((a, b) => b.msgs.length - a.msgs.length).slice(0, 8).map(sessInfo),
  tokenSessions: [...sessions].sort((a, b) => b.tok.total - a.tok.total).slice(0, 5).map(sessInfo),
  tokens: { ...tokens, byModelOutput: models },
  memories,
};

fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(stats, null, 1));
console.log(`Wrote ${OUT}: source=${SOURCE} → "${stats.meta.assistant} Recap" [${found.join("+")}]: ${all} messages, ${sessions.length} sessions, ${days.size} active days, ${(tokens.total / 1e8).toFixed(2)}억 tokens.`);
