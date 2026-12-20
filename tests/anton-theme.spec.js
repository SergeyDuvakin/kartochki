const { test, expect } = require('@playwright/test');
const { boot } = require('./helpers');

async function openMore(page) {
  await page.click('#moreBtn');
  await page.locator('.ctx').waitFor();
}

async function pickTheme(page, label) {
  await openMore(page);
  await page.locator('.ctx button[data-theme]', { hasText: label }).click();
  await page.locator('.ctx').waitFor({ state: 'hidden' }).catch(() => {});
  await page.evaluate(() => document.querySelectorAll('.ctx').forEach(n => n.remove()));
}

async function seedMany(page, n = 16) {
  const cards = Array.from({ length: n }, (_, i) => ({
    id: 'm' + i,
    name: 'Карта ' + (i + 1),
    number: '46000000000' + String(10 + i),
    format: 'EAN-13',
    color: '#f4a9a8',
    display: '46000000000' + String(10 + i),
    order: i,
    uses: n - i,
  }));
  await page.evaluate(list => {
    Object.keys(localStorage).forEach(k => { if (k.startsWith('c_') || k === 'mirror') localStorage.removeItem(k); });
    localStorage.setItem('seeded', '1');
    localStorage.setItem('seedV', '2');
    localStorage.setItem('mirror', JSON.stringify(list));
    list.forEach(c => localStorage.setItem('c_' + c.id, JSON.stringify(c)));
  }, cards);
  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.theme);
  await page.locator('#stack .card').first().waitFor();
}

async function openNamed(page, name) {
  await page.evaluate(name => {
    const el = [...document.querySelectorAll('#stack .card')].find(c => (c.textContent || '').includes(name));
    const r = el.getBoundingClientRect();
    const opt = { bubbles: true, cancelable: true, clientX: r.left + Math.min(48, r.width / 2), clientY: r.top + 18, pointerId: 1, pointerType: 'mouse' };
    el.dispatchEvent(new PointerEvent('pointerdown', opt));
    el.dispatchEvent(new PointerEvent('pointerup', opt));
  }, name);
  await page.locator('#viewer:not(.hidden)').waitFor();
  await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
}

test('settings menu has a divider and exactly Nastya and Anton', async ({ page }) => {
  await boot(page);
  const start = await page.evaluate(() => ({
    stored: localStorage.getItem('kartochki_profile_theme'),
    theme: window.__app.theme.get(),
    attr: document.documentElement.getAttribute('data-user-theme'),
  }));
  expect(start.theme).toBe('nastya');
  expect(start.attr === null || start.attr === 'nastya').toBe(true);
  expect(start.stored === null || start.stored === 'nastya').toBe(true);

  await openMore(page);
  await expect(page.locator('.ctx-sec', { hasText: 'Оформление:' })).toBeVisible();
  const labels = await page.locator('.ctx button[data-theme]').allTextContents();
  expect(labels.map(s => s.replace(/\s+/g, ' ').trim())).toEqual(['Настя', 'Антон']);
  await expect(page.locator('.ctx-rule')).toBeVisible();
  const order = await page.evaluate(() => {
    const restore = [...document.querySelectorAll('.ctx button')].find(b => b.textContent.includes('Восстановить'));
    const sep = document.querySelector('.ctx-rule');
    const sec = document.querySelector('.ctx-sec');
    return !!(restore && sep && sec
      && (restore.compareDocumentPosition(sep) & Node.DOCUMENT_POSITION_FOLLOWING)
      && (sep.compareDocumentPosition(sec) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  expect(order).toBe(true);
});

test('theme persists, maps old Anton keys, and Nastya stays intact', async ({ page }) => {
  await boot(page);
  await pickTheme(page, 'Антон');
  expect(await page.evaluate(() => localStorage.getItem('kartochki_profile_theme'))).toBe('anton');
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-user-theme'))).toBe('anton');
  await expect(page.locator('html')).not.toHaveClass(/ny/);
  await expect(page.locator('.anton-banner')).toBeVisible();

  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.theme);
  expect(await page.evaluate(() => window.__app.theme.get())).toBe('anton');
  await expect(page.locator('html')).toHaveAttribute('data-user-theme', 'anton');

  await pickTheme(page, 'Настя');
  expect(await page.evaluate(() => localStorage.getItem('kartochki_profile_theme'))).toBe('nastya');
  await expect(page.locator('html')).toHaveAttribute('data-user-theme', 'nastya');
  await expect(page.locator('.anton-banner')).toBeHidden();
  await expect(page.locator('h1')).toHaveText('Карточки');
  const nastya = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(nastya === 'rgb(244, 241, 244)' || nastya === 'rgb(240, 183, 198)').toBe(true);

  await page.evaluate(() => localStorage.setItem('kartochki_profile_theme', 'anton-iron'));
  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.theme);
  expect(await page.evaluate(() => window.__app.theme.get())).toBe('anton');
  expect(await page.evaluate(() => localStorage.getItem('kartochki_profile_theme'))).toBe('anton');
});

test('Anton stack of 16 cards never overflows horizontally, before and after scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await boot(page, { empty: true });
  await page.evaluate(() => localStorage.setItem('kartochki_profile_theme', 'anton'));
  await seedMany(page, 16);
  await page.locator('#stack .card').nth(15).waitFor();
  await page.waitForFunction(() => {
    const cards = [...document.querySelectorAll('#stack .card')];
    if (cards.length !== 16) return false;
    const xs = cards
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
      .map(el => Math.round(el.getBoundingClientRect().left));
    return xs[xs.length - 1] > xs[0] + 20;
  });
  const measure = () => page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
    body: document.body.scrollWidth,
    scroller: document.querySelector('#scroller').scrollWidth,
  }));
  let seen = await measure();
  expect(seen.scroll).toBeLessThanOrEqual(seen.inner);
  expect(seen.body).toBeLessThanOrEqual(seen.inner);
  expect(seen.scroller).toBeLessThanOrEqual(seen.inner);
  await page.locator('#scroller').evaluate(el => { el.scrollTop = el.scrollHeight; });
  await page.waitForFunction(() => {
    const cards = [...document.querySelectorAll('#stack .card')];
    if (cards.length !== 16) return false;
    const xs = cards
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
      .map(el => Math.round(el.getBoundingClientRect().left));
    return xs[xs.length - 1] > xs[0] + 20;
  });
  seen = await measure();
  expect(seen.scroll).toBeLessThanOrEqual(seen.inner);
  expect(seen.body).toBeLessThanOrEqual(seen.inner);
  expect(seen.scroller).toBeLessThanOrEqual(seen.inner);
  const xs = await page.evaluate(() => [...document.querySelectorAll('#stack .card')]
    .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
    .map(el => Math.round(el.getBoundingClientRect().left)));
  expect(xs[xs.length - 1]).toBeGreaterThan(xs[0] + 20);
  expect(new Set(xs).size).toBeGreaterThanOrEqual(7);
});

test('Anton open card keeps a white code panel and a clean landscape', async ({ page }) => {
  await page.setViewportSize({ width: 414, height: 896 });
  await boot(page);
  await pickTheme(page, 'Антон');
  await openNamed(page, 'Пятёрочка');
  const portrait = await page.evaluate(() => {
    const panel = document.querySelector('#viewer .panel');
    const cs = getComputedStyle(panel);
    return { bg: cs.backgroundColor, land: document.body.classList.contains('land-open') };
  });
  expect(portrait.bg).toBe('rgb(255, 255, 255)');
  expect(portrait.land).toBe(false);

  await page.setViewportSize({ width: 896, height: 414 });
  await page.waitForTimeout(750);
  await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
  const land = await page.evaluate(() => {
    const panel = document.querySelector('#viewer .panel');
    const card = document.querySelector('#stack .card.open');
    const others = [...document.querySelectorAll('#stack .card:not(.open)')].filter(el => {
      const cs = getComputedStyle(el);
      return cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05;
    });
    return {
      bg: getComputedStyle(panel).backgroundColor,
      land: document.body.classList.contains('land-open'),
      others: others.length,
      panelH: panel.getBoundingClientRect().height,
      cardH: card.getBoundingClientRect().height,
      scroll: document.documentElement.scrollWidth,
      inner: innerWidth,
    };
  });
  expect(land.bg).toBe('rgb(255, 255, 255)');
  expect(land.land).toBe(true);
  expect(land.others).toBe(0);
  expect(land.panelH).toBeLessThanOrEqual(land.cardH + 2);
  expect(land.scroll).toBeLessThanOrEqual(land.inner);
});

test('Anton header buttons share one row, size, and gap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await pickTheme(page, 'Антон');
  const boxes = await page.evaluate(() => ['#addBtn', '#searchBtn', '#moreBtn'].map(sel => {
    const r = document.querySelector(sel).getBoundingClientRect();
    return { top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) };
  }));
  expect(boxes[0].top).toBe(boxes[1].top);
  expect(boxes[1].top).toBe(boxes[2].top);
  for (const box of boxes) {
    expect(box.width).toBe(46);
    expect(box.height).toBe(46);
  }
  expect(boxes[1].left - boxes[0].right).toBe(8);
  expect(boxes[2].left - boxes[1].right).toBe(8);
});

test('Anton add-card cancel stays compact and the label sits in the frame center', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await pickTheme(page, 'Антон');
  await page.click('#addBtn');
  await page.locator('#addMenu:not(.hidden)').waitFor();
  const cancel = await page.evaluate(() => {
    const btn = document.querySelector('#addMenu .cancel');
    const sheet = document.querySelector('#addMenu .sheet');
    const r = btn.getBoundingClientRect();
    const s = sheet.getBoundingClientRect();
    const cs = getComputedStyle(btn);
    const range = document.createRange();
    range.selectNodeContents(btn);
    const t = range.getBoundingClientRect();
    return {
      text: btn.textContent.trim(),
      display: cs.display,
      align: cs.alignItems,
      justify: cs.justifyContent,
      height: Math.round(r.height),
      width: Math.round(r.width),
      sheetW: Math.round(s.width),
      dx: Math.abs((t.left + t.right) / 2 - (r.left + r.right) / 2),
      dy: Math.abs((t.top + t.bottom) / 2 - (r.top + r.bottom) / 2),
    };
  });
  expect(cancel.text).toBe('Отмена');
  expect(cancel.display).toBe('flex');
  expect(cancel.align).toBe('center');
  expect(cancel.justify).toBe('center');
  expect(cancel.height).toBeGreaterThanOrEqual(42);
  expect(cancel.height).toBeLessThanOrEqual(46);
  expect(cancel.width).toBeLessThan(cancel.sheetW - 40);
  expect(cancel.dx).toBeLessThanOrEqual(2);
  expect(cancel.dy).toBeLessThanOrEqual(3);
});

test('Anton default stack shows seven forged plates', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await pickTheme(page, 'Антон');
  await page.locator('#stack .card .kicon').first().waitFor();
  await page.waitForFunction(() => {
    const cards = [...document.querySelectorAll('#stack .card')]
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex));
    return cards.length >= 7 && cards[cards.length - 1].getBoundingClientRect().left > cards[0].getBoundingClientRect().left + 60;
  });
  if (info.project.name === 'webkit') {
    const fs = require('fs');
    fs.mkdirSync('/opt/cursor/artifacts', { recursive: true });
    await page.screenshot({ path: '/opt/cursor/artifacts/anton-clean-stack.png' });
  }
});

test('seed cards keep distinct knight icons after frequency sort', async ({ page }) => {
  await boot(page);
  await pickTheme(page, 'Антон');
  const icons = await page.evaluate(() => {
    const want = { 'АШАН': 'swords', 'Дикси': 'helm', 'Магнит': 'shield', 'Пятёрочка': 'crown', 'SPAR': 'axe', 'Перекрёсток': 'tower', 'METRO': 'crest' };
    return window.__app.cards().map(c => [c.name, window.__app.theme.icon(c), want[c.name]]);
  });
  for (const [name, got, want] of icons) {
    if (want) expect(got, name).toBe(want);
  }
  expect(new Set(icons.filter(x => x[2]).map(x => x[1])).size).toBe(7);
});
