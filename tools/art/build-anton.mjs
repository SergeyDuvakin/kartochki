#!/usr/bin/env node
// Builds Anton medieval pixel-art SVGs from anton-palette.hex.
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

function frame(kind) {
  const pal = {
    iron: { o: C['0b0a10'], a: C['3a3648'], b: C['6d6a7c'], c: C['9a97a8'], d: C.c8c4d4, r: C.e2b34b, s: C.c9a227 },
    oak: { o: C['2a1810'], a: C['5a3921'], b: C['7a4e2d'], c: C.a36b3f, d: C.c4925a, r: C['9a97a8'], s: C['6d6a7c'] },
    gold: { o: C['1a1412'], a: C.c9a227, b: C.e2b34b, c: C.f0c264, d: C.fff1c2, r: C.b4232c, s: C['1e4fa3'] },
  }[kind];
  return tile(48, 48, (x, y) => {
    const edge = Math.min(x, y, 47 - x, 47 - y);
    if (edge === 0) return pal.o;
    if (edge === 1) return pal.a;
    if (edge === 2) return pal.b;
    if (edge === 3) return (x < 24 && y < 24) || (x > 23 && y > 23) ? pal.d : pal.c;
    if (edge < 8) return pal.b;
    const corner = (x < 8 || x > 39) && (y < 8 || y > 39);
    if (corner && ((x === 3 || x === 44) && (y === 3 || y === 44))) return pal.r;
    if (corner && ((x === 4 || x === 43) && (y === 3 || y === 44))) return pal.s;
    if (edge === 8) return pal.a;
    return null;
  });
}

const helmet = paint([
  '............rrrrrr............',
  '...........rryyyyrr...........',
  '..........rryyyyyyrr..........',
  '.........ssssssssssss.........',
  '........sdddddddddddds........',
  '.......sddssssssssssdds.......',
  '......sddss........ssdds......',
  '......sdss.oooooooo.ssds......',
  '......sdss.oyyyyyyo.ssds......',
  '......sdss.oooooooo.ssds......',
  '......sddssssssssssssdds......',
  '.......sdddddddddddddds.......',
  '........ssssssssssssss........',
  '.........ss........ss.........',
  '.........ss........ss.........',
  '..........s........s..........',
], { r: C.b4232c, y: C.e2b34b, s: C['4e4a5c'], d: C.c8c4d4, o: C['0b0a10'] });

const swords = paint([
  'd..............................d',
  '.d............................d.',
  '..d..........................d..',
  '...ss......................ss...',
  '....ss....................ss....',
  '.....ss..................ss.....',
  '......ss................ss......',
  '.......yy..............yy.......',
  '........yy............yy........',
  '.........oo..........oo.........',
  '..........oo........oo..........',
  '...........oo......oo...........',
  '............oo....oo............',
  '.............oooooo.............',
  '............oo....oo............',
  '...........oo......oo...........',
  '..........oo........oo..........',
  '.........oo..........oo.........',
  '........yy............yy........',
  '.......yy..............yy.......',
  '......ss................ss......',
  '.....ss..................ss.....',
  '....ss....................ss....',
  '...ss......................ss...',
  '..d..........................d..',
  '.d............................d.',
  'd..............................d',
  '................................',
], { d: C.c8c4d4, s: C['9a97a8'], y: C.e2b34b, o: C['5a3921'] });

const royal = paint([
  '......yyyyyyyyyy......',
  '.....y..........y.....',
  '....y.yy.yy.yy.y.y....',
  '...yyyyyyyyyyyyyyyy...',
  '..rrrrrrrrrrrrrrrrrr..',
  '.rrbbbbbbbbbbbbbbbbrr.',
  '.rbbddddddddddddddbbr.',
  '.rbddyyyyyyyyyyyyddbr.',
  '.rbddy..........yddbr.',
  '.rbddy...yyyy...yddbr.',
  '.rbddy...y..y...yddbr.',
  '.rbddy...yyyy...yddbr.',
  '.rbddy..........yddbr.',
  '.rbbddddddddddddddbbr.',
  '..rbbbbbbbbbbbbbbbbr..',
  '...rrbbbbbbbbbbbbrr...',
  '....rrrbbbbbbbbrrr....',
  '.....rrrrbbbbbrrrr....',
  '......rrrrrrrrrrr.....',
  '.......rrrrrrrrr......',
], { y: C.e2b34b, r: C.b4232c, b: C['1e4fa3'], d: C.f0c264 });

function torch(frame) {
  const flame = frame === 0
    ? ['....rr....', '...ryyr...', '..ryffyr..', '..yffffy..', '...yffy...', '....yy....']
    : ['....yy....', '...yffy...', '..ryffyr..', '.ryffffyr.', '..ryffyr..', '...ryyr...'];
  const stick = ['....ww....', '....ww....', '....oo....', '....oo....', '....oo....', '...oooo...', '...oooo...'];
  return paint([...flame, ...stick], { r: C.b4232c, y: C.e0893a, f: C.f0c264, w: C.c4925a, o: C['5a3921'] });
}

const banner = paint([
  'oooooooooooooooooooooooooooooooo',
  'orrrrrrrrrrrrrrrrrrrrrrrrrrrrrro',
  'orrrrrrrrrrrrrrrrrrrrrrrrrrrrrro',
  'orrrryyyyyyyyyyyyyyyyyyyyyyrrrro',
  'orrrry....................yrrrro',
  '.rrrry....................yrrr..',
  '..rrry....................yrr...',
  '...rry....................yr....',
  '....ry....................y.....',
  '.....y....................y.....',
  '......yyyyyyyyyyyyyyyyyyyy......',
], { o: C['5a1a12'], r: C.b4232c, y: C.e2b34b });

const pennants = tile(96, 18, (x, y) => {
  const i = Math.floor(x / 16), lx = x % 16;
  const cols = [C.b4232c, C['1e4fa3'], C.e2b34b, C['1f8a4c'], C['7a3fa0'], C.c46a22];
  if (y === 0) return C['5a3921'];
  if (y === 1) return C.c9a227;
  if (lx === 0 || lx === 15) return null;
  const tip = 16 - Math.abs(lx - 8);
  if (y > 2 && y < tip) return cols[i];
  if (y === tip) return C['0b0a10'];
  return null;
});

const seal = paint([
  '....rrrrrr....',
  '..rrddddddrr..',
  '.rddyyyyyyddr.',
  '.rdyy....yydr.',
  'rddy.yyyy.yddr',
  'rddy.y..y.yddr',
  'rddy.yyyy.yddr',
  '.rdyy....yydr.',
  '.rddyyyyyyddr.',
  '..rrddddddrr..',
  '....rrrrrr....',
  '.....r..r.....',
], { r: C['7a2418'], d: C.b4232c, y: C.e2b34b });

const roller = tile(64, 12, (x, y) => {
  if (y === 0 || y === 11 || x === 0 || x === 63) return C['2a1810'];
  if (y === 1 || y === 10) return C.a36b3f;
  if (x < 4 || x > 59) return C['7a4e2d'];
  if (y === 3 || y === 8) return C.c4925a;
  return C['8a5a32'];
});

const crest = paint([
  '..yyyyyy..',
  '.yrrrrrry.',
  'yrrdddddry',
  'yrd.yy.dry',
  'yrd.yy.dry',
  'yrrdddddry',
  '.yrrrrrry.',
  '..yrrrry..',
  '...yyyy...',
], { y: C.e2b34b, r: C.b4232c, d: C.f8e9c8 });

const iconPlus = paint([
  '................',
  '......yyyy......',
  '......yyyy......',
  '......yyyy......',
  '..yyyyyyyyyyyy..',
  '..yyyyyyyyyyyy..',
  '..yyyyyyyyyyyy..',
  '..yyyyyyyyyyyy..',
  '......yyyy......',
  '......yyyy......',
  '......yyyy......',
  '................',
], { y: C.fff6e5 });

const iconSearch = paint([
  '................',
  '....dddddd......',
  '...dd....dd.....',
  '..dd......dd....',
  '..d........d....',
  '..d........d....',
  '..dd......dd....',
  '...dd....dd.....',
  '....dddddd.ss...',
  '..........sss...',
  '...........sss..',
  '............ss..',
], { d: C.fff6e5, s: C.e2b34b });

const iconMore = paint([
  '................',
  '................',
  '..yy...yy...yy..',
  '..yy...yy...yy..',
  '..yy...yy...yy..',
  '................',
  '................',
], { y: C.fff6e5 });
const iconPlusDark = paint([
  '................',
  '......yyyy......',
  '......yyyy......',
  '......yyyy......',
  '..yyyyyyyyyyyy..',
  '..yyyyyyyyyyyy..',
  '..yyyyyyyyyyyy..',
  '..yyyyyyyyyyyy..',
  '......yyyy......',
  '......yyyy......',
  '......yyyy......',
  '................',
], { y: C['1a1412'] });
const iconSearchDark = paint([
  '................',
  '....dddddd......',
  '...dd....dd.....',
  '..dd......dd....',
  '..d........d....',
  '..d........d....',
  '..dd......dd....',
  '...dd....dd.....',
  '....dddddd.ss...',
  '..........sss...',
  '...........sss..',
  '............ss..',
], { d: C['1a1412'], s: C['5a3921'] });
const iconMoreDark = paint([
  '................',
  '................',
  '..yy...yy...yy..',
  '..yy...yy...yy..',
  '..yy...yy...yy..',
  '................',
  '................',
], { y: C['1a1412'] });

const stone = tile(32, 16, (x, y) => {
  const mortar = y === 0 || y === 8 || (y < 8 ? x === 0 || x === 16 : x === 8 || x === 24);
  if (mortar) return C['0b0a10'];
  const brick = ((x * 3 + y * 5) % 7) === 0 ? C['2a2733'] : C['1c1a24'];
  if (y === 1 || (y === 9 && x !== 8 && x !== 24)) return C['3a3648'];
  return brick;
});

const oak = tile(32, 16, (x, y) => {
  if (y === 0 || y === 8) return C['2a1810'];
  if (x === 0 || x === 31) return C['4a2c18'];
  const grain = ((x + y * 3) % 6) === 0 ? C['7a4e2d'] : C['6b4423'];
  if (y === 1 || y === 9) return C.a36b3f;
  return grain;
});

const tapestry = tile(16, 16, (x, y) => {
  const d = (x + y) % 2 === 0;
  if (x === 0 || y === 0) return C['1c2440'];
  return d ? C['14182a'] : C['1c2440'];
});

const battlement = tile(32, 12, (x, y) => {
  const merlon = (x % 8) < 5;
  if (y < 5) return merlon ? (y === 0 ? C['3a3648'] : C['2a2733']) : null;
  if (y === 5) return C['0b0a10'];
  return y === 6 ? C['3a3648'] : C['1c1a24'];
});

const files = {
  'assets/anton/frame-iron.svg': frame('iron'),
  'assets/anton/frame-oak.svg': frame('oak'),
  'assets/anton/frame-gold.svg': frame('gold'),
  'assets/anton/helmet.svg': helmet,
  'assets/anton/swords.svg': swords,
  'assets/anton/royal-shield.svg': royal,
  'assets/anton/torch-a.svg': torch(0),
  'assets/anton/torch-b.svg': torch(1),
  'assets/anton/banner.svg': banner,
  'assets/anton/pennants.svg': pennants,
  'assets/anton/seal.svg': seal,
  'assets/anton/roller.svg': roller,
  'assets/anton/crest.svg': crest,
  'assets/anton/icon-plus.svg': iconPlus,
  'assets/anton/icon-search.svg': iconSearch,
  'assets/anton/icon-more.svg': iconMore,
  'assets/anton/icon-plus-dark.svg': iconPlusDark,
  'assets/anton/icon-search-dark.svg': iconSearchDark,
  'assets/anton/icon-more-dark.svg': iconMoreDark,
  'assets/anton/stone.svg': stone,
  'assets/anton/oak.svg': oak,
  'assets/anton/tapestry.svg': tapestry,
  'assets/anton/battlement.svg': battlement,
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
