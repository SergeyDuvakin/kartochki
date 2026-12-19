#!/usr/bin/env node
// Builds the single «Антон» pixel-art set from anton-palette.hex.
// --check fails if committed SVGs use a colour outside that palette.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const hexLines = readFileSync(join(root, 'tools/art/anton-palette.hex'), 'utf8')
  .split(/\s+/).map(s => s.trim().toLowerCase()).filter(Boolean);
const palette = new Set(hexLines.map(h => '#' + h));
const C = Object.fromEntries(hexLines.map(h => [h, '#' + h.toUpperCase()]));

function svg(w, h, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" aria-hidden="true">\n${body}\n</svg>\n`;
}
function paint(rows, map) {
  const h = rows.length, w = rows[0].length;
  let out = '';
  for (let y = 0; y < h; y++) {
    if (rows[y].length !== w) throw new Error('ragged pixel row ' + y);
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch === '.' || ch === ' ') continue;
      const fill = map[ch];
      if (!fill) throw new Error('unknown pixel ' + ch);
      out += `  <rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>\n`;
    }
  }
  return svg(w, h, out.trimEnd());
}
function tile(w, h, fn) {
  let out = '';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fill = fn(x, y);
    if (fill) out += `  <rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>\n`;
  }
  return svg(w, h, out.trimEnd());
}

const stone = tile(32, 16, (x, y) => {
  const mortar = y === 0 || y === 8 || (y < 8 ? x === 0 || x === 16 : x === 8 || x === 24);
  if (mortar) return C['141216'];
  if (y === 1 || y === 9) return C['2a2730'];
  return ((x + y) % 5 === 0) ? C['222026'] : C['1b191d'];
});

const banner = paint([
  'bbbbbbbbbbbbbbbb',
  'b..............b',
  '.cccccccccccccc.',
  '.cwwwwwwwwwwwwc.',
  '.cw..........wc.',
  '.cw...rrrr...wc.',
  '.cw..rrssrr..wc.',
  '.cw..rssssr..wc.',
  '.cw..rrssrr..wc.',
  '.cw...rrrr...wc.',
  '.cw..........wc.',
  '.cwwwwwwwwwwwwc.',
  '..cccccccccccc..',
  '...cccccccccc...',
  '....cccccccc....',
  '.....cccccc.....',
], {
  b: C['6b5036'],
  c: C['e5d2ab'],
  w: C['f2e4c9'],
  r: C['7c3531'],
  s: C['c8c2b4'],
});

const gem = paint([
  '..aa..',
  '.adda.',
  'adddda',
  '.adda.',
  '..aa..',
], { a: C['a68255'], d: C['d9bd8c'] });

const iconPlus = paint([
  '................',
  '......dddd......',
  '......dddd......',
  '......dddd......',
  '..dddddddddddd..',
  '..dddddddddddd..',
  '..dddddddddddd..',
  '..dddddddddddd..',
  '......dddd......',
  '......dddd......',
  '......dddd......',
  '................',
], { d: C['f2e4c9'] });

const iconSearch = paint([
  '................',
  '....dddddd......',
  '...dd....dd.....',
  '..dd......dd....',
  '..d........d....',
  '..d........d....',
  '..dd......dd....',
  '...dd....dd.....',
  '....dddddd.aa...',
  '..........aaa...',
  '...........aaa..',
  '............aa..',
], { d: C['f2e4c9'], a: C['d9bd8c'] });

const iconMore = paint([
  '................',
  '................',
  '..dd...dd...dd..',
  '..dd...dd...dd..',
  '..dd...dd...dd..',
  '................',
  '................',
], { d: C['f2e4c9'] });

const files = {
  'assets/anton/stone.svg': stone,
  'assets/anton/banner.svg': banner,
  'assets/anton/gem.svg': gem,
  'assets/anton/icon-plus.svg': iconPlus,
  'assets/anton/icon-search.svg': iconSearch,
  'assets/anton/icon-more.svg': iconMore,
};

function coloursIn(text) {
  return [...text.matchAll(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)].map(m => {
    const h = m[0].toLowerCase();
    if (h.length === 4) return '#' + [...h.slice(1)].map(c => c + c).join('');
    return h;
  });
}
function check(text, name) {
  const bad = coloursIn(text).filter(h => !palette.has(h));
  if (bad.length) {
    console.error(name + ' uses colours outside anton-palette.hex: ' + [...new Set(bad)].join(', '));
    process.exitCode = 1;
  }
  if (!/shape-rendering="crispEdges"/.test(text)) {
    console.error(name + ' is missing shape-rendering="crispEdges"');
    process.exitCode = 1;
  }
}

const checkOnly = process.argv.includes('--check');
mkdirSync(join(root, 'assets/anton'), { recursive: true });
if (!checkOnly) {
  for (const [rel, text] of Object.entries(files)) writeFileSync(join(root, rel), text);
}
for (const rel of Object.keys(files)) check(readFileSync(join(root, rel), 'utf8'), rel);
if (process.exitCode) process.exit(process.exitCode);
console.log(checkOnly ? 'anton palette ok' : 'wrote ' + Object.keys(files).length + ' anton svgs');
