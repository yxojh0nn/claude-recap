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

fs.rmSync(tmp, { recursive: true, force: true });
console.log('selftest ok');
