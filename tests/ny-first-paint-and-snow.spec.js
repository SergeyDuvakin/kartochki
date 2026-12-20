// Two fixes from the 15 Dec 2026 review:
//  1) the first painted frame is already the holiday theme (no grey flash before app.js runs);
//  2) snowflakes are white everywhere: no CSS filter, no dark art, no dark pixels.
const { test, expect } = require('@playwright/test');
const { boot } = require('./helpers');

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

async function atDate(page, date) {
  await page.addInitScript(ms => {
    const Orig = Date;
    const started = performance.now();
    const at = () => ms + (performance.now() - started);
    function MockDate(...args) {
      if (!new.target) return new Orig(at()).toString();
      if (args.length === 0) return new Orig(at());
      return new Orig(...args);
    }
    MockDate.prototype = Orig.prototype;
    MockDate.now = at;
    MockDate.parse = Orig.parse;
    MockDate.UTC = Orig.UTC;
    window.Date = MockDate;
  }, date.getTime());
}

// Holds app.js and seed.js back, as a slow phone would, and looks at the page before they run.
async function firstFrame(page, date) {
  await atDate(page, date);
  let release;
  const gate = new Promise(r => { release = r; });
  await page.route('**/{app,seed}.js*', async route => { await gate; await route.continue(); });
  page.goto('/index.html', { waitUntil: 'commit' }).catch(() => {});
  await page.waitForFunction(() => document.body && document.querySelector('h1'));
  const state = await page.evaluate(() => {
    const cs = getComputedStyle(document.body);
    return {
      jsStarted: !!window.__app,
      cls: document.documentElement.classList.contains('ny'),
      bgColor: cs.backgroundColor,
      bgImage: cs.backgroundImage,
      garland: getComputedStyle(document.querySelector('.garland')).display,
    };
  });
  return { state, release };
}

test('in season, the first frame (before app.js) is already the holiday theme', async ({ page }, info) => {
  const { state, release } = await firstFrame(page, new Date(2026, 11, 20, 9, 13));
  expect(state.jsStarted).toBe(false);
  expect(state.cls).toBe(true);
  expect(state.bgColor).toBe('rgb(240, 183, 198)');
  expect(state.bgImage).toContain('assets/ny/background.svg');
  expect(state.garland).toBe('block');
  release();
  await page.waitForFunction(() => window.__app && window.__app.art);
  await expect(page.locator('html')).toHaveClass(/ny/);
});

test('off season (11 November), the first frame is the ordinary theme and stays so', async ({ page }) => {
  const { state, release } = await firstFrame(page, new Date(2026, 10, 11, 12, 0));
  expect(state.jsStarted).toBe(false);
  expect(state.cls).toBe(false);
  expect(state.bgColor).toBe('rgb(244, 241, 244)');
  expect(state.bgImage).toBe('none');
  expect(state.garland).toBe('none');
  release();
  await page.waitForFunction(() => window.__app && window.__app.art);
  await expect(page.locator('html')).not.toHaveClass(/ny/);
});

test('the early class and app.js agree on every edge of the season', async ({ page }) => {
  const days = [[2026, 11, 13, false], [2026, 11, 14, true], [2026, 11, 31, true], [2027, 0, 1, true], [2027, 0, 15, true], [2027, 0, 16, false], [2026, 5, 1, false]];
  for (const [y, m, d, want] of days) {
    const p = await page.context().newPage();
    await atDate(p, new Date(y, m, d, 23, 59));
    await p.goto('/index.html');
    const early = await p.evaluate(() => document.documentElement.classList.contains('ny'));
    await p.waitForFunction(() => window.__app && window.__app.art);
    const late = await p.evaluate(() => ({ on: window.__app.ny.on, cls: document.documentElement.classList.contains('ny') }));
    const day = y + '-' + (m + 1) + '-' + d;
    expect({ day, early, on: late.on, cls: late.cls }).toEqual({ day, early: want, on: want, cls: want });
    await p.close();
  }
});

test('offline, the cached page has the holiday class by the time <body> exists', async ({ page }, info) => {
  test.skip(info.project.name === 'webkit', 'Playwright WebKit cannot navigate while the context is offline');
  await atDate(page, new Date(2026, 11, 20, 12, 0));
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.body && window.__clsAtBody === undefined) window.__clsAtBody = document.documentElement.classList.contains('ny');
    }).observe(document, { childList: true, subtree: true });
  });
  await boot(page);
  const sw = await page.evaluate(async () => {
    if (!navigator.serviceWorker) return 'no-sw';
    return Promise.race([navigator.serviceWorker.ready.then(() => 'ready'), new Promise(r => setTimeout(() => r('timeout'), 8000))]);
  });
  test.skip(sw !== 'ready', 'no service worker in this browser');
  await page.waitForTimeout(1500);
  await page.context().setOffline(true);
  await page.goto('/index.html');
  await page.waitForFunction(() => window.__app && window.__app.art);
  const s = await page.evaluate(() => ({ atBody: window.__clsAtBody, now: document.documentElement.classList.contains('ny'), bg: getComputedStyle(document.body).backgroundColor }));
  expect(s).toEqual({ atBody: true, now: true, bg: 'rgb(240, 183, 198)' });
  await page.context().setOffline(false);
});

const FLAKES = ['snowflake-1', 'snowflake-2', 'snowflake-3', 'snowflake-4', 'flake-dot'];

test('flake art is white all the way: no SVG filter, no dark colour, no CSS filter on the flakes', async ({ page }) => {
  await atDate(page, new Date(2026, 11, 20, 12, 0));
  await boot(page);
  const res = await page.evaluate(async names => {
    const out = {};
    for (const n of names) {
      const t = await (await fetch('assets/ny/' + n + '.svg?v=36')).text();
      const cols = [...t.matchAll(/#[0-9a-fA-F]{6}/g)].map(m => m[0].toLowerCase());
      const lum = c => (0.299 * parseInt(c.slice(1, 3), 16) + 0.587 * parseInt(c.slice(3, 5), 16) + 0.114 * parseInt(c.slice(5, 7), 16));
      out[n] = { filter: /filter/i.test(t), darkest: Math.min(...cols.map(lum)) };
    }
    out.css = [...document.querySelectorAll('#fx .flake')].map(e => getComputedStyle(e).filter);
    return out;
  }, FLAKES);
  for (const n of FLAKES) {
    expect(res[n].filter, n + ' has an SVG filter').toBe(false);
    expect(res[n].darkest, n + ' has a dark colour').toBeGreaterThan(170);
  }
  expect(res.css.length).toBeGreaterThan(15);
  expect(new Set(res.css)).toEqual(new Set(['none']));
});

test('every flake picture, drawn at the sizes the app uses, has no dark pixel', async ({ page }) => {
  await atDate(page, new Date(2026, 11, 20, 12, 0));
  await boot(page);
  const res = await page.evaluate(async names => {
    const out = {};
    for (const n of names) for (const s of [9, 15, 26, 32]) {
      const img = new Image();
      img.src = 'assets/ny/' + n + '.svg?v=36';
      await img.decode();
      const px = s * 3;
      const c = document.createElement('canvas'); c.width = c.height = px;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0, px, px);
      const d = x.getImageData(0, 0, px, px).data;
      let min = 255, seen = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        seen++;
        min = Math.min(min, 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      }
      out[n + '@' + s] = { seen, min };
    }
    return out;
  }, FLAKES);
  for (const [k, v] of Object.entries(res)) {
    expect(v.seen, k + ' draws nothing').toBeGreaterThan(3);
    expect(v.min, k + ' has a dark pixel').toBeGreaterThan(170);
  }
});

test('on the real page no pixel of the snow is dark (flakes over flat blush)', async ({ page }, info) => {
  await atDate(page, new Date(2026, 11, 20, 12, 0));
  await boot(page);
  await expect(page.locator('#fx .flake').first()).toBeVisible();
  // Flat blush instead of the art behind, cards and header hidden, so only snow can be dark.
  await page.addStyleTag({ content: 'html.ny body{background:#f0b7c6!important} .scroller,.top{visibility:hidden!important}' });
  let worst = 255, dark = 0, frames = 0;
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(450);
    const buf = await page.screenshot();
    const stats = await page.evaluate(async b64 => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let min = 255, n = 0, nonBg = 0;
      for (let k = 0; k < d.length; k += 4) {
        const l = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2];
        if (Math.abs(d[k] - 240) + Math.abs(d[k + 1] - 183) + Math.abs(d[k + 2] - 198) > 30) nonBg++;
        if (l < min) min = l;
        if (l < 170) n++;
      }
      return { min, n, nonBg };
    }, buf.toString('base64'));
    expect(stats.nonBg, 'flakes should be on screen').toBeGreaterThan(200);
    worst = Math.min(worst, stats.min); dark += stats.n; frames++;
    if (i === 0) await info.attach('snow-only-on-blush', { body: buf, contentType: 'image/png' });
  }
  expect(frames).toBe(4);
  expect(dark, 'dark pixels in the snow layer (darkest ' + worst + ')').toBe(0);
});
