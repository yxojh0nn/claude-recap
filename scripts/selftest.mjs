#!/usr/bin/env node
// Self-check: renders the sample, then confirms the page carries the data and no placeholders, and that bad input is rejected.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-recap-'));
const out = path.join(tmp, 'out.html');
const render = path.join(here, 'render.mjs');
const sample = path.join(here, '..', 'examples', 'recap.sample.json');

// --no-fonts keeps the test offline; font embedding is exercised by a normal render.
execFileSync(process.execPath, [render, sample, out, '--no-fonts']);
const html = fs.readFileSync(out, 'utf8');
assert.ok(html.startsWith('<!doctype html>'), 'standalone output needs a doctype');
assert.ok(!html.includes('__RECAP_DATA__') && !html.includes('__YEAR__'), 'placeholders left in output');
assert.ok(html.includes('<title>Claude Recap 2026</title>'), 'title not filled');
const json = html.match(/<script type="application\/json" id="recap-data">([\s\S]*?)<\/script>/)[1];
assert.equal(JSON.parse(json).persona.verdict, JSON.parse(fs.readFileSync(sample, 'utf8')).persona.verdict);

const bad = path.join(tmp, 'bad.json');
fs.writeFileSync(bad, JSON.stringify({ year: 2026 }));
assert.throws(() => execFileSync(process.execPath, [render, bad, path.join(tmp, 'x.html'), '--no-fonts'], { stdio: 'pipe' }));

const tricky = JSON.parse(fs.readFileSync(sample, 'utf8'));
tricky.persona.verdict = '</script><script>alert(1)</script>';
const trickyPath = path.join(tmp, 'tricky.json');
fs.writeFileSync(trickyPath, JSON.stringify(tricky));
execFileSync(process.execPath, [render, trickyPath, out, '--no-fonts']);
assert.ok(!fs.readFileSync(out, 'utf8').includes('</script><script>alert'), 'data can break out of its script tag');

// Assistant name flows into the title.
tricky.assistant = 'Codex';
fs.writeFileSync(trickyPath, JSON.stringify(tricky));
execFileSync(process.execPath, [render, trickyPath, out, '--no-fonts']);
assert.ok(fs.readFileSync(out, 'utf8').includes('<title>Codex Recap 2026</title>'), 'assistant name not in title');

// Each source is read from its own folder: fake home with one Codex and one Gemini session.
const home = path.join(tmp, 'home');
const w = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const ts = Date.parse('2026-03-04T10:00:00Z');
w(path.join(home, '.codex', 'history.jsonl'), [
  { session_id: 'c1', ts: ts / 1000, text: '로그인 버그 고쳐줘' },
  { session_id: 'c1', ts: ts / 1000 + 60, text: '테스트도 추가해줘' },
].map(x => JSON.stringify(x)).join('\n'));
w(path.join(home, '.codex', 'sessions', '2026', '03', '04', 'rollout-c1.jsonl'), [
  { timestamp: '2026-03-04T10:00:00Z', type: 'session_meta', payload: { id: 'c1', cwd: '/work/shop' } },
  { timestamp: '2026-03-04T10:00:01Z', type: 'turn_context', payload: { cwd: '/work/shop', model: 'gpt-test' } },
  { timestamp: '2026-03-04T10:00:02Z', type: 'response_item', payload: { type: 'function_call', name: 'shell' } },
  { timestamp: '2026-03-04T10:00:03Z', type: 'event_msg', payload: { type: 'token_count', info: { total_token_usage: { input_tokens: 1000, cached_input_tokens: 600, output_tokens: 50 } } } },
].map(x => JSON.stringify(x)).join('\n'));
w(path.join(home, '.gemini', 'tmp', 'abc123', '.project_root'), '/work/blog');
w(path.join(home, '.gemini', 'tmp', 'abc123', 'chats', 'session-1.json'), JSON.stringify({ sessionId: 'g1', startTime: '2026-05-01T09:00:00Z', messages: [
  { type: 'user', timestamp: '2026-05-01T09:00:00Z', content: '블로그 글 요약해줘' },
  { type: 'gemini', timestamp: '2026-05-01T09:00:05Z', content: 'ok', model: 'gemini-test', tokens: { input: 500, cached: 200, output: 40, thoughts: 10 }, toolCalls: [{ name: 'read_file' }] },
] }));
const agg = path.join(here, 'aggregate.mjs');
const run = src => { const o = path.join(tmp, src + '.json'); execFileSync(process.execPath, [agg, '--source', src, '--year', '2026', '--home', home, '--out', o], { stdio: 'pipe' }); return JSON.parse(fs.readFileSync(o, 'utf8')); };
const cx = run('codex');
assert.equal(cx.meta.assistant, 'Codex');
assert.equal(cx.totals.messages, 2);
assert.equal(cx.projects[0].key, '/work/shop');
assert.deepEqual([cx.tokens.cacheRead, cx.tokens.fresh, cx.tokens.output], [600, 400, 50]);
const gm = run('gemini');
assert.equal(gm.meta.assistant, 'Gemini');
assert.equal(gm.totals.messages, 1);
assert.equal(gm.projects[0].key, '/work/blog');
assert.deepEqual([gm.tokens.cacheRead, gm.tokens.fresh, gm.tokens.output], [200, 300, 50]);
const both = run('all');
assert.deepEqual(both.meta.agentsFound.sort(), ['codex', 'gemini']);
assert.equal(both.totals.messages, 3);
assert.throws(() => run('claude'), 'claude source should fail with no Claude history');

fs.rmSync(tmp, { recursive: true, force: true });
console.log('selftest ok');
