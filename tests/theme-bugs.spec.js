// Regression coverage for the four post-release theme bugs:
//  1) first paint uses the real theme background and theme-color;
//  2) Anton last-card chrome follows visual stack order after a reorder;
//  3) switching Anton → Nastya never leaves inline card text colour;
//  4) Anton last-card titles stay inside the plate, with the emblem on the left.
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

async function firstFrame(page, date) {
  await atDate(page, date);
  let release;
  const gate = new Promise(r => { release = r; });
  await page.route('**/{app,seed}.js*', async route => { await gate; await route.continue(); });
  page.goto('/index.html', { waitUntil: 'commit' }).catch(() => {});
  await page.waitForFunction(() => document.body && document.querySelector('h1'));
  const state = await page.evaluate(() => {
    const html = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    return {
      jsStarted: !!window.__app,
      theme: html.getAttribute('data-user-theme'),
      ny: html.classList.contains('ny'),
      htmlBg: getComputedStyle(html).backgroundColor,
      inlineBg: html.style.background,
      themeColor: meta && meta.getAttribute('content'),
    };
  });
  return { state, release };
}

async function pickTheme(page, id) {
  await page.evaluate(next => window.__app.theme.set(next), id);
  await page.waitForFunction(next => window.__app.theme.get() === next, id);
}

async function visualStack(page) {
  return page.evaluate(() => [...document.querySelectorAll('#stack .card')]
    .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
    .map(el => {
      const card = el.getBoundingClientRect();
      const icon = el.querySelector('.kicon');
      const nline = el.querySelector('.nline');
      const nm = el.querySelector('.nm');
      const tail = el.querySelector('.tail');
      const fmt = el.querySelector('.fmt');
      const box = node => {
        if (!node) return null;
        const r = node.getBoundingClientRect();
        const cs = getComputedStyle(node);
        return {
          left: r.left, right: r.right, top: r.top, bottom: r.bottom,
          width: r.width, height: r.height,
          display: cs.display, visibility: cs.visibility, opacity: Number(cs.opacity),
          color: cs.color,
        };
      };
      return {
        name: (nm && nm.textContent) || '',
        isLast: el.classList.contains('is-last'),
        dark: el.classList.contains('dark'),
        inlineColor: el.style.color,
        card: { left: card.left, right: card.right, top: card.top, bottom: card.bottom, width: card.width, height: card.height },
        icon: box(icon),
        nline: box(nline),
        nm: box(nm),
        tail: box(tail),
        fmt: box(fmt),
      };
    }));
}

async function dragNamedUp(page, name, dy) {
  const card = page.locator('#stack .card', { hasText: name });
  await card.scrollIntoViewIfNeeded();
  const start = await page.evaluate(name => {
    const el = [...document.querySelectorAll('#stack .card')].find(c => (c.textContent || '').includes(name));
    const r = el.getBoundingClientRect();
    return { x: r.left + Math.min(48, r.width / 2), y: r.top + 22 };
  }, name);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.waitForFunction(cardName => {
    const el = [...document.querySelectorAll('#stack .card')].find(c => (c.textContent || '').includes(cardName));
    return !!(el && el.classList.contains('lifted'));
  }, name);
  await page.mouse.move(start.x, start.y + dy, { steps: 14 });
  await page.mouse.up();
  await page.waitForFunction(cardName => {
    const cards = [...document.querySelectorAll('#stack .card')]
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex));
    const last = cards[cards.length - 1];
    const moved = cards.find(c => (c.textContent || '').includes(cardName));
    return !!(moved && last && moved !== last && !moved.classList.contains('is-last') && last.classList.contains('is-last'));
  }, name);
}

test('first paint uses Anton html background and theme-color #121116', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kartochki_profile_theme', 'anton'));
  const { state, release } = await firstFrame(page, new Date(2026, 11, 20, 9, 13));
  expect(state.jsStarted).toBe(false);
  expect(state.theme).toBe('anton');
  expect(state.ny).toBe(false);
  expect(state.htmlBg).toBe('rgb(18, 17, 22)');
  expect(state.themeColor).toBe('#121116');
  release();
  await page.waitForFunction(() => window.__app && window.__app.theme);
  const after = await page.evaluate(() => ({
    htmlBg: getComputedStyle(document.documentElement).backgroundColor,
    themeColor: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
    inlineBg: document.documentElement.style.background,
  }));
  expect(after.themeColor).toBe('#121116');
  expect(after.htmlBg).toBe('rgb(18, 17, 22)');
});

test('first paint uses Nastya NY html background and theme-color #f0b7c6', async ({ page }) => {
  const { state, release } = await firstFrame(page, new Date(2026, 11, 20, 9, 13));
  expect(state.jsStarted).toBe(false);
  expect(state.theme === null || state.theme === 'nastya').toBe(true);
  expect(state.ny).toBe(true);
  expect(state.htmlBg).toBe('rgb(240, 183, 198)');
  expect(state.themeColor).toBe('#f0b7c6');
  release();
  await page.waitForFunction(() => window.__app && window.__app.theme);
  const after = await page.evaluate(() => ({
    ny: document.documentElement.classList.contains('ny'),
    htmlBg: getComputedStyle(document.documentElement).backgroundColor,
    themeColor: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
  }));
  expect(after.ny).toBe(true);
  expect(after.themeColor).toBe('#f0b7c6');
  expect(after.htmlBg).toBe('rgb(240, 183, 198)');
});

test('Anton reorder moves .is-last with the visual bottom card and keeps titles inside the plate', async ({ page }) => {
  await atDate(page, new Date(2026, 11, 20, 12, 0));
  await boot(page);
  await pickTheme(page, 'anton');
  await page.locator('#stack .card .kicon').first().waitFor();
  await page.waitForTimeout(400);

  const before = await visualStack(page);
  expect(before.length).toBeGreaterThanOrEqual(7);
  expect(before.filter(c => c.isLast)).toHaveLength(1);
  expect(before[before.length - 1].isLast).toBe(true);
  const formerLast = before[before.length - 1].name;

  await dragNamedUp(page, formerLast, -160);

  const after = await visualStack(page);
  expect(after.filter(c => c.isLast)).toHaveLength(1);
  const last = after[after.length - 1];
  const moved = after.find(c => c.name === formerLast);
  expect(last.isLast).toBe(true);
  expect(moved.isLast).toBe(false);
  expect(moved.name).not.toBe(last.name);

  expect(moved.icon).toBeTruthy();
  expect(moved.icon.left).toBeLessThan(moved.card.left + moved.card.width / 2);
  expect(moved.nline).toBeTruthy();
  expect(moved.nline.display).not.toBe('none');
  expect(moved.nline.height).toBeGreaterThan(8);
  expect(moved.nm.color).not.toBe('rgba(0, 0, 0, 0)');
  expect(moved.nline.top).toBeLessThan(moved.card.top + 48);

  expect(last.icon).toBeTruthy();
  expect(last.icon.left).toBeLessThan(last.card.left + last.card.width / 2);
  expect(last.fmt.display).toBe('none');
  if (last.tail) expect(last.tail.display).toBe('none');
  expect(last.nline.right).toBeLessThanOrEqual(last.card.right);
  expect(last.nm.right).toBeLessThanOrEqual(last.card.right);
  expect(last.nline.left).toBeGreaterThanOrEqual(last.card.left);
  expect(last.nline.left).toBeGreaterThan(last.icon.right - 2);
  const titleFit = await page.evaluate(() => {
    const last = [...document.querySelectorAll('#stack .card')].find(el => el.classList.contains('is-last'));
    const nm = last.querySelector('.nm');
    return { text: nm.textContent, scroll: nm.scrollWidth, client: nm.clientWidth };
  });
  expect(titleFit.scroll, titleFit.text + ' should not ellipsize').toBeLessThanOrEqual(titleFit.client + 1);
});

test('switching Nastya → Anton → Nastya never leaks inline card colour', async ({ page }) => {
  await atDate(page, new Date(2026, 11, 20, 12, 0));
  await boot(page);
  await expect(page.locator('#stack .card')).toHaveCount(7);

  await pickTheme(page, 'anton');
  await page.locator('#stack .card .kicon').first().waitFor();
  await pickTheme(page, 'nastya');
  await page.waitForFunction(() => document.documentElement.getAttribute('data-user-theme') === 'nastya');
  await expect(page.locator('#stack .card')).toHaveCount(7);

  const cards = await page.evaluate(() => [...document.querySelectorAll('#stack .card')].map(el => ({
    name: (el.querySelector('.nm') && el.querySelector('.nm').textContent) || '',
    inline: el.style.color,
    inlineProp: el.style.getPropertyValue('color'),
    nm: getComputedStyle(el.querySelector('.nm')).color,
    dark: el.classList.contains('dark'),
  })));
  expect(cards).toHaveLength(7);
  for (const card of cards) {
    expect(card.inline, card.name + ' inline color').toBe('');
    expect(card.inlineProp, card.name + ' color property').toBe('');
    expect(card.dark, card.name + ' should stay a light pastel').toBe(true);
    expect(card.nm, card.name + ' title colour').toBe('rgba(40, 28, 36, 0.88)');
  }
});
