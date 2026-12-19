#!/usr/bin/env node
// Builds the «Антон» 16-bit pixel-art set from anton-palette.hex.
// --check fails if committed SVGs drift or use a colour outside that palette.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const hexLines = readFileSync(join(root, 'tools/art/anton-palette.hex'), 'utf8')
  .split(/\s+/).map(s => s.trim().toLowerCase()).filter(Boolean);
const palette = new Set(hexLines.map(h => '#' + h));
const C = Object.fromEntries(hexLines.map(h => [h, '#' + h]));

const INK = C['120e0c'];
const WALL = [C['1c1a1e'], C['222026'], C['2a2730'], C['323038'], C['3a3842'], C['45424c']];
const MORTAR = C['1a1412'];
const MOSS = [C['1e2e1c'], C['2a3d28'], C['3d4a32']];
const BR = [C['3d2a1c'], C['5a3d28'], C['7a5534'], C['9a7044'], C['c4a06a'], C['e0c48a']];
const GD = [C['8a6a32'], C['c9a24a'], C['e0c48a']];
const ST = [C['8e8a82'], C['c8c4bc'], C['f0e2c4']];
const CREAM = C['f0e2c4'];
const BURG = C['6e3336'];
const BURG2 = C['8a4548'];
const BURG_D = C['4a2226'];

class Pix {
  constructor(w, h, fill = null) {
    this.w = w; this.h = h; this.d = Array(w * h).fill(fill);
  }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return (x < 0 || y < 0 || x >= this.w || y >= this.h) ? null : this.d[y * this.w + x]; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  stamp(rows, map, ox = 0, oy = 0) {
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch === '.' || ch === ' ') return;
        const fill = map[ch];
        if (!fill) throw new Error('unknown pixel ' + ch + ' in ' + rows[0]);
        this.set(ox + x, oy + y, fill);
      });
    });
  }
  outline(ink = INK) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
    }
    add.forEach(([x, y]) => this.set(x, y, ink));
  }
  toSvg() {
    let body = '';
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const fill = this.get(x, y);
        if (!fill) { x++; continue; }
        let x2 = x + 1;
        while (x2 < this.w && this.get(x2, y) === fill) x2++;
        body += `  <rect x="${x}" y="${y}" width="${x2 - x}" height="1" fill="${fill}"/>\n`;
        x = x2;
      }
    }
    return svgWrap(this.w, this.h, body.trimEnd());
  }
}

function svgWrap(w, h, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" aria-hidden="true">\n${body}\n</svg>\n`;
}

function hash(n) {
  let h = 2166136261;
  const s = String(n);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function wall() {
  const W = 192, H = 416;
  const rects = [];
  const add = (x, y, w, h, fill) => rects.push(`  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`);
  add(0, 0, W, H, MORTAR);
  const brickH = 8, brickW = 16;
  for (let row = 0, y = 0; y < H - 30; row++, y += brickH) {
    const shift = (row % 2) * 8;
    for (let x = -shift; x < W; x += brickW) {
      const id = hash(row * 91 + x);
      const tone = WALL[1 + (id % 3)];
      const x0 = Math.max(0, x + 1);
      const x1 = Math.min(W, x + brickW);
      if (x1 - x0 < 2) continue;
      add(x0, y + 1, x1 - x0, brickH - 2, tone);
      add(x0, y + 1, x1 - x0, 1, WALL[3 + (id % 2)]);
    }
  }
  const pilaster = (x0) => {
    add(x0, 0, 18, H, MORTAR);
    for (let y = 0; y < H; y += 16) {
      add(x0 + 1, y + 1, 16, 14, WALL[3]);
      add(x0 + 2, y + 1, 14, 2, WALL[5]);
      add(x0 + 1, y + 13, 16, 2, WALL[0]);
      add(x0 + 1, y + 1, 2, 14, WALL[4]);
    }
  };
  pilaster(0);
  pilaster(W - 18);
  const cracks = [[42, 64, 16], [128, 110, 20], [68, 198, 14], [146, 248, 18], [86, 318, 12], [118, 42, 11]];
  cracks.forEach(([x, y, len]) => {
    for (let k = 0; k < len; k++) add(x + (k % 3 === 0 ? 1 : 0), y + k, 1, 1, INK);
  });
  [[24, 92], [162, 136], [28, 236], [158, 292], [34, 356], [154, 372], [26, 176], [160, 214]].forEach(([x, y], i) => {
    add(x, y, 2, 1, MOSS[i % 3]);
    add(x + 1, y + 1, 2, 1, MOSS[1]);
    add(x - 1, y + 1, 1, 1, MOSS[0]);
    add(x, y + 2, 1, 1, MOSS[2]);
  });
  const base = H - 34;
  add(0, base, W, 34, WALL[2]);
  add(0, base, W, 2, WALL[4]);
  add(0, H - 2, W, 2, INK);
  for (let x = 8; x < W - 10; x += 18) {
    add(x, base - 12, 12, 14, WALL[3]);
    add(x, base - 12, 12, 2, WALL[5]);
    add(x, base - 12, 2, 14, WALL[4]);
    add(x + 10, base - 12, 2, 14, WALL[0]);
    add(x, base + 1, 12, 1, MORTAR);
  }
  for (let y = base + 8; y < H - 4; y += 8) {
    for (let x = 22; x < W - 26; x += 20) {
      add(x, y, 14, 5, WALL[3]);
      add(x, y, 14, 1, WALL[4]);
    }
  }
  return svgWrap(W, H, rects.join('\n'));
}

function banner() {
  const p = new Pix(36, 56);
  p.rect(1, 2, 34, 3, BR[3]);
  p.rect(1, 2, 34, 1, BR[5]);
  p.rect(1, 4, 34, 1, BR[1]);
  p.rect(0, 1, 3, 5, BR[4]);
  p.rect(33, 1, 3, 5, BR[4]);
  p.rect(7, 6, 22, 38, CREAM);
  p.rect(9, 8, 18, 34, BURG);
  p.rect(10, 9, 16, 32, BURG2);
  p.rect(11, 10, 14, 30, BURG);
  p.rect(16, 13, 4, 22, ST[1]);
  p.rect(12, 19, 12, 4, ST[1]);
  p.rect(17, 14, 2, 20, ST[2]);
  p.rect(13, 20, 10, 2, ST[2]);
  for (let y = 0; y < 10; y++) {
    for (let x = 7; x < 18 - y; x++) p.set(x, 44 + y, y < 2 ? CREAM : BURG);
    for (let x = 18 + y; x < 29; x++) p.set(x, 44 + y, y < 2 ? CREAM : BURG);
  }
  p.outline();
  return p;
}

const MAP = {
  '.': null,
  k: INK,
  s: ST[1],
  S: ST[2],
  d: ST[0],
  g: GD[1],
  G: GD[2],
  o: GD[0],
  b: BR[2],
  B: BR[3],
  n: BR[1],
  w: CREAM,
  r: BURG,
  R: BURG2,
  q: BURG_D,
  t: WALL[3],
  T: WALL[4],
  u: WALL[2],
  m: MOSS[1],
};

function icon(rows) {
  const p = new Pix(rows[0].length, rows.length);
  p.stamp(rows, MAP);
  p.outline();
  return p;
}

const ICONS = {
  swords: icon([
    '................',
    '............ss..',
    '...........sSs..',
    '..........sSs...',
    '.........sSs....',
    '........sSs.....',
    '...ss..sSs......',
    '..sSs.sSs.......',
    '.sSs.sSs........',
    '..s.sSs.........',
    '...gGg..........',
    '..g...g.........',
    '.bb...bb........',
    '.nn...nn........',
    '................',
    '................',
  ]),
  helm: icon([
    '................',
    '......dddd......',
    '.....dSSSSd.....',
    '....dSssssSd....',
    '...dSssssssSd...',
    '...dsskkkkssd...',
    '...dskSSSSksd...',
    '...dssssssssd...',
    '...ddssssssdd...',
    '....dssssssd....',
    '.....dSssSd.....',
    '......dddd......',
    '................',
    '................',
    '................',
    '................',
  ]),
  shield: icon([
    '................',
    '...rrrrrrrrrr...',
    '...rRRRRRRRRr...',
    '...rRRssssRRr...',
    '...rRRssssRRr...',
    '...rRssssssRr...',
    '...rRRssssRRr...',
    '...rRRssssRRr...',
    '....rRRRRRRr....',
    '.....rRRRRr.....',
    '......rRRr......',
    '.......rr.......',
    '................',
    '................',
    '................',
    '................',
  ]),
  crown: icon([
    '................',
    '...G....G....G..',
    '...gG..gGg..Gg..',
    '...ggg.ggg.ggg..',
    '...ggggggggggg..',
    '...gGGggggGGgg..',
    '...gg.r.s.r.gg..',
    '...ooooooooooo..',
    '...ggggggggggg..',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]),
  axe: icon([
    '................',
    '......sssss.....',
    '.....sSSSSSs....',
    '.....sSsssSs.b..',
    '......sssss.bb..',
    '.........b.bb...',
    '........bb......',
    '.......bb.......',
    '......bb........',
    '.....bb.........',
    '....bb..........',
    '...nn...........',
    '................',
    '................',
    '................',
    '................',
  ]),
  tower: icon([
    '................',
    '...TT.TTTT.TT...',
    '...tt.tttt.tt...',
    '...tttttttttt...',
    '...tTTttttTTt...',
    '...tt.ww.ww.t...',
    '...tttttttttt...',
    '...tttukkuttt...',
    '...tttukkuttt...',
    '...ttttkktttt...',
    '...uuuuuuuuuu...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]),
  'shield-swords': icon([
    '................',
    '...rrrrrrrrrr...',
    '...rRRRRRRRRr...',
    '...rRRssssRRr...',
    '..s.rRssssRr.s..',
    '.sSsrRssssRrsSs.',
    '..s.rrssssrr.s..',
    '...r.ssss.s.r...',
    '....r.ss.s.r....',
    '.....r.ss.r.....',
    '......r..r......',
    '.......rr.......',
    '................',
    '................',
    '................',
    '................',
  ]),
  key: icon([
    '................',
    '....gggg........',
    '...gG..Gg.......',
    '...g.kk.g.......',
    '...gG..Ggggggg..',
    '....gggg...g.g..',
    '...........g....',
    '..........gg....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]),
  cup: icon([
    '................',
    '...gggggggggg...',
    '...gGGGGGGGGg...',
    '.g.gggggggggg.g.',
    '.g.gGGGGGGGGg.g.',
    '.gg.gggggggg.gg.',
    '.....gggggg.....',
    '......gggg......',
    '.....oooooo.....',
    '....gggggggg....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]),
  halberd: icon([
    '.......S........',
    '......sSs.......',
    '.....sSSSs......',
    '....ss.b.ss.....',
    '.......b..sss...',
    '.......b.sSSs...',
    '.......b..ss....',
    '.......b........',
    '.......b........',
    '.......b........',
    '.......b........',
    '.......n........',
    '................',
    '................',
    '................',
    '................',
  ]),
  mace: icon([
    '................',
    '......dSSd......',
    '.....dSSSSd.....',
    '....dsSSSSsd....',
    '.....dSSSSd.....',
    '......dSSd......',
    '.......bb.......',
    '.......bb.......',
    '.......bb.......',
    '.......bb.......',
    '......BnnB......',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]),
  banner: icon([
    '................',
    '...B............',
    '...b.rrrrrrr....',
    '...b.rRRRRRr....',
    '...b.rRsssRr....',
    '...b.rsssssr....',
    '...b.rRsssRr....',
    '...b.rRRRRRr....',
    '...b.rrrrrrr....',
    '...b............',
    '...b............',
    '...n............',
    '................',
    '................',
    '................',
    '................',
  ]),
};

function ui(rows) {
  const p = new Pix(rows[0].length, rows.length);
  p.stamp(rows, MAP);
  p.outline();
  return p;
}

const files = {
  'assets/anton/wall.svg': wall(),
  'assets/anton/banner.svg': banner().toSvg(),
  'assets/anton/rivet.svg': ui([
    '........',
    '..gggg..',
    '.gGGgg..',
    '.gGogg..',
    '.ggggg..',
    '..ggg...',
    '........',
    '........',
  ]).toSvg(),
  'assets/anton/icon-plus.svg': ui([
    '................',
    '................',
    '.......ww.......',
    '.......ww.......',
    '.......ww.......',
    '.......ww.......',
    '...wwwwwwwwww...',
    '...wwwwwwwwww...',
    '.......ww.......',
    '.......ww.......',
    '.......ww.......',
    '.......ww.......',
    '................',
    '................',
    '................',
    '................',
  ]).toSvg(),
  'assets/anton/icon-search.svg': ui([
    '................',
    '....wwww........',
    '...ww..ww.......',
    '..ww....ww......',
    '..ww....ww......',
    '..ww....ww......',
    '...ww..ww.......',
    '....wwww.w......',
    '.........ww.....',
    '..........ww....',
    '...........ww...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]).toSvg(),
  'assets/anton/icon-more.svg': ui([
    '................',
    '................',
    '................',
    '................',
    '................',
    '...ww..ww..ww...',
    '...ww..ww..ww...',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]).toSvg(),
  'assets/anton/icon-close.svg': ui([
    '................',
    '..ww......ww....',
    '...ww....ww.....',
    '....ww..ww......',
    '.....wwww.......',
    '......ww........',
    '.....wwww.......',
    '....ww..ww......',
    '...ww....ww.....',
    '..ww......ww....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]).toSvg(),
  'assets/anton/icon-check.svg': ui([
    '............',
    '............',
    '.........GG.',
    '........GG..',
    '.......GG...',
    '..G...GG....',
    '..GG.GG.....',
    '...GGG......',
    '....G.......',
    '............',
    '............',
    '............',
  ]).toSvg(),
  'assets/anton/icon-camera.svg': ui([
    '................',
    '.....dddd.......',
    '...dddddddddd...',
    '...d........d...',
    '...d..dddd..d...',
    '...d.dSSSSd.d...',
    '...d.dSwwSd.d...',
    '...d..dddd..d...',
    '...dddddddddd...',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]).toSvg(),
  'assets/anton/icon-photo.svg': ui([
    '................',
    '...tttttttttt...',
    '...t........t...',
    '...t.w......t...',
    '...t....mm..t...',
    '...t..mmmm..t...',
    '...t.mmBBmm.t...',
    '...tttttttttt...',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]).toSvg(),
};
for (const [name, pix] of Object.entries(ICONS)) files['assets/anton/icon-' + name + '.svg'] = pix.toSvg();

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
}

const checkOnly = process.argv.includes('--check');
mkdirSync(join(root, 'assets/anton'), { recursive: true });
if (!checkOnly) {
  for (const [rel, text] of Object.entries(files)) writeFileSync(join(root, rel), text);
}
for (const rel of Object.keys(files)) {
  const path = join(root, rel);
  if (!existsSync(path)) {
    console.error('missing ' + rel);
    process.exitCode = 1;
    continue;
  }
  const text = readFileSync(path, 'utf8');
  check(text, rel);
  if (checkOnly && text !== files[rel]) {
    console.error(rel + ' is out of date; run node tools/art/build-anton.mjs');
    process.exitCode = 1;
  }
}
if (process.exitCode) process.exit(process.exitCode);
console.log(checkOnly ? 'anton art ok' : 'wrote ' + Object.keys(files).length + ' anton svgs');
