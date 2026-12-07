#!/usr/bin/env node
// Fills assets/template.html with a recap.json (schema: references/schema.md) and writes one self-contained HTML page.
// Usage: node render.mjs recap.json [claude-recap.html]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [, , input, output = 'claude-recap.html'] = process.argv;
if (!input) { console.error('Usage: node render.mjs recap.json [out.html]'); process.exit(1); }

const data = JSON.parse(fs.readFileSync(input, 'utf8'));
const errors = validate(data);
if (errors.length) { console.error('recap.json is not valid:\n- ' + errors.join('\n- ')); process.exit(1); }

const here = path.dirname(fileURLToPath(import.meta.url));
const template = fs.readFileSync(path.join(here, '..', 'assets', 'template.html'), 'utf8');
// Keep the JSON inert inside <script>: no "</script>" breakout, no JS line separators.
const LINE_SEPS = new RegExp('[' + String.fromCharCode(0x2028, 0x2029) + ']', 'g');
const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(LINE_SEPS, c => '\\u' + c.charCodeAt(0).toString(16));
const html = template.replace('__YEAR__', () => String(data.year)).replace('__RECAP_DATA__', () => json);
fs.writeFileSync(output, html);
console.log(`Wrote ${output}`);

export function validate(d) {
  const e = [];
  const need = (obj, keys, where) => keys.forEach(k => { if (obj?.[k] == null || obj[k] === '') e.push(`${where}.${k} is missing`); });
  need(d, ['year', 'intro', 'overview', 'interests', 'tasks', 'moment', 'persona', 'letter', 'tokens', 'share'], 'recap');
  if (e.length) return e;
  need(d.intro, ['sub'], 'intro');
  need(d.overview, ['messages', 'stats', 'peakLabel', 'hours', 'weekdays', 'foot'], 'overview');
  if (d.overview.hours?.length !== 24) e.push('overview.hours must have 24 numbers (0h..23h)');
  if (d.overview.weekdays?.length !== 7) e.push('overview.weekdays must have 7 numbers (Mon..Sun)');
  if (d.overview.stats?.length !== 4) e.push('overview.stats must have 4 items');
  if (!(d.interests.items?.length >= 1 && d.interests.items.length <= 3)) e.push('interests.items must have 1-3 items');
  if (d.interests.items?.reduce((a, x) => a + x.pct, 0) > 100) e.push('interests.items pct must add up to 100 or less');
  if (!(d.tasks.items?.length >= 1 && d.tasks.items.length <= 3)) e.push('tasks.items must have 1-3 items');
  need(d.moment, ['bigNumber', 'title', 'body'], 'moment');
  need(d.persona, ['name', 'body', 'tags', 'verdict'], 'persona');
  need(d.letter, ['paragraphs'], 'letter');
  need(d.tokens, ['total', 'cacheRead', 'output', 'projects'], 'tokens');
  need(d.share, ['tiles', 'text'], 'share');
  if (d.share.tiles?.length % 2) e.push('share.tiles must have an even number of items (2-column grid)');
  return e;
}
