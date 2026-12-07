#!/usr/bin/env node
// Aggregates one year of local Claude Code history (~/.claude/projects/**/*.jsonl) into recap-stats.json.
// Usage: node aggregate.mjs [--year 2026] [--out recap-stats.json] [--root <projects dir>]
// Reads only local files; writes one JSON file. Times use this machine's local timezone.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const YEAR = +arg('year', new Date().getFullYear());
const ROOT = arg('root', path.join(os.homedir(), '.claude', 'projects'));
const OUT = arg('out', 'recap-stats.json');

if (!fs.existsSync(ROOT)) { console.error(`No Claude Code history at ${ROOT}`); process.exit(1); }

const TASKS = [
  ['기획·설계', /기획|설계|명세|계획|아키텍|구조|방안|\bspec\b|\bplan\b|architecture/i],
  ['요약·학습 정리', /요약|정리|설명|시험|개념|레포트|풀이|퀴즈|summar|explain|quiz|study/i],
  ['리뷰·보안 점검', /리뷰|취약|보안|감사|점검|검토|review|audit|security/i],
  ['디자인·UI', /디자인|UI|UX|애니메이션|아이콘|로고|뱃지|design|animation|icon|logo/i],
  ['구현·수정·배포', /구현|수정|추가|제거|배포|마이그레이션|커밋|푸시|버그|오류|에러|빌드|적용|만들어|implement|fix|deploy|migrat|commit|push|bug|error|build|create/i],
];
const clip = (s, n) => s.replace(/\s+/g, ' ').trim().slice(0, n);
const inYear = ts => ts && new Date(ts).getFullYear() === YEAR;
const userText = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x?.type === 'text').map(x => x.text).join(' ') : '';
const isHumanMsg = t => t.trim() && !(t.startsWith('<') && !t.includes('command-name')) && !t.startsWith('[Request interrupted');

function readLines(file) {
  try { return fs.readFileSync(file, 'utf8').split('\n'); } catch { return []; }
}
function listJsonl(dir, deep) {
  const out = [];
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory() && deep) out.push(...listJsonl(p, true));
    else if (f.isFile() && f.name.endsWith('.jsonl')) out.push(p);
  }
  return out;
}

const seenMsg = new Set();
const tokens = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0, byModelOutput: {} };
const tools = {};
function addUsage(d, acc) {
  const u = d.message?.usage;
  if (d.type !== 'assistant' || !u || !inYear(d.timestamp)) return;
  const id = (d.message.id || '') + ':' + (d.requestId || d.uuid);
  if (seenMsg.has(id)) return; // streamed responses repeat the same usage block
  seenMsg.add(id);
  const i = u.input_tokens || 0, cw = u.cache_creation_input_tokens || 0, cr = u.cache_read_input_tokens || 0, o = u.output_tokens || 0;
  tokens.input += i; tokens.cacheWrite += cw; tokens.cacheRead += cr; tokens.output += o;
  const m = d.message.model || 'unknown';
  if (m !== '<synthetic>') tokens.byModelOutput[m] = (tokens.byModelOutput[m] || 0) + o;
  acc.total += i + cw + cr + o; acc.output += o; acc.cacheRead += cr; acc.fresh += i + cw;
}

const sessions = [];
const projects = new Map();
const memories = [];

for (const dirName of fs.readdirSync(ROOT)) {
  const dir = path.join(ROOT, dirName);
  if (!fs.statSync(dir).isDirectory()) continue;
  const proj = { key: dirName, cwd: null, sessions: 0, messages: 0, autoMessages: 0, firstDate: null, lastDate: null, tokens: { total: 0, output: 0, cacheRead: 0, fresh: 0 }, prompts: [] };

  for (const file of listJsonl(dir, false)) {
    const s = { project: dirName, msgs: [], tok: { total: 0, output: 0, cacheRead: 0, fresh: 0 } };
    for (const line of readLines(file)) {
      let d; try { d = JSON.parse(line); } catch { continue; }
      if (d.cwd && !proj.cwd) proj.cwd = d.cwd;
      addUsage(d, s.tok);
      if (d.type === 'assistant' && inYear(d.timestamp) && Array.isArray(d.message?.content))
        for (const x of d.message.content) if (x?.type === 'tool_use') tools[x.name] = (tools[x.name] || 0) + 1;
      if (d.type !== 'user' || d.isMeta || d.isSidechain || !inYear(d.timestamp)) continue;
      const t = userText(d.message?.content);
      if (!isHumanMsg(t)) continue;
      s.msgs.push({ at: new Date(d.timestamp), text: clip(t, 200) });
    }
    // subagent transcripts live in <session-id>/ next to the session file
    const sub = path.join(dir, path.basename(file, '.jsonl'));
    if (fs.existsSync(sub) && fs.statSync(sub).isDirectory())
      for (const f of listJsonl(sub, true)) for (const line of readLines(f)) { try { addUsage(JSON.parse(line), s.tok); } catch {} }
    for (const k in s.tok) proj.tokens[k] += s.tok[k];
    if (s.msgs.length) sessions.push(s);
  }

  const memDir = path.join(dir, 'memory');
  if (fs.existsSync(memDir))
    for (const f of fs.readdirSync(memDir).filter(f => f.endsWith('.md')))
      memories.push({ project: dirName, file: f, text: fs.readFileSync(path.join(memDir, f), 'utf8').slice(0, 1500) });

  projects.set(dirName, proj);
}

// Automation: many sessions opening with the same prompt prefix and only a few messages each.
const prefixOf = t => t.slice(0, 24);
const byPrefix = {};
for (const s of sessions) { const p = prefixOf(s.msgs[0].text); (byPrefix[p] ||= []).push(s.msgs.length); }
const autoPrefixes = new Set(Object.entries(byPrefix)
  .filter(([, n]) => n.length >= 8 && n.sort((a, b) => a - b)[n.length >> 1] <= 3).map(([p]) => p));

const hours = Array(24).fill(0), weekdays = Array(7).fill(0), months = {}, days = new Set(), taskCounts = {}, taskSamples = {};
const automation = {};
let all = 0, direct = 0, night = 0, weekend = 0, unclassified = 0, first = null, last = null;
for (const s of sessions) {
  const proj = projects.get(s.project);
  proj.sessions++;
  for (const m of s.msgs) {
    all++;
    const h = m.at.getHours(), wd = (m.at.getDay() + 6) % 7, mo = m.at.getMonth() + 1;
    hours[h]++; weekdays[wd]++; months[mo] = (months[mo] || 0) + 1;
    const day = m.at.toLocaleDateString('sv-SE'); days.add(day);
    if (!first || m.at < first) first = m.at; if (!last || m.at > last) last = m.at;
    proj.firstDate = !proj.firstDate || day < proj.firstDate ? day : proj.firstDate;
    proj.lastDate = !proj.lastDate || day > proj.lastDate ? day : proj.lastDate;
    if (h >= 21 || h <= 2) night++;
    if (wd >= 5) weekend++;
    if (autoPrefixes.has(prefixOf(m.text))) {
      proj.autoMessages++;
      const a = (automation[prefixOf(m.text)] ||= { prefix: prefixOf(m.text), project: s.project, messages: 0 }); a.messages++;
      continue;
    }
    direct++; proj.messages++;
    const cat = TASKS.find(([, re]) => re.test(m.text));
    if (!cat) { unclassified++; continue; }
    taskCounts[cat[0]] = (taskCounts[cat[0]] || 0) + 1;
    const list = (taskSamples[cat[0]] ||= []);
    if (list.length < 6 && m.text.length > 15) list.push(clip(m.text, 120));
  }
  const fp = s.msgs[0].text;
  if (!autoPrefixes.has(prefixOf(fp)) && proj.prompts.length < 8) proj.prompts.push(clip(fp, 140));
}

const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
const peakMonth = Object.entries(months).sort((a, b) => b[1] - a[1])[0] || ['0', 0];
const sessInfo = s => ({
  project: projects.get(s.project).cwd || s.project,
  start: s.msgs[0].at.toISOString(), end: s.msgs.at(-1).at.toISOString(),
  spanHours: Math.round((s.msgs.at(-1).at - s.msgs[0].at) / 36e5 * 10) / 10,
  messages: s.msgs.length, tokens: s.tok.total, firstPrompt: clip(s.msgs[0].text, 160),
});
const human = sessions.filter(s => !autoPrefixes.has(prefixOf(s.msgs[0].text)));
const totalTokens = tokens.input + tokens.cacheWrite + tokens.cacheRead + tokens.output;

const stats = {
  meta: { year: YEAR, generatedAt: new Date().toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    range: first ? [first.toLocaleDateString('sv-SE'), last.toLocaleDateString('sv-SE')] : null,
    note: 'Local Claude Code history only. claude.ai web/app chats are not on disk and are not included.' },
  totals: { messages: all, directMessages: direct, autoMessages: all - direct, sessions: sessions.length, activeDays: days.size,
    toolCalls: Object.values(tools).reduce((a, b) => a + b, 0), nightShare: pct(night, all), weekendShare: pct(weekend, all),
    peakMonth: { month: +peakMonth[0], messages: peakMonth[1], share: pct(peakMonth[1], all) } },
  hours, weekdays, weekdayOrder: 'Mon..Sun', months,
  topTools: Object.entries(tools).sort((a, b) => b[1] - a[1]).slice(0, 10),
  automation: Object.values(automation),
  tasks: { counts: taskCounts, classified: direct - unclassified, unclassified, samples: taskSamples },
  projects: [...projects.values()].filter(p => p.sessions || p.tokens.total)
    .map(p => ({ ...p, name: path.basename(p.cwd || p.key) }))
    .sort((a, b) => b.messages - a.messages),
  longestSessions: [...human].sort((a, b) => b.msgs.length - a.msgs.length).slice(0, 8).map(sessInfo),
  tokenSessions: [...sessions].sort((a, b) => b.tok.total - a.tok.total).slice(0, 5).map(sessInfo),
  tokens: { total: totalTokens, ...tokens },
  memories,
};

fs.writeFileSync(OUT, JSON.stringify(stats, null, 1));
console.log(`Wrote ${OUT}: ${all} messages, ${sessions.length} sessions, ${days.size} active days, ${(totalTokens / 1e8).toFixed(1)}억 tokens.`);
