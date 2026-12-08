#!/usr/bin/env node
// Fills assets/template.html with a recap.json (schema: references/schema.md) and writes one self-contained HTML page.
// Usage: node render.mjs recap.json [claude-recap.html] [--no-fonts] [--artifact]
// --artifact: output for an Artifact publish (no doctype; the host adds the page skeleton).
// Fonts: downloads only the glyphs the page uses from Google Fonts and embeds them, so the page looks the same offline.
// With --no-fonts, or when the download fails, the page keeps the Google Fonts <link> instead.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const noFonts = args.includes('--no-fonts');
const [input, output = 'claude-recap.html'] = args.filter(a => !a.startsWith('--'));
if (!input) { console.error('Usage: node render.mjs recap.json [out.html] [--no-fonts] [--artifact]'); process.exit(1); }

const data = JSON.parse(fs.readFileSync(input, 'utf8'));
const errors = validate(data);
if (errors.length) { console.error('recap.json is not valid:\n- ' + errors.join('\n- ')); process.exit(1); }

const here = path.dirname(fileURLToPath(import.meta.url));
const template = fs.readFileSync(path.join(here, '..', 'assets', 'template.html'), 'utf8');
// Keep the JSON inert inside <script>: no "</script>" breakout, no JS line separators.
const LINE_SEPS = new RegExp('[' + String.fromCharCode(0x2028, 0x2029) + ']', 'g');
const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(LINE_SEPS, c => '\\u' + c.charCodeAt(0).toString(16));
const assistant = String(data.assistant || 'Claude').replace(/[<>&"]/g, '');
let html = template.replace('__ASSISTANT__', () => assistant).replace('__YEAR__', () => String(data.year)).replace('__RECAP_DATA__', () => json);

const FONT_LINK = /<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)">/;
if (!noFonts) {
  try {
    const css = await embedFonts(html.match(FONT_LINK)[1], glyphs(template, data));
    html = html.replace(/<link rel="preconnect"[^>]*>\n?/, '').replace(FONT_LINK, () => `<style>${css}</style>`);
    console.log(`Embedded fonts (${Math.round(css.length / 1024)} KB)`);
  } catch (e) {
    console.warn(`Could not embed fonts, keeping the Google Fonts link (${e.message}). The page needs internet to show its fonts.`);
  }
}
// A standalone file needs a doctype (else quirks mode); an Artifact publish adds its own skeleton.
if (!args.includes('--artifact')) html = '<!doctype html>\n' + html;
fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
fs.writeFileSync(output, html);
console.log(`Wrote ${output}`);

// Every character the page can show: the data, the template's own labels, digits for count-ups.
// Sent to Google Fonts as a sorted set of single characters, never as readable text.
function glyphs(tpl, d) {
  const strings = [tpl, '0123456789.,%+억만'];
  (function walk(v) { if (typeof v === 'string') strings.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(d);
  return [...new Set([...strings.join('')].filter(c => c >= ' '))].sort().join('');
}

async function embedFonts(cssUrl, text) {
  // A current Chrome user agent makes Google Fonts answer with woff2.
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' };
  const res = await fetch(cssUrl + '&text=' + encodeURIComponent(text), { headers });
  if (!res.ok) throw new Error(`Google Fonts CSS ${res.status}`);
  let css = await res.text();
  const urls = [...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)'"]+/g) || [])];
  if (!urls.length) throw new Error('no font files in CSS');
  for (const u of urls) {
    const f = await fetch(u, { headers });
    if (!f.ok) throw new Error(`font file ${f.status}`);
    const b64 = Buffer.from(await f.arrayBuffer()).toString('base64');
    css = css.split(u).join(`data:font/woff2;base64,${b64}`);
  }
  return css;
}

export function validate(d) {
  const e = [];
  const need = (obj, keys, where) => keys.forEach(k => { if (obj?.[k] == null || obj[k] === '') e.push(`${where}.${k} is missing`); });
  need(d, ['year', 'intro', 'overview', 'interests', 'tasks', 'moment', 'persona', 'letter', 'tokens', 'share'], 'recap');
  if (e.length) return e;
  if (d.lang != null && !['ko', 'en'].includes(d.lang)) e.push('lang must be "ko" or "en"');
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
